import type { RunSocket, RunSocketHandlers } from '@/shared/ws/runSocket';
import type { RunLogResponse, RunResponse, RunStatus } from '@/shared/api/types';
import { addMockItemsForRun, appendMockLog, findMockRun, getMockLogs, mockSources } from './db';

const nowIso = (): string => new Date().toISOString();

export function createMockRunSocket(runId: number, handlers: RunSocketHandlers): RunSocket {
  let closed = false;
  let timer: number | null = null;
  let seq = 0;
  let tick = 0;
  let currentSourceKey: string | null = null;

  const clearTimer = (): void => {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
  };

  const schedule = (fn: () => void, ms: number): void => {
    clearTimer();
    timer = window.setTimeout(() => {
      timer = null;
      if (!closed) fn();
    }, ms);
  };

  const emitLog = (log: RunLogResponse): void => {
    if (closed) return;
    handlers.onMessage({
      type: 'log',
      run_id: runId,
      seq: ++seq,
      ts: log.created_at,
      data: { level: log.level, message: log.message },
    });
  };

  const emitStatus = (status: RunStatus, run: RunResponse): void => {
    if (closed) return;
    handlers.onMessage({
      type: 'status',
      run_id: runId,
      seq: ++seq,
      ts: nowIso(),
      data: {
        status,
        pages_processed: run.pages_processed,
        items_found: run.items_found,
        errors_count: run.errors_count,
        error_message: run.error_message,
      },
    });
  };

  const emitStage = (sourceKey: string, status: 'started' | 'finished'): void => {
    if (closed) return;
    handlers.onMessage({
      type: 'stage',
      run_id: runId,
      seq: ++seq,
      ts: nowIso(),
      data: { stage: 'source', source_key: sourceKey, status },
    });
  };

  const finishCancelled = (run: RunResponse): void => {
    if (currentSourceKey) {
      emitStage(currentSourceKey, 'finished');
      currentSourceKey = null;
    }
    run.status = 'cancelled';
    run.finished_at = nowIso();
    const log = appendMockLog(runId, 'warning', 'Запуск отменён пользователем');
    emitLog(log);
    handlers.onMessage({
      type: 'result',
      run_id: runId,
      seq: ++seq,
      ts: nowIso(),
      data: {
        status: 'cancelled',
        pages_processed: run.pages_processed,
        items_found: run.items_found,
        errors_count: run.errors_count,
      },
    });
  };

  const step = (): void => {
    const run = findMockRun(runId);
    if (!run) return;

    if (run.cancel_requested) {
      finishCancelled(run);
      return;
    }

    if (run.status === 'queued') {
      run.status = 'running';
      run.started_at = nowIso();
      const log = appendMockLog(runId, 'info', 'Запуск парсера начат');
      emitLog(log);
      emitStatus('running', run);
      tick = 0;
      schedule(step, 1000);
      return;
    }

    if (run.status !== 'running') return;

    tick += 1;
    const enabledSources = mockSources.filter((source) => source.enabled);
    const source = enabledSources[(tick - 1) % enabledSources.length];
    if (!source) return;

    if (currentSourceKey && currentSourceKey !== source.key) {
      emitStage(currentSourceKey, 'finished');
      currentSourceKey = null;
    }
    if (currentSourceKey === null) {
      currentSourceKey = source.key;
      emitStage(source.key, 'started');
      const sourceLog = appendMockLog(runId, 'info', `Источник: ${source.name} (${source.base_url})`);
      emitLog(sourceLog);
    }

    const pagesIncrement = 2 + (tick % 3);
    const itemsIncrement = tick % 2 === 0 ? 1 : 0;
    run.pages_processed += pagesIncrement;
    run.items_found += itemsIncrement;

    if (tick === 4) {
      const warning = appendMockLog(
        runId,
        'warning',
        `Пропущена страница ${source.base_url}search — исключена шаблоном`,
      );
      emitLog(warning);
    } else {
      const progressLog = appendMockLog(
        runId,
        'info',
        `Обработано страниц: ${run.pages_processed}, найдено товаров: ${run.items_found}`,
      );
      emitLog(progressLog);
    }

    handlers.onMessage({
      type: 'progress',
      run_id: runId,
      seq: ++seq,
      ts: nowIso(),
      data: {
        source_key: source.key,
        pages_processed: run.pages_processed,
        items_found: run.items_found,
        errors_count: run.errors_count,
      },
    });

    if (tick >= 8) {
      if (currentSourceKey) {
        emitStage(currentSourceKey, 'finished');
        currentSourceKey = null;
      }
      run.status = 'completed';
      run.finished_at = nowIso();
      addMockItemsForRun(runId, 3);
      const finishLog = appendMockLog(runId, 'info', 'Обход завершён');
      emitLog(finishLog);
      handlers.onMessage({
        type: 'result',
        run_id: runId,
        seq: ++seq,
        ts: nowIso(),
        data: {
          status: 'completed',
          pages_processed: run.pages_processed,
          items_found: run.items_found,
          errors_count: run.errors_count,
        },
      });
      return;
    }

    schedule(step, 900);
  };

  const start = (): void => {
    handlers.onStatus('connecting');
    schedule(() => {
      const run = findMockRun(runId);
      handlers.onStatus('connected');
      if (!run) {
        handlers.onMessage({
          type: 'error',
          run_id: runId,
          ts: nowIso(),
          data: { message: 'Задача не найдена' },
        });
        handlers.onStatus('error');
        return;
      }
      handlers.onMessage({
        type: 'snapshot',
        run_id: runId,
        data: {
          run: { ...run },
          logs: getMockLogs(runId, 200).items,
        },
      });
      if (run.status === 'queued' || run.status === 'running') {
        tick = 0;
        schedule(step, 900);
      }
    }, 350);
  };

  return {
    connect: start,
    close: () => {
      closed = true;
      clearTimer();
      handlers.onStatus('closed');
    },
  };
}
