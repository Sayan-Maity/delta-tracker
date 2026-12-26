import { useRef } from 'react';
import { useMarketStore } from '../store/marketStore';
import { OrderbookSnapshot, SymbolCode } from '../types/market';

/**
 * Subscribes to the sliced L2 orderbook for a contract when `enabled` is true.
 * While `enabled` is false, returns the last snapshot for `symbol` so hidden slots stay
 * mounted without re-rendering on 300ms flushes (resetting cleanly if `symbol` changes).
 *
 * @param symbol - Contract symbol code.
 * @param enabled - Whether the caller pane is visible (`false` freezes updates).
 * @returns Current or last-frozen `OrderbookSnapshot`, or `undefined` if unavailable.
 */
export function useOrderBook(
  symbol: SymbolCode,
  enabled: boolean = true
): OrderbookSnapshot | undefined {
  const cachedRef = useRef<{ symbol: SymbolCode; value: OrderbookSnapshot | undefined }>({
    symbol,
    value: undefined,
  });

  return useMarketStore((state) => {
    if (cachedRef.current.symbol !== symbol) {
      cachedRef.current = { symbol, value: undefined };
    }
    if (!enabled) return cachedRef.current.value;
    const next = state.orderbooks[symbol];
    cachedRef.current = { symbol, value: next };
    return next;
  });
}
