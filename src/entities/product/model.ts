import type { ItemResponse } from '@/shared/api/types';

export type { ItemListResponse, ItemResponse, ItemsQuery } from '@/shared/api/types';

export type ScoreTone = 'high' | 'mid' | 'low' | 'base';

export const productScoreTone = (score: number): ScoreTone => {
  if (score >= 20) return 'high';
  if (score >= 12) return 'mid';
  if (score >= 6) return 'low';
  return 'base';
};

export const productDisplayName = (item: Pick<ItemResponse, 'name'>): string => {
  const name = item.name?.trim();
  return name || 'Без наименования';
};
