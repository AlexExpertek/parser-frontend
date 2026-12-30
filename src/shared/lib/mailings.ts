import type { MailingStatus } from '@/shared/api/types';

export type { MailingStatus } from '@/shared/api/types';

export const mailingStatusLabel = (status: string): string => {
  switch (status) {
    case 'draft':
      return 'Черновик';
    case 'completed':
      return 'Отправлено';
    case 'failed':
      return 'Ошибка';
    case 'queued':
      return 'В очереди';
    case 'running':
      return 'Отправляется';
    case 'cancelled':
      return 'Отменена';
    default:
      return status;
  }
};

export const mailingStatusColor = (status: string): string => {
  switch (status) {
    case 'completed':
      return 'green';
    case 'failed':
      return 'red';
    case 'draft':
      return 'default';
    case 'running':
    case 'queued':
      return 'blue';
    default:
      return 'default';
  }
};

export const mailingStatusOptions = (): Array<{ value: MailingStatus; label: string }> => {
  return [
    { value: 'draft', label: 'Черновик' },
    { value: 'completed', label: 'Отправлено' },
    { value: 'failed', label: 'Ошибка' },
  ];
};

export const recipientStatusLabel = (status: string): string => {
  switch (status) {
    case 'sent':
      return 'Отправлено';
    case 'pending':
      return 'Ожидает';
    case 'sending':
      return 'Отправляется';
    case 'failed':
      return 'Ошибка';
    case 'skipped':
      return 'Пропущено';
    default:
      return status;
  }
};
