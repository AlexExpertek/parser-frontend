<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import {
  EyeOutlined,
  HistoryOutlined,
  ReloadOutlined,
  RollbackOutlined,
  SaveOutlined,
  UndoOutlined,
} from '@ant-design/icons-vue';

import {
  fetchSearchSettings,
  fetchSearchSettingsHistory,
  getErrorMessage,
  restoreSearchSettings,
  saveSearchSettings,
} from '@/shared/api';
import type { SearchConfig, SearchSettingsResponse } from '@/shared/api/types';
import { formatDateTime } from '@/shared/lib/format';
import {
  emptySearchConfig,
  hasSearchRules,
  normalizeSearchConfig,
} from '@/shared/lib/searchConfig';
import ContentSkeleton from '@/shared/ui/ContentSkeleton.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';
import SearchPreview from '@/widgets/SearchPreview/SearchPreview.vue';
import SearchSettingsEditor from '@/widgets/SearchSettingsEditor/SearchSettingsEditor.vue';

const queryClient = useQueryClient();

const activeQuery = useQuery({
  queryKey: ['search-settings'],
  queryFn: fetchSearchSettings,
});

const historyQuery = useQuery({
  queryKey: ['search-settings', 'history'],
  queryFn: () => fetchSearchSettingsHistory(50, 0),
});

const config = ref<SearchConfig>(emptySearchConfig());
const comment = ref('');
const activeVersion = ref<number | null>(null);
const baseJson = ref('');
const activeLoaded = ref(false);
const saving = ref(false);
const restoring = ref<number | null>(null);

const applyActive = (data: SearchSettingsResponse): void => {
  const normalized = normalizeSearchConfig(data.config);
  config.value = normalized;
  baseJson.value = JSON.stringify(normalized);
  activeVersion.value = data.version;
  activeLoaded.value = true;
};

const hasChanges = computed(() => {
  if (!activeLoaded.value) return false;
  return JSON.stringify(normalizeSearchConfig(config.value)) !== baseJson.value;
});

watch(
  () => activeQuery.data.value,
  (data) => {
    if (data && (!activeLoaded.value || !hasChanges.value)) {
      applyActive(data);
    }
  },
  { immediate: true },
);

const initialLoading = computed(() => activeQuery.isPending.value && !activeLoaded.value);
const pageError = computed(() => getErrorMessage(activeQuery.error.value));

const historyItems = computed(() => historyQuery.data.value?.items ?? []);
const historyTotal = computed(() => historyQuery.data.value?.total ?? 0);

const resetEdits = (): void => {
  const data = activeQuery.data.value;
  if (data) applyActive(data);
};

const save = async (): Promise<void> => {
  if (!hasChanges.value || saving.value) return;
  const normalized = normalizeSearchConfig(config.value);
  if (!hasSearchRules(normalized)) {
    message.warning('Добавьте хотя бы одну приоритетную фразу или заполните материал и продукцию');
    return;
  }
  saving.value = true;
  try {
    const saved = await saveSearchSettings(normalized, comment.value);
    applyActive(saved);
    comment.value = '';
    queryClient.setQueryData(['search-settings'], saved);
    void queryClient.invalidateQueries({ queryKey: ['search-settings', 'history'] });
    message.success(`Сохранена версия ${saved.version}`);
  } catch (error) {
    message.error(getErrorMessage(error));
  } finally {
    saving.value = false;
  }
};

const restoreVersion = async (version: number): Promise<void> => {
  if (restoring.value !== null) return;
  restoring.value = version;
  try {
    const restored = await restoreSearchSettings(version);
    applyActive(restored);
    queryClient.setQueryData(['search-settings'], restored);
    void queryClient.invalidateQueries({ queryKey: ['search-settings', 'history'] });
    message.success(`Версия ${version} восстановлена как v${restored.version}`);
  } catch (error) {
    message.error(getErrorMessage(error));
  } finally {
    restoring.value = null;
  }
};

const refreshAll = async (): Promise<void> => {
  const hadChanges = activeLoaded.value && hasChanges.value;
  await activeQuery.refetch();
  if (hadChanges) {
    message.info('Есть несохранённые изменения — настройки с сервера не применены');
  }
  void historyQuery.refetch();
};

const viewOpen = ref(false);
const viewSetting = ref<SearchSettingsResponse | null>(null);

const openView = (item: SearchSettingsResponse): void => {
  viewSetting.value = item;
  viewOpen.value = true;
};
</script>

<template>
  <div class="pf-page pf-search-settings">
    <PageHeader
      eyebrow="Поиск"
      title="Настройки поиска"
      subtitle="Глобальный словарь слов и фраз: приоритетные фразы, материал, продукция, boost-термины. Изменения применяются к следующим запускам парсера."
    >
      <template #actions>
        <span v-if="activeVersion" class="pf-search-settings__version">
          Активная версия: v{{ activeVersion }}
        </span>
        <a-button size="large" :loading="activeQuery.isFetching.value || historyQuery.isFetching.value" @click="refreshAll">
          <template #icon><ReloadOutlined /></template>
          Обновить
        </a-button>
      </template>
    </PageHeader>

    <ContentSkeleton v-if="initialLoading" variant="task" />

    <div v-else-if="activeQuery.isError.value && !activeLoaded" class="pf-card">
      <ErrorState
        title="Не удалось загрузить настройки поиска"
        :description="pageError"
        @retry="activeQuery.refetch()"
      />
    </div>

    <template v-else>
      <div class="pf-search-settings__grid">
        <div class="pf-search-settings__main">
          <SearchSettingsEditor v-model="config" />

          <div class="pf-card pf-search-settings__savebar">
            <div class="pf-search-settings__savebar-head">
              <div>
                <strong>Сохранить изменения</strong>
                <p>
                  Каждое сохранение создаёт новую версию словаря. Запуски используют снимок
                  активной версии или персональный снимок из модалки запуска.
                </p>
              </div>
              <a-tag v-if="hasChanges" color="orange">Есть несохранённые изменения</a-tag>
              <a-tag v-else color="green">Сохранено</a-tag>
            </div>

            <div class="pf-search-settings__savebar-row">
              <a-input
                v-model:value="comment"
                placeholder="Комментарий к версии (необязательно)"
                :maxlength="500"
                class="pf-search-settings__comment"
                @press-enter="save"
              />
              <a-button :disabled="!hasChanges || saving" @click="resetEdits">
                <template #icon><UndoOutlined /></template>
                Отменить изменения
              </a-button>
              <a-button
                type="primary"
                :loading="saving"
                :disabled="!hasChanges || saving"
                @click="save"
              >
                <template #icon><SaveOutlined /></template>
                Сохранить версию
              </a-button>
            </div>
          </div>
        </div>

        <SearchPreview :config="config" />
      </div>

      <section class="pf-card pf-search-settings__history">
        <div class="pf-search-settings__history-head">
          <div>
            <h3><HistoryOutlined /> История версий</h3>
            <p>
              Всего версий: {{ historyTotal }}. Можно посмотреть конфиг любой версии и
              восстановить её — будет создана новая версия.
            </p>
          </div>
        </div>

        <a-skeleton v-if="historyQuery.isPending.value" active :paragraph="{ rows: 3 }" />
        <div v-else-if="historyQuery.isError.value" class="pf-search-settings__history-empty">
          <a-alert
            type="error"
            show-icon
            :message="getErrorMessage(historyQuery.error.value)"
          />
        </div>
        <div v-else class="pf-search-settings__history-list">
          <div
            v-for="item in historyItems"
            :key="item.id"
            class="pf-search-settings__history-row"
            :class="{ 'pf-search-settings__history-row--active': item.is_active }"
          >
            <span class="pf-search-settings__history-version pf-mono">v{{ item.version }}</span>
            <div class="pf-search-settings__history-meta">
              <strong>{{ item.is_active ? 'Активная версия' : 'Версия' }} v{{ item.version }}</strong>
              <span>{{ item.comment || 'Без комментария' }}</span>
            </div>
            <div class="pf-search-settings__history-details">
              <span>{{ item.created_by || '—' }}</span>
              <span>{{ formatDateTime(item.created_at) }}</span>
            </div>
            <div class="pf-search-settings__history-actions">
              <a-button size="small" @click="openView(item)">
                <template #icon><EyeOutlined /></template>
                Посмотреть
              </a-button>
              <a-popconfirm
                :title="`Восстановить версию v${item.version}?`"
                ok-text="Восстановить"
                cancel-text="Нет"
                :disabled="item.is_active"
                @confirm="restoreVersion(item.version)"
              >
                <a-button
                  size="small"
                  :disabled="item.is_active"
                  :loading="restoring === item.version"
                >
                  <template #icon><RollbackOutlined /></template>
                  Восстановить
                </a-button>
              </a-popconfirm>
            </div>
          </div>
        </div>
      </section>

      <a-drawer v-model:open="viewOpen" width="min(620px, 100vw)" title="Версия настроек поиска">
        <template v-if="viewSetting">
          <div class="pf-search-settings__view-meta">
            <strong>Версия v{{ viewSetting.version }}</strong>
            <span>{{ viewSetting.comment || 'Без комментария' }}</span>
            <span>{{ viewSetting.created_by || '—' }} · {{ formatDateTime(viewSetting.created_at) }}</span>
          </div>
          <pre class="pf-search-settings__json">{{ JSON.stringify(viewSetting.config, null, 2) }}</pre>
        </template>
      </a-drawer>
    </template>
  </div>
</template>

<style scoped lang="scss">
.pf-search-settings__version {
  padding: 4px 10px;
  border-radius: 99px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pf-primary);
  background: var(--pf-primary-soft);
  white-space: nowrap;
}

.pf-search-settings__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(320px, 0.8fr);
  gap: 18px;
  align-items: start;
}

.pf-search-settings__main {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.pf-search-settings__savebar {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 18px 20px;
}

.pf-search-settings__savebar-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;

  strong {
    display: block;
    font-size: 14px;
    font-weight: 700;
  }

  p {
    margin-top: 3px;
    max-width: 600px;
    font-size: 12px;
    line-height: 1.5;
    color: var(--pf-text-2);
  }
}

.pf-search-settings__savebar-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.pf-search-settings__comment {
  flex: 1 1 220px;
  min-width: 180px;
}

.pf-search-settings__history {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px;
}

.pf-search-settings__history-head {
  h3 {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 16px;
    font-weight: 750;
  }

  p {
    margin-top: 4px;
    font-size: 12.5px;
    color: var(--pf-text-2);
  }
}

.pf-search-settings__history-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pf-search-settings__history-row {
  display: grid;
  grid-template-columns: 50px minmax(0, 1.4fr) minmax(140px, 0.7fr) auto;
  align-items: center;
  gap: 12px;
  padding: 11px 13px;
  border-radius: 12px;
  border: 1px solid var(--pf-border);
  background: var(--pf-surface-2);

  &--active {
    border-color: color-mix(in srgb, var(--pf-primary) 45%, var(--pf-border));
    background: var(--pf-primary-soft);
  }
}

.pf-search-settings__history-version {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 28px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 700;
  color: var(--pf-text);
  background: var(--pf-surface);
  border: 1px solid var(--pf-border);
}

.pf-search-settings__history-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;

  strong {
    font-size: 13px;
    font-weight: 650;
  }

  span {
    font-size: 12px;
    color: var(--pf-text-2);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.pf-search-settings__history-details {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11.5px;
  color: var(--pf-text-2);
  min-width: 0;
}

.pf-search-settings__history-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.pf-search-settings__history-empty {
  font-size: 13px;
  color: var(--pf-text-2);
}

.pf-search-settings__view-meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-bottom: 12px;
  font-size: 12.5px;
  color: var(--pf-text-2);

  strong {
    font-size: 15px;
    color: var(--pf-text);
  }
}

.pf-search-settings__json {
  margin: 0;
  padding: 14px;
  border-radius: 12px;
  background: var(--pf-surface-2);
  border: 1px solid var(--pf-border);
  font-family: ui-monospace, SFMono-Regular, 'Cascadia Code', Menlo, monospace;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--pf-text);
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
}

@media (max-width: 1080px) {
  .pf-search-settings__grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 760px) {
  .pf-search-settings__history-row {
    grid-template-columns: 44px minmax(0, 1fr);
  }

  .pf-search-settings__history-details,
  .pf-search-settings__history-actions {
    grid-column: 2;
    justify-content: flex-start;
    flex-direction: row;
    flex-wrap: wrap;
  }
}
</style>
