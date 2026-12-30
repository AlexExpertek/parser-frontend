<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import {
  PlayCircleOutlined,
  ReloadOutlined,
  SyncOutlined,
} from '@ant-design/icons-vue';

import {
  createRun,
  fetchRuns,
  fetchSearchSettings,
  getErrorMessage,
} from '@/shared/api';
import type { RunListResponse, SearchConfig } from '@/shared/api/types';
import {
  emptySearchConfig,
  hasSearchRules,
  normalizeSearchConfig,
} from '@/shared/lib/searchConfig';
import ContentSkeleton from '@/shared/ui/ContentSkeleton.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';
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

// --- Запуск сбора с проверкой словаря (снимок только для этого запуска) ---

const overrideOpen = ref(false);
const overrideReady = ref(false);
const overrideConfig = ref<SearchConfig>(emptySearchConfig());

const settingsQuery = useQuery({
  queryKey: ['search-settings'],
  queryFn: fetchSearchSettings,
});

const loadOverrideSettings = async (): Promise<void> => {
  const result = await settingsQuery.refetch();
  if (result.data && overrideOpen.value) {
    overrideConfig.value = normalizeSearchConfig(result.data.config);
    overrideReady.value = true;
  }
};

const openOverrideModal = (): void => {
  overrideReady.value = false;
  overrideConfig.value = emptySearchConfig();
  overrideOpen.value = true;
  void loadOverrideSettings();
};

const overrideMutation = useMutation({
  mutationFn: (config: SearchConfig) => createRun({ kind: 'full', search_config: config }),
  onSuccess: async (run) => {
    overrideOpen.value = false;
    message.success(`Задача #${run.id} создана — запущен полный сбор`);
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
        <a-button size="large" :loading="loading" @click="tasksQuery.refetch()">
          <template #icon><ReloadOutlined /></template>
          Обновить
        </a-button>
        <a-button type="primary" size="large" @click="openOverrideModal">
          <template #icon><PlayCircleOutlined /></template>
          Запустить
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
      title="Запуск сбора"
      :width="960"
      :destroy-on-close="true"
      :footer="null"
    >
      <div class="pf-run-override">
        <div class="pf-run-override__scroll">
          <ContentSkeleton
            v-if="settingsQuery.isFetching.value && !overrideReady"
            variant="task"
          />
          <ErrorState
            v-else-if="
              (settingsQuery.isError.value || settingsQuery.isRefetchError.value) &&
              !overrideReady
            "
            title="Не удалось загрузить глобальный словарь"
            :description="getErrorMessage(settingsQuery.error.value)"
            @retry="loadOverrideSettings"
          />
          <template v-else-if="overrideReady">
            <SearchSettingsEditor v-model="overrideConfig" collapse-weights />
          </template>
        </div>

        <div class="pf-run-override__footer">
          <a-button size="large" :disabled="overrideLaunching" @click="overrideOpen = false">
            Отмена
          </a-button>
          <a-button
            type="primary"
            size="large"
            :loading="overrideLaunching"
            :disabled="!overrideReady || overrideLaunching"
            @click="startOverride"
          >
            <template #icon><PlayCircleOutlined /></template>
            Запуск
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

</style>
