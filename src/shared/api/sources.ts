import { api } from './client';
import type { SourceResponse } from './types';

export async function fetchSources(): Promise<SourceResponse[]> {
  const response = await api.get<SourceResponse[]>('/sources');
  return response.data;
}
