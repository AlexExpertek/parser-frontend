import type { SourceResponse } from '@/shared/api/types';

export type { SourceResponse } from '@/shared/api/types';

export function sourceModeLabel(mode: string): string {
  const labels: Record<string, string> = {
    auto: 'Авто',
    http: 'HTTP',
    browser: 'Браузер',
  };
  return labels[mode] ?? mode;
}

export function hasSourceAuth(source: Pick<SourceResponse, 'auth'>): boolean {
  return Object.keys(source.auth ?? {}).length > 0;
}
