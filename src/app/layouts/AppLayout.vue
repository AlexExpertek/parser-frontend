<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { message } from 'ant-design-vue';
import type { Component } from 'vue';
import {
  CloseOutlined,
  GlobalOutlined,
  LogoutOutlined,
  MenuOutlined,
  ShoppingOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons-vue';

import { useAuthStore } from '@/features/auth/authStore';
import ThemeToggle from '@/features/theme/ThemeToggle.vue';
import { env } from '@/shared/config/env';

interface NavItem {
  key: string;
  label: string;
  to: string;
  icon: Component;
}

const navItems: NavItem[] = [
  { key: 'tasks', label: 'Задачи', to: '/tasks', icon: UnorderedListOutlined },
  { key: 'products', label: 'Товары', to: '/products', icon: ShoppingOutlined },
  { key: 'sources', label: 'Источники', to: '/sources', icon: GlobalOutlined },
];

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const mobileOpen = ref(false);

const activeKey = computed(() => {
  if (route.path.startsWith('/tasks')) return 'tasks';
  if (route.path.startsWith('/products')) return 'products';
  if (route.path.startsWith('/sources')) return 'sources';
  return '';
});

const pageTitle = computed(() => {
  const title = route.meta.title;
  return typeof title === 'string' ? title : 'Parser Frontend';
});

const userName = computed(() => auth.user?.username ?? 'admin');
const userInitial = computed(() => userName.value.slice(0, 1).toUpperCase());

watch(
  () => route.fullPath,
  () => {
    mobileOpen.value = false;
  },
);

function logout(): void {
  auth.logout();
  message.success('Вы вышли из системы');
  void router.push({ name: 'login' });
}
</script>

<template>
  <div class="pf-layout">
    <aside class="pf-sidebar" :class="{ 'pf-sidebar--open': mobileOpen }">
      <div class="pf-sidebar__brand">
        <span class="pf-sidebar__logo">
          <svg viewBox="0 0 64 64" width="22" height="22" aria-hidden="true">
            <path
              d="M20 45V19h12.5c6.4 0 10.5 3.7 10.5 9.4 0 5.8-4.1 9.5-10.5 9.5H27.5V45H20Zm7.5-13.4h4.2c2.7 0 4.3-1.2 4.3-3.2 0-1.9-1.6-3.1-4.3-3.1h-4.2v6.3Z"
              fill="currentColor"
            />
          </svg>
        </span>
        <div class="pf-sidebar__brand-text">
          <strong>Parser</strong>
          <span>Frontend · админка</span>
        </div>
        <button
          type="button"
          class="pf-sidebar__close"
          aria-label="Закрыть меню"
          @click="mobileOpen = false"
        >
          <CloseOutlined />
        </button>
      </div>

      <div class="pf-sidebar__section-label">Парсинг</div>
      <nav class="pf-sidebar__nav" aria-label="Основная навигация">
        <router-link
          v-for="item in navItems"
          :key="item.key"
          :to="item.to"
          class="pf-sidebar__link"
          :class="{ 'pf-sidebar__link--active': activeKey === item.key }"
        >
          <component :is="item.icon" class="pf-sidebar__link-icon" />
          <span>{{ item.label }}</span>
        </router-link>
      </nav>

      <div class="pf-sidebar__footer">
        <div v-if="env.useMocks" class="pf-sidebar__hint">
          <span class="pf-sidebar__hint-dot" />
          Демо-режим · моковые данные
        </div>
        <div class="pf-sidebar__version">Parser Frontend · v0.1.0</div>
      </div>
    </aside>

    <div v-if="mobileOpen" class="pf-layout__scrim" @click="mobileOpen = false" />

    <div class="pf-layout__main">
      <header class="pf-topbar">
        <button
          type="button"
          class="pf-topbar__menu"
          aria-label="Открыть меню"
          @click="mobileOpen = true"
        >
          <MenuOutlined />
        </button>
        <span class="pf-topbar__title">{{ pageTitle }}</span>

        <div class="pf-topbar__right">
          <ThemeToggle />
          <div class="pf-topbar__user">
            <span class="pf-topbar__avatar">{{ userInitial }}</span>
            <div class="pf-topbar__user-text">
              <strong>{{ userName }}</strong>
              <span>администратор</span>
            </div>
          </div>
          <a-button type="text" class="pf-topbar__logout" title="Выйти" @click="logout">
            <template #icon><LogoutOutlined /></template>
          </a-button>
        </div>
      </header>

      <main class="pf-content">
        <router-view />
      </main>
    </div>
  </div>
</template>

<style scoped lang="scss">
.pf-layout {
  display: flex;
  min-height: 100vh;
  background: var(--pf-bg);
}

.pf-sidebar {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  width: 248px;
  height: 100vh;
  flex: 0 0 248px;
  padding: 20px 14px 16px;
  color: var(--pf-sidebar-text);
  background:
    radial-gradient(120% 80% at 0% 0%, rgba(59, 130, 246, 0.2), transparent 55%),
    linear-gradient(180deg, var(--pf-sidebar-bg) 0%, var(--pf-sidebar-bg-2) 100%);
  z-index: 40;
}

.pf-sidebar__brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 4px 6px 20px;
}

.pf-sidebar__logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  color: #fff;
  background: linear-gradient(135deg, #3b82f6, #1d4ed8);
  box-shadow: 0 8px 18px rgba(29, 78, 216, 0.4);
}

.pf-sidebar__brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.25;

  strong {
    font-size: 16px;
    font-weight: 750;
    color: #f8fafc;
    letter-spacing: -0.01em;
  }

  span {
    font-size: 11px;
    color: var(--pf-sidebar-muted);
  }
}

.pf-sidebar__close {
  display: none;
  margin-left: auto;
  border: none;
  background: transparent;
  color: var(--pf-sidebar-text);
  cursor: pointer;
  font-size: 16px;
}

.pf-sidebar__section-label {
  padding: 0 10px 8px;
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--pf-sidebar-muted);
}

.pf-sidebar__nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.pf-sidebar__link {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px 12px;
  border-radius: 11px;
  font-size: 13.5px;
  font-weight: 550;
  color: var(--pf-sidebar-text);
  text-decoration: none;
  transition: background-color 0.18s ease, color 0.18s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.06);
    color: #fff;
  }

  &--active {
    background: linear-gradient(90deg, rgba(59, 130, 246, 0.26), rgba(59, 130, 246, 0.12));
    color: #fff;
    box-shadow: inset 2px 0 0 #60a5fa;
  }
}

.pf-sidebar__link-icon {
  font-size: 16px;
  opacity: 0.95;
}

.pf-sidebar__footer {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 8px 0;
}

.pf-sidebar__hint {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 11px;
  border-radius: 10px;
  font-size: 11.5px;
  color: var(--pf-sidebar-text);
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--pf-sidebar-border);
}

.pf-sidebar__hint-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #34d399;
  animation: pfPulse 1.8s ease-in-out infinite;
}

.pf-sidebar__version {
  font-size: 11px;
  color: var(--pf-sidebar-muted);
  padding-left: 2px;
}

.pf-layout__main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.pf-topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 14px;
  height: 68px;
  padding: 0 28px;
  background: color-mix(in srgb, var(--pf-surface) 86%, transparent);
  border-bottom: 1px solid var(--pf-border);
  backdrop-filter: blur(12px);
}

.pf-topbar__menu {
  display: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 1px solid var(--pf-border);
  border-radius: 10px;
  background: var(--pf-surface);
  color: var(--pf-text);
  cursor: pointer;
}

.pf-topbar__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pf-text-2);
  letter-spacing: 0.01em;
}

.pf-topbar__right {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 14px;
}

.pf-topbar__user {
  display: flex;
  align-items: center;
  gap: 9px;
}

.pf-topbar__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  font-size: 13px;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(135deg, #6366f1, #2563eb);
}

.pf-topbar__user-text {
  display: flex;
  flex-direction: column;
  line-height: 1.25;

  strong {
    font-size: 13px;
    font-weight: 650;
    color: var(--pf-text);
  }

  span {
    font-size: 11px;
    color: var(--pf-text-3);
  }
}

.pf-topbar__logout {
  color: var(--pf-text-2);
}

.pf-content {
  padding: 26px 28px 40px;
  width: 100%;
}

.pf-layout__scrim {
  display: none;
}

@media (max-width: 900px) {
  .pf-sidebar {
    position: fixed;
    left: 0;
    top: 0;
    transform: translateX(-100%);
    transition: transform 0.22s ease;
    box-shadow: 12px 0 40px rgba(0, 0, 0, 0.35);

    &--open {
      transform: translateX(0);
    }
  }

  .pf-sidebar__close {
    display: inline-flex;
  }

  .pf-layout__scrim {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 35;
    background: rgba(2, 6, 23, 0.5);
    backdrop-filter: blur(2px);
  }

  .pf-topbar {
    padding: 0 16px;
  }

  .pf-topbar__menu {
    display: inline-flex;
  }

  .pf-content {
    padding: 20px 16px 32px;
  }
}

@media (max-width: 560px) {
  .pf-topbar__title {
    display: none;
  }

  .pf-topbar__user-text {
    display: none;
  }

  .pf-topbar__right {
    gap: 10px;
  }
}
</style>
