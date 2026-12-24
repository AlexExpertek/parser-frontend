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

export async function fetchCompanies(
  params: CompaniesQuery = {},
): Promise<CompanyListResponse> {
  const response = await api.get<CompanyListResponse>('/companies', { params });
  return response.data;
}

export async function fetchCompany(companyId: number): Promise<CompanyResponse> {
  const response = await api.get<CompanyResponse>(`/companies/${companyId}`);
  return response.data;
}

export async function enrichCompany(companyId: number): Promise<CompanyResponse> {
  const response = await api.post<CompanyResponse>(`/companies/${companyId}/enrich`);
  return response.data;
}

export async function createCompanySource(companyId: number): Promise<SourceResponse> {
  const response = await api.post<SourceResponse>(`/companies/${companyId}/source`);
  return response.data;
}
