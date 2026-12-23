<script setup lang="ts">
import { computed } from 'vue';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  StopOutlined,
  SyncOutlined,
} from '@ant-design/icons-vue';

import type { RunStatus } from '@/shared/api/types';
import { statusLabel } from '@/shared/lib/format';

const props = defineProps<{ status: RunStatus }>();

const iconMap = {
  queued: ClockCircleOutlined,
  running: SyncOutlined,
  completed: CheckCircleOutlined,
  failed: CloseCircleOutlined,
  cancelled: StopOutlined,
} as const;

const icon = computed(() => iconMap[props.status]);
const label = computed(() => statusLabel(props.status));
</script>

<template>
  <span class="pf-status" :class="`pf-status--${status}`">
    <component :is="icon" class="pf-status__icon" :spin="status === 'running'" />
    {{ label }}
  </span>
</template>

<style scoped lang="scss">
.pf-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  line-height: 1.4;
}

.pf-status__icon {
  font-size: 12px;
}

.pf-status--queued {
  color: var(--pf-amber);
  background: var(--pf-amber-bg);
}

.pf-status--running {
  color: var(--pf-blue);
  background: var(--pf-blue-bg);
}

.pf-status--completed {
  color: var(--pf-green);
  background: var(--pf-green-bg);
}

.pf-status--failed {
  color: var(--pf-red);
  background: var(--pf-red-bg);
}

.pf-status--cancelled {
  color: var(--pf-gray);
  background: var(--pf-gray-bg);
}
</style>
