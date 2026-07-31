/**
 * ResilientPort — long-lived chrome.runtime.connect with reconnect-on-disconnect.
 * The port dies when the service worker sleeps; we queue and replay.
 */

import { logger } from "./logger";

export type PortMessage = { type: string; payload?: unknown };

type Handler = (msg: PortMessage) => void;

export class ResilientPort {
  private port: chrome.runtime.Port | null = null;
  private readonly name: string;
  private readonly handlers = new Set<Handler>();
  private queue: PortMessage[] = [];
  private reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  private closed = false;

  constructor(name: string) {
    this.name = name;
    this.connect();
  }

  private connect(): void {
    if (this.closed) return;
    try {
      this.port = chrome.runtime.connect({ name: this.name });
      this.port.onMessage.addListener((msg: PortMessage) => {
        for (const h of this.handlers) h(msg);
      });
      this.port.onDisconnect.addListener(() => {
        this.port = null;
        this.scheduleReconnect();
      });
      // Replay queued messages
      const q = this.queue.splice(0);
      for (const m of q) this.post(m);
    } catch (err) {
      logger.warn("port connect failed", err);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.closed || this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = undefined;
      this.connect();
    }, 500);
  }

  post(msg: PortMessage): void {
    if (this.port) {
      try {
        this.port.postMessage(msg);
        return;
      } catch {
        this.port = null;
      }
    }
    this.queue.push(msg);
    if (this.queue.length > 200) this.queue.shift();
    this.scheduleReconnect();
  }

  onMessage(handler: Handler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  dispose(): void {
    this.closed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    try {
      this.port?.disconnect();
    } catch {
      /* ignore */
    }
    this.port = null;
  }
}
