<script setup lang="ts">
import { computed, ref } from 'vue';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import type { TableColumnsType } from 'ant-design-vue';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  EditOutlined,
  ExportOutlined,
  GlobalOutlined,
  RightOutlined,
  SafetyCertificateOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons-vue';

import { hasSourceAuth, sourceModeLabel } from '@/entities/source';
import { deleteSource, fetchSources, getErrorMessage } from '@/shared/api';
import type { SourceResponse } from '@/shared/api/types';
import { formatDateTime } from '@/shared/lib/format';
import EmptyState from '@/shared/ui/EmptyState.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import TableSkeleton from '@/shared/ui/TableSkeleton.vue';
import SourceFormModal from '@/widgets/SourceFormModal/SourceFormModal.vue';

const queryClient = useQueryClient();

const query = useQuery({
  queryKey: ['sources'],
  queryFn: fetchSources,
  staleTime: 5 * 60 * 1000,
});

const sources = computed(() => query.data.value ?? []);
const initialLoading = computed(() => query.isPending.value && sources.value.length === 0);
const enabledCount = computed(() => sources.value.filter((source) => source.enabled).length);
const authCount = computed(
  () => sources.value.filter((source) => hasSourceAuth(source)).length,
);

const columns: TableColumnsType<SourceResponse> = [
  { title: 'Источник', key: 'name', width: 180 },
  { title: 'Базовый URL', key: 'base_url', width: 175 },
  { title: 'Режим', key: 'mode', width: 85 },
  { title: 'Статус', key: 'enabled', width: 105 },
  { title: 'Лимиты', key: 'limits', width: 165 },
  { title: 'Robots', key: 'robots', width: 75 },
  { title: 'Авторизация', key: 'auth', width: 100 },
  { title: '', key: 'action', width: 105, align: 'right' },
];

const drawerOpen = ref(false);
const selected = ref<SourceResponse | null>(null);
const modalOpen = ref(false);
const editing = ref<SourceResponse | null>(null);
const deleting = ref(false);

const openSource = (source: SourceResponse): void => {
  selected.value = source;
  drawerOpen.value = true;
};

const openCreate = (): void => {
  editing.value = null;
  modalOpen.value = true;
};

const openEdit = (source: SourceResponse): void => {
  editing.value = source;
  modalOpen.value = true;
};

const onSaved = (saved: SourceResponse): void => {
  void queryClient.invalidateQueries({ queryKey: ['sources'] });
  if (selected.value?.id === saved.id) {
    selected.value = saved;
  }
};

const removeSelected = async (): Promise<void> => {
  if (!selected.value || deleting.value) return;
  deleting.value = true;
  try {
    await deleteSource(selected.value.id);
    message.success('Источник удалён');
    drawerOpen.value = false;
    selected.value = null;
    await queryClient.invalidateQueries({ queryKey: ['sources'] });
  } catch (error) {
    message.error(getErrorMessage(error));
  } finally {
    deleting.value = false;
  }
};

const customRow = (record: SourceResponse) => {
  return {
    onClick: () => openSource(record),
    class: 'pf-row-clickable',
  };
};

const prettyJson = (value: unknown): string => {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
};

const refresh = (): void => {
  void query.refetch();
};

defineExpose({ refresh, openCreate });
</script>

<template>
  <div class="pf-sources">
    <div class="pf-sources__summary">
      <div class="pf-sources__summary-card pf-card">
        <span class="pf-sources__summary-icon pf-sources__summary-icon--blue"><GlobalOutlined /></span>
        <div>
          <span class="pf-sources__summary-label">Всего источников</span>
          <strong>{{ sources.length }}</strong>
        </div>
      </div>
      <div class="pf-sources__summary-card pf-card">
        <span class="pf-sources__summary-icon pf-sources__summary-icon--green"><CheckCircleOutlined /></span>
        <div>
          <span class="pf-sources__summary-label">Включено</span>
          <strong>{{ enabledCount }}</strong>
        </div>
      </div>
      <div class="pf-sources__summary-card pf-card">
        <span class="pf-sources__summary-icon pf-sources__summary-icon--purple"><SafetyCertificateOutlined /></span>
        <div>
          <span class="pf-sources__summary-label">С авторизацией</span>
          <strong>{{ authCount }}</strong>
        </div>
      </div>
    </div>

    <TableSkeleton v-if="initialLoading" :rows="4" />

    <div v-else-if="query.isError.value" class="pf-card">
      <ErrorState
        title="Не удалось загрузить источники"
        :description="getErrorMessage(query.error.value)"
        @retry="query.refetch()"
      />
    </div>

    <div v-else class="pf-sources__card pf-card">
      <a-spin :spinning="query.isFetching.value">
        <a-table
          v-if="sources.length > 0"
          :columns="columns"
          :data-source="sources"
          :pagination="false"
          :custom-row="customRow"
          row-key="id"
          :scroll="{ x: 990 }"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'name'">
              <div class="pf-sources__name">
                <span class="pf-sources__name-icon"><GlobalOutlined /></span>
                <div>
                  <strong>{{ record.name }}</strong>
                  <span class="pf-mono">{{ record.key }}</span>
                </div>
              </div>
            </template>
            <template v-else-if="column.key === 'base_url'">
              <a
                class="pf-sources__link"
                :href="record.base_url"
                target="_blank"
                rel="noopener noreferrer"
                @click.stop
              >
                {{ record.base_url }} <ExportOutlined />
              </a>
            </template>
            <template v-else-if="column.key === 'mode'">
              <span class="pf-sources__mode">
                <ThunderboltOutlined /> {{ sourceModeLabel(record.mode) }}
              </span>
            </template>
            <template v-else-if="column.key === 'enabled'">
              <span class="pf-sources__enabled" :class="{ 'pf-sources__enabled--off': !record.enabled }">
                <CheckCircleOutlined v-if="record.enabled" />
                <CloseCircleOutlined v-else />
                {{ record.enabled ? 'Включён' : 'Выключен' }}
              </span>
            </template>
            <template v-else-if="column.key === 'limits'">
              <span class="pf-mono pf-sources__limits">
                {{ record.max_pages ?? '—' }} стр. · глубина {{ record.max_depth ?? '—' }} ·
                {{ record.delay_seconds ?? '—' }} с
              </span>
            </template>
            <template v-else-if="column.key === 'robots'">
              <span class="pf-sources__robots">{{ record.obey_robots ? 'Да' : 'Нет' }}</span>
            </template>
            <template v-else-if="column.key === 'auth'">
              <span class="pf-sources__auth" :class="{ 'pf-sources__auth--on': hasSourceAuth(record) }">
                {{ hasSourceAuth(record) ? 'Настроена' : 'Нет' }}
              </span>
            </template>
            <template v-else-if="column.key === 'action'">
              <span class="pf-sources__open">Подробнее <RightOutlined /></span>
            </template>
          </template>
        </a-table>
        <EmptyState
          v-else
          title="Источников пока нет"
          description="Нажмите «Добавить источник», чтобы добавить первый сайт для обхода."
        />
      </a-spin>
    </div>

    <a-drawer
      :open="drawerOpen"
      width="min(600px, 100vw)"
      :title="selected ? selected.name : 'Источник'"
      placement="right"
      :body-style="{ padding: '24px' }"
      @close="drawerOpen = false"
    >
      <div v-if="selected" class="pf-source-drawer">
        <div class="pf-source-drawer__actions">
          <a-button @click="openEdit(selected)">
            <template #icon><EditOutlined /></template>
            Редактировать
          </a-button>
          <a-popconfirm
            title="Удалить источник?"
            description="Если у источника уже есть страницы или найденные товары, удаление будет отклонено — тогда просто отключите его."
            ok-text="Удалить"
            cancel-text="Отмена"
            :ok-button-props="{ size: 'large' }"
            :cancel-button-props="{ size: 'large' }"
            :disabled="deleting"
            @confirm="removeSelected"
          >
            <a-button danger :loading="deleting">
              <template #icon><DeleteOutlined /></template>
              Удалить
            </a-button>
          </a-popconfirm>
        </div>

        <div class="pf-source-drawer__head-meta">
          <span class="pf-sources__enabled" :class="{ 'pf-sources__enabled--off': !selected.enabled }">
            <CheckCircleOutlined v-if="selected.enabled" />
            <CloseCircleOutlined v-else />
            {{ selected.enabled ? 'Включён' : 'Выключен' }}
          </span>
          <span class="pf-sources__mode"><ThunderboltOutlined /> {{ sourceModeLabel(selected.mode) }}</span>
          <span class="pf-mono">{{ selected.key }}</span>
          <span class="pf-muted">Обновлён {{ formatDateTime(selected.updated_at) }}</span>
        </div>

        <section class="pf-source-drawer__section">
          <h3>Базовый адрес</h3>
          <a class="pf-sources__link" :href="selected.base_url" target="_blank" rel="noopener noreferrer">
            {{ selected.base_url }} <ExportOutlined />
          </a>
        </section>

        <section class="pf-source-drawer__section">
          <h3>Стартовые URL</h3>
          <div class="pf-source-drawer__urls">
            <a
              v-for="url in selected.start_urls"
              :key="url"
              :href="url"
              target="_blank"
              rel="noopener noreferrer"
              class="pf-source-drawer__url pf-mono"
            >
              {{ url }}
            </a>
          </div>
        </section>

        <section class="pf-source-drawer__section">
          <h3>Параметры обхода</h3>
          <div class="pf-source-drawer__grid">
            <div><span>Макс. страниц</span><strong>{{ selected.max_pages ?? '—' }}</strong></div>
            <div><span>Макс. глубина</span><strong>{{ selected.max_depth ?? '—' }}</strong></div>
            <div><span>Задержка</span><strong>{{ selected.delay_seconds ?? '—' }} с</strong></div>
            <div><span>Obey robots.txt</span><strong>{{ selected.obey_robots ? 'Да' : 'Нет' }}</strong></div>
          </div>
        </section>

        <section class="pf-source-drawer__section">
          <h3>Шаблоны ссылок</h3>
          <div class="pf-source-drawer__chips">
            <code v-for="pattern in selected.product_link_patterns" :key="pattern">{{ pattern }}</code>
            <span v-if="selected.product_link_patterns.length === 0" class="pf-muted">Не заданы</span>
          </div>
        </section>

        <section class="pf-source-drawer__section">
          <h3>Include-паттерны</h3>
          <div class="pf-source-drawer__pattern-list">
            <code v-for="pattern in selected.include_patterns" :key="pattern">{{ pattern }}</code>
          </div>
          <h3 class="pf-source-drawer__subhead">Exclude-паттерны</h3>
          <div class="pf-source-drawer__pattern-list">
            <code v-for="pattern in selected.exclude_patterns" :key="pattern">{{ pattern }}</code>
          </div>
        </section>

        <section class="pf-source-drawer__section">
          <h3>Селекторы</h3>
          <pre class="pf-source-drawer__code">{{ prettyJson(selected.selectors) }}</pre>
        </section>

        <section class="pf-source-drawer__section">
          <h3>Авторизация</h3>
          <pre class="pf-source-drawer__code">{{ prettyJson(selected.auth) }}</pre>
        </section>
      </div>
    </a-drawer>

    <SourceFormModal v-model:open="modalOpen" :source="editing" @saved="onSaved" />
  </div>
</template>

<style scoped lang="scss">
.pf-sources {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pf-sources__summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.pf-sources__summary-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 18px;

  strong {
    display: block;
    font-size: 24px;
    font-weight: 750;
    line-height: 1.2;
    letter-spacing: -0.02em;
  }
}

.pf-sources__summary-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 13px;
  font-size: 19px;

  &--blue {
    color: var(--pf-blue);
    background: var(--pf-blue-bg);
  }
  &--green {
    color: var(--pf-green);
    background: var(--pf-green-bg);
  }
  &--purple {
    color: var(--pf-purple);
    background: var(--pf-purple-bg);
  }
}

.pf-sources__summary-label {
  display: block;
  font-size: 12px;
  color: var(--pf-text-2);
}

.pf-sources__card {
  overflow: hidden;
}

.pf-sources__name {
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

.pf-sources__name-icon {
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

.pf-sources__link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  :deep(.anticon) {
    font-size: 11px;
    opacity: 0.7;
    flex: 0 0 auto;
  }
}

.pf-sources__mode {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: var(--pf-text-2);
}

.pf-sources__enabled {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 99px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pf-green);
  background: var(--pf-green-bg);

  &--off {
    color: var(--pf-gray);
    background: var(--pf-gray-bg);
  }
}

.pf-sources__limits {
  font-size: 12px;
  color: var(--pf-text-2);
}

.pf-sources__robots {
  font-size: 13px;
  color: var(--pf-text);
}

.pf-sources__auth {
  font-size: 12.5px;
  color: var(--pf-text-3);

  &--on {
    color: var(--pf-purple);
    font-weight: 600;
  }
}

.pf-sources__open {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pf-primary);
  white-space: nowrap;
}

.pf-source-drawer__title {
  display: flex;
  align-items: center;
  gap: 10px;

  strong {
    display: block;
    font-size: 15px;
    font-weight: 650;
    color: var(--pf-text);
  }

  .pf-mono {
    font-size: 11.5px;
    color: var(--pf-text-3);
  }
}

.pf-source-drawer__title-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  color: var(--pf-primary);
  background: var(--pf-primary-soft);
}

.pf-source-drawer {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.pf-source-drawer__actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.pf-source-drawer__head-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 12.5px;
}

.pf-source-drawer__section {
  display: flex;
  flex-direction: column;
  gap: 8px;

  h3 {
    font-size: 11.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--pf-text-3);
  }
}

.pf-source-drawer__subhead {
  margin-top: 8px;
}

.pf-source-drawer__urls {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pf-source-drawer__url {
  display: block;
  padding: 7px 10px;
  border-radius: 9px;
  font-size: 12px;
  background: var(--pf-surface-2);
  border: 1px solid var(--pf-border);
  word-break: break-all;
  text-decoration: none;
}

.pf-source-drawer__grid {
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
  }

  span {
    font-size: 11.5px;
    color: var(--pf-text-3);
  }

  strong {
    font-size: 14px;
    font-weight: 650;
  }
}

.pf-source-drawer__chips,
.pf-source-drawer__pattern-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;

  code {
    padding: 4px 8px;
    border-radius: 7px;
    font-size: 11.5px;
    color: var(--pf-cyan);
    background: var(--pf-cyan-bg);
    word-break: break-all;
  }
}

.pf-source-drawer__pattern-list {
  flex-direction: column;
  align-items: flex-start;
}

.pf-source-drawer__code {
  margin: 0;
  padding: 12px 14px;
  border-radius: 11px;
  font-family: ui-monospace, SFMono-Regular, 'Cascadia Code', Menlo, monospace;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--pf-text-2);
  background: var(--pf-surface-2);
  border: 1px solid var(--pf-border);
  overflow-x: auto;
}

@media (max-width: 820px) {
  .pf-sources__summary {
    grid-template-columns: 1fr;
  }
}
</style>
