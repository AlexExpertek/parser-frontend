<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { ArrowDownOutlined } from '@ant-design/icons-vue';

import type { RunLogResponse } from '@/shared/api/types';
import type { SocketStatus } from '@/shared/ws';
import { formatTime, logLevelLabel } from '@/shared/lib/format';

const props = defineProps<{
  logs: RunLogResponse[];
  connectionStatus: SocketStatus;
}>();

const bodyRef = ref<HTMLElement | null>(null);
const autoScroll = ref(true);

const connectionMeta = computed(() => {
  switch (props.connectionStatus) {
    case 'connected':
      return { label: 'WebSocket подключён', tone: 'ok' };
    case 'connecting':
      return { label: 'Подключение…', tone: 'pending' };
    case 'reconnecting':
      return { label: 'Переподключение…', tone: 'pending' };
    case 'error':
      return { label: 'Ошибка соединения', tone: 'error' };
    default:
      return { label: 'Соединение закрыто', tone: 'muted' };
  }
});

const scrollToBottom = (): void => {
  const el = bodyRef.value;
  if (!el) return;
  el.scrollTop = el.scrollHeight;
};

const onScroll = (): void => {
  const el = bodyRef.value;
  if (!el) return;
  autoScroll.value = el.scrollHeight - el.scrollTop - el.clientHeight < 36;
};

const jumpToBottom = (): void => {
  autoScroll.value = true;
  scrollToBottom();
};

watch(
  () => props.logs.length,
  async () => {
    if (!autoScroll.value) return;
    await nextTick();
    scrollToBottom();
  },
);

onMounted(async () => {
  await nextTick();
  scrollToBottom();
});
</script>

<template>
  <div class="pf-log-console">
    <div class="pf-log-console__head">
      <span class="pf-log-console__dots" aria-hidden="true">
        <i class="pf-log-console__dot pf-log-console__dot--red" />
        <i class="pf-log-console__dot pf-log-console__dot--amber" />
        <i class="pf-log-console__dot pf-log-console__dot--green" />
      </span>
      <span class="pf-log-console__title">Логи выполнения</span>
      <span class="pf-log-console__count pf-mono">{{ logs.length }}</span>
      <span class="pf-log-console__conn" :class="`pf-log-console__conn--${connectionMeta.tone}`">
        <i class="pf-log-console__conn-dot" />
        {{ connectionMeta.label }}
      </span>
    </div>

    <div ref="bodyRef" class="pf-log-console__body" @scroll.passive="onScroll">
      <div v-if="logs.length === 0" class="pf-log-console__empty">
        Логов пока нет — записи появятся по мере выполнения задачи.
      </div>
      <div
        v-for="log in logs"
        :key="log.id"
        class="pf-log-console__line"
        :class="`pf-log-console__line--${log.level}`"
      >
        <span class="pf-log-console__time">{{ formatTime(log.created_at) }}</span>
        <span class="pf-log-console__level">{{ logLevelLabel(log.level) }}</span>
        <span class="pf-log-console__msg">{{ log.message }}</span>
      </div>
    </div>

    <transition name="pf-fade">
      <button v-if="!autoScroll" type="button" class="pf-log-console__down" @click="jumpToBottom">
        К последним <ArrowDownOutlined />
      </button>
    </transition>
  </div>
</template>

<style scoped lang="scss">
.pf-log-console {
  position: relative;
  overflow: hidden;
  background: var(--pf-console-bg);
  border: 1px solid var(--pf-console-border);
  border-radius: 16px;
  box-shadow: var(--pf-shadow-sm);
  color: #cbd5e1;
}

.pf-log-console__head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--pf-console-border);
  background: rgba(255, 255, 255, 0.02);
}

.pf-log-console__dots {
  display: inline-flex;
  gap: 6px;
}

.pf-log-console__dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;

  &--red {
    background: #fb7185;
  }
  &--amber {
    background: #fbbf24;
  }
  &--green {
    background: #34d399;
  }
}

.pf-log-console__title {
  font-size: 13px;
  font-weight: 600;
  color: #e2e8f0;
}

.pf-log-console__count {
  padding: 1px 7px;
  border-radius: 99px;
  font-size: 11px;
  background: rgba(148, 163, 184, 0.16);
  color: #94a3b8;
}

.pf-log-console__conn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
  font-size: 12px;
  color: #94a3b8;
}

.pf-log-console__conn-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #64748b;
}

.pf-log-console__conn--ok .pf-log-console__conn-dot {
  background: #34d399;
  box-shadow: 0 0 0 3px rgba(52, 211, 153, 0.16);
}

.pf-log-console__conn--pending .pf-log-console__conn-dot {
  background: #fbbf24;
  animation: pfPulse 1.4s ease-in-out infinite;
}

.pf-log-console__conn--error .pf-log-console__conn-dot {
  background: #fb7185;
}

.pf-log-console__body {
  height: 400px;
  overflow-y: auto;
  padding: 12px 16px 18px;
  font-family: ui-monospace, SFMono-Regular, 'Cascadia Code', 'Segoe UI Mono', Menlo, monospace;
  font-size: 12.5px;
  line-height: 1.65;
}

.pf-log-console__empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: #64748b;
  font-family: 'Inter Variable', 'Inter', sans-serif;
  font-size: 13px;
}

.pf-log-console__line {
  display: grid;
  grid-template-columns: 74px 58px 1fr;
  gap: 10px;
  padding: 2px 0;
  align-items: baseline;
  border-radius: 4px;

  &--warning {
    background: rgba(251, 191, 36, 0.06);
  }

  &--error {
    background: rgba(251, 113, 133, 0.08);
  }
}

.pf-log-console__time {
  color: #64748b;
  user-select: none;
}

.pf-log-console__level {
  font-weight: 700;
  font-size: 11px;
  letter-spacing: 0.04em;
  color: #7dd3fc;

  .pf-log-console__line--warning & {
    color: #fbbf24;
  }

  .pf-log-console__line--error & {
    color: #fb7185;
  }
}

.pf-log-console__msg {
  color: #dbe7f5;
  word-break: break-word;

  .pf-log-console__line--warning & {
    color: #fde68a;
  }

  .pf-log-console__line--error & {
    color: #fecdd3;
  }
}

.pf-log-console__down {
  position: absolute;
  right: 18px;
  bottom: 16px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  border-radius: 99px;
  font-size: 12px;
  font-weight: 600;
  color: #e2e8f0;
  background: rgba(15, 23, 42, 0.88);
  backdrop-filter: blur(8px);
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
  transition: transform 0.15s ease, background-color 0.15s ease;

  &:hover {
    transform: translateY(-1px);
    background: rgba(30, 41, 59, 0.95);
  }
}

.pf-fade-enter-active,
.pf-fade-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.pf-fade-enter-from,
.pf-fade-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

@media (max-width: 640px) {
  .pf-log-console__line {
    grid-template-columns: 64px 46px 1fr;
    gap: 8px;
  }

  .pf-log-console__body {
    height: 340px;
    padding: 10px 12px 16px;
  }

  .pf-log-console__conn {
    font-size: 11px;
  }
}
</style>
