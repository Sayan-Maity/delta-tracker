import { AppStateStatus } from 'react-native';
import { WATCHDOG_CHECK_MS, WATCHDOG_SILENCE_MS } from '../constants/markets';
import { SocketLike, SocketMessageEvent, WSManager } from '../services/ws/WSManager';
import { ConnectionStatus } from '../types/ws';
import { JsonValue } from '../utils/json.utils';

class MockSocket implements SocketLike {
  public readyState = 0;
  public onopen: (() => void) | null = null;
  public onmessage: ((event: SocketMessageEvent) => void) | null = null;
  public onerror: (() => void) | null = null;
  public onclose: (() => void) | null = null;
  public sent: string[] = [];
  public closed = false;

  constructor(public readonly url: string) {}

  send(data: string): void {
    this.sent.push(data);
  }

  close(): void {
    this.closed = true;
    this.readyState = 3;
  }

  triggerOpen(): void {
    this.readyState = 1;
    this.onopen?.();
  }

  triggerMessage(payload: JsonValue): void {
    this.onmessage?.({ data: JSON.stringify(payload) });
  }

  triggerClose(): void {
    this.readyState = 3;
    this.onclose?.();
  }
}

describe('WSManager', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  function setupHarness() {
    let currentSocket: MockSocket | null = null;
    const createdSockets: MockSocket[] = [];
    let netListener: ((online: boolean) => void) | null = null;
    let appListener: ((state: AppStateStatus) => void) | null = null;
    let netOnline = true;
    let nowMs = 1_000_000;
    const statuses: { status: ConnectionStatus; attempt: number }[] = [];
    const released: { channel: string; symbol: string }[] = [];

    const manager = new WSManager({
      createSocket: (url) => {
        const s = new MockSocket(url);
        currentSocket = s;
        createdSockets.push(s);
        return s;
      },
      subscribeNetInfo: (cb) => {
        netListener = cb;
        return () => {
          netListener = null;
        };
      },
      fetchNetConnected: async () => netOnline,
      subscribeAppState: (cb) => {
        appListener = cb;
        return () => {
          appListener = null;
        };
      },
      now: () => nowMs,
      random: () => 0.5,
    });

    manager.start('localhost', {
      onStatusChange: (status, attempt) => statuses.push({ status, attempt }),
      onChannelReleased: (channel, symbol) => released.push({ channel, symbol }),
    });

    return {
      manager,
      getSocket: () => currentSocket!,
      createdSockets,
      emitNet: (online: boolean) => {
        netOnline = online;
        netListener?.(online);
      },
      emitAppState: (state: AppStateStatus) => appListener?.(state),
      advanceTime: (ms: number) => {
        nowMs += ms;
        jest.advanceTimersByTime(ms);
      },
      statuses,
      released,
    };
  }

  it('ref-counts overlapping subscriptions and prevents duplicate wire messages', () => {
    const h = setupHarness();
    const sock = h.getSocket();
    sock.triggerOpen();

    const release1 = h.manager.subscribe('v2/ticker', 'BTCUSD');
    const release2 = h.manager.subscribe('v2/ticker', 'BTCUSD');

    expect(sock.sent).toHaveLength(1);
    expect(JSON.parse(sock.sent[0])).toEqual({
      type: 'subscribe',
      payload: { channels: [{ name: 'v2/ticker', symbols: ['BTCUSD'] }] },
    });

    const versionBeforeRelease = h.manager.getSubscriptionVersion('v2/ticker', 'BTCUSD');

    // First release decrements 2 -> 1 without unsubscribing on wire.
    release1();
    release1(); // Idempotent double-call guard
    expect(sock.sent).toHaveLength(1);
    expect(h.released).toHaveLength(0);

    // Final release decrements 1 -> 0, sends unsubscribe, and bumps subscriptionVersion.
    release2();
    expect(sock.sent).toHaveLength(2);
    expect(JSON.parse(sock.sent[1])).toEqual({
      type: 'unsubscribe',
      payload: { channels: [{ name: 'v2/ticker', symbols: ['BTCUSD'] }] },
    });
    expect(h.released).toEqual([{ channel: 'v2/ticker', symbol: 'BTCUSD' }]);
    expect(h.manager.getSubscriptionVersion('v2/ticker', 'BTCUSD')).toBeGreaterThan(
      versionBeforeRelease
    );

    h.manager.destroy();
  });

  it('transitions to offline when NetInfo drops and resumes cleanly on reconnect', async () => {
    const h = setupHarness();
    const firstSock = h.getSocket();
    firstSock.triggerOpen();
    h.manager.subscribe('l2_orderbook', 'ETHUSD');

    // Turn off internet -> offline state, socket handlers nulled & closed
    h.emitNet(false);
    expect(h.manager.getStatus()).toBe('offline');
    expect(firstSock.closed).toBe(true);
    expect(firstSock.onmessage).toBeNull();
    expect(firstSock.onclose).toBeNull();

    // Retry while offline returns offline feedback without dialing
    const retryRes = await h.manager.retryNow();
    expect(retryRes).toEqual({ connectedAttempted: false, offline: true });
    expect(h.createdSockets).toHaveLength(1);

    // Turn internet back on -> immediate reconnect & resubscribe
    h.emitNet(true);
    expect(h.createdSockets).toHaveLength(2);
    const secondSock = h.getSocket();
    secondSock.triggerOpen();
    expect(h.manager.getStatus()).toBe('live');
    expect(JSON.parse(secondSock.sent[0])).toEqual({
      type: 'subscribe',
      payload: { channels: [{ name: 'l2_orderbook', symbols: ['ETHUSD'] }] },
    });

    h.manager.destroy();
  });

  it('detects zombie silence via watchdog and triggers reconnection', () => {
    const h = setupHarness();
    const sock1 = h.getSocket();
    sock1.triggerOpen();
    h.manager.subscribe('v2/ticker', 'SOLUSD');

    // Advance past silence threshold without receiving messages
    h.advanceTime(WATCHDOG_SILENCE_MS + WATCHDOG_CHECK_MS);
    expect(sock1.closed).toBe(true);
    expect(h.manager.getStatus()).toBe('reconnecting');

    // Advance backoff timer to dial fresh socket
    h.advanceTime(1000);
    expect(h.createdSockets).toHaveLength(2);

    h.manager.destroy();
  });

  it('pauses streams on background AppState and restores on active', () => {
    const h = setupHarness();
    const sock1 = h.getSocket();
    sock1.triggerOpen();
    h.manager.subscribe('all_trades', 'BTCUSD');

    h.emitAppState('background');
    expect(sock1.closed).toBe(true);
    expect(sock1.sent.some((m) => m.includes('"unsubscribe"'))).toBe(true);

    h.emitAppState('active');
    expect(h.createdSockets).toHaveLength(2);
    const sock2 = h.getSocket();
    sock2.triggerOpen();
    expect(JSON.parse(sock2.sent[0])).toEqual({
      type: 'subscribe',
      payload: { channels: [{ name: 'all_trades', symbols: ['BTCUSD'] }] },
    });

    h.manager.destroy();
  });

  it('tracks desired subscription readiness cleanly across subscribe and release', () => {
    const h = setupHarness();
    const sock = h.getSocket();
    sock.triggerOpen();

    expect(h.manager.isSubscribed('l2_orderbook', 'SOLUSD')).toBe(false);
    const release = h.manager.subscribe('l2_orderbook', 'SOLUSD');
    expect(h.manager.isSubscribed('l2_orderbook', 'SOLUSD')).toBe(true);

    release();
    expect(h.manager.isSubscribed('l2_orderbook', 'SOLUSD')).toBe(false);

    h.manager.destroy();
  });

  it('sanitizes accidental ports or protocols pasted into Mock Server Host', () => {
    const h = setupHarness();
    h.manager.setHost('http://192.168.31.199:8081/path');
    expect(h.createdSockets[1].url).toBe('ws://192.168.31.199:8080');

    h.manager.setHost('192.168.31.42:3000');
    expect(h.createdSockets[2].url).toBe('ws://192.168.31.42:8080');

    h.manager.destroy();
  });
});
