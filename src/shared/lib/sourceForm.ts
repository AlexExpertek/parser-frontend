import type { SourceMode } from '@/shared/api/types';

export const SOURCE_MODES: SourceMode[] = ['auto', 'http', 'browser'];

export const parseSourceLines = (value: string): string[] => {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
};

export const formatSourceLines = (values: string[]): string => {
  return values.join('\n');
};

export const parseSourceJsonObject = (value: string, label: string): Record<string, unknown> => {
  const trimmed = value.trim();
  if (!trimmed) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error(`${label}: некорректный JSON`);
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`${label}: ожидается JSON-объект вида {...}`);
  }
  return parsed as Record<string, unknown>;
};

export const formatSourceJson = (value: Record<string, unknown>): string => {
  return Object.keys(value).length > 0 ? JSON.stringify(value, null, 2) : '{}';
};
