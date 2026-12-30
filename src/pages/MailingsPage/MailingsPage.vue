<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import type { TableColumnsType } from 'ant-design-vue';
import {
  ClearOutlined,
  DownloadOutlined,
  MailOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons-vue';

import { downloadMailingsExport, fetchMailings, getErrorMessage } from '@/shared/api';
import type { MailingDetailResponse, MailingResponse } from '@/shared/api/types';
import { formatDateTime } from '@/shared/lib/format';
import {
  mailingStatusColor,
  mailingStatusLabel,
  mailingStatusOptions,
} from '@/shared/lib/mailings';
import EmptyState from '@/shared/ui/EmptyState.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';
import TableSkeleton from '@/shared/ui/TableSkeleton.vue';
import MailingFormModal from '@/widgets/MailingFormModal/MailingFormModal.vue';

const PAGE_SIZE = 20;

const route = useRoute();
const router = useRouter();
const queryClient = useQueryClient();
const formOpen = ref(false);
const editingMailing = ref<MailingDetailResponse | null>(null);
const exporting = ref(false);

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

const searchInput = ref(queryString(route.query.q));
const debouncedSearch = ref(searchInput.value);
const statusFilter = ref<string | undefined>(queryString(route.query.status) || undefined);
const dateFrom = ref(queryString(route.query.date_from));
const dateTo = ref(queryString(route.query.date_to));

const COLUMN_SORT_FIELDS: Record<string, string> = {
  title: 'title',
  status: 'status',
  recipients: 'recipients_count',
  author: 'created_by',
  created_at: 'created_at',
};

const parseSortField = (value: unknown): string | null => {
  const raw = queryString(value);
  return Object.values(COLUMN_SORT_FIELDS).includes(raw) ? raw : null;
};

const sortBy = ref<string | null>(parseSortField(route.query.sort_by));
const sortOrder = ref<'asc' | 'desc' | null>(
  sortBy.value ? (queryString(route.query.sort_order) === 'desc' ? 'desc' : 'asc') : null,
);
const page = ref(queryPositiveInt(route.query.page) ?? 1);
let searchTimer: ReturnType<typeof setTimeout> | undefined;

const desiredQuery = (): Record<string, string> => {
  const query: Record<string, string> = {};
  if (debouncedSearch.value) query.q = debouncedSearch.value;
  if (statusFilter.value) query.status = statusFilter.value;
  if (dateFrom.value) query.date_from = dateFrom.value;
  if (dateTo.value) query.date_to = dateTo.value;
  if (sortBy.value && sortOrder.value) {
    query.sort_by = sortBy.value;
    query.sort_order = sortOrder.value;
  }
  if (page.value > 1) query.page = String(page.value);
  return query;
};

const pushQuery = (): void => {
  const desired = desiredQuery();
  if (queryMatches(route.query, desired)) return;
  void router.replace({ query: desired });
};

watch(
  [debouncedSearch, statusFilter, dateFrom, dateTo, sortBy, sortOrder, page],
  () => {
    pushQuery();
  },
);

watch(
  () => route.query,
  (query) => {
    if (queryMatches(query, desiredQuery())) return;
    const nextSearch = queryString(query.q);
    debouncedSearch.value = nextSearch;
    searchInput.value = nextSearch;
    statusFilter.value = queryString(query.status) || undefined;
    dateFrom.value = queryString(query.date_from);
    dateTo.value = queryString(query.date_to);
    sortBy.value = parseSortField(query.sort_by);
    sortOrder.value = sortBy.value
      ? queryString(query.sort_order) === 'desc'
        ? 'desc'
        : 'asc'
      : null;
    page.value = queryPositiveInt(query.page) ?? 1;
  },
);

watch(searchInput, (value) => {
  if (value === debouncedSearch.value) return;
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    debouncedSearch.value = value.trim();
    page.value = 1;
    searchTimer = undefined;
  }, 320);
});

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer);
});

const setStatus = (value: unknown): void => {
  statusFilter.value = typeof value === 'string' && value ? value : undefined;
  page.value = 1;
};

const onDateChange = (): void => {
  page.value = 1;
};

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
  const field = active?.columnKey ? COLUMN_SORT_FIELDS[active.columnKey] : undefined;
  if (field && active?.order) {
    sortBy.value = field;
    sortOrder.value = active.order === 'ascend' ? 'asc' : 'desc';
  } else {
    sortBy.value = null;
    sortOrder.value = null;
  }
  page.value = 1;
};

const hasFilterCriteria = computed(
  () =>
    Boolean(
      debouncedSearch.value || statusFilter.value || dateFrom.value || dateTo.value,
    ),
);
const hasActiveFilters = computed(
  () => hasFilterCriteria.value || sortBy.value !== null,
);

const resetFilters = (): void => {
  if (searchTimer) {
    clearTimeout(searchTimer);
    searchTimer = undefined;
  }
  searchInput.value = '';
  debouncedSearch.value = '';
  statusFilter.value = undefined;
  dateFrom.value = '';
  dateTo.value = '';
  sortBy.value = null;
  sortOrder.value = null;
  page.value = 1;
};

const listQuery = useQuery({
  queryKey: computed(() => [
    'mailings',
    {
      q: debouncedSearch.value,
      status: statusFilter.value ?? null,
      date_from: dateFrom.value || null,
      date_to: dateTo.value || null,
      sort_by: sortBy.value,
      sort_order: sortOrder.value,
      page: page.value,
    },
  ]),
  queryFn: () =>
    fetchMailings({
      q: debouncedSearch.value || undefined,
      status: statusFilter.value,
      date_from: dateFrom.value || undefined,
      date_to: dateTo.value || undefined,
      sort_by: sortBy.value ?? undefined,
      sort_order: sortOrder.value ?? undefined,
      limit: PAGE_SIZE,
      offset: (page.value - 1) * PAGE_SIZE,
    }),
  placeholderData: keepPreviousData,
  refetchInterval: (query) => {
    const data = query.state.data as { items?: MailingResponse[] } | undefined;
    const hasActive = data?.items?.some(
      (item) => item.status === 'queued' || item.status === 'running',
    );
    return hasActive ? 2000 : false;
  },
});

const mailings = computed<MailingResponse[]>(() => listQuery.data.value?.items ?? []);
const total = computed(() => listQuery.data.value?.total ?? 0);
const initialLoading = computed(
  () => listQuery.isPending.value && mailings.value.length === 0,
);

const statusOptions = computed(() => mailingStatusOptions());

const columns = computed<TableColumnsType<MailingResponse>>(() => {
  const sortOrderFor = (columnKey: string): 'ascend' | 'descend' | null => {
    const field = COLUMN_SORT_FIELDS[columnKey];
    if (!field || sortBy.value !== field || !sortOrder.value) return null;
    return sortOrder.value === 'asc' ? 'ascend' : 'descend';
  };
  const sortable = (columnKey: string) => ({
    sorter: true,
    sortDirections: ['ascend', 'descend'] as ('ascend' | 'descend')[],
    sortOrder: sortOrderFor(columnKey),
  });
  return [
    { title: 'Рассылка', key: 'title', width: 300, ...sortable('title') },
    { title: 'Статус', key: 'status', width: 150, ...sortable('status') },
    { title: 'Получатели', key: 'recipients', width: 140, ...sortable('recipients') },
    { title: 'Автор', key: 'author', width: 120, ...sortable('author') },
    { title: 'Создана', key: 'created_at', width: 180, ...sortable('created_at') },
  ];
});

const openCreate = (): void => {
  editingMailing.value = null;
  formOpen.value = true;
};

const openDetail = (mailing: MailingResponse): void => {
  void router.push({ name: 'mailing-detail', params: { id: mailing.id } });
};

const onSaved = async (saved: MailingDetailResponse): Promise<void> => {
  await queryClient.invalidateQueries({ queryKey: ['mailings'] });
  await queryClient.invalidateQueries({ queryKey: ['mailing', saved.id] });
};

const refresh = (): void => {
  void listQuery.refetch();
};

const exportMailings = async (): Promise<void> => {
  if (exporting.value) return;
  exporting.value = true;
  try {
    await downloadMailingsExport({
      q: debouncedSearch.value || undefined,
      status: statusFilter.value || undefined,
      date_from: dateFrom.value || undefined,
      date_to: dateTo.value || undefined,
      sort_by: sortBy.value ?? undefined,
      sort_order: sortOrder.value ?? undefined,
    });
    message.success('Экспорт XLSX сформирован');
  } catch (error) {
    message.error(getErrorMessage(error));
  } finally {
    exporting.value = false;
  }
};

const onPageChange = (nextPage: number): void => {
  page.value = nextPage;
};

const customRow = (record: MailingResponse) => {
  return {
    onClick: () => openDetail(record),
    class: 'pf-row-clickable',
  };
};
</script>

<template>
  <div class="pf-page">
    <PageHeader
      eyebrow="Рассылки"
      title="Рассылки"
      subtitle="История рассылок: получатели, вложения и результаты отправки"
    >
      <template #actions>
        <a-button size="large" :loading="listQuery.isFetching.value" @click="refresh">
          <template #icon><ReloadOutlined /></template>
          Обновить
        </a-button>
        <a-button
          size="large"
          :loading="exporting"
          :disabled="total === 0 || initialLoading || exporting"
          @click="exportMailings"
        >
          <template #icon><DownloadOutlined /></template>
          Экспорт XLSX
        </a-button>
        <a-button type="primary" size="large" @click="openCreate">
          <template #icon><PlusOutlined /></template>
          Создать рассылку
        </a-button>
      </template>
    </PageHeader>

    <div class="pf-card pf-mailings__toolbar">
      <div class="pf-mailings__filters">
        <a-input
          v-model:value="searchInput"
          allow-clear
          placeholder="Поиск по названию или теме"
          class="pf-mailings__search"
        >
          <template #prefix><SearchOutlined /></template>
        </a-input>
        <a-select
          :value="statusFilter"
          :options="statusOptions"
          placeholder="Все статусы"
          allow-clear
          show-search
          option-filter-prop="label"
          class="pf-mailings__select"
          @update:value="setStatus"
        />
        <div class="pf-mailings__dates">
          <a-input
            v-model:value="dateFrom"
            type="date"
            placeholder="Дата с"
            class="pf-mailings__date"
            @change="onDateChange"
          />
          <span class="pf-muted">—</span>
          <a-input
            v-model:value="dateTo"
            type="date"
            placeholder="Дата по"
            class="pf-mailings__date"
            @change="onDateChange"
          />
        </div>
        <a-button
          class="pf-mailings__reset"
          :disabled="!hasActiveFilters"
          @click="resetFilters"
        >
          <template #icon><ClearOutlined /></template>
          Сбросить
        </a-button>
      </div>
    </div>

    <div v-if="initialLoading" class="pf-card">
      <TableSkeleton :rows="5" />
    </div>

    <div v-else-if="listQuery.isError.value && mailings.length === 0" class="pf-card">
      <ErrorState
        title="Не удалось загрузить рассылки"
        :description="getErrorMessage(listQuery.error.value)"
        @retry="listQuery.refetch()"
      />
    </div>

    <div v-else class="pf-mailings pf-card">
      <a-spin :spinning="listQuery.isFetching.value">
        <a-table
          v-if="mailings.length > 0"
          :columns="columns"
          :data-source="mailings"
          :pagination="false"
          :custom-row="customRow"
          row-key="id"
          :scroll="{ x: 900 }"
          @change="onTableChange"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'title'">
              <div class="pf-mailings__title">
                <span class="pf-mailings__icon"><MailOutlined /></span>
                <div>
                  <strong>{{ record.title }}</strong>
                  <span>{{ record.subject }}</span>
                </div>
              </div>
            </template>
            <template v-else-if="column.key === 'status'">
              <a-tag :color="mailingStatusColor(record.status)">
                {{ mailingStatusLabel(record.status) }}
              </a-tag>
            </template>
            <template v-else-if="column.key === 'recipients'">
              <span>{{ record.sent_count }} / {{ record.recipients_count }}</span>
            </template>
            <template v-else-if="column.key === 'author'">
              <span>{{ record.created_by ?? '—' }}</span>
            </template>
            <template v-else-if="column.key === 'created_at'">
              <span class="pf-mailings__date">{{ formatDateTime(record.created_at) }}</span>
            </template>
          </template>
        </a-table>

        <EmptyState
          v-else-if="hasFilterCriteria"
          title="Ничего не найдено"
          description="Попробуйте изменить фильтры или сбросить поисковый запрос."
        >
          <a-button @click="resetFilters">
            <template #icon><ClearOutlined /></template>
            Сбросить фильтры
          </a-button>
        </EmptyState>

        <EmptyState
          v-else
          title="Рассылок пока нет"
          description="Создайте первую рассылку: выберите получателей и заполните письмо."
        >
          <a-button type="primary" @click="openCreate">Создать рассылку</a-button>
        </EmptyState>
      </a-spin>

      <div v-if="total > PAGE_SIZE" class="pf-mailings__footer">
        <span class="pf-muted">Всего рассылок: {{ total }}</span>
        <a-pagination
          :current="page"
          :page-size="PAGE_SIZE"
          :total="total"
          :show-size-changer="false"
          @change="onPageChange"
        />
      </div>
    </div>

    <MailingFormModal
      v-model:open="formOpen"
      :mailing="editingMailing"
      @saved="onSaved"
    />
  </div>
</template>

<style scoped lang="scss">
.pf-mailings__toolbar {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px;
}

.pf-mailings__filters {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.pf-mailings__search {
  width: 280px;
  flex: 1 1 220px;
  max-width: 360px;
}

.pf-mailings__select {
  width: 170px;
}

.pf-mailings__dates {
  display: flex;
  align-items: center;
  gap: 6px;
}

.pf-mailings__date {
  width: 140px;
}

.pf-mailings__reset {
  margin-left: auto;
}

.pf-mailings {
  overflow: hidden;
}

.pf-mailings :deep(.ant-spin-nested-loading),
.pf-mailings :deep(.ant-spin-container) {
  min-height: 120px;
}

.pf-mailings__title {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;

  strong {
    display: block;
    font-size: 13.5px;
    font-weight: 650;
    line-height: 1.35;
  }

  span:not(.pf-mailings__icon) {
    display: block;
    font-size: 12px;
    color: var(--pf-text-2);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 260px;
  }
}

.pf-mailings__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  font-size: 15px;
  color: var(--pf-primary);
  background: var(--pf-primary-soft);
}

.pf-mailings__date {
  font-size: 12.5px;
  color: var(--pf-text-2);
  white-space: nowrap;
}

.pf-mailings__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  border-top: 1px solid var(--pf-border);
  flex-wrap: wrap;
}

@media (max-width: 720px) {
  .pf-mailings__search,
  .pf-mailings__select {
    width: 100%;
    max-width: none;
  }

  .pf-mailings__reset {
    margin-left: 0;
  }

  .pf-mailings__dates {
    width: 100%;
  }

  .pf-mailings__date {
    flex: 1 1 0;
    min-width: 0;
  }
}
</style>
