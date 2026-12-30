import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';

export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'pf-theme';

const getInitialTheme = (): ThemeMode => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export const useThemeStore = defineStore('theme', () => {
  const mode = ref<ThemeMode>(getInitialTheme());
  const isDark = computed(() => mode.value === 'dark');

  const applyTheme = (value: ThemeMode): void => {
    document.documentElement.dataset.theme = value;
  };

  applyTheme(mode.value);

  watch(mode, (value) => {
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // ignore storage errors
    }
    applyTheme(value);
  });

  const toggle = (): void => {
    mode.value = mode.value === 'dark' ? 'light' : 'dark';
  };

  return { mode, isDark, toggle };
});
