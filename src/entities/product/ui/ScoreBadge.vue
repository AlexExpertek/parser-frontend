<script setup lang="ts">
import { computed } from 'vue';

import { formatScore } from '@/shared/lib/format';
import { productScoreTone } from '../model';

const props = withDefaults(
  defineProps<{
    score: number;
    unit?: boolean;
  }>(),
  { unit: false },
);

const tone = computed(() => productScoreTone(props.score));
</script>

<template>
  <span class="pf-score-badge" :class="`pf-score-badge--${tone}`">
    {{ formatScore(score) }}{{ unit ? ' б.' : '' }}
  </span>
</template>

<style scoped lang="scss">
.pf-score-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 54px;
  padding: 4px 9px;
  border-radius: 99px;
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;

  &--high {
    color: var(--pf-green);
    background: var(--pf-green-bg);
  }
  &--mid {
    color: var(--pf-blue);
    background: var(--pf-blue-bg);
  }
  &--low {
    color: var(--pf-amber);
    background: var(--pf-amber-bg);
  }
  &--base {
    color: var(--pf-gray);
    background: var(--pf-gray-bg);
  }
}
</style>
