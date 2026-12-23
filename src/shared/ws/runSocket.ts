import { env } from '@/shared/config/env';
import { TOKEN_KEY } from '@/shared/api/client';
import type { RunWsMessage } from './protocol';

export type SocketStatus = 'connecting' | 'connected' | 'reconnecting' | 'error' | 'closed';

export interface RunSocketHandlers {
  onMessage: (message: RunWsMessage) => void;
  onStatus: (status: SocketStatus) => void;
}

export interface RunSocket {
  connect: () => void;
  close: () => void;
}

export class NativeRunSocket implements RunSocket {
  private ws: WebSocket | null = null;
  private closedManually = false;
  private attempt = 0;
  private reconnectTimer: number | null = null;

  constructor(
    private readonly runId: number,
    private readonly handlers: RunSocketHandlers,
  ) {}

  connect(): void {
    this.closedManually = false;
    this.open();
  }

  private open(): void {
    this.handlers.onStatus(this.attempt === 0 ? 'connecting' : 'reconnecting');
    const token = sessionStorage.getItem(TOKEN_KEY) ?? '';
    const url = `${env.wsUrl}/ws/runs/${this.runId}?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.attempt = 0;
      this.handlers.onStatus('connected');
    };

    ws.onmessage = (event: MessageEvent) => {
      try {
        const parsed = JSON.parse(String(event.data)) as RunWsMessage;
        this.handlers.onMessage(parsed);
      } catch {
        // ignore malformed frames
      }
    };

    ws.onerror = () => {
      this.handlers.onStatus('error');
    };

    ws.onclose = (event: CloseEvent) => {
      this.ws = null;
      if (this.closedManually) {
        this.handlers.onStatus('closed');
        return;
      }
      if (event.code === 4401) {
        window.dispatchEvent(new CustomEvent('pf:unauthorized'));
        this.handlers.onStatus('error');
        return;
      }
      if (event.code === 4404) {
        this.handlers.onStatus('error');
        return;
      }
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect(): void {
    this.attempt += 1;
    this.handlers.onStatus('reconnecting');
    const delay = Math.min(1000 * 2 ** (this.attempt - 1), 15_000) + Math.random() * 250;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.open();
    }, delay);
  }

  close(): void {
    this.closedManually = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.handlers.onStatus('closed');
  }
}
