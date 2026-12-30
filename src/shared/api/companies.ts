import { api } from './client';
import type {
  CompanyListResponse,
  CompanyResponse,
  SourceResponse,
} from './types';

export interface CompaniesQuery {
  q?: string;
  region?: string;
  has_website?: boolean;
  run_id?: number;
  limit?: number;
  offset?: number;
}

export const fetchCompanies = async (
  params: CompaniesQuery = {},
): Promise<CompanyListResponse> => {
  const response = await api.get<CompanyListResponse>('/companies', { params });
  return response.data;
};

export const fetchCompany = async (companyId: number): Promise<CompanyResponse> => {
  const response = await api.get<CompanyResponse>(`/companies/${companyId}`);
  return response.data;
};

export const enrichCompany = async (companyId: number): Promise<CompanyResponse> => {
  const response = await api.post<CompanyResponse>(`/companies/${companyId}/enrich`);
  return response.data;
};

export const createCompanySource = async (companyId: number): Promise<SourceResponse> => {
  const response = await api.post<SourceResponse>(`/companies/${companyId}/source`);
  return response.data;
};
