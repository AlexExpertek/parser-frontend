<script setup lang="ts">
import { ref } from 'vue';

import SourcesTable from '@/widgets/SourcesTable/SourcesTable.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';
import { ReloadOutlined } from '@ant-design/icons-vue';

const refreshRef = ref<InstanceType<typeof SourcesTable> | null>(null);
</script>

<template>
  <div class="pf-page">
    <PageHeader
      eyebrow="Парсинг"
      title="Источники"
      subtitle="Сайты, которые обходит парсер, и их параметры — только для просмотра"
    >
      <template #actions>
        <a-button @click="refreshRef?.refresh()">
          <template #icon><ReloadOutlined /></template>
          Обновить
        </a-button>
      </template>
    </PageHeader>

    <SourcesTable ref="refreshRef" />
  </div>
</template>
