import { describe, expect, it } from 'vitest';

import {
  cancelMockRun,
  createMockRun,
  findMockRun,
  listMockRuns,
  mockItems,
  queryMockItems,
} from './db';

describe('mock database', () => {
  it('paginates and filters products', () => {
    const page = queryMockItems({ limit: 10, offset: 0 });
    expect(page.items).toHaveLength(10);
    expect(page.total).toBe(mockItems.length);

    const filtered = queryMockItems({ source_id: 1, q: 'полипропилен', limit: 50 });
    expect(filtered.items.length).toBeGreaterThan(0);
    expect(filtered.items.every((item) => item.source_id === 1)).toBe(true);
    expect(filtered.items.every((item) => item.name.toLowerCase().includes('полипропилен'))).toBe(
      true,
    );
  });

  it('creates and cancels a queued task', () => {
    const created = createMockRun();
    expect(created.status).toBe('queued');
    expect(findMockRun(created.id)?.id).toBe(created.id);

    const cancelled = cancelMockRun(created.id);
    expect(cancelled?.cancel_requested).toBe(true);
    expect(cancelled?.status).toBe('cancelled');
    expect(listMockRuns(100, 0).items[0]?.id).toBe(created.id);
  });
});
