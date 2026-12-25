import { describe, expect, it } from 'vitest';

import type { IndustryResponse } from '@/shared/api/types';
import {
  findIndustry,
  findIndustryPath,
  flattenIndustryOptions,
  parseKeywords,
} from './industries';

const node = (
  id: number,
  name: string,
  parentId: number | null,
  children: IndustryResponse[] = [],
): IndustryResponse => {
  return {
    id,
    parent_id: parentId,
    name,
    description: null,
    keywords: [],
    items_count: 0,
    children,
    created_at: '2026-12-25T08:00:00Z',
    updated_at: '2026-12-25T08:00:00Z',
  };
};

const grandchild = node(3, 'Вентфасады', 2);
const child = node(2, 'Фасады', 1, [grandchild]);
const root = node(1, 'Строительство', null, [child]);
const other = node(4, 'Нефтехимия', null);

describe('industries lib', () => {
  it('flattens tree with path labels', () => {
    expect(flattenIndustryOptions([root, other])).toEqual([
      { value: 1, label: 'Строительство', depth: 0 },
      { value: 2, label: 'Строительство / Фасады', depth: 1 },
      { value: 3, label: 'Строительство / Фасады / Вентфасады', depth: 2 },
      { value: 4, label: 'Нефтехимия', depth: 0 },
    ]);
  });

  it('excludes the node itself and all its descendants', () => {
    expect(flattenIndustryOptions([root, other], { excludeId: 2 })).toEqual([
      { value: 1, label: 'Строительство', depth: 0 },
      { value: 4, label: 'Нефтехимия', depth: 0 },
    ]);
  });

  it('finds nodes recursively', () => {
    expect(findIndustry([root, other], 3)?.name).toBe('Вентфасады');
    expect(findIndustry([root, other], 999)).toBeNull();
  });

  it('finds path from root to node for auto-expanding ancestors', () => {
    expect(findIndustryPath([root, other], 3)).toEqual([1, 2, 3]);
    expect(findIndustryPath([root, other], 4)).toEqual([4]);
    expect(findIndustryPath([root, other], 999)).toEqual([]);
  });

  it('parses keywords, trims and deduplicates case-insensitively', () => {
    expect(parseKeywords(' фасад \n\nФасад\nкровля\n')).toEqual(['фасад', 'кровля']);
  });
});
