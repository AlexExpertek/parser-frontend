import { api } from './client';
import type {
  SourceCreateRequest,
  SourceResponse,
  SourceUpdateRequest,
} from './types';

export const fetchSources = async (): Promise<SourceResponse[]> => {
  const response = await api.get<SourceResponse[]>('/sources');
  return response.data;
};

export const createSource = async (payload: SourceCreateRequest): Promise<SourceResponse> => {
  const response = await api.post<SourceResponse>('/sources', payload);
  return response.data;
};

export const updateSource = async (
  sourceId: number,
  payload: SourceUpdateRequest,
): Promise<SourceResponse> => {
  const response = await api.put<SourceResponse>(`/sources/${sourceId}`, payload);
  return response.data;
};

export const deleteSource = async (sourceId: number): Promise<void> => {
  await api.delete(`/sources/${sourceId}`);
};
