<script setup lang="ts">
import { ref } from 'vue';
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons-vue';

import SourcesTable from '@/widgets/SourcesTable/SourcesTable.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';

const refreshRef = ref<InstanceType<typeof SourcesTable> | null>(null);
</script>

<template>
  <div class="pf-page">
    <PageHeader
      eyebrow="Парсинг"
      title="Источники"
      subtitle="Сайты, которые обходит парсер: добавляйте, редактируйте и отключайте источники"
    >
      <template #actions>
        <a-button @click="refreshRef?.refresh()">
          <template #icon><ReloadOutlined /></template>
          Обновить
        </a-button>
        <a-button type="primary" @click="refreshRef?.openCreate()">
          <template #icon><PlusOutlined /></template>
          Добавить источник
        </a-button>
      </template>
    </PageHeader>

    <SourcesTable ref="refreshRef" />
  </div>
</template>
