<script setup lang="ts">
import { ref } from 'vue';
import { ReloadOutlined } from '@ant-design/icons-vue';

import CompaniesExplorer from '@/widgets/CompaniesExplorer/CompaniesExplorer.vue';
import PageHeader from '@/shared/ui/PageHeader.vue';

const explorerRef = ref<InstanceType<typeof CompaniesExplorer> | null>(null);
</script>

<template>
  <div class="pf-page">
    <PageHeader
      eyebrow="Компании"
      title="Компании"
      subtitle="Производители из Чекко и каталогов: загрузите контакты, создайте источник и обходите сайт парсером"
    >
      <template #actions>
        <a-button size="large" @click="explorerRef?.refresh()">
          <template #icon><ReloadOutlined /></template>
          Обновить
        </a-button>
      </template>
    </PageHeader>

    <CompaniesExplorer ref="explorerRef" />
  </div>
</template>
