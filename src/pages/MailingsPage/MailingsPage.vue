<script setup lang="ts">
import { computed, ref } from 'vue';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import type { TableColumnsType } from 'ant-design-vue';
import { MailOutlined, PlusOutlined, ReloadOutlined } from '@ant-design/icons-vue';

import { fetchMailings, getErrorMessage } from '@/shared/api';
import type { MailingDetailResponse, MailingResponse } from '@/shared/api/types';
import { formatDateTime } from '@/shared/lib/format';
import { mailingStatusColor, mailingStatusLabel } from '@/shared/lib/mailings';
import EmptyState from '@/shared/ui/EmptyState.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';
import TableSkeleton from '@/shared/ui/TableSkeleton.vue';
import MailingDetailDrawer from '@/widgets/MailingDetailDrawer/MailingDetailDrawer.vue';
import MailingFormModal from '@/widgets/MailingFormModal/MailingFormModal.vue';

const PAGE_SIZE = 20;

const queryClient = useQueryClient();
const page = ref(1);
const formOpen = ref(false);
const editingMailing = ref<MailingDetailResponse | null>(null);
const detailOpen = ref(false);
const selectedMailingId = ref<number | null>(null);

const query = useQuery({
  queryKey: computed(() => ['mailings', { page: page.value }]),
  queryFn: () =>
    fetchMailings({
      limit: PAGE_SIZE,
      offset: (page.value - 1) * PAGE_SIZE,
    }),
});

const mailings = computed<MailingResponse[]>(() => query.data.value?.items ?? []);
const total = computed(() => query.data.value?.total ?? 0);
const initialLoading = computed(() => query.isPending.value && mailings.value.length === 0);

const columns: TableColumnsType<MailingResponse> = [
  { title: 'ID', key: 'id', width: 70 },
  { title: 'Рассылка', key: 'title', width: 300 },
  { title: 'Статус', key: 'status', width: 160 },
  { title: 'Получатели', key: 'recipients', width: 130 },
  { title: 'Товары', key: 'items', width: 90, align: 'center' },
  { title: 'Автор', key: 'author', width: 110 },
  { title: 'Создана', key: 'created_at', width: 170 },
];

function openCreate(): void {
  editingMailing.value = null;
  formOpen.value = true;
}

function openDetail(mailing: MailingResponse): void {
  selectedMailingId.value = mailing.id;
  detailOpen.value = true;
}

function onEdit(mailing: MailingDetailResponse): void {
  detailOpen.value = false;
  editingMailing.value = mailing;
  formOpen.value = true;
}

async function onSaved(saved: MailingDetailResponse): Promise<void> {
  await queryClient.invalidateQueries({ queryKey: ['mailings'] });
  await queryClient.invalidateQueries({ queryKey: ['mailing', saved.id] });
  if (saved.status === 'draft' && detailOpen.value) {
    selectedMailingId.value = saved.id;
  }
}

function onDeleted(): void {
  selectedMailingId.value = null;
}

function onPageChange(nextPage: number): void {
  page.value = nextPage;
}

function customRow(record: MailingResponse) {
  return {
    onClick: () => openDetail(record),
    class: 'pf-row-clickable',
  };
}
</script>

<template>
  <div class="pf-page">
    <PageHeader
      eyebrow="Рассылки"
      title="Рассылки"
      subtitle="История рассылок: получатели из Битрикс24 (mock), товары и результаты отправки"
    >
      <template #actions>
        <a-button :loading="query.isFetching.value" @click="query.refetch()">
          <template #icon><ReloadOutlined /></template>
          Обновить
        </a-button>
        <a-button type="primary" @click="openCreate">
          <template #icon><PlusOutlined /></template>
          Создать рассылку
        </a-button>
      </template>
    </PageHeader>

    <div v-if="initialLoading" class="pf-card">
      <TableSkeleton :rows="5" />
    </div>

    <div v-else-if="query.isError.value && mailings.length === 0" class="pf-card">
      <ErrorState
        title="Не удалось загрузить рассылки"
        :description="getErrorMessage(query.error.value)"
        @retry="query.refetch()"
      />
    </div>

    <div v-else class="pf-mailings pf-card">
      <a-spin :spinning="query.isFetching.value">
        <a-table
          v-if="mailings.length > 0"
          :columns="columns"
          :data-source="mailings"
          :pagination="false"
          :custom-row="customRow"
          row-key="id"
          :scroll="{ x: 1050 }"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'id'">
              <span class="pf-mono pf-mailings__id">#{{ record.id }}</span>
            </template>
            <template v-else-if="column.key === 'title'">
              <div class="pf-mailings__title">
                <span class="pf-mailings__icon"><MailOutlined /></span>
                <div>
                  <strong>{{ record.title }}</strong>
                  <span>{{ record.subject }}</span>
                </div>
              </div>
            </template>
            <template v-else-if="column.key === 'status'">
              <a-tag :color="mailingStatusColor(record.status)">
                {{ mailingStatusLabel(record.status) }}
              </a-tag>
            </template>
            <template v-else-if="column.key === 'recipients'">
              <span>{{ record.sent_count }} / {{ record.recipients_count }}</span>
            </template>
            <template v-else-if="column.key === 'items'">
              <span>{{ record.items_count }}</span>
            </template>
            <template v-else-if="column.key === 'author'">
              <span>{{ record.created_by ?? '—' }}</span>
            </template>
            <template v-else-if="column.key === 'created_at'">
              <span class="pf-mailings__date">{{ formatDateTime(record.created_at) }}</span>
            </template>
          </template>
        </a-table>

        <EmptyState
          v-else
          title="Рассылок пока нет"
          description="Создайте первую рассылку: выберите получателей из Битрикс24 (mock) и добавьте товары."
        >
          <a-button type="primary" @click="openCreate">Создать рассылку</a-button>
        </EmptyState>
      </a-spin>

      <div v-if="total > PAGE_SIZE" class="pf-mailings__footer">
        <span class="pf-muted">Всего рассылок: {{ total }}</span>
        <a-pagination
          :current="page"
          :page-size="PAGE_SIZE"
          :total="total"
          :show-size-changer="false"
          @change="onPageChange"
        />
      </div>
    </div>

    <MailingFormModal
      v-model:open="formOpen"
      :mailing="editingMailing"
      @saved="onSaved"
    />

    <MailingDetailDrawer
      v-model:open="detailOpen"
      :mailing-id="selectedMailingId"
      @edit="onEdit"
      @deleted="onDeleted"
    />
  </div>
</template>

<style scoped lang="scss">
.pf-mailings {
  overflow: hidden;
}

.pf-mailings :deep(.ant-spin-nested-loading),
.pf-mailings :deep(.ant-spin-container) {
  min-height: 120px;
}

.pf-mailings__id {
  font-size: 12px;
  color: var(--pf-text-3);
}

.pf-mailings__title {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;

  strong {
    display: block;
    font-size: 13.5px;
    font-weight: 650;
    line-height: 1.35;
  }

  span:not(.pf-mailings__icon) {
    display: block;
    font-size: 12px;
    color: var(--pf-text-2);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 260px;
  }
}

.pf-mailings__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  font-size: 15px;
  color: var(--pf-primary);
  background: var(--pf-primary-soft);
}

.pf-mailings__date {
  font-size: 12.5px;
  color: var(--pf-text-2);
  white-space: nowrap;
}

.pf-mailings__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  border-top: 1px solid var(--pf-border);
  flex-wrap: wrap;
}
</style>
