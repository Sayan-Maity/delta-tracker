import { useMarketStore } from '../store/marketStore';
import { SymbolCode } from '../types/market';

/**
 * Subscribes to whether a contract is currently starred in the persisted Favorites list.
 *
 * @param symbol - Contract symbol code to check.
 * @returns `true` if `symbol` is favorited.
 */
export function useIsFavorite(symbol: SymbolCode): boolean {
  return useMarketStore((state) => state.favorites.includes(symbol));
}
