<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import {
  ArrowLeftOutlined,
  DownloadOutlined,
  ReloadOutlined,
  StopOutlined,
} from '@ant-design/icons-vue';

import {
  ApiError,
  cancelRun,
  downloadRunExport,
  fetchRun,
  fetchRunLogs,
  fetchSources,
  getErrorMessage,
} from '@/shared/api';
import type { ExportFormat } from '@/shared/api/types';
import { useAuthStore } from '@/features/auth/authStore';
import { useTaskMonitor } from '@/features/task-monitor/useTaskMonitor';
import ContentSkeleton from '@/shared/ui/ContentSkeleton.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import { StatusBadge } from '@/entities/run';
import PageHeader from '@/shared/ui/PageHeader.vue';
import CompaniesExplorer from '@/widgets/CompaniesExplorer/CompaniesExplorer.vue';
import LogConsole from '@/widgets/LogConsole/LogConsole.vue';
import ProductsExplorer from '@/widgets/ProductsExplorer/ProductsExplorer.vue';
import TaskProgress from '@/widgets/TaskProgress/TaskProgress.vue';

const route = useRoute();
const router = useRouter();
const queryClient = useQueryClient();
const auth = useAuthStore();

const taskId = computed<number>(() => {
  const raw = Array.isArray(route.params.id) ? route.params.id[0] : route.params.id;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
});

const {
  liveRun,
  logs,
  connectionStatus,
  currentSource,
  currentSourceStatus,
  streamError,
  hydrate,
} = useTaskMonitor(taskId);

const runQuery = useQuery({
  queryKey: computed(() => ['task', taskId.value]),
  queryFn: () => fetchRun(taskId.value),
  enabled: computed(() => taskId.value > 0),
  retry: false,
});

const logsQuery = useQuery({
  queryKey: computed(() => ['task', taskId.value, 'logs']),
  queryFn: () => fetchRunLogs(taskId.value, 200),
  enabled: computed(() => taskId.value > 0 && auth.isSuperadmin),
  retry: false,
});

const sourcesQuery = useQuery({
  queryKey: ['sources'],
  queryFn: fetchSources,
  staleTime: 5 * 60 * 1000,
});

watch(
  () => runQuery.data.value,
  (run) => {
    if (run) hydrate(run, auth.isSuperadmin ? logsQuery.data.value?.items : undefined);
  },
  { immediate: true },
);

watch(
  () => logsQuery.data.value,
  (result) => {
    if (result && auth.isSuperadmin) hydrate(runQuery.data.value, result.items);
  },
  { immediate: true },
);

const run = computed(() => liveRun.value ?? runQuery.data.value ?? null);
const isCompanySearch = computed(() => run.value?.kind === 'company_search');
const isActive = computed(() => run.value?.status === 'running' || run.value?.status === 'queued');
const canCancel = computed(() => Boolean(isActive.value && run.value && !run.value.cancel_requested));
const isInitialLoading = computed(() => !run.value && runQuery.isPending.value);
const isNotFound = computed(
  () => runQuery.isError.value && runQuery.error.value instanceof ApiError && runQuery.error.value.status === 404,
);
const pageError = computed(() => getErrorMessage(runQuery.error.value));

const currentSourceLabel = computed(() => {
  if (!currentSource.value) return null;
  const match = (sourcesQuery.data.value ?? []).find((source) => source.key === currentSource.value);
  return match?.name ?? currentSource.value;
});

const activeTab = ref('logs');
const exporting = ref<ExportFormat | null>(null);

const cancelMutation = useMutation({
  mutationFn: () => cancelRun(taskId.value),
  onSuccess: (updated) => {
    liveRun.value = updated;
    message.info('Запрос на отмену задачи отправлен');
    void queryClient.invalidateQueries({ queryKey: ['task', taskId.value] });
    void queryClient.invalidateQueries({ queryKey: ['tasks'] });
  },
  onError: (error) => {
    message.error(getErrorMessage(error));
  },
});

const exportTask = async (format: ExportFormat): Promise<void> => {
  exporting.value = format;
  try {
    await downloadRunExport(taskId.value, format);
    message.success(`Экспорт ${format.toUpperCase()} сформирован`);
  } catch (error) {
    message.error(getErrorMessage(error));
  } finally {
    exporting.value = null;
  }
};

const goBack = (): void => {
  void router.push({ name: 'tasks' });
};

const refreshAll = (): void => {
  void runQuery.refetch();
  if (auth.isSuperadmin) {
    void logsQuery.refetch();
  }
};
</script>

<template>
  <div class="pf-page pf-task-detail">
    <a-button type="link" class="pf-task-detail__back" @click="goBack">
      <template #icon><ArrowLeftOutlined /></template>
      К списку задач
    </a-button>

    <template v-if="taskId === 0 || isNotFound">
      <div class="pf-card">
        <ErrorState
          title="Задача не найдена"
          description="Возможно, задача была удалена или ссылка содержит неверный идентификатор."
          :show-retry="false"
        >
          <template #actions>
            <a-button type="primary" @click="goBack">К задачам</a-button>
          </template>
        </ErrorState>
      </div>
    </template>

    <template v-else-if="isInitialLoading">
      <ContentSkeleton variant="task" />
    </template>

    <template v-else-if="runQuery.isError.value && !run">
      <div class="pf-card">
        <ErrorState
          title="Не удалось загрузить задачу"
          :description="pageError"
          @retry="runQuery.refetch()"
        />
      </div>
    </template>

    <template v-else-if="run">
      <PageHeader
        :eyebrow="isCompanySearch ? 'Поиск компаний' : 'Задача парсинга'"
        :title="`Задача #${run.id}`"
        :subtitle="`Создана ${new Date(run.created_at).toLocaleString('ru-RU')}`"
      >
        <template #actions>
          <StatusBadge :status="run.status" />
          <a-button :loading="runQuery.isFetching.value" @click="refreshAll">
            <template #icon><ReloadOutlined /></template>
          </a-button>
          <a-popconfirm
            title="Отменить задачу?"
            ok-text="Да, отменить"
            cancel-text="Нет"
            :disabled="!canCancel"
            @confirm="cancelMutation.mutate()"
          >
            <a-button
              :disabled="!canCancel"
              :loading="cancelMutation.isPending.value"
              danger
            >
              <template #icon><StopOutlined /></template>
              Отменить
            </a-button>
          </a-popconfirm>
          <a-button
            v-if="!isCompanySearch"
            :loading="exporting === 'csv'"
            :disabled="run.status === 'queued'"
            @click="exportTask('csv')"
          >
            <template #icon><DownloadOutlined /></template>
            Экспорт CSV
          </a-button>
          <a-button
            v-if="!isCompanySearch"
            :loading="exporting === 'xlsx'"
            :disabled="run.status === 'queued'"
            @click="exportTask('xlsx')"
          >
            <template #icon><DownloadOutlined /></template>
            Экспорт XLSX
          </a-button>
        </template>
      </PageHeader>

      <a-alert
        v-if="streamError"
        type="warning"
        show-icon
        :message="streamError"
        class="pf-task-detail__alert"
      />

      <TaskProgress
        :run="run"
        :current-source-label="currentSourceLabel"
        :current-source-status="currentSourceStatus"
      />

      <div v-if="auth.isSuperadmin" class="pf-task-detail__tabs pf-card">
        <a-tabs v-model:active-key="activeTab" class="pf-task-detail__tabs-inner">
          <a-tab-pane key="logs">
            <template #tab>
              Логи
              <span class="pf-task-detail__tab-count">{{ logs.length }}</span>
            </template>
            <LogConsole :logs="logs" :connection-status="connectionStatus" />
          </a-tab-pane>
          <a-tab-pane v-if="!isCompanySearch" key="products">
            <template #tab>
              Товары задачи
              <span class="pf-task-detail__tab-count">{{ run.items_found }}</span>
            </template>
            <ProductsExplorer
              :run-id="taskId"
              :show-run-filter="false"
              :show-export="false"
            />
          </a-tab-pane>
          <a-tab-pane v-if="isCompanySearch" key="companies">
            <template #tab>
              Компании
              <span class="pf-task-detail__tab-count">{{ run.items_found }}</span>
            </template>
            <CompaniesExplorer :run-id="taskId" />
          </a-tab-pane>
        </a-tabs>
      </div>

      <div v-else class="pf-task-detail__results pf-card">
        <div class="pf-task-detail__results-head">
          <h3>{{ isCompanySearch ? 'Компании' : 'Товары задачи' }}</h3>
          <span class="pf-task-detail__tab-count">{{ run.items_found }}</span>
        </div>
        <ProductsExplorer
          v-if="!isCompanySearch"
          :run-id="taskId"
          :show-run-filter="false"
          :show-export="false"
        />
        <CompaniesExplorer v-else :run-id="taskId" />
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
.pf-task-detail__back {
  width: fit-content;
  padding-left: 0;
  color: var(--pf-text-2);
  font-weight: 500;

  &:hover {
    color: var(--pf-primary);
  }
}

.pf-task-detail__alert {
  border-radius: 12px;
}

.pf-task-detail__tabs {
  padding: 6px 18px 18px;
}

.pf-task-detail__tabs-inner {
  :deep(.ant-tabs-nav) {
    margin-bottom: 16px;
  }

  :deep(.ant-tabs-tab) {
    font-weight: 600;
  }

  :deep(.pf-task-detail__tab-count) {
    margin-left: 7px;
  }
}

.pf-task-detail__results {
  padding: 18px 20px 20px;
}

.pf-task-detail__results-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;

  h3 {
    font-size: 14px;
    font-weight: 700;
    color: var(--pf-text);
  }
}

.pf-task-detail__tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 20px;
  padding: 0 6px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 700;
  color: var(--pf-text-2);
  background: var(--pf-surface-3);
}
</style>
