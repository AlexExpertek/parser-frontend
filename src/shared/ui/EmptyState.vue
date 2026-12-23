<script setup lang="ts">
import { InboxOutlined } from '@ant-design/icons-vue';

withDefaults(
  defineProps<{
    title?: string;
    description?: string;
  }>(),
  {
    title: 'Данных пока нет',
    description: '',
  },
);
</script>

<template>
  <div class="pf-empty-state">
    <div class="pf-empty-state__icon">
      <InboxOutlined />
    </div>
    <h3>{{ title }}</h3>
    <p v-if="description">{{ description }}</p>
    <div v-if="$slots.default" class="pf-empty-state__action">
      <slot />
    </div>
  </div>
</template>

<style scoped lang="scss">
.pf-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 44px 20px;
  text-align: center;
}

.pf-empty-state__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 58px;
  margin-bottom: 8px;
  border-radius: 18px;
  font-size: 28px;
  color: var(--pf-primary);
  background: var(--pf-primary-soft);
}

.pf-empty-state h3 {
  font-size: 16px;
  font-weight: 650;
}

.pf-empty-state p {
  max-width: 420px;
  color: var(--pf-text-2);
}

.pf-empty-state__action {
  margin-top: 10px;
}
</style>
