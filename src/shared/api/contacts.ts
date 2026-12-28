import { api } from './client';
import type { ContactListResponse, ContactsQuery } from './types';

export const fetchContacts = async (query: ContactsQuery = {}): Promise<ContactListResponse> => {
  const response = await api.get<ContactListResponse>('/contacts', { params: query });
  return response.data;
};
