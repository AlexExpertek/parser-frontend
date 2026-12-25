import { NativeRunSocket, type RunSocket, type RunSocketHandlers } from './runSocket';

export type { RunSocket, RunSocketHandlers } from './runSocket';
export type { SocketStatus } from './runSocket';

export const createRunSocket = (runId: number, handlers: RunSocketHandlers): RunSocket => {
  return new NativeRunSocket(runId, handlers);
};
