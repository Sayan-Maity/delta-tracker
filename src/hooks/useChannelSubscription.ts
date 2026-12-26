import { useEffect } from 'react';
import { wsManager } from '../services/ws/WSManager';
import { SymbolCode } from '../types/market';
import { ChannelName } from '../types/ws';

/**
 * Acquires a reference-counted WebSocket subscription lease on mount/enable
 * and releases it deterministically on unmount/disable.
 *
 * @param channel - Market channel to subscribe (`v2/ticker`, `l2_orderbook`, or `all_trades`).
 * @param symbol - Target contract symbol code.
 * @param enabled - Subscription gate (defaults to `true`; pass screen focus state to pause in background).
 */
export function useChannelSubscription(
  channel: ChannelName,
  symbol: SymbolCode,
  enabled: boolean = true
): void {
  useEffect(() => {
    if (!enabled) return;

    let release: (() => void) | null = null;
    let cancelled = false;

    // Defer wire subscribe by one animation frame so tab transitions paint cleanly before stream bursts.
    const rafId = requestAnimationFrame(() => {
      if (!cancelled) {
        release = wsManager.subscribe(channel, symbol);
      }
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      release?.();
    };
  }, [channel, symbol, enabled]);
}

/**
 * Subscribes to a single channel across multiple contracts concurrently (e.g., Home list).
 *
 * @param channel - Shared channel to acquire across every symbol in `symbols`.
 * @param symbols - Array of contract symbol codes to subscribe together.
 * @param enabled - Subscription gate (`false` releases all acquired symbol leases).
 */
export function useMultiSymbolSubscription(
  channel: ChannelName,
  symbols: readonly SymbolCode[],
  enabled: boolean = true
): void {
  const key = symbols.join(',');
  useEffect(() => {
    if (!enabled || symbols.length === 0) return;
    let releases: (() => void)[] = [];
    let cancelled = false;
    const rafId = requestAnimationFrame(() => {
      if (!cancelled) {
        releases = symbols.map((sym) => wsManager.subscribe(channel, sym));
      }
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      for (const release of releases) {
        release();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel, key, enabled]);
}
