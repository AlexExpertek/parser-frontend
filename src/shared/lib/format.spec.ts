import { describe, expect, it } from 'vitest';

import { datedFilename, filenameFromDisposition } from '@/shared/lib/download';
import {
  formatDuration,
  formatScore,
  logLevelLabel,
} from '@/shared/lib/format';

describe('format helpers', () => {
  it('formats duration in seconds, minutes and hours', () => {
    const start = '2026-12-23T10:00:00.000Z';
    expect(formatDuration(start, '2026-12-23T10:00:42.000Z')).toBe('42 с');
    expect(formatDuration(start, '2026-12-23T10:02:05.000Z')).toBe('2 мин 5 с');
    expect(formatDuration(start, '2026-12-23T11:15:00.000Z')).toBe('1 ч 15 мин');
  });

  it('handles empty and invalid dates', () => {
    expect(formatDuration(null, null)).toBe('—');
    expect(formatDuration('not-a-date', null)).toBe('—');
  });

  it('returns readable labels and score', () => {
    expect(logLevelLabel('warning')).toBe('WARN');
    expect(formatScore(74.6)).toBe('74,6');
    expect(formatScore(21)).toBe('21');
  });
});

describe('filenameFromDisposition', () => {
  it('extracts plain filename', () => {
    expect(filenameFromDisposition('attachment; filename="run_5.csv"', 'fallback.csv')).toBe(
      'run_5.csv',
    );
  });

  it('prefers utf-8 filename', () => {
    expect(
      filenameFromDisposition(
        "attachment; filename=\"fallback.csv\"; filename*=UTF-8''%D1%82%D0%BE%D0%B2%D0%B0%D1%80%D1%8B.csv",
        'fallback.csv',
      ),
    ).toBe('товары.csv');
  });

  it('falls back when header is missing', () => {
    expect(filenameFromDisposition(undefined, 'products.csv')).toBe('products.csv');
  });

  it('builds dated Russian export filenames', () => {
    const date = new Date(2026, 11, 29);
    expect(datedFilename('Рассылки', 'xlsx', date)).toBe('Рассылки_29_12_2026.xlsx');
    expect(datedFilename('Товары', '.csv', date)).toBe('Товары_29_12_2026.csv');
  });
});
