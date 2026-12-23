import { env } from '@/shared/config/env';
import { createMockRunSocket } from '@/shared/mocks/mockRunSocket';
import { NativeRunSocket, type RunSocket, type RunSocketHandlers } from './runSocket';

export type { RunSocket, RunSocketHandlers } from './runSocket';
export type { SocketStatus } from './runSocket';

export function createRunSocket(runId: number, handlers: RunSocketHandlers): RunSocket {
  return env.useMocks ? createMockRunSocket(runId, handlers) : new NativeRunSocket(runId, handlers);
}
