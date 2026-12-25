import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';

import { message } from 'ant-design-vue';

import type { SourceResponse } from '@/shared/api/types';
import {
  ButtonStub,
  InputNumberStub,
  InputStub,
  ModalStub,
  SelectStub,
  SwitchStub,
  TextareaStub,
} from '@/test/stubs';

const apiMocks = vi.hoisted(() => ({
  createSource: vi.fn(),
  updateSource: vi.fn(),
}));

vi.mock('ant-design-vue', () => ({
  message: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock('@/shared/api', () => ({
  createSource: apiMocks.createSource,
  updateSource: apiMocks.updateSource,
  getErrorMessage: (error: unknown) =>
    error instanceof Error ? error.message : 'Неизвестная ошибка',
}));

import SourceFormModal from './SourceFormModal.vue';

const existingSource: SourceResponse = {
  id: 7,
  key: 'kumz',
  name: 'КУМЗ',
  base_url: 'https://www.kumz.ru/',
  start_urls: ['https://www.kumz.ru/products/'],
  mode: 'http',
  max_pages: 35,
  max_depth: 2,
  delay_seconds: 0.7,
  obey_robots: true,
  include_patterns: ['https://www\\.kumz\\.ru/'],
  exclude_patterns: ['/upload/'],
  product_link_patterns: ['/products/'],
  selectors: { name: 'h1' },
  auth: {},
  enabled: true,
  created_at: '2026-12-24T08:00:00Z',
  updated_at: '2026-12-24T08:00:00Z',
};

const stubs = {
  'a-modal': ModalStub,
  'a-input': InputStub,
  'a-textarea': TextareaStub,
  'a-select': SelectStub,
  'a-input-number': InputNumberStub,
  'a-switch': SwitchStub,
  'a-button': ButtonStub,
};

const mountModal = (source: SourceResponse | null = null) => {
  return mount(SourceFormModal, {
    props: { open: true, source },
    global: { stubs },
  });
};

const buttonByText = (wrapper: ReturnType<typeof mountModal>, text: string) => {
  const button = wrapper.findAll('button').find((item) => item.text().trim() === text);
  expect(button, `button ${text}`).toBeTruthy();
  return button!;
};

const inputByPlaceholder = (wrapper: ReturnType<typeof mountModal>, placeholder: string) => {
  const input = wrapper.find(`input[placeholder="${placeholder}"]`);
  expect(input.exists(), `input ${placeholder}`).toBe(true);
  return input;
};

const jsonTextareas = (wrapper: ReturnType<typeof mountModal>) => {
  const areas = wrapper
    .findAll('textarea')
    .filter((item) => item.attributes('placeholder') === '{}');
  expect(areas).toHaveLength(2);
  return { selectors: areas[0]!, auth: areas[1]! };
};

describe('SourceFormModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates the form and sends a parsed create payload', async () => {
    apiMocks.createSource.mockResolvedValue({
      ...existingSource,
      id: 99,
      key: 'new_site',
      name: 'Новый сайт',
    });
    const wrapper = mountModal();

    await buttonByText(wrapper, 'Добавить').trigger('click');
    expect(apiMocks.createSource).not.toHaveBeenCalled();
    expect(message.warning).toHaveBeenCalledWith('Укажите ключ источника');

    await inputByPlaceholder(wrapper, 'например: kumz').setValue(' New_Site ');
    await inputByPlaceholder(wrapper, 'например: КУМЗ').setValue('Новый сайт');
    await inputByPlaceholder(wrapper, 'https://example.ru/').setValue('https://new.example/');

    const numberInputs = wrapper.findAll('input[placeholder="по умолчанию"]');
    await numberInputs[0]!.setValue('5');
    await numberInputs[1]!.setValue('1');
    await numberInputs[2]!.setValue('0.5');

    const textareas = wrapper.findAll('textarea');
    await textareas[0]!.setValue('https://new.example/catalog/');
    await textareas[1]!.setValue('/catalog/');
    await textareas[2]!.setValue('');
    await textareas[3]!.setValue('/product/');

    const { selectors, auth } = jsonTextareas(wrapper);
    await selectors.setValue('{broken');
    await buttonByText(wrapper, 'Добавить').trigger('click');
    expect(apiMocks.createSource).not.toHaveBeenCalled();
    expect(message.error).toHaveBeenCalledWith('Селекторы: некорректный JSON');

    await selectors.setValue('{"title":"h1"}');
    expect(auth.element.value).toBe('{}');
    const switches = wrapper.findAll('[role="switch"]');
    await switches[1]!.trigger('click');

    await buttonByText(wrapper, 'Добавить').trigger('click');
    await flushPromises();

    expect(apiMocks.createSource).toHaveBeenCalledWith({
      key: 'new_site',
      name: 'Новый сайт',
      base_url: 'https://new.example/',
      start_urls: ['https://new.example/catalog/'],
      mode: 'auto',
      max_pages: 5,
      max_depth: 1,
      delay_seconds: 0.5,
      obey_robots: false,
      include_patterns: ['/catalog/'],
      exclude_patterns: [],
      product_link_patterns: ['/product/'],
      selectors: { title: 'h1' },
      auth: {},
      enabled: true,
    });
    expect(wrapper.emitted('saved')).toHaveLength(1);
    expect(wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('prefills fields and saves an edited source', async () => {
    apiMocks.updateSource.mockResolvedValue({
      ...existingSource,
      name: 'КУМЗ обновлён',
      enabled: false,
    });
    const wrapper = mountModal(existingSource);

    expect(
      (inputByPlaceholder(wrapper, 'например: kumz').element as HTMLInputElement).value,
    ).toBe('kumz');
    expect(
      (inputByPlaceholder(wrapper, 'например: КУМЗ').element as HTMLInputElement).value,
    ).toBe('КУМЗ');

    await inputByPlaceholder(wrapper, 'например: КУМЗ').setValue('КУМЗ обновлён');
    await wrapper.findAll('[role="switch"]')[0]!.trigger('click');
    await buttonByText(wrapper, 'Сохранить').trigger('click');
    await flushPromises();

    expect(apiMocks.updateSource).toHaveBeenCalledWith(7, {
      key: 'kumz',
      name: 'КУМЗ обновлён',
      base_url: 'https://www.kumz.ru/',
      start_urls: ['https://www.kumz.ru/products/'],
      mode: 'http',
      max_pages: 35,
      max_depth: 2,
      delay_seconds: 0.7,
      obey_robots: true,
      include_patterns: ['https://www\\.kumz\\.ru/'],
      exclude_patterns: ['/upload/'],
      product_link_patterns: ['/products/'],
      selectors: { name: 'h1' },
      auth: {},
      enabled: false,
    });
    expect(wrapper.emitted('saved')?.[0]?.[0]).toMatchObject({
      id: 7,
      name: 'КУМЗ обновлён',
    });
  });
});
