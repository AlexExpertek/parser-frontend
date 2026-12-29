<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import {
  ArrowLeftOutlined,
  CalendarOutlined,
  DeleteOutlined,
  EditOutlined,
  TeamOutlined,
} from '@ant-design/icons-vue';

import { deleteMailing, fetchMailing, fetchMailingPreview, getErrorMessage } from '@/shared/api';
import type { MailingDetailResponse } from '@/shared/api/types';
import { useAuthStore } from '@/features/auth/authStore';
import { formatDateTime } from '@/shared/lib/format';
import {
  mailingStatusColor,
  mailingStatusLabel,
  recipientStatusLabel,
} from '@/shared/lib/mailings';
import { sanitizeEmailHtml } from '@/shared/lib/sanitizeEmailHtml';
import ContentSkeleton from '@/shared/ui/ContentSkeleton.vue';
import EmptyState from '@/shared/ui/EmptyState.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';
import MailingFormModal from '@/widgets/MailingFormModal/MailingFormModal.vue';

const route = useRoute();
const router = useRouter();
const queryClient = useQueryClient();
const auth = useAuthStore();

const mailingId = computed(() => {
  const parsed = Number(route.params.id);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : null;
});

const query = useQuery({
  queryKey: computed(() => ['mailing', mailingId.value]),
  queryFn: () => fetchMailing(mailingId.value as number),
  enabled: computed(() => mailingId.value !== null),
});

const previewQuery = useQuery({
  queryKey: computed(() => ['mailing-preview', mailingId.value]),
  queryFn: () => fetchMailingPreview(mailingId.value as number),
  enabled: computed(() => mailingId.value !== null),
  retry: false,
});

const mailing = computed(() => query.data.value ?? null);
const bodyHtml = computed(() => sanitizeEmailHtml(mailing.value?.body));
const previewDoc = computed(() => {
  const html = previewQuery.data.value?.html;
  if (!html) return '';
  return (
    '<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<style>html,body{margin:0;padding:0;background:#f2f5f6;}</style></head><body>' +
    html +
    '</body></html>'
  );
});
const isLoading = computed(() => query.isPending.value && !mailing.value);
const viewMode = ref<'email' | 'source'>('email');
const previewFrameRef = ref<HTMLIFrameElement | null>(null);

const resizePreviewFrame = (): void => {
  const frame = previewFrameRef.value;
  const doc = frame?.contentDocument;
  if (!frame || !doc) return;
  const height = Math.max(
    260,
    doc.documentElement.scrollHeight,
    doc.body?.scrollHeight ?? 0,
  );
  frame.style.height = `${height + 2}px`;
};

const recipientInitial = (name: string, email: string): string => {
  const source = name.trim() || email.trim();
  return source ? source.charAt(0).toUpperCase() : '?';
};

const recipientTagColor = (status: string): string => {
  if (status === 'sent') return 'green';
  if (status === 'failed') return 'red';
  if (status === 'pending') return 'blue';
  return 'default';
};
const notFound = computed(() => {
  if (mailingId.value === null) return true;
  if (mailing.value) return false;
  const error = query.error.value as { status?: number } | null;
  return error?.status === 404;
});

const formOpen = ref(false);
const deleting = ref(false);

const openEdit = (): void => {
  formOpen.value = true;
};

const onSaved = async (saved: MailingDetailResponse): Promise<void> => {
  await queryClient.invalidateQueries({ queryKey: ['mailings'] });
  await queryClient.invalidateQueries({ queryKey: ['mailing', saved.id] });
  await queryClient.invalidateQueries({ queryKey: ['mailing-preview', saved.id] });
};

const remove = async (): Promise<void> => {
  if (!mailing.value || deleting.value) return;
  deleting.value = true;
  try {
    await deleteMailing(mailing.value.id);
    message.success('Черновик удалён');
    await queryClient.invalidateQueries({ queryKey: ['mailings'] });
    await router.push({ name: 'mailings' });
  } catch (error) {
    message.error(getErrorMessage(error));
  } finally {
    deleting.value = false;
  }
};
</script>

<template>
  <div class="pf-page">
    <router-link :to="{ name: 'mailings' }" class="pf-mailing-page__back">
      <ArrowLeftOutlined /> К списку рассылок
    </router-link>

    <PageHeader
      eyebrow="Карточка рассылки"
      :title="mailing ? mailing.title : mailingId ? `Рассылка #${mailingId}` : 'Рассылка'"
      :subtitle="mailing?.subject"
    >
      <template #actions>
        <template v-if="mailing && mailing.status === 'draft'">
          <a-button type="primary" :disabled="deleting" @click="openEdit">
            <template #icon><EditOutlined /></template>
            Редактировать
          </a-button>
          <a-popconfirm
            title="Удалить черновик рассылки?"
            ok-text="Удалить"
            cancel-text="Отмена"
            @confirm="remove"
          >
            <a-button danger :loading="deleting">
              <template #icon><DeleteOutlined /></template>
              Удалить
            </a-button>
          </a-popconfirm>
        </template>
      </template>
    </PageHeader>

    <ContentSkeleton v-if="isLoading" />

    <div v-else-if="notFound" class="pf-card">
      <EmptyState
        title="Рассылка не найдена"
        description="Возможно, рассылка была удалена или ссылка устарела."
      >
        <a-button type="primary" @click="router.push({ name: 'mailings' })">
          К списку рассылок
        </a-button>
      </EmptyState>
    </div>

    <div v-else-if="query.isError.value" class="pf-card">
      <ErrorState
        title="Не удалось загрузить рассылку"
        :description="getErrorMessage(query.error.value)"
        @retry="query.refetch()"
      />
    </div>

    <div v-else-if="mailing" class="pf-card pf-mailing-detail">
      <div class="pf-mailing-detail__head">
        <div class="pf-mailing-detail__subject">
          <span class="pf-mailing-detail__eyebrow">Заголовок</span>
          <strong>{{ mailing.subject }}</strong>
        </div>
        <a-tag :color="mailingStatusColor(mailing.status)">
          {{ mailingStatusLabel(mailing.status) }}
        </a-tag>
      </div>

      <div class="pf-mailing-detail__meta">
        <div>
          <span>Автор</span>
          <strong>{{ mailing.created_by ?? '—' }}</strong>
        </div>
        <div>
          <span>Создана</span>
          <strong>{{ formatDateTime(mailing.created_at) }}</strong>
        </div>
        <div>
          <span>Завершена</span>
          <strong>{{ formatDateTime(mailing.finished_at) }}</strong>
        </div>
      </div>

      <section class="pf-mailing-detail__section">
        <div class="pf-mailing-detail__section-head">
          <h3><TeamOutlined /> Получатели ({{ mailing.recipients.length }})</h3>
          <span v-if="mailing.recipients.length > 0" class="pf-mailing-detail__section-meta">
            Отправлено {{ mailing.sent_count }} из {{ mailing.recipients_count }}
          </span>
        </div>
        <div v-if="mailing.recipients.length > 0" class="pf-mailing-detail__recipient-list">
          <div
            v-for="recipient in mailing.recipients"
            :key="recipient.id"
            class="pf-mailing-detail__recipient-card"
          >
            <span class="pf-mailing-detail__avatar">
              {{ recipientInitial(recipient.name, recipient.email) }}
            </span>
            <div class="pf-mailing-detail__recipient-main">
              <strong>{{ recipient.name }}</strong>
              <a class="pf-mailing-detail__recipient-email" :href="`mailto:${recipient.email}`">
                {{ recipient.email }}
              </a>
              <small v-if="recipient.department">{{ recipient.department }}</small>
              <small v-if="recipient.error" class="pf-mailing-detail__recipient-error">
                {{ recipient.error }}
              </small>
            </div>
            <div class="pf-mailing-detail__recipient-status">
              <a-tag :color="recipientTagColor(recipient.status)">
                {{ recipientStatusLabel(recipient.status) }}
              </a-tag>
              <small v-if="recipient.sent_at">{{ formatDateTime(recipient.sent_at) }}</small>
            </div>
          </div>
        </div>
        <span v-else class="pf-muted">Получатели не выбраны</span>
      </section>

      <section class="pf-mailing-detail__section">
        <div class="pf-mailing-detail__section-head">
          <h3>Текст письма</h3>
          <a-radio-group v-model:value="viewMode" size="small" button-style="solid">
            <a-radio-button value="email">Как в письме</a-radio-button>
            <a-radio-button value="source">Исходный HTML</a-radio-button>
          </a-radio-group>
        </div>
        <div v-if="viewMode === 'email'" class="pf-mailing-detail__email-preview">
          <a-skeleton v-if="previewQuery.isPending.value" active :paragraph="{ rows: 6 }" />
          <template v-else-if="previewQuery.isError.value">
            <a-alert
              type="warning"
              show-icon
              :message="getErrorMessage(previewQuery.error.value)"
            />
            <!-- eslint-disable-next-line vue/no-v-html -->
            <div v-if="bodyHtml" class="pf-mailing-detail__body" v-html="bodyHtml" />
          </template>
          <iframe
            v-else
            ref="previewFrameRef"
            :srcdoc="previewDoc"
            class="pf-mailing-detail__email-frame"
            sandbox="allow-same-origin"
            title="Предпросмотр письма"
            @load="resizePreviewFrame"
          />
        </div>
        <pre v-else class="pf-mailing-detail__source-html">{{ mailing.body || '—' }}</pre>
      </section>

      <section v-if="mailing.attachments.length > 0" class="pf-mailing-detail__section">
        <h3>Вложения ({{ mailing.attachments.length }})</h3>
        <div class="pf-mailing-detail__list">
          <div
            v-for="attachment in mailing.attachments"
            :key="attachment.id"
            class="pf-mailing-detail__attachment"
          >
            <div>
              <strong>{{ attachment.filename }}</strong>
              <span class="pf-muted">{{ Math.max(1, Math.round(attachment.size / 1024)) }} КБ</span>
            </div>
          </div>
        </div>
      </section>

      <section v-if="mailing.logs.length > 0 && auth.isSuperadmin" class="pf-mailing-detail__section">
        <h3><CalendarOutlined /> Логи</h3>
        <div class="pf-mailing-detail__logs">
          <div v-for="log in mailing.logs" :key="log.id" class="pf-mailing-detail__log">
            <span class="pf-muted">{{ formatDateTime(log.created_at) }}</span>
            <span>{{ log.message }}</span>
          </div>
        </div>
      </section>
    </div>

    <MailingFormModal v-model:open="formOpen" :mailing="mailing" @saved="onSaved" />
  </div>
</template>

<style scoped lang="scss">
.pf-mailing-page__back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
  font-size: 13px;
  font-weight: 600;
  color: var(--pf-text-2);
  text-decoration: none;

  &:hover {
    color: var(--pf-primary);
  }
}

.pf-mailing-detail {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 22px 24px;
}

.pf-mailing-detail__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.pf-mailing-detail__subject {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;

  strong {
    font-size: 18px;
    font-weight: 700;
    line-height: 1.35;
  }
}

.pf-mailing-detail__eyebrow {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--pf-text-3);
}

.pf-mailing-detail__meta {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;

  div {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid var(--pf-border);
    background: var(--pf-surface-2);
    min-width: 0;
  }

  span {
    font-size: 11.5px;
    color: var(--pf-text-3);
  }

  strong {
    font-size: 12.5px;
    font-weight: 600;
    word-break: break-word;
  }
}

.pf-mailing-detail__section {
  display: flex;
  flex-direction: column;
  gap: 8px;

  h3 {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--pf-text-3);
  }
}

.pf-mailing-detail__section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.pf-mailing-detail__section-meta {
  font-size: 11.5px;
  color: var(--pf-text-3);
}

.pf-mailing-detail__email-preview {
  overflow: hidden;
  border: 1px solid var(--pf-border);
  border-radius: 10px;
  background: #f2f5f6;
}

.pf-mailing-detail__email-frame {
  display: block;
  width: 100%;
  min-height: 260px;
  border: 0;
  background: #f2f5f6;
}

.pf-mailing-detail__source-html {
  margin: 0;
  padding: 14px 16px;
  border-radius: 10px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface-2);
  font-family: ui-monospace, Consolas, monospace;
  font-size: 12px;
  line-height: 1.5;
  color: var(--pf-text-2);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.pf-mailing-detail__body {
  padding: 14px 16px;
  border-radius: 10px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface-2);
  font-size: 13.5px;
  line-height: 1.55;
  word-break: break-word;

  :deep(p) {
    margin: 0 0 10px;
  }

  :deep(p:last-child) {
    margin-bottom: 0;
  }

  :deep(strong),
  :deep(b) {
    font-weight: 700;
    color: var(--pf-text);
  }

  :deep(em),
  :deep(i) {
    font-style: italic;
  }

  :deep(u) {
    text-decoration: underline;
  }

  :deep(s),
  :deep(strike) {
    text-decoration: line-through;
  }

  :deep(a) {
    color: var(--pf-primary);
    text-decoration: underline;
  }

  :deep(ul),
  :deep(ol) {
    margin: 0 0 10px;
    padding-left: 22px;
  }

  :deep(ul) {
    list-style: disc;
  }

  :deep(ol) {
    list-style: decimal;
  }

  :deep(li) {
    margin: 0 0 4px;
  }

  :deep(h1),
  :deep(h2),
  :deep(h3),
  :deep(h4),
  :deep(h5),
  :deep(h6) {
    margin: 14px 0 8px;
    font-weight: 700;
    line-height: 1.3;
    color: var(--pf-text);
  }

  :deep(h1) {
    font-size: 20px;
  }

  :deep(h2) {
    font-size: 17px;
  }

  :deep(h3) {
    font-size: 15px;
  }

  :deep(h4),
  :deep(h5),
  :deep(h6) {
    font-size: 14px;
  }

  :deep(blockquote) {
    margin: 0 0 10px;
    padding: 8px 12px;
    border-left: 3px solid var(--pf-primary);
    border-radius: 6px;
    background: var(--pf-surface);
  }

  :deep(hr) {
    margin: 14px 0;
    border: 0;
    border-top: 1px solid var(--pf-border);
  }

  :deep(img) {
    display: block;
    max-width: 100%;
    height: auto;
    margin: 10px 0;
    border: 1px solid var(--pf-border);
    border-radius: 8px;
  }

  :deep(code),
  :deep(pre) {
    font-family: ui-monospace, Consolas, monospace;
    font-size: 12.5px;
  }

  :deep(pre) {
    margin: 0 0 10px;
    padding: 10px 12px;
    border-radius: 8px;
    background: var(--pf-surface);
    white-space: pre-wrap;
  }
}

.pf-mailing-detail__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pf-mailing-detail__attachment {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface-2);

  > div {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  strong {
    font-size: 13px;
    font-weight: 600;
    line-height: 1.35;
  }

  span {
    font-size: 11.5px;
  }
}

.pf-mailing-detail__recipient-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 10px;
}

.pf-mailing-detail__recipient-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface-2);
  min-width: 0;
}

.pf-mailing-detail__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--pf-primary) 12%, var(--pf-surface));
  color: var(--pf-primary);
  font-size: 15px;
  font-weight: 700;
}

.pf-mailing-detail__recipient-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 auto;
  min-width: 0;

  strong {
    font-size: 13px;
    font-weight: 650;
    line-height: 1.35;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    font-size: 11.5px;
    color: var(--pf-text-3);
    overflow-wrap: anywhere;
  }
}

.pf-mailing-detail__recipient-email {
  font-size: 12px;
  color: var(--pf-primary);
  text-decoration: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &:hover {
    text-decoration: underline;
  }
}

.pf-mailing-detail__recipient-error {
  color: var(--pf-red) !important;
}

.pf-mailing-detail__recipient-status {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
  flex: 0 0 auto;
}

.pf-mailing-detail__logs {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
}

.pf-mailing-detail__log {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--pf-surface-2);
  border: 1px solid var(--pf-border);
}

@media (max-width: 560px) {
  .pf-mailing-detail {
    padding: 16px;
  }

  .pf-mailing-detail__meta {
    grid-template-columns: 1fr;
  }

  .pf-mailing-detail__attachment {
    flex-direction: column;
    align-items: flex-start;
  }

  .pf-mailing-detail__recipient-list {
    grid-template-columns: 1fr;
  }

  .pf-mailing-detail__recipient-card {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .pf-mailing-detail__recipient-status {
    align-items: flex-start;
    margin-left: 50px;
  }
}
</style>
