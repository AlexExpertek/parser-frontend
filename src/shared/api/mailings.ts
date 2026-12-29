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
  MailingPreviewResponse,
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
  onProgress?: (percent: number) => void,
): Promise<MailingAttachmentInfo> => {
  const response = await api.post<MailingAttachmentInfo>('/mailings/attachments', payload, {
    onUploadProgress: (event) => {
      if (!onProgress) return;
      const total = event.total ?? 0;
      onProgress(total > 0 ? Math.min(100, Math.round((event.loaded / total) * 100)) : 0);
    },
  });
  return response.data;
};

export const deleteMailingAttachment = async (attachmentId: number): Promise<void> => {
  await api.delete(`/mailings/attachments/${attachmentId}`);
};

export const uploadMailingImage = async (
  payload: MailingImageUploadRequest,
  onProgress?: (percent: number) => void,
): Promise<MailingImageInfo> => {
  const response = await api.post<MailingImageInfo>('/mailings/images', payload, {
    onUploadProgress: (event) => {
      if (!onProgress) return;
      const total = event.total ?? 0;
      onProgress(total > 0 ? Math.min(100, Math.round((event.loaded / total) * 100)) : 0);
    },
  });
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

export const fetchMailingPreview = async (mailingId: number): Promise<MailingPreviewResponse> => {
  const response = await api.get<MailingPreviewResponse>(`/mailings/${mailingId}/preview`);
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
