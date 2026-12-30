import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import type { PropType } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import type { Plugin } from 'vue';

import { message } from 'ant-design-vue';

import type { RunResponse, SearchConfig, SearchSettingsResponse } from '@/shared/api/types';
import { ButtonStub, ModalStub, SkeletonStub, SpinStub, TableStub } from '@/test/stubs';

const apiMocks = vi.hoisted(() => ({
  fetchRuns: vi.fn(),
  fetchSearchSettings: vi.fn(),
  createRun: vi.fn(),
  push: vi.fn(),
}));

vi.mock('ant-design-vue', () => ({
  message: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: apiMocks.push }),
}));

vi.mock('@/shared/api', () => ({
  fetchRuns: apiMocks.fetchRuns,
  fetchSearchSettings: apiMocks.fetchSearchSettings,
  createRun: apiMocks.createRun,
  getErrorMessage: (error: unknown) =>
    error instanceof Error ? error.message : 'Неизвестная ошибка',
}));

import TasksPage from './TasksPage.vue';

const EditorStub = defineComponent({
  name: 'SearchSettingsEditor',
  props: {
    modelValue: { type: Object as PropType<SearchConfig>, required: true },
    collapseWeights: Boolean,
  },
  emits: ['update:modelValue'],
  setup(props) {
    return () =>
      h('div', {
        class: 'editor-stub',
        'data-collapse-weights': props.collapseWeights ? 'true' : 'false',
        'data-phrases': String(props.modelValue.priority_phrases.length),
      });
  },
});

const task: RunResponse = {
  id: 41,
  kind: 'full',
  status: 'completed',
  trigger: 'manual',
  cancel_requested: false,
  pages_processed: 10,
  items_found: 2,
  errors_count: 0,
  error_message: null,
  params: {},
  created_at: '2026-12-24T10:00:00Z',
  started_at: '2026-12-24T10:00:01Z',
  finished_at: '2026-12-24T10:01:00Z',
};

const makeSetting = (config: SearchConfig): SearchSettingsResponse => ({
  id: 1,
  version: 1,
  config,
  comment: null,
  created_by: 'admin',
  created_at: '2026-12-24T08:00:00Z',
  is_active: true,
});

const baseConfig: SearchConfig = {
  terms: [],
  stop_words: [],
  priority_phrases: [{ term: '  алюминиевая лента  ', weight: 10 }],
  material_terms: [' алюминий ', 'алюминий'],
  product_terms: ['лента'],
  material_product_weight: 4,
  boost_terms: ['АД31'],
  boost_weight: 1,
};

const stubs = {
  SearchSettingsEditor: EditorStub,
  ContentSkeleton: true,
  ErrorState: true,
  'a-button': ButtonStub,
  'a-modal': ModalStub,
  'a-table': TableStub,
  'a-spin': SpinStub,
  'a-skeleton': SkeletonStub,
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
  return mount(TasksPage, {
    global: {
      plugins: [queryPlugin],
      stubs,
    },
  });
};

const buttonByText = (wrapper: ReturnType<typeof mountPage>, text: string) => {
  const button = wrapper.findAll('button').find((item) => item.text().trim() === text);
  expect(button, `button ${text}`).toBeTruthy();
  return button!;
};

describe('TasksPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.fetchRuns.mockResolvedValue({
      items: [task],
      total: 1,
      limit: 20,
      offset: 0,
    });
    apiMocks.fetchSearchSettings.mockResolvedValue(makeSetting(baseConfig));
    apiMocks.createRun.mockResolvedValue({ ...task, id: 99, status: 'queued' });
  });

  it('refreshes settings on launch, starts full run and opens the created task', async () => {
    const wrapper = mountPage();
    await flushPromises();
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Полный сбор');
    });

    const callsBeforeOpen = apiMocks.fetchSearchSettings.mock.calls.length;
    await buttonByText(wrapper, 'Запустить').trigger('click');
    await flushPromises();
    await vi.waitFor(() => {
      expect(wrapper.find('.modal-stub__title').text()).toBe('Запуск сбора');
      expect(wrapper.find('.editor-stub').exists()).toBe(true);
    });

    expect(apiMocks.fetchSearchSettings.mock.calls.length).toBe(callsBeforeOpen + 1);
    expect(wrapper.find('.editor-stub').attributes('data-collapse-weights')).toBe('true');
    expect(wrapper.text()).not.toContain('Поиск по товарам');

    await buttonByText(wrapper, 'Запуск').trigger('click');
    await flushPromises();

    expect(apiMocks.createRun).toHaveBeenCalledWith({
      kind: 'full',
      search_config: {
        terms: [],
        stop_words: [],
        priority_phrases: [{ term: 'алюминиевая лента', weight: 10 }],
        material_terms: ['алюминий'],
        product_terms: ['лента'],
        material_product_weight: 4,
        boost_terms: ['АД31'],
        boost_weight: 1,
      },
    });
    expect(apiMocks.push).toHaveBeenCalledWith({
      name: 'task-detail',
      params: { id: 99 },
    });
    expect(message.success).toHaveBeenCalledWith('Задача #99 создана — запущен полный сбор');
  });

  it('warns and does not start a run without search rules', async () => {
    apiMocks.fetchSearchSettings.mockResolvedValue(
      makeSetting({
        terms: [],
        stop_words: [],
        priority_phrases: [],
        material_terms: [],
        product_terms: [],
        material_product_weight: 4,
        boost_terms: [],
        boost_weight: 1,
      }),
    );
    const wrapper = mountPage();
    await flushPromises();
    await buttonByText(wrapper, 'Запустить').trigger('click');
    await flushPromises();
    await vi.waitFor(() => {
      expect(wrapper.find('.editor-stub').exists()).toBe(true);
    });

    await buttonByText(wrapper, 'Запуск').trigger('click');
    await flushPromises();

    expect(apiMocks.createRun).not.toHaveBeenCalled();
    expect(message.warning).toHaveBeenCalledWith(
      'Укажите хотя бы одну приоритетную фразу или заполните материал и продукцию',
    );
  });

  it('closes the launch modal without creating a run', async () => {
    const wrapper = mountPage();
    await flushPromises();
    await buttonByText(wrapper, 'Запустить').trigger('click');
    await flushPromises();
    await vi.waitFor(() => {
      expect(wrapper.find('.modal-stub').exists()).toBe(true);
    });

    await buttonByText(wrapper, 'Отмена').trigger('click');
    await flushPromises();

    expect(wrapper.find('.modal-stub').exists()).toBe(false);
    expect(apiMocks.createRun).not.toHaveBeenCalled();
  });
});
