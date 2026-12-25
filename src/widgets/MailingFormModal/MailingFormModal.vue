<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { useQuery } from '@tanstack/vue-query';
import { message as antMessage } from 'ant-design-vue';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons-vue';

import {
  createMailing,
  fetchBitrixRecipients,
  getErrorMessage,
  updateMailing,
} from '@/shared/api';
import type {
  MailingAction,
  MailingContentType,
  MailingCreateRequest,
  MailingDetailResponse,
} from '@/shared/api/types';
import type {
  PickedMailingCompany,
  PickedMailingProduct,
} from '@/shared/lib/mailings';
import MailingCompaniesPicker from '@/widgets/MailingCompaniesPicker/MailingCompaniesPicker.vue';
import MailingProductsPicker from '@/widgets/MailingProductsPicker/MailingProductsPicker.vue';

const props = defineProps<{
  open: boolean;
  mailing: MailingDetailResponse | null;
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  saved: [mailing: MailingDetailResponse];
}>();

const form = reactive({
  title: '',
  subject: '',
  body: '',
  content_type: 'products' as MailingContentType,
});
const selectedRecipientIds = ref<number[]>([]);
const pendingBitrixIds = ref<string[] | null>(null);
const selectedProducts = ref<PickedMailingProduct[]>([]);
const selectedCompanies = ref<PickedMailingCompany[]>([]);
const pickerOpen = ref(false);
const companiesPickerOpen = ref(false);
const savingAction = ref<MailingAction | null>(null);

const isEdit = computed(() => Boolean(props.mailing));
const saving = computed(() => savingAction.value !== null);
const titleText = computed(() => (isEdit.value ? 'Редактировать рассылку' : 'Новая рассылка'));

const recipientsQuery = useQuery({
  queryKey: ['bitrix-recipients'],
  queryFn: fetchBitrixRecipients,
  enabled: computed(() => props.open),
  staleTime: 5 * 60 * 1000,
});

const recipients = computed(() => recipientsQuery.data.value ?? []);
const recipientsLoading = computed(
  () => recipientsQuery.isPending.value && recipients.value.length === 0,
);

function applyPendingRecipients(): void {
  if (pendingBitrixIds.value === null) return;
  const ids = pendingBitrixIds.value;
  if (recipients.value.length === 0 && ids.length > 0) return;
  const wanted = new Set(ids);
  selectedRecipientIds.value = recipients.value
    .filter((contact) => wanted.has(contact.bitrix_id))
    .map((contact) => contact.id);
  pendingBitrixIds.value = null;
}

watch(
  () => [props.open, props.mailing] as const,
  ([open, mailing]) => {
    if (!open) return;
    form.title = mailing?.title ?? '';
    form.subject = mailing?.subject ?? '';
    form.body = mailing?.body ?? '';
    form.content_type = mailing?.content_type ?? 'products';
    selectedRecipientIds.value = [];
    pendingBitrixIds.value = mailing
      ? mailing.recipients.map((recipient) => recipient.bitrix_id)
      : null;
    applyPendingRecipients();
    selectedProducts.value =
      mailing && mailing.content_type === 'products'
        ? mailing.items
            .filter((item) => item.item_id !== null)
            .map((item) => ({
              id: item.item_id as number,
              name: item.name ?? `Товар #${item.item_id}`,
              article: item.article,
              url: item.url,
            }))
        : [];
    selectedCompanies.value =
      mailing && mailing.content_type === 'companies'
        ? mailing.companies
            .filter((company) => company.company_id !== null)
            .map((company) => ({
              id: company.company_id as number,
              name: company.name,
              inn: company.inn,
              website: company.website,
            }))
        : [];
  },
  { immediate: true },
);

watch(recipients, () => {
  applyPendingRecipients();
});

function isRecipientSelected(recipientId: number): boolean {
  return selectedRecipientIds.value.includes(recipientId);
}

function toggleRecipient(recipientId: number, checked: boolean): void {
  if (checked) {
    if (!isRecipientSelected(recipientId)) {
      selectedRecipientIds.value = [...selectedRecipientIds.value, recipientId];
    }
  } else {
    selectedRecipientIds.value = selectedRecipientIds.value.filter((id) => id !== recipientId);
  }
}

const allRecipientsSelected = computed(
  () =>
    recipients.value.length > 0 &&
    recipients.value.every((contact) => isRecipientSelected(contact.id)),
);
const someRecipientsSelected = computed(
  () => selectedRecipientIds.value.length > 0 && !allRecipientsSelected.value,
);

function toggleAllRecipients(checked: boolean): void {
  selectedRecipientIds.value = checked ? recipients.value.map((contact) => contact.id) : [];
}

function openPicker(): void {
  pickerOpen.value = true;
}

function onProductsConfirm(products: PickedMailingProduct[]): void {
  selectedProducts.value = products;
}

function removeProduct(productId: number): void {
  selectedProducts.value = selectedProducts.value.filter((product) => product.id !== productId);
}

function openCompaniesPicker(): void {
  companiesPickerOpen.value = true;
}

function onCompaniesConfirm(companies: PickedMailingCompany[]): void {
  selectedCompanies.value = companies;
}

function removeCompany(companyId: number): void {
  selectedCompanies.value = selectedCompanies.value.filter((company) => company.id !== companyId);
}

function close(): void {
  if (saving.value) return;
  emit('update:open', false);
}

async function submit(action: MailingAction): Promise<void> {
  if (saving.value) return;
  const title = form.title.trim();
  if (!title) {
    antMessage.warning('Укажите название рассылки');
    return;
  }
  const subject = form.subject.trim();
  if (!subject) {
    antMessage.warning('Укажите тему рассылки');
    return;
  }
  if (action === 'send' && selectedRecipientIds.value.length === 0) {
    antMessage.warning('Выберите хотя бы одного получателя');
    return;
  }
  const payload: MailingCreateRequest = {
    title,
    subject,
    body: form.body.trim() || null,
    content_type: form.content_type,
    recipient_ids: [...selectedRecipientIds.value],
    item_ids:
      form.content_type === 'products'
        ? selectedProducts.value.map((product) => product.id)
        : [],
    company_ids:
      form.content_type === 'companies'
        ? selectedCompanies.value.map((company) => company.id)
        : [],
    action,
  };
  savingAction.value = action;
  try {
    const saved = props.mailing
      ? await updateMailing(props.mailing.id, payload)
      : await createMailing(payload);
    antMessage.success(
      action === 'draft' ? 'Черновик сохранён' : 'Рассылка отправлена (имитация)',
    );
    emit('saved', saved);
    emit('update:open', false);
  } catch (error) {
    antMessage.error(getErrorMessage(error));
  } finally {
    savingAction.value = null;
  }
}
</script>

<template>
  <a-modal
    :open="open"
    :title="titleText"
    :width="860"
    :destroy-on-close="true"
    :mask-closable="!saving"
    :closable="!saving"
    @cancel="close"
  >
    <div class="pf-mailing-form">
      <label class="pf-mailing-form__field">
        <span>Название <b>*</b></span>
        <a-input
          v-model:value="form.title"
          placeholder="например: КП для производителей фасадов"
          :disabled="saving"
        />
      </label>

      <label class="pf-mailing-form__field">
        <span>Тема письма <b>*</b></span>
        <a-input
          v-model:value="form.subject"
          placeholder="например: Алюминиевая лента от производителя"
          :disabled="saving"
        />
      </label>

      <label class="pf-mailing-form__field">
        <span>Текст письма</span>
        <a-textarea
          v-model:value="form.body"
          :rows="4"
          :disabled="saving"
          placeholder="Текст рассылки (необязательно)"
        />
      </label>

      <div class="pf-mailing-form__field">
        <span>Что отправить в рассылке</span>
        <a-radio-group
          v-model:value="form.content_type"
          :disabled="saving"
          button-style="solid"
        >
          <a-radio-button value="products">Товары</a-radio-button>
          <a-radio-button value="companies">Компании</a-radio-button>
        </a-radio-group>
      </div>

      <section class="pf-mailing-form__section">
        <div class="pf-mailing-form__section-head">
          <span>Получатели из Битрикс24</span>
          <a-checkbox
            :checked="allRecipientsSelected"
            :indeterminate="someRecipientsSelected"
            :disabled="saving || recipients.length === 0"
            @update:checked="toggleAllRecipients"
          >
            Выбрать всех
          </a-checkbox>
        </div>

        <div v-if="recipientsLoading" class="pf-mailing-form__state">
          <a-skeleton active :paragraph="{ rows: 2 }" />
        </div>
        <div v-else-if="recipientsQuery.isError.value" class="pf-mailing-form__state">
          <a-alert
            type="error"
            show-icon
            :message="getErrorMessage(recipientsQuery.error.value)"
          />
        </div>
        <div v-else class="pf-mailing-form__recipients">
          <div
            v-for="contact in recipients"
            :key="contact.id"
            class="pf-mailing-form__recipient"
          >
            <a-checkbox
              :checked="isRecipientSelected(contact.id)"
              :disabled="saving"
              @update:checked="toggleRecipient(contact.id, $event)"
            />
            <span class="pf-mailing-form__recipient-text">
              <strong>{{ contact.name }}</strong>
              <span>{{ contact.email }}</span>
              <small v-if="contact.department">{{ contact.department }}</small>
            </span>
          </div>
        </div>
        <small class="pf-mailing-form__hint">
          Выбрано получателей: {{ selectedRecipientIds.length }}
        </small>
      </section>

      <section v-if="form.content_type === 'products'" class="pf-mailing-form__section">
        <div class="pf-mailing-form__section-head">
          <span>Товары в рассылке</span>
          <a-button :disabled="saving" @click="openPicker">
            <template #icon><PlusOutlined /></template>
            Добавить товары
          </a-button>
        </div>

        <div v-if="selectedProducts.length > 0" class="pf-mailing-form__products">
          <div
            v-for="product in selectedProducts"
            :key="product.id"
            class="pf-mailing-form__product"
          >
            <div class="pf-mailing-form__product-text">
              <strong>{{ product.name }}</strong>
              <span class="pf-muted">
                {{ product.article ? `Артикул: ${product.article}` : 'Артикул не указан' }}
              </span>
            </div>
            <a-button
              type="text"
              danger
              size="small"
              title="Убрать товар"
              aria-label="Убрать товар"
              :disabled="saving"
              @click="removeProduct(product.id)"
            >
              <template #icon><DeleteOutlined /></template>
            </a-button>
          </div>
        </div>
        <div v-else class="pf-mailing-form__empty">
          Товары не выбраны — можно отправить текстовую рассылку.
        </div>
      </section>

      <section v-else class="pf-mailing-form__section">
        <div class="pf-mailing-form__section-head">
          <span>Компании в рассылке</span>
          <a-button :disabled="saving" @click="openCompaniesPicker">
            <template #icon><PlusOutlined /></template>
            Добавить компании
          </a-button>
        </div>

        <div v-if="selectedCompanies.length > 0" class="pf-mailing-form__products">
          <div
            v-for="company in selectedCompanies"
            :key="company.id"
            class="pf-mailing-form__product"
          >
            <div class="pf-mailing-form__product-text">
              <strong>{{ company.name }}</strong>
              <span class="pf-muted">
                {{ company.inn ? `ИНН ${company.inn}` : 'ИНН не указан' }}
                <template v-if="company.website"> · {{ company.website }}</template>
              </span>
            </div>
            <a-button
              type="text"
              danger
              size="small"
              title="Убрать компанию"
              aria-label="Убрать компанию"
              :disabled="saving"
              @click="removeCompany(company.id)"
            >
              <template #icon><DeleteOutlined /></template>
            </a-button>
          </div>
        </div>
        <div v-else class="pf-mailing-form__empty">
          Компании не выбраны — можно отправить текстовую рассылку.
        </div>
      </section>
    </div>

    <template #footer>
      <a-button :disabled="saving" @click="close">Отмена</a-button>
      <a-button
        :loading="savingAction === 'draft'"
        :disabled="saving"
        @click="submit('draft')"
      >
        Сохранить черновик
      </a-button>
      <a-button
        type="primary"
        :loading="savingAction === 'send'"
        :disabled="saving"
        @click="submit('send')"
      >
        Отправить
      </a-button>
    </template>

    <MailingProductsPicker
      v-model:open="pickerOpen"
      :selected="selectedProducts"
      @confirm="onProductsConfirm"
    />

    <MailingCompaniesPicker
      v-model:open="companiesPickerOpen"
      :selected="selectedCompanies"
      @confirm="onCompaniesConfirm"
    />
  </a-modal>
</template>

<style scoped lang="scss">
.pf-mailing-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 4px 0;
  max-height: 68vh;
  overflow-y: auto;
  padding-right: 4px;
}

.pf-mailing-form__field {
  display: flex;
  flex-direction: column;
  gap: 6px;

  > span {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--pf-text-2);
  }

  b {
    color: var(--pf-red);
  }
}

.pf-mailing-form__section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border: 1px solid var(--pf-border);
  border-radius: 12px;
  background: var(--pf-surface-2);
}

.pf-mailing-form__section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;

  > span {
    font-size: 12.5px;
    font-weight: 700;
    color: var(--pf-text);
  }

  small {
    font-weight: 500;
    color: var(--pf-text-3);
  }
}

.pf-mailing-form__state {
  padding: 4px 0;
}

.pf-mailing-form__recipients {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pf-mailing-form__recipient {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface);
  cursor: pointer;
}

.pf-mailing-form__recipient-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;

  strong {
    font-size: 13px;
    font-weight: 600;
  }

  span {
    font-size: 12px;
    color: var(--pf-text-2);
  }

  small {
    font-size: 11.5px;
    color: var(--pf-text-3);
  }
}

.pf-mailing-form__hint {
  font-size: 11.5px;
  color: var(--pf-text-3);
}

.pf-mailing-form__products {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pf-mailing-form__product {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface);
}

.pf-mailing-form__product-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;

  strong {
    font-size: 13px;
    font-weight: 600;
    line-height: 1.35;
  }

  span {
    font-size: 11.5px;
  }
}

.pf-mailing-form__empty {
  font-size: 12.5px;
  color: var(--pf-text-3);
}
</style>
