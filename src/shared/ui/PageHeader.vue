<script setup lang="ts">
defineProps<{
  title: string;
  subtitle?: string;
  eyebrow?: string;
}>();
</script>

<template>
  <header class="pf-page-header">
    <div class="pf-page-header__text">
      <span v-if="eyebrow" class="pf-page-header__eyebrow">{{ eyebrow }}</span>
      <h1 class="pf-page-header__title">{{ title }}</h1>
      <p v-if="subtitle" class="pf-page-header__subtitle">{{ subtitle }}</p>
    </div>
    <div class="pf-page-header__actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<style scoped lang="scss">
.pf-page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.pf-page-header__text {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.pf-page-header__eyebrow {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--pf-primary);
}

.pf-page-header__title {
  font-size: 26px;
  font-weight: 750;
  letter-spacing: -0.02em;
  line-height: 1.2;
  color: var(--pf-text);
}

.pf-page-header__subtitle {
  color: var(--pf-text-2);
  font-size: 14px;
}

.pf-page-header__actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

@media (max-width: 640px) {
  .pf-page-header__title {
    font-size: 22px;
  }
}
</style>
