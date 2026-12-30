import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import {
  fetchMe,
  login as loginApi,
  logout as logoutApi,
  refreshSession as refreshSessionApi,
} from '@/shared/api/auth';
import { TOKEN_KEY } from '@/shared/api/client';
import type { User } from '@/shared/api/types';

const SESSION_FLAG_KEY = 'pf_remember_session';

const hasRememberedSession = (): boolean => {
  try {
    return localStorage.getItem(SESSION_FLAG_KEY) === '1';
  } catch {
    return false;
  }
};

const setRememberedSessionFlag = (value: boolean): void => {
  try {
    if (value) {
      localStorage.setItem(SESSION_FLAG_KEY, '1');
    } else {
      localStorage.removeItem(SESSION_FLAG_KEY);
    }
  } catch {
    // localStorage unavailable
  }
};

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(sessionStorage.getItem(TOKEN_KEY));
  const user = ref<User | null>(null);
  const loadingUser = ref(false);
  const sessionChecked = ref(false);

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

  const login = async (
    username: string,
    password: string,
    remember = false,
  ): Promise<void> => {
    const response = await loginApi({ username, password, remember });
    setRememberedSessionFlag(remember);
    sessionChecked.value = true;
    setToken(response.access_token);
    user.value = await fetchMe();
  };

  const restoreSession = async (): Promise<boolean> => {
    if (sessionChecked.value) return Boolean(token.value);
    sessionChecked.value = true;
    if (token.value) return true;
    if (!hasRememberedSession()) return false;
    try {
      const response = await refreshSessionApi();
      setToken(response.access_token);
      user.value = await fetchMe();
      return true;
    } catch {
      setRememberedSessionFlag(false);
      setToken(null);
      user.value = null;
      return false;
    }
  };

  const ensureUser = async (): Promise<void> => {
    if (!token.value || user.value) return;
    loadingUser.value = true;
    try {
      user.value = await fetchMe();
    } catch (error) {
      if (token.value) {
        void logout();
      }
      throw error;
    } finally {
      loadingUser.value = false;
    }
  };

  const logout = async (): Promise<void> => {
    setRememberedSessionFlag(false);
    setToken(null);
    user.value = null;
    sessionChecked.value = true;
    try {
      await logoutApi();
    } catch {
      // ignore logout errors
    }
  };

  return {
    token,
    user,
    loadingUser,
    isAuthenticated,
    isSuperadmin,
    login,
    restoreSession,
    ensureUser,
    logout,
    setToken,
  };
});
