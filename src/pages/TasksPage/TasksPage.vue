<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import { PlayCircleOutlined, ReloadOutlined, SyncOutlined } from '@ant-design/icons-vue';

import { createRun, fetchRuns, getErrorMessage } from '@/shared/api';
import type { RunListResponse } from '@/shared/api/types';
import ErrorState from '@/shared/ui/ErrorState.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';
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
  mutationFn: () => createRun({}),
  onSuccess: async (run) => {
    message.success(`Задача #${run.id} создана — парсер запускает обход источников`);
    await queryClient.invalidateQueries({ queryKey: ['tasks'] });
    await router.push({ name: 'task-detail', params: { id: run.id } });
  },
  onError: (error) => {
    message.error(getErrorMessage(error));
  },
});

const launching = computed(() => launchMutation.isPending.value);

function startParsing(): void {
  launchMutation.mutate();
}

function openTask(id: number): void {
  void router.push({ name: 'task-detail', params: { id } });
}

function onPageChange(nextPage: number): void {
  page.value = nextPage;
}
</script>

<template>
  <div class="pf-page">
    <PageHeader
      eyebrow="Парсинг"
      title="Задачи"
      subtitle="История запусков парсера: запускайте обход сайтов и следите за выполнением"
    >
      <template #actions>
        <a-button :loading="loading" @click="tasksQuery.refetch()">
          <template #icon><ReloadOutlined /></template>
          Обновить
        </a-button>
        <a-button type="primary" size="large" :loading="launching" @click="startParsing">
          <template #icon><PlayCircleOutlined /></template>
          Запустить парсер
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
</style>
