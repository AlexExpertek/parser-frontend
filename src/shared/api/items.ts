import { api } from './client';
import type { ItemListResponse, ItemResponse, ItemsQuery } from './types';

export const fetchItems = async (query: ItemsQuery = {}): Promise<ItemListResponse> => {
  const response = await api.get<ItemListResponse>('/items', { params: query });
  return response.data;
};

export const updateItemIndustries = async (
  itemId: number,
  industryIds: number[],
): Promise<ItemResponse> => {
  const response = await api.put<ItemResponse>(`/items/${itemId}/industries`, {
    industry_ids: industryIds,
  });
  return response.data;
};
