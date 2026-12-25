import type { MailingStatus } from '@/shared/api/types';

export interface PickedMailingProduct {
  id: number;
  name: string;
  article: string | null;
  url: string | null;
  score?: number;
}

export interface PickedMailingCompany {
  id: number;
  name: string;
  inn: string | null;
  website: string | null;
}

export function mailingContentSummary(row: {
  content_type: string;
  items_count: number;
  companies_count: number;
}): string {
  if (row.content_type === 'companies') {
    return row.companies_count > 0 ? `Компании: ${row.companies_count}` : 'Компании: —';
  }
  return row.items_count > 0 ? `Товары: ${row.items_count}` : 'Товары: —';
}

export function mailingStatusLabel(status: string): string {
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
}

export function mailingStatusColor(status: string): string {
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
}

export function mailingStatusOptions(): Array<{ value: MailingStatus; label: string }> {
  return [
    { value: 'draft', label: 'Черновик' },
    { value: 'completed', label: 'Отправлено' },
    { value: 'failed', label: 'Ошибка' },
  ];
}

export function recipientStatusLabel(status: string): string {
  switch (status) {
    case 'sent':
      return 'Отправлено';
    case 'pending':
      return 'Ожидает';
    case 'failed':
      return 'Ошибка';
    case 'skipped':
      return 'Пропущено';
    default:
      return status;
  }
}
