<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { message } from 'ant-design-vue';
import { SearchOutlined } from '@ant-design/icons-vue';

import { deleteIndustry, fetchIndustries, getErrorMessage } from '@/shared/api';
import type { IndustryResponse } from '@/shared/api/types';
import { findIndustry, findIndustryPath } from '@/shared/lib/industries';
import EmptyState from '@/shared/ui/EmptyState.vue';
import ErrorState from '@/shared/ui/ErrorState.vue';
import IndustryFormModal from '@/widgets/IndustryFormModal/IndustryFormModal.vue';
import IndustryTreeItem from './IndustryTreeItem.vue';

const props = defineProps<{
  selectedId?: number;
}>();

const emit = defineEmits<{
  select: [industry: IndustryResponse | null];
}>();

const queryClient = useQueryClient();
const query = useQuery({
  queryKey: ['industries'],
  queryFn: fetchIndustries,
});

const industries = computed<IndustryResponse[]>(() => query.data.value ?? []);
const initialLoading = computed(() => query.isPending.value && industries.value.length === 0);
const search = ref('');
const expandedIds = ref<number[]>([]);
let initialized = false;

const expandAncestors = (industryId: number): void => {
  const path = findIndustryPath(industries.value, industryId);
  if (path.length <= 1) return;
  const next = new Set([...expandedIds.value, ...path.slice(0, -1)]);
  if (next.size !== expandedIds.value.length) {
    expandedIds.value = [...next];
  }
};

watch(
  [industries, () => props.selectedId, () => query.isSuccess.value] as const,
  ([nodes, selectedId, success]) => {
    if (!initialized && nodes.length > 0) {
      expandedIds.value = nodes.map((node) => node.id);
      initialized = true;
    }
    if (selectedId === undefined) return;
    const found = findIndustry(nodes, selectedId);
    if (found) {
      expandAncestors(selectedId);
      emit('select', found);
    } else if (success) {
      emit('select', null);
    }
  },
  { immediate: true },
);

const searchActive = computed(() => search.value.trim().length > 0);

const filteredTree = computed<IndustryResponse[]>(() => {
  const term = search.value.trim().toLowerCase();
  if (!term) return industries.value;

  const filterNodes = (nodes: IndustryResponse[]): IndustryResponse[] => {
    const result: IndustryResponse[] = [];
    for (const node of nodes) {
      const filteredChildren = filterNodes(node.children);
      if (node.name.toLowerCase().includes(term)) {
        result.push({ ...node, children: node.children });
      } else if (filteredChildren.length > 0) {
        result.push({ ...node, children: filteredChildren });
      }
    }
    return result;
  };

  return filterNodes(industries.value);
});

const toggle = (industryId: number): void => {
  const index = expandedIds.value.indexOf(industryId);
  if (index >= 0) {
    expandedIds.value = expandedIds.value.filter((id) => id !== industryId);
  } else {
    expandedIds.value = [...expandedIds.value, industryId];
  }
};

const selectNode = (node: IndustryResponse): void => {
  emit('select', node);
};

const modalOpen = ref(false);
const editing = ref<IndustryResponse | null>(null);
const parentForCreate = ref<IndustryResponse | null>(null);

const openCreateRoot = (): void => {
  editing.value = null;
  parentForCreate.value = null;
  modalOpen.value = true;
};

const openCreateChild = (node: IndustryResponse): void => {
  editing.value = null;
  parentForCreate.value = node;
  modalOpen.value = true;
};

const openEdit = (node: IndustryResponse): void => {
  editing.value = node;
  parentForCreate.value = null;
  modalOpen.value = true;
};

const onSaved = async (saved: IndustryResponse): Promise<void> => {
  expandedIds.value = [
    ...new Set([...expandedIds.value, saved.id, ...(saved.parent_id ? [saved.parent_id] : [])]),
  ];
  await queryClient.invalidateQueries({ queryKey: ['industries'] });
  await queryClient.invalidateQueries({ queryKey: ['products'] });
  await queryClient.invalidateQueries({ queryKey: ['task'] });
  if (saved.id === props.selectedId) emit('select', saved);
};

const removeIndustry = async (node: IndustryResponse): Promise<void> => {
  try {
    await deleteIndustry(node.id);
    message.success('Сфера удалена');
    if (props.selectedId === node.id) emit('select', null);
    await queryClient.invalidateQueries({ queryKey: ['industries'] });
    await queryClient.invalidateQueries({ queryKey: ['products'] });
  } catch (error) {
    message.error(getErrorMessage(error));
  }
};

const refresh = (): void => {
  void query.refetch();
};

defineExpose({ refresh, openCreate: openCreateRoot });
</script>

<template>
  <div class="pf-card pf-industries">
    <div class="pf-industries__toolbar">
      <a-input
        v-model:value="search"
        allow-clear
        placeholder="Поиск по сферам"
        class="pf-industries__search"
      >
        <template #prefix><SearchOutlined /></template>
      </a-input>
    </div>

    <div v-if="initialLoading" class="pf-industries__state">
      <a-skeleton active :paragraph="{ rows: 5 }" />
    </div>

    <div v-else-if="query.isError.value" class="pf-industries__state">
      <ErrorState
        title="Не удалось загрузить сферы"
        :description="getErrorMessage(query.error.value)"
        @retry="query.refetch()"
      />
    </div>

    <div v-else-if="industries.length === 0" class="pf-industries__state">
      <EmptyState
        title="Сфер пока нет"
        description="Добавьте первую сферу, чтобы распределять по ней товары."
      >
        <a-button type="primary" @click="openCreateRoot">Добавить сферу</a-button>
      </EmptyState>
    </div>

    <div v-else class="pf-industries__tree">
      <template v-if="filteredTree.length > 0">
        <IndustryTreeItem
          v-for="node in filteredTree"
          :key="node.id"
          :node="node"
          :depth="0"
          :selected-id="selectedId"
          :expanded-ids="expandedIds"
          :search-active="searchActive"
          @toggle="toggle"
          @select="selectNode"
          @add-child="openCreateChild"
          @edit="openEdit"
          @delete="removeIndustry"
        />
      </template>
      <EmptyState
        v-else
        title="Ничего не найдено"
        description="Попробуйте изменить поисковый запрос."
      />
    </div>

    <IndustryFormModal
      v-model:open="modalOpen"
      :industry="editing"
      :parent="parentForCreate"
      :tree="industries"
      @saved="onSaved"
    />
  </div>
</template>

<style scoped lang="scss">
.pf-industries {
  display: flex;
  flex-direction: column;
  padding: 10px 6px;
  gap: 8px;
}

.pf-industries__search {
  width: 100%;
}

.pf-industries__state {
  padding: 8px 4px;
}

.pf-industries__tree {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 70vh;
  overflow-y: auto;
}
</style>
