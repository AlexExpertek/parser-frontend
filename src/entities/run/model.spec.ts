import { describe, expect, it } from 'vitest';

import { isActiveRunStatus, runKindLabel, runStatusLabel, runTriggerLabel } from './model';

describe('run entity model', () => {
  it('returns readable status labels', () => {
    expect(runStatusLabel('queued')).toBe('В очереди');
    expect(runStatusLabel('running')).toBe('Выполняется');
    expect(runStatusLabel('completed')).toBe('Завершена');
    expect(runStatusLabel('failed')).toBe('Ошибка');
    expect(runStatusLabel('cancelled')).toBe('Отменена');
  });

  it('detects active statuses', () => {
    expect(isActiveRunStatus('queued')).toBe(true);
    expect(isActiveRunStatus('running')).toBe(true);
    expect(isActiveRunStatus('completed')).toBe(false);
    expect(isActiveRunStatus('failed')).toBe(false);
    expect(isActiveRunStatus('cancelled')).toBe(false);
  });

  it('formats trigger labels', () => {
    expect(runTriggerLabel('manual')).toBe('Ручной');
    expect(runTriggerLabel('schedule')).toBe('Расписание');
    expect(runTriggerLabel('api')).toBe('api');
  });

  it('formats kind labels', () => {
    expect(runKindLabel('crawl')).toBe('Обход');
    expect(runKindLabel('company_search')).toBe('Компании');
    expect(runKindLabel('full')).toBe('Полный сбор');
  });
});
