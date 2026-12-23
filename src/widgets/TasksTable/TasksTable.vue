<script setup lang="ts">
import { computed } from 'vue';
import { RightOutlined, WarningOutlined } from '@ant-design/icons-vue';
import type { TableColumnsType } from 'ant-design-vue';

import type { RunResponse } from '@/shared/api/types';
import { formatDateTime, formatDuration, formatNumber } from '@/shared/lib/format';
import StatusBadge from '@/shared/ui/StatusBadge.vue';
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
  { title: 'Статус', key: 'status', width: 150 },
  { title: 'Запуск', key: 'trigger', width: 120 },
  { title: 'Создана', key: 'created_at', width: 170 },
  { title: 'Длительность', key: 'duration', width: 130 },
  { title: 'Прогресс', key: 'progress', width: 260 },
  { title: '', key: 'action', width: 100, align: 'right' },
];

const showSkeleton = computed(() => props.loading && props.tasks.length === 0);

function triggerLabel(trigger: string): string {
  if (trigger === 'manual') return 'Ручной';
  if (trigger === 'schedule') return 'Расписание';
  return trigger;
}

function durationOf(task: RunResponse): string {
  if (!task.started_at) return '—';
  const end = task.finished_at ?? (task.status === 'running' ? undefined : null);
  return formatDuration(task.started_at, end ?? null);
}

function customRow(record: RunResponse) {
  return {
    onClick: () => emit('open', record.id),
    class: 'pf-row-clickable',
  };
}

function onPageChange(page: number): void {
  emit('update:page', page);
}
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
          :scroll="{ x: 1020 }"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'id'">
              <span class="pf-tasks-table__id pf-mono">#{{ record.id }}</span>
            </template>
            <template v-else-if="column.key === 'status'">
              <StatusBadge :status="record.status" />
            </template>
            <template v-else-if="column.key === 'trigger'">
              <span class="pf-tasks-table__trigger">{{ triggerLabel(record.trigger) }}</span>
            </template>
            <template v-else-if="column.key === 'created_at'">
              <span class="pf-tasks-table__date">{{ formatDateTime(record.created_at) }}</span>
            </template>
            <template v-else-if="column.key === 'duration'">
              <span class="pf-mono">{{ durationOf(record) }}</span>
            </template>
            <template v-else-if="column.key === 'progress'">
              <div class="pf-tasks-table__stats">
                <span class="pf-tasks-table__stat">
                  <b>{{ formatNumber(record.pages_processed) }}</b> стр.
                </span>
                <span class="pf-tasks-table__stat">
                  <b>{{ formatNumber(record.items_found) }}</b> тов.
                </span>
                <span
                  class="pf-tasks-table__stat"
                  :class="{ 'pf-tasks-table__stat--error': record.errors_count > 0 }"
                >
                  <WarningOutlined v-if="record.errors_count > 0" />
                  <b>{{ formatNumber(record.errors_count) }}</b> ош.
                </span>
              </div>
            </template>
            <template v-else-if="column.key === 'action'">
              <span class="pf-tasks-table__open">
                Открыть <RightOutlined />
              </span>
            </template>
          </template>
        </a-table>
        <EmptyState
          v-else
          title="Задач пока нет"
          description="Нажмите «Запустить парсер», чтобы создать первую задачу обхода сайтов."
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

.pf-tasks-table__open {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pf-primary);
  white-space: nowrap;
  transition: gap 0.2s ease;
}

.pf-row-clickable:hover .pf-tasks-table__open {
  gap: 9px;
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
