import { api } from './client';
import type { LoginRequest, TokenResponse, User } from './types';

export const login = async (payload: LoginRequest): Promise<TokenResponse> => {
  const response = await api.post<TokenResponse>('/auth/login', payload);
  return response.data;
};

export const fetchMe = async (): Promise<User> => {
  const response = await api.get<User>('/auth/me');
  return response.data;
};
