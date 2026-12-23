import { api } from './client';
import type { LoginRequest, TokenResponse, User } from './types';

export async function login(payload: LoginRequest): Promise<TokenResponse> {
  const response = await api.post<TokenResponse>('/auth/login', payload);
  return response.data;
}

export async function fetchMe(): Promise<User> {
  const response = await api.get<User>('/auth/me');
  return response.data;
}
