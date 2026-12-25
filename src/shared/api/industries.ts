import { api } from './client';
import type {
  IndustryCreateRequest,
  IndustryResponse,
  IndustryUpdateRequest,
} from './types';

export async function fetchIndustries(): Promise<IndustryResponse[]> {
  const response = await api.get<IndustryResponse[]>('/industries');
  return response.data;
}

export async function createIndustry(payload: IndustryCreateRequest): Promise<IndustryResponse> {
  const response = await api.post<IndustryResponse>('/industries', payload);
  return response.data;
}

export async function updateIndustry(
  industryId: number,
  payload: IndustryUpdateRequest,
): Promise<IndustryResponse> {
  const response = await api.put<IndustryResponse>(`/industries/${industryId}`, payload);
  return response.data;
}

export async function deleteIndustry(industryId: number): Promise<void> {
  await api.delete(`/industries/${industryId}`);
}
