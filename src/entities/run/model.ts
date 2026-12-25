import type { RunStatus } from '@/shared/api/types';

export type {
  RunCreateRequest,
  RunListResponse,
  RunLogListResponse,
  RunLogResponse,
  RunResponse,
  RunStatus,
} from '@/shared/api/types';

const STATUS_LABELS: Record<RunStatus, string> = {
  queued: 'В очереди',
  running: 'Выполняется',
  completed: 'Завершена',
  failed: 'Ошибка',
  cancelled: 'Отменена',
};

export const runStatusLabel = (status: RunStatus): string => {
  return STATUS_LABELS[status];
};

export const isActiveRunStatus = (status: RunStatus): boolean => {
  return status === 'queued' || status === 'running';
};

export const runTriggerLabel = (trigger: string): string => {
  if (trigger === 'manual') return 'Ручной';
  if (trigger === 'schedule') return 'Расписание';
  return trigger;
};
