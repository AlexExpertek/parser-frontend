<script setup lang="ts">
import { computed } from 'vue';

import { useThemeStore } from './themeStore';

const themeStore = useThemeStore();
const title = computed(() =>
  themeStore.isDark ? 'Переключить на светлую тему' : 'Переключить на тёмную тему',
);
</script>

<template>
  <button
    type="button"
    class="pf-theme-toggle"
    :title="title"
    :aria-label="title"
    @click="themeStore.toggle()"
  >
    <span class="pf-theme-toggle__track">
      <span class="pf-theme-toggle__thumb" :class="{ 'pf-theme-toggle__thumb--dark': themeStore.isDark }">
        <svg v-if="themeStore.isDark" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <path
            fill="currentColor"
            d="M21.3 14.2a8.8 8.8 0 0 1-11.5-11 1 1 0 0 0-1.3-1.2A10.8 10.8 0 1 0 22.5 15.5a1 1 0 0 0-1.2-1.3Z"
          />
        </svg>
        <svg v-else viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 17.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11Zm0 2.2a1 1 0 0 1 1 1V22a1 1 0 1 1-2 0v-1.3a1 1 0 0 1 1-1Zm0-17.4a1 1 0 0 1 1 1V5a1 1 0 1 1-2 0V3.3a1 1 0 0 1 1-1Zm8.7 7.7a1 1 0 0 1 1 1v2a1 1 0 1 1-2 0v-2a1 1 0 0 1 1-1Zm-17.4 0a1 1 0 0 1 1 1v2a1 1 0 1 1-2 0v-2a1 1 0 0 1 1-1Zm14.3-6.1a1 1 0 0 1 1.4 1.4l-.9.9a1 1 0 0 1-1.4-1.4l.9-.9ZM4 18.6a1 1 0 0 1 1.4 0l.9.9a1 1 0 0 1-1.4 1.4l-.9-.9a1 1 0 0 1 0-1.4Zm14.6 2.3a1 1 0 0 1-1.4-1.4l.9-.9a1 1 0 1 1 1.4 1.4l-.9.9ZM6.3 4.6a1 1 0 0 1 0 1.4l-.9.9a1 1 0 1 1-1.4-1.4l.9-.9a1 1 0 0 1 1.4 0Z"
          />
        </svg>
      </span>
    </span>
  </button>
</template>

<style scoped lang="scss">
.pf-theme-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface-2);
  border-radius: 999px;
  cursor: pointer;
  transition: border-color 0.2s ease, background-color 0.2s ease;

  &:hover {
    border-color: var(--pf-primary);
  }
}

.pf-theme-toggle__track {
  display: inline-flex;
  width: 52px;
  height: 28px;
  padding: 3px;
  align-items: center;
  border-radius: 999px;
  background: var(--pf-surface-3);
}

.pf-theme-toggle__thumb {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  color: #d97706;
  background: #fff7e6;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.2);
  transition: transform 0.2s ease, background-color 0.2s ease, color 0.2s ease;
}

.pf-theme-toggle__thumb--dark {
  transform: translateX(24px);
  background: #1e293b;
  color: #bfdbfe;
}
</style>
