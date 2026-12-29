<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { useQuery } from '@tanstack/vue-query';
import { message as antMessage, Upload } from 'ant-design-vue';
import type { UploadFile } from 'ant-design-vue';
import { EditorContent, useEditor } from '@tiptap/vue-3';
import TiptapImage from '@tiptap/extension-image';
import StarterKit from '@tiptap/starter-kit';
import {
  BoldOutlined,
  DeleteOutlined,
  ItalicOutlined,
  LinkOutlined,
  OrderedListOutlined,
  PaperClipOutlined,
  PictureOutlined,
  RedoOutlined,
  UnderlineOutlined,
  UndoOutlined,
  UnorderedListOutlined,
  UploadOutlined,
} from '@ant-design/icons-vue';

import {
  createMailing,
  deleteMailingAttachment,
  fetchContacts,
  fetchIndustries,
  getErrorMessage,
  updateMailing,
  uploadMailingAttachment,
  uploadMailingImage,
} from '@/shared/api';
import type {
  ContactResponse,
  MailingAction,
  MailingCreateRequest,
  MailingDetailResponse,
} from '@/shared/api/types';
import { contactSourceLabel } from '@/shared/lib/contacts';
import { flattenIndustryOptions } from '@/shared/lib/industries';

const HARDCODED_RECIPIENT_EMAIL = 'klavrenuk@yandex.ru';
const HARDCODED_SENDER_EMAIL = 'info@tdsm.ru';
const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;
const MAX_ATTACHMENTS = 10;
const CONTACTS_PAGE_SIZE = 500;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

interface RecipientOption {
  email: string;
  subtitle: string;
  contactId: number | null;
}

const props = defineProps<{
  open: boolean;
  mailing: MailingDetailResponse | null;
  runId?: number | null;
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
const industryFilter = ref<number | undefined>(undefined);
const contactCache = ref<Record<string, RecipientOption>>({});
const preservedItemIds = ref<number[]>([]);
const preservedCompanyIds = ref<number[]>([]);
const fileList = ref<UploadFile[]>([]);
const savingAction = ref<MailingAction | null>(null);
const imageModalOpen = ref(false);
const imageUrl = ref('');
const imageUploading = ref(false);
const imageUploadPercent = ref<number | null>(null);
const imageInputRef = ref<HTMLInputElement | null>(null);
const linkPopoverOpen = ref(false);
const linkUrl = ref('');
const showSelectedOnly = ref(false);
const uploadPercent = ref<Record<string, number>>({});

const isEdit = computed(() => Boolean(props.mailing));
const isTaskMailing = computed(() => props.runId !== null && props.runId !== undefined);
const saving = computed(() => savingAction.value !== null);
const titleText = computed(() => {
  if (isEdit.value) return 'Редактировать рассылку';
  return isTaskMailing.value ? 'Рассылка по задаче' : 'Новая рассылка';
});

const editor = useEditor({
  content: '',
  extensions: [
    StarterKit.configure({ link: { openOnClick: false } }),
    TiptapImage.configure({ inline: false, allowBase64: false }),
  ],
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

const normalizeLinkUrl = (raw: string): string | null => {
  let value = raw.trim();
  if (!value) return null;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)) {
    value = `https://${value}`;
  }
  try {
    const parsed = new URL(value);
    if (!['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol)) {
      return null;
    }
    return value;
  } catch {
    return null;
  }
};

const prepareLink = (): void => {
  const instance = editor.value;
  if (!instance) return;
  linkUrl.value = (instance.getAttributes('link').href as string | undefined) ?? '';
};

const applyLink = (): void => {
  const instance = editor.value;
  if (!instance) return;
  linkPopoverOpen.value = false;
  const raw = linkUrl.value.trim();
  if (!raw) {
    instance.chain().focus().extendMarkRange('link').unsetLink().run();
    return;
  }
  const href = normalizeLinkUrl(raw);
  if (!href) {
    antMessage.warning('Некорректная ссылка');
    return;
  }
  instance.chain().focus().extendMarkRange('link').setLink({ href }).run();
};

const removeLink = (): void => {
  const instance = editor.value;
  if (!instance) return;
  instance.chain().focus().extendMarkRange('link').unsetLink().run();
  linkPopoverOpen.value = false;
};

const industriesQuery = useQuery({
  queryKey: ['industries'],
  queryFn: fetchIndustries,
  enabled: computed(() => props.open),
  staleTime: 5 * 60 * 1000,
});

const industryOptions = computed(() =>
  flattenIndustryOptions(industriesQuery.data.value ?? []).map((option) => ({
    value: option.value,
    label: option.label,
  })),
);

const fetchAllContacts = async (industryId?: number): Promise<ContactResponse[]> => {
  const items: ContactResponse[] = [];
  let offset = 0;
  for (;;) {
    const response = await fetchContacts({
      email_only: true,
      limit: CONTACTS_PAGE_SIZE,
      offset,
      industry_id: industryId,
      run_id: props.runId ?? undefined,
    });
    items.push(...response.items);
    offset += response.items.length;
    if (response.items.length === 0 || items.length >= response.total) break;
  }
  return items;
};

const contactsQuery = useQuery({
  queryKey: computed(() => [
    'mailing-recipient-contacts',
    props.runId ?? null,
    industryFilter.value ?? null,
  ]),
  queryFn: () => fetchAllContacts(industryFilter.value || undefined),
  enabled: computed(() => props.open),
  staleTime: 30 * 1000,
});

const contactToOption = (contact: ContactResponse): RecipientOption | null => {
  const email = (contact.email ?? '').trim();
  if (!email) return null;
  const details = [contact.company_name, contact.context_name].filter(Boolean).join(' · ');
  const spheres = (contact.industries ?? []).map((industry) => industry.name).join(', ');
  const subtitle = [contactSourceLabel(contact.source_type), details, spheres]
    .filter(Boolean)
    .join(' · ');
  return { email, subtitle, contactId: contact.id };
};

watch(
  () => contactsQuery.data.value,
  (contacts) => {
    if (!contacts) return;
    const next = { ...contactCache.value };
    for (const contact of contacts) {
      const option = contactToOption(contact);
      if (option) next[option.email.toLowerCase()] = option;
    }
    contactCache.value = next;
  },
  { immediate: true },
);

const recipientOptions = computed<RecipientOption[]>(() => {
  const options: RecipientOption[] = [
    {
      email: HARDCODED_RECIPIENT_EMAIL,
      subtitle: `Отправитель: ${HARDCODED_SENDER_EMAIL}`,
      contactId: null,
    },
  ];
  const seen = new Set<string>([HARDCODED_RECIPIENT_EMAIL.toLowerCase()]);
  for (const contact of contactsQuery.data.value ?? []) {
    const option = contactToOption(contact);
    if (!option) continue;
    const key = option.email.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    options.push(option);
  }
  return options;
});

const filteredRecipientOptions = computed<RecipientOption[]>(() => {
  const q = recipientSearch.value.trim().toLowerCase();
  return recipientOptions.value.filter((option) => {
    if (
      showSelectedOnly.value &&
      !selectedEmails.value.includes(option.email.toLowerCase())
    ) {
      return false;
    }
    if (!q) return true;
    return (
      option.email.toLowerCase().includes(q) || option.subtitle.toLowerCase().includes(q)
    );
  });
});

const hiddenSelectedOptions = computed<RecipientOption[]>(() => {
  const visible = new Set(
    filteredRecipientOptions.value.map((option) => option.email.toLowerCase()),
  );
  const result: RecipientOption[] = [];
  for (const email of selectedEmails.value) {
    if (visible.has(email)) continue;
    const cached = contactCache.value[email];
    result.push(
      cached ?? {
        email,
        subtitle: 'Получатель сохранён из черновика',
        contactId: null,
      },
    );
  }
  return result;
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

const toggleAllVisible = (): void => {
  const keys = filteredRecipientOptions.value.map((option) => option.email.toLowerCase());
  if (allVisibleSelected.value) {
    selectedEmails.value = selectedEmails.value.filter((email) => !keys.includes(email));
  } else {
    selectedEmails.value = Array.from(new Set([...selectedEmails.value, ...keys]));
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
    industryFilter.value = undefined;
    showSelectedOnly.value = false;
    linkPopoverOpen.value = false;
    uploadPercent.value = {};
    selectedEmails.value = mailing
      ? Array.from(new Set(mailing.recipients.map((recipient) => recipient.email.toLowerCase())))
      : [HARDCODED_RECIPIENT_EMAIL];
    const nextCache = { ...contactCache.value };
    if (mailing) {
      for (const recipient of mailing.recipients) {
        const email = (recipient.email ?? '').trim();
        if (!email) continue;
        const key = `${recipient.bitrix_id ?? ''}`;
        const match = /^contact:(\d+)$/.exec(key);
        if (match) {
          nextCache[email.toLowerCase()] = {
            email,
            subtitle: recipient.name || 'Контакт',
            contactId: Number(match[1]),
          };
        }
      }
    }
    contactCache.value = nextCache;
    preservedItemIds.value = mailing
      ? mailing.items
          .map((item) => item.item_id)
          .filter((value): value is number => value !== null)
      : [];
    preservedCompanyIds.value = mailing
      ? mailing.companies
          .map((company) => company.company_id)
          .filter((value): value is number => value !== null)
      : [];
    fileList.value = mailing
      ? (mailing.attachments ?? []).map((attachment) => ({
          uid: `existing-${attachment.id}`,
          name: attachment.filename,
          status: 'done',
          size: attachment.size,
        }))
      : [];
    if (editor.value) {
      editor.value.commands.setContent(form.body || '');
    }
  },
  { immediate: true },
);

const beforeUpload = (file: File): boolean | typeof Upload.LIST_IGNORE => {
  if (file.size > MAX_ATTACHMENT_SIZE) {
    antMessage.warning(`Файл «${file.name}» больше 10 МБ`);
    return Upload.LIST_IGNORE;
  }
  return false;
};

const removeFile = (uid: string | number | undefined): void => {
  fileList.value = fileList.value.filter((item) => item.uid !== uid);
};

const hasAttachmentUpload = (uid: string | number | undefined): boolean =>
  uploadPercent.value[String(uid ?? '')] !== undefined;

const attachmentUploadPercent = (uid: string | number | undefined): number =>
  uploadPercent.value[String(uid ?? '')] ?? -2;

const attachmentUploadLabel = (uid: string | number | undefined): string => {
  const percent = uploadPercent.value[String(uid ?? '')];
  if (percent === undefined) return '';
  if (percent < 0) return 'Ошибка загрузки';
  if (percent >= 100) return 'Загружено';
  return `Загрузка… ${percent}%`;
};

const formatAttachmentSize = (size: number): string => {
  if (size >= 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} МБ`;
  if (size >= 1024) return `${Math.max(1, Math.round(size / 1024))} КБ`;
  return `${size} Б`;
};

const readFileAsBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Не удалось прочитать файл «${file.name}»`));
    reader.readAsDataURL(file);
  });

const normalizeImageUrl = (raw: string): string | null => {
  let value = raw.trim();
  if (!value) return null;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)) {
    value = `https://${value}`;
  }
  try {
    const parsed = new URL(value);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    return value;
  } catch {
    return null;
  }
};

const openImageDialog = (): void => {
  imageUrl.value = '';
  imageUploadPercent.value = null;
  imageModalOpen.value = true;
};

const closeImageDialog = (): void => {
  if (imageUploading.value) return;
  imageModalOpen.value = false;
};

const insertImage = (src: string, alt = ''): void => {
  const instance = editor.value;
  if (!instance) return;
  instance.chain().focus().setImage({ src, alt }).run();
  imageModalOpen.value = false;
  imageUrl.value = '';
};

const insertImageByUrl = (): void => {
  const src = normalizeImageUrl(imageUrl.value);
  if (!src) {
    antMessage.warning('Укажите корректную ссылку на изображение');
    return;
  }
  insertImage(src);
};

const handleImageFileChange = async (event: Event): Promise<void> => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || imageUploading.value) return;
  const allowed =
    IMAGE_TYPES.includes(file.type) || /\.(png|jpe?g|gif|webp)$/i.test(file.name);
  if (!allowed) {
    antMessage.warning('Поддерживаются изображения PNG, JPG, GIF и WEBP');
    return;
  }
  if (file.size > MAX_IMAGE_SIZE) {
    antMessage.warning('Размер изображения больше 5 МБ');
    return;
  }
  imageUploading.value = true;
  imageUploadPercent.value = 0;
  try {
    const dataBase64 = await readFileAsBase64(file);
    const uploaded = await uploadMailingImage(
      {
        filename: file.name,
        content_type: file.type || null,
        data_base64: dataBase64,
      },
      (percent) => {
        imageUploadPercent.value = percent;
      },
    );
    imageUploadPercent.value = 100;
    insertImage(uploaded.url, file.name.replace(/\.[^.]+$/, ''));
  } catch (error) {
    antMessage.error(getErrorMessage(error));
  } finally {
    imageUploading.value = false;
  }
};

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
    antMessage.warning('Укажите заголовок');
    return;
  }
  if (action === 'send' && selectedEmails.value.length === 0) {
    antMessage.warning('Выберите хотя бы одного получателя');
    return;
  }
  const contactByEmail = new Map<string, number>();
  for (const option of [...Object.values(contactCache.value), ...recipientOptions.value]) {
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
  if (fileList.value.length > MAX_ATTACHMENTS) {
    antMessage.warning(`Можно прикрепить не более ${MAX_ATTACHMENTS} файлов`);
    return;
  }
  const newFiles = new Map<string, File>();
  for (const fileItem of fileList.value) {
    const uid = String(fileItem.uid ?? '');
    if (uid.startsWith('existing-')) continue;
    const originFile = fileItem.originFileObj as File | undefined;
    if (!originFile) continue;
    if (originFile.size > MAX_ATTACHMENT_SIZE) {
      antMessage.warning(`Файл «${originFile.name}» больше 10 МБ`);
      return;
    }
    newFiles.set(uid, originFile);
  }
  savingAction.value = action;
  const uploadedNow: number[] = [];
  try {
    const attachmentIds: number[] = [];
    for (const fileItem of fileList.value) {
      const uid = String(fileItem.uid ?? '');
      if (uid.startsWith('existing-')) {
        const existingId = Number(uid.slice('existing-'.length));
        if (Number.isFinite(existingId)) attachmentIds.push(existingId);
        continue;
      }
      const originFile = newFiles.get(uid);
      if (!originFile) continue;
      uploadPercent.value = { ...uploadPercent.value, [uid]: 0 };
      const dataBase64 = await readFileAsBase64(originFile);
      try {
        const uploaded = await uploadMailingAttachment(
          {
            filename: originFile.name,
            content_type: originFile.type || null,
            data_base64: dataBase64,
          },
          (percent) => {
            uploadPercent.value = { ...uploadPercent.value, [uid]: percent };
          },
        );
        uploadPercent.value = { ...uploadPercent.value, [uid]: 100 };
        uploadedNow.push(uploaded.id);
        attachmentIds.push(uploaded.id);
      } catch (error) {
        uploadPercent.value = { ...uploadPercent.value, [uid]: -1 };
        throw error;
      }
    }
    const payload: MailingCreateRequest = {
      title,
      subject,
      body: form.body.trim() || null,
      contact_ids: contactIds,
      emails,
      attachment_ids: attachmentIds,
      item_ids: preservedItemIds.value,
      company_ids: preservedCompanyIds.value,
      action,
    };
    const saved = props.mailing
      ? await updateMailing(props.mailing.id, payload)
      : await createMailing(payload);
    antMessage.success(
      action === 'draft' ? 'Черновик сохранён' : 'Рассылка поставлена в очередь',
    );
    emit('saved', saved);
    emit('update:open', false);
  } catch (error) {
    await Promise.allSettled(
      uploadedNow.map((attachmentId) => deleteMailingAttachment(attachmentId)),
    );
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
        <span>Заголовок <b>*</b></span>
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
              aria-label="Жирный"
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
              aria-label="Курсив"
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
              aria-label="Подчёркнутый"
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
              aria-label="Маркированный список"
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
              aria-label="Нумерованный список"
              :disabled="saving"
              @click="editor.chain().focus().toggleOrderedList().run()"
            >
              <OrderedListOutlined />
            </button>
            <a-popover
              v-model:open="linkPopoverOpen"
              trigger="click"
              placement="bottomLeft"
              :overlay-style="{ minWidth: '300px' }"
            >
              <template #content>
                <div class="pf-mailing-form__link-popover">
                  <a-input
                    v-model:value="linkUrl"
                    placeholder="https://example.ru/"
                    :disabled="saving"
                    @press-enter="applyLink"
                  />
                  <div class="pf-mailing-form__link-actions">
                    <a-button size="small" type="primary" :disabled="saving" @click="applyLink">
                      Применить
                    </a-button>
                    <a-button
                      size="small"
                      :disabled="saving || !linkUrl.trim()"
                      @click="removeLink"
                    >
                      Убрать
                    </a-button>
                  </div>
                </div>
              </template>
              <button
                type="button"
                class="pf-mailing-form__editor-btn"
                :class="{ 'is-active': editor.isActive('link') }"
                title="Ссылка"
                aria-label="Ссылка"
                :disabled="saving"
                @click="prepareLink"
              >
                <LinkOutlined />
              </button>
            </a-popover>
            <button
              type="button"
              class="pf-mailing-form__editor-btn"
              title="Изображение"
              aria-label="Изображение"
              :disabled="saving"
              @click="openImageDialog"
            >
              <PictureOutlined />
            </button>
            <span class="pf-mailing-form__editor-sep" />
            <button
              type="button"
              class="pf-mailing-form__editor-btn"
              title="Отменить"
              aria-label="Отменить"
              :disabled="saving || !editor.can().undo()"
              @click="editor.chain().focus().undo().run()"
            >
              <UndoOutlined />
            </button>
            <button
              type="button"
              class="pf-mailing-form__editor-btn"
              title="Повторить"
              aria-label="Повторить"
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
          <span>Вложение</span>
          <small class="pf-mailing-form__hint">Файл или презентация, до 10 МБ</small>
        </div>
        <a-upload-dragger
          v-model:file-list="fileList"
          class="pf-mailing-form__upload"
          :before-upload="beforeUpload"
          :max-count="MAX_ATTACHMENTS"
          :disabled="saving"
          :show-upload-list="false"
          multiple
        >
          <div class="pf-mailing-form__dropzone">
            <span class="pf-mailing-form__dropzone-icon"><UploadOutlined /></span>
            <span class="pf-mailing-form__dropzone-text">
              <strong>Прикрепить файл</strong>
              <span>Перетащите файл сюда или нажмите, чтобы выбрать</span>
            </span>
          </div>
        </a-upload-dragger>
        <div v-if="fileList.length > 0" class="pf-mailing-form__files">
          <div
            v-for="fileItem in fileList"
            :key="String(fileItem.uid)"
            class="pf-mailing-form__file"
          >
            <span class="pf-mailing-form__file-icon"><PaperClipOutlined /></span>
            <span class="pf-mailing-form__file-text">
              <strong :title="fileItem.name">{{ fileItem.name }}</strong>
              <span v-if="fileItem.size">{{ formatAttachmentSize(fileItem.size) }}</span>
            </span>
            <span
              v-if="hasAttachmentUpload(fileItem.uid)"
              class="pf-mailing-form__file-progress"
            >
              <a-progress
                v-if="attachmentUploadPercent(fileItem.uid) >= 0"
                :percent="attachmentUploadPercent(fileItem.uid)"
                size="small"
                :show-info="false"
              />
              <small
                :class="{
                  'pf-mailing-form__file-progress-error':
                    attachmentUploadPercent(fileItem.uid) < 0,
                }"
              >
                {{ attachmentUploadLabel(fileItem.uid) }}
              </small>
            </span>
            <button
              type="button"
              class="pf-mailing-form__file-remove"
              title="Удалить"
              aria-label="Удалить"
              :disabled="saving"
              @click.stop="removeFile(fileItem.uid)"
            >
              <DeleteOutlined />
            </button>
          </div>
        </div>
      </section>

      <section class="pf-mailing-form__section">
        <div class="pf-mailing-form__section-head">
          <span>Получатели</span>
          <a-checkbox
            :checked="allVisibleSelected"
            :disabled="
              saving ||
              recipientsLoading ||
              showSelectedOnly ||
              filteredRecipientOptions.length === 0
            "
            @update:checked="toggleAllVisible"
          >
            Выбрать всех
          </a-checkbox>
        </div>
        <div class="pf-mailing-form__recipient-filters">
          <a-input
            v-model:value="recipientSearch"
            allow-clear
            placeholder="Поиск по e-mail или компании"
            :disabled="saving"
          />
          <a-select
            v-model:value="industryFilter"
            allow-clear
            show-search
            option-filter-prop="label"
            placeholder="Сфера"
            class="pf-mailing-form__industry"
            :disabled="saving"
            :options="industryOptions"
          />
          <a-checkbox v-model:checked="showSelectedOnly" :disabled="saving">
            Только выбранные
          </a-checkbox>
        </div>
        <a-alert
          v-if="industriesQuery.isError.value"
          type="warning"
          show-icon
          message="Не удалось загрузить сферы"
        />
        <div v-if="recipientsLoading" class="pf-mailing-form__state">
          <a-skeleton active :paragraph="{ rows: 2 }" />
        </div>
        <template v-else>
          <div v-if="recipientsError" class="pf-mailing-form__state">
            <a-alert type="error" show-icon :message="recipientsError" />
          </div>
          <div
            v-if="hiddenSelectedOptions.length > 0"
            class="pf-mailing-form__hidden-selected"
          >
            <span class="pf-mailing-form__hint">Выбраны вне фильтра:</span>
            <a-tag
              v-for="option in hiddenSelectedOptions"
              :key="option.email.toLowerCase()"
              closable
              @close="toggleRecipient(option.email, false)"
            >
              {{ option.email }}
            </a-tag>
          </div>
          <div class="pf-mailing-form__recipients">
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
              {{
                showSelectedOnly
                  ? 'Выбранные получатели не найдены'
                  : isTaskMailing
                    ? 'В этой задаче нет контактов с e-mail'
                    : 'Контакты не найдены'
              }}
            </div>
          </div>
        </template>
        <small class="pf-mailing-form__hint">
          Выбрано получателей: {{ selectedEmails.length }}
        </small>
      </section>
    </div>

    <template #footer>
      <a-button size="large" :disabled="saving" @click="close">Отмена</a-button>
      <a-button
        size="large"
        :loading="savingAction === 'draft'"
        :disabled="saving"
        @click="submit('draft')"
      >
        Сохранить черновик
      </a-button>
      <a-button
        type="primary"
        size="large"
        :loading="savingAction === 'send'"
        :disabled="saving"
        @click="submit('send')"
      >
        Отправить
      </a-button>
    </template>
  </a-modal>

  <a-modal
    :open="imageModalOpen"
    title="Добавить изображение"
    :width="520"
    :footer="null"
    :mask-closable="!imageUploading"
    :closable="!imageUploading"
    @cancel="closeImageDialog"
  >
    <div class="pf-mailing-form__image-dialog">
      <label class="pf-mailing-form__field">
        <span>Ссылка на изображение</span>
        <div class="pf-mailing-form__image-url">
          <a-input
            v-model:value="imageUrl"
            placeholder="https://example.ru/image.jpg"
            :disabled="imageUploading"
            @press-enter="insertImageByUrl"
          />
          <a-button
            type="primary"
            :disabled="imageUploading || !imageUrl.trim()"
            @click="insertImageByUrl"
          >
            Вставить
          </a-button>
        </div>
      </label>
      <div class="pf-mailing-form__image-divider"><span>или</span></div>
      <input
        ref="imageInputRef"
        type="file"
        class="pf-mailing-form__image-input"
        accept="image/png,image/jpeg,image/gif,image/webp"
        @change="handleImageFileChange"
      />
      <a-button
        block
        :loading="imageUploading"
        :disabled="imageUploading"
        @click="imageInputRef?.click()"
      >
        <template #icon><UploadOutlined /></template>
        Загрузить файл
      </a-button>
      <div v-if="imageUploadPercent !== null" class="pf-mailing-form__image-progress">
        <a-progress :percent="imageUploadPercent" size="small" :show-info="false" />
        <small class="pf-mailing-form__hint">Загрузка… {{ imageUploadPercent }}%</small>
      </div>
      <small class="pf-mailing-form__hint">
        PNG, JPG, GIF или WEBP, до 5 МБ. Ссылка должна быть доступна получателю письма.
      </small>
    </div>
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

    img {
      display: block;
      max-width: 100%;
      height: auto;
      margin: 8px 0;
      border-radius: 8px;
    }
  }
}

.pf-mailing-form__image-dialog {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pf-mailing-form__image-progress {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.pf-mailing-form__link-popover {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pf-mailing-form__link-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.pf-mailing-form__file-progress {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 120px;
  min-width: 90px;
  max-width: 220px;

  :deep(.ant-progress) {
    margin: 0;
  }
}

.pf-mailing-form__file-progress-error {
  color: var(--pf-red);
}

.pf-mailing-form__image-url {
  display: flex;
  gap: 8px;

  :deep(.ant-input) {
    flex: 1;
    min-width: 0;
  }
}

.pf-mailing-form__image-divider {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--pf-text-3);

  &::before,
  &::after {
    content: '';
    flex: 1;
    height: 1px;
    background: var(--pf-border);
  }
}

.pf-mailing-form__image-input {
  display: none;
}

.pf-mailing-form__upload {
  display: block;

  :deep(.ant-upload-drag) {
    border: 1px dashed var(--pf-border);
    border-radius: 12px;
    background: var(--pf-surface);
    transition:
      border-color 0.18s ease,
      background 0.18s ease,
      box-shadow 0.18s ease,
      transform 0.18s ease;
  }

  :deep(.ant-upload-drag .ant-upload-btn) {
    padding: 0;
  }

  :deep(.ant-upload-drag .ant-upload) {
    padding: 0;
  }

  :deep(.ant-upload-drag:hover) {
    border-color: var(--pf-primary);
    background: color-mix(in srgb, var(--pf-primary) 6%, var(--pf-surface));
    box-shadow: 0 8px 22px color-mix(in srgb, var(--pf-primary) 16%, transparent);
    transform: translateY(-1px);

    .pf-mailing-form__dropzone-icon {
      border-color: transparent;
      background: var(--pf-primary);
      color: #fff;
      transform: scale(1.04);
    }
  }

  :deep(.ant-upload-drag.ant-upload-drag-hover) {
    border-color: var(--pf-primary);
    background: color-mix(in srgb, var(--pf-primary) 10%, var(--pf-surface));
    box-shadow: 0 10px 26px color-mix(in srgb, var(--pf-primary) 22%, transparent);
    transform: translateY(-1px);
  }

  :deep(.ant-upload-drag.ant-upload-disabled) {
    opacity: 0.6;
    cursor: not-allowed;
    transform: none;
    box-shadow: none;
  }
}

.pf-mailing-form__dropzone {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  text-align: left;
}

.pf-mailing-form__dropzone-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border: 1px solid var(--pf-border);
  border-radius: 11px;
  background: var(--pf-surface-2);
  color: var(--pf-primary);
  font-size: 18px;
  transition:
    background 0.18s ease,
    color 0.18s ease,
    border-color 0.18s ease,
    transform 0.18s ease;
}

.pf-mailing-form__dropzone-text {
  display: flex;
  flex-direction: column;
  gap: 2px;

  strong {
    font-size: 13px;
    font-weight: 600;
    color: var(--pf-text);
  }

  span {
    font-size: 12px;
    color: var(--pf-text-3);
  }
}

.pf-mailing-form__files {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pf-mailing-form__file {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--pf-border);
  border-radius: 10px;
  background: var(--pf-surface);
  transition:
    border-color 0.16s ease,
    background 0.16s ease,
    box-shadow 0.16s ease,
    transform 0.16s ease;

  &:hover {
    border-color: color-mix(in srgb, var(--pf-primary) 45%, var(--pf-border));
    background: color-mix(in srgb, var(--pf-primary) 5%, var(--pf-surface));
    box-shadow: 0 4px 12px color-mix(in srgb, var(--pf-primary) 10%, transparent);
    transform: translateY(-1px);

    .pf-mailing-form__file-remove {
      opacity: 1;
    }
  }
}

.pf-mailing-form__file-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--pf-primary) 12%, var(--pf-surface));
  color: var(--pf-primary);
  font-size: 14px;
}

.pf-mailing-form__file-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 1px;
  min-width: 0;

  strong {
    overflow: hidden;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--pf-text);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    font-size: 11px;
    color: var(--pf-text-3);
  }
}

.pf-mailing-form__file-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--pf-text-3);
  cursor: pointer;
  opacity: 0.55;
  transition:
    background 0.16s ease,
    color 0.16s ease,
    opacity 0.16s ease,
    transform 0.16s ease;

  &:hover:not(:disabled) {
    background: color-mix(in srgb, var(--pf-red) 12%, transparent);
    color: var(--pf-red);
    opacity: 1;
    transform: scale(1.06);
  }

  &:active:not(:disabled) {
    transform: scale(0.96);
  }

  &:disabled {
    cursor: not-allowed;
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

.pf-mailing-form__recipient-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pf-mailing-form__industry {
  width: 100%;
  max-width: 100%;
}

.pf-mailing-form__hidden-selected {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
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
