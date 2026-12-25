import '@fontsource-variable/inter';
import 'ant-design-vue/dist/reset.css';
import '@/app/styles/global.scss';

import { createApp } from 'vue';
import { createPinia } from 'pinia';
import Antd from 'ant-design-vue';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';

import App from './App.vue';
import router from './app/router';
import { useAuthStore } from '@/features/auth/authStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 15_000,
    },
    mutations: {
      retry: 0,
    },
  },
});

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);
app.use(router);
app.use(Antd);
app.use(VueQueryPlugin, { queryClient });

try {
  localStorage.removeItem('pf_remembered_login');
} catch {
  // localStorage unavailable
}

window.addEventListener('pf:unauthorized', () => {
  const auth = useAuthStore(pinia);
  void auth.logout();
  if (router.currentRoute.value.name !== 'login') {
    void router.push({ name: 'login' });
  }
});

app.config.errorHandler = (error) => {
  console.error('Необработанная ошибка приложения:', error);
};

app.mount('#app');
