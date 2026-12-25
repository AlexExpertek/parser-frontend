import { describe, expect, it } from 'vitest';

import {
  mailingContentSummary,
  mailingStatusColor,
  mailingStatusLabel,
  mailingStatusOptions,
  recipientStatusLabel,
} from './mailings';

describe('mailings lib', () => {
  it('maps mailing statuses to Russian labels', () => {
    expect(mailingStatusLabel('draft')).toBe('Черновик');
    expect(mailingStatusLabel('completed')).toBe('Отправлено');
    expect(mailingStatusLabel('failed')).toBe('Ошибка');
    expect(mailingStatusLabel('unknown')).toBe('unknown');
  });

  it('maps mailing statuses to tag colors', () => {
    expect(mailingStatusColor('completed')).toBe('green');
    expect(mailingStatusColor('failed')).toBe('red');
    expect(mailingStatusColor('draft')).toBe('default');
  });

  it('returns status filter options', () => {
    expect(mailingStatusOptions().map((option) => option.value)).toEqual([
      'draft',
      'completed',
      'failed',
    ]);
  });

  it('maps recipient statuses', () => {
    expect(recipientStatusLabel('sent')).toBe('Отправлено');
    expect(recipientStatusLabel('pending')).toBe('Ожидает');
    expect(recipientStatusLabel('failed')).toBe('Ошибка');
  });

  it('summarizes mailing content type', () => {
    expect(
      mailingContentSummary({ content_type: 'products', items_count: 2, companies_count: 0 }),
    ).toBe('Товары: 2');
    expect(
      mailingContentSummary({ content_type: 'companies', items_count: 0, companies_count: 3 }),
    ).toBe('Компании: 3');
    expect(
      mailingContentSummary({ content_type: 'companies', items_count: 0, companies_count: 0 }),
    ).toBe('Компании: —');
  });
});
