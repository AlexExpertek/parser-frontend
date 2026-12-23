import { api } from './client';
import type { ItemListResponse, ItemsQuery } from './types';

export async function fetchItems(query: ItemsQuery = {}): Promise<ItemListResponse> {
  const response = await api.get<ItemListResponse>('/items', { params: query });
  return response.data;
}
