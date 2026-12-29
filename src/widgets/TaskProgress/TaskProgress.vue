<script setup lang="ts">
import { computed } from 'vue';
import {
  BankOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  FileTextOutlined,
  StopOutlined,
  SyncOutlined,
  TeamOutlined,
  WarningOutlined,
} from '@ant-design/icons-vue';

import type { RunResponse } from '@/shared/api/types';
import { formatDateTime, formatDuration, formatNumber } from '@/shared/lib/format';

const props = defineProps<{
  run: RunResponse;
  currentSourceLabel?: string | null;
  currentSourceStatus?: 'started' | 'finished' | null;
}>();

const isActive = computed(() => props.run.status === 'running' || props.run.status === 'queued');
const isRunning = computed(() => props.run.status === 'running');
const isCompanySearch = computed(() => props.run.kind === 'company_search');
const isFullRun = computed(() => props.run.kind === 'full');

const PROVIDER_LABELS: Record<string, string> = {
  checko: 'Чекко',
  productcenter: 'ProductCenter',
  proizvoditel_rf: 'Производитель.рф',
  google: 'Google',
};

const companyProvidersLabel = computed(() => {
  const raw = props.run.params?.providers;
  if (!Array.isArray(raw)) return '';
  return raw
    .filter((item): item is string => typeof item === 'string')
    .map((provider) => PROVIDER_LABELS[provider] ?? provider)
    .join(', ');
});

const stageText = computed(() => {
  if (props.run.cancel_requested && isActive.value) return 'Запрошена отмена задачи';
  if (props.run.status === 'queued') return 'Задача в очереди — ожидает запуска';
  if (props.run.status === 'running') {
    if (isCompanySearch.value) {
      const providers = companyProvidersLabel.value;
      return providers ? `Идёт поиск компаний: ${providers}` : 'Идёт поиск компаний';
    }
    if (isFullRun.value) {
      const source = props.currentSourceLabel;
      if (source) {
        return props.currentSourceStatus === 'finished'
          ? `Завершён этап: ${source}`
          : `Сейчас выполняется: ${source}`;
      }
      return 'Идёт полный сбор: обход источников и поиск компаний';
    }
    const source = props.currentSourceLabel ?? 'определяется источник';
    return props.currentSourceStatus === 'finished'
      ? `Завершён источник: ${source}`
      : `Сейчас обрабатывается: ${source}`;
  }
  if (props.run.status === 'completed') {
    if (isCompanySearch.value) return 'Поиск компаний завершён';
    if (isFullRun.value) return 'Полный сбор завершён';
    return 'Обход завершён';
  }
  if (props.run.status === 'failed') return 'Задача завершилась с ошибкой';
  return 'Задача отменена';
});

const duration = computed(() =>
  props.run.started_at
    ? formatDuration(props.run.started_at, props.run.finished_at ?? (isRunning.value ? undefined : null))
    : '—',
);

const statusIcon = computed(() => {
  switch (props.run.status) {
    case 'running':
      return SyncOutlined;
    case 'completed':
      return CheckCircleOutlined;
    case 'failed':
      return WarningOutlined;
    case 'cancelled':
      return StopOutlined;
    default:
      return ClockCircleOutlined;
  }
});
</script>

<template>
  <div class="pf-task-progress pf-card">
    <div class="pf-task-progress__stage" :class="`pf-task-progress__stage--${run.status}`">
      <span class="pf-task-progress__pulse" />
      <component :is="statusIcon" :spin="isRunning" class="pf-task-progress__stage-icon" />
      <span class="pf-task-progress__stage-text">{{ stageText }}</span>
      <span v-if="isRunning" class="pf-task-progress__live">LIVE</span>
    </div>

    <div class="pf-task-progress__bar" :class="`pf-task-progress__bar--${run.status}`">
      <span />
    </div>

    <div class="pf-task-progress__stats">
      <div class="pf-task-progress__stat">
        <div class="pf-task-progress__stat-icon pf-task-progress__stat-icon--blue">
          <FileTextOutlined />
        </div>
        <div>
          <span class="pf-task-progress__label">
            {{ isCompanySearch ? 'Шагов поиска' : isFullRun ? 'Страниц и шагов' : 'Страниц обработано' }}
          </span>
          <strong class="pf-task-progress__value">{{ formatNumber(run.pages_processed) }}</strong>
        </div>
      </div>
      <div class="pf-task-progress__stat">
        <div class="pf-task-progress__stat-icon pf-task-progress__stat-icon--green">
          <BankOutlined v-if="isCompanySearch" />
          <TeamOutlined v-else />
        </div>
        <div>
          <span class="pf-task-progress__label">
            {{ isCompanySearch ? 'Компаний найдено' : 'Найдено записей' }}
          </span>
          <strong class="pf-task-progress__value">{{ formatNumber(run.items_found) }}</strong>
        </div>
      </div>
      <div class="pf-task-progress__stat">
        <div class="pf-task-progress__stat-icon pf-task-progress__stat-icon--red">
          <WarningOutlined />
        </div>
        <div>
          <span class="pf-task-progress__label">Ошибок</span>
          <strong class="pf-task-progress__value" :class="{ 'pf-task-progress__value--error': run.errors_count > 0 }">
            {{ formatNumber(run.errors_count) }}
          </strong>
        </div>
      </div>
      <div class="pf-task-progress__stat">
        <div class="pf-task-progress__stat-icon pf-task-progress__stat-icon--purple">
          <ClockCircleOutlined />
        </div>
        <div>
          <span class="pf-task-progress__label">Время работы</span>
          <strong class="pf-task-progress__value pf-mono">{{ duration }}</strong>
        </div>
      </div>
    </div>

    <div class="pf-task-progress__meta">
      <span><span class="pf-muted">Создана:</span> {{ formatDateTime(run.created_at) }}</span>
      <span><span class="pf-muted">Запущена:</span> {{ formatDateTime(run.started_at) }}</span>
      <span><span class="pf-muted">Завершена:</span> {{ formatDateTime(run.finished_at) }}</span>
      <span>
        <span class="pf-muted">Триггер:</span>
        {{ run.trigger === 'manual' ? 'ручной' : run.trigger === 'schedule' ? 'расписание' : run.trigger }}
      </span>
      <span v-if="run.cancel_requested" class="pf-task-progress__cancel-tag">Запрошена отмена</span>
    </div>

    <a-alert
      v-if="run.error_message"
      type="error"
      show-icon
      :message="run.error_message"
      class="pf-task-progress__alert"
    />
  </div>
</template>

<style scoped lang="scss">
.pf-task-progress {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pf-task-progress__stage {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pf-text);
}

.pf-task-progress__stage-icon {
  font-size: 16px;
  color: var(--pf-primary);
}

.pf-task-progress__pulse {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--pf-primary);
  box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.4);
  animation: pfPulse 1.6s ease-in-out infinite;
}

.pf-task-progress__stage--queued .pf-task-progress__pulse {
  background: var(--pf-amber);
}
.pf-task-progress__stage--queued .pf-task-progress__stage-icon {
  color: var(--pf-amber);
}

.pf-task-progress__stage--completed .pf-task-progress__pulse {
  background: var(--pf-green);
  animation: none;
}
.pf-task-progress__stage--completed .pf-task-progress__stage-icon {
  color: var(--pf-green);
}

.pf-task-progress__stage--failed .pf-task-progress__pulse {
  background: var(--pf-red);
  animation: none;
}
.pf-task-progress__stage--failed .pf-task-progress__stage-icon {
  color: var(--pf-red);
}

.pf-task-progress__stage--cancelled .pf-task-progress__pulse {
  background: var(--pf-gray);
  animation: none;
}
.pf-task-progress__stage--cancelled .pf-task-progress__stage-icon {
  color: var(--pf-gray);
}

.pf-task-progress__live {
  margin-left: 2px;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--pf-blue);
  background: var(--pf-blue-bg);
}

.pf-task-progress__bar {
  height: 6px;
  border-radius: 99px;
  background: var(--pf-surface-3);
  overflow: hidden;

  span {
    display: block;
    height: 100%;
    width: 0;
    border-radius: inherit;
    background: var(--pf-primary);
  }

  &--running span {
    width: 40%;
    background: linear-gradient(90deg, transparent, var(--pf-primary), transparent);
    animation: pfIndeterminate 1.4s ease-in-out infinite;
  }

  &--completed span {
    width: 100%;
    background: var(--pf-green);
  }

  &--failed span {
    width: 100%;
    background: var(--pf-red);
  }

  &--cancelled span {
    width: 100%;
    background: var(--pf-gray);
  }
}

@keyframes pfIndeterminate {
  0% {
    transform: translateX(-110%);
  }
  100% {
    transform: translateX(280%);
  }
}

.pf-task-progress__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.pf-task-progress__stat {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 13px;
  background: var(--pf-surface-2);
  border: 1px solid var(--pf-border);
  min-width: 0;
}

.pf-task-progress__stat-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  font-size: 18px;

  &--blue {
    color: var(--pf-blue);
    background: var(--pf-blue-bg);
  }
  &--green {
    color: var(--pf-green);
    background: var(--pf-green-bg);
  }
  &--red {
    color: var(--pf-red);
    background: var(--pf-red-bg);
  }
  &--purple {
    color: var(--pf-purple);
    background: var(--pf-purple-bg);
  }
}

.pf-task-progress__label {
  display: block;
  font-size: 12px;
  color: var(--pf-text-2);
  white-space: nowrap;
}

.pf-task-progress__value {
  display: block;
  font-size: 21px;
  font-weight: 750;
  line-height: 1.3;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;

  &--error {
    color: var(--pf-red);
  }
}

.pf-task-progress__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 22px;
  font-size: 13px;
  color: var(--pf-text);
}

.pf-task-progress__cancel-tag {
  padding: 2px 9px;
  border-radius: 99px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pf-amber);
  background: var(--pf-amber-bg);
}

.pf-task-progress__alert {
  border-radius: 12px;
}

@media (max-width: 1000px) {
  .pf-task-progress__stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .pf-task-progress__stats {
    grid-template-columns: 1fr;
  }
}
</style>
