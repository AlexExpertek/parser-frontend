import { describe, expect, it } from 'vitest';

import {
  cloneSearchConfig,
  emptySearchConfig,
  hasSearchRules,
  normalizeSearchConfig,
} from '@/shared/lib/searchConfig';

describe('searchConfig helpers', () => {
  it('normalizes empty phrases, duplicates, whitespace and weights', () => {
    const normalized = normalizeSearchConfig({
      priority_phrases: [
        { term: '  алюминиевая лента  ', weight: 10 },
        { term: 'Алюминиевая лента', weight: 5 },
        { term: '   ', weight: 3 },
        { term: 'лист', weight: 0 },
      ],
      material_terms: [' алюминий ', 'алюминий', ''],
      product_terms: ['лента', ' Лента '],
      material_product_weight: Number.NaN,
      boost_terms: ['АД31', 'ад31', ' PVDF '],
      boost_weight: -1,
    });

    expect(normalized.priority_phrases).toEqual([
      { term: 'алюминиевая лента', weight: 10 },
      { term: 'лист', weight: 1 },
    ]);
    expect(normalized.material_terms).toEqual(['алюминий']);
    expect(normalized.product_terms).toEqual(['лента']);
    expect(normalized.material_product_weight).toBe(4);
    expect(normalized.boost_terms).toEqual(['АД31', 'PVDF']);
    expect(normalized.boost_weight).toBe(1);
  });

  it('detects whether the config has usable rules', () => {
    expect(hasSearchRules(emptySearchConfig())).toBe(false);
    expect(
      hasSearchRules({
        ...emptySearchConfig(),
        priority_phrases: [{ term: 'алюминиевая лента', weight: 10 }],
      }),
    ).toBe(true);
    expect(
      hasSearchRules({
        ...emptySearchConfig(),
        material_terms: ['алюминий'],
        product_terms: ['лента'],
      }),
    ).toBe(true);
    expect(
      hasSearchRules({ ...emptySearchConfig(), material_terms: ['алюминий'] }),
    ).toBe(false);
    expect(hasSearchRules({ ...emptySearchConfig(), terms: ['нефтехимия'] })).toBe(true);
  });

  it('clones config without sharing mutable arrays', () => {
    const original = {
      ...emptySearchConfig(),
      priority_phrases: [{ term: 'лента', weight: 5 }],
      material_terms: ['алюминий'],
    };
    const cloned = cloneSearchConfig(original);
    const clonedPhrase = cloned.priority_phrases[0];
    if (!clonedPhrase) throw new Error('phrase expected');
    clonedPhrase.weight = 99;
    cloned.material_terms.push('медь');
    expect(original.priority_phrases[0]?.weight).toBe(5);
    expect(original.material_terms).toEqual(['алюминий']);
  });
});
