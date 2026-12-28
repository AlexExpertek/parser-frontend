<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import {
  ArrowLeftOutlined,
  BankOutlined,
  CalendarOutlined,
  DeleteOutlined,
  EditOutlined,
  ExportOutlined,
  MailOutlined,
  ReloadOutlined,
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
import EmptyState from '@/shared/ui/EmptyState.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';
import MailingFormModal from '@/widgets/MailingFormModal/MailingFormModal.vue';

const route = useRoute();
const router = useRouter();
const queryClient = useQueryClient();

const mailingId = computed(() => {
  const parsed = Number(route.params.id);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : null;
});

const query = useQuery({
  queryKey: computed(() => ['mailing', mailingId.value]),
  queryFn: () => fetchMailing(mailingId.value as number),
  enabled: computed(() => mailingId.value !== null),
});

const mailing = computed(() => query.data.value ?? null);
const isLoading = computed(() => query.isPending.value && !mailing.value);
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
        <a-button :loading="query.isFetching.value" @click="query.refetch()">
          <template #icon><ReloadOutlined /></template>
          Обновить
        </a-button>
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
          <span class="pf-mailing-detail__eyebrow">Тема письма</span>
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
          <BankOutlined />
          <strong>{{ mailing.companies_count }}</strong>
          <span>компаний</span>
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

      <section v-if="mailing.items.length > 0" class="pf-mailing-detail__section">
        <h3>Товары в рассылке ({{ mailing.items.length }})</h3>
        <div class="pf-mailing-detail__list">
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
      </section>

      <section v-if="mailing.companies.length > 0" class="pf-mailing-detail__section">
        <h3>Компании в рассылке ({{ mailing.companies.length }})</h3>
        <div class="pf-mailing-detail__list">
          <div
            v-for="company in mailing.companies"
            :key="company.id"
            class="pf-mailing-detail__item"
          >
            <div>
              <strong>{{ company.name }}</strong>
              <span class="pf-muted">
                {{ company.inn ? `ИНН ${company.inn}` : 'ИНН не указан' }}
                <template v-if="company.region"> · {{ company.region }}</template>
              </span>
              <small v-if="company.emails.length || company.phones.length" class="pf-muted">
                {{ [...company.emails, ...company.phones].slice(0, 4).join(', ') }}
              </small>
            </div>
            <a
              v-if="company.website"
              :href="company.website"
              target="_blank"
              rel="noopener noreferrer"
              class="pf-mailing-detail__link"
            >
              Сайт <ExportOutlined />
            </a>
          </div>
        </div>
      </section>

      <section
        v-if="mailing.items.length === 0 && mailing.companies.length === 0"
        class="pf-mailing-detail__section"
      >
        <h3>Контент</h3>
        <span class="pf-muted">Товары и компании не выбраны — текстовая рассылка</span>
      </section>

      <section v-if="mailing.attachments.length > 0" class="pf-mailing-detail__section">
        <h3>Вложения ({{ mailing.attachments.length }})</h3>
        <div class="pf-mailing-detail__list">
          <div
            v-for="attachment in mailing.attachments"
            :key="attachment.id"
            class="pf-mailing-detail__recipient"
          >
            <div>
              <strong>{{ attachment.filename }}</strong>
              <span class="pf-muted">{{ Math.max(1, Math.round(attachment.size / 1024)) }} КБ</span>
            </div>
          </div>
        </div>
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

.pf-mailing-detail__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.pf-mailing-detail__stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 14px 10px;
  border-radius: 12px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface-2);
  text-align: center;

  :deep(.anticon) {
    font-size: 16px;
    color: var(--pf-primary);
  }

  strong {
    font-size: 16px;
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
  .pf-mailing-detail {
    padding: 16px;
  }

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
