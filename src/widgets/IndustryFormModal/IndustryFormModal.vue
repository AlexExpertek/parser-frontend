<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { message as antMessage } from 'ant-design-vue';

import { createIndustry, getErrorMessage, updateIndustry } from '@/shared/api';
import type {
  IndustryCreateRequest,
  IndustryResponse,
  IndustryUpdateRequest,
} from '@/shared/api/types';
import { flattenIndustryOptions, parseKeywords } from '@/shared/lib/industries';

const props = defineProps<{
  open: boolean;
  industry: IndustryResponse | null;
  parent: IndustryResponse | null;
  tree: IndustryResponse[];
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  saved: [industry: IndustryResponse];
}>();

interface IndustryFormState {
  name: string;
  parent_id: number | undefined;
  description: string;
  keywords_text: string;
}

const form = reactive<IndustryFormState>({
  name: '',
  parent_id: undefined,
  description: '',
  keywords_text: '',
});

const saving = ref(false);
const isEdit = computed(() => Boolean(props.industry));
const title = computed(() => {
  if (isEdit.value) return 'Редактировать сферу';
  if (props.parent) return 'Новая подкатегория';
  return 'Новая сфера';
});

const parentOptions = computed(() =>
  flattenIndustryOptions(props.tree, { excludeId: props.industry?.id }).map((option) => ({
    value: option.value,
    label: option.label,
  })),
);

const resetForm = (): void => {
  if (props.industry) {
    form.name = props.industry.name;
    form.parent_id = props.industry.parent_id ?? undefined;
    form.description = props.industry.description ?? '';
    form.keywords_text = props.industry.keywords.join('\n');
    return;
  }
  form.name = '';
  form.parent_id = props.parent?.id ?? undefined;
  form.description = '';
  form.keywords_text = '';
};

watch(
  () => [props.open, props.industry, props.parent] as const,
  ([open]) => {
    if (open) resetForm();
  },
  { immediate: true },
);

const setParent = (value: unknown): void => {
  if (value === undefined || value === null || value === '') {
    form.parent_id = undefined;
    return;
  }
  const parsed = typeof value === 'number' ? value : Number(value);
  form.parent_id = Number.isFinite(parsed) ? parsed : undefined;
};

const close = (): void => {
  if (saving.value) return;
  emit('update:open', false);
};

const buildPayload = (): IndustryCreateRequest | IndustryUpdateRequest | null => {
  const name = form.name.trim();
  if (!name) {
    antMessage.warning('Укажите название сферы');
    return null;
  }
  if (name.length > 255) {
    antMessage.warning('Название сферы не должно превышать 255 символов');
    return null;
  }
  return {
    name,
    parent_id: form.parent_id ?? null,
    description: form.description.trim() || null,
    keywords: parseKeywords(form.keywords_text),
  };
};

const submit = async (): Promise<void> => {
  if (saving.value) return;
  const payload = buildPayload();
  if (!payload) return;
  saving.value = true;
  try {
    const saved = props.industry
      ? await updateIndustry(props.industry.id, payload)
      : await createIndustry(payload);
    antMessage.success(props.industry ? 'Сфера сохранена' : 'Сфера создана');
    emit('saved', saved);
    emit('update:open', false);
  } catch (error) {
    antMessage.error(getErrorMessage(error));
  } finally {
    saving.value = false;
  }
};
</script>

<template>
  <a-modal
    :open="open"
    :title="title"
    :width="560"
    :destroy-on-close="true"
    :mask-closable="!saving"
    :closable="!saving"
    @cancel="close"
  >
    <div class="pf-industry-form">
      <label class="pf-industry-form__field">
        <span>Название <b>*</b></span>
        <a-input
          v-model:value="form.name"
          placeholder="например: Строительство"
          :disabled="saving"
        />
      </label>

      <label class="pf-industry-form__field">
        <span>Родительская сфера</span>
        <a-select
          :value="form.parent_id"
          :options="parentOptions"
          placeholder="Корневая сфера"
          allow-clear
          show-search
          option-filter-prop="label"
          :disabled="saving"
          @update:value="setParent"
        />
        <small>Оставьте пустым для корневой сферы.</small>
      </label>

      <label class="pf-industry-form__field">
        <span>Описание</span>
        <a-textarea
          v-model:value="form.description"
          :rows="2"
          :disabled="saving"
          placeholder="Необязательное описание сферы"
        />
      </label>

      <label class="pf-industry-form__field">
        <span>Ключевые слова</span>
        <a-textarea
          v-model:value="form.keywords_text"
          :rows="4"
          :disabled="saving"
          placeholder="По одному слову или фразе на строку — используются для автоматического отнесения товаров к сфере"
        />
        <small>По одному слову или фразе на строку.</small>
      </label>
    </div>

    <template #footer>
      <a-button size="large" :disabled="saving" @click="close">Отмена</a-button>
      <a-button type="primary" size="large" :loading="saving" @click="submit">
        {{ isEdit ? 'Сохранить' : 'Добавить' }}
      </a-button>
    </template>
  </a-modal>
</template>

<style scoped lang="scss">
.pf-industry-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 4px 0;
}

.pf-industry-form__field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;

  > span {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--pf-text-2);
  }

  b {
    color: var(--pf-red);
  }

  small {
    font-size: 11.5px;
    line-height: 1.4;
    color: var(--pf-text-3);
  }
}
</style>
