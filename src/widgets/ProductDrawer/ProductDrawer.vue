<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import {
  CalendarOutlined,
  ExportOutlined,
  GlobalOutlined,
  MailOutlined,
  PhoneOutlined,
  TagOutlined,
} from '@ant-design/icons-vue';

import { productDisplayName } from '@/entities/product';
import { fetchIndustries, getErrorMessage, updateItemIndustries } from '@/shared/api';
import type { ItemResponse } from '@/shared/api/types';
import { formatDateTime } from '@/shared/lib/format';
import { flattenIndustryOptions } from '@/shared/lib/industries';

const props = defineProps<{
  open: boolean;
  item: ItemResponse | null;
  sourceName?: string;
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  updated: [item: ItemResponse];
}>();

const queryClient = useQueryClient();
const industriesQuery = useQuery({
  queryKey: ['industries'],
  queryFn: fetchIndustries,
  staleTime: 60 * 1000,
});

const industryOptions = computed(() =>
  flattenIndustryOptions(industriesQuery.data.value ?? []).map((option) => ({
    value: option.value,
    label: option.label,
  })),
);

const selectedIndustryIds = ref<number[]>([]);
const lastSavedIndustryIds = ref<number[]>([]);
const savingIndustries = ref(false);
let pendingIndustryIds: number[] | null = null;

watch(
  () => props.item,
  (item) => {
    const ids = item ? item.industries.map((industry) => industry.id) : [];
    selectedIndustryIds.value = ids;
    lastSavedIndustryIds.value = ids;
    pendingIndustryIds = null;
  },
  { immediate: true },
);

const parseIndustryIds = (value: unknown): number[] => {
  const raw = Array.isArray(value) ? value : [];
  return [
    ...new Set(
      raw.map((entry) => Number(entry)).filter((entry) => Number.isFinite(entry)),
    ),
  ];
};

const sameIds = (first: number[], second: number[]): boolean => {
  return first.length === second.length && first.every((id) => second.includes(id));
};

const persistIndustries = async (industryIds: number[]): Promise<void> => {
  const item = props.item;
  if (!item) return;
  savingIndustries.value = true;
  try {
    const updated = await updateItemIndustries(item.id, industryIds);
    await queryClient.invalidateQueries({ queryKey: ['industries'] });
    if (props.item?.id !== item.id) return;
    const savedIds = updated.industries.map((industry) => industry.id);
    lastSavedIndustryIds.value = savedIds;
    selectedIndustryIds.value = savedIds;
    message.success('Сферы товара сохранены');
    emit('updated', updated);
  } catch (error) {
    if (props.item?.id === item.id) {
      selectedIndustryIds.value = [...lastSavedIndustryIds.value];
    }
    message.error(getErrorMessage(error));
  } finally {
    savingIndustries.value = false;
    if (pendingIndustryIds !== null) {
      const next = pendingIndustryIds;
      pendingIndustryIds = null;
      if (sameIds(next, lastSavedIndustryIds.value)) {
        selectedIndustryIds.value = [...lastSavedIndustryIds.value];
      } else {
        await persistIndustries(next);
      }
    }
  }
};

const saveIndustries = async (value: unknown): Promise<void> => {
  if (!props.item) return;
  const industryIds = parseIndustryIds(value);
  selectedIndustryIds.value = industryIds;
  if (savingIndustries.value) {
    pendingIndustryIds = industryIds;
    return;
  }
  await persistIndustries(industryIds);
};

const prettyValue = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

const close = (): void => {
  emit('update:open', false);
};
</script>

<template>
  <a-drawer
    :open="open"
    width="min(580px, 100vw)"
    placement="right"
    :body-style="{ padding: '0' }"
    :header-style="{ display: 'none' }"
    @close="close"
  >
    <template v-if="item">
      <div class="pf-product-drawer">
        <div class="pf-product-drawer__hero">
          <div class="pf-product-drawer__hero-top">
            <span class="pf-product-drawer__eyebrow">Карточка товара</span>
            <button type="button" class="pf-product-drawer__close" aria-label="Закрыть" @click="close">
              ✕
            </button>
          </div>
          <h2 class="pf-product-drawer__name">{{ productDisplayName(item) }}</h2>
          <div class="pf-product-drawer__hero-meta">
            <span class="pf-product-drawer__article pf-mono">
              <TagOutlined /> {{ item.article ?? 'Артикул не указан' }}
            </span>
          </div>
          <a
            class="pf-product-drawer__link"
            :href="item.url"
            target="_blank"
            rel="noopener noreferrer"
          >
            Открыть страницу источника <ExportOutlined />
          </a>
        </div>

        <div class="pf-product-drawer__body">
          <div class="pf-product-drawer__meta-grid">
            <div class="pf-product-drawer__meta-item">
              <GlobalOutlined />
              <div>
                <span>Источник</span>
                <strong>{{ sourceName ?? `Источник #${item.source_id}` }}</strong>
              </div>
            </div>
            <div class="pf-product-drawer__meta-item">
              <CalendarOutlined />
              <div>
                <span>Дата обнаружения</span>
                <strong>{{ formatDateTime(item.created_at) }}</strong>
              </div>
            </div>
          </div>

          <section class="pf-product-drawer__section">
            <h3>Сферы</h3>
            <a-alert
              v-if="industriesQuery.isError.value"
              type="warning"
              show-icon
              message="Не удалось загрузить сферы"
            />
            <a-select
              :value="selectedIndustryIds"
              :options="industryOptions"
              mode="multiple"
              placeholder="Выберите сферы"
              allow-clear
              show-search
              option-filter-prop="label"
              :loading="savingIndustries"
              class="pf-product-drawer__industries"
              @update:value="saveIndustries"
            />
          </section>

          <section class="pf-product-drawer__section">
            <h3>Контакты</h3>
            <div class="pf-product-drawer__contacts">
              <template v-if="item.emails.length > 0 || item.email">
                <a
                  v-for="email in item.emails.length > 0 ? item.emails : [item.email ?? '']"
                  :key="email"
                  class="pf-product-drawer__contact"
                  :href="`mailto:${email}`"
                >
                  <MailOutlined /> {{ email }}
                </a>
              </template>
              <template v-if="item.phones.length > 0 || item.phone">
                <a
                  v-for="phone in item.phones.length > 0 ? item.phones : [item.phone ?? '']"
                  :key="phone"
                  class="pf-product-drawer__contact"
                  :href="`tel:${phone.replace(/[^\d+]/g, '')}`"
                >
                  <PhoneOutlined /> {{ phone }}
                </a>
              </template>
              <span v-if="item.emails.length === 0 && !item.email && item.phones.length === 0 && !item.phone" class="pf-muted">
                Контакты не найдены
              </span>
            </div>
          </section>

          <section class="pf-product-drawer__section">
            <h3>Характеристики</h3>
            <div v-if="Object.keys(item.characteristics).length > 0" class="pf-product-drawer__chars">
              <div
                v-for="[key, value] in Object.entries(item.characteristics)"
                :key="key"
                class="pf-product-drawer__char-row"
              >
                <span class="pf-product-drawer__char-key">{{ key }}</span>
                <span class="pf-product-drawer__char-value">{{ prettyValue(value) }}</span>
              </div>
            </div>
            <span v-else class="pf-muted">Характеристики не указаны</span>
          </section>

          <section v-if="item.keywords.length > 0" class="pf-product-drawer__section">
            <h3>Ключевые слова</h3>
            <div class="pf-product-drawer__keywords">
              <a-tag v-for="keyword in item.keywords" :key="keyword" color="blue">{{ keyword }}</a-tag>
            </div>
          </section>

          <section class="pf-product-drawer__section pf-product-drawer__section--last">
            <h3>Служебная информация</h3>
            <div class="pf-product-drawer__service">
              <span>ID товара: <b class="pf-mono">{{ item.id }}</b></span>
              <span>Задача: <b class="pf-mono">#{{ item.run_id }}</b></span>
              <span v-if="item.page_id !== null">Страница: <b class="pf-mono">{{ item.page_id }}</b></span>
            </div>
            <div class="pf-product-drawer__url pf-mono">{{ item.url }}</div>
          </section>
        </div>
      </div>
    </template>
    <div v-else class="pf-product-drawer__empty">
      <a-skeleton active :paragraph="{ rows: 6 }" />
    </div>
  </a-drawer>
</template>

<style scoped lang="scss">
.pf-product-drawer {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  background: var(--pf-surface);
  color: var(--pf-text);
}

.pf-product-drawer__hero {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 22px 24px 20px;
  background:
    radial-gradient(120% 140% at 100% 0%, rgba(59, 130, 246, 0.18), transparent 55%),
    var(--pf-surface-2);
  border-bottom: 1px solid var(--pf-border);
}

.pf-product-drawer__hero-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.pf-product-drawer__eyebrow {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--pf-primary);
}

.pf-product-drawer__close {
  width: 32px;
  height: 32px;
  border: 1px solid var(--pf-border);
  border-radius: 10px;
  background: var(--pf-surface);
  color: var(--pf-text-2);
  cursor: pointer;
  font-size: 13px;

  &:hover {
    color: var(--pf-text);
    border-color: var(--pf-border-strong);
  }
}

.pf-product-drawer__name {
  font-size: 20px;
  font-weight: 750;
  line-height: 1.3;
  letter-spacing: -0.015em;
}

.pf-product-drawer__hero-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.pf-product-drawer__article {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: var(--pf-text-2);
}

.pf-product-drawer__score-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: var(--pf-text-2);
}

.pf-product-drawer__link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  margin-top: 2px;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}

.pf-product-drawer__body {
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding: 22px 24px 28px;
}

.pf-product-drawer__meta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.pf-product-drawer__meta-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--pf-surface-2);
  border: 1px solid var(--pf-border);
  font-size: 18px;
  color: var(--pf-primary);

  div {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  span {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--pf-text-3);
  }

  strong {
    font-size: 13px;
    font-weight: 600;
    color: var(--pf-text);
  }
}

.pf-product-drawer__industries {
  width: 100%;
}

.pf-product-drawer__section {
  display: flex;
  flex-direction: column;
  gap: 10px;

  h3 {
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--pf-text-3);
  }

  &--last {
    padding-top: 18px;
    border-top: 1px dashed var(--pf-border);
  }
}

.pf-product-drawer__contacts {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pf-product-drawer__contact {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  width: fit-content;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--pf-text);
  text-decoration: none;

  :deep(.anticon) {
    color: var(--pf-primary);
  }

  &:hover {
    color: var(--pf-primary);
  }
}

.pf-product-drawer__chars {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--pf-border);
  border-radius: 12px;
  overflow: hidden;
}

.pf-product-drawer__char-row {
  display: grid;
  grid-template-columns: 46% 54%;
  gap: 12px;
  padding: 9px 13px;
  font-size: 13px;

  &:nth-child(odd) {
    background: var(--pf-surface-2);
  }
}

.pf-product-drawer__char-key {
  color: var(--pf-text-2);
}

.pf-product-drawer__char-value {
  color: var(--pf-text);
  font-weight: 500;
  word-break: break-word;
}

.pf-product-drawer__keywords {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.pf-product-drawer__service {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  font-size: 12.5px;
  color: var(--pf-text-2);

  b {
    color: var(--pf-text);
  }
}

.pf-product-drawer__url {
  padding: 9px 12px;
  border-radius: 10px;
  font-size: 11.5px;
  color: var(--pf-text-2);
  background: var(--pf-surface-2);
  border: 1px solid var(--pf-border);
  word-break: break-all;
}

.pf-product-drawer__empty {
  padding: 28px 24px;
}

@media (max-width: 560px) {
  .pf-product-drawer__meta-grid {
    grid-template-columns: 1fr;
  }

  .pf-product-drawer__hero,
  .pf-product-drawer__body {
    padding-left: 18px;
    padding-right: 18px;
  }
}
</style>
