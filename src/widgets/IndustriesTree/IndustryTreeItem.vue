<script setup lang="ts">
import { computed } from 'vue';
import {
  DeleteOutlined,
  DownOutlined,
  EditOutlined,
  FolderOutlined,
  PlusOutlined,
  RightOutlined,
} from '@ant-design/icons-vue';

import type { IndustryResponse } from '@/shared/api/types';

defineOptions({ name: 'IndustryTreeItem' });

const props = defineProps<{
  node: IndustryResponse;
  depth: number;
  selectedId?: number;
  expandedIds: number[];
  searchActive: boolean;
}>();

const emit = defineEmits<{
  toggle: [industryId: number];
  select: [node: IndustryResponse];
  addChild: [node: IndustryResponse];
  edit: [node: IndustryResponse];
  delete: [node: IndustryResponse];
}>();

const hasChildren = computed(() => props.node.children.length > 0);
const isExpanded = computed(
  () => props.searchActive || props.expandedIds.includes(props.node.id),
);
</script>

<template>
  <div class="pf-industry-node">
    <div
      class="pf-industry-node__row"
      :class="{ 'pf-industry-node__row--selected': selectedId === node.id }"
      :style="{ paddingLeft: `${10 + depth * 18}px` }"
    >
      <button
        v-if="hasChildren"
        type="button"
        class="pf-industry-node__toggle"
        :title="isExpanded ? 'Свернуть' : 'Развернуть'"
        :aria-label="isExpanded ? 'Свернуть' : 'Развернуть'"
        :aria-expanded="isExpanded"
        @click="emit('toggle', node.id)"
      >
        <DownOutlined v-if="isExpanded" />
        <RightOutlined v-else />
      </button>
      <span v-else class="pf-industry-node__spacer" />

      <button
        type="button"
        class="pf-industry-node__main"
        :aria-label="`Открыть сферу ${node.name}`"
        @click="emit('select', node)"
      >
        <span class="pf-industry-node__name">
          <FolderOutlined class="pf-industry-node__icon" />
          {{ node.name }}
        </span>
        <span v-if="node.description" class="pf-industry-node__desc">{{ node.description }}</span>
      </button>

      <span class="pf-industry-node__count" :title="`Товаров: ${node.items_count}`">
        {{ node.items_count }}
      </span>

      <div class="pf-industry-node__actions">
        <a-button
          size="small"
          type="text"
          title="Добавить подкатегорию"
          aria-label="Добавить подкатегорию"
          @click="emit('addChild', node)"
        >
          <template #icon><PlusOutlined /></template>
        </a-button>
        <a-button
          size="small"
          type="text"
          title="Редактировать"
          aria-label="Редактировать"
          @click="emit('edit', node)"
        >
          <template #icon><EditOutlined /></template>
        </a-button>
        <a-popconfirm
          title="Удалить сферу?"
          ok-text="Удалить"
          cancel-text="Отмена"
          @confirm="emit('delete', node)"
        >
          <a-button size="small" type="text" danger title="Удалить" aria-label="Удалить">
            <template #icon><DeleteOutlined /></template>
          </a-button>
        </a-popconfirm>
      </div>
    </div>

    <div v-if="hasChildren && isExpanded" class="pf-industry-node__children">
      <IndustryTreeItem
        v-for="child in node.children"
        :key="child.id"
        :node="child"
        :depth="depth + 1"
        :selected-id="selectedId"
        :expanded-ids="expandedIds"
        :search-active="searchActive"
        @toggle="emit('toggle', $event)"
        @select="emit('select', $event)"
        @add-child="emit('addChild', $event)"
        @edit="emit('edit', $event)"
        @delete="emit('delete', $event)"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.pf-industry-node__row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px 6px 10px;
  border-radius: 9px;
  transition: background-color 0.15s ease;

  &:hover {
    background: var(--pf-surface-2);
  }

  &--selected {
    background: var(--pf-primary-soft);

    .pf-industry-node__name {
      color: var(--pf-primary);
    }
  }
}

.pf-industry-node__toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--pf-text-3);
  font-size: 10px;
  cursor: pointer;

  &:hover {
    background: var(--pf-border);
    color: var(--pf-text);
  }
}

.pf-industry-node__spacer {
  flex: 0 0 auto;
  width: 22px;
}

.pf-industry-node__main {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  flex: 1 1 auto;
  min-width: 0;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--pf-text);
  text-align: left;
  cursor: pointer;
}

.pf-industry-node__name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  font-size: 13.5px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pf-industry-node__icon {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pf-text-3);
}

.pf-industry-node__desc {
  max-width: 100%;
  font-size: 11.5px;
  color: var(--pf-text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pf-industry-node__count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  min-width: 24px;
  height: 20px;
  padding: 0 7px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 700;
  color: var(--pf-text-2);
  background: var(--pf-surface-2);
  border: 1px solid var(--pf-border);
}

.pf-industry-node__actions {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 2px;
  opacity: 0.65;

  .pf-industry-node__row:hover & {
    opacity: 1;
  }
}
</style>
