import { api } from './client';
import type {
  ItemListResponse,
  ItemsQuery,
  RunCreateRequest,
  RunListResponse,
  RunLogListResponse,
  RunResponse,
} from './types';

export interface ListRunsParams {
  limit?: number;
  offset?: number;
}

export const fetchRuns = async (params: ListRunsParams = {}): Promise<RunListResponse> => {
  const response = await api.get<RunListResponse>('/runs', { params });
  return response.data;
};

export const fetchRun = async (id: number): Promise<RunResponse> => {
  const response = await api.get<RunResponse>(`/runs/${id}`);
  return response.data;
};

export const createRun = async (payload: RunCreateRequest = {}): Promise<RunResponse> => {
  const response = await api.post<RunResponse>('/runs', payload);
  return response.data;
};

export const cancelRun = async (id: number): Promise<RunResponse> => {
  const response = await api.post<RunResponse>(`/runs/${id}/cancel`);
  return response.data;
};

export const fetchRunLogs = async (id: number, limit = 200): Promise<RunLogListResponse> => {
  const response = await api.get<RunLogListResponse>(`/runs/${id}/logs`, { params: { limit } });
  return response.data;
};

export const fetchRunItems = async (
  id: number,
  query: Omit<ItemsQuery, 'run_id'> = {},
): Promise<ItemListResponse> => {
  const response = await api.get<ItemListResponse>(`/runs/${id}/items`, { params: query });
  return response.data;
};
