import type { MailingStatus } from '@/shared/api/types';

export type { MailingContentFilter, MailingStatus } from '@/shared/api/types';

export interface PickedMailingProduct {
  id: number;
  name: string;
  article: string | null;
  url: string | null;
}

export interface PickedMailingCompany {
  id: number;
  name: string;
  inn: string | null;
  website: string | null;
}

export function mailingContentSummary(row: {
  items_count: number;
  companies_count: number;
}): string {
  const parts: string[] = [];
  if (row.items_count > 0) parts.push(`Товары: ${row.items_count}`);
  if (row.companies_count > 0) parts.push(`Компании: ${row.companies_count}`);
  return parts.length > 0 ? parts.join(' · ') : '—';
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
