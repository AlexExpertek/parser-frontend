import { api } from './client';
import type { ExportFormat, ItemsQuery, MailingContentFilter } from './types';
import { datedFilename, downloadBlob, filenameFromDisposition } from '@/shared/lib/download';

export interface ProductsExportFilters {
  run_id?: number;
  source_id?: number;
  q?: string;
  industry_id?: number;
  sort_by?: ItemsQuery['sort_by'];
  sort_order?: ItemsQuery['sort_order'];
}

const cleanParams = (params: Record<string, unknown>): Record<string, unknown> => {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  );
};

export const downloadRunExport = async (runId: number, format: ExportFormat): Promise<void> => {
  const response = await api.get<Blob>(`/runs/${runId}/export`, {
    params: { format },
    responseType: 'blob',
  });
  const header = response.headers['content-disposition'];
  const filename = filenameFromDisposition(
    typeof header === 'string' ? header : undefined,
    datedFilename(`Задача_${runId}`, format),
  );
  downloadBlob(response.data, filename);
};

export interface ContactsExportFilters {
  run_id?: number;
  company_id?: number;
  q?: string;
  source_type?: string;
  email_only?: boolean;
  industry_id?: number;
}

export const downloadContactsExport = async (
  filters: ContactsExportFilters,
  format: ExportFormat,
): Promise<void> => {
  const response = await api.get<Blob>('/contacts/export', {
    params: cleanParams({ ...filters, format }),
    responseType: 'blob',
  });
  const header = response.headers['content-disposition'];
  const filename = filenameFromDisposition(
    typeof header === 'string' ? header : undefined,
    datedFilename('Контакты', format),
  );
  downloadBlob(response.data, filename);
};

export const downloadProductsExport = async (
  filters: ProductsExportFilters,
  format: ExportFormat,
): Promise<void> => {
  const response = await api.get<Blob>('/items/export', {
    params: cleanParams({ ...filters, format }),
    responseType: 'blob',
  });
  const header = response.headers['content-disposition'];
  const filename = filenameFromDisposition(
    typeof header === 'string' ? header : undefined,
    datedFilename('Товары', format),
  );
  downloadBlob(response.data, filename);
};

export interface MailingsExportFilters {
  q?: string;
  status?: string;
  content?: MailingContentFilter;
  created_by?: string;
  date_from?: string;
  date_to?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export const downloadMailingsExport = async (
  filters: MailingsExportFilters,
  format: ExportFormat = 'xlsx',
): Promise<void> => {
  const response = await api.get<Blob>('/mailings/export', {
    params: cleanParams({ ...filters, format }),
    responseType: 'blob',
  });
  const header = response.headers['content-disposition'];
  const filename = filenameFromDisposition(
    typeof header === 'string' ? header : undefined,
    datedFilename('Рассылки', format),
  );
  downloadBlob(response.data, filename);
};
