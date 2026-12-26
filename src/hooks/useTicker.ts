import { useMarketStore } from '../store/marketStore';
import { SymbolCode, TickerData } from '../types/market';

/**
 * Subscribes to the latest normalized `v2/ticker` snapshot for a single contract.
 *
 * @param symbol - Contract symbol code to read from the market store.
 * @returns Latest `TickerData` for `symbol`, or `undefined` before the first flush.
 */
export function useTicker(symbol: SymbolCode): TickerData | undefined {
  return useMarketStore((state) => state.tickers[symbol]);
}
