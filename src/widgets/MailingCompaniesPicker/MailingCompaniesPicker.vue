<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import type { TableColumnsType } from 'ant-design-vue';
import { ClearOutlined, SearchOutlined } from '@ant-design/icons-vue';

import { fetchCompanies, getErrorMessage } from '@/shared/api';
import type { CompanyResponse } from '@/shared/api/types';
import type { PickedMailingCompany } from '@/shared/lib/mailings';
import EmptyState from '@/shared/ui/EmptyState.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import TableSkeleton from '@/shared/ui/TableSkeleton.vue';

const PAGE_SIZE = 10;

const props = defineProps<{
  open: boolean;
  selected: PickedMailingCompany[];
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  confirm: [companies: PickedMailingCompany[]];
}>();

const selectedItems = ref<PickedMailingCompany[]>([]);
const searchInput = ref('');
const debouncedSearch = ref('');
const onlyWithWebsite = ref(false);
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
    onlyWithWebsite.value = false;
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

watch([onlyWithWebsite], () => {
  page.value = 1;
  selectAllChecked.value = false;
});

const query = useQuery({
  queryKey: computed(() => [
    'mailing-companies',
    {
      q: debouncedSearch.value,
      has_website: onlyWithWebsite.value ? true : undefined,
      page: page.value,
    },
  ]),
  queryFn: () =>
    fetchCompanies({
      q: debouncedSearch.value || undefined,
      has_website: onlyWithWebsite.value ? true : undefined,
      limit: PAGE_SIZE,
      offset: (page.value - 1) * PAGE_SIZE,
    }),
  enabled: computed(() => props.open),
  placeholderData: keepPreviousData,
});

const companies = computed<CompanyResponse[]>(() => query.data.value?.items ?? []);
const total = computed(() => query.data.value?.total ?? 0);
const initialLoading = computed(() => query.isPending.value && companies.value.length === 0);
const hasFilters = computed(() => Boolean(debouncedSearch.value || onlyWithWebsite.value));

const columns: TableColumnsType<CompanyResponse> = [
  { title: '', key: 'select', width: 44, align: 'center' },
  { title: 'Компания', key: 'name', width: 300 },
  { title: 'Сайт', key: 'website', width: 200 },
  { title: 'Регион', key: 'region', width: 160 },
];

const isSelected = (companyId: number): boolean => {
  return selectedItems.value.some((item) => item.id === companyId);
};

const toPicked = (company: CompanyResponse): PickedMailingCompany => {
  return {
    id: company.id,
    name: company.name,
    inn: company.inn,
    website: company.website,
  };
};

const toggleCompany = (company: CompanyResponse, checked: boolean): void => {
  if (checked) {
    if (!isSelected(company.id)) {
      selectedItems.value = [...selectedItems.value, toPicked(company)];
    }
  } else {
    selectAllChecked.value = false;
    selectedItems.value = selectedItems.value.filter((item) => item.id !== company.id);
  }
};

const loadAllFiltered = async (): Promise<CompanyResponse[]> => {
  const all: CompanyResponse[] = [];
  const limit = 200;
  let offset = 0;
  while (true) {
    const response = await fetchCompanies({
      q: debouncedSearch.value || undefined,
      has_website: onlyWithWebsite.value ? true : undefined,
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

const resetFilters = (): void => {
  searchInput.value = '';
  debouncedSearch.value = '';
  onlyWithWebsite.value = false;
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
    title="Выбор компаний"
    width="min(820px, 100vw)"
    :destroy-on-close="true"
    @close="close"
  >
    <div class="pf-company-picker">
      <div class="pf-company-picker__toolbar">
        <a-input
          v-model:value="searchInput"
          allow-clear
          placeholder="Поиск по названию, ИНН или сайту"
          class="pf-company-picker__search"
        >
          <template #prefix><SearchOutlined /></template>
        </a-input>
        <a-checkbox v-model:checked="onlyWithWebsite">Только с сайтом</a-checkbox>
        <a-button :disabled="!hasFilters" @click="resetFilters">
          <template #icon><ClearOutlined /></template>
          Сбросить
        </a-button>
      </div>

      <div class="pf-company-picker__select-all">
        <a-checkbox
          :checked="selectAllChecked"
          :disabled="total === 0 || selectingAll"
          @update:checked="toggleAll"
        >
          {{ selectingAll ? 'Загрузка…' : 'Выбрать всех' }}
        </a-checkbox>
      </div>

      <TableSkeleton v-if="initialLoading" :rows="5" />

      <div v-else-if="query.isError.value" class="pf-card">
        <ErrorState
          title="Не удалось загрузить компании"
          :description="getErrorMessage(query.error.value)"
          @retry="query.refetch()"
        />
      </div>

      <template v-else>
        <a-table
          v-if="companies.length > 0"
          :columns="columns"
          :data-source="companies"
          :pagination="false"
          row-key="id"
          :scroll="{ x: 700 }"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'select'">
              <a-checkbox
                :checked="isSelected(record.id)"
                @update:checked="toggleCompany(record, $event)"
              />
            </template>
            <template v-else-if="column.key === 'name'">
              <div class="pf-company-picker__company">
                <strong>{{ record.name }}</strong>
                <span class="pf-mono">
                  {{ record.inn ? `ИНН ${record.inn}` : 'ИНН не указан' }}
                </span>
              </div>
            </template>
            <template v-else-if="column.key === 'website'">
              <span v-if="record.website" class="pf-company-picker__website">
                {{ record.website_domain ?? record.website }}
              </span>
              <span v-else class="pf-muted">—</span>
            </template>
            <template v-else-if="column.key === 'region'">
              <span>{{ record.region ?? record.region_code ?? '—' }}</span>
              <span v-if="record.city" class="pf-company-picker__sub">{{ record.city }}</span>
            </template>
          </template>
        </a-table>
        <EmptyState
          v-else
          title="Компании не найдены"
          :description="hasFilters ? 'Попробуйте изменить фильтры.' : 'В базе пока нет компаний.'"
        />

        <div v-if="total > PAGE_SIZE" class="pf-company-picker__pagination">
          <span class="pf-muted">Всего компаний: {{ total }}</span>
          <a-pagination
            :current="page"
            :page-size="PAGE_SIZE"
            :total="total"
            :show-size-changer="false"
            @change="onPageChange"
          />
        </div>
      </template>

      <div class="pf-company-picker__footer">
        <span class="pf-muted">Выбрано компаний: {{ selectedItems.length }}</span>
        <div class="pf-company-picker__footer-actions">
          <a-button @click="close">Отмена</a-button>
          <a-button type="primary" @click="confirm">Добавить выбранные</a-button>
        </div>
      </div>
    </div>
  </a-drawer>
</template>

<style scoped lang="scss">
.pf-company-picker {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pf-company-picker__toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.pf-company-picker__search {
  flex: 1 1 240px;
  min-width: 200px;
}

.pf-company-picker__select-all {
  display: flex;
  align-items: center;
  min-height: 24px;
}

.pf-company-picker__company {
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
    color: var(--pf-text-3);
  }
}

.pf-company-picker__website {
  font-size: 12.5px;
  word-break: break-all;
}

.pf-company-picker__sub {
  display: block;
  font-size: 11.5px;
  color: var(--pf-text-3);
}

.pf-company-picker__pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 8px;
}

.pf-company-picker__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 14px;
  border-top: 1px solid var(--pf-border);
  margin-top: 4px;
}

.pf-company-picker__footer-actions {
  display: flex;
  gap: 10px;
}
</style>
