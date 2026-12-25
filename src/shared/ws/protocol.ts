import type { LogLevel, RunLogResponse, RunResponse, RunStatus } from '@/shared/api/types';

export interface WsSnapshotMessage {
  type: 'snapshot';
  run_id: number;
  data: {
    run: RunResponse;
    logs: RunLogResponse[];
  };
}

export interface WsEventBase {
  seq?: number;
  run_id: number;
  ts?: string;
}

export interface StatusEventData {
  status: RunStatus;
  pages_processed?: number;
  items_found?: number;
  errors_count?: number;
  error_message?: string | null;
}

export interface StageEventData {
  stage: string;
  source_key: string;
  status: 'started' | 'finished';
}

export interface ProgressEventData {
  source_key?: string;
  pages_processed: number;
  items_found: number;
  errors_count: number;
}

export interface LogEventData {
  level: LogLevel;
  message: string;
}

export interface ErrorEventData {
  message?: string;
  detail?: string;
}

export interface WsStatusEvent extends WsEventBase {
  type: 'status' | 'result';
  data: StatusEventData;
}

export interface WsStageEvent extends WsEventBase {
  type: 'stage';
  data: StageEventData;
}

export interface WsProgressEvent extends WsEventBase {
  type: 'progress';
  data: ProgressEventData;
}

export interface WsLogEvent extends WsEventBase {
  type: 'log';
  data: LogEventData;
}

export interface WsErrorEvent extends WsEventBase {
  type: 'error';
  data: ErrorEventData;
}

export interface WsCommandEvent extends WsEventBase {
  type: 'command';
  data: Record<string, unknown>;
}

export type WsEvent =
  | WsStatusEvent
  | WsStageEvent
  | WsProgressEvent
  | WsLogEvent
  | WsErrorEvent
  | WsCommandEvent;

export type RunWsMessage = WsSnapshotMessage | WsEvent;

export const isTerminalStatus = (status: RunStatus): boolean => {
  return status === 'completed' || status === 'failed' || status === 'cancelled';
};
