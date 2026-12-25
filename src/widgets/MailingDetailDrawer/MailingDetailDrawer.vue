<script setup lang="ts">
import { computed, ref } from 'vue';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import {
  CalendarOutlined,
  DeleteOutlined,
  EditOutlined,
  ExportOutlined,
  MailOutlined,
  ShoppingOutlined,
  TeamOutlined,
} from '@ant-design/icons-vue';

import { deleteMailing, fetchMailing, getErrorMessage } from '@/shared/api';
import type { MailingDetailResponse } from '@/shared/api/types';
import { formatDateTime } from '@/shared/lib/format';
import {
  mailingStatusColor,
  mailingStatusLabel,
  recipientStatusLabel,
} from '@/shared/lib/mailings';
import ContentSkeleton from '@/shared/ui/ContentSkeleton.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';

const props = defineProps<{
  open: boolean;
  mailingId: number | null;
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
  edit: [mailing: MailingDetailResponse];
  deleted: [mailingId: number];
}>();

const queryClient = useQueryClient();
const deleting = ref(false);

const query = useQuery({
  queryKey: computed(() => ['mailing', props.mailingId]),
  queryFn: () => fetchMailing(props.mailingId as number),
  enabled: computed(() => props.open && props.mailingId !== null),
});

const mailing = computed(() => query.data.value ?? null);
const isLoading = computed(() => query.isPending.value && !mailing.value);

async function remove(): Promise<void> {
  if (!mailing.value || deleting.value) return;
  const id = mailing.value.id;
  deleting.value = true;
  try {
    await deleteMailing(id);
    message.success('Черновик удалён');
    await queryClient.invalidateQueries({ queryKey: ['mailings'] });
    emit('deleted', id);
    emit('update:open', false);
  } catch (error) {
    message.error(getErrorMessage(error));
  } finally {
    deleting.value = false;
  }
}

function edit(): void {
  if (mailing.value) emit('edit', mailing.value);
}

function close(): void {
  emit('update:open', false);
}
</script>

<template>
  <a-drawer
    :open="open"
    :title="mailing ? mailing.title : 'Рассылка'"
    width="min(720px, 100vw)"
    :destroy-on-close="true"
    @close="close"
  >
    <ContentSkeleton v-if="isLoading" />
    <ErrorState
      v-else-if="query.isError.value"
      title="Не удалось загрузить рассылку"
      :description="getErrorMessage(query.error.value)"
      @retry="query.refetch()"
    />
    <div v-else-if="mailing" class="pf-mailing-detail">
      <div class="pf-mailing-detail__head">
        <div class="pf-mailing-detail__subject">
          <span class="pf-mailing-detail__eyebrow">Тема письма</span>
          <strong>{{ mailing.subject }}</strong>
        </div>
        <a-tag :color="mailingStatusColor(mailing.status)">
          {{ mailingStatusLabel(mailing.status) }}
        </a-tag>
      </div>

      <div v-if="mailing.status === 'draft'" class="pf-mailing-detail__actions">
        <a-button type="primary" :disabled="deleting" @click="edit">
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

      <div class="pf-mailing-detail__stats">
        <div class="pf-mailing-detail__stat">
          <TeamOutlined />
          <strong>{{ mailing.sent_count }} / {{ mailing.recipients_count }}</strong>
          <span>получателей</span>
        </div>
        <div class="pf-mailing-detail__stat">
          <ShoppingOutlined />
          <strong>{{ mailing.items_count }}</strong>
          <span>товаров</span>
        </div>
        <div class="pf-mailing-detail__stat">
          <MailOutlined />
          <strong>{{ mailing.error_count }}</strong>
          <span>ошибок</span>
        </div>
      </div>

      <section v-if="mailing.body" class="pf-mailing-detail__section">
        <h3>Текст письма</h3>
        <div class="pf-mailing-detail__body">{{ mailing.body }}</div>
      </section>

      <section class="pf-mailing-detail__section">
        <h3>Товары в рассылке ({{ mailing.items.length }})</h3>
        <div v-if="mailing.items.length > 0" class="pf-mailing-detail__list">
          <div v-for="item in mailing.items" :key="item.id" class="pf-mailing-detail__item">
            <div>
              <strong>{{ item.name ?? 'Без названия' }}</strong>
              <span class="pf-muted">
                {{ item.article ? `Артикул: ${item.article}` : 'Артикул не указан' }}
              </span>
            </div>
            <a
              v-if="item.url"
              :href="item.url"
              target="_blank"
              rel="noopener noreferrer"
              class="pf-mailing-detail__link"
            >
              Открыть <ExportOutlined />
            </a>
          </div>
        </div>
        <span v-else class="pf-muted">Товары не выбраны</span>
      </section>

      <section class="pf-mailing-detail__section">
        <h3>Получатели ({{ mailing.recipients.length }})</h3>
        <div v-if="mailing.recipients.length > 0" class="pf-mailing-detail__list">
          <div
            v-for="recipient in mailing.recipients"
            :key="recipient.id"
            class="pf-mailing-detail__recipient"
          >
            <div>
              <strong>{{ recipient.name }}</strong>
              <span class="pf-muted">{{ recipient.email }}</span>
              <small v-if="recipient.department">{{ recipient.department }}</small>
            </div>
            <div class="pf-mailing-detail__recipient-status">
              <a-tag :color="recipient.status === 'sent' ? 'green' : 'default'">
                {{ recipientStatusLabel(recipient.status) }}
              </a-tag>
              <small v-if="recipient.sent_at">{{ formatDateTime(recipient.sent_at) }}</small>
            </div>
          </div>
        </div>
        <span v-else class="pf-muted">Получатели не выбраны</span>
      </section>

      <section v-if="mailing.logs.length > 0" class="pf-mailing-detail__section">
        <h3><CalendarOutlined /> Логи</h3>
        <div class="pf-mailing-detail__logs">
          <div v-for="log in mailing.logs" :key="log.id" class="pf-mailing-detail__log">
            <span class="pf-muted">{{ formatDateTime(log.created_at) }}</span>
            <span>{{ log.message }}</span>
          </div>
        </div>
      </section>
    </div>
  </a-drawer>
</template>

<style scoped lang="scss">
.pf-mailing-detail {
  display: flex;
  flex-direction: column;
  gap: 18px;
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
    font-size: 16px;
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

.pf-mailing-detail__actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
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

.pf-mailing-detail__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.pf-mailing-detail__stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 12px 10px;
  border-radius: 12px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface-2);
  text-align: center;

  :deep(.anticon) {
    font-size: 16px;
    color: var(--pf-primary);
  }

  strong {
    font-size: 15px;
    font-weight: 700;
  }

  span {
    font-size: 11.5px;
    color: var(--pf-text-3);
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

.pf-mailing-detail__body {
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface-2);
  font-size: 13px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
}

.pf-mailing-detail__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pf-mailing-detail__item,
.pf-mailing-detail__recipient {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface-2);

  > div:first-child {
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

  span,
  small {
    font-size: 11.5px;
  }
}

.pf-mailing-detail__recipient-status {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
  flex: 0 0 auto;
}

.pf-mailing-detail__link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  white-space: nowrap;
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
  .pf-mailing-detail__meta,
  .pf-mailing-detail__stats {
    grid-template-columns: 1fr;
  }

  .pf-mailing-detail__item,
  .pf-mailing-detail__recipient {
    flex-direction: column;
    align-items: flex-start;
  }

  .pf-mailing-detail__recipient-status {
    align-items: flex-start;
  }
}
</style>
