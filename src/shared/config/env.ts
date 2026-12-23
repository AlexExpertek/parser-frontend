function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

export const env = {
  apiUrl: trimTrailingSlash(import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000/api/v1'),
  wsUrl: trimTrailingSlash(import.meta.env.VITE_WS_URL ?? 'ws://127.0.0.1:8000'),
  useMocks: import.meta.env.VITE_USE_MOCKS !== 'false',
} as const;
