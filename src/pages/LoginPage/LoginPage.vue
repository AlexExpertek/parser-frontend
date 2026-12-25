<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { message } from 'ant-design-vue';
import { LockOutlined, UserOutlined } from '@ant-design/icons-vue';

import { getErrorMessage } from '@/shared/api';
import { useAuthStore } from '@/features/auth/authStore';
import ThemeToggle from '@/features/theme/ThemeToggle.vue';

const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const form = reactive({
  username: '',
  password: '',
});
const rememberSession = ref(false);
const loading = ref(false);
const errorText = ref('');

const handleSubmit = async (): Promise<void> => {
  if (loading.value) return;
  loading.value = true;
  errorText.value = '';
  try {
    const username = form.username.trim();
    await auth.login(username, form.password, rememberSession.value);
    message.success('Добро пожаловать');
    const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
      ? route.query.redirect
      : '/tasks';
    await router.replace(redirect);
  } catch (error) {
    errorText.value = getErrorMessage(error);
  } finally {
    loading.value = false;
  }
};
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

    <section class="pf-login__panel pf-card">
      <div class="pf-login__panel-head">
        <span class="pf-login__eyebrow">Вход в систему</span>
        <h1>Авторизация</h1>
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
          <a-input
            v-model:value="form.username"
            size="large"
            placeholder="Логин"
            autocomplete="username"
          >
            <template #prefix><UserOutlined /></template>
          </a-input>
        </a-form-item>

        <a-form-item
          class="pf-login__password"
          label="Пароль"
          name="password"
          :rules="[{ required: true, message: 'Введите пароль' }]"
        >
          <a-input-password
            v-model:value="form.password"
            size="large"
            placeholder="Пароль"
            autocomplete="current-password"
          >
            <template #prefix><LockOutlined /></template>
          </a-input-password>
        </a-form-item>

        <a-form-item class="pf-login__remember">
          <a-checkbox v-model:checked="rememberSession">Сохранить вход</a-checkbox>
        </a-form-item>

        <a-button type="primary" html-type="submit" size="large" block :loading="loading">
          Войти
        </a-button>
      </a-form>
    </section>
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

.pf-login__panel {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: 420px;
  padding: 30px 28px 26px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  box-shadow: var(--pf-shadow);
}

.pf-login__panel-head {
  display: flex;
  flex-direction: column;
  gap: 5px;

  h1 {
    font-size: 24px;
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

.pf-login__password {
  margin-bottom: 12px;
}

.pf-login__remember {
  margin-bottom: 8px;

  :deep(.ant-form-item-control-input) {
    min-height: 22px;
  }

  :deep(.ant-checkbox-wrapper) {
    font-size: 13px;
    color: var(--pf-text-2);
  }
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

@media (max-width: 480px) {
  .pf-login {
    padding: 20px 14px;
  }

  .pf-login__panel {
    padding: 22px 18px 20px;
  }
}
</style>
