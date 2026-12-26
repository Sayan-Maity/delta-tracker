import { useMarketStore } from '../store/marketStore';
import { SymbolCode, TradeItem } from '../types/market';

const EMPTY_TRADES: TradeItem[] = [];

/**
 * Subscribes to the rolling list of recent trades for a contract when `enabled` is true.
 *
 * @param symbol - Contract symbol code.
 * @param enabled - Whether the caller pane is visible (`false` returns a stable empty array).
 * @returns Array of formatted `TradeItem` rows (newest first).
 */
export function useTrades(symbol: SymbolCode, enabled: boolean = true): TradeItem[] {
  return useMarketStore((state) =>
    enabled ? (state.trades[symbol] ?? EMPTY_TRADES) : EMPTY_TRADES
  );
}
