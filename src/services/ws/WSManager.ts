import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { AppState, AppStateStatus } from 'react-native';
import {
  buildWsUrl,
  normalizeServerHost,
  WATCHDOG_CHECK_MS,
  WATCHDOG_SILENCE_MS,
  WS_CHANNELS,
} from '../../constants/markets';
import { SymbolCode } from '../../types/market';
import { ChannelName, ConnectionStatus, SubscriptionKey } from '../../types/ws';

export interface SocketMessageEvent {
  readonly data: string | ArrayBuffer | Blob | ArrayBufferView | null | undefined;
}

export interface SocketLike {
  readyState: number;
  onopen: (() => void) | null;
  onmessage: ((event: SocketMessageEvent) => void) | null;
  onerror: (() => void) | null;
  onclose: (() => void) | null;
  send(data: string): void;
  close(): void;
}

interface SubscriptionEntry {
  count: number;
  channel: ChannelName;
  symbol: SymbolCode;
}

function createNativeSocket(url: string): SocketLike {
  const nativeWs = new WebSocket(url);
  let onOpenHandler: (() => void) | null = null;
  let onMessageHandler: ((event: SocketMessageEvent) => void) | null = null;
  let onErrorHandler: (() => void) | null = null;
  let onCloseHandler: (() => void) | null = null;

  return {
    get readyState() {
      return nativeWs.readyState;
    },
    get onopen() {
      return onOpenHandler;
    },
    set onopen(handler: (() => void) | null) {
      onOpenHandler = handler;
      nativeWs.onopen = handler ? () => handler() : null;
    },
    get onmessage() {
      return onMessageHandler;
    },
    set onmessage(handler: ((event: SocketMessageEvent) => void) | null) {
      onMessageHandler = handler;
      nativeWs.onmessage = handler ? (event) => handler({ data: event.data }) : null;
    },
    get onerror() {
      return onErrorHandler;
    },
    set onerror(handler: (() => void) | null) {
      onErrorHandler = handler;
      nativeWs.onerror = handler ? () => handler() : null;
    },
    get onclose() {
      return onCloseHandler;
    },
    set onclose(handler: (() => void) | null) {
      onCloseHandler = handler;
      nativeWs.onclose = handler ? () => handler() : null;
    },
    send(data: string) {
      nativeWs.send(data);
    },
    close() {
      nativeWs.close();
    },
  };
}

export interface WSManagerDeps {
  createSocket?: (url: string) => SocketLike;
  subscribeNetInfo?: (cb: (isConnected: boolean) => void) => () => void;
  fetchNetConnected?: () => Promise<boolean>;
  subscribeAppState?: (cb: (state: AppStateStatus) => void) => () => void;
  now?: () => number;
  random?: () => number;
}

export interface WSManagerCallbacks {
  onStatusChange?: (status: ConnectionStatus, attempt: number) => void;
  onRawMessage?: (raw: string) => void;
  onChannelReleased?: (channel: ChannelName, symbol: SymbolCode) => void;
  onReconnected?: () => void;
}

const WS_OPEN = 1;
const BASE_BACKOFF_MS = 500;
const MAX_BACKOFF_MS = 15_000;

function makeSubscriptionKey(channel: ChannelName, symbol: SymbolCode): SubscriptionKey {
  return `${channel}:${symbol}`;
}

/**
 * Production WebSocket transport manager implementing:
 * - Singleton connection with reference-counted subscription leases
 * - Per-key subscription versions to drop stale async frames after unmount
 * - 4-state connection lifecycle (connecting / live / reconnecting / offline)
 * - NetInfo offline gating, AppState background pause/resume, and inactivity watchdog
 */
export class WSManager {
  private readonly deps: Required<WSManagerDeps>;
  private callbacks: WSManagerCallbacks = {};
  private host: string = normalizeServerHost('');
  private socket: SocketLike | null = null;
  private status: ConnectionStatus = 'connecting';
  private reconnectAttempt = 0;
  private hasConnectedOnce = false;

  private isNetworkOnline = true;
  private isAppActive = true;
  private isDestroyed = false;

  private desiredSubs = new Map<SubscriptionKey, SubscriptionEntry>();
  private subscriptionVersions = new Map<SubscriptionKey, number>();
  private lastMessageAt = 0;

  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private watchdogTimer: ReturnType<typeof setInterval> | null = null;
  private unsubNetInfo: (() => void) | null = null;
  private unsubAppState: (() => void) | null = null;
  private isInitialized = false;

  constructor(deps: WSManagerDeps = {}) {
    this.deps = {
      createSocket: deps.createSocket ?? createNativeSocket,
      subscribeNetInfo:
        deps.subscribeNetInfo ??
        ((cb) =>
          NetInfo.addEventListener((state: NetInfoState) => {
            cb(state.isConnected !== false);
          })),
      fetchNetConnected:
        deps.fetchNetConnected ??
        (async () => {
          const state = await NetInfo.fetch();
          return state.isConnected !== false;
        }),
      subscribeAppState:
        deps.subscribeAppState ??
        ((cb) => {
          const sub = AppState.addEventListener('change', cb);
          return () => sub.remove();
        }),
      now: deps.now ?? (() => Date.now()),
      random: deps.random ?? (() => Math.random()),
    };
  }

  /** Registers lifecycle listeners once and initiates socket connection. */
  public start(host: string, callbacks: WSManagerCallbacks): void {
    this.callbacks = callbacks;
    this.host = normalizeServerHost(host);
    this.isDestroyed = false;

    if (!this.isInitialized) {
      this.isInitialized = true;
      this.unsubNetInfo = this.deps.subscribeNetInfo(this.handleNetworkChange);
      this.unsubAppState = this.deps.subscribeAppState(this.handleAppStateChange);
      this.startWatchdog();
    }

    this.connect();
  }

  public setCallbacks(callbacks: WSManagerCallbacks): void {
    this.callbacks = callbacks;
  }

  public setHost(host: string): void {
    const normalized = normalizeServerHost(host);
    if (normalized === this.host && this.socket) return;
    this.host = normalized;
    this.reconnectAttempt = 0;
    this.teardownSocket();
    if (this.isNetworkOnline && this.isAppActive) {
      this.connect();
    }
  }

  public getStatus(): ConnectionStatus {
    return this.status;
  }

  public getSubscriptionVersion(channel: ChannelName, symbol: SymbolCode): number {
    return this.subscriptionVersions.get(makeSubscriptionKey(channel, symbol)) ?? 0;
  }

  public isSubscribed(channel: ChannelName, symbol: SymbolCode): boolean {
    return this.desiredSubs.has(makeSubscriptionKey(channel, symbol));
  }

  public getActiveCount(): number {
    return this.desiredSubs.size;
  }

  /**
   * Acquires a subscription lease for `(channel, symbol)`.
   * Sends wire `subscribe` only on `0 -> 1`; returns an idempotent release fn.
   */
  public subscribe(channel: ChannelName, symbol: SymbolCode): () => void {
    const key = makeSubscriptionKey(channel, symbol);
    const existing = this.desiredSubs.get(key);
    const prevCount = existing?.count ?? 0;
    this.desiredSubs.set(key, { count: prevCount + 1, channel, symbol });

    if (prevCount === 0) {
      this.subscriptionVersions.set(key, (this.subscriptionVersions.get(key) ?? 0) + 1);
      this.sendWireSubscribe([{ name: channel, symbols: [symbol] }]);
    }

    let released = false;
    return () => {
      if (released) return;
      released = true;

      const entry = this.desiredSubs.get(key);
      const current = entry?.count ?? 0;
      if (current <= 1) {
        this.desiredSubs.delete(key);
        this.subscriptionVersions.set(key, (this.subscriptionVersions.get(key) ?? 0) + 1);
        this.sendWireUnsubscribe([{ name: channel, symbols: [symbol] }]);
        this.callbacks.onChannelReleased?.(channel, symbol);
      } else if (entry) {
        entry.count = current - 1;
      }
    };
  }

  /** User-initiated retry from Offline/Reconnecting banner. */
  public async retryNow(): Promise<{ connectedAttempted: boolean; offline: boolean }> {
    const online = await this.deps.fetchNetConnected();
    this.isNetworkOnline = online;

    if (!online) {
      this.updateStatus('offline', 0);
      return { connectedAttempted: false, offline: true };
    }

    this.clearReconnectTimer();
    this.reconnectAttempt = 0;
    this.teardownSocket();
    this.connect();
    return { connectedAttempted: true, offline: false };
  }

  /** Cleanly tears down all listeners, timers, and active sockets. */
  public destroy(): void {
    this.isDestroyed = true;
    this.clearReconnectTimer();
    if (this.watchdogTimer) {
      clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    this.unsubNetInfo?.();
    this.unsubNetInfo = null;
    this.unsubAppState?.();
    this.unsubAppState = null;
    this.isInitialized = false;
    this.teardownSocket();
    this.desiredSubs.clear();
  }

  private handleNetworkChange = (online: boolean): void => {
    const wasOffline = !this.isNetworkOnline;
    this.isNetworkOnline = online;

    if (!online) {
      this.clearReconnectTimer();
      this.teardownSocket();
      this.updateStatus('offline', 0);
      return;
    }

    if (wasOffline && this.isAppActive && !this.isDestroyed) {
      this.clearReconnectTimer();
      this.reconnectAttempt = 0;
      this.connect();
    }
  };

  private handleAppStateChange = (nextState: AppStateStatus): void => {
    const nextActive = nextState === 'active';
    if (nextActive === this.isAppActive) return;
    this.isAppActive = nextActive;

    if (!nextActive) {
      // Pause streams on background so mobile OS does not accumulate stale frames.
      this.clearReconnectTimer();
      this.sendAllUnsubscribes();
      this.teardownSocket();
      return;
    }

    if (this.isNetworkOnline && !this.isDestroyed) {
      this.clearReconnectTimer();
      this.reconnectAttempt = 0;
      this.connect();
    }
  };

  private connect(): void {
    if (this.isDestroyed || !this.isNetworkOnline || !this.isAppActive) return;
    if (this.socket && this.socket.readyState === WS_OPEN) return;

    this.teardownSocket();
    this.updateStatus(
      this.hasConnectedOnce ? 'reconnecting' : 'connecting',
      this.reconnectAttempt
    );

    let ws: SocketLike;
    try {
      ws = this.deps.createSocket(buildWsUrl(this.host));
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.socket = ws;

    ws.onopen = () => {
      if (this.socket !== ws || this.isDestroyed) return;
      const wasReconnect = this.hasConnectedOnce;
      this.hasConnectedOnce = true;
      this.reconnectAttempt = 0;
      this.lastMessageAt = this.deps.now();
      this.updateStatus('live', 0);
      this.syncDesiredSubscriptions();
      if (wasReconnect) {
        this.callbacks.onReconnected?.();
      }
    };

    ws.onmessage = (event) => {
      if (this.socket !== ws || this.isDestroyed) return;
      this.lastMessageAt = this.deps.now();
      if (typeof event.data !== 'string') return;

      if (event.data.includes(`"${WS_CHANNELS.SUBSCRIPTIONS}"`)) return;

      this.callbacks.onRawMessage?.(event.data);
    };

    ws.onerror = () => {
      // `onclose` handles reconnection transition.
    };

    ws.onclose = () => {
      if (this.socket !== ws || this.isDestroyed) return;
      this.teardownSocket();
      if (!this.isNetworkOnline) {
        this.updateStatus('offline', 0);
        return;
      }
      if (!this.isAppActive) return;
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect(): void {
    if (
      this.reconnectTimer ||
      this.isDestroyed ||
      !this.isNetworkOnline ||
      !this.isAppActive
    ) {
      return;
    }

    this.reconnectAttempt += 1;
    this.updateStatus('reconnecting', this.reconnectAttempt);

    const exp = Math.min(
      MAX_BACKOFF_MS,
      BASE_BACKOFF_MS * Math.pow(2, this.reconnectAttempt - 1)
    );
    const jitter = 0.5 + this.deps.random() * 0.5;
    const delayMs = Math.round(exp * jitter);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delayMs);
  }

  private startWatchdog(): void {
    if (this.watchdogTimer) return;
    this.watchdogTimer = setInterval(() => {
      if (
        this.isDestroyed ||
        !this.isNetworkOnline ||
        !this.isAppActive ||
        this.status !== 'live' ||
        this.desiredSubs.size === 0
      ) {
        return;
      }

      const elapsed = this.deps.now() - this.lastMessageAt;
      if (elapsed > WATCHDOG_SILENCE_MS) {
        this.teardownSocket();
        this.scheduleReconnect();
      }
    }, WATCHDOG_CHECK_MS);
  }

  private syncDesiredSubscriptions(): void {
    if (this.desiredSubs.size === 0) return;
    const grouped = new Map<ChannelName, SymbolCode[]>();
    for (const { channel, symbol } of this.desiredSubs.values()) {
      const list = grouped.get(channel) ?? [];
      list.push(symbol);
      grouped.set(channel, list);
    }

    const channels = Array.from(grouped.entries()).map(([name, symbols]) => ({
      name,
      symbols,
    }));
    this.sendWireSubscribe(channels);
  }

  private sendAllUnsubscribes(): void {
    if (!this.socket || this.socket.readyState !== WS_OPEN || this.desiredSubs.size === 0)
      return;
    const channelSet = new Set<ChannelName>();
    for (const { channel } of this.desiredSubs.values()) {
      channelSet.add(channel);
    }
    const channels = Array.from(channelSet).map((name) => ({ name }));
    this.sendWireUnsubscribe(channels);
  }

  private sendWireSubscribe(channels: { name: ChannelName; symbols: SymbolCode[] }[]): void {
    if (!this.socket || this.socket.readyState !== WS_OPEN || channels.length === 0) return;
    this.socket.send(
      JSON.stringify({
        type: 'subscribe',
        payload: { channels },
      })
    );
  }

  private sendWireUnsubscribe(
    channels: { name: ChannelName; symbols?: SymbolCode[] }[]
  ): void {
    if (!this.socket || this.socket.readyState !== WS_OPEN || channels.length === 0) return;
    this.socket.send(
      JSON.stringify({
        type: 'unsubscribe',
        payload: { channels },
      })
    );
  }

  private teardownSocket(): void {
    if (!this.socket) return;
    const old = this.socket;
    this.socket = null;
    old.onopen = null;
    old.onmessage = null;
    old.onerror = null;
    old.onclose = null;
    try {
      old.close();
    } catch {
      // Safe close guard.
    }
  }

  private clearReconnectTimer(): void {
    if (!this.reconnectTimer) return;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  private updateStatus(next: ConnectionStatus, attempt: number): void {
    this.status = next;
    this.callbacks.onStatusChange?.(next, attempt);
  }
}

export const wsManager = new WSManager();
