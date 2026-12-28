<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useQuery } from '@tanstack/vue-query';
import { message as antMessage } from 'ant-design-vue';
import { EditorContent, useEditor } from '@tiptap/vue-3';
import StarterKit from '@tiptap/starter-kit';
import {
  BoldOutlined,
  ItalicOutlined,
  LinkOutlined,
  OrderedListOutlined,
  RedoOutlined,
  UnderlineOutlined,
  UndoOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons-vue';

import { createMailing, fetchContacts, getErrorMessage, updateMailing } from '@/shared/api';
import type {
  MailingAction,
  MailingCreateRequest,
  MailingDetailResponse,
} from '@/shared/api/types';
import { contactSourceLabel } from '@/shared/lib/contacts';

const HARDCODED_RECIPIENT_EMAIL = 'klavrenuk@yandex.ru';
const HARDCODED_SENDER_EMAIL = 'info@tdsm.ru';

interface RecipientOption {
  email: string;
  subtitle: string;
  contactId: number | null;
}

const props = defineProps<{
  open: boolean;
  mailing: MailingDetailResponse | null;
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  saved: [mailing: MailingDetailResponse];
}>();

const form = reactive({
  title: '',
  subject: '',
  body: '',
});
const selectedEmails = ref<string[]>([]);
const recipientSearch = ref('');
const savingAction = ref<MailingAction | null>(null);

const isEdit = computed(() => Boolean(props.mailing));
const saving = computed(() => savingAction.value !== null);
const titleText = computed(() => (isEdit.value ? 'Редактировать рассылку' : 'Новая рассылка'));

const editor = useEditor({
  content: '',
  extensions: [StarterKit.configure({ link: { openOnClick: false } })],
  editorProps: {
    attributes: {
      class: 'pf-mailing-form__editor-content',
    },
  },
  onUpdate: ({ editor: instance }) => {
    form.body = instance.isEmpty ? '' : instance.getHTML();
  },
});

watch(editor, (instance) => {
  if (!instance) return;
  instance.setEditable(!saving.value);
  instance.commands.setContent(form.body || '');
});

watch(saving, (value) => {
  editor.value?.setEditable(!value);
});

onBeforeUnmount(() => {
  editor.value?.destroy();
});

const setLink = (): void => {
  const instance = editor.value;
  if (!instance) return;
  const previousUrl = (instance.getAttributes('link').href as string | undefined) ?? '';
  const url = window.prompt('Ссылка', previousUrl || 'https://');
  if (url === null) return;
  if (url.trim() === '') {
    instance.chain().focus().extendMarkRange('link').unsetLink().run();
    return;
  }
  instance.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
};

const contactsQuery = useQuery({
  queryKey: ['mailing-recipient-contacts'],
  queryFn: () => fetchContacts({ email_only: true, limit: 500 }),
  enabled: computed(() => props.open),
  staleTime: 30 * 1000,
});

const recipientOptions = computed<RecipientOption[]>(() => {
  const options: RecipientOption[] = [
    {
      email: HARDCODED_RECIPIENT_EMAIL,
      subtitle: `Отправитель: ${HARDCODED_SENDER_EMAIL}`,
      contactId: null,
    },
  ];
  const seen = new Set<string>([HARDCODED_RECIPIENT_EMAIL.toLowerCase()]);
  for (const contact of contactsQuery.data.value?.items ?? []) {
    const email = (contact.email ?? '').trim();
    if (!email) continue;
    const key = email.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const details = [contact.company_name, contact.context_name].filter(Boolean).join(' · ');
    const source = contactSourceLabel(contact.source_type);
    options.push({
      email,
      subtitle: details ? `${source} · ${details}` : source,
      contactId: contact.id,
    });
  }
  return options;
});

const filteredRecipientOptions = computed<RecipientOption[]>(() => {
  const q = recipientSearch.value.trim().toLowerCase();
  if (!q) return recipientOptions.value;
  return recipientOptions.value.filter(
    (option) =>
      option.email.toLowerCase().includes(q) || option.subtitle.toLowerCase().includes(q),
  );
});

const recipientsLoading = computed(() => contactsQuery.isPending.value);
const recipientsError = computed(() =>
  contactsQuery.isError.value ? getErrorMessage(contactsQuery.error.value) : '',
);

const isEmailSelected = (email: string): boolean =>
  selectedEmails.value.includes(email.toLowerCase());

const toggleRecipient = (email: string, checked: boolean): void => {
  const key = email.toLowerCase();
  if (checked) {
    if (!selectedEmails.value.includes(key)) {
      selectedEmails.value = [...selectedEmails.value, key];
    }
  } else {
    selectedEmails.value = selectedEmails.value.filter((item) => item !== key);
  }
};

const allVisibleSelected = computed(
  () =>
    filteredRecipientOptions.value.length > 0 &&
    filteredRecipientOptions.value.every((option) => isEmailSelected(option.email)),
);
const someVisibleSelected = computed(
  () =>
    filteredRecipientOptions.value.some((option) => isEmailSelected(option.email)) &&
    !allVisibleSelected.value,
);

const toggleAllVisible = (checked: boolean): void => {
  const keys = filteredRecipientOptions.value.map((option) => option.email.toLowerCase());
  if (checked) {
    selectedEmails.value = Array.from(new Set([...selectedEmails.value, ...keys]));
  } else {
    selectedEmails.value = selectedEmails.value.filter((email) => !keys.includes(email));
  }
};

watch(
  () => [props.open, props.mailing] as const,
  ([open, mailing]) => {
    if (!open) return;
    form.title = mailing?.title ?? '';
    form.subject = mailing?.subject ?? '';
    form.body = mailing?.body ?? '';
    recipientSearch.value = '';
    selectedEmails.value = mailing
      ? Array.from(new Set(mailing.recipients.map((recipient) => recipient.email.toLowerCase())))
      : [HARDCODED_RECIPIENT_EMAIL];
    if (editor.value) {
      editor.value.commands.setContent(form.body || '');
    }
  },
  { immediate: true },
);

const close = (): void => {
  if (saving.value) return;
  emit('update:open', false);
};

const submit = async (action: MailingAction): Promise<void> => {
  if (saving.value) return;
  const title = form.title.trim();
  if (!title) {
    antMessage.warning('Укажите название рассылки');
    return;
  }
  const subject = form.subject.trim();
  if (!subject) {
    antMessage.warning('Укажите тему рассылки');
    return;
  }
  if (action === 'send' && selectedEmails.value.length === 0) {
    antMessage.warning('Выберите хотя бы одного получателя');
    return;
  }
  const contactByEmail = new Map<string, number>();
  for (const option of recipientOptions.value) {
    if (option.contactId !== null) {
      contactByEmail.set(option.email.toLowerCase(), option.contactId);
    }
  }
  const contactIds: number[] = [];
  const emails: string[] = [];
  for (const email of selectedEmails.value) {
    const contactId = contactByEmail.get(email);
    if (contactId !== undefined) {
      if (!contactIds.includes(contactId)) contactIds.push(contactId);
    } else if (!emails.includes(email)) {
      emails.push(email);
    }
  }
  const payload: MailingCreateRequest = {
    title,
    subject,
    body: form.body.trim() || null,
    contact_ids: contactIds,
    emails,
    item_ids: [],
    company_ids: [],
    action,
  };
  savingAction.value = action;
  try {
    const saved = props.mailing
      ? await updateMailing(props.mailing.id, payload)
      : await createMailing(payload);
    antMessage.success(action === 'draft' ? 'Черновик сохранён' : 'Рассылка отправлена');
    emit('saved', saved);
    emit('update:open', false);
  } catch (error) {
    antMessage.error(getErrorMessage(error));
  } finally {
    savingAction.value = null;
  }
};
</script>

<template>
  <a-modal
    :open="open"
    :title="titleText"
    :width="860"
    :destroy-on-close="true"
    :mask-closable="!saving"
    :closable="!saving"
    @cancel="close"
  >
    <div class="pf-mailing-form">
      <label class="pf-mailing-form__field">
        <span>Название <b>*</b></span>
        <a-input
          v-model:value="form.title"
          placeholder="например: КП для производителей фасадов"
          :disabled="saving"
        />
      </label>

      <label class="pf-mailing-form__field">
        <span>Тема письма <b>*</b></span>
        <a-input
          v-model:value="form.subject"
          placeholder="например: Алюминиевая лента от производителя"
          :disabled="saving"
        />
      </label>

      <div class="pf-mailing-form__field">
        <span>Текст письма</span>
        <div class="pf-mailing-form__editor">
          <div v-if="editor" class="pf-mailing-form__editor-toolbar">
            <button
              type="button"
              class="pf-mailing-form__editor-btn"
              :class="{ 'is-active': editor.isActive('bold') }"
              title="Жирный"
              :disabled="saving"
              @click="editor.chain().focus().toggleBold().run()"
            >
              <BoldOutlined />
            </button>
            <button
              type="button"
              class="pf-mailing-form__editor-btn"
              :class="{ 'is-active': editor.isActive('italic') }"
              title="Курсив"
              :disabled="saving"
              @click="editor.chain().focus().toggleItalic().run()"
            >
              <ItalicOutlined />
            </button>
            <button
              type="button"
              class="pf-mailing-form__editor-btn"
              :class="{ 'is-active': editor.isActive('underline') }"
              title="Подчёркнутый"
              :disabled="saving"
              @click="editor.chain().focus().toggleUnderline().run()"
            >
              <UnderlineOutlined />
            </button>
            <span class="pf-mailing-form__editor-sep" />
            <button
              type="button"
              class="pf-mailing-form__editor-btn"
              :class="{ 'is-active': editor.isActive('bulletList') }"
              title="Маркированный список"
              :disabled="saving"
              @click="editor.chain().focus().toggleBulletList().run()"
            >
              <UnorderedListOutlined />
            </button>
            <button
              type="button"
              class="pf-mailing-form__editor-btn"
              :class="{ 'is-active': editor.isActive('orderedList') }"
              title="Нумерованный список"
              :disabled="saving"
              @click="editor.chain().focus().toggleOrderedList().run()"
            >
              <OrderedListOutlined />
            </button>
            <button
              type="button"
              class="pf-mailing-form__editor-btn"
              :class="{ 'is-active': editor.isActive('link') }"
              title="Ссылка"
              :disabled="saving"
              @click="setLink"
            >
              <LinkOutlined />
            </button>
            <span class="pf-mailing-form__editor-sep" />
            <button
              type="button"
              class="pf-mailing-form__editor-btn"
              title="Отменить"
              :disabled="saving || !editor.can().undo()"
              @click="editor.chain().focus().undo().run()"
            >
              <UndoOutlined />
            </button>
            <button
              type="button"
              class="pf-mailing-form__editor-btn"
              title="Повторить"
              :disabled="saving || !editor.can().redo()"
              @click="editor.chain().focus().redo().run()"
            >
              <RedoOutlined />
            </button>
          </div>
          <EditorContent :editor="editor" class="pf-mailing-form__editor-body" />
        </div>
      </div>

      <section class="pf-mailing-form__section">
        <div class="pf-mailing-form__section-head">
          <span>Получатели</span>
          <a-checkbox
            :checked="allVisibleSelected"
            :indeterminate="someVisibleSelected"
            :disabled="saving || filteredRecipientOptions.length === 0"
            @update:checked="toggleAllVisible"
          >
            Выбрать всех
          </a-checkbox>
        </div>
        <a-input
          v-model:value="recipientSearch"
          allow-clear
          placeholder="Поиск по e-mail или компании"
          :disabled="saving"
        />
        <div v-if="recipientsLoading" class="pf-mailing-form__state">
          <a-skeleton active :paragraph="{ rows: 2 }" />
        </div>
        <div v-else-if="recipientsError" class="pf-mailing-form__state">
          <a-alert type="error" show-icon :message="recipientsError" />
        </div>
        <div v-else class="pf-mailing-form__recipients">
          <div
            v-for="option in filteredRecipientOptions"
            :key="option.email.toLowerCase()"
            class="pf-mailing-form__recipient"
          >
            <a-checkbox
              :checked="isEmailSelected(option.email)"
              :disabled="saving"
              @update:checked="toggleRecipient(option.email, $event)"
            />
            <span class="pf-mailing-form__recipient-text">
              <strong>{{ option.email }}</strong>
              <span>{{ option.subtitle }}</span>
            </span>
          </div>
          <div v-if="filteredRecipientOptions.length === 0" class="pf-mailing-form__empty">
            Контакты не найдены
          </div>
        </div>
        <small class="pf-mailing-form__hint">
          Выбрано получателей: {{ selectedEmails.length }}
        </small>
      </section>
    </div>

    <template #footer>
      <a-button :disabled="saving" @click="close">Отмена</a-button>
      <a-button
        :loading="savingAction === 'draft'"
        :disabled="saving"
        @click="submit('draft')"
      >
        Сохранить черновик
      </a-button>
      <a-button
        type="primary"
        :loading="savingAction === 'send'"
        :disabled="saving"
        @click="submit('send')"
      >
        Отправить
      </a-button>
    </template>
  </a-modal>
</template>

<style scoped lang="scss">
.pf-mailing-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 4px 0;
  max-height: 68vh;
  overflow-y: auto;
  padding-right: 4px;
}

.pf-mailing-form__field {
  display: flex;
  flex-direction: column;
  gap: 6px;

  > span {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--pf-text-2);
  }

  b {
    color: var(--pf-red);
  }
}

.pf-mailing-form__editor {
  overflow: hidden;
  border: 1px solid var(--pf-border);
  border-radius: 10px;
  background: var(--pf-surface);
}

.pf-mailing-form__editor-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  padding: 6px 8px;
  border-bottom: 1px solid var(--pf-border);
  background: var(--pf-surface-2);
}

.pf-mailing-form__editor-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--pf-text-2);
  font-size: 14px;
  cursor: pointer;
  transition:
    background 0.15s,
    color 0.15s,
    border-color 0.15s;

  &:hover:not(:disabled) {
    background: var(--pf-surface-3);
    color: var(--pf-text);
  }

  &.is-active {
    border-color: var(--pf-primary);
    background: var(--pf-primary);
    color: #fff;
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
}

.pf-mailing-form__editor-sep {
  width: 1px;
  height: 18px;
  margin: 0 4px;
  background: var(--pf-border);
}

.pf-mailing-form__editor-body {
  :deep(.pf-mailing-form__editor-content) {
    min-height: 140px;
    max-height: 260px;
    overflow-y: auto;
    padding: 10px 12px;
    font-size: 14px;
    line-height: 1.5;
    color: var(--pf-text);
    outline: none;

    > * + * {
      margin-top: 6px;
    }

    ul,
    ol {
      padding-left: 22px;
      list-style: disc;
    }

    ol {
      list-style: decimal;
    }

    a {
      color: var(--pf-primary);
      text-decoration: underline;
    }
  }
}

.pf-mailing-form__section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border: 1px solid var(--pf-border);
  border-radius: 12px;
  background: var(--pf-surface-2);
}

.pf-mailing-form__section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;

  > span {
    font-size: 12.5px;
    font-weight: 700;
    color: var(--pf-text);
  }

  small {
    font-weight: 500;
    color: var(--pf-text-3);
  }
}

.pf-mailing-form__recipient {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface);
  cursor: pointer;
}

.pf-mailing-form__recipients {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 220px;
  overflow-y: auto;
}

.pf-mailing-form__state {
  padding: 4px 0;
}

.pf-mailing-form__hint {
  font-size: 11.5px;
  color: var(--pf-text-3);
}

.pf-mailing-form__recipient-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;

  strong {
    font-size: 13px;
    font-weight: 600;
  }

  span {
    font-size: 12px;
    color: var(--pf-text-2);
  }

  small {
    font-size: 11.5px;
    color: var(--pf-text-3);
  }
}

.pf-mailing-form__empty {
  font-size: 12.5px;
  color: var(--pf-text-3);
}
</style>
