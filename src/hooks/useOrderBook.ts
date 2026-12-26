import { useMarketStore } from '../store/marketStore';
import { OrderbookSnapshot, SymbolCode } from '../types/market';

/**
 * Subscribes to the sliced L2 orderbook for a contract when `enabled` is true.
 * Gating inactive tabs avoids re-rendering 32 hidden orderbook slots on every 300ms flush.
 *
 * @param symbol - Contract symbol code.
 * @param enabled - Whether the caller pane is visible (`false` suppresses store updates).
 * @returns Current `OrderbookSnapshot`, or `undefined` when gated or unavailable.
 */
export function useOrderBook(
  symbol: SymbolCode,
  enabled: boolean = true
): OrderbookSnapshot | undefined {
  return useMarketStore((state) => (enabled ? state.orderbooks[symbol] : undefined));
}
