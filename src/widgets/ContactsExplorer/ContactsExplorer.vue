<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import type { TableColumnsType } from 'ant-design-vue';
import {
  DownloadOutlined,
  LinkOutlined,
  MailOutlined,
  PhoneOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons-vue';

import {
  downloadContactsExport,
  fetchContacts,
  fetchIndustries,
  getErrorMessage,
} from '@/shared/api';
import type { ContactResponse, ExportFormat } from '@/shared/api/types';
import {
  CONTACT_SOURCE_OPTIONS,
  contactSourceColor,
  contactSourceLabel,
} from '@/shared/lib/contacts';
import { formatDateTime } from '@/shared/lib/format';
import { flattenIndustryOptions } from '@/shared/lib/industries';
import EmptyState from '@/shared/ui/EmptyState.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import TableSkeleton from '@/shared/ui/TableSkeleton.vue';
import MailingFormModal from '@/widgets/MailingFormModal/MailingFormModal.vue';

const PAGE_SIZE = 20;

const props = defineProps<{
  runId: number;
}>();

const queryClient = useQueryClient();
const mailingOpen = ref(false);
const page = ref(1);
const searchInput = ref('');
const appliedSearch = ref('');
const sourceType = ref<string | undefined>(undefined);
const industryId = ref<number | undefined>(undefined);
const emailOnly = ref(false);
const exporting = ref<ExportFormat | null>(null);
let searchTimer: ReturnType<typeof setTimeout> | undefined;

watch(searchInput, (value) => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    appliedSearch.value = value.trim();
  }, 320);
});

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer);
});

watch([appliedSearch, sourceType, industryId, emailOnly], () => {
  page.value = 1;
});

watch(
  () => props.runId,
  () => {
    page.value = 1;
    searchInput.value = '';
    appliedSearch.value = '';
    sourceType.value = undefined;
    industryId.value = undefined;
    emailOnly.value = false;
  },
);

const industriesQuery = useQuery({
  queryKey: ['industries'],
  queryFn: fetchIndustries,
  staleTime: 5 * 60 * 1000,
});

const industryOptions = computed(() =>
  flattenIndustryOptions(industriesQuery.data.value ?? []).map((option) => ({
    value: option.value,
    label: option.label,
  })),
);

const query = useQuery({
  queryKey: computed(() => [
    'contacts',
    {
      runId: props.runId,
      q: appliedSearch.value,
      sourceType: sourceType.value ?? null,
      industryId: industryId.value ?? null,
      emailOnly: emailOnly.value,
      page: page.value,
    },
  ]),
  queryFn: () =>
    fetchContacts({
      run_id: props.runId,
      q: appliedSearch.value || undefined,
      source_type: sourceType.value || undefined,
      industry_id: industryId.value || undefined,
      email_only: emailOnly.value ? true : undefined,
      limit: PAGE_SIZE,
      offset: (page.value - 1) * PAGE_SIZE,
    }),
});

const summaryQuery = useQuery({
  queryKey: computed(() => ['contacts-summary', props.runId]),
  queryFn: async () => {
    const contacts = await fetchContacts({ run_id: props.runId, limit: 1 });
    return { contacts: contacts.total };
  },
});

const contacts = computed(() => query.data.value?.items ?? []);
const total = computed(() => query.data.value?.total ?? 0);
const contactsTotal = computed(() => summaryQuery.data.value?.contacts ?? 0);
const initialLoading = computed(() => query.isPending.value && contacts.value.length === 0);
const hasError = computed(() => query.isError.value);
const pageError = computed(() => getErrorMessage(query.error.value));

const columns: TableColumnsType<ContactResponse> = [
  { title: 'E-mail', key: 'email', width: 230 },
  { title: 'Телефон', key: 'phone', width: 160 },
  { title: 'Компания', key: 'company', width: 200 },
  { title: 'Источник', key: 'source_type', width: 120 },
  { title: 'Сферы', key: 'industries', width: 240 },
  { title: 'Где найден', key: 'context', width: 300 },
  { title: 'Дата', key: 'created_at', width: 180 },
];

const onPageChange = (next: number): void => {
  page.value = next;
};

const refresh = (): void => {
  void query.refetch();
  void summaryQuery.refetch();
};

const exportContacts = async (format: ExportFormat): Promise<void> => {
  if (exporting.value) return;
  exporting.value = format;
  try {
    await downloadContactsExport(
      {
        run_id: props.runId,
        q: appliedSearch.value || undefined,
        source_type: sourceType.value || undefined,
        email_only: emailOnly.value ? true : undefined,
        industry_id: industryId.value || undefined,
      },
      format,
    );
    message.success(`Экспорт ${format.toUpperCase()} сформирован`);
  } catch (error) {
    message.error(getErrorMessage(error));
  } finally {
    exporting.value = null;
  }
};

const onMailingSaved = async (): Promise<void> => {
  await queryClient.invalidateQueries({ queryKey: ['mailings'] });
};

defineExpose({ refresh });
</script>

<template>
  <div class="pf-contacts">
    <div class="pf-contacts__summary">
      <span class="pf-contacts__summary-item">
        Контактов: <strong>{{ contactsTotal }}</strong>
      </span>
    </div>

    <div class="pf-contacts__toolbar">
      <a-input
        v-model:value="searchInput"
        allow-clear
        placeholder="Поиск по e-mail, домену, компании"
        class="pf-contacts__search"
      >
        <template #prefix><SearchOutlined /></template>
      </a-input>
      <a-select
        v-model:value="sourceType"
        allow-clear
        placeholder="Источник"
        class="pf-contacts__source"
        :options="CONTACT_SOURCE_OPTIONS"
      />
      <a-select
        v-model:value="industryId"
        allow-clear
        show-search
        option-filter-prop="label"
        placeholder="Сфера"
        class="pf-contacts__industry"
        :options="industryOptions"
      />
      <a-checkbox v-model:checked="emailOnly">Только e-mail</a-checkbox>
      <a-button size="large" :loading="query.isFetching.value" @click="refresh">
        <template #icon><ReloadOutlined /></template>
        Обновить
      </a-button>
      <a-button
        size="large"
        :loading="exporting === 'csv'"
        :disabled="exporting !== null || total === 0"
        @click="exportContacts('csv')"
      >
        <template #icon><DownloadOutlined /></template>
        CSV
      </a-button>
      <a-button
        size="large"
        :loading="exporting === 'xlsx'"
        :disabled="exporting !== null || total === 0"
        @click="exportContacts('xlsx')"
      >
        <template #icon><DownloadOutlined /></template>
        XLSX
      </a-button>
      <a-button
        type="primary"
        size="large"
        :disabled="contactsTotal === 0"
        @click="mailingOpen = true"
      >
        <template #icon><MailOutlined /></template>
        Создать рассылку
      </a-button>
    </div>

    <a-alert
      v-if="industriesQuery.isError.value"
      type="warning"
      show-icon
      message="Не удалось загрузить сферы"
    />

    <div v-if="initialLoading" class="pf-card">
      <TableSkeleton :rows="5" />
    </div>

    <div v-else-if="hasError && contacts.length === 0" class="pf-card">
      <ErrorState
        title="Не удалось загрузить контакты"
        :description="pageError"
        @retry="query.refetch()"
      />
    </div>

    <div v-else class="pf-contacts__card pf-card">
      <a-spin :spinning="query.isFetching.value">
        <a-table
          v-if="contacts.length > 0"
          :columns="columns"
          :data-source="contacts"
          :pagination="false"
          row-key="id"
          table-layout="fixed"
          :scroll="{ x: 1430 }"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'email'">
              <a
                v-if="record.email"
                class="pf-contacts__email"
                :href="`mailto:${record.email}`"
                :title="record.email"
              >
                <MailOutlined />
                <span>{{ record.email }}</span>
              </a>
              <span v-else class="pf-muted">—</span>
            </template>
            <template v-else-if="column.key === 'phone'">
              <span v-if="record.phone" class="pf-contacts__phone">
                <PhoneOutlined /> {{ record.phone }}
              </span>
              <span v-else class="pf-muted">—</span>
            </template>
            <template v-else-if="column.key === 'company'">
              <span>{{ record.company_name ?? '—' }}</span>
            </template>
            <template v-else-if="column.key === 'source_type'">
              <a-tag :color="contactSourceColor(record.source_type)">
                {{ contactSourceLabel(record.source_type) }}
              </a-tag>
            </template>
            <template v-else-if="column.key === 'industries'">
              <div v-if="record.industries.length > 0" class="pf-contacts__industries">
                <a-tag v-for="industry in record.industries" :key="industry.id">
                  {{ industry.name }}
                </a-tag>
              </div>
              <span v-else class="pf-muted">—</span>
            </template>
            <template v-else-if="column.key === 'context'">
              <div class="pf-contacts__context">
                <span>{{ record.context_name ?? '—' }}</span>
                <a
                  v-if="record.source_url"
                  class="pf-contacts__link"
                  :href="record.source_url"
                  target="_blank"
                  rel="noopener noreferrer"
                  :title="record.source_url"
                >
                  {{ record.source_url }} <LinkOutlined />
                </a>
              </div>
            </template>
            <template v-else-if="column.key === 'created_at'">
              <span class="pf-contacts__date">{{ formatDateTime(record.created_at) }}</span>
            </template>
          </template>
        </a-table>
        <EmptyState
          v-else
          title="Контакты не найдены"
          description="После завершения задачи здесь появятся найденные e-mail и телефоны или измените фильтры."
        />
      </a-spin>
      <div v-if="total > PAGE_SIZE" class="pf-contacts__footer">
        <span class="pf-muted">Всего контактов: {{ total }}</span>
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
      v-model:open="mailingOpen"
      :mailing="null"
      :run-id="props.runId"
      @saved="onMailingSaved"
    />
  </div>
</template>

<style scoped lang="scss">
.pf-contacts {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pf-contacts__summary {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--pf-text-2);

  strong {
    font-size: 15px;
    color: var(--pf-text);
  }
}

.pf-contacts__toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.pf-contacts__search {
  width: 320px;
  max-width: 100%;
}

.pf-contacts__source {
  width: 180px;
}

.pf-contacts__industry {
  width: 240px;
}

.pf-contacts__industries {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  max-width: 100%;
  min-width: 0;

  :deep(.ant-tag) {
    max-width: 100%;
    height: auto;
    margin: 0;
    padding: 2px 8px;
    line-height: 1.35;
    text-align: left;
    white-space: normal;
    overflow-wrap: anywhere;
  }
}

.pf-contacts__card {
  padding: 14px;
}

.pf-contacts :deep(.ant-table-thead > tr > th) {
  white-space: nowrap;
}

.pf-contacts :deep(.ant-table-tbody > tr > td) {
  overflow: hidden;
  overflow-wrap: anywhere;
}

.pf-contacts__email {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  font-family: var(--pf-font-mono, monospace);
  font-size: 12.5px;
  color: var(--pf-primary);

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  :deep(.anticon) {
    flex: 0 0 auto;
  }
}

.pf-contacts__phone {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

.pf-contacts__date {
  white-space: nowrap;
}

.pf-contacts__context {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.pf-contacts__link {
  max-width: 100%;
  overflow: hidden;
  font-size: 11.5px;
  color: var(--pf-text-2);
  text-overflow: ellipsis;
  white-space: nowrap;

  &:hover {
    color: var(--pf-primary);
  }
}

.pf-contacts__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 14px;
}
</style>
