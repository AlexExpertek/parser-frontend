<script setup lang="ts">
withDefaults(defineProps<{ variant?: 'task' | 'logs' }>(), { variant: 'task' });
</script>

<template>
  <div class="pf-content-skeleton" aria-hidden="true">
    <div class="pf-content-skeleton__stats">
      <div v-for="i in 4" :key="i" class="pf-content-skeleton__stat pf-card">
        <span class="pf-shimmer pf-content-skeleton__line pf-content-skeleton__line--sm" />
        <span class="pf-shimmer pf-content-skeleton__line pf-content-skeleton__line--lg" />
      </div>
    </div>
    <div class="pf-card pf-content-skeleton__panel">
      <div class="pf-content-skeleton__head">
        <span class="pf-shimmer pf-content-skeleton__line pf-content-skeleton__line--md" />
        <span class="pf-shimmer pf-content-skeleton__line pf-content-skeleton__line--sm" />
      </div>
      <template v-if="variant === 'logs'">
        <span
          v-for="i in 8"
          :key="i"
          class="pf-shimmer pf-content-skeleton__log-line"
          :style="{ width: `${45 + ((i * 13) % 45)}%` }"
        />
      </template>
      <template v-else>
        <span
          v-for="i in 6"
          :key="i"
          class="pf-shimmer pf-content-skeleton__row"
          :style="{ width: `${70 + ((i * 7) % 30)}%` }"
        />
      </template>
    </div>
  </div>
</template>

<style scoped lang="scss">
.pf-content-skeleton {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.pf-content-skeleton__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.pf-content-skeleton__stat {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 18px;
}

.pf-content-skeleton__panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 22px;
}

.pf-content-skeleton__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.pf-content-skeleton__line {
  height: 12px;
}

.pf-content-skeleton__line--sm {
  width: 42%;
}

.pf-content-skeleton__line--md {
  width: 32%;
  height: 16px;
}

.pf-content-skeleton__line--lg {
  width: 58%;
  height: 24px;
}

.pf-content-skeleton__row {
  height: 14px;
}

.pf-content-skeleton__log-line {
  height: 11px;
  opacity: 0.8;
}

@media (max-width: 760px) {
  .pf-content-skeleton__stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
