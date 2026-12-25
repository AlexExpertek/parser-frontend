import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { fetchMe, login as loginApi } from '@/shared/api/auth';
import { TOKEN_KEY } from '@/shared/api/client';
import type { User } from '@/shared/api/types';

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(sessionStorage.getItem(TOKEN_KEY));
  const user = ref<User | null>(null);
  const loadingUser = ref(false);

  const isAuthenticated = computed(() => Boolean(token.value));
  const isSuperadmin = computed(() => user.value?.role === 'superadmin');

  const setToken = (value: string | null): void => {
    token.value = value;
    if (value) {
      sessionStorage.setItem(TOKEN_KEY, value);
    } else {
      sessionStorage.removeItem(TOKEN_KEY);
    }
  };

  const login = async (username: string, password: string): Promise<void> => {
    const response = await loginApi({ username, password });
    setToken(response.access_token);
    user.value = await fetchMe();
  };

  const ensureUser = async (): Promise<void> => {
    if (!token.value || user.value) return;
    loadingUser.value = true;
    try {
      user.value = await fetchMe();
    } catch (error) {
      logout();
      throw error;
    } finally {
      loadingUser.value = false;
    }
  };

  const logout = (): void => {
    setToken(null);
    user.value = null;
  };

  return {
    token,
    user,
    loadingUser,
    isAuthenticated,
    isSuperadmin,
    login,
    ensureUser,
    logout,
    setToken,
  };
});
