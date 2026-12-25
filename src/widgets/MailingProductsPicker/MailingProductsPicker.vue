<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import type { TableColumnsType } from 'ant-design-vue';
import { ClearOutlined, SearchOutlined } from '@ant-design/icons-vue';

import { productDisplayName } from '@/entities/product';
import { fetchIndustries, fetchItems, getErrorMessage } from '@/shared/api';
import type { ItemResponse } from '@/shared/api/types';
import { flattenIndustryOptions } from '@/shared/lib/industries';
import type { PickedMailingProduct } from '@/shared/lib/mailings';
import EmptyState from '@/shared/ui/EmptyState.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import TableSkeleton from '@/shared/ui/TableSkeleton.vue';

const PAGE_SIZE = 10;

const props = defineProps<{
  open: boolean;
  selected: PickedMailingProduct[];
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  confirm: [products: PickedMailingProduct[]];
}>();

const selectedItems = ref<PickedMailingProduct[]>([]);
const searchInput = ref('');
const debouncedSearch = ref('');
const industryFilter = ref<number | undefined>(undefined);
const page = ref(1);
const selectingAll = ref(false);
const selectAllChecked = ref(false);
let searchTimer: ReturnType<typeof setTimeout> | undefined;

watch(
  () => [props.open, props.selected] as const,
  ([open, selected]) => {
    if (!open) return;
    selectedItems.value = selected.map((item) => ({ ...item }));
    searchInput.value = '';
    debouncedSearch.value = '';
    industryFilter.value = undefined;
    page.value = 1;
    selectAllChecked.value = false;
  },
  { immediate: true },
);

watch(searchInput, (value) => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    debouncedSearch.value = value.trim();
    page.value = 1;
    selectAllChecked.value = false;
  }, 320);
});

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer);
});

watch([industryFilter], () => {
  page.value = 1;
  selectAllChecked.value = false;
});

const itemsQuery = useQuery({
  queryKey: computed(() => [
    'mailing-products',
    {
      q: debouncedSearch.value,
      industry_id: industryFilter.value ?? null,
      page: page.value,
    },
  ]),
  queryFn: () =>
    fetchItems({
      q: debouncedSearch.value || undefined,
      industry_id: industryFilter.value,
      limit: PAGE_SIZE,
      offset: (page.value - 1) * PAGE_SIZE,
    }),
  enabled: computed(() => props.open),
  placeholderData: keepPreviousData,
});

const industriesQuery = useQuery({
  queryKey: ['industries'],
  queryFn: fetchIndustries,
  enabled: computed(() => props.open),
  staleTime: 60 * 1000,
});

const items = computed<ItemResponse[]>(() => itemsQuery.data.value?.items ?? []);
const total = computed(() => itemsQuery.data.value?.total ?? 0);
const initialLoading = computed(() => itemsQuery.isPending.value && items.value.length === 0);
const industryOptions = computed(() =>
  flattenIndustryOptions(industriesQuery.data.value ?? []).map((option) => ({
    value: option.value,
    label: option.label,
  })),
);

const columns: TableColumnsType<ItemResponse> = [
  { title: '', key: 'select', width: 44, align: 'center' },
  { title: 'Товар', key: 'name', width: 330 },
  { title: 'Артикул', key: 'article', width: 120 },
];

const isSelected = (itemId: number): boolean => {
  return selectedItems.value.some((item) => item.id === itemId);
};

const toPicked = (item: ItemResponse): PickedMailingProduct => {
  return {
    id: item.id,
    name: productDisplayName(item),
    article: item.article,
    url: item.url,
  };
};

const toggleItem = (item: ItemResponse, checked: boolean): void => {
  if (checked) {
    if (!isSelected(item.id)) {
      selectedItems.value = [...selectedItems.value, toPicked(item)];
    }
  } else {
    selectAllChecked.value = false;
    selectedItems.value = selectedItems.value.filter((entry) => entry.id !== item.id);
  }
};

const loadAllFiltered = async (): Promise<ItemResponse[]> => {
  const all: ItemResponse[] = [];
  const limit = 500;
  let offset = 0;
  while (true) {
    const response = await fetchItems({
      q: debouncedSearch.value || undefined,
      industry_id: industryFilter.value,
      limit,
      offset,
    });
    all.push(...response.items);
    offset += response.items.length;
    if (response.items.length === 0 || offset >= response.total) break;
  }
  return all;
};

const toggleAll = async (checked: boolean): Promise<void> => {
  if (!checked) {
    selectedItems.value = [];
    selectAllChecked.value = false;
    return;
  }
  if (selectingAll.value) return;
  selectingAll.value = true;
  try {
    const all = await loadAllFiltered();
    selectedItems.value = all.map(toPicked);
    selectAllChecked.value = true;
  } catch (error) {
    message.error(getErrorMessage(error));
  } finally {
    selectingAll.value = false;
  }
};

const hasFilters = computed(
  () => Boolean(debouncedSearch.value || industryFilter.value !== undefined),
);

const resetFilters = (): void => {
  searchInput.value = '';
  debouncedSearch.value = '';
  industryFilter.value = undefined;
  page.value = 1;
  selectAllChecked.value = false;
};

const onPageChange = (nextPage: number): void => {
  page.value = nextPage;
};

const close = (): void => {
  emit('update:open', false);
};

const confirm = (): void => {
  emit('confirm', [...selectedItems.value]);
  emit('update:open', false);
};
</script>

<template>
  <a-drawer
    :open="open"
    title="Выбор товаров"
    width="min(820px, 100vw)"
    :destroy-on-close="true"
    @close="close"
  >
    <div class="pf-mailing-picker">
      <div class="pf-mailing-picker__toolbar">
        <a-input
          v-model:value="searchInput"
          allow-clear
          placeholder="Поиск по наименованию, артикулу, описанию…"
          class="pf-mailing-picker__search"
        >
          <template #prefix><SearchOutlined /></template>
        </a-input>
        <a-select
          v-model:value="industryFilter"
          :options="industryOptions"
          placeholder="Все сферы"
          allow-clear
          show-search
          option-filter-prop="label"
          class="pf-mailing-picker__select"
        />
        <a-button :disabled="!hasFilters" @click="resetFilters">
          <template #icon><ClearOutlined /></template>
          Сбросить
        </a-button>
      </div>

      <div class="pf-mailing-picker__select-all">
        <a-checkbox
          :checked="selectAllChecked"
          :disabled="total === 0 || selectingAll"
          @update:checked="toggleAll"
        >
          {{ selectingAll ? 'Загрузка…' : 'Выбрать всех' }}
        </a-checkbox>
      </div>

      <TableSkeleton v-if="initialLoading" :rows="5" />

      <div v-else-if="itemsQuery.isError.value" class="pf-card">
        <ErrorState
          title="Не удалось загрузить товары"
          :description="getErrorMessage(itemsQuery.error.value)"
          @retry="itemsQuery.refetch()"
        />
      </div>

      <template v-else>
        <a-table
          v-if="items.length > 0"
          :columns="columns"
          :data-source="items"
          :pagination="false"
          row-key="id"
          :scroll="{ x: 520 }"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'select'">
              <a-checkbox
                :checked="isSelected(record.id)"
                @update:checked="toggleItem(record, $event)"
              />
            </template>
            <template v-else-if="column.key === 'name'">
              <div class="pf-mailing-picker__product">
                <span class="pf-mailing-picker__product-name">
                  {{ productDisplayName(record) }}
                </span>
                <span class="pf-mailing-picker__product-id pf-mono">ID {{ record.id }}</span>
              </div>
            </template>
            <template v-else-if="column.key === 'article'">
              <span v-if="record.article" class="pf-mono">{{ record.article }}</span>
              <span v-else class="pf-muted">—</span>
            </template>
          </template>
        </a-table>
        <EmptyState
          v-else
          title="Товары не найдены"
          :description="hasFilters ? 'Попробуйте изменить фильтры.' : 'В базе пока нет товаров.'"
        />

        <div v-if="total > PAGE_SIZE" class="pf-mailing-picker__pagination">
          <span class="pf-muted">Всего товаров: {{ total }}</span>
          <a-pagination
            :current="page"
            :page-size="PAGE_SIZE"
            :total="total"
            :show-size-changer="false"
            @change="onPageChange"
          />
        </div>
      </template>

      <div class="pf-mailing-picker__footer">
        <span class="pf-muted">Выбрано товаров: {{ selectedItems.length }}</span>
        <div class="pf-mailing-picker__footer-actions">
          <a-button @click="close">Отмена</a-button>
          <a-button type="primary" @click="confirm">Добавить выбранные</a-button>
        </div>
      </div>
    </div>
  </a-drawer>
</template>

<style scoped lang="scss">
.pf-mailing-picker {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pf-mailing-picker__toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.pf-mailing-picker__search {
  flex: 1 1 240px;
  min-width: 200px;
}

.pf-mailing-picker__select {
  width: 220px;
}

.pf-mailing-picker__select-all {
  display: flex;
  align-items: center;
  min-height: 24px;
}

.pf-mailing-picker__product {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.pf-mailing-picker__product-name {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.35;
}

.pf-mailing-picker__product-id {
  font-size: 11px;
  color: var(--pf-text-3);
}

.pf-mailing-picker__pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 8px;
}

.pf-mailing-picker__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 14px;
  border-top: 1px solid var(--pf-border);
  margin-top: 4px;
}

.pf-mailing-picker__footer-actions {
  display: flex;
  gap: 10px;
}

@media (max-width: 560px) {
  .pf-mailing-picker__select {
    width: 100%;
  }
}
</style>
