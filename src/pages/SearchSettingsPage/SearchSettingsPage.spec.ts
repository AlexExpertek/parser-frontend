import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import type { PropType } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import type { Plugin } from 'vue';

import { message } from 'ant-design-vue';

import type {
  SearchConfig,
  SearchSettingsHistoryResponse,
  SearchSettingsResponse,
} from '@/shared/api/types';
import {
  AlertStub,
  ButtonStub,
  DrawerStub,
  InputStub,
  PopconfirmStub,
  SkeletonStub,
  TagStub,
} from '@/test/stubs';

const apiMocks = vi.hoisted(() => ({
  fetchSearchSettings: vi.fn(),
  fetchSearchSettingsHistory: vi.fn(),
  saveSearchSettings: vi.fn(),
  restoreSearchSettings: vi.fn(),
}));

vi.mock('ant-design-vue', () => ({
  message: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock('@/shared/api', () => ({
  fetchSearchSettings: apiMocks.fetchSearchSettings,
  fetchSearchSettingsHistory: apiMocks.fetchSearchSettingsHistory,
  saveSearchSettings: apiMocks.saveSearchSettings,
  restoreSearchSettings: apiMocks.restoreSearchSettings,
  getErrorMessage: (error: unknown) =>
    error instanceof Error ? error.message : 'Неизвестная ошибка',
}));

import SearchSettingsPage from './SearchSettingsPage.vue';

const EditorStub = defineComponent({
  name: 'SearchSettingsEditor',
  props: {
    modelValue: { type: Object as PropType<SearchConfig>, required: true },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () =>
      h('div', { class: 'editor-stub' }, [
        h(
          'button',
          {
            type: 'button',
            class: 'editor-change',
            onClick: () =>
              emit('update:modelValue', {
                ...props.modelValue,
                priority_phrases: [{ term: 'Новая фраза', weight: 10 }],
              }),
          },
          'change',
        ),
      ]);
  },
});

const baseConfig: SearchConfig = {
  terms: [],
  stop_words: [],
  priority_phrases: [{ term: 'алюминиевая лента', weight: 10 }],
  material_terms: ['алюминий'],
  product_terms: ['лента'],
  material_product_weight: 4,
  boost_terms: ['АД31'],
  boost_weight: 1,
};

const makeSetting = (
  version: number,
  overrides: Partial<SearchSettingsResponse> = {},
): SearchSettingsResponse => {
  return {
    id: version,
    version,
    config: {
      ...baseConfig,
      priority_phrases: baseConfig.priority_phrases.map((phrase) => ({ ...phrase })),
      terms: [...(baseConfig.terms ?? [])],
      stop_words: [...(baseConfig.stop_words ?? [])],
      material_terms: [...baseConfig.material_terms],
      product_terms: [...baseConfig.product_terms],
      boost_terms: [...baseConfig.boost_terms],
    },
    comment: null,
    created_by: 'admin',
    created_at: '2026-12-24T08:00:00Z',
    is_active: false,
    ...overrides,
  };
};

const stubs = {
  SearchSettingsEditor: EditorStub,
  SearchPreview: true,
  ContentSkeleton: true,
  ErrorState: true,
  'a-button': ButtonStub,
  'a-tag': TagStub,
  'a-input': InputStub,
  'a-skeleton': SkeletonStub,
  'a-alert': AlertStub,
  'a-popconfirm': PopconfirmStub,
  'a-drawer': DrawerStub,
};

const mountPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const queryPlugin: Plugin = {
    install(app) {
      app.use(VueQueryPlugin, { queryClient });
    },
  };
  return mount(SearchSettingsPage, {
    global: {
      plugins: [queryPlugin],
      stubs,
    },
  });
};

const waitForText = async (wrapper: ReturnType<typeof mountPage>, text: string) => {
  await flushPromises();
  await vi.waitFor(() => {
    expect(wrapper.text()).toContain(text);
  });
};

const buttonByText = (wrapper: ReturnType<typeof mountPage>, text: string) => {
  const button = wrapper.findAll('button').find((item) => item.text().trim() === text);
  expect(button, `button ${text}`).toBeTruthy();
  return button!;
};

describe('SearchSettingsPage', () => {
  const v1 = makeSetting(1, { comment: 'Начальная версия', is_active: true });

  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.fetchSearchSettings.mockResolvedValue(v1);
    apiMocks.fetchSearchSettingsHistory.mockResolvedValue({
      items: [v1],
      total: 1,
    });
  });

  it('loads active settings, saves a new version and restores an old version', async () => {
    const wrapper = mountPage();
    await waitForText(wrapper, 'Активная версия: v1');
    expect(wrapper.text()).toContain('Начальная версия');
    expect(buttonByText(wrapper, 'Сохранить версию').attributes('disabled')).toBeDefined();

    await wrapper.find('.editor-change').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Есть несохранённые изменения');
    expect(buttonByText(wrapper, 'Сохранить версию').attributes('disabled')).toBeUndefined();

    const v2 = makeSetting(2, {
      comment: 'Мой комментарий',
      is_active: true,
      config: { ...baseConfig, priority_phrases: [{ term: 'Новая фраза', weight: 10 }] },
    });
    const v1Inactive = makeSetting(1, { comment: 'Начальная версия', is_active: false });
    apiMocks.saveSearchSettings.mockResolvedValue(v2);
    const historyAfterSave: SearchSettingsHistoryResponse = {
      items: [v2, v1Inactive],
      total: 2,
    };
    apiMocks.fetchSearchSettingsHistory.mockResolvedValue(historyAfterSave);

    await wrapper
      .find('input[placeholder="Комментарий к версии (необязательно)"]')
      .setValue('Мой комментарий');
    await buttonByText(wrapper, 'Сохранить версию').trigger('click');
    await flushPromises();

    expect(apiMocks.saveSearchSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        priority_phrases: [{ term: 'Новая фраза', weight: 10 }],
      }),
      'Мой комментарий',
    );
    await waitForText(wrapper, 'Активная версия: v2');
    expect(wrapper.text()).toContain('Мой комментарий');
    expect(message.success).toHaveBeenCalledWith('Сохранена версия 2');

    const historyRows = wrapper.findAll('.pf-search-settings__history-row');
    expect(historyRows).toHaveLength(2);
    const oldRow = historyRows.find((row) => row.text().includes('Начальная версия'));
    expect(oldRow).toBeTruthy();

    await oldRow!.findAll('button').find((button) => button.text().includes('Посмотреть'))!.trigger('click');
    await flushPromises();
    expect(wrapper.find('.drawer-stub').exists()).toBe(true);
    expect(wrapper.find('.pf-search-settings__json').text()).toContain('priority_phrases');
    expect(wrapper.find('.pf-search-settings__json').text()).toContain('алюминиевая лента');

    const v3 = makeSetting(3, {
      comment: 'Восстановлена версия 1',
      is_active: true,
    });
    apiMocks.restoreSearchSettings.mockResolvedValue(v3);
    apiMocks.fetchSearchSettingsHistory.mockResolvedValue({
      items: [v3, v2, v1Inactive],
      total: 3,
    });
    await oldRow!.find('.popconfirm-confirm').trigger('click');
    await flushPromises();

    expect(apiMocks.restoreSearchSettings).toHaveBeenCalledWith(1);
    await waitForText(wrapper, 'Активная версия: v3');
    expect(message.success).toHaveBeenCalledWith('Версия 1 восстановлена как v3');
  });

  it('disables restore for the active version and allows undo before saving', async () => {
    const wrapper = mountPage();
    await waitForText(wrapper, 'Активная версия: v1');

    const activeRow = wrapper.find('.pf-search-settings__history-row');
    const restoreButton = activeRow
      .findAll('button')
      .find((button) => button.text().includes('Восстановить'));
    expect(restoreButton!.attributes('disabled')).toBeDefined();

    await wrapper.find('.editor-change').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Есть несохранённые изменения');

    await buttonByText(wrapper, 'Отменить изменения').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Сохранено');
    expect(buttonByText(wrapper, 'Сохранить версию').attributes('disabled')).toBeDefined();
  });
});
