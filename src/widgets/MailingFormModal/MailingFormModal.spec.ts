import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, type Plugin } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';

import { message } from 'ant-design-vue';

import type { ContactResponse } from '@/shared/api/types';
import {
  AlertStub,
  ButtonStub,
  InputStub,
  ModalStub,
  SelectStub,
  TextareaStub,
} from '@/test/stubs';

const apiMocks = vi.hoisted(() => ({
  fetchContacts: vi.fn(),
  fetchIndustries: vi.fn(),
  createMailing: vi.fn(),
  updateMailing: vi.fn(),
  uploadMailingAttachment: vi.fn(),
  uploadMailingImage: vi.fn(),
  deleteMailingAttachment: vi.fn(),
}));

vi.mock('ant-design-vue', () => ({
  message: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
  Upload: {
    LIST_IGNORE: 'LIST_IGNORE',
  },
}));

vi.mock('@/shared/api', () => ({
  fetchContacts: apiMocks.fetchContacts,
  fetchIndustries: apiMocks.fetchIndustries,
  createMailing: apiMocks.createMailing,
  updateMailing: apiMocks.updateMailing,
  uploadMailingAttachment: apiMocks.uploadMailingAttachment,
  uploadMailingImage: apiMocks.uploadMailingImage,
  deleteMailingAttachment: apiMocks.deleteMailingAttachment,
  getErrorMessage: (error: unknown) =>
    error instanceof Error ? error.message : 'Неизвестная ошибка',
}));

vi.mock('@tiptap/vue-3', async () => {
  const { defineComponent, h, ref } = await import('vue');
  const chain: Record<string, unknown> = {};
  const proxy = new Proxy(chain, {
    get: () => () => proxy,
  });
  chain.focus = () => proxy;
  chain.toggleBold = () => proxy;
  chain.toggleItalic = () => proxy;
  chain.toggleUnderline = () => proxy;
  chain.toggleBulletList = () => proxy;
  chain.toggleOrderedList = () => proxy;
  chain.setLink = () => proxy;
  chain.unsetLink = () => proxy;
  chain.setImage = () => proxy;
  chain.undo = () => proxy;
  chain.redo = () => proxy;
  chain.run = () => true;
  const editor = {
    isEmpty: true,
    isActive: () => false,
    can: () => ({ undo: () => true, redo: () => true }),
    chain: () => proxy,
    commands: {
      setContent: () => undefined,
      setEditable: () => undefined,
    },
    setEditable: () => undefined,
    getAttributes: () => ({}),
    destroy: () => undefined,
  };
  return {
    EditorContent: defineComponent({
      name: 'EditorContent',
      setup: () => () => h('div', { class: 'editor-stub' }),
    }),
    useEditor: () => ref(editor),
  };
});

vi.mock('@tiptap/starter-kit', () => ({
  default: { configure: () => ({}) },
}));

vi.mock('@tiptap/extension-image', () => ({
  default: { configure: () => ({}) },
}));

import MailingFormModal from './MailingFormModal.vue';

const CheckboxStub = defineComponent({
  name: 'ACheckbox',
  inheritAttrs: false,
  props: {
    checked: Boolean,
    disabled: Boolean,
    indeterminate: Boolean,
  },
  emits: ['update:checked'],
  setup(props, { emit, slots, attrs }) {
    return () =>
      h('label', { ...attrs, class: 'checkbox-stub' }, [
        h('input', {
          type: 'checkbox',
          checked: props.checked,
          disabled: props.disabled,
          'data-indeterminate': props.indeterminate ? 'true' : 'false',
          onChange: (event: Event) =>
            emit('update:checked', (event.target as HTMLInputElement).checked),
        }),
        slots.default?.(),
      ]);
  },
});

const UploadDraggerStub = defineComponent({
  name: 'AUploadDragger',
  setup(_, { slots }) {
    return () => h('div', { class: 'upload-stub' }, slots.default?.());
  },
});

const PopoverStub = defineComponent({
  name: 'APopover',
  setup(_, { slots }) {
    return () => h('div', { class: 'popover-stub' }, slots.default?.());
  },
});

const contacts: ContactResponse[] = [
  {
    id: 11,
    run_id: 42,
    company_id: null,
    company_name: null,
    email: 'alpha@example.ru',
    phone: null,
    source_type: 'product',
    source_url: 'https://example.ru/product/1',
    context_name: 'Алюминиевая лента',
    industries: [],
    created_at: '2026-12-24T08:00:00Z',
  },
  {
    id: 12,
    run_id: 42,
    company_id: null,
    company_name: null,
    email: 'beta@example.ru',
    phone: null,
    source_type: 'product',
    source_url: 'https://example.ru/product/2',
    context_name: 'Алюминиевый лист',
    industries: [],
    created_at: '2026-12-24T08:00:00Z',
  },
];

const stubs = {
  'a-modal': ModalStub,
  'a-input': InputStub,
  'a-textarea': TextareaStub,
  'a-button': ButtonStub,
  'a-checkbox': CheckboxStub,
  'a-select': SelectStub,
  'a-upload-dragger': UploadDraggerStub,
  'a-popover': PopoverStub,
  'a-progress': true,
  'a-alert': AlertStub,
};

const mountModal = (props: { runId?: number | null } = {}) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const queryPlugin: Plugin = {
    install(app) {
      app.use(VueQueryPlugin, { queryClient });
    },
  };
  return mount(MailingFormModal, {
    props: { open: true, mailing: null, ...props },
    global: {
      plugins: [queryPlugin],
      stubs,
    },
  });
};

const recipientRows = (wrapper: ReturnType<typeof mountModal>) =>
  wrapper.findAll('.pf-mailing-form__recipient');

const headerCheckbox = (wrapper: ReturnType<typeof mountModal>) => {
  const label = wrapper
    .findAll('label.checkbox-stub')
    .find((item) => item.text().includes('Выбрать всех'));
  expect(label, 'Выбрать всех').toBeTruthy();
  return label!;
};

const buttonByText = (wrapper: ReturnType<typeof mountModal>, text: string) => {
  const button = wrapper.findAll('button').find((item) => item.text().trim() === text);
  expect(button, `button ${text}`).toBeTruthy();
  return button!;
};

describe('MailingFormModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.fetchIndustries.mockResolvedValue([]);
    apiMocks.fetchContacts.mockResolvedValue({
      items: contacts,
      total: contacts.length,
      limit: 500,
      offset: 0,
    });
    apiMocks.createMailing.mockResolvedValue({ id: 5, recipients: [] });
  });

  it('keeps klavrenuk first for task mailing and selects all visible deterministically', async () => {
    const wrapper = mountModal({ runId: 42 });
    await flushPromises();
    await vi.waitFor(() => {
      expect(recipientRows(wrapper)).toHaveLength(3);
    });

    expect(apiMocks.fetchContacts).toHaveBeenCalledWith(
      expect.objectContaining({
        email_only: true,
        limit: 500,
        offset: 0,
        run_id: 42,
      }),
    );
    expect(wrapper.text()).toContain('Рассылка по задаче');

    let rows = recipientRows(wrapper);
    expect(rows.map((row) => row.text())).toEqual([
      expect.stringContaining('klavrenuk@yandex.ru'),
      expect.stringContaining('alpha@example.ru'),
      expect.stringContaining('beta@example.ru'),
    ]);
    expect((rows[0]!.find('input[type="checkbox"]').element as HTMLInputElement).checked).toBe(
      true,
    );
    expect((rows[1]!.find('input[type="checkbox"]').element as HTMLInputElement).checked).toBe(
      false,
    );
    let headerInput = headerCheckbox(wrapper).find('input[type="checkbox"]');
    expect((headerInput.element as HTMLInputElement).checked).toBe(false);
    expect(headerInput.attributes('data-indeterminate')).toBe('false');

    await headerInput.setValue(true);
    await flushPromises();
    rows = recipientRows(wrapper);
    expect(rows.every((row) => (row.find('input').element as HTMLInputElement).checked)).toBe(
      true,
    );
    expect(
      (headerCheckbox(wrapper).find('input').element as HTMLInputElement).checked,
    ).toBe(true);

    await rows[1]!.find('input[type="checkbox"]').setValue(false);
    await flushPromises();
    headerInput = headerCheckbox(wrapper).find('input[type="checkbox"]');
    expect((headerInput.element as HTMLInputElement).checked).toBe(false);
    expect(headerInput.attributes('data-indeterminate')).toBe('false');
    expect(wrapper.text()).toContain('Выбрано получателей: 2');

    await headerInput.setValue(true);
    await flushPromises();
    rows = recipientRows(wrapper);
    expect(rows.every((row) => (row.find('input').element as HTMLInputElement).checked)).toBe(
      true,
    );
  });

  it('submits selected task contacts and the fixed sender email', async () => {
    const wrapper = mountModal({ runId: 42 });
    await flushPromises();
    await vi.waitFor(() => {
      expect(recipientRows(wrapper)).toHaveLength(3);
    });

    await wrapper
      .find('input[placeholder="например: КП для производителей фасадов"]')
      .setValue('КП по задаче');
    await wrapper
      .find('input[placeholder="например: Алюминиевая лента от производителя"]')
      .setValue('Алюминиевая лента');
    await recipientRows(wrapper)[1]!.find('input[type="checkbox"]').setValue(true);
    await buttonByText(wrapper, 'Отправить').trigger('click');
    await flushPromises();

    expect(apiMocks.createMailing).toHaveBeenCalledWith({
      title: 'КП по задаче',
      subject: 'Алюминиевая лента',
      body: null,
      contact_ids: [11],
      emails: ['klavrenuk@yandex.ru'],
      attachment_ids: [],
      item_ids: [],
      company_ids: [],
      action: 'send',
    });
    expect(message.success).toHaveBeenCalledWith('Рассылка поставлена в очередь');
  });
});
