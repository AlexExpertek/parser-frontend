import { api } from './client';
import type { ItemListResponse, ItemResponse, ItemsQuery } from './types';

export async function fetchItems(query: ItemsQuery = {}): Promise<ItemListResponse> {
  const response = await api.get<ItemListResponse>('/items', { params: query });
  return response.data;
}

export async function updateItemIndustries(
  itemId: number,
  industryIds: number[],
): Promise<ItemResponse> {
  const response = await api.put<ItemResponse>(`/items/${itemId}/industries`, {
    industry_ids: industryIds,
  });
  return response.data;
}
