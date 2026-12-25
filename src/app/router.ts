import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';

import AppLayout from '@/app/layouts/AppLayout.vue';
import { useAuthStore } from '@/features/auth/authStore';

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/pages/LoginPage/LoginPage.vue'),
    meta: { public: true, title: 'Вход' },
  },
  {
    path: '/',
    component: AppLayout,
    redirect: '/tasks',
    children: [
      {
        path: 'tasks',
        name: 'tasks',
        component: () => import('@/pages/TasksPage/TasksPage.vue'),
        meta: { title: 'Задачи' },
      },
      {
        path: 'monitoring',
        name: 'monitoring',
        component: () => import('@/pages/MonitoringPage/MonitoringPage.vue'),
        meta: { title: 'Мониторинг', superadminOnly: true },
      },
      {
        path: 'companies',
        name: 'companies',
        component: () => import('@/pages/CompaniesPage/CompaniesPage.vue'),
        meta: { title: 'Компании' },
      },
      {
        path: 'industries',
        name: 'industries',
        component: () => import('@/pages/IndustriesPage/IndustriesPage.vue'),
        meta: { title: 'Сферы' },
      },
      {
        path: 'mailings',
        name: 'mailings',
        component: () => import('@/pages/MailingsPage/MailingsPage.vue'),
        meta: { title: 'Рассылки' },
      },
      {
        path: 'mailings/:id',
        name: 'mailing-detail',
        component: () => import('@/pages/MailingDetailPage/MailingDetailPage.vue'),
        meta: { title: 'Карточка рассылки' },
      },
      {
        path: 'tasks/:id',
        name: 'task-detail',
        component: () => import('@/pages/TaskDetailPage/TaskDetailPage.vue'),
        meta: { title: 'Задача парсинга' },
      },
      {
        path: 'products',
        name: 'products',
        component: () => import('@/pages/ProductsPage/ProductsPage.vue'),
        meta: { title: 'Товары' },
      },
      {
        path: 'sources',
        name: 'sources',
        component: () => import('@/pages/SourcesPage/SourcesPage.vue'),
        meta: { title: 'Источники' },
      },
      {
        path: 'search-settings',
        name: 'search-settings',
        component: () => import('@/pages/SearchSettingsPage/SearchSettingsPage.vue'),
        meta: { title: 'Настройки поиска' },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/pages/NotFoundPage/NotFoundPage.vue'),
    meta: { public: true, title: 'Страница не найдена' },
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 };
  },
});

router.beforeEach(async (to) => {
  const title = typeof to.meta.title === 'string' ? to.meta.title : 'Админка';
  document.title = `${title} · Админка`;

  const auth = useAuthStore();

  if (to.meta.public) {
    if (to.name === 'login') {
      if (!auth.isAuthenticated) {
        await auth.restoreSession();
      }
      if (auth.isAuthenticated) {
        return { name: 'tasks' };
      }
    }
    return true;
  }

  if (!auth.isAuthenticated) {
    await auth.restoreSession();
    if (!auth.isAuthenticated) {
      return { name: 'login', query: { redirect: to.fullPath } };
    }
  }

  try {
    await auth.ensureUser();
  } catch {
    return { name: 'login' };
  }

  if (to.meta.superadminOnly && !auth.isSuperadmin) {
    return { name: 'tasks' };
  }

  return true;
});

export default router;
