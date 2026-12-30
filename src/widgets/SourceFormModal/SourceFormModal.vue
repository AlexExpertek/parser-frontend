<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { message as antMessage } from 'ant-design-vue';
import { DownOutlined, RightOutlined } from '@ant-design/icons-vue';

import { sourceModeLabel } from '@/entities/source';
import {
  createSource,
  getErrorMessage,
  updateSource,
} from '@/shared/api';
import type {
  SourceCreateRequest,
  SourceMode,
  SourceResponse,
} from '@/shared/api/types';
import {
  formatSourceJson,
  formatSourceLines,
  parseSourceJsonObject,
  parseSourceLines,
  SOURCE_MODES,
} from '@/shared/lib/sourceForm';

const props = defineProps<{
  open: boolean;
  source: SourceResponse | null;
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  saved: [source: SourceResponse];
}>();

interface SourceFormState {
  name: string;
  base_url: string;
  start_urls_text: string;
  mode: SourceMode;
  max_pages: number | null;
  max_depth: number | null;
  delay_seconds: number | null;
  obey_robots: boolean;
  include_patterns_text: string;
  exclude_patterns_text: string;
  product_link_patterns_text: string;
  selectors_text: string;
  auth_text: string;
  enabled: boolean;
}

const form = reactive<SourceFormState>({
  name: '',
  base_url: '',
  start_urls_text: '',
  mode: 'auto',
  max_pages: null,
  max_depth: null,
  delay_seconds: null,
  obey_robots: true,
  include_patterns_text: '',
  exclude_patterns_text: '',
  product_link_patterns_text: '',
  selectors_text: '{}',
  auth_text: '{}',
  enabled: true,
});

const saving = ref(false);
const advancedOpen = ref(false);
const isEdit = computed(() => Boolean(props.source));
const title = computed(() => (isEdit.value ? 'Редактировать источник' : 'Добавить источник'));
const modeOptions = computed(() =>
  SOURCE_MODES.map((mode) => ({ value: mode, label: sourceModeLabel(mode) })),
);

const resetForm = (source: SourceResponse | null): void => {
  advancedOpen.value = false;
  if (source) {
    form.name = source.name;
    form.base_url = source.base_url;
    form.start_urls_text = formatSourceLines(source.start_urls);
    form.mode = (SOURCE_MODES.includes(source.mode as SourceMode)
      ? source.mode
      : 'auto') as SourceMode;
    form.max_pages = source.max_pages;
    form.max_depth = source.max_depth;
    form.delay_seconds = source.delay_seconds;
    form.obey_robots = source.obey_robots;
    form.include_patterns_text = formatSourceLines(source.include_patterns);
    form.exclude_patterns_text = formatSourceLines(source.exclude_patterns);
    form.product_link_patterns_text = formatSourceLines(source.product_link_patterns);
    form.selectors_text = formatSourceJson(source.selectors);
    form.auth_text = formatSourceJson(source.auth);
    form.enabled = source.enabled;
    return;
  }
  form.name = '';
  form.base_url = '';
  form.start_urls_text = '';
  form.mode = 'auto';
  form.max_pages = null;
  form.max_depth = null;
  form.delay_seconds = null;
  form.obey_robots = true;
  form.include_patterns_text = '';
  form.exclude_patterns_text = '';
  form.product_link_patterns_text = '';
  form.selectors_text = '{}';
  form.auth_text = '{}';
  form.enabled = true;
};

watch(
  () => [props.open, props.source] as const,
  ([open, source]) => {
    if (open) resetForm(source);
  },
  { immediate: true },
);

const toNullableNumber = (value: number | string | null): number | null => {
  if (value === null || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const setMaxPages = (value: number | string | null): void => {
  form.max_pages = toNullableNumber(value);
};

const setMaxDepth = (value: number | string | null): void => {
  form.max_depth = toNullableNumber(value);
};

const setDelaySeconds = (value: number | string | null): void => {
  form.delay_seconds = toNullableNumber(value);
};

const setMode = (value: unknown): void => {
  if (typeof value === 'string' && SOURCE_MODES.includes(value as SourceMode)) {
    form.mode = value as SourceMode;
  }
};

const validate = (): string | null => {
  if (!form.name.trim()) return 'Укажите название источника';
  const baseUrl = form.base_url.trim();
  if (!/^https?:\/\//.test(baseUrl)) {
    return 'Базовый URL должен начинаться с http:// или https://';
  }
  for (const url of parseSourceLines(form.start_urls_text)) {
    if (!/^https?:\/\//.test(url)) {
      return `Стартовый URL должен начинаться с http:// или https://: ${url}`;
    }
  }
  return null;
};

const collectPayload = (): SourceCreateRequest | null => {
  const error = validate();
  if (error) {
    antMessage.warning(error);
    return null;
  }
  let selectors: Record<string, unknown>;
  let auth: Record<string, unknown>;
  try {
    selectors = parseSourceJsonObject(form.selectors_text, 'Селекторы');
    auth = parseSourceJsonObject(form.auth_text, 'Авторизация');
  } catch (parseError) {
    antMessage.error(getErrorMessage(parseError));
    return null;
  }
  return {
    name: form.name.trim(),
    base_url: form.base_url.trim(),
    start_urls: parseSourceLines(form.start_urls_text),
    mode: form.mode,
    max_pages: form.max_pages,
    max_depth: form.max_depth,
    delay_seconds: form.delay_seconds,
    obey_robots: form.obey_robots,
    include_patterns: parseSourceLines(form.include_patterns_text),
    exclude_patterns: parseSourceLines(form.exclude_patterns_text),
    product_link_patterns: parseSourceLines(form.product_link_patterns_text),
    selectors,
    auth,
    enabled: form.enabled,
  };
};

const close = (): void => {
  if (saving.value) return;
  emit('update:open', false);
};

const submit = async (): Promise<void> => {
  if (saving.value) return;
  const payload = collectPayload();
  if (!payload) return;
  saving.value = true;
  try {
    const saved = props.source
      ? await updateSource(props.source.id, payload)
      : await createSource(payload);
    antMessage.success(props.source ? 'Источник сохранён' : 'Источник добавлен');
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
    :width="820"
    :destroy-on-close="true"
    :mask-closable="!saving"
    :closable="!saving"
    @cancel="close"
  >
    <div class="pf-source-form">
      <div class="pf-source-form__grid">
        <label class="pf-source-form__field pf-source-form__field--full">
          <span>Название <b>*</b></span>
          <a-input
            v-model:value="form.name"
            placeholder="например: КУМЗ"
            :disabled="saving"
          />
        </label>

        <label class="pf-source-form__field pf-source-form__field--full">
          <span>Базовый URL <b>*</b></span>
          <a-input
            v-model:value="form.base_url"
            placeholder="https://example.ru/"
            :disabled="saving"
          />
        </label>

        <label class="pf-source-form__field">
          <span>Режим обхода</span>
          <a-select
            :value="form.mode"
            :options="modeOptions"
            :disabled="saving"
            @update:value="setMode"
          />
        </label>

        <div class="pf-source-form__switches">
          <label class="pf-source-form__switch">
            <a-switch v-model:checked="form.enabled" :disabled="saving" />
            <span>Источник включён</span>
          </label>
          <label class="pf-source-form__switch">
            <a-switch v-model:checked="form.obey_robots" :disabled="saving" />
            <span>Соблюдать robots.txt</span>
          </label>
        </div>
      </div>

      <div class="pf-source-form__advanced">
        <button
          type="button"
          class="pf-source-form__advanced-toggle"
          :aria-expanded="advancedOpen"
          @click="advancedOpen = !advancedOpen"
        >
          <span>
            Дополнительно
            <small>лимиты, стартовые URL, паттерны, селекторы и авторизация</small>
          </span>
          <DownOutlined v-if="advancedOpen" />
          <RightOutlined v-else />
        </button>

        <div
          v-show="advancedOpen"
          class="pf-source-form__grid pf-source-form__grid--advanced"
        >
          <label class="pf-source-form__field">
            <span>Макс. страниц</span>
            <a-input-number
              :value="form.max_pages"
              :min="1"
              :step="5"
              :disabled="saving"
              placeholder="по умолчанию"
              class="pf-source-form__number"
              @update:value="setMaxPages"
            />
          </label>

          <label class="pf-source-form__field">
            <span>Макс. глубина</span>
            <a-input-number
              :value="form.max_depth"
              :min="0"
              :step="1"
              :disabled="saving"
              placeholder="по умолчанию"
              class="pf-source-form__number"
              @update:value="setMaxDepth"
            />
          </label>

          <label class="pf-source-form__field">
            <span>Задержка, сек</span>
            <a-input-number
              :value="form.delay_seconds"
              :min="0"
              :step="0.1"
              :disabled="saving"
              placeholder="по умолчанию"
              class="pf-source-form__number"
              @update:value="setDelaySeconds"
            />
          </label>

          <label class="pf-source-form__field pf-source-form__field--full">
            <span>Стартовые URL</span>
            <a-textarea
              v-model:value="form.start_urls_text"
              :rows="3"
              :disabled="saving"
              placeholder="По одному URL на строку. Если пусто — используется базовый URL."
            />
          </label>

          <label class="pf-source-form__field">
            <span>Include-паттерны</span>
            <a-textarea
              v-model:value="form.include_patterns_text"
              :rows="3"
              :disabled="saving"
              placeholder="По одному regex на строку"
            />
          </label>

          <label class="pf-source-form__field">
            <span>Exclude-паттерны</span>
            <a-textarea
              v-model:value="form.exclude_patterns_text"
              :rows="3"
              :disabled="saving"
              placeholder="По одному regex на строку"
            />
          </label>

          <label class="pf-source-form__field pf-source-form__field--full">
            <span>Шаблоны ссылок на товары</span>
            <a-textarea
              v-model:value="form.product_link_patterns_text"
              :rows="2"
              :disabled="saving"
              placeholder="По одному regex на строку — такие ссылки обходятся в приоритете"
            />
          </label>

          <label class="pf-source-form__field">
            <span>Селекторы (JSON)</span>
            <a-textarea
              v-model:value="form.selectors_text"
              :rows="5"
              :disabled="saving"
              class="pf-source-form__json"
              placeholder="{}"
            />
          </label>

          <label class="pf-source-form__field">
            <span>Авторизация (JSON)</span>
            <a-textarea
              v-model:value="form.auth_text"
              :rows="5"
              :disabled="saving"
              class="pf-source-form__json"
              placeholder="{}"
            />
          </label>
        </div>
      </div>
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
.pf-source-form {
  padding: 4px 0;
}

.pf-source-form__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
}

.pf-source-form__advanced {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--pf-border);
}

.pf-source-form__advanced-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 9px 12px;
  border: 1px solid var(--pf-border);
  border-radius: 10px;
  background: var(--pf-surface-2);
  color: var(--pf-text);
  font-size: 13px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;

  > span {
    display: flex;
    align-items: baseline;
    gap: 8px;
    flex-wrap: wrap;
  }

  small {
    font-size: 11.5px;
    font-weight: 400;
    color: var(--pf-text-3);
  }
}

.pf-source-form__grid--advanced {
  margin-top: 12px;
}

.pf-source-form__field {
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

  &--full {
    grid-column: 1 / -1;
  }
}

.pf-source-form__number {
  width: 100%;
}

.pf-source-form__switches {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface-2);
}

.pf-source-form__switch {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  font-size: 13px;
  color: var(--pf-text);
  cursor: pointer;
}

.pf-source-form__json {
  font-family: ui-monospace, SFMono-Regular, 'Cascadia Code', Menlo, monospace;
  font-size: 12px;
}

@media (max-width: 680px) {
  .pf-source-form__grid {
    grid-template-columns: 1fr;
  }

  .pf-source-form__field--full {
    grid-column: auto;
  }
}
</style>
