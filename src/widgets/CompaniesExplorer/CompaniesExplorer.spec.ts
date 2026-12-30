import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import type { Plugin } from 'vue';

import { message } from 'ant-design-vue';

import type { CompanyResponse, SourceResponse } from '@/shared/api/types';
import {
  ButtonStub,
  CheckboxStub,
  DrawerStub,
  InputStub,
  SpinStub,
  TableStub,
} from '@/test/stubs';

const apiMocks = vi.hoisted(() => ({
  fetchCompanies: vi.fn(),
  enrichCompany: vi.fn(),
  createCompanySource: vi.fn(),
}));

vi.mock('ant-design-vue', () => ({
  message: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/shared/api', () => ({
  fetchCompanies: apiMocks.fetchCompanies,
  enrichCompany: apiMocks.enrichCompany,
  createCompanySource: apiMocks.createCompanySource,
  getErrorMessage: (error: unknown) =>
    error instanceof Error ? error.message : 'Неизвестная ошибка',
}));

import CompaniesExplorer from './CompaniesExplorer.vue';

const company: CompanyResponse = {
  id: 1,
  inn: '7700000001',
  ogrn: '1027700000001',
  name: 'Огнеупорный завод',
  full_name: 'ООО «Огнеупорный завод»',
  status: 'Действующее',
  okved_main: '23.20',
  okved_codes: ['23.20', '23.20.10'],
  region: null,
  region_code: '77',
  city: null,
  address: 'Москва',
  website: null,
  website_domain: null,
  emails: [],
  phones: [],
  origins: [
    {
      provider: 'checko',
      external_id: '7700000001',
      url: 'https://checko.ru/company/7700000001',
    },
  ],
  source_id: null,
  created_at: '2026-12-24T08:00:00Z',
  updated_at: '2026-12-24T08:00:00Z',
};

const enrichedCompany: CompanyResponse = {
  ...company,
  region: 'Москва',
  city: 'Москва',
  website: 'https://refractory.example',
  website_domain: 'refractory.example',
  emails: ['info@refractory.example'],
  phones: ['+7 (495) 123-45-67'],
};

const createdSource: SourceResponse = {
  id: 5,
  key: 'co-7700000001',
  name: 'Огнеупорный завод',
  base_url: 'https://refractory.example/',
  start_urls: ['https://refractory.example'],
  mode: 'auto',
  max_pages: 25,
  max_depth: 2,
  delay_seconds: 0.7,
  obey_robots: true,
  include_patterns: ['https?://(www\\.)?refractory\\.example/'],
  exclude_patterns: [],
  product_link_patterns: [],
  selectors: {},
  auth: {},
  enabled: true,
  created_at: '2026-12-24T09:00:00Z',
  updated_at: '2026-12-24T09:00:00Z',
};

const stubs = {
  'a-table': TableStub,
  'a-spin': SpinStub,
  'a-drawer': DrawerStub,
  'a-button': ButtonStub,
  'a-input': InputStub,
  'a-checkbox': CheckboxStub,
};

const mountExplorer = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const queryPlugin: Plugin = {
    install(app) {
      app.use(VueQueryPlugin, { queryClient });
    },
  };
  return mount(CompaniesExplorer, {
    props: { runId: 12 },
    global: {
      plugins: [queryPlugin],
      stubs,
    },
  });
};

const waitForText = async (wrapper: ReturnType<typeof mountExplorer>, text: string) => {
  await flushPromises();
  await vi.waitFor(() => {
    expect(wrapper.text()).toContain(text);
  });
};

const buttonByText = (wrapper: ReturnType<typeof mountExplorer>, text: string) => {
  const button = wrapper.findAll('button').find((item) => item.text().trim() === text);
  expect(button, `button ${text}`).toBeTruthy();
  return button!;
};

describe('CompaniesExplorer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.fetchCompanies.mockResolvedValue({
      items: [company],
      total: 1,
      limit: 20,
      offset: 0,
    });
    apiMocks.enrichCompany.mockResolvedValue(enrichedCompany);
    apiMocks.createCompanySource.mockResolvedValue(createdSource);
  });

  it('loads companies for the run and opens the company drawer', async () => {
    const wrapper = mountExplorer();
    await waitForText(wrapper, 'Огнеупорный завод');

    expect(apiMocks.fetchCompanies).toHaveBeenCalledWith({
      run_id: 12,
      q: undefined,
      has_website: undefined,
      limit: 20,
      offset: 0,
    });
    expect(wrapper.text()).toContain('ИНН 7700000001');
    expect(wrapper.text()).toContain('23.20');

    await wrapper.find('tbody tr').trigger('click');
    expect(wrapper.find('.drawer-stub').exists()).toBe(true);
    expect(wrapper.find('.drawer-stub').text()).toContain('Сайт не загружен');
    expect(buttonByText(wrapper, 'Загрузить контакты из Чекко').exists()).toBe(true);
  });

  it('enriches contacts and creates a source from the company card', async () => {
    const wrapper = mountExplorer();
    await waitForText(wrapper, 'Огнеупорный завод');
    await wrapper.find('tbody tr').trigger('click');

    apiMocks.fetchCompanies.mockResolvedValue({
      items: [enrichedCompany],
      total: 1,
      limit: 20,
      offset: 0,
    });
    await buttonByText(wrapper, 'Загрузить контакты из Чекко').trigger('click');
    await flushPromises();

    expect(apiMocks.enrichCompany).toHaveBeenCalledWith(1);
    await waitForText(wrapper, 'info@refractory.example');
    expect(wrapper.text()).toContain('+7 (495) 123-45-67');
    expect(buttonByText(wrapper, 'Создать источник').exists()).toBe(true);

    await buttonByText(wrapper, 'Создать источник').trigger('click');
    await flushPromises();

    expect(apiMocks.createCompanySource).toHaveBeenCalledWith(1);
    expect(message.success).toHaveBeenCalledWith('Источник «Огнеупорный завод» создан');
    expect(wrapper.text()).toContain('Источник #5');
    expect(buttonByText(wrapper, 'Открыть источники').exists()).toBe(true);
  });
});
