import dayjs from 'dayjs';

import type { LogLevel, RunStatus } from '@/shared/api/types';

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = dayjs(value);
  return date.isValid() ? date.format('DD.MM.YYYY, HH:mm') : '—';
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return '--:--:--';
  const date = dayjs(value);
  return date.isValid() ? date.format('HH:mm:ss') : '--:--:--';
}

export function formatDuration(start: string | null | undefined, end: string | null | undefined): string {
  if (!start) return '—';
  const startDate = dayjs(start);
  const endDate = end ? dayjs(end) : dayjs();
  if (!startDate.isValid() || !endDate.isValid()) return '—';
  const totalSeconds = Math.max(0, endDate.diff(startDate, 'second'));
  if (totalSeconds < 60) return `${totalSeconds} с`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes < 60) return `${minutes} мин ${seconds} с`;
  const hours = Math.floor(minutes / 60);
  return `${hours} ч ${minutes % 60} мин`;
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return new Intl.NumberFormat('ru-RU').format(value);
}

export function formatScore(score: number): string {
  const rounded = Math.round(score * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.', ',');
}

export function statusLabel(status: RunStatus): string {
  const labels: Record<RunStatus, string> = {
    queued: 'В очереди',
    running: 'Выполняется',
    completed: 'Завершена',
    failed: 'Ошибка',
    cancelled: 'Отменена',
  };
  return labels[status];
}

export function logLevelLabel(level: LogLevel): string {
  const labels: Record<LogLevel, string> = {
    info: 'INFO',
    warning: 'WARN',
    error: 'ERROR',
  };
  return labels[level];
}

export function formatMode(mode: string): string {
  const labels: Record<string, string> = {
    auto: 'Авто',
    http: 'HTTP',
    browser: 'Браузер',
  };
  return labels[mode] ?? mode;
}
