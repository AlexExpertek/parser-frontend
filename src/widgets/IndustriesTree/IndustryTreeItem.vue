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
      :style="{ paddingLeft: `${6 + depth * 14}px` }"
    >
      <a-tooltip v-if="hasChildren" :title="isExpanded ? 'Свернуть' : 'Развернуть'">
        <button
          type="button"
          class="pf-industry-node__toggle"
          :aria-label="isExpanded ? 'Свернуть' : 'Развернуть'"
          :aria-expanded="isExpanded"
          @click="emit('toggle', node.id)"
        >
          <DownOutlined v-if="isExpanded" />
          <RightOutlined v-else />
        </button>
      </a-tooltip>
      <span v-else class="pf-industry-node__spacer" />

      <button
        type="button"
        class="pf-industry-node__main"
        :aria-label="`Открыть сферу ${node.name}`"
        @click="emit('select', node)"
      >
        <span class="pf-industry-node__name">
          <FolderOutlined class="pf-industry-node__icon" />
          <span class="pf-industry-node__label">{{ node.name }}</span>
        </span>
        <span v-if="node.description" class="pf-industry-node__desc">{{ node.description }}</span>
      </button>

      <span class="pf-industry-node__count" :title="`Товаров: ${node.items_count}`">
        {{ node.items_count }}
      </span>

      <div class="pf-industry-node__actions">
        <a-tooltip title="Добавить подкатегорию">
          <a-button
            size="small"
            type="text"
            aria-label="Добавить подкатегорию"
            @click="emit('addChild', node)"
          >
            <template #icon><PlusOutlined /></template>
          </a-button>
        </a-tooltip>
        <a-tooltip title="Редактировать">
          <a-button
            size="small"
            type="text"
            aria-label="Редактировать"
            @click="emit('edit', node)"
          >
            <template #icon><EditOutlined /></template>
          </a-button>
        </a-tooltip>
        <a-popconfirm
          title="Удалить сферу?"
          ok-text="Удалить"
          cancel-text="Отмена"
          :ok-button-props="{ size: 'large' }"
          :cancel-button-props="{ size: 'large' }"
          @confirm="emit('delete', node)"
        >
          <a-tooltip title="Удалить">
            <a-button size="small" type="text" danger aria-label="Удалить">
              <template #icon><DeleteOutlined /></template>
            </a-button>
          </a-tooltip>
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
  align-items: flex-start;
  gap: 4px;
  padding: 6px 4px;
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
  width: 20px;
  height: 20px;
  margin-top: 1px;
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
  width: 20px;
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
  display: flex;
  align-items: flex-start;
  gap: 5px;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.32;
  white-space: normal;
}

.pf-industry-node__label {
  display: block;
  min-width: 0;
  overflow-wrap: anywhere;
  word-break: break-word;
  white-space: normal;
}

.pf-industry-node__icon {
  flex: 0 0 auto;
  margin-top: 2px;
  font-size: 12px;
  color: var(--pf-text-3);
}

.pf-industry-node__desc {
  max-width: 100%;
  font-size: 11.5px;
  line-height: 1.3;
  color: var(--pf-text-3);
  overflow-wrap: anywhere;
  word-break: break-word;
  white-space: normal;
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
