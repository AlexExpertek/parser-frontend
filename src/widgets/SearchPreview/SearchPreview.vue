<script setup lang="ts">
import { ref } from 'vue';
import { SearchOutlined } from '@ant-design/icons-vue';

import { previewSearchSettings, getErrorMessage } from '@/shared/api';
import type { SearchConfig, SearchSettingsPreviewResponse } from '@/shared/api/types';
import { formatScore } from '@/shared/lib/format';
import { hasSearchRules, normalizeSearchConfig } from '@/shared/lib/searchConfig';

const props = defineProps<{ config: SearchConfig }>();

const name = ref('Алюминиевая лента АД31');
const description = ref('Поставка алюминиевой ленты в рулонах по ГОСТ 13726-2023');
const characteristicsText = ref('Покрытие: PVDF\nМарка: АД31');
const loading = ref(false);
const errorText = ref('');
const result = ref<SearchSettingsPreviewResponse | null>(null);

function parseCharacteristics(text: string): Record<string, unknown> {
  const trimmed = text.trim();
  if (!trimmed) return {};
  if (trimmed.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
      return {};
    } catch {
      return {};
    }
  }
  const resultMap: Record<string, string> = {};
  for (const line of trimmed.split(/\r?\n/)) {
    const separatorIndex = line.indexOf(':');
    if (separatorIndex <= 0) continue;
    const key = line.slice(0, separatorIndex).trim();
    const value = line.slice(separatorIndex + 1).trim();
    if (key && value) resultMap[key] = value;
  }
  return resultMap;
}

async function runPreview(): Promise<void> {
  errorText.value = '';
  result.value = null;
  const normalized = normalizeSearchConfig(props.config);
  if (!hasSearchRules(normalized)) {
    errorText.value =
      'Добавьте хотя бы одну приоритетную фразу или заполните материал и продукцию.';
    return;
  }
  loading.value = true;
  try {
    result.value = await previewSearchSettings({
      name: name.value,
      description: description.value,
      characteristics: parseCharacteristics(characteristicsText.value),
      config: normalized,
    });
  } catch (error) {
    errorText.value = getErrorMessage(error);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <section class="pf-search-preview pf-card">
    <div class="pf-search-preview__head">
      <span class="pf-search-preview__eyebrow">Проверка</span>
      <h3>Предпросмотр совпадений</h3>
      <p>
        Вставьте пример страницы или товара — покажем, какие фразы и термины сработают и какой
        получится скоринг. Используются текущие (в том числе несохранённые) настройки.
      </p>
    </div>

    <div class="pf-search-preview__form">
      <label class="pf-search-preview__field">
        <span>Название</span>
        <a-input v-model:value="name" placeholder="Например: алюминиевая лента АД31" />
      </label>
      <label class="pf-search-preview__field">
        <span>Описание</span>
        <a-textarea
          v-model:value="description"
          :auto-size="{ minRows: 3, maxRows: 7 }"
          placeholder="Фрагмент описания товара или страницы"
        />
      </label>
      <label class="pf-search-preview__field">
        <span>Характеристики <small>по строке «Ключ: значение» или JSON</small></span>
        <a-textarea
          v-model:value="characteristicsText"
          :auto-size="{ minRows: 3, maxRows: 7 }"
          placeholder="Покрытие: PVDF&#10;Марка: АД31"
        />
      </label>
      <a-button type="primary" :loading="loading" @click="runPreview">
        <template #icon><SearchOutlined /></template>
        Проверить совпадение
      </a-button>
    </div>

    <a-alert v-if="errorText" type="error" show-icon :message="errorText" />

    <div v-if="result" class="pf-search-preview__result" :class="{ 'pf-search-preview__result--empty': !result.matched }">
      <template v-if="result.matched">
        <div class="pf-search-preview__result-head">
          <span class="pf-search-preview__matched">Совпадение найдено</span>
          <span class="pf-search-preview__score pf-mono">
            Скоринг {{ formatScore(result.score) }} б.
          </span>
        </div>
        <div class="pf-search-preview__keywords">
          <a-tag v-for="keyword in result.keywords" :key="keyword" color="blue">
            {{ keyword }}
          </a-tag>
        </div>
        <p class="pf-search-preview__result-note">
          Сработало фраз/терминов: {{ result.keywords.length }}
        </p>
      </template>
      <template v-else>
        <strong>Совпадений нет</strong>
        <p>Товар с таким текстом не попадёт в результаты при текущем словаре.</p>
      </template>
    </div>
  </section>
</template>

<style scoped lang="scss">
.pf-search-preview {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px;
  position: sticky;
  top: 88px;
}

.pf-search-preview__head {
  display: flex;
  flex-direction: column;
  gap: 4px;

  h3 {
    font-size: 17px;
    font-weight: 750;
    letter-spacing: -0.015em;
  }

  p {
    font-size: 12.5px;
    line-height: 1.55;
    color: var(--pf-text-2);
  }
}

.pf-search-preview__eyebrow {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--pf-primary);
}

.pf-search-preview__form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pf-search-preview__field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pf-text-2);

  small {
    font-weight: 400;
    color: var(--pf-text-3);
  }
}

.pf-search-preview__result {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 13px 14px;
  border-radius: 12px;
  background: var(--pf-green-bg);
  border: 1px solid color-mix(in srgb, var(--pf-green) 30%, transparent);

  &--empty {
    background: var(--pf-surface-2);
    border: 1px dashed var(--pf-border-strong);
    color: var(--pf-text-2);
  }

  p {
    font-size: 12.5px;
    color: var(--pf-text-2);
  }
}

.pf-search-preview__result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.pf-search-preview__matched {
  font-size: 13px;
  font-weight: 700;
  color: var(--pf-green);
}

.pf-search-preview__score {
  padding: 3px 9px;
  border-radius: 99px;
  font-size: 12px;
  font-weight: 700;
  color: var(--pf-green);
  background: var(--pf-surface);
}

.pf-search-preview__keywords {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.pf-search-preview__result-note {
  font-size: 11.5px;
}

@media (max-width: 1000px) {
  .pf-search-preview {
    position: static;
  }
}
</style>
