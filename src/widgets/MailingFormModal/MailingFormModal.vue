<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { message as antMessage } from 'ant-design-vue';
import { PlusOutlined } from '@ant-design/icons-vue';

import { createMailing, getErrorMessage, updateMailing } from '@/shared/api';
import type {
  MailingAction,
  MailingCreateRequest,
  MailingDetailResponse,
} from '@/shared/api/types';
import type {
  PickedMailingCompany,
  PickedMailingProduct,
} from '@/shared/lib/mailings';
import MailingCompaniesPicker from '@/widgets/MailingCompaniesPicker/MailingCompaniesPicker.vue';
import MailingProductsPicker from '@/widgets/MailingProductsPicker/MailingProductsPicker.vue';

const HARDCODED_RECIPIENT_EMAIL = 'klavrenuk@yandex.ru';
const HARDCODED_SENDER_EMAIL = 'info@tdsm.ru';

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
});
const selectedProducts = ref<PickedMailingProduct[]>([]);
const selectedCompanies = ref<PickedMailingCompany[]>([]);
const pickerOpen = ref(false);
const companiesPickerOpen = ref(false);
const savingAction = ref<MailingAction | null>(null);

const isEdit = computed(() => Boolean(props.mailing));
const saving = computed(() => savingAction.value !== null);
const titleText = computed(() => (isEdit.value ? 'Редактировать рассылку' : 'Новая рассылка'));

watch(
  () => [props.open, props.mailing] as const,
  ([open, mailing]) => {
    if (!open) return;
    form.title = mailing?.title ?? '';
    form.subject = mailing?.subject ?? '';
    form.body = mailing?.body ?? '';
    selectedProducts.value = mailing
      ? mailing.items
          .filter((item) => item.item_id !== null)
          .map((item) => ({
            id: item.item_id as number,
            name: item.name ?? `Товар #${item.item_id}`,
            article: item.article,
            url: item.url,
          }))
      : [];
    selectedCompanies.value = mailing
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

const openPicker = (): void => {
  pickerOpen.value = true;
};

const onProductsConfirm = (products: PickedMailingProduct[]): void => {
  selectedProducts.value = products;
};

const clearProducts = (): void => {
  selectedProducts.value = [];
};

const openCompaniesPicker = (): void => {
  companiesPickerOpen.value = true;
};

const onCompaniesConfirm = (companies: PickedMailingCompany[]): void => {
  selectedCompanies.value = companies;
};

const clearCompanies = (): void => {
  selectedCompanies.value = [];
};

const close = (): void => {
  if (saving.value) return;
  emit('update:open', false);
};

const submit = async (action: MailingAction): Promise<void> => {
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
  const payload: MailingCreateRequest = {
    title,
    subject,
    body: form.body.trim() || null,
    recipient_ids: [],
    item_ids: selectedProducts.value.map((product) => product.id),
    company_ids: selectedCompanies.value.map((company) => company.id),
    action,
  };
  savingAction.value = action;
  try {
    const saved = props.mailing
      ? await updateMailing(props.mailing.id, payload)
      : await createMailing(payload);
    antMessage.success(action === 'draft' ? 'Черновик сохранён' : 'Рассылка отправлена');
    emit('saved', saved);
    emit('update:open', false);
  } catch (error) {
    antMessage.error(getErrorMessage(error));
  } finally {
    savingAction.value = null;
  }
};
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

      <section class="pf-mailing-form__section">
        <div class="pf-mailing-form__section-head">
          <span>Получатель</span>
        </div>
        <div class="pf-mailing-form__recipient pf-mailing-form__recipient--fixed">
          <span class="pf-mailing-form__recipient-text">
            <strong>{{ HARDCODED_RECIPIENT_EMAIL }}</strong>
            <span>Отправитель: {{ HARDCODED_SENDER_EMAIL }}</span>
            <small>Адрес захардкожен</small>
          </span>
        </div>
        <small class="pf-mailing-form__hint">
          Письмо уйдёт через Битрикс24 только на этот адрес.
        </small>
      </section>

      <section class="pf-mailing-form__section">
        <div class="pf-mailing-form__section-head">
          <span>Товары в рассылке</span>
          <a-button :disabled="saving" @click="openPicker">
            <template #icon><PlusOutlined /></template>
            {{ selectedProducts.length > 0 ? 'Изменить выбор' : 'Добавить товары' }}
          </a-button>
        </div>

        <div v-if="selectedProducts.length > 0" class="pf-mailing-form__selected">
          <span>Выбрано товаров: <strong>{{ selectedProducts.length }}</strong></span>
          <a-button type="link" size="small" :disabled="saving" @click="clearProducts">
            Очистить
          </a-button>
        </div>
        <div v-else class="pf-mailing-form__empty">
          Товары не выбраны — можно отправить текстовую рассылку.
        </div>
      </section>

      <section class="pf-mailing-form__section">
        <div class="pf-mailing-form__section-head">
          <span>Компании в рассылке</span>
          <a-button :disabled="saving" @click="openCompaniesPicker">
            <template #icon><PlusOutlined /></template>
            {{ selectedCompanies.length > 0 ? 'Изменить выбор' : 'Добавить компании' }}
          </a-button>
        </div>

        <div v-if="selectedCompanies.length > 0" class="pf-mailing-form__selected">
          <span>Выбрано компаний: <strong>{{ selectedCompanies.length }}</strong></span>
          <a-button type="link" size="small" :disabled="saving" @click="clearCompanies">
            Очистить
          </a-button>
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

.pf-mailing-form__recipient--fixed {
  cursor: default;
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
