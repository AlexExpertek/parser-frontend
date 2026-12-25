import { api } from './client';
import type {
  BitrixRecipient,
  MailingContentType,
  MailingCreateRequest,
  MailingDetailResponse,
  MailingListResponse,
} from './types';

export interface MailingsQuery {
  limit?: number;
  offset?: number;
  q?: string;
  status?: string;
  content_type?: MailingContentType;
  date_from?: string;
  date_to?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export async function fetchBitrixRecipients(): Promise<BitrixRecipient[]> {
  const response = await api.get<BitrixRecipient[]>('/mailings/recipients');
  return response.data;
}

export async function fetchMailings(params: MailingsQuery = {}): Promise<MailingListResponse> {
  const response = await api.get<MailingListResponse>('/mailings', { params });
  return response.data;
}

export async function fetchMailing(mailingId: number): Promise<MailingDetailResponse> {
  const response = await api.get<MailingDetailResponse>(`/mailings/${mailingId}`);
  return response.data;
}

export async function createMailing(
  payload: MailingCreateRequest,
): Promise<MailingDetailResponse> {
  const response = await api.post<MailingDetailResponse>('/mailings', payload);
  return response.data;
}

export async function updateMailing(
  mailingId: number,
  payload: MailingCreateRequest,
): Promise<MailingDetailResponse> {
  const response = await api.put<MailingDetailResponse>(`/mailings/${mailingId}`, payload);
  return response.data;
}

export async function deleteMailing(mailingId: number): Promise<void> {
  await api.delete(`/mailings/${mailingId}`);
}
