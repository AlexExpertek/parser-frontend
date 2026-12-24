<script setup lang="ts">
import { useRouter } from 'vue-router';
import { ArrowLeftOutlined } from '@ant-design/icons-vue';

const router = useRouter();
</script>

<template>
  <div class="pf-not-found">
    <a-result status="404" title="404" sub-title="Такой страницы не существует или она была перемещена.">
      <template #extra>
        <a-button type="primary" @click="router.push('/tasks')">
          <template #icon><ArrowLeftOutlined /></template>
          На главную
        </a-button>
      </template>
    </a-result>
  </div>
</template>

<style scoped lang="scss">
.pf-not-found {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 24px;
  background: var(--pf-bg);
}
</style>
