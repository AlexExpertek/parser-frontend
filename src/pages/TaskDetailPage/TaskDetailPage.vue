<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import { ArrowLeftOutlined, ReloadOutlined, StopOutlined } from '@ant-design/icons-vue';

import {
  ApiError,
  cancelRun,
  fetchRun,
  fetchRunLogs,
  fetchSources,
  getErrorMessage,
} from '@/shared/api';
import { useAuthStore } from '@/features/auth/authStore';
import { useTaskMonitor } from '@/features/task-monitor/useTaskMonitor';
import ContentSkeleton from '@/shared/ui/ContentSkeleton.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import { StatusBadge } from '@/entities/run';
import PageHeader from '@/shared/ui/PageHeader.vue';
import ContactsExplorer from '@/widgets/ContactsExplorer/ContactsExplorer.vue';
import LogConsole from '@/widgets/LogConsole/LogConsole.vue';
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
const isFullRun = computed(() => run.value?.kind === 'full');
const isActive = computed(() => run.value?.status === 'running' || run.value?.status === 'queued');
const canCancel = computed(() => Boolean(isActive.value && run.value && !run.value.cancel_requested));
const isInitialLoading = computed(() => !run.value && runQuery.isPending.value);
const isNotFound = computed(
  () => runQuery.isError.value && runQuery.error.value instanceof ApiError && runQuery.error.value.status === 404,
);
const pageError = computed(() => getErrorMessage(runQuery.error.value));

const currentSourceLabel = computed(() => {
  if (!currentSource.value) return null;
  if (currentSource.value === 'company_search') return 'Поиск компаний';
  const match = (sourcesQuery.data.value ?? []).find((source) => source.key === currentSource.value);
  return match?.name ?? currentSource.value;
});

watch(
  () => run.value?.status,
  (status, previous) => {
    if (
      status !== previous &&
      (status === 'completed' || status === 'failed' || status === 'cancelled')
    ) {
      void queryClient.invalidateQueries({ queryKey: ['contacts'] });
      void queryClient.invalidateQueries({ queryKey: ['contacts-summary', taskId.value] });
    }
  },
);

const activeTab = ref('logs');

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

const goBack = (): void => {
  void router.push({ name: 'tasks' });
};

const refreshAll = (): void => {
  void runQuery.refetch();
  void queryClient.invalidateQueries({ queryKey: ['contacts'] });
  void queryClient.invalidateQueries({ queryKey: ['contacts-summary', taskId.value] });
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
        :eyebrow="isCompanySearch ? 'Поиск компаний' : isFullRun ? 'Полный сбор' : 'Задача парсинга'"
        :title="`Задача #${run.id}`"
        :subtitle="`Создана ${new Date(run.created_at).toLocaleString('ru-RU')}`"
      >
        <template #actions>
          <StatusBadge :status="run.status" />
          <a-button
            size="large"
            :loading="runQuery.isFetching.value"
            aria-label="Обновить"
            title="Обновить"
            @click="refreshAll"
          >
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
              size="large"
              :disabled="!canCancel"
              :loading="cancelMutation.isPending.value"
              danger
            >
              <template #icon><StopOutlined /></template>
              Отменить
            </a-button>
          </a-popconfirm>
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
          <a-tab-pane key="contacts">
            <template #tab>Контакты</template>
            <ContactsExplorer :run-id="taskId" />
          </a-tab-pane>
        </a-tabs>
      </div>

      <div v-else class="pf-task-detail__results pf-card">
        <ContactsExplorer :run-id="taskId" />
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
