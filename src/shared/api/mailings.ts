import { api } from './client';
import type {
  BitrixRecipient,
  MailingAttachmentInfo,
  MailingAttachmentUploadRequest,
  MailingContentFilter,
  MailingCreateRequest,
  MailingDetailResponse,
  MailingImageInfo,
  MailingImageUploadRequest,
  MailingListResponse,
} from './types';

export interface MailingsQuery {
  limit?: number;
  offset?: number;
  q?: string;
  status?: string;
  content?: MailingContentFilter;
  date_from?: string;
  date_to?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export const fetchBitrixRecipients = async (): Promise<BitrixRecipient[]> => {
  const response = await api.get<BitrixRecipient[]>('/mailings/recipients');
  return response.data;
};

export const uploadMailingAttachment = async (
  payload: MailingAttachmentUploadRequest,
): Promise<MailingAttachmentInfo> => {
  const response = await api.post<MailingAttachmentInfo>('/mailings/attachments', payload);
  return response.data;
};

export const deleteMailingAttachment = async (attachmentId: number): Promise<void> => {
  await api.delete(`/mailings/attachments/${attachmentId}`);
};

export const uploadMailingImage = async (
  payload: MailingImageUploadRequest,
): Promise<MailingImageInfo> => {
  const response = await api.post<MailingImageInfo>('/mailings/images', payload);
  return response.data;
};

export const fetchMailings = async (params: MailingsQuery = {}): Promise<MailingListResponse> => {
  const response = await api.get<MailingListResponse>('/mailings', { params });
  return response.data;
};

export const fetchMailing = async (mailingId: number): Promise<MailingDetailResponse> => {
  const response = await api.get<MailingDetailResponse>(`/mailings/${mailingId}`);
  return response.data;
};

export const createMailing = async (
  payload: MailingCreateRequest,
): Promise<MailingDetailResponse> => {
  const response = await api.post<MailingDetailResponse>('/mailings', payload);
  return response.data;
};

export const updateMailing = async (
  mailingId: number,
  payload: MailingCreateRequest,
): Promise<MailingDetailResponse> => {
  const response = await api.put<MailingDetailResponse>(`/mailings/${mailingId}`, payload);
  return response.data;
};

export const deleteMailing = async (mailingId: number): Promise<void> => {
  await api.delete(`/mailings/${mailingId}`);
};
