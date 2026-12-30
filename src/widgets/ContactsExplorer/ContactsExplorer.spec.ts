import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, type Plugin } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';

import type { ContactResponse } from '@/shared/api/types';
import {
  AlertStub,
  ButtonStub,
  CheckboxStub,
  InputStub,
  SelectStub,
  SpinStub,
  TableStub,
  TagStub,
} from '@/test/stubs';

const apiMocks = vi.hoisted(() => ({
  fetchContacts: vi.fn(),
  fetchIndustries: vi.fn(),
  downloadContactsExport: vi.fn(),
}));

vi.mock('ant-design-vue', () => ({
  message: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));

vi.mock('@/shared/api', () => ({
  fetchContacts: apiMocks.fetchContacts,
  fetchIndustries: apiMocks.fetchIndustries,
  downloadContactsExport: apiMocks.downloadContactsExport,
  getErrorMessage: (error: unknown) =>
    error instanceof Error ? error.message : 'Неизвестная ошибка',
}));

vi.mock('@/widgets/MailingFormModal/MailingFormModal.vue', () => ({
  default: defineComponent({
    name: 'MailingFormModal',
    props: {
      open: Boolean,
      mailing: { type: Object, default: null },
      runId: { type: Number, default: null },
    },
    emits: ['update:open', 'saved'],
    setup(props) {
      return () =>
        props.open
          ? h('div', {
              class: 'mailing-modal-stub',
              'data-run-id': String(props.runId),
            })
          : null;
    },
  }),
}));

import ContactsExplorer from './ContactsExplorer.vue';

const contacts: ContactResponse[] = [
  {
    id: 31,
    run_id: 42,
    company_id: null,
    company_name: null,
    email: 'info@example.ru',
    phone: null,
    source_type: 'product',
    source_url: 'https://example.ru/product/1',
    context_name: 'Алюминиевая лента',
    industries: [],
    created_at: '2026-12-24T08:00:00Z',
  },
  {
    id: 32,
    run_id: 42,
    company_id: null,
    company_name: null,
    email: null,
    phone: '+7 (495) 123-45-67',
    source_type: 'product',
    source_url: 'https://example.ru/product/1',
    context_name: 'Алюминиевая лента',
    industries: [],
    created_at: '2026-12-24T08:00:00Z',
  },
];

const stubs = {
  'a-button': ButtonStub,
  'a-input': InputStub,
  'a-select': SelectStub,
  'a-checkbox': CheckboxStub,
  'a-table': TableStub,
  'a-spin': SpinStub,
  'a-tag': TagStub,
  'a-alert': AlertStub,
};

const mountExplorer = (runId = 42) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const queryPlugin: Plugin = {
    install(app) {
      app.use(VueQueryPlugin, { queryClient });
    },
  };
  return mount(ContactsExplorer, {
    props: { runId },
    global: {
      plugins: [queryPlugin],
      stubs,
    },
  });
};

const buttonByText = (wrapper: ReturnType<typeof mountExplorer>, text: string) => {
  const button = wrapper.findAll('button').find((item) => item.text().trim() === text);
  expect(button, `button ${text}`).toBeTruthy();
  return button!;
};

describe('ContactsExplorer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.fetchIndustries.mockResolvedValue([]);
    apiMocks.fetchContacts.mockImplementation(async (params: { limit?: number }) => {
      const items = params.limit === 1 ? contacts.slice(0, 1) : contacts;
      return {
        items,
        total: contacts.length,
        limit: params.limit ?? 20,
        offset: 0,
      };
    });
  });

  it('loads task contacts and opens task mailing modal', async () => {
    const wrapper = mountExplorer(42);

    await flushPromises();
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Контактов:');
      expect(wrapper.text()).toContain('info@example.ru');
    });

    expect(apiMocks.fetchContacts).toHaveBeenCalledWith(
      expect.objectContaining({ run_id: 42, limit: 1 }),
    );
    const createButton = buttonByText(wrapper, 'Создать рассылку');
    expect(createButton.attributes('disabled')).toBeUndefined();
    await createButton.trigger('click');
    await flushPromises();

    const modal = wrapper.find('.mailing-modal-stub');
    expect(modal.exists()).toBe(true);
    expect(modal.attributes('data-run-id')).toBe('42');
  });

  it('disables task mailing button when task has no contacts', async () => {
    apiMocks.fetchContacts.mockResolvedValue({
      items: [],
      total: 0,
      limit: 1,
      offset: 0,
    });
    const wrapper = mountExplorer(7);
    await flushPromises();
    await vi.waitFor(() => {
      expect(buttonByText(wrapper, 'Создать рассылку').attributes('disabled')).toBeDefined();
    });
  });
});
