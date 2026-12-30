import { onBeforeUnmount, ref, watch, type ComputedRef, type Ref } from 'vue';
import { useQueryClient } from '@tanstack/vue-query';

import type { RunLogResponse, RunResponse } from '@/shared/api/types';
import { createRunSocket, type RunSocket, type SocketStatus } from '@/shared/ws';
import { isTerminalStatus, type RunWsMessage, type WsStatusEvent } from '@/shared/ws/protocol';

export const useTaskMonitor = (runId: Ref<number> | ComputedRef<number>) => {
  const queryClient = useQueryClient();

  const liveRun = ref<RunResponse | null>(null);
  const logs = ref<RunLogResponse[]>([]);
  const connectionStatus = ref<SocketStatus>('connecting');
  const currentSource = ref<string | null>(null);
  const currentSourceStatus = ref<'started' | 'finished' | null>(null);
  const streamError = ref<string | null>(null);

  let socket: RunSocket | null = null;
  let localLogId = -1;

  const disconnect = (): void => {
    socket?.close();
    socket = null;
  };

  const invalidateAfterFinish = (): void => {
    void queryClient.invalidateQueries({ queryKey: ['task', runId.value] });
    void queryClient.invalidateQueries({ queryKey: ['task', runId.value, 'logs'] });
    void queryClient.invalidateQueries({ queryKey: ['task', runId.value, 'items'] });
    void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    void queryClient.invalidateQueries({ queryKey: ['products'] });
  };

  const applyStatusEvent = (event: WsStatusEvent): void => {
    const existing = liveRun.value;
    if (existing) {
      const terminal = isTerminalStatus(event.data.status);
      liveRun.value = {
        ...existing,
        status: event.data.status,
        pages_processed: event.data.pages_processed ?? existing.pages_processed,
        items_found: event.data.items_found ?? existing.items_found,
        errors_count: event.data.errors_count ?? existing.errors_count,
        error_message:
          event.data.error_message !== undefined ? event.data.error_message : existing.error_message,
        finished_at: terminal ? (existing.finished_at ?? new Date().toISOString()) : existing.finished_at,
      };
    }
    if (isTerminalStatus(event.data.status)) {
      invalidateAfterFinish();
    }
  };

  const handleMessage = (message: RunWsMessage): void => {
    if (message.type === 'snapshot') {
      liveRun.value = message.data.run;
      logs.value = message.data.logs.slice(-1000);
      currentSource.value = null;
      currentSourceStatus.value = null;
      return;
    }

    switch (message.type) {
      case 'status':
      case 'result':
        applyStatusEvent(message);
        break;
      case 'stage':
        currentSource.value = message.data.source_key;
        currentSourceStatus.value = message.data.status;
        break;
      case 'progress':
        if (liveRun.value) {
          liveRun.value = {
            ...liveRun.value,
            pages_processed: message.data.pages_processed,
            items_found: message.data.items_found,
            errors_count: message.data.errors_count,
          };
        }
        break;
      case 'log':
        logs.value = [
          ...logs.value,
          {
            id: localLogId--,
            run_id: runId.value,
            level: message.data.level,
            message: message.data.message,
            created_at: message.ts ?? new Date().toISOString(),
          },
        ].slice(-1000);
        break;
      case 'error':
        streamError.value = message.data.message ?? message.data.detail ?? 'Ошибка WebSocket-соединения';
        break;
      case 'command':
        break;
    }
  };

  const connect = (): void => {
    disconnect();
    streamError.value = null;
    connectionStatus.value = 'connecting';
    socket = createRunSocket(runId.value, {
      onMessage: handleMessage,
      onStatus: (status) => {
        connectionStatus.value = status;
      },
    });
    socket.connect();
  };

  const hydrate = (run: RunResponse | null | undefined, initialLogs?: RunLogResponse[]): void => {
    if (run && !liveRun.value) {
      liveRun.value = run;
    }
    if (initialLogs && logs.value.length === 0) {
      logs.value = initialLogs.slice(-200);
    }
  };

  watch(
    runId,
    (id) => {
      if (Number.isFinite(id) && id > 0) {
        liveRun.value = null;
        logs.value = [];
        connect();
      }
    },
    { immediate: true },
  );

  onBeforeUnmount(disconnect);

  return {
    liveRun,
    logs,
    connectionStatus,
    currentSource,
    currentSourceStatus,
    streamError,
    hydrate,
  };
};
