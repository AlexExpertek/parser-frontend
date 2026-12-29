<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import {
  PlayCircleOutlined,
  ReloadOutlined,
  SearchOutlined,
  SettingOutlined,
  SyncOutlined,
} from '@ant-design/icons-vue';

import {
  createRun,
  fetchRuns,
  fetchSearchSettings,
  getErrorMessage,
} from '@/shared/api';
import type {
  CompanySearchProvider,
  RunListResponse,
  SearchConfig,
} from '@/shared/api/types';
import {
  emptySearchConfig,
  hasSearchRules,
  normalizeSearchConfig,
} from '@/shared/lib/searchConfig';
import { ALL_REGION_CODES, RUSSIAN_REGIONS } from '@/shared/lib/regions';
import ContentSkeleton from '@/shared/ui/ContentSkeleton.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';
import SearchPreview from '@/widgets/SearchPreview/SearchPreview.vue';
import SearchSettingsEditor from '@/widgets/SearchSettingsEditor/SearchSettingsEditor.vue';
import TasksTable from '@/widgets/TasksTable/TasksTable.vue';

const PAGE_SIZE = 20;

const router = useRouter();
const queryClient = useQueryClient();
const page = ref(1);

const tasksQuery = useQuery({
  queryKey: computed(() => ['tasks', { page: page.value, pageSize: PAGE_SIZE }]),
  queryFn: () => fetchRuns({ limit: PAGE_SIZE, offset: (page.value - 1) * PAGE_SIZE }),
  refetchInterval: (query) => {
    const data = query.state.data as RunListResponse | undefined;
    const hasActive = data?.items.some(
      (task) => task.status === 'queued' || task.status === 'running',
    );
    return hasActive ? 4000 : false;
  },
});

const tasks = computed(() => tasksQuery.data.value?.items ?? []);
const total = computed(() => tasksQuery.data.value?.total ?? 0);
const loading = computed(() => tasksQuery.isFetching.value);
const hasActive = computed(() =>
  tasks.value.some((task) => task.status === 'queued' || task.status === 'running'),
);
const isError = computed(() => tasksQuery.isError.value);
const errorMessage = computed(() => getErrorMessage(tasksQuery.error.value));

const launchMutation = useMutation({
  mutationFn: () => createRun({ kind: 'full' }),
  onSuccess: async (run) => {
    message.success(`Задача #${run.id} создана — запущен полный сбор: сайты и компании`);
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    await router.push({ name: 'task-detail', params: { id: run.id } });
  },
  onError: (error) => {
    message.error(getErrorMessage(error));
  },
});

const launching = computed(() => launchMutation.isPending.value);

const startParsing = (): void => {
  launchMutation.mutate();
};

// --- Запуск со своим словарём (снимок только для этого запуска) ---

const overrideOpen = ref(false);
const overrideReady = ref(false);
const overrideConfig = ref<SearchConfig>(emptySearchConfig());

const settingsQuery = useQuery({
  queryKey: ['search-settings'],
  queryFn: fetchSearchSettings,
});

watch(
  [overrideOpen, () => settingsQuery.data.value],
  ([open, data]) => {
    if (open && data && !overrideReady.value) {
      overrideConfig.value = normalizeSearchConfig(data.config);
      overrideReady.value = true;
    }
  },
  { immediate: true },
);

const openOverrideModal = (): void => {
  overrideReady.value = false;
  overrideConfig.value = emptySearchConfig();
  overrideOpen.value = true;
  void settingsQuery.refetch();
};

const overrideMutation = useMutation({
  mutationFn: (config: SearchConfig) => createRun({ search_config: config }),
  onSuccess: async (run) => {
    overrideOpen.value = false;
    message.success(`Задача #${run.id} создана с индивидуальным словарём`);
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    await router.push({ name: 'task-detail', params: { id: run.id } });
  },
  onError: (error) => {
    message.error(getErrorMessage(error));
  },
});

const overrideLaunching = computed(() => overrideMutation.isPending.value);

const startOverride = (): void => {
  const normalized = normalizeSearchConfig(overrideConfig.value);
  if (!hasSearchRules(normalized)) {
    message.warning('Укажите хотя бы одну приоритетную фразу или заполните материал и продукцию');
    return;
  }
  overrideMutation.mutate(normalized);
};

// --- Поиск компаний через Checko (задача company_search) ---

const COMPANY_SEARCH_STATE_KEY = 'pf-company-search-last';

const DEFAULT_COMPANY_KEYWORDS = [
  'алюминий',
  'теплоизоляция',
  'утеплитель',
  'минеральная вата',
].join('\n');

const DEFAULT_COMPANY_OKVED = ['24.42', '23.99'].join('\n');

interface StoredCompanySearch {
  okved?: string;
  keywords?: string;
  regions?: string[];
  activeOnly?: boolean;
  useChecko?: boolean;
  useProductCenter?: boolean;
  useProizvoditel?: boolean;
  useGoogle?: boolean;
}

const companyOpen = ref(false);
const companyOkved = ref(DEFAULT_COMPANY_OKVED);
const companyKeywords = ref(DEFAULT_COMPANY_KEYWORDS);
const companyRegions = ref<string[]>([...ALL_REGION_CODES]);
const companyActiveOnly = ref(true);
const companyUseChecko = ref(true);
const companyUseProductCenter = ref(true);
const companyUseProizvoditel = ref(true);
const companyUseGoogle = ref(false);

const applyStoredCompanySearch = (): void => {
  try {
    const raw = localStorage.getItem(COMPANY_SEARCH_STATE_KEY);
    if (!raw) return;
    const stored = JSON.parse(raw) as StoredCompanySearch;
    if (typeof stored.okved === 'string') companyOkved.value = stored.okved;
    if (typeof stored.keywords === 'string') companyKeywords.value = stored.keywords;
    if (Array.isArray(stored.regions)) {
      companyRegions.value = stored.regions.filter(
        (item): item is string => typeof item === 'string',
      );
    }
    if (typeof stored.activeOnly === 'boolean') companyActiveOnly.value = stored.activeOnly;
    if (typeof stored.useChecko === 'boolean') companyUseChecko.value = stored.useChecko;
    if (typeof stored.useProductCenter === 'boolean') {
      companyUseProductCenter.value = stored.useProductCenter;
    }
    if (typeof stored.useProizvoditel === 'boolean') {
      companyUseProizvoditel.value = stored.useProizvoditel;
    }
    if (typeof stored.useGoogle === 'boolean') companyUseGoogle.value = stored.useGoogle;
  } catch {
    // ignore invalid stored state
  }
};

const saveCompanySearchState = (): void => {
  try {
    const state: StoredCompanySearch = {
      okved: companyOkved.value,
      keywords: companyKeywords.value,
      regions: [...companyRegions.value],
      activeOnly: companyActiveOnly.value,
      useChecko: companyUseChecko.value,
      useProductCenter: companyUseProductCenter.value,
      useProizvoditel: companyUseProizvoditel.value,
      useGoogle: companyUseGoogle.value,
    };
    localStorage.setItem(COMPANY_SEARCH_STATE_KEY, JSON.stringify(state));
  } catch {
    // localStorage unavailable
  }
};

const openCompanyModal = (): void => {
  companyOkved.value = DEFAULT_COMPANY_OKVED;
  companyKeywords.value = DEFAULT_COMPANY_KEYWORDS;
  companyRegions.value = [...ALL_REGION_CODES];
  companyActiveOnly.value = true;
  companyUseChecko.value = true;
  companyUseProductCenter.value = true;
  companyUseProizvoditel.value = true;
  companyUseGoogle.value = false;
  applyStoredCompanySearch();
  companyOpen.value = true;
};

const allRegionsSelected = computed(
  () =>
    companyRegions.value.length === 0 ||
    companyRegions.value.length === ALL_REGION_CODES.length,
);
const regionMaxTags = computed(() => (allRegionsSelected.value ? 0 : 4));

const formatRegionsPlaceholder = (omittedValues: unknown[]): string => {
  if (allRegionsSelected.value) return 'Все регионы (РФ)';
  return `ещё ${omittedValues.length}`;
};

const regionsForPayload = (): string[] => {
  if (
    companyRegions.value.length === 0 ||
    companyRegions.value.length === ALL_REGION_CODES.length
  ) {
    return [];
  }
  return [...companyRegions.value];
};

const parseCodes = (value: string): string[] => {
  return value
    .split(/[\r\n,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);
};

const companyMutation = useMutation({
  mutationFn: (payload: {
    providers: CompanySearchProvider[];
    okved: string[];
    keywords: string[];
    regions: string[];
    activeOnly: boolean;
  }) =>
    createRun({
      kind: 'company_search',
      company_search: {
        providers: payload.providers,
        okved_codes: payload.okved,
        keywords: payload.keywords,
        regions: payload.regions,
        active_only: payload.activeOnly,
      },
    }),
  onSuccess: async (run) => {
    companyOpen.value = false;
    message.success(`Задача #${run.id} создана — ищем компании`);
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    await router.push({ name: 'task-detail', params: { id: run.id } });
  },
  onError: (error) => {
    message.error(getErrorMessage(error));
  },
});

const companyLaunching = computed(() => companyMutation.isPending.value);

const startCompanySearch = (): void => {
  const providers: CompanySearchProvider[] = [];
  if (companyUseChecko.value) providers.push('checko');
  if (companyUseProductCenter.value) providers.push('productcenter');
  if (companyUseProizvoditel.value) providers.push('proizvoditel_rf');
  if (companyUseGoogle.value) providers.push('google');
  if (providers.length === 0) {
    message.warning('Выберите хотя бы один источник поиска');
    return;
  }
  const codes = parseCodes(companyOkved.value);
  if (providers.includes('checko') && codes.length === 0) {
    message.warning('Укажите хотя бы один код ОКВЭД для Чекко');
    return;
  }
  const keywords = parseCodes(companyKeywords.value);
  if (
    (providers.includes('productcenter') ||
      providers.includes('proizvoditel_rf') ||
      providers.includes('google')) &&
    keywords.length === 0
  ) {
    message.warning('Укажите ключевые слова для ProductCenter, Производитель.рф и Google');
    return;
  }
  const regionCodes = regionsForPayload();
  saveCompanySearchState();
  companyMutation.mutate({
    providers,
    okved: codes,
    keywords,
    regions: regionCodes,
    activeOnly: companyActiveOnly.value,
  });
};

const openTask = (id: number): void => {
  void router.push({ name: 'task-detail', params: { id } });
};

const onPageChange = (nextPage: number): void => {
  page.value = nextPage;
};
</script>

<template>
  <div class="pf-page">
    <PageHeader
      eyebrow="Парсинг"
      title="Задачи"
      subtitle="История запусков: полный сбор по источникам и компаниям, обход сайтов и поиск компаний"
    >
      <template #actions>
        <a-button :loading="loading" @click="tasksQuery.refetch()">
          <template #icon><ReloadOutlined /></template>
          Обновить
        </a-button>
        <a-button size="large" @click="openCompanyModal">
          <template #icon><SearchOutlined /></template>
          Найти компании
        </a-button>
        <a-button size="large" @click="openOverrideModal">
          <template #icon><SettingOutlined /></template>
          Со своими словами
        </a-button>
        <a-button type="primary" size="large" :loading="launching" @click="startParsing">
          <template #icon><PlayCircleOutlined /></template>
          Запустить сбор
        </a-button>
      </template>
    </PageHeader>

    <div v-if="hasActive" class="pf-tasks-page__live">
      <span class="pf-tasks-page__live-dot" />
      <SyncOutlined spin />
      Есть активные задачи — список обновляется автоматически каждые 4 секунды
    </div>

    <div v-if="isError && tasks.length === 0" class="pf-card">
      <ErrorState
        title="Не удалось загрузить задачи"
        :description="errorMessage"
        @retry="tasksQuery.refetch()"
      />
    </div>

    <TasksTable
      v-else
      :tasks="tasks"
      :loading="loading"
      :total="total"
      :page="page"
      :page-size="PAGE_SIZE"
      @update:page="onPageChange"
      @open="openTask"
    />

    <a-modal
      v-model:open="overrideOpen"
      title="Запуск со своими словами"
      :width="960"
      :destroy-on-close="true"
      :footer="null"
    >
      <div class="pf-run-override">
        <a-alert
          type="info"
          show-icon
          message="Слова и фразы применятся только к этому запуску и не изменят глобальный словарь."
        />

        <div class="pf-run-override__scroll">
          <ContentSkeleton
            v-if="settingsQuery.isPending.value && !overrideReady"
            variant="task"
          />
          <ErrorState
            v-else-if="settingsQuery.isError.value && !overrideReady"
            title="Не удалось загрузить глобальный словарь"
            :description="getErrorMessage(settingsQuery.error.value)"
            @retry="settingsQuery.refetch()"
          />
          <template v-else-if="overrideReady">
            <SearchSettingsEditor v-model="overrideConfig" />
            <SearchPreview :config="overrideConfig" />
          </template>
        </div>

        <div class="pf-run-override__footer">
          <a-button :disabled="overrideLaunching" @click="overrideOpen = false">
            Отмена
          </a-button>
          <a-button
            type="primary"
            :loading="overrideLaunching"
            :disabled="!overrideReady || overrideLaunching"
            @click="startOverride"
          >
            <template #icon><PlayCircleOutlined /></template>
            Запустить с этими словами
          </a-button>
        </div>
      </div>
    </a-modal>

    <a-modal
      v-model:open="companyOpen"
      title="Найти компании"
      :width="640"
      :destroy-on-close="true"
      :footer="null"
    >
      <div class="pf-company-search">
        <a-alert
          type="info"
          show-icon
          message="Чекко ищет по кодам ОКВЭД. ProductCenter, Производитель.рф и Google ищут по ключевым словам. Последние введённые параметры запоминаются."
        />

        <label class="pf-company-search__field">
          <span>Ключевые слова для каталогов и Google</span>
          <a-textarea
            v-model:value="companyKeywords"
            :rows="4"
            :disabled="companyLaunching"
            placeholder="По одной фразе в строке, например: алюминий"
          />
          <small>Используются в ProductCenter, Производитель.рф и Google; можно писать полные слова или основы.</small>
        </label>

        <label class="pf-company-search__field">
          <span>Коды ОКВЭД-2 для Чекко</span>
          <a-textarea
            v-model:value="companyOkved"
            :rows="3"
            :disabled="companyLaunching"
            placeholder="По одному коду на строку"
          />
          <small>По Чекко поиск учитывает основные и дополнительные коды ОКВЭД.</small>
        </label>

        <div class="pf-company-search__field">
          <span>Где искать</span>
          <div class="pf-company-search__providers">
            <a-checkbox v-model:checked="companyUseChecko" :disabled="companyLaunching">
              Чекко
            </a-checkbox>
            <a-checkbox v-model:checked="companyUseProductCenter" :disabled="companyLaunching">
              ProductCenter
            </a-checkbox>
            <a-checkbox v-model:checked="companyUseProizvoditel" :disabled="companyLaunching">
              Производитель.рф
            </a-checkbox>
            <a-checkbox v-model:checked="companyUseGoogle" :disabled="companyLaunching">
              Google
            </a-checkbox>
          </div>
        </div>

        <label class="pf-company-search__field">
          <span>Регионы для Чекко</span>
          <a-select
            v-model:value="companyRegions"
            mode="multiple"
            :options="RUSSIAN_REGIONS"
            :disabled="companyLaunching"
            option-filter-prop="label"
            :max-tag-count="regionMaxTags"
            :max-tag-placeholder="formatRegionsPlaceholder"
            allow-clear
            placeholder="Все регионы (РФ)"
            class="pf-company-search__regions"
          />
          <small>
            По умолчанию выбраны все регионы — поиск по РФ. Если оставить пусто — тоже по
            всей России. Регион применяется к поиску в Чекко.
          </small>
        </label>

        <div class="pf-company-search__active">
          <a-checkbox v-model:checked="companyActiveOnly" :disabled="companyLaunching">
            Только действующие компании
          </a-checkbox>
        </div>

        <div class="pf-company-search__footer">
          <a-button :disabled="companyLaunching" @click="companyOpen = false">
            Отмена
          </a-button>
          <a-button
            type="primary"
            :loading="companyLaunching"
            :disabled="companyLaunching"
            @click="startCompanySearch"
          >
            <template #icon><SearchOutlined /></template>
            Запустить поиск
          </a-button>
        </div>
      </div>
    </a-modal>
  </div>
</template>

<style scoped lang="scss">
.pf-tasks-page__live {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  width: fit-content;
  padding: 8px 13px;
  border-radius: 99px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--pf-blue);
  background: var(--pf-blue-bg);
}

.pf-tasks-page__live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pf-blue);
  animation: pfPulse 1.5s ease-in-out infinite;
}

.pf-run-override {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pf-run-override__scroll {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-height: 64vh;
  overflow-y: auto;
  padding-right: 4px;
}

.pf-run-override__footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--pf-border);
}

.pf-company-search {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pf-company-search__field {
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

  small {
    font-size: 11.5px;
    color: var(--pf-text-3);
  }
}

.pf-company-search__regions {
  width: 100%;
}

.pf-company-search__active {
  display: flex;
  align-items: center;
  min-height: 24px;
}

.pf-company-search__providers {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface-2);
}

.pf-company-search__footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--pf-border);
}
</style>
