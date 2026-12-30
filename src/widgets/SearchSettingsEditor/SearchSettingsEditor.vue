<script setup lang="ts">
import { computed } from 'vue';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons-vue';

import type { SearchConfig, WeightedPhrase } from '@/shared/api/types';

const model = defineModel<SearchConfig>({ required: true });

withDefaults(defineProps<{ collapseWeights?: boolean }>(), {
  collapseWeights: false,
});

const update = (patch: Partial<SearchConfig>): void => {
  model.value = { ...model.value, ...patch };
};

const toStringList = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
};

const setTerms = (field: 'material_terms' | 'product_terms', value: unknown): void => {
  update({ [field]: toStringList(value) });
};

const setMaterialTerms = (value: unknown): void => {
  setTerms('material_terms', value);
};

const setProductTerms = (value: unknown): void => {
  setTerms('product_terms', value);
};

const boostText = computed(() => (model.value.boost_terms ?? []).join('\n'));

const setBoostTermsFromText = (value: string): void => {
  const terms = String(value ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  update({ boost_terms: terms });
};

const setPhrase = (index: number, patch: Partial<WeightedPhrase>): void => {
  const list = (model.value.priority_phrases ?? []).map((phrase, i) =>
    i === index ? { ...phrase, ...patch } : phrase,
  );
  update({ priority_phrases: list });
};

const setPhraseTerm = (index: number, value: unknown): void => {
  setPhrase(index, { term: String(value ?? '') });
};

const setPhraseWeight = (index: number, value: unknown): void => {
  const parsed = Number(value);
  setPhrase(index, { weight: Number.isFinite(parsed) && parsed > 0 ? parsed : 1 });
};

const addPhrase = (): void => {
  update({
    priority_phrases: [...(model.value.priority_phrases ?? []), { term: '', weight: 10 }],
  });
};

const removePhrase = (index: number): void => {
  update({
    priority_phrases: (model.value.priority_phrases ?? []).filter((_, i) => i !== index),
  });
};

const setNumberField = (field: 'material_product_weight' | 'boost_weight', value: unknown): void => {
  const parsed = Number(value);
  const fallback = field === 'boost_weight' ? 1 : 4;
  update({ [field]: Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback });
};

const setMaterialWeight = (value: unknown): void => {
  setNumberField('material_product_weight', value);
};

const setBoostWeight = (value: unknown): void => {
  setNumberField('boost_weight', value);
};
</script>

<template>
  <div class="pf-search-editor">
    <section class="pf-card pf-search-editor__section">
      <div class="pf-search-editor__section-head">
        <div>
          <h3>Приоритетные фразы</h3>
          <p>
            Фразы с наибольшим весом. Совпадение ищется по словоформам в названии, описании и
            характеристиках; в названии вес умножается на 1,5.
          </p>
        </div>
        <a-button size="small" @click="addPhrase">
          <template #icon><PlusOutlined /></template>
          Добавить фразу
        </a-button>
      </div>

      <div v-if="model.priority_phrases.length === 0" class="pf-search-editor__empty">
        Приоритетных фраз пока нет — добавьте, например, «алюминиевая лента АД31».
      </div>
      <div v-else class="pf-search-editor__phrases">
        <div
          v-for="(phrase, index) in model.priority_phrases"
          :key="index"
          class="pf-search-editor__phrase-row"
        >
          <span class="pf-search-editor__phrase-num pf-mono">{{ index + 1 }}</span>
          <a-input
            :value="phrase.term"
            placeholder="Например: алюминиевая лента АД31"
            class="pf-search-editor__phrase-input"
            @update:value="(value: string) => setPhraseTerm(index, value)"
          />
          <a-input-number
            :value="phrase.weight"
            :min="0.1"
            :step="0.5"
            :controls="false"
            class="pf-search-editor__phrase-weight"
            @update:value="(value: number | string) => setPhraseWeight(index, value)"
          />
          <a-tooltip title="Удалить фразу">
            <a-button type="text" danger class="pf-search-editor__phrase-remove" @click="removePhrase(index)">
              <template #icon><DeleteOutlined /></template>
            </a-button>
          </a-tooltip>
        </div>
      </div>
      <p class="pf-search-editor__hint">
        Вес — положительное число. Чем выше, тем больше вклад фразы при поиске.
      </p>
    </section>

    <div class="pf-search-editor__grid">
      <section class="pf-card pf-search-editor__section">
        <h3>Материал</h3>
        <p class="pf-search-editor__hint">
          Обязательные слова материала. Должны встретиться вместе с любым словом из блока
          «Продукция», если не сработала приоритетная фраза.
        </p>
        <a-select
          mode="tags"
          :value="model.material_terms"
          :options="[]"
          placeholder="Добавьте слово и нажмите Enter"
          :token-separators="[',']"
          class="pf-search-editor__tags"
          @update:value="setMaterialTerms"
        />
      </section>

      <section class="pf-card pf-search-editor__section">
        <h3>Продукция</h3>
        <p class="pf-search-editor__hint">
          Виды продукции СТД: лента, лист, плита, профиль, труба, пруток, шина, фольга и т.д.
        </p>
        <a-select
          mode="tags"
          :value="model.product_terms"
          :options="[]"
          placeholder="Добавьте слово и нажмите Enter"
          :token-separators="[',']"
          class="pf-search-editor__tags"
          @update:value="setProductTerms"
        />
      </section>
    </div>

    <section class="pf-card pf-search-editor__section">
      <h3>Boost-термины</h3>
      <p class="pf-search-editor__hint">
        Марки и сплавы, покрытия, ГОСТы, отрасли. Каждый найденный термин добавляет баллы к уже
        найденному совпадению; сами по себе эти термины совпадение не дают.
      </p>
      <a-textarea
        :value="boostText"
        :auto-size="{ minRows: 6, maxRows: 12 }"
        placeholder="По одному термину в строке: АД31, PVDF, ГОСТ 13726-2023, теплообменник…"
        class="pf-search-editor__boost"
        @update:value="setBoostTermsFromText"
      />
      <p class="pf-search-editor__hint">
        Терминов: {{ model.boost_terms.length }}. Каждый термин учитывается один раз.
      </p>

      <div v-if="!collapseWeights" class="pf-search-editor__weights">
        <label class="pf-search-editor__weight-field">
          <span>Вес связки «материал + продукция»</span>
          <a-input-number
            :value="model.material_product_weight"
            :min="0"
            :step="0.5"
            class="pf-search-editor__weight-input"
            @update:value="setMaterialWeight"
          />
        </label>
        <label class="pf-search-editor__weight-field">
          <span>Вес одного boost-термина</span>
          <a-input-number
            :value="model.boost_weight"
            :min="0"
            :step="0.5"
            class="pf-search-editor__weight-input"
            @update:value="setBoostWeight"
          />
        </label>
      </div>
    </section>

    <section v-if="collapseWeights" class="pf-card pf-search-editor__advanced">
      <a-collapse ghost>
        <a-collapse-panel key="weights" header="Дополнительно">
          <div class="pf-search-editor__weights">
            <label class="pf-search-editor__weight-field">
              <span>Вес связки «материал + продукция»</span>
              <a-input-number
                :value="model.material_product_weight"
                :min="0"
                :step="0.5"
                class="pf-search-editor__weight-input"
                @update:value="setMaterialWeight"
              />
            </label>
            <label class="pf-search-editor__weight-field">
              <span>Вес одного boost-термина</span>
              <a-input-number
                :value="model.boost_weight"
                :min="0"
                :step="0.5"
                class="pf-search-editor__weight-input"
                @update:value="setBoostWeight"
              />
            </label>
          </div>
        </a-collapse-panel>
      </a-collapse>
    </section>
  </div>
</template>

<style scoped lang="scss">
.pf-search-editor {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pf-search-editor__section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 18px 20px;

  h3 {
    font-size: 15px;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: var(--pf-text);
  }
}

.pf-search-editor__section-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;

  h3 {
    margin-bottom: 4px;
  }

  p {
    margin: 0;
    max-width: 680px;
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--pf-text-2);
  }
}

.pf-search-editor__hint {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--pf-text-2);
}

.pf-search-editor__empty {
  padding: 16px;
  border-radius: 11px;
  border: 1px dashed var(--pf-border-strong);
  font-size: 13px;
  color: var(--pf-text-2);
  background: var(--pf-surface-2);
}

.pf-search-editor__phrases {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pf-search-editor__phrase-row {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr) 96px 36px;
  align-items: center;
  gap: 8px;
}

.pf-search-editor__phrase-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 700;
  color: var(--pf-primary);
  background: var(--pf-primary-soft);
}

.pf-search-editor__phrase-weight {
  width: 96px;
}

.pf-search-editor__phrase-remove {
  width: 34px;
}

.pf-search-editor__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.pf-search-editor__tags {
  width: 100%;

  :deep(.ant-select-selector) {
    min-height: 42px;
    padding-top: 4px !important;
    padding-bottom: 4px !important;
    border-radius: 10px !important;
  }
}

.pf-search-editor__boost {
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.55;
}

.pf-search-editor__advanced {
  padding: 6px 20px;

  :deep(.ant-collapse-header) {
    padding-left: 0 !important;
    padding-right: 0 !important;
    font-weight: 600;
  }

  :deep(.ant-collapse-content-box) {
    padding: 8px 0 10px !important;
  }
}

.pf-search-editor__weights {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  padding-top: 6px;
}

.pf-search-editor__weight-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pf-text-2);
}

.pf-search-editor__weight-input {
  width: 140px;
}

@media (max-width: 760px) {
  .pf-search-editor__grid,
  .pf-search-editor__weights {
    grid-template-columns: 1fr;
  }

  .pf-search-editor__phrase-row {
    grid-template-columns: 24px minmax(0, 1fr) 78px 30px;
    gap: 6px;
  }

  .pf-search-editor__phrase-weight {
    width: 78px;
  }
}
</style>
