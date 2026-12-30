<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import type { TableColumnsType } from 'ant-design-vue';
import {
  ClearOutlined,
  DownloadOutlined,
  ReloadOutlined,
  SearchOutlined,
  ShoppingOutlined,
} from '@ant-design/icons-vue';

import { runStatusLabel } from '@/entities/run';
import { productDisplayName } from '@/entities/product';
import type { ExportFormat, ItemResponse } from '@/shared/api/types';
import { downloadProductsExport, getErrorMessage } from '@/shared/api';
import { fetchItems } from '@/shared/api/items';
import { fetchRunItems, fetchRuns } from '@/shared/api/runs';
import { fetchSources } from '@/shared/api/sources';
import { formatDateTime } from '@/shared/lib/format';
import EmptyState from '@/shared/ui/EmptyState.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import TableSkeleton from '@/shared/ui/TableSkeleton.vue';
import ProductDrawer from '@/widgets/ProductDrawer/ProductDrawer.vue';

const props = withDefaults(
  defineProps<{
    runId?: number;
    industryId?: number;
    showRunFilter?: boolean;
    showExport?: boolean;
    syncUrl?: boolean;
  }>(),
  {
    showRunFilter: true,
    showExport: true,
    syncUrl: false,
  },
);

const PAGE_SIZE = 50;

type ProductSortKey =
  | 'name'
  | 'article'
  | 'contacts'
  | 'source'
  | 'keywords'
  | 'industries'
  | 'created_at';

const SORT_KEYS: ProductSortKey[] = [
  'name',
  'article',
  'contacts',
  'source',
  'keywords',
  'industries',
  'created_at',
];

const route = useRoute();
const router = useRouter();
const queryClient = useQueryClient();

const queryString = (value: unknown): string => {
  if (Array.isArray(value)) {
    const first: unknown = value[0];
    return typeof first === 'string' ? first : '';
  }
  return typeof value === 'string' ? value : '';
};

const queryPositiveInt = (value: unknown): number | undefined => {
  const raw = queryString(value);
  if (!raw) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : undefined;
};

const parseSortBy = (value: unknown): ProductSortKey | null => {
  const raw = queryString(value);
  return (SORT_KEYS as string[]).includes(raw) ? (raw as ProductSortKey) : null;
};

const normalizeQuery = (query: Record<string, unknown>): Record<string, string> => {
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    const text = queryString(value);
    if (text) normalized[key] = text;
  }
  return normalized;
};

const queryMatches = (current: Record<string, unknown>, desired: Record<string, string>): boolean => {
  const normalized = normalizeQuery(current);
  const keys = new Set([...Object.keys(normalized), ...Object.keys(desired)]);
  for (const key of keys) {
    if ((normalized[key] ?? '') !== (desired[key] ?? '')) return false;
  }
  return true;
};

const runIdFilter = ref<number | undefined>(
  props.syncUrl ? queryPositiveInt(route.query.run_id) : undefined,
);
const sourceIdFilter = ref<number | undefined>(
  props.syncUrl ? queryPositiveInt(route.query.source_id) : undefined,
);
const searchInput = ref(props.syncUrl ? queryString(route.query.q) : '');
const debouncedSearch = ref(searchInput.value);
const page = ref(props.syncUrl ? (queryPositiveInt(route.query.page) ?? 1) : 1);
const sortBy = ref<ProductSortKey | null>(
  props.syncUrl ? parseSortBy(route.query.sort_by) : null,
);
const sortOrder = ref<'asc' | 'desc' | null>(
  props.syncUrl && sortBy.value
    ? queryString(route.query.sort_order) === 'desc'
      ? 'desc'
      : 'asc'
    : null,
);

let searchTimer: number | null = null;

const desiredQuery = (): Record<string, string> => {
  const query: Record<string, string> = {};
  if (runIdFilter.value) query.run_id = String(runIdFilter.value);
  if (sourceIdFilter.value) query.source_id = String(sourceIdFilter.value);
  if (debouncedSearch.value) query.q = debouncedSearch.value;
  if (sortBy.value && sortOrder.value) {
    query.sort_by = sortBy.value;
    query.sort_order = sortOrder.value;
  }
  if (page.value > 1) query.page = String(page.value);
  return query;
};

const pushQuery = (): void => {
  if (!props.syncUrl) return;
  const desired = desiredQuery();
  if (queryMatches(route.query, desired)) return;
  void router.replace({ query: desired });
};

watch([runIdFilter, sourceIdFilter, debouncedSearch, page, sortBy, sortOrder], () => {
  pushQuery();
});

if (props.syncUrl) {
  watch(
    () => route.query,
    (query) => {
      const desired = desiredQuery();
      if (queryMatches(query, desired)) return;
      const nextSearch = queryString(query.q);
      runIdFilter.value = queryPositiveInt(query.run_id);
      sourceIdFilter.value = queryPositiveInt(query.source_id);
      searchInput.value = nextSearch;
      debouncedSearch.value = nextSearch;
      sortBy.value = parseSortBy(query.sort_by);
      sortOrder.value = sortBy.value
        ? queryString(query.sort_order) === 'desc'
          ? 'desc'
          : 'asc'
        : null;
      page.value = queryPositiveInt(query.page) ?? 1;
    },
  );
}

watch(
  () => props.industryId,
  () => {
    page.value = 1;
  },
);

watch(searchInput, (value) => {
  if (value === debouncedSearch.value) return;
  if (searchTimer !== null) window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    debouncedSearch.value = value.trim();
    page.value = 1;
    searchTimer = null;
  }, 320);
});

const applySearchNow = (): void => {
  if (searchTimer !== null) {
    window.clearTimeout(searchTimer);
    searchTimer = null;
  }
  debouncedSearch.value = searchInput.value.trim();
  page.value = 1;
};

const resetFilters = (): void => {
  if (searchTimer !== null) {
    window.clearTimeout(searchTimer);
    searchTimer = null;
  }
  runIdFilter.value = undefined;
  sourceIdFilter.value = undefined;
  searchInput.value = '';
  debouncedSearch.value = '';
  sortBy.value = null;
  sortOrder.value = null;
  page.value = 1;
};

onBeforeUnmount(() => {
  if (searchTimer !== null) window.clearTimeout(searchTimer);
});

const itemsQuery = useQuery({
  queryKey: computed(() =>
    props.runId
      ? [
          'task',
          props.runId,
          'items',
          {
            source_id: sourceIdFilter.value,
            q: debouncedSearch.value,
            sort_by: sortBy.value,
            sort_order: sortOrder.value,
            page: page.value,
            industry_id: props.industryId ?? null,
          },
        ]
      : [
          'products',
          {
            run_id: runIdFilter.value,
            source_id: sourceIdFilter.value,
            q: debouncedSearch.value,
            sort_by: sortBy.value,
            sort_order: sortOrder.value,
            page: page.value,
            industry_id: props.industryId ?? null,
          },
        ],
  ),
  queryFn: () => {
    const common = {
      source_id: sourceIdFilter.value,
      q: debouncedSearch.value || undefined,
      industry_id: props.industryId,
      sort_by: sortBy.value ?? undefined,
      sort_order: sortOrder.value ?? undefined,
      limit: PAGE_SIZE,
      offset: (page.value - 1) * PAGE_SIZE,
    };
    if (props.runId) {
      return fetchRunItems(props.runId, common);
    }
    return fetchItems({ ...common, run_id: runIdFilter.value });
  },
  placeholderData: keepPreviousData,
});

const sourcesQuery = useQuery({
  queryKey: ['sources'],
  queryFn: fetchSources,
  staleTime: 5 * 60 * 1000,
});

const runsQuery = useQuery({
  queryKey: ['tasks', 'filter-options'],
  queryFn: () => fetchRuns({ limit: 100, offset: 0 }),
  enabled: computed(() => props.showRunFilter),
  staleTime: 30 * 1000,
});

const items = computed<ItemResponse[]>(() => itemsQuery.data.value?.items ?? []);
const total = computed(() => itemsQuery.data.value?.total ?? 0);
const isInitialLoading = computed(() => itemsQuery.isPending.value && items.value.length === 0);

const sourceNameMap = computed(() => {
  const map = new Map<number, string>();
  for (const source of sourcesQuery.data.value ?? []) {
    map.set(source.id, source.name);
  }
  return map;
});

const sourceOptions = computed(() =>
  (sourcesQuery.data.value ?? []).map((source) => ({
    value: source.id,
    label: source.name,
  })),
);

const taskOptions = computed(() =>
  (runsQuery.data.value?.items ?? []).map((run) => ({
    value: run.id,
    label: `#${run.id} · ${runStatusLabel(run.status)}`,
  })),
);

const hasFilterCriteria = computed(() =>
  Boolean(runIdFilter.value || sourceIdFilter.value || debouncedSearch.value),
);
const hasActiveFilters = computed(
  () => hasFilterCriteria.value || sortBy.value !== null,
);

const shownRange = computed(() => {
  if (total.value === 0) return '0';
  const start = (page.value - 1) * PAGE_SIZE + 1;
  const end = Math.min(total.value, start + items.value.length - 1);
  return `${start}–${end} из ${total.value}`;
});

const exporting = ref<ExportFormat | null>(null);

const exportProducts = async (format: ExportFormat): Promise<void> => {
  if (!props.showExport) return;
  exporting.value = format;
  try {
    await downloadProductsExport(
      {
        run_id: runIdFilter.value,
        source_id: sourceIdFilter.value,
        q: debouncedSearch.value || undefined,
        industry_id: props.industryId,
        sort_by: sortBy.value ?? undefined,
        sort_order: sortOrder.value ?? undefined,
      },
      format,
    );
    message.success(`Экспорт ${format.toUpperCase()} сформирован`);
  } catch (error) {
    message.error(getErrorMessage(error));
  } finally {
    exporting.value = null;
  }
};

const columns = computed<TableColumnsType<ItemResponse>>(() => {
  const sortable = (key: ProductSortKey, title: string, width: number) => ({
    title,
    key,
    width,
    sorter: true,
    sortDirections: ['ascend', 'descend'] as ('ascend' | 'descend')[],
    sortOrder:
      sortBy.value === key && sortOrder.value
        ? sortOrder.value === 'asc'
          ? ('ascend' as const)
          : ('descend' as const)
        : null,
  });
  return [
    sortable('name', 'Наименование', 250),
    sortable('article', 'Артикул', 105),
    sortable('contacts', 'Контакты', 160),
    sortable('source', 'Источник', 105),
    sortable('keywords', 'Ключевые слова', 160),
    sortable('industries', 'Сферы', 150),
    sortable('created_at', 'Дата', 150),
  ];
});

interface TableSorter {
  columnKey?: string;
  order?: 'ascend' | 'descend' | null;
}

const onTableChange = (
  _pagination: unknown,
  _filters: unknown,
  sorter: TableSorter | TableSorter[],
): void => {
  const active = Array.isArray(sorter) ? sorter[0] : sorter;
  const key = active?.columnKey as ProductSortKey | undefined;
  if (key && SORT_KEYS.includes(key) && active?.order) {
    sortBy.value = key;
    sortOrder.value = active.order === 'ascend' ? 'asc' : 'desc';
  } else {
    sortBy.value = null;
    sortOrder.value = null;
  }
  page.value = 1;
};

const drawerOpen = ref(false);
const selectedItem = ref<ItemResponse | null>(null);

const openItem = (item: ItemResponse): void => {
  selectedItem.value = item;
  drawerOpen.value = true;
};

const sourceName = (sourceId: number): string => {
  return sourceNameMap.value.get(sourceId) ?? `Источник #${sourceId}`;
};

const customRow = (record: ItemResponse) => {
  return {
    onClick: () => openItem(record),
    class: 'pf-row-clickable',
  };
};

const onPageChange = (nextPage: number): void => {
  page.value = nextPage;
};

const onItemUpdated = (updated: ItemResponse): void => {
  selectedItem.value = updated;
  void queryClient.invalidateQueries({ queryKey: ['industries'] });
  void queryClient.invalidateQueries({ queryKey: ['products'] });
  void queryClient.invalidateQueries({ queryKey: ['task'] });
};
</script>

<template>
  <div class="pf-explorer">
    <div class="pf-explorer__toolbar pf-card">
      <div class="pf-explorer__filters">
        <a-select
          v-if="showRunFilter"
          v-model:value="runIdFilter"
          :options="taskOptions"
          placeholder="Все задачи"
          allow-clear
          show-search
          option-filter-prop="label"
          class="pf-explorer__select"
          :loading="runsQuery.isPending.value"
        />
        <a-select
          v-model:value="sourceIdFilter"
          :options="sourceOptions"
          placeholder="Все источники"
          allow-clear
          show-search
          option-filter-prop="label"
          class="pf-explorer__select"
        />
        <a-input
          v-model:value="searchInput"
          placeholder="Поиск по наименованию, артикулу, описанию, e-mail…"
          allow-clear
          class="pf-explorer__search"
          @press-enter="applySearchNow"
        >
          <template #prefix><SearchOutlined /></template>
        </a-input>
        <a-button :disabled="!hasActiveFilters" @click="resetFilters">
          <template #icon><ClearOutlined /></template>
          Сбросить
        </a-button>
      </div>

      <div v-if="showExport" class="pf-explorer__actions">
        <a-button
          :disabled="total === 0 || isInitialLoading"
          :loading="exporting === 'csv'"
          @click="exportProducts('csv')"
        >
          <template #icon><DownloadOutlined /></template>
          Экспорт CSV
        </a-button>
        <a-button
          :disabled="total === 0 || isInitialLoading"
          :loading="exporting === 'xlsx'"
          @click="exportProducts('xlsx')"
        >
          <template #icon><DownloadOutlined /></template>
          Экспорт XLSX
        </a-button>
      </div>
    </div>

    <TableSkeleton v-if="isInitialLoading" :rows="7" />

    <div v-else-if="itemsQuery.isError.value" class="pf-card">
      <ErrorState
        title="Не удалось загрузить товары"
        :description="getErrorMessage(itemsQuery.error.value)"
        @retry="itemsQuery.refetch()"
      />
    </div>

    <div v-else class="pf-explorer__result pf-card">
      <div v-if="items.length === 0" class="pf-explorer__empty">
        <EmptyState
          :title="
            industryId !== undefined && !hasFilterCriteria
              ? 'У сферы пока нет товаров'
              : 'Ничего не найдено'
          "
          :description="
            industryId !== undefined && !hasFilterCriteria
              ? 'Товары появятся здесь, когда парсер отнесёт их к этой сфере или вы назначите сферу в карточке товара.'
              : 'Попробуйте изменить фильтры или сбросить поисковый запрос.'
          "
        >
          <a-button v-if="hasActiveFilters" @click="resetFilters">
            <template #icon><ClearOutlined /></template>
            Сбросить фильтры
          </a-button>
        </EmptyState>
      </div>

      <a-spin v-else :spinning="itemsQuery.isFetching.value">
        <a-table
          :columns="columns"
          :data-source="items"
          :pagination="false"
          :custom-row="customRow"
          row-key="id"
          :scroll="{ x: 1050 }"
          @change="onTableChange"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'name'">
              <div class="pf-explorer__product">
                <span class="pf-explorer__product-icon"><ShoppingOutlined /></span>
                <div class="pf-explorer__product-text">
                  <span class="pf-explorer__product-name">{{ productDisplayName(record) }}</span>
                  <span class="pf-explorer__product-id pf-mono">ID {{ record.id }} · задача #{{ record.run_id }}</span>
                </div>
              </div>
            </template>
            <template v-else-if="column.key === 'article'">
              <span v-if="record.article" class="pf-mono pf-explorer__article">{{ record.article }}</span>
              <span v-else class="pf-muted">—</span>
            </template>
            <template v-else-if="column.key === 'contacts'">
              <div class="pf-explorer__contacts">
                <span v-if="record.email || record.emails?.length" class="pf-explorer__contact">
                  {{ record.email ?? record.emails[0] }}
                </span>
                <span v-if="record.phone || record.phones?.length" class="pf-explorer__contact pf-mono">
                  {{ record.phone ?? record.phones[0] }}
                </span>
                <span v-if="!record.email && !record.phone && !record.emails?.length && !record.phones?.length" class="pf-muted">
                  —
                </span>
              </div>
            </template>
            <template v-else-if="column.key === 'source'">
              <span class="pf-explorer__source">{{ sourceName(record.source_id) }}</span>
            </template>
            <template v-else-if="column.key === 'keywords'">
              <div class="pf-explorer__keywords">
                <a-tag v-for="keyword in record.keywords.slice(0, 2)" :key="keyword" color="blue">
                  {{ keyword }}
                </a-tag>
                <span v-if="record.keywords.length > 2" class="pf-explorer__more">
                  +{{ record.keywords.length - 2 }}
                </span>
                <span v-if="record.keywords.length === 0" class="pf-muted">—</span>
              </div>
            </template>
            <template v-else-if="column.key === 'industries'">
              <div class="pf-explorer__keywords">
                <a-tag
                  v-for="industry in (record.industries ?? []).slice(0, 2)"
                  :key="industry.id"
                  color="purple"
                >
                  {{ industry.name }}
                </a-tag>
                <span v-if="(record.industries ?? []).length > 2" class="pf-explorer__more">
                  +{{ record.industries.length - 2 }}
                </span>
                <span v-if="(record.industries ?? []).length === 0" class="pf-muted">—</span>
              </div>
            </template>
            <template v-else-if="column.key === 'created_at'">
              <span class="pf-explorer__date">{{ formatDateTime(record.created_at) }}</span>
            </template>
          </template>
        </a-table>

        <div class="pf-explorer__footer">
          <span class="pf-muted">Показано: {{ shownRange }}</span>
          <div class="pf-explorer__footer-right">
            <a-tooltip title="Обновить список">
              <a-button size="large" shape="circle" :loading="itemsQuery.isFetching.value" @click="itemsQuery.refetch()">
                <template #icon><ReloadOutlined /></template>
              </a-button>
            </a-tooltip>
            <a-pagination
              v-if="total > PAGE_SIZE"
              :current="page"
              :page-size="PAGE_SIZE"
              :total="total"
              :show-size-changer="false"
              @change="onPageChange"
            />
          </div>
        </div>
      </a-spin>
    </div>

    <ProductDrawer
      v-model:open="drawerOpen"
      :item="selectedItem"
      :source-name="selectedItem ? sourceName(selectedItem.source_id) : undefined"
      @updated="onItemUpdated"
    />
  </div>
</template>

<style scoped lang="scss">
.pf-explorer {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pf-explorer__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 14px 16px;
  flex-wrap: wrap;
}

.pf-explorer__filters {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  flex: 1 1 520px;
}

.pf-explorer__select {
  width: 190px;
}

.pf-explorer__search {
  width: 280px;
  flex: 1 1 220px;
  max-width: 360px;
}

.pf-explorer__actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.pf-explorer__result {
  overflow: hidden;
}

.pf-explorer__empty {
  padding: 8px 0;
}

.pf-explorer__product {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  min-width: 0;
}

.pf-explorer__product-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  font-size: 16px;
  color: var(--pf-primary);
  background: var(--pf-primary-soft);
}

.pf-explorer__product-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.pf-explorer__product-name {
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--pf-text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.pf-explorer__product-id {
  font-size: 11px;
  color: var(--pf-text-3);
}

.pf-explorer__article {
  font-size: 12px;
  font-weight: 600;
  color: var(--pf-text-2);
}

.pf-explorer__contacts {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.pf-explorer__contact {
  font-size: 12px;
  color: var(--pf-text-2);
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pf-explorer__source {
  font-size: 13px;
  color: var(--pf-text);
}

.pf-explorer__keywords {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.pf-explorer__more {
  font-size: 11px;
  font-weight: 600;
  color: var(--pf-text-3);
}

.pf-explorer__date {
  font-size: 12.5px;
  color: var(--pf-text-2);
  white-space: nowrap;
}

.pf-explorer__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-top: 1px solid var(--pf-border);
  flex-wrap: wrap;
}

.pf-explorer__footer-right {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

@media (max-width: 720px) {
  .pf-explorer__select {
    width: 100%;
  }

  .pf-explorer__search {
    width: 100%;
    max-width: none;
  }

  .pf-explorer__filters,
  .pf-explorer__actions {
    width: 100%;
  }

  .pf-explorer__actions :deep(.ant-btn) {
    flex: 1;
  }
}
</style>
