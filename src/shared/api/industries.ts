import { api } from './client';
import type {
  IndustryCreateRequest,
  IndustryResponse,
  IndustryUpdateRequest,
} from './types';

export const fetchIndustries = async (): Promise<IndustryResponse[]> => {
  const response = await api.get<IndustryResponse[]>('/industries');
  return response.data;
};

export const createIndustry = async (payload: IndustryCreateRequest): Promise<IndustryResponse> => {
  const response = await api.post<IndustryResponse>('/industries', payload);
  return response.data;
};

export const updateIndustry = async (
  industryId: number,
  payload: IndustryUpdateRequest,
): Promise<IndustryResponse> => {
  const response = await api.put<IndustryResponse>(`/industries/${industryId}`, payload);
  return response.data;
};

export const deleteIndustry = async (industryId: number): Promise<void> => {
  await api.delete(`/industries/${industryId}`);
};
