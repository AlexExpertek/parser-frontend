<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { message } from 'ant-design-vue';
import type { Component } from 'vue';
import {
  ApartmentOutlined,
  BankOutlined,
  CloseOutlined,
  DashboardOutlined,
  GlobalOutlined,
  LogoutOutlined,
  MailOutlined,
  MenuOutlined,
  SettingOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons-vue';

import { useAuthStore } from '@/features/auth/authStore';
import ThemeToggle from '@/features/theme/ThemeToggle.vue';

interface NavItem {
  key: string;
  label: string;
  to: string;
  icon: Component;
  superadminOnly?: boolean;
}

const navItems: NavItem[] = [
  { key: 'tasks', label: 'Задачи', to: '/tasks', icon: UnorderedListOutlined },
  { key: 'companies', label: 'Компании', to: '/companies', icon: BankOutlined },
  // Страница /products скрыта из меню, но маршрут и сама страница сохранены.
  { key: 'industries', label: 'Сферы', to: '/industries', icon: ApartmentOutlined },
  { key: 'mailings', label: 'Рассылки', to: '/mailings', icon: MailOutlined },
  { key: 'sources', label: 'Источники', to: '/sources', icon: GlobalOutlined },
  { key: 'search-settings', label: 'Настройки поиска', to: '/search-settings', icon: SettingOutlined },
  {
    key: 'monitoring',
    label: 'Мониторинг',
    to: '/monitoring',
    icon: DashboardOutlined,
    superadminOnly: true,
  },
];

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const mobileOpen = ref(false);
const desktopCollapsed = ref(false);

const isMobileViewport = (): boolean => window.matchMedia('(max-width: 900px)').matches;

const closeSidebar = (): void => {
  if (isMobileViewport()) {
    mobileOpen.value = false;
  } else {
    desktopCollapsed.value = true;
  }
};

const openSidebar = (): void => {
  if (isMobileViewport()) {
    mobileOpen.value = true;
  } else {
    desktopCollapsed.value = false;
  }
};

const visibleNavItems = computed(() =>
  navItems.filter((item) => !item.superadminOnly || auth.isSuperadmin),
);

const activeKey = computed(() => {
  if (route.path.startsWith('/tasks')) return 'tasks';
  if (route.path.startsWith('/monitoring')) return 'monitoring';
  if (route.path.startsWith('/companies')) return 'companies';
  if (route.path.startsWith('/products')) return 'products';
  if (route.path.startsWith('/industries')) return 'industries';
  if (route.path.startsWith('/mailings')) return 'mailings';
  if (route.path.startsWith('/sources')) return 'sources';
  if (route.path.startsWith('/search-settings')) return 'search-settings';
  return '';
});

const pageTitle = computed(() => {
  const title = route.meta.title;
  return typeof title === 'string' ? title : 'Админка';
});

const userName = computed(() => auth.user?.username ?? 'admin');
const userInitial = computed(() => userName.value.slice(0, 1).toUpperCase());
const userRoleLabel = computed(() =>
  auth.isSuperadmin ? 'суперадминистратор' : 'администратор',
);

watch(
  () => route.fullPath,
  () => {
    mobileOpen.value = false;
  },
);

const logout = (): void => {
  void auth.logout();
  message.success('Вы вышли из системы');
  void router.push({ name: 'login' });
};
</script>

<template>
  <div class="pf-layout" :class="{ 'pf-layout--sidebar-collapsed': desktopCollapsed }">
    <aside class="pf-sidebar" :class="{ 'pf-sidebar--open': mobileOpen }">
      <div class="pf-sidebar__brand">
        <div class="pf-sidebar__brand-text">
          <strong>Админка</strong>
        </div>
        <button
          type="button"
          class="pf-sidebar__close"
          title="Скрыть меню"
          aria-label="Закрыть меню"
          @click="closeSidebar"
        >
          <CloseOutlined />
        </button>
      </div>

      <nav class="pf-sidebar__nav" aria-label="Основная навигация">
        <router-link
          v-for="item in visibleNavItems"
          :key="item.key"
          :to="item.to"
          class="pf-sidebar__link"
          :class="{ 'pf-sidebar__link--active': activeKey === item.key }"
        >
          <component :is="item.icon" class="pf-sidebar__link-icon" />
          <span>{{ item.label }}</span>
        </router-link>
      </nav>

      <button
        type="button"
        class="pf-sidebar__collapse"
        title="Скрыть меню"
        aria-label="Закрыть меню"
        @click="closeSidebar"
      >
        <CloseOutlined class="pf-sidebar__link-icon" />
        <span>Скрыть меню</span>
      </button>
    </aside>

    <div v-if="mobileOpen" class="pf-layout__scrim" @click="mobileOpen = false" />

    <div class="pf-layout__main">
      <header class="pf-topbar">
        <button
          type="button"
          class="pf-topbar__menu"
          aria-label="Открыть меню"
          @click="openSidebar"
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
              <span>{{ userRoleLabel }}</span>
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
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 30px;
  height: 30px;
  margin-left: auto;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--pf-sidebar-text);
  cursor: pointer;
  font-size: 15px;

  &:hover {
    background: rgba(255, 255, 255, 0.08);
    color: #fff;
  }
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

.pf-sidebar__collapse {
  display: flex;
  align-items: center;
  gap: 11px;
  width: 100%;
  margin-top: auto;
  padding: 10px 12px;
  border: 1px solid var(--pf-sidebar-border);
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.03);
  color: var(--pf-sidebar-muted);
  font: inherit;
  font-size: 13px;
  font-weight: 550;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.08);
    color: #fff;
  }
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

@media (min-width: 901px) {
  .pf-layout--sidebar-collapsed .pf-sidebar {
    display: none;
  }

  .pf-layout--sidebar-collapsed .pf-topbar__menu {
    display: inline-flex;
  }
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
