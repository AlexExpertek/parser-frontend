import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import type { Plugin } from 'vue';

import { message } from 'ant-design-vue';

import type { SourceResponse } from '@/shared/api/types';
import {
  ButtonStub,
  DrawerStub,
  InputNumberStub,
  InputStub,
  ModalStub,
  PopconfirmStub,
  SelectStub,
  SpinStub,
  SwitchStub,
  TableStub,
  TextareaStub,
} from '@/test/stubs';

const apiMocks = vi.hoisted(() => ({
  fetchSources: vi.fn(),
  createSource: vi.fn(),
  updateSource: vi.fn(),
  deleteSource: vi.fn(),
}));

vi.mock('ant-design-vue', () => ({
  message: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock('@/shared/api', () => ({
  fetchSources: apiMocks.fetchSources,
  createSource: apiMocks.createSource,
  updateSource: apiMocks.updateSource,
  deleteSource: apiMocks.deleteSource,
  getErrorMessage: (error: unknown) =>
    error instanceof Error ? error.message : 'Неизвестная ошибка',
}));

import SourcesTable from './SourcesTable.vue';

const sourceOne: SourceResponse = {
  id: 1,
  key: 'metaprom',
  name: 'Метапром',
  base_url: 'https://metaprom.ru/',
  start_urls: ['https://metaprom.ru/'],
  mode: 'http',
  max_pages: 25,
  max_depth: 2,
  delay_seconds: 0.7,
  obey_robots: true,
  include_patterns: ['https://metaprom\\.ru/'],
  exclude_patterns: ['/upload/'],
  product_link_patterns: [],
  selectors: {},
  auth: {},
  enabled: true,
  created_at: '2026-12-24T08:00:00Z',
  updated_at: '2026-12-24T08:00:00Z',
};

const sourceTwo: SourceResponse = {
  ...sourceOne,
  id: 2,
  key: 'private',
  name: 'Закрытый источник',
  base_url: 'https://private.example.ru/',
  start_urls: ['https://private.example.ru/'],
  enabled: false,
  auth: { type: 'form', login_url: 'https://private.example.ru/login' },
};

const stubs = {
  'a-table': TableStub,
  'a-spin': SpinStub,
  'a-drawer': DrawerStub,
  'a-popconfirm': PopconfirmStub,
  'a-button': ButtonStub,
  'a-modal': ModalStub,
  'a-input': InputStub,
  'a-textarea': TextareaStub,
  'a-select': SelectStub,
  'a-input-number': InputNumberStub,
  'a-switch': SwitchStub,
};

const mountSources = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const queryPlugin: Plugin = {
    install(app) {
      app.use(VueQueryPlugin, { queryClient });
    },
  };
  return mount(SourcesTable, {
    global: {
      plugins: [queryPlugin],
      stubs,
    },
  });
};

const waitForText = async (wrapper: ReturnType<typeof mountSources>, text: string) => {
  await flushPromises();
  await vi.waitFor(() => {
    expect(wrapper.text()).toContain(text);
  });
};

const buttonByText = (wrapper: ReturnType<typeof mountSources>, text: string) => {
  const button = wrapper.findAll('button').find((item) => item.text().trim() === text);
  expect(button, `button ${text}`).toBeTruthy();
  return button!;
};

describe('SourcesTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.fetchSources.mockResolvedValue([sourceOne, sourceTwo]);
    apiMocks.deleteSource.mockResolvedValue(undefined);
  });

  it('renders summary and opens the source drawer on row click', async () => {
    const wrapper = mountSources();
    await waitForText(wrapper, 'Метапром');

    expect(
      wrapper.findAll('.pf-sources__summary-card strong').map((item) => item.text()),
    ).toEqual(['2', '1', '1']);
    expect(wrapper.findAll('tbody tr')).toHaveLength(2);

    await wrapper.find('tbody tr').trigger('click');

    expect(wrapper.find('.drawer-stub').exists()).toBe(true);
    expect(wrapper.find('.drawer-stub').text()).toContain('Базовый адрес');
    expect(wrapper.find('.drawer-stub').text()).toContain('https://metaprom.ru/');
    expect(buttonByText(wrapper, 'Редактировать').exists()).toBe(true);
    expect(buttonByText(wrapper, 'Удалить').exists()).toBe(true);
  });

  it('edits a source through the modal and updates the drawer', async () => {
    const updated = { ...sourceOne, name: 'Метапром обновлён', enabled: false };
    apiMocks.updateSource.mockResolvedValue(updated);
    const wrapper = mountSources();
    await waitForText(wrapper, 'Метапром');

    await wrapper.find('tbody tr').trigger('click');
    await buttonByText(wrapper, 'Редактировать').trigger('click');
    expect(wrapper.find('.modal-stub__title').text()).toBe('Редактировать источник');

    apiMocks.fetchSources.mockResolvedValue([updated, sourceTwo]);
    await wrapper.find('input[placeholder="например: КУМЗ"]').setValue('Метапром обновлён');
    await buttonByText(wrapper, 'Сохранить').trigger('click');
    await flushPromises();

    expect(apiMocks.updateSource).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ key: 'metaprom', name: 'Метапром обновлён' }),
    );
    await waitForText(wrapper, 'Метапром обновлён');
    expect(wrapper.find('.drawer-stub__title').text()).toBe('Метапром обновлён');
    expect(message.success).toHaveBeenCalledWith('Источник сохранён');
  });

  it('deletes a source after confirmation', async () => {
    const wrapper = mountSources();
    await waitForText(wrapper, 'Метапром');

    await wrapper.find('tbody tr').trigger('click');
    apiMocks.fetchSources.mockResolvedValue([sourceTwo]);
    await wrapper.find('.popconfirm-confirm').trigger('click');
    await flushPromises();

    expect(apiMocks.deleteSource).toHaveBeenCalledWith(1);
    await waitForText(wrapper, 'Закрытый источник');
    expect(wrapper.find('.drawer-stub').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('https://metaprom.ru/');
    expect(message.success).toHaveBeenCalledWith('Источник удалён');
  });

  it('keeps the drawer open and shows an error when deletion is rejected', async () => {
    apiMocks.deleteSource.mockRejectedValue(
      new Error('Нельзя удалить источник: у него уже есть страницы'),
    );
    const wrapper = mountSources();
    await waitForText(wrapper, 'Метапром');

    await wrapper.find('tbody tr').trigger('click');
    await wrapper.find('.popconfirm-confirm').trigger('click');
    await flushPromises();

    expect(apiMocks.deleteSource).toHaveBeenCalledWith(1);
    expect(wrapper.find('.drawer-stub').exists()).toBe(true);
    expect(message.error).toHaveBeenCalledWith(
      'Нельзя удалить источник: у него уже есть страницы',
    );
  });

  it('creates a source from the exposed action', async () => {
    const created: SourceResponse = {
      ...sourceOne,
      id: 3,
      key: 'new_site',
      name: 'Новый сайт',
      base_url: 'https://new.example/',
      start_urls: ['https://new.example/'],
    };
    apiMocks.createSource.mockResolvedValue(created);
    const wrapper = mountSources();
    await waitForText(wrapper, 'Метапром');

    (wrapper.vm as unknown as { openCreate: () => void }).openCreate();
    await flushPromises();
    expect(wrapper.find('.modal-stub__title').text()).toBe('Добавить источник');

    await wrapper.find('input[placeholder="например: kumz"]').setValue('new_site');
    await wrapper.find('input[placeholder="например: КУМЗ"]').setValue('Новый сайт');
    await wrapper.find('input[placeholder="https://example.ru/"]').setValue('https://new.example/');
    apiMocks.fetchSources.mockResolvedValue([created, sourceOne, sourceTwo]);
    await buttonByText(wrapper, 'Добавить').trigger('click');
    await flushPromises();

    expect(apiMocks.createSource).toHaveBeenCalledWith(
      expect.objectContaining({
        key: 'new_site',
        name: 'Новый сайт',
        base_url: 'https://new.example/',
      }),
    );
    expect(wrapper.find('.modal-stub').exists()).toBe(false);
    await waitForText(wrapper, 'Новый сайт');
    expect(message.success).toHaveBeenCalledWith('Источник добавлен');
  });
});
