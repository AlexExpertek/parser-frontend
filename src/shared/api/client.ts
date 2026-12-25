import axios from 'axios';

import { env } from '@/shared/config/env';

export const TOKEN_KEY = 'pf_token';

export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;
  readonly payload: unknown;

  constructor(message: string, status: number, detail: string, payload: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.payload = payload;
  }
}

export const api = axios.create({
  baseURL: env.apiUrl,
  timeout: 30_000,
});

const isLoginRequest = (url: string | undefined): boolean => {
  return Boolean(url && url.includes('/auth/login'));
};

const extractDetail = (data: unknown, fallback: string): string => {
  if (typeof data === 'string' && data.trim()) return data;
  if (data && typeof data === 'object' && 'detail' in data) {
    const detail = (data as { detail: unknown }).detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      const messages = detail
        .map((entry) => {
          if (entry && typeof entry === 'object' && 'msg' in entry) {
            const msg = (entry as { msg: unknown }).msg;
            return typeof msg === 'string' ? msg : null;
          }
          return null;
        })
        .filter((entry): entry is string => Boolean(entry));
      if (messages.length > 0) return messages.join('; ');
    }
  }
  return fallback;
};

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status ?? 0;
      const payload: unknown = error.response?.data;
      const detail = extractDetail(
        payload,
        status === 0 ? 'Не удалось связаться с сервером' : 'Ошибка запроса',
      );
      if (status === 401 && !isLoginRequest(error.config?.url)) {
        sessionStorage.removeItem(TOKEN_KEY);
        window.dispatchEvent(new CustomEvent('pf:unauthorized'));
      }
      return Promise.reject(new ApiError(detail, status, detail, payload));
    }
    const fallback = error instanceof Error ? error.message : 'Неизвестная ошибка';
    return Promise.reject(new ApiError(fallback, 0, fallback, null));
  },
);

export const getErrorMessage = (error: unknown): string => {
  if (error instanceof ApiError) return error.detail;
  if (error instanceof Error) return error.message;
  return 'Неизвестная ошибка';
};
