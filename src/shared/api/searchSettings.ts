import { api } from './client';
import type {
  SearchConfig,
  SearchSettingsHistoryResponse,
  SearchSettingsPreviewRequest,
  SearchSettingsPreviewResponse,
  SearchSettingsResponse,
  SearchSettingsSaveRequest,
} from './types';

export const fetchSearchSettings = async (): Promise<SearchSettingsResponse> => {
  const response = await api.get<SearchSettingsResponse>('/search-settings');
  return response.data;
};

export const saveSearchSettings = async (
  config: SearchConfig,
  comment?: string,
): Promise<SearchSettingsResponse> => {
  const payload: SearchSettingsSaveRequest = {
    config,
    comment: comment?.trim() || null,
  };
  const response = await api.put<SearchSettingsResponse>('/search-settings', payload);
  return response.data;
};

export const fetchSearchSettingsHistory = async (
  limit = 50,
  offset = 0,
): Promise<SearchSettingsHistoryResponse> => {
  const response = await api.get<SearchSettingsHistoryResponse>('/search-settings/history', {
    params: { limit, offset },
  });
  return response.data;
};

export const restoreSearchSettings = async (version: number): Promise<SearchSettingsResponse> => {
  const response = await api.post<SearchSettingsResponse>(`/search-settings/${version}/restore`);
  return response.data;
};

export const previewSearchSettings = async (
  payload: SearchSettingsPreviewRequest,
): Promise<SearchSettingsPreviewResponse> => {
  const response = await api.post<SearchSettingsPreviewResponse>('/search-settings/preview', payload);
  return response.data;
};
