<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { message } from 'ant-design-vue';
import {
  BarChartOutlined,
  LockOutlined,
  SafetyCertificateOutlined,
  ThunderboltOutlined,
  UserOutlined,
} from '@ant-design/icons-vue';

import { getErrorMessage } from '@/shared/api';
import { useAuthStore } from '@/features/auth/authStore';
import ThemeToggle from '@/features/theme/ThemeToggle.vue';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const form = reactive({
  username: 'admin',
  password: 'admin',
});
const loading = ref(false);
const errorText = ref('');

function fillDemoCredentials(): void {
  form.username = 'admin';
  form.password = 'admin';
  errorText.value = '';
}

async function handleSubmit(): Promise<void> {
  if (loading.value) return;
  loading.value = true;
  errorText.value = '';
  try {
    await auth.login(form.username.trim(), form.password);
    message.success('Добро пожаловать в Parser Frontend');
    const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
      ? route.query.redirect
      : '/tasks';
    await router.replace(redirect);
  } catch (error) {
    errorText.value = getErrorMessage(error);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="pf-login">
    <div class="pf-login__bg" aria-hidden="true">
      <span class="pf-login__blob pf-login__blob--one" />
      <span class="pf-login__blob pf-login__blob--two" />
    </div>

    <div class="pf-login__theme">
      <ThemeToggle />
    </div>

    <div class="pf-login__shell">
      <section class="pf-login__brand">
        <div class="pf-login__logo-row">
          <span class="pf-login__logo">
            <svg viewBox="0 0 64 64" width="26" height="26" aria-hidden="true">
              <path
                d="M20 45V19h12.5c6.4 0 10.5 3.7 10.5 9.4 0 5.8-4.1 9.5-10.5 9.5H27.5V45H20Zm7.5-13.4h4.2c2.7 0 4.3-1.2 4.3-3.2 0-1.9-1.6-3.1-4.3-3.1h-4.2v6.3Z"
                fill="currentColor"
              />
            </svg>
          </span>
          <div>
            <h1>Parser Frontend</h1>
            <p>Рабочее место администратора</p>
          </div>
        </div>

        <h2 class="pf-login__headline">
          Парсинг нефтехимии<br />
          под контролем
        </h2>
        <p class="pf-login__lead">
          Запускайте обход отраслевых сайтов, следите за прогрессом и логами в реальном времени,
          анализируйте найденные товары и выгружайте результаты.
        </p>

        <ul class="pf-login__features">
          <li>
            <span class="pf-login__feature-icon"><ThunderboltOutlined /></span>
            <div>
              <strong>Живой мониторинг</strong>
              <span>Прогресс и логи задач по WebSocket</span>
            </div>
          </li>
          <li>
            <span class="pf-login__feature-icon"><BarChartOutlined /></span>
            <div>
              <strong>Единая база товаров</strong>
              <span>Фильтры, поиск и карточки с характеристиками</span>
            </div>
          </li>
          <li>
            <span class="pf-login__feature-icon"><SafetyCertificateOutlined /></span>
            <div>
              <strong>Только нужные разделы</strong>
              <span>Задачи, товары и источники — ничего лишнего</span>
            </div>
          </li>
        </ul>
      </section>

      <section class="pf-login__panel pf-card">
        <div class="pf-login__panel-head">
          <span class="pf-login__eyebrow">Вход в систему</span>
          <h2>Авторизация</h2>
          <p>Введите логин и пароль администратора, чтобы продолжить.</p>
        </div>

        <a-alert
          v-if="errorText"
          type="error"
          show-icon
          :message="errorText"
          class="pf-login__alert"
        />

        <a-form
          :model="form"
          layout="vertical"
          required-mark="optional"
          class="pf-login__form"
          @finish="handleSubmit"
        >
          <a-form-item
            label="Логин"
            name="username"
            :rules="[{ required: true, message: 'Введите логин' }]"
          >
            <a-input v-model:value="form.username" size="large" placeholder="admin" autocomplete="username">
              <template #prefix><UserOutlined /></template>
            </a-input>
          </a-form-item>

          <a-form-item
            label="Пароль"
            name="password"
            :rules="[{ required: true, message: 'Введите пароль' }]"
          >
            <a-input-password
              v-model:value="form.password"
              size="large"
              placeholder="admin"
              autocomplete="current-password"
            >
              <template #prefix><LockOutlined /></template>
            </a-input-password>
          </a-form-item>

          <a-button type="primary" html-type="submit" size="large" block :loading="loading">
            Войти в админку
          </a-button>
        </a-form>

        <div class="pf-login__demo">
          <div>
            <span class="pf-login__demo-title">Доступ администратора</span>
            <span class="pf-login__demo-creds pf-mono">admin / admin</span>
          </div>
          <a-button size="small" type="text" @click="fillDemoCredentials">Подставить</a-button>
        </div>

        <p class="pf-login__panel-note">
          После входа токен хранится в <span class="pf-mono">sessionStorage</span> и используется для
          запросов к API и WebSocket.
        </p>
      </section>
    </div>
  </div>
</template>

<style scoped lang="scss">
.pf-login {
  position: relative;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px 20px;
  overflow: hidden;
  background:
    radial-gradient(1000px 600px at 10% -10%, rgba(59, 130, 246, 0.14), transparent 60%),
    radial-gradient(900px 500px at 110% 110%, rgba(124, 58, 237, 0.12), transparent 60%),
    var(--pf-bg);
}

.pf-login__bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.pf-login__blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(10px);
  opacity: 0.35;

  &--one {
    width: 280px;
    height: 280px;
    top: 8%;
    right: 18%;
    background: radial-gradient(circle, rgba(59, 130, 246, 0.4), transparent 65%);
  }

  &--two {
    width: 360px;
    height: 360px;
    bottom: -60px;
    left: -40px;
    background: radial-gradient(circle, rgba(20, 184, 166, 0.3), transparent 65%);
  }
}

.pf-login__theme {
  position: absolute;
  top: 22px;
  right: 26px;
  z-index: 2;
}

.pf-login__shell {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 1060px;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(360px, 0.85fr);
  gap: 40px;
  align-items: center;
}

.pf-login__brand {
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding: 12px 0;
}

.pf-login__logo-row {
  display: flex;
  align-items: center;
  gap: 13px;

  h1 {
    font-size: 19px;
    font-weight: 750;
    letter-spacing: -0.02em;
  }

  p {
    font-size: 12.5px;
    color: var(--pf-text-2);
  }
}

.pf-login__logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 14px;
  color: #fff;
  background: linear-gradient(135deg, #3b82f6, #1d4ed8);
  box-shadow: 0 10px 24px rgba(37, 99, 235, 0.3);
}

.pf-login__headline {
  font-size: clamp(34px, 4vw, 48px);
  line-height: 1.08;
  font-weight: 780;
  letter-spacing: -0.035em;
  color: var(--pf-text);
}

.pf-login__lead {
  max-width: 520px;
  font-size: 15.5px;
  line-height: 1.65;
  color: var(--pf-text-2);
}

.pf-login__features {
  list-style: none;
  margin: 6px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;

  li {
    display: flex;
    align-items: flex-start;
    gap: 12px;
  }

  strong {
    display: block;
    font-size: 14px;
    font-weight: 650;
    color: var(--pf-text);
  }

  span:not(.pf-login__feature-icon) {
    font-size: 13px;
    color: var(--pf-text-2);
  }
}

.pf-login__feature-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  font-size: 16px;
  color: var(--pf-primary);
  background: var(--pf-surface);
  border: 1px solid var(--pf-border);
  box-shadow: var(--pf-shadow-sm);
}

.pf-login__panel {
  padding: 28px 28px 22px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  box-shadow: var(--pf-shadow);
}

.pf-login__panel-head {
  display: flex;
  flex-direction: column;
  gap: 5px;

  h2 {
    font-size: 23px;
    font-weight: 750;
    letter-spacing: -0.02em;
  }

  p {
    font-size: 13.5px;
    color: var(--pf-text-2);
  }
}

.pf-login__eyebrow {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--pf-primary);
}

.pf-login__alert {
  border-radius: 11px;
}

.pf-login__form {
  display: flex;
  flex-direction: column;

  :deep(.ant-form-item-label > label) {
    font-weight: 600;
    color: var(--pf-text);
  }

  :deep(.ant-btn) {
    margin-top: 4px;
    height: 44px;
    font-weight: 650;
    border-radius: 11px;
  }
}

.pf-login__demo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 13px;
  border-radius: 12px;
  background: var(--pf-surface-2);
  border: 1px dashed var(--pf-border-strong);
}

.pf-login__demo-title {
  display: block;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--pf-text-3);
}

.pf-login__demo-creds {
  font-size: 13px;
  font-weight: 600;
  color: var(--pf-text);
}

.pf-login__panel-note {
  font-size: 12px;
  line-height: 1.5;
  color: var(--pf-text-3);
  text-align: center;
}

@media (max-width: 900px) {
  .pf-login__shell {
    grid-template-columns: 1fr;
    max-width: 480px;
    gap: 24px;
  }

  .pf-login__brand {
    gap: 14px;
  }

  .pf-login__features {
    display: none;
  }

  .pf-login__lead {
    font-size: 14px;
  }
}

@media (max-width: 480px) {
  .pf-login {
    padding: 20px 14px;
  }

  .pf-login__panel {
    padding: 22px 18px 18px;
  }
}
</style>
