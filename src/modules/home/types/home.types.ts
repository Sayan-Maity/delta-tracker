import { SymbolMeta } from '../../../types/market';

export interface MarketRowProps {
  meta: SymbolMeta;
  onSelect: (symbol: SymbolMeta['symbol']) => void;
}

export interface MarketSearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
}

export interface MarketsEmptyStateProps {
  mode: 'favorites' | 'search';
}
