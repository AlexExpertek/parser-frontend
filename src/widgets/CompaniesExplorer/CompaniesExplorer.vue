<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import type { TableColumnsType } from 'ant-design-vue';
import {
  BankOutlined,
  CheckCircleOutlined,
  ExportOutlined,
  GlobalOutlined,
  MailOutlined,
  PhoneOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons-vue';

import {
  createCompanySource,
  enrichCompany,
  fetchCompanies,
  getErrorMessage,
} from '@/shared/api';
import type { CompanyResponse } from '@/shared/api/types';
import { formatDateTime } from '@/shared/lib/format';
import EmptyState from '@/shared/ui/EmptyState.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import TableSkeleton from '@/shared/ui/TableSkeleton.vue';

const PAGE_SIZE = 20;

const props = defineProps<{
  runId?: number;
}>();

const router = useRouter();
const queryClient = useQueryClient();

const page = ref(1);
const searchInput = ref('');
const appliedSearch = ref('');
const withWebsite = ref(false);
let searchTimer: ReturnType<typeof setTimeout> | undefined;

watch(searchInput, (value) => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    appliedSearch.value = value.trim();
    page.value = 1;
  }, 320);
});

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer);
});

watch(withWebsite, () => {
  page.value = 1;
});

watch(
  () => props.runId,
  () => {
    page.value = 1;
    searchInput.value = '';
    appliedSearch.value = '';
    withWebsite.value = false;
  },
);

const query = useQuery({
  queryKey: computed(() => [
    'companies',
    {
      runId: props.runId ?? null,
      q: appliedSearch.value,
      withWebsite: withWebsite.value,
      page: page.value,
    },
  ]),
  queryFn: () =>
    fetchCompanies({
      run_id: props.runId,
      q: appliedSearch.value || undefined,
      has_website: withWebsite.value ? true : undefined,
      limit: PAGE_SIZE,
      offset: (page.value - 1) * PAGE_SIZE,
    }),
});

const companies = computed(() => query.data.value?.items ?? []);
const total = computed(() => query.data.value?.total ?? 0);
const initialLoading = computed(() => query.isPending.value && companies.value.length === 0);
const hasError = computed(() => query.isError.value);
const pageError = computed(() => getErrorMessage(query.error.value));

const columns: TableColumnsType<CompanyResponse> = [
  { title: 'Компания', key: 'name', width: 280 },
  { title: 'ОКВЭД', key: 'okved', width: 110 },
  { title: 'Регион', key: 'region', width: 150 },
  { title: 'Сайт', key: 'website', width: 210 },
  { title: 'Контакты', key: 'contacts', width: 170 },
  { title: 'Статус', key: 'status', width: 140 },
  { title: '', key: 'action', width: 100, align: 'right' },
];

const selected = ref<CompanyResponse | null>(null);
const drawerOpen = ref(false);
const enriching = ref(false);
const sourceCreating = ref(false);

const openCompany = (company: CompanyResponse): void => {
  selected.value = company;
  drawerOpen.value = true;
};

const customRow = (record: CompanyResponse) => {
  return {
    onClick: () => openCompany(record),
    class: 'pf-row-clickable',
  };
};

const onPageChange = (next: number): void => {
  page.value = next;
};

const refresh = (): void => {
  void query.refetch();
};

const enrichSelected = async (): Promise<void> => {
  if (!selected.value || enriching.value) return;
  enriching.value = true;
  try {
    const updated = await enrichCompany(selected.value.id);
    selected.value = updated;
    message.success('Контакты загружены из Чекко');
    await queryClient.invalidateQueries({ queryKey: ['companies'] });
  } catch (error) {
    message.error(getErrorMessage(error));
  } finally {
    enriching.value = false;
  }
};

const createSource = async (): Promise<void> => {
  if (!selected.value || sourceCreating.value) return;
  sourceCreating.value = true;
  try {
    const source = await createCompanySource(selected.value.id);
    selected.value = { ...selected.value, source_id: source.id };
    message.success(`Источник «${source.name}» создан`);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['companies'] }),
      queryClient.invalidateQueries({ queryKey: ['sources'] }),
    ]);
  } catch (error) {
    message.error(getErrorMessage(error));
  } finally {
    sourceCreating.value = false;
  }
};

const openSources = (): void => {
  void router.push({ name: 'sources' });
};

const providerLabel = (provider: string): string => {
  if (provider === 'checko') return 'Чекко';
  if (provider === 'productcenter') return 'ProductCenter';
  if (provider === 'proizvoditel_rf') return 'Производитель.рф';
  if (provider === 'google') return 'Google';
  return provider;
};

defineExpose({ refresh });
</script>

<template>
  <div class="pf-companies">
    <div class="pf-companies__toolbar">
      <a-input
        v-model:value="searchInput"
        allow-clear
        placeholder="Поиск: название, ИНН или сайт"
        class="pf-companies__search"
      >
        <template #prefix><SearchOutlined /></template>
      </a-input>
      <a-checkbox v-model:checked="withWebsite">Только с сайтом</a-checkbox>
      <a-button size="large" :loading="query.isFetching.value" @click="refresh">
        <template #icon><ReloadOutlined /></template>
        Обновить
      </a-button>
    </div>

    <div v-if="initialLoading" class="pf-card">
      <TableSkeleton :rows="5" />
    </div>

    <div v-else-if="hasError && companies.length === 0" class="pf-card">
      <ErrorState
        title="Не удалось загрузить компании"
        :description="pageError"
        @retry="query.refetch()"
      />
    </div>

    <div v-else class="pf-companies__card pf-card">
      <a-spin :spinning="query.isFetching.value">
        <a-table
          v-if="companies.length > 0"
          :columns="columns"
          :data-source="companies"
          :pagination="false"
          :custom-row="customRow"
          row-key="id"
          :scroll="{ x: 1050 }"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'name'">
              <div class="pf-companies__name">
                <span class="pf-companies__name-icon"><BankOutlined /></span>
                <div>
                  <strong>{{ record.name }}</strong>
                  <span class="pf-mono">
                    {{ record.inn ? `ИНН ${record.inn}` : 'ИНН не указан' }}
                  </span>
                </div>
              </div>
            </template>
            <template v-else-if="column.key === 'okved'">
              <span class="pf-mono">{{ record.okved_main ?? record.okved_codes[0] ?? '—' }}</span>
              <span v-if="record.okved_codes.length > 1" class="pf-companies__more">
                +{{ record.okved_codes.length - 1 }}
              </span>
            </template>
            <template v-else-if="column.key === 'region'">
              <span>{{ record.region ?? record.region_code ?? '—' }}</span>
              <span v-if="record.city" class="pf-companies__sub">{{ record.city }}</span>
            </template>
            <template v-else-if="column.key === 'website'">
              <a
                v-if="record.website"
                class="pf-companies__link"
                :href="record.website"
                target="_blank"
                rel="noopener noreferrer"
                @click.stop
              >
                {{ record.website_domain ?? record.website }} <ExportOutlined />
              </a>
              <span v-else class="pf-muted">не загружен</span>
            </template>
            <template v-else-if="column.key === 'contacts'">
              <span v-if="record.emails.length || record.phones.length" class="pf-companies__contacts">
                <span v-if="record.emails.length"><MailOutlined /> {{ record.emails.length }}</span>
                <span v-if="record.phones.length"><PhoneOutlined /> {{ record.phones.length }}</span>
              </span>
              <span v-else class="pf-muted">нет данных</span>
            </template>
            <template v-else-if="column.key === 'status'">
              <span class="pf-companies__status">{{ record.status ?? '—' }}</span>
            </template>
            <template v-else-if="column.key === 'action'">
              <span class="pf-companies__open">Подробнее</span>
            </template>
          </template>
        </a-table>
        <EmptyState
          v-else
          title="Компании не найдены"
          description="Запустите задачу «Найти компании» на странице «Задачи» или измените фильтры."
        />
      </a-spin>
      <div v-if="total > PAGE_SIZE" class="pf-companies__footer">
        <span class="pf-muted">Всего компаний: {{ total }}</span>
        <a-pagination
          :current="page"
          :page-size="PAGE_SIZE"
          :total="total"
          :show-size-changer="false"
          @change="onPageChange"
        />
      </div>
    </div>

    <a-drawer
      :open="drawerOpen"
      width="min(620px, 100vw)"
      :title="selected ? selected.name : 'Компания'"
      placement="right"
      :body-style="{ padding: '24px' }"
      @close="drawerOpen = false"
    >
      <div v-if="selected" class="pf-company-drawer">
        <div class="pf-company-drawer__actions">
          <a-button
            v-if="selected.inn || selected.ogrn"
            :loading="enriching"
            @click="enrichSelected"
          >
            <template #icon><ReloadOutlined /></template>
            Загрузить контакты из Чекко
          </a-button>
          <a-button
            v-if="selected.website && !selected.source_id"
            type="primary"
            :loading="sourceCreating"
            @click="createSource"
          >
            <template #icon><PlusOutlined /></template>
            Создать источник
          </a-button>
          <a-button v-if="selected.source_id" @click="openSources">
            <template #icon><ExportOutlined /></template>
            Открыть источники
          </a-button>
        </div>

        <div class="pf-company-drawer__meta">
          <span class="pf-companies__status">{{ selected.status ?? 'Статус не указан' }}</span>
          <span
            v-for="origin in selected.origins"
            :key="`${origin.provider}-${origin.external_id ?? ''}-${origin.url ?? ''}`"
            class="pf-companies__origin"
          >
            {{ providerLabel(origin.provider) }}
          </span>
          <span v-if="selected.source_id" class="pf-companies__linked">
            <CheckCircleOutlined /> Источник #{{ selected.source_id }}
          </span>
        </div>

        <section class="pf-company-drawer__section">
          <h3>Реквизиты</h3>
          <div class="pf-company-drawer__grid">
            <div><span>ИНН</span><strong class="pf-mono">{{ selected.inn ?? '—' }}</strong></div>
            <div><span>ОГРН</span><strong class="pf-mono">{{ selected.ogrn ?? '—' }}</strong></div>
            <div>
              <span>Основной ОКВЭД</span>
              <strong class="pf-mono">{{ selected.okved_main ?? '—' }}</strong>
            </div>
            <div>
              <span>Регион</span>
              <strong>{{ selected.region ?? selected.region_code ?? '—' }}</strong>
            </div>
            <div><span>Город</span><strong>{{ selected.city ?? '—' }}</strong></div>
            <div><span>Полное название</span><strong>{{ selected.full_name ?? '—' }}</strong></div>
          </div>
          <p v-if="selected.okved_codes.length > 0" class="pf-company-drawer__codes">
            <span class="pf-muted">ОКВЭД:</span>
            <code v-for="code in selected.okved_codes" :key="code">{{ code }}</code>
          </p>
          <p v-if="selected.address" class="pf-company-drawer__address">{{ selected.address }}</p>
        </section>

        <section class="pf-company-drawer__section">
          <h3>Сайт и контакты</h3>
          <div v-if="selected.website" class="pf-company-drawer__contacts">
            <a
              class="pf-companies__link"
              :href="selected.website"
              target="_blank"
              rel="noopener noreferrer"
            >
              <GlobalOutlined /> {{ selected.website }} <ExportOutlined />
            </a>
          </div>
          <span v-else class="pf-muted">
            Сайт не загружен. Нажмите «Загрузить контакты из Чекко».
          </span>

          <div v-if="selected.emails.length || selected.phones.length" class="pf-company-drawer__contacts">
            <a
              v-for="email in selected.emails"
              :key="email"
              class="pf-companies__link"
              :href="`mailto:${email}`"
            >
              <MailOutlined /> {{ email }}
            </a>
            <a
              v-for="phone in selected.phones"
              :key="phone"
              class="pf-companies__link"
              :href="`tel:${phone.replace(/[^\d+]/g, '')}`"
            >
              <PhoneOutlined /> {{ phone }}
            </a>
          </div>
          <span v-else class="pf-muted">E-mail и телефоны не найдены.</span>
        </section>

        <section class="pf-company-drawer__section">
          <h3>Источники данных</h3>
          <div class="pf-company-drawer__origins">
            <template v-for="origin in selected.origins" :key="origin.provider + (origin.external_id ?? '')">
              <a
                v-if="origin.url"
                class="pf-companies__link"
                :href="origin.url"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ providerLabel(origin.provider) }} <ExportOutlined />
              </a>
              <span v-else class="pf-companies__origin">{{ providerLabel(origin.provider) }}</span>
            </template>
            <span v-if="selected.origins.length === 0" class="pf-muted">Не указаны</span>
          </div>
        </section>

        <section class="pf-company-drawer__section">
          <h3>Служебная информация</h3>
          <div class="pf-company-drawer__service">
            <span>ID компании: <b class="pf-mono">{{ selected.id }}</b></span>
            <span>Обновлена: <b>{{ formatDateTime(selected.updated_at) }}</b></span>
          </div>
        </section>
      </div>
    </a-drawer>
  </div>
</template>

<style scoped lang="scss">
.pf-companies {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pf-companies__toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.pf-companies__search {
  max-width: 360px;
}

.pf-companies__card {
  overflow: hidden;
}

.pf-companies__card :deep(.ant-spin-nested-loading),
.pf-companies__card :deep(.ant-spin-container) {
  min-height: 120px;
}

.pf-companies__name {
  display: flex;
  align-items: center;
  gap: 10px;

  strong {
    display: block;
    font-size: 13.5px;
    font-weight: 650;
  }

  .pf-mono {
    font-size: 11.5px;
    color: var(--pf-text-3);
  }
}

.pf-companies__name-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  color: var(--pf-primary);
  background: var(--pf-primary-soft);
}

.pf-companies__more {
  margin-left: 5px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pf-text-3);
}

.pf-companies__sub {
  display: block;
  font-size: 11.5px;
  color: var(--pf-text-3);
}

.pf-companies__link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  font-size: 12.5px;
  overflow: hidden;
  text-overflow: ellipsis;

  :deep(.anticon) {
    flex: 0 0 auto;
    font-size: 11px;
    opacity: 0.7;
  }
}

.pf-companies__contacts {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 12.5px;
  color: var(--pf-text-2);

  span {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
}

.pf-companies__status {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 99px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--pf-text-2);
  background: var(--pf-surface-2);
  border: 1px solid var(--pf-border);
  white-space: nowrap;
}

.pf-companies__origin {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border-radius: 7px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--pf-primary);
  background: var(--pf-primary-soft);
}

.pf-companies__linked {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pf-green);
}

.pf-companies__open {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pf-primary);
}

.pf-companies__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  border-top: 1px solid var(--pf-border);
  flex-wrap: wrap;
}

.pf-company-drawer {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.pf-company-drawer__actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.pf-company-drawer__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.pf-company-drawer__section {
  display: flex;
  flex-direction: column;
  gap: 10px;

  h3 {
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--pf-text-3);
  }
}

.pf-company-drawer__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;

  div {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--pf-surface-2);
    border: 1px solid var(--pf-border);
    min-width: 0;
  }

  span {
    font-size: 11.5px;
    color: var(--pf-text-3);
  }

  strong {
    font-size: 13px;
    font-weight: 600;
    word-break: break-word;
  }
}

.pf-company-drawer__codes {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 12px;

  code {
    padding: 3px 7px;
    border-radius: 6px;
    font-size: 11.5px;
    color: var(--pf-cyan);
    background: var(--pf-cyan-bg);
  }
}

.pf-company-drawer__address {
  font-size: 12.5px;
  color: var(--pf-text-2);
}

.pf-company-drawer__contacts {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.pf-company-drawer__origins {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.pf-company-drawer__service {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12.5px;
  color: var(--pf-text-2);
}

@media (max-width: 680px) {
  .pf-company-drawer__grid {
    grid-template-columns: 1fr;
  }
}
</style>
