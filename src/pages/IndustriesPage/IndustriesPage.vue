<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons-vue';

import type { IndustryResponse } from '@/shared/api/types';
import EmptyState from '@/shared/ui/EmptyState.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';
import IndustriesTree from '@/widgets/IndustriesTree/IndustriesTree.vue';
import ProductsExplorer from '@/widgets/ProductsExplorer/ProductsExplorer.vue';

const route = useRoute();
const router = useRouter();

const queryPositiveInt = (value: unknown): number | undefined => {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== 'string' || !raw) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.trunc(parsed) : undefined;
};

const treeRef = ref<InstanceType<typeof IndustriesTree> | null>(null);
const selectedId = ref<number | undefined>(queryPositiveInt(route.query.industry_id));
const selected = ref<IndustryResponse | null>(null);

const selectedTitle = computed(() => selected.value?.name ?? '');

watch(
  () => route.query.industry_id,
  (value) => {
    const nextId = queryPositiveInt(value);
    if (nextId !== selectedId.value) {
      selectedId.value = nextId;
      selected.value = null;
    }
  },
);

const selectIndustry = (node: IndustryResponse | null): void => {
  selected.value = node;
  selectedId.value = node?.id;
  const current = queryPositiveInt(route.query.industry_id);
  if (current === node?.id) return;
  const nextQuery = { ...route.query };
  if (node) {
    nextQuery.industry_id = String(node.id);
  } else {
    delete nextQuery.industry_id;
  }
  void router.replace({ query: nextQuery });
};
</script>

<template>
  <div class="pf-page">
    <PageHeader
      eyebrow="Парсинг"
      title="Сферы"
      subtitle="Дерево сфер и подкатегорий: выберите сферу, чтобы посмотреть её товары"
    >
      <template #actions>
        <a-button size="large" @click="treeRef?.refresh()">
          <template #icon><ReloadOutlined /></template>
          Обновить
        </a-button>
        <a-button type="primary" size="large" @click="treeRef?.openCreate()">
          <template #icon><PlusOutlined /></template>
          Добавить сферу
        </a-button>
      </template>
    </PageHeader>

    <div class="pf-spheres">
      <div class="pf-spheres__tree">
        <IndustriesTree ref="treeRef" :selected-id="selectedId" @select="selectIndustry" />
      </div>

      <div class="pf-spheres__content">
        <template v-if="selectedId !== undefined">
          <div class="pf-card pf-spheres__title">
            <div>
              <span class="pf-spheres__eyebrow">Товары сферы</span>
              <strong>{{ selectedTitle || `Сфера #${selectedId}` }}</strong>
            </div>
            <span class="pf-muted">С учётом подкатегорий</span>
          </div>
          <ProductsExplorer :industry-id="selectedId" :show-run-filter="false" />
        </template>

        <div v-else class="pf-card pf-spheres__placeholder">
          <EmptyState
            title="Выберите сферу"
            description="Выберите сферу в дереве слева, чтобы посмотреть её товары."
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.pf-spheres {
  display: grid;
  grid-template-columns: minmax(300px, 390px) minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}

.pf-spheres__tree {
  min-width: 0;
}

.pf-spheres__content {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.pf-spheres__title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  flex-wrap: wrap;

  div {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  strong {
    font-size: 16px;
    font-weight: 700;
    color: var(--pf-text);
  }
}

.pf-spheres__eyebrow {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--pf-text-3);
}

.pf-spheres__placeholder {
  padding: 8px 0;
}

@media (max-width: 960px) {
  .pf-spheres {
    grid-template-columns: 1fr;
  }
}
</style>
