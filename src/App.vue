<script setup lang="ts">
import { computed } from 'vue';
import { theme } from 'ant-design-vue';
import ruRU from 'ant-design-vue/es/locale/ru_RU';

import { useThemeStore } from '@/features/theme/themeStore';

const themeStore = useThemeStore();

const themeConfig = computed(() => ({
  algorithm: themeStore.isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
  token: {
    colorPrimary: themeStore.isDark ? '#60a5fa' : '#2563eb',
    colorInfo: themeStore.isDark ? '#60a5fa' : '#2563eb',
    borderRadius: 10,
    fontFamily: "'Inter Variable', 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    colorBgLayout: themeStore.isDark ? '#0b1220' : '#f3f5fa',
    colorBgContainer: themeStore.isDark ? '#111c30' : '#ffffff',
    colorBorderSecondary: themeStore.isDark ? '#223350' : '#e3e9f2',
  },
  components: {
    Table: {
      headerBg: themeStore.isDark ? '#152238' : '#f7f9fc',
      headerColor: themeStore.isDark ? '#9fb0c7' : '#5b6b82',
      rowHoverBg: themeStore.isDark ? '#162338' : '#f8fafc',
      borderColor: themeStore.isDark ? '#223350' : '#e3e9f2',
    },
    Drawer: {
      colorBgElevated: themeStore.isDark ? '#111c30' : '#ffffff',
    },
    Modal: {
      contentBg: themeStore.isDark ? '#111c30' : '#ffffff',
    },
  },
}));
</script>

<template>
  <a-config-provider :locale="ruRU" :theme="themeConfig">
    <router-view />
  </a-config-provider>
</template>
