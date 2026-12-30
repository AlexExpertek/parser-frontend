<script setup lang="ts">
import { ExclamationCircleOutlined, ReloadOutlined } from '@ant-design/icons-vue';

withDefaults(
  defineProps<{
    title?: string;
    description?: string;
    showRetry?: boolean;
    retryLabel?: string;
  }>(),
  {
    title: 'Не удалось загрузить данные',
    description: 'Попробуйте повторить запрос ещё раз.',
    showRetry: true,
    retryLabel: 'Повторить',
  },
);

const emit = defineEmits<{ retry: [] }>();
</script>

<template>
  <div class="pf-error-state pf-card">
    <div class="pf-error-state__icon">
      <ExclamationCircleOutlined />
    </div>
    <div class="pf-error-state__content">
      <h3>{{ title }}</h3>
      <p>{{ description }}</p>
      <div class="pf-error-state__actions">
        <a-button v-if="showRetry" type="primary" @click="emit('retry')">
          <template #icon><ReloadOutlined /></template>
          {{ retryLabel }}
        </a-button>
        <slot name="actions" />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.pf-error-state {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 24px;
}

.pf-error-state__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  font-size: 22px;
  color: var(--pf-red);
  background: var(--pf-red-bg);
}

.pf-error-state__content {
  display: flex;
  flex-direction: column;
  gap: 6px;

  h3 {
    font-size: 16px;
    font-weight: 650;
  }

  p {
    color: var(--pf-text-2);
  }
}

.pf-error-state__actions {
  display: flex;
  gap: 10px;
  margin-top: 8px;
  flex-wrap: wrap;
}
</style>
