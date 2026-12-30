import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';

import Antd from 'ant-design-vue';

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  replace: vi.fn(),
  query: {} as Record<string, unknown>,
}));

vi.mock('@/features/auth/authStore', () => ({
  useAuthStore: () => ({
    login: mocks.login,
  }),
}));

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: mocks.query }),
  useRouter: () => ({ replace: mocks.replace }),
}));

import LoginPage from './LoginPage.vue';

if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
}

if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {
      return undefined;
    }
    unobserve() {
      return undefined;
    }
    disconnect() {
      return undefined;
    }
  } as unknown as typeof ResizeObserver;
}

const mountLogin = () => {
  return mount(LoginPage, {
    global: {
      plugins: [Antd],
      stubs: {
        ThemeToggle: true,
      },
    },
  });
};

const submitForm = async (wrapper: ReturnType<typeof mountLogin>) => {
  await wrapper.find('form').trigger('submit');
  await flushPromises();
};

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(mocks.query)) delete mocks.query[key];
  });

  it('shows validation errors for empty credentials and does not call login', async () => {
    const wrapper = mountLogin();
    await submitForm(wrapper);

    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Введите логин');
      expect(wrapper.text()).toContain('Введите пароль');
    });
    expect(mocks.login).not.toHaveBeenCalled();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it('logs in with trimmed username and redirects to the safe query path', async () => {
    mocks.query.redirect = '/sources';
    mocks.login.mockResolvedValue(undefined);
    const wrapper = mountLogin();

    await wrapper.find('input[placeholder="Логин"]').setValue(' admin ');
    await wrapper.find('input[placeholder="Пароль"]').setValue('secret');
    await submitForm(wrapper);

    await vi.waitFor(() => {
      expect(mocks.login).toHaveBeenCalledWith('admin', 'secret', false);
      expect(mocks.replace).toHaveBeenCalledWith('/sources');
    });
  });

  it('shows an error and does not redirect when login fails', async () => {
    mocks.login.mockRejectedValue(new Error('Invalid username or password'));
    const wrapper = mountLogin();

    await wrapper.find('input[placeholder="Логин"]').setValue('admin');
    await wrapper.find('input[placeholder="Пароль"]').setValue('wrong');
    await submitForm(wrapper);

    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Invalid username or password');
    });
    expect(wrapper.find('.pf-login__alert').exists()).toBe(true);
    expect(mocks.replace).not.toHaveBeenCalled();
  });
});
