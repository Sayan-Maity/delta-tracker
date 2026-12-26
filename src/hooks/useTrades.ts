import { useRef } from 'react';
import { useMarketStore } from '../store/marketStore';
import { SymbolCode, TradeItem } from '../types/market';

const EMPTY_TRADES: TradeItem[] = [];

/**
 * Subscribes to the rolling list of recent trades for a contract when `enabled` is true.
 * While `enabled` is false, returns the last trades array for `symbol` so 25 trade rows stay
 * mounted without re-rendering on 300ms flushes (resetting cleanly if `symbol` changes).
 *
 * @param symbol - Contract symbol code.
 * @param enabled - Whether the caller pane is visible (`false` freezes updates).
 * @returns Array of formatted `TradeItem` rows (newest first).
 */
export function useTrades(symbol: SymbolCode, enabled: boolean = true): TradeItem[] {
  const cachedRef = useRef<{ symbol: SymbolCode; value: TradeItem[] }>({
    symbol,
    value: EMPTY_TRADES,
  });

  return useMarketStore((state) => {
    if (cachedRef.current.symbol !== symbol) {
      cachedRef.current = { symbol, value: EMPTY_TRADES };
    }
    if (!enabled) return cachedRef.current.value;
    const next = state.trades[symbol] ?? EMPTY_TRADES;
    cachedRef.current = { symbol, value: next };
    return next;
  });
}
