<script setup lang="ts">
import { computed } from 'vue';
import { WarningOutlined } from '@ant-design/icons-vue';
import type { TableColumnsType } from 'ant-design-vue';

import { StatusBadge, runKindLabel, runTriggerLabel } from '@/entities/run';
import { formatDateTime, formatDuration, formatNumber } from '@/shared/lib/format';
import type { RunResponse } from '@/shared/api/types';
import EmptyState from '@/shared/ui/EmptyState.vue';
import TableSkeleton from '@/shared/ui/TableSkeleton.vue';

const props = defineProps<{
  tasks: RunResponse[];
  loading: boolean;
  total: number;
  page: number;
  pageSize: number;
}>();

const emit = defineEmits<{
  'update:page': [page: number];
  open: [id: number];
}>();

const columns: TableColumnsType<RunResponse> = [
  { title: 'ID', key: 'id', width: 84 },
  { title: 'Тип', key: 'kind', width: 150 },
  { title: 'Статус', key: 'status', width: 150 },
  { title: 'Запуск', key: 'trigger', width: 120 },
  { title: 'Создана', key: 'created_at', width: 170 },
  { title: 'Длительность', key: 'duration', width: 130 },
  { title: 'Прогресс', key: 'progress', width: 260 },
];

const showSkeleton = computed(() => props.loading && props.tasks.length === 0);

const durationOf = (task: RunResponse): string => {
  if (!task.started_at) return '—';
  const end = task.finished_at ?? (task.status === 'running' ? undefined : null);
  return formatDuration(task.started_at, end ?? null);
};

const customRow = (record: RunResponse) => {
  return {
    onClick: () => emit('open', record.id),
    class: 'pf-row-clickable',
  };
};

const onPageChange = (page: number): void => {
  emit('update:page', page);
};
</script>

<template>
  <div class="pf-tasks-table">
    <TableSkeleton v-if="showSkeleton" :rows="6" />
    <div v-else class="pf-tasks-table__card pf-card">
      <a-spin :spinning="loading">
        <a-table
          v-if="tasks.length > 0"
          :columns="columns"
          :data-source="tasks"
          :pagination="false"
          :custom-row="customRow"
          row-key="id"
          :scroll="{ x: 1070 }"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'id'">
              <span class="pf-tasks-table__id pf-mono">#{{ record.id }}</span>
            </template>
            <template v-else-if="column.key === 'kind'">
              <span
                class="pf-tasks-table__kind"
                :class="{
                  'pf-tasks-table__kind--company': record.kind === 'company_search',
                  'pf-tasks-table__kind--full': record.kind === 'full',
                }"
              >
                {{ runKindLabel(record.kind) }}
              </span>
            </template>
            <template v-else-if="column.key === 'status'">
              <StatusBadge :status="record.status" />
            </template>
            <template v-else-if="column.key === 'trigger'">
              <span class="pf-tasks-table__trigger">{{ runTriggerLabel(record.trigger) }}</span>
            </template>
            <template v-else-if="column.key === 'created_at'">
              <span class="pf-tasks-table__date">{{ formatDateTime(record.created_at) }}</span>
            </template>
            <template v-else-if="column.key === 'duration'">
              <span class="pf-mono">{{ durationOf(record) }}</span>
            </template>
            <template v-else-if="column.key === 'progress'">
              <div class="pf-tasks-table__stats">
                <template v-if="record.kind === 'company_search'">
                  <span class="pf-tasks-table__stat">
                    <b>{{ formatNumber(record.pages_processed) }}</b> запр.
                  </span>
                  <span class="pf-tasks-table__stat">
                    <b>{{ formatNumber(record.items_found) }}</b> комп.
                  </span>
                </template>
                <template v-else>
                  <span class="pf-tasks-table__stat">
                    <b>{{ formatNumber(record.pages_processed) }}</b> стр.
                  </span>
                  <span class="pf-tasks-table__stat">
                    <b>{{ formatNumber(record.items_found) }}</b> найд.
                  </span>
                </template>
                <span
                  class="pf-tasks-table__stat"
                  :class="{ 'pf-tasks-table__stat--error': record.errors_count > 0 }"
                >
                  <WarningOutlined v-if="record.errors_count > 0" />
                  <b>{{ formatNumber(record.errors_count) }}</b> ош.
                </span>
              </div>
            </template>
          </template>
        </a-table>
        <EmptyState
          v-else
          title="Задач пока нет"
          description="Нажмите «Запустить сбор», чтобы создать первую задачу: обход сайтов и поиск компаний."
        />
      </a-spin>
      <div v-if="total > pageSize" class="pf-tasks-table__footer">
        <span class="pf-muted">Всего задач: {{ formatNumber(total) }}</span>
        <a-pagination
          :current="page"
          :page-size="pageSize"
          :total="total"
          :show-size-changer="false"
          @change="onPageChange"
        />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.pf-tasks-table__card {
  overflow: hidden;
  padding: 6px 0 0;
}

.pf-tasks-table__card :deep(.ant-spin-nested-loading),
.pf-tasks-table__card :deep(.ant-spin-container) {
  min-height: 120px;
}

.pf-tasks-table__id {
  font-weight: 700;
  color: var(--pf-primary);
}

.pf-tasks-table__kind {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 99px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--pf-text-2);
  background: var(--pf-surface-2);
  border: 1px solid var(--pf-border);
  white-space: nowrap;

  &--company {
    color: var(--pf-purple);
    background: var(--pf-purple-bg);
    border-color: transparent;
  }

  &--full {
    color: var(--pf-green);
    background: var(--pf-green-bg);
    border-color: transparent;
  }
}

.pf-tasks-table__trigger {
  font-size: 13px;
  color: var(--pf-text-2);
}

.pf-tasks-table__date {
  font-size: 13px;
  color: var(--pf-text-2);
}

.pf-tasks-table__stats {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.pf-tasks-table__stat {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--pf-text-2);
  white-space: nowrap;

  b {
    font-weight: 700;
    color: var(--pf-text);
    font-variant-numeric: tabular-nums;
  }

  &--error b {
    color: var(--pf-red);
  }

  &--error {
    color: var(--pf-red);
  }
}

.pf-tasks-table__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  border-top: 1px solid var(--pf-border);
  flex-wrap: wrap;
}
</style>
