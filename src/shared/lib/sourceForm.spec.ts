import { describe, expect, it } from 'vitest';

import {
  formatSourceJson,
  formatSourceLines,
  parseSourceJsonObject,
  parseSourceLines,
} from './sourceForm';

describe('sourceForm helpers', () => {
  it('parses and formats line lists', () => {
    expect(parseSourceLines(' https://a.ru/ \n\n/catalog/\r\n')).toEqual([
      'https://a.ru/',
      '/catalog/',
    ]);
    expect(formatSourceLines(['one', 'two'])).toBe('one\ntwo');
  });

  it('parses JSON objects and rejects arrays or broken JSON', () => {
    expect(parseSourceJsonObject('', 'Селекторы')).toEqual({});
    expect(parseSourceJsonObject('{"title": "h1"}', 'Селекторы')).toEqual({ title: 'h1' });
    expect(formatSourceJson({})).toBe('{}');
    expect(formatSourceJson({ title: 'h1' })).toContain('"title": "h1"');
    expect(() => parseSourceJsonObject('[1, 2]', 'Селекторы')).toThrow('ожидается JSON-объект');
    expect(() => parseSourceJsonObject('{broken', 'Селекторы')).toThrow('некорректный JSON');
  });
});
