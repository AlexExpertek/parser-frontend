import { describe, expect, it } from 'vitest';

import { contactSourceColor, contactSourceLabel, CONTACT_SOURCE_OPTIONS } from './contacts';

describe('contacts helpers', () => {
  it('returns labels for known source types', () => {
    expect(contactSourceLabel('product')).toBe('Товар');
    expect(contactSourceLabel('company_site')).toBe('Сайт компании');
    expect(contactSourceLabel('checko')).toBe('Checko');
    expect(contactSourceLabel('catalog')).toBe('Каталог');
  });

  it('falls back to raw source type for unknown values', () => {
    expect(contactSourceLabel('manual')).toBe('manual');
    expect(contactSourceColor('manual')).toBe('default');
  });

  it('contains all source options', () => {
    expect(CONTACT_SOURCE_OPTIONS.map((option) => option.value)).toEqual([
      'product',
      'company_site',
      'checko',
      'catalog',
    ]);
    expect(contactSourceColor('product')).toBe('blue');
  });
});
