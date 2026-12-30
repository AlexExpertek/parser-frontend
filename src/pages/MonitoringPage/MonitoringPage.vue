<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useQuery } from '@tanstack/vue-query';
import { ReloadOutlined, WarningOutlined } from '@ant-design/icons-vue';
import type { TableColumnsType } from 'ant-design-vue';

import { StatusBadge, runKindLabel } from '@/entities/run';
import { fetchMonitoringOverview, getErrorMessage } from '@/shared/api';
import type {
  MonitoringActiveTask,
  MonitoringPeriodStats,
} from '@/shared/api/types';
import {
  formatDateTime,
  formatDuration,
  formatNumber,
  formatTime,
  logLevelLabel,
} from '@/shared/lib/format';
import ContentSkeleton from '@/shared/ui/ContentSkeleton.vue';
import EmptyState from '@/shared/ui/EmptyState.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';

interface PeriodCard {
  key: string;
  title: string;
  stats: MonitoringPeriodStats;
}

const router = useRouter();
const overviewQuery = useQuery({
  queryKey: ['monitoring', 'overview'],
  queryFn: fetchMonitoringOverview,
});

const overview = computed(() => overviewQuery.data.value ?? null);
const loading = computed(() => overviewQuery.isFetching.value);
const isInitialLoading = computed(() => overviewQuery.isPending.value && !overview.value);
const isError = computed(() => overviewQuery.isError.value);

const periodCards = computed<PeriodCard[]>(() => {
  if (!overview.value) return [];
  return [
    { key: '24h', title: 'За 24 часа', stats: overview.value.stats_24h },
    { key: '7d', title: 'За 7 дней', stats: overview.value.stats_7d },
  ];
});

const activeColumns: TableColumnsType<MonitoringActiveTask> = [
  { title: 'ID', key: 'id', width: 84 },
  { title: 'Тип', key: 'kind', width: 120 },
  { title: 'Статус', key: 'status', width: 170 },
  { title: 'Создана', key: 'created_at', width: 160 },
  { title: 'Длительность', key: 'duration', width: 130 },
  { title: 'Прогресс', key: 'progress', width: 300 },
  { title: 'Последний лог', key: 'last_log_at', width: 190 },
];

const activeRow = (record: MonitoringActiveTask) => {
  return {
    onClick: () => {
      void router.push({ name: 'task-detail', params: { id: record.id } });
    },
    class: 'pf-row-clickable',
  };
};

const formatSeconds = (value: number | null): string => {
  if (value === null) return '—';
  const total = Math.max(0, Math.round(value));
  if (total < 60) return `${total} с`;
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes < 60) return `${minutes} мин ${seconds} с`;
  const hours = Math.floor(minutes / 60);
  return `${hours} ч ${minutes % 60} мин`;
};

const durationOfTask = (task: MonitoringActiveTask): string => {
  if (!task.started_at) return '—';
  return formatDuration(task.started_at, null);
};

const refreshAll = (): void => {
  void overviewQuery.refetch();
};
</script>

<template>
  <div class="pf-page pf-monitoring">
    <PageHeader
      eyebrow="Супер админ"
      title="Мониторинг"
      subtitle="Состояние парсера, очередь задач, ошибки и объёмы данных"
    >
      <template #actions>
        <a-button size="large" :loading="loading" @click="refreshAll">
          <template #icon><ReloadOutlined /></template>
          Обновить
        </a-button>
      </template>
    </PageHeader>

    <ContentSkeleton v-if="isInitialLoading" variant="task" />

    <ErrorState
      v-else-if="isError && !overview"
      title="Не удалось загрузить мониторинг"
      :description="getErrorMessage(overviewQuery.error.value)"
      @retry="refreshAll"
    />

    <template v-else-if="overview">
      <section class="pf-card pf-monitoring__system">
        <div class="pf-monitoring__section-head">
          <div>
            <h2>Состояние системы</h2>
            <span class="pf-muted">Проверки API, базы данных, Redis и воркера</span>
          </div>
          <div class="pf-monitoring__system-status">
            <span
              class="pf-monitoring__status-pill"
              :class="overview.system.status === 'ok' ? 'pf-monitoring__status-pill--ok' : 'pf-monitoring__status-pill--error'"
            >
              {{ overview.system.status === 'ok' ? 'Система в норме' : 'Есть проблемы' }}
            </span>
            <span class="pf-monitoring__meta pf-mono">
              Обновлено {{ formatTime(overview.generated_at) }}
            </span>
          </div>
        </div>

        <div class="pf-monitoring__checks">
          <div
            v-for="check in overview.system.checks"
            :key="check.key"
            class="pf-monitoring__check"
            :class="{ 'pf-monitoring__check--error': check.status === 'error' }"
          >
            <span class="pf-monitoring__dot" />
            <div class="pf-monitoring__check-body">
              <strong>{{ check.name }}</strong>
              <span class="pf-monitoring__check-state">
                {{ check.status === 'ok' ? 'Работает' : 'Недоступно' }}
              </span>
              <small v-if="check.detail" class="pf-monitoring__check-detail" :title="check.detail">
                {{ check.detail }}
              </small>
            </div>
          </div>

          <div class="pf-monitoring__check pf-monitoring__check--neutral">
            <span class="pf-monitoring__dot pf-monitoring__dot--neutral" />
            <div class="pf-monitoring__check-body">
              <strong>Очередь ARQ</strong>
              <span class="pf-monitoring__check-state">
                Задач в очереди: {{ formatNumber(overview.system.queue_size) }}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div class="pf-monitoring__stats">
        <section v-for="period in periodCards" :key="period.key" class="pf-card pf-monitoring__stat-card">
          <div class="pf-monitoring__section-head pf-monitoring__section-head--compact">
            <h2>{{ period.title }}</h2>
            <span class="pf-muted">Запусков: {{ formatNumber(period.stats.runs_total) }}</span>
          </div>
          <div class="pf-monitoring__metrics">
            <div class="pf-monitoring__metric pf-monitoring__metric--success">
              <span>Успешно</span>
              <strong>{{ formatNumber(period.stats.runs_completed) }}</strong>
            </div>
            <div class="pf-monitoring__metric pf-monitoring__metric--error">
              <span>С ошибкой</span>
              <strong>{{ formatNumber(period.stats.runs_failed) }}</strong>
            </div>
            <div class="pf-monitoring__metric">
              <span>Отменено</span>
              <strong>{{ formatNumber(period.stats.runs_cancelled) }}</strong>
            </div>
            <div class="pf-monitoring__metric pf-monitoring__metric--active">
              <span>Активные</span>
              <strong>{{ formatNumber(period.stats.runs_active) }}</strong>
            </div>
            <div class="pf-monitoring__metric">
              <span>Страниц</span>
              <strong>{{ formatNumber(period.stats.pages_processed) }}</strong>
            </div>
            <div class="pf-monitoring__metric">
              <span>Найдено</span>
              <strong>{{ formatNumber(period.stats.items_found) }}</strong>
            </div>
            <div class="pf-monitoring__metric pf-monitoring__metric--error">
              <span>Ошибок парсинга</span>
              <strong>{{ formatNumber(period.stats.errors_count) }}</strong>
            </div>
            <div class="pf-monitoring__metric">
              <span>Среднее время</span>
              <strong>{{ formatSeconds(period.stats.avg_duration_seconds) }}</strong>
            </div>
          </div>
        </section>
      </div>

      <section class="pf-card pf-monitoring__block">
        <div class="pf-monitoring__section-head">
          <div>
            <h2>Активные задачи</h2>
            <span class="pf-muted">Выполняются и ожидают в очереди</span>
          </div>
          <span class="pf-monitoring__count pf-mono">{{ overview.active_tasks.length }}</span>
        </div>

        <a-table
          v-if="overview.active_tasks.length > 0"
          :columns="activeColumns"
          :data-source="overview.active_tasks"
          :pagination="false"
          :custom-row="activeRow"
          row-key="id"
          :scroll="{ x: 1050 }"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'id'">
              <span class="pf-monitoring__id pf-mono">#{{ record.id }}</span>
            </template>
            <template v-else-if="column.key === 'kind'">
              <span
                class="pf-monitoring__kind"
                :class="{
                  'pf-monitoring__kind--company': record.kind === 'company_search',
                  'pf-monitoring__kind--full': record.kind === 'full',
                }"
              >
                {{ runKindLabel(record.kind) }}
              </span>
            </template>
            <template v-else-if="column.key === 'status'">
              <StatusBadge :status="record.status" />
              <span v-if="record.stale" class="pf-monitoring__stale">
                <WarningOutlined /> Нет активности
              </span>
            </template>
            <template v-else-if="column.key === 'created_at'">
              <span class="pf-monitoring__cell-muted">{{ formatDateTime(record.created_at) }}</span>
            </template>
            <template v-else-if="column.key === 'duration'">
              <span class="pf-mono">{{ durationOfTask(record) }}</span>
            </template>
            <template v-else-if="column.key === 'progress'">
              <div class="pf-monitoring__progress">
                <span><b>{{ formatNumber(record.pages_processed) }}</b> стр.</span>
                <span><b>{{ formatNumber(record.items_found) }}</b> найд.</span>
                <span :class="{ 'pf-monitoring__progress-error': record.errors_count > 0 }">
                  <b>{{ formatNumber(record.errors_count) }}</b> ош.
                </span>
              </div>
            </template>
            <template v-else-if="column.key === 'last_log_at'">
              <span class="pf-monitoring__cell-muted">
                {{ record.last_log_at ? formatDateTime(record.last_log_at) : 'Логов ещё не было' }}
              </span>
            </template>
          </template>
        </a-table>

        <EmptyState
          v-else
          title="Активных задач нет"
          description="Сейчас парсер ничего не выполняет и очередь пуста."
        />
      </section>

      <div class="pf-monitoring__grid">
        <section class="pf-card pf-monitoring__block">
          <div class="pf-monitoring__section-head">
            <div>
              <h2>Последние ошибки и предупреждения</h2>
              <span class="pf-muted">Из логов задач</span>
            </div>
            <span class="pf-monitoring__count pf-mono">{{ overview.recent_errors.length }}</span>
          </div>

          <div v-if="overview.recent_errors.length > 0" class="pf-monitoring__errors-list">
            <div
              v-for="entry in overview.recent_errors"
              :key="entry.id"
              class="pf-monitoring__error"
            >
              <span class="pf-monitoring__level" :class="`pf-monitoring__level--${entry.level}`">
                {{ logLevelLabel(entry.level) }}
              </span>
              <div class="pf-monitoring__error-body">
                <p>{{ entry.message }}</p>
                <small>
                  <router-link :to="{ name: 'task-detail', params: { id: entry.run_id } }">
                    Задача #{{ entry.run_id }}
                  </router-link>
                  · {{ formatDateTime(entry.created_at) }}
                </small>
              </div>
            </div>
          </div>
          <EmptyState
            v-else
            title="Ошибок и предупреждений нет"
            description="В логах задач пока нет проблемных записей."
          />
        </section>

        <div class="pf-monitoring__side">
          <section class="pf-card pf-monitoring__block">
            <div class="pf-monitoring__section-head pf-monitoring__section-head--compact">
              <h2>Объёмы данных</h2>
            </div>
            <div class="pf-monitoring__volume-list">
              <div class="pf-monitoring__volume-row">
                <span>Товары</span>
                <strong>{{ formatNumber(overview.volumes.items_total) }}</strong>
                <small>
                  +{{ formatNumber(overview.volumes.items_24h) }} за 24ч ·
                  +{{ formatNumber(overview.volumes.items_7d) }} за 7д
                </small>
              </div>
              <div class="pf-monitoring__volume-row">
                <span>Компании</span>
                <strong>{{ formatNumber(overview.volumes.companies_total) }}</strong>
                <small>
                  +{{ formatNumber(overview.volumes.companies_24h) }} за 24ч ·
                  +{{ formatNumber(overview.volumes.companies_7d) }} за 7д
                </small>
              </div>
              <div class="pf-monitoring__volume-row">
                <span>Рассылки</span>
                <strong>{{ formatNumber(overview.volumes.mailings_total) }}</strong>
                <small>
                  черновики {{ formatNumber(overview.volumes.mailings_draft) }} ·
                  отправлено {{ formatNumber(overview.volumes.mailings_sent) }} ·
                  с ошибками {{ formatNumber(overview.volumes.mailings_errors) }}
                </small>
              </div>
            </div>
          </section>

          <section class="pf-card pf-monitoring__block">
            <div class="pf-monitoring__section-head pf-monitoring__section-head--compact">
              <h2>Источники</h2>
              <span class="pf-muted">
                Включено {{ overview.sources.enabled }} из {{ overview.sources.total }}
              </span>
            </div>

            <template v-if="overview.sources.without_items_7d.length > 0">
              <p class="pf-monitoring__hint">Включённые источники без новых товаров за 7 дней:</p>
              <ul class="pf-monitoring__source-list">
                <li
                  v-for="source in overview.sources.without_items_7d"
                  :key="source.id"
                >
                  <strong>{{ source.name }}</strong>
                  <small>
                    {{ source.key }} · товаров всего: {{ formatNumber(source.items_total) }}
                    · последний: {{ source.last_item_at ? formatDateTime(source.last_item_at) : '—' }}
                  </small>
                </li>
              </ul>
            </template>
            <span v-else class="pf-muted">У всех включённых источников есть товары за 7 дней.</span>
          </section>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
.pf-monitoring__system,
.pf-monitoring__block,
.pf-monitoring__stat-card {
  padding: 18px 20px;
}

.pf-monitoring__section-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;

  h2 {
    font-size: 15px;
    font-weight: 700;
    color: var(--pf-text);
    margin-bottom: 2px;
  }

  &--compact {
    align-items: center;
    margin-bottom: 12px;
  }
}

.pf-monitoring__system-status {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.pf-monitoring__status-pill {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 99px;
  font-size: 12px;
  font-weight: 650;

  &--ok {
    color: var(--pf-green);
    background: var(--pf-green-bg);
  }

  &--error {
    color: var(--pf-red);
    background: var(--pf-red-bg);
  }
}

.pf-monitoring__meta {
  font-size: 11.5px;
  color: var(--pf-text-3);
}

.pf-monitoring__checks {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 10px;
}

.pf-monitoring__check {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface-2);
  min-width: 0;

  &--error {
    border-color: var(--pf-red);
    background: var(--pf-red-bg);
  }

  &--neutral {
    border-style: dashed;
  }
}

.pf-monitoring__dot {
  flex: 0 0 auto;
  width: 9px;
  height: 9px;
  margin-top: 5px;
  border-radius: 50%;
  background: var(--pf-green);
  box-shadow: 0 0 0 3px var(--pf-green-bg);

  &--neutral {
    background: var(--pf-gray);
    box-shadow: 0 0 0 3px var(--pf-gray-bg);
  }

  .pf-monitoring__check--error & {
    background: var(--pf-red);
    box-shadow: 0 0 0 3px var(--pf-red-bg);
  }
}

.pf-monitoring__check-body {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;

  strong {
    font-size: 13px;
    font-weight: 650;
  }
}

.pf-monitoring__check-state {
  font-size: 12px;
  color: var(--pf-text-2);
}

.pf-monitoring__check-detail {
  margin-top: 3px;
  font-size: 10.5px;
  color: var(--pf-text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pf-monitoring__stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.pf-monitoring__metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.pf-monitoring__metric {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface-2);
  min-width: 0;

  span {
    font-size: 11px;
    color: var(--pf-text-2);
    line-height: 1.25;
  }

  strong {
    font-size: 18px;
    font-weight: 750;
    color: var(--pf-text);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  &--success strong {
    color: var(--pf-green);
  }

  &--error strong {
    color: var(--pf-red);
  }

  &--active strong {
    color: var(--pf-blue);
  }
}

.pf-monitoring__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 20px;
  padding: 0 6px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 700;
  color: var(--pf-text-2);
  background: var(--pf-surface-3);
}

.pf-monitoring__id {
  font-weight: 700;
  color: var(--pf-primary);
}

.pf-monitoring__kind {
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

.pf-monitoring__stale {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 8px;
  padding: 2px 7px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pf-amber);
  background: var(--pf-amber-bg);
  white-space: nowrap;
}

.pf-monitoring__cell-muted {
  font-size: 12.5px;
  color: var(--pf-text-2);
}

.pf-monitoring__progress {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--pf-text-2);
  white-space: nowrap;

  b {
    font-weight: 700;
    color: var(--pf-text);
    font-variant-numeric: tabular-nums;
  }
}

.pf-monitoring__progress-error {
  color: var(--pf-red);

  b {
    color: var(--pf-red);
  }
}

.pf-monitoring__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(300px, 1fr);
  gap: 16px;
  align-items: start;
}

.pf-monitoring__side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.pf-monitoring__errors-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 520px;
  overflow: auto;
  padding-right: 2px;
}

.pf-monitoring__error {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface-2);
}

.pf-monitoring__level {
  flex: 0 0 auto;
  padding: 2px 7px;
  border-radius: 99px;
  font-size: 10px;
  font-weight: 750;
  letter-spacing: 0.03em;

  &--error {
    color: var(--pf-red);
    background: var(--pf-red-bg);
  }

  &--warning {
    color: var(--pf-amber);
    background: var(--pf-amber-bg);
  }

  &--info {
    color: var(--pf-blue);
    background: var(--pf-blue-bg);
  }
}

.pf-monitoring__error-body {
  min-width: 0;

  p {
    font-size: 12.5px;
    color: var(--pf-text);
    overflow-wrap: anywhere;
  }

  small {
    display: block;
    margin-top: 3px;
    font-size: 11px;
    color: var(--pf-text-3);
  }
}

.pf-monitoring__volume-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pf-monitoring__volume-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 2px 12px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface-2);

  span {
    font-size: 12.5px;
    color: var(--pf-text-2);
  }

  strong {
    font-size: 16px;
    font-weight: 750;
    color: var(--pf-text);
    font-variant-numeric: tabular-nums;
  }

  small {
    grid-column: 1 / -1;
    font-size: 11px;
    color: var(--pf-text-3);
  }
}

.pf-monitoring__hint {
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--pf-text-2);
}

.pf-monitoring__source-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 9px 11px;
    border-radius: 10px;
    border: 1px solid var(--pf-border);
    background: var(--pf-surface-2);
  }

  strong {
    font-size: 12.5px;
    font-weight: 600;
  }

  small {
    font-size: 11px;
    color: var(--pf-text-3);
  }
}

@media (max-width: 1080px) {
  .pf-monitoring__stats,
  .pf-monitoring__grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .pf-monitoring__metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .pf-monitoring__system,
  .pf-monitoring__block,
  .pf-monitoring__stat-card {
    padding: 14px;
  }
}
</style>
