import { api } from './client';
import type {
  SourceCreateRequest,
  SourceResponse,
  SourceUpdateRequest,
} from './types';

export async function fetchSources(): Promise<SourceResponse[]> {
  const response = await api.get<SourceResponse[]>('/sources');
  return response.data;
}

export async function createSource(payload: SourceCreateRequest): Promise<SourceResponse> {
  const response = await api.post<SourceResponse>('/sources', payload);
  return response.data;
}

export async function updateSource(
  sourceId: number,
  payload: SourceUpdateRequest,
): Promise<SourceResponse> {
  const response = await api.put<SourceResponse>(`/sources/${sourceId}`, payload);
  return response.data;
}

export async function deleteSource(sourceId: number): Promise<void> {
  await api.delete(`/sources/${sourceId}`);
}
