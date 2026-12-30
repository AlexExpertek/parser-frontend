import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import type { Plugin } from 'vue';

import { message } from 'ant-design-vue';

import type { IndustryResponse } from '@/shared/api/types';
import {
  ButtonStub,
  InputStub,
  ModalStub,
  PopconfirmStub,
  SelectStub,
  SkeletonStub,
  TextareaStub,
} from '@/test/stubs';

const apiMocks = vi.hoisted(() => ({
  fetchIndustries: vi.fn(),
  createIndustry: vi.fn(),
  updateIndustry: vi.fn(),
  deleteIndustry: vi.fn(),
}));

vi.mock('ant-design-vue', () => ({
  message: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock('@/shared/api', () => ({
  fetchIndustries: apiMocks.fetchIndustries,
  createIndustry: apiMocks.createIndustry,
  updateIndustry: apiMocks.updateIndustry,
  deleteIndustry: apiMocks.deleteIndustry,
  getErrorMessage: (error: unknown) =>
    error instanceof Error ? error.message : 'Неизвестная ошибка',
}));

import IndustriesTree from './IndustriesTree.vue';

const grandchild: IndustryResponse = {
  id: 3,
  parent_id: 2,
  name: 'Вентфасады',
  description: null,
  keywords: ['вентфасад'],
  items_count: 1,
  children: [],
  created_at: '2026-12-25T08:00:00Z',
  updated_at: '2026-12-25T08:00:00Z',
};

const child: IndustryResponse = {
  id: 2,
  parent_id: 1,
  name: 'Фасады',
  description: 'Фасадные системы',
  keywords: ['фасад'],
  items_count: 2,
  children: [grandchild],
  created_at: '2026-12-25T08:00:00Z',
  updated_at: '2026-12-25T08:00:00Z',
};

const root: IndustryResponse = {
  id: 1,
  parent_id: null,
  name: 'Строительство',
  description: null,
  keywords: ['фасад', 'кровля'],
  items_count: 2,
  children: [child],
  created_at: '2026-12-25T08:00:00Z',
  updated_at: '2026-12-25T08:00:00Z',
};

const stubs = {
  'a-button': ButtonStub,
  'a-input': InputStub,
  'a-textarea': TextareaStub,
  'a-select': SelectStub,
  'a-modal': ModalStub,
  'a-popconfirm': PopconfirmStub,
  'a-skeleton': SkeletonStub,
  'a-tooltip': { template: '<span><slot /></span>' },
};

const mountTree = (props: { selectedId?: number } = {}) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const queryPlugin: Plugin = {
    install(app) {
      app.use(VueQueryPlugin, { queryClient });
    },
  };
  return mount(IndustriesTree, {
    props,
    global: {
      plugins: [queryPlugin],
      stubs,
    },
  });
};

const rowByText = (wrapper: ReturnType<typeof mountTree>, text: string) => {
  return wrapper.findAll('.pf-industry-node__row').find((row) => row.text().includes(text));
};

const buttonByTitle = (
  rootElement: ReturnType<typeof rowByText>,
  title: string,
) => {
  return rootElement
    ?.findAll('button')
    .find(
      (button) => button.attributes('aria-label') === title || button.attributes('title') === title,
    );
};

const waitForText = async (wrapper: ReturnType<typeof mountTree>, text: string) => {
  await flushPromises();
  await vi.waitFor(() => {
    expect(wrapper.text()).toContain(text);
  });
};

describe('IndustriesTree', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.fetchIndustries.mockResolvedValue([root]);
  });

  it('renders tree, expands roots and emits select on node click', async () => {
    const wrapper = mountTree();
    await waitForText(wrapper, 'Строительство');

    expect(wrapper.text()).toContain('Фасады');
    expect(wrapper.text()).toContain('2');

    const childRow = rowByText(wrapper, 'Строительство');
    const mainButton = rowByText(wrapper, 'Фасады')?.find('.pf-industry-node__main');
    expect(childRow).toBeTruthy();
    await mainButton?.trigger('click');

    expect(wrapper.emitted('select')?.at(-1)?.[0]).toMatchObject({ id: 2, name: 'Фасады' });
  });

  it('expands ancestors of the selected industry from URL', async () => {
    const wrapper = mountTree({ selectedId: 3 });
    await waitForText(wrapper, 'Вентфасады');

    expect(wrapper.text()).toContain('Вентфасады');
    expect(wrapper.emitted('select')?.at(-1)?.[0]).toMatchObject({ id: 3, name: 'Вентфасады' });
  });

  it('resets selection when industry from URL does not exist', async () => {
    const wrapper = mountTree({ selectedId: 999 });
    await flushPromises();
    await vi.waitFor(() => {
      expect(wrapper.emitted('select')?.at(-1)?.[0]).toBeNull();
    });
  });

  it('creates a root sphere with keywords', async () => {
    apiMocks.createIndustry.mockResolvedValue({
      ...root,
      id: 3,
      name: 'Металлургия',
      keywords: ['лента', 'труба'],
      children: [],
      items_count: 0,
    });
    const wrapper = mountTree();
    await waitForText(wrapper, 'Строительство');

    (wrapper.vm as unknown as { openCreate: () => void }).openCreate();
    await flushPromises();

    expect(wrapper.find('.modal-stub__title').text()).toBe('Новая сфера');
    const nameInput = wrapper.find('input[placeholder="например: Строительство"]');
    await nameInput.setValue('Металлургия');
    const textareas = wrapper.findAll('textarea');
    await textareas.at(-1)?.setValue('лента\nтруба\nлента');

    const submit = wrapper.findAll('button').find((button) => button.text().trim() === 'Добавить');
    await submit?.trigger('click');
    await flushPromises();

    expect(apiMocks.createIndustry).toHaveBeenCalledWith({
      name: 'Металлургия',
      parent_id: null,
      description: null,
      keywords: ['лента', 'труба'],
    });
    expect(message.success).toHaveBeenCalledWith('Сфера создана');
  });

  it('creates a subcategory from a node action', async () => {
    apiMocks.createIndustry.mockResolvedValue({
      ...child,
      id: 4,
      name: 'Кровля',
      parent_id: 1,
      children: [],
      items_count: 0,
    });
    const wrapper = mountTree();
    await waitForText(wrapper, 'Строительство');

    const rootRow = rowByText(wrapper, 'Строительство');
    await buttonByTitle(rootRow, 'Добавить подкатегорию')?.trigger('click');
    await flushPromises();

    expect(wrapper.find('.modal-stub__title').text()).toBe('Новая подкатегория');
    const nameInput = wrapper.find('input[placeholder="например: Строительство"]');
    await nameInput.setValue('Кровля');
    const submit = wrapper.findAll('button').find((button) => button.text().trim() === 'Добавить');
    await submit?.trigger('click');
    await flushPromises();

    expect(apiMocks.createIndustry).toHaveBeenCalledWith({
      name: 'Кровля',
      parent_id: 1,
      description: null,
      keywords: [],
    });
  });

  it('edits an existing sphere', async () => {
    apiMocks.updateIndustry.mockResolvedValue({
      ...root,
      name: 'Строительство и ремонт',
      keywords: ['фасад', 'кровля', 'ремонт'],
    });
    const wrapper = mountTree();
    await waitForText(wrapper, 'Строительство');

    const rootRow = rowByText(wrapper, 'Строительство');
    await buttonByTitle(rootRow, 'Редактировать')?.trigger('click');
    await flushPromises();

    expect(wrapper.find('.modal-stub__title').text()).toBe('Редактировать сферу');
    const nameInput = wrapper.find('input[placeholder="например: Строительство"]');
    expect((nameInput.element as HTMLInputElement).value).toBe('Строительство');
    await nameInput.setValue('Строительство и ремонт');
    const keywordsArea = wrapper.find('textarea[placeholder^="По одному слову"]');
    await keywordsArea.setValue('фасад\nкровля\nремонт');
    const submit = wrapper.findAll('button').find((button) => button.text().trim() === 'Сохранить');
    await submit?.trigger('click');
    await flushPromises();

    expect(apiMocks.updateIndustry).toHaveBeenCalledWith(1, {
      name: 'Строительство и ремонт',
      parent_id: null,
      description: null,
      keywords: ['фасад', 'кровля', 'ремонт'],
    });
  });

  it('shows backend error when deleting a sphere with subcategories', async () => {
    apiMocks.deleteIndustry.mockRejectedValue(
      new Error('Нельзя удалить сферу: у неё есть подкатегории'),
    );
    const wrapper = mountTree();
    await waitForText(wrapper, 'Строительство');

    const rootRow = rowByText(wrapper, 'Строительство');
    await rootRow?.find('.popconfirm-confirm').trigger('click');
    await flushPromises();

    expect(apiMocks.deleteIndustry).toHaveBeenCalledWith(1);
    expect(message.error).toHaveBeenCalledWith('Нельзя удалить сферу: у неё есть подкатегории');
  });

  it('deletes a leaf sphere and resets selection when it was selected', async () => {
    apiMocks.deleteIndustry.mockResolvedValue(undefined);
    const wrapper = mountTree({ selectedId: 2 });
    await waitForText(wrapper, 'Строительство');
    await flushPromises();

    const childRow = rowByText(wrapper, 'Фасады');
    await childRow?.find('.popconfirm-confirm').trigger('click');
    await flushPromises();

    expect(apiMocks.deleteIndustry).toHaveBeenCalledWith(2);
    expect(message.success).toHaveBeenCalledWith('Сфера удалена');
    expect(wrapper.emitted('select')?.at(-1)?.[0]).toBeNull();
  });
});
