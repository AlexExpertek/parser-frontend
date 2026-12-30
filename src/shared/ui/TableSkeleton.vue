<script setup lang="ts">
withDefaults(defineProps<{ rows?: number }>(), { rows: 6 });
</script>

<template>
  <div class="pf-table-skeleton pf-card" aria-hidden="true">
    <div class="pf-table-skeleton__head">
      <span v-for="i in 5" :key="i" class="pf-shimmer" />
    </div>
    <div v-for="row in rows" :key="row" class="pf-table-skeleton__row">
      <span class="pf-shimmer pf-table-skeleton__id" />
      <span class="pf-shimmer pf-table-skeleton__status" />
      <span class="pf-shimmer pf-table-skeleton__main" />
      <span class="pf-shimmer pf-table-skeleton__small" />
      <span class="pf-shimmer pf-table-skeleton__small" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.pf-table-skeleton {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pf-table-skeleton__head,
.pf-table-skeleton__row {
  display: grid;
  grid-template-columns: 64px 120px 1fr 110px 110px;
  align-items: center;
  gap: 16px;
}

.pf-table-skeleton__head span {
  height: 10px;
  opacity: 0.75;
}

.pf-table-skeleton__row span {
  height: 14px;
}

.pf-table-skeleton__small {
  max-width: 80px;
}

@media (max-width: 760px) {
  .pf-table-skeleton__head,
  .pf-table-skeleton__row {
    grid-template-columns: 48px 92px 1fr;
  }

  .pf-table-skeleton__row span:nth-child(n + 4),
  .pf-table-skeleton__head span:nth-child(n + 4) {
    display: none;
  }
}
</style>
