import { AppTheme } from '../../../theme/tokens';
import { OrderbookLevel, SymbolCode, SymbolMeta, TradeItem } from '../../../types/market';

export type TradeTab = 'orderbook' | 'trades';

export interface TickerStatsHeaderProps {
  symbol: SymbolCode;
  onOpenSymbolPicker: () => void;
}

export interface SymbolPickerModalProps {
  visible: boolean;
  selectedSymbol: SymbolCode;
  onSelect: (symbol: SymbolCode) => void;
  onClose: () => void;
}

export interface SymbolPickerRowProps {
  meta: SymbolMeta;
  isSelected: boolean;
  onPick: (symbol: SymbolCode) => void;
}

export interface SplitOrderBookProps {
  symbol: SymbolCode;
  isActive?: boolean;
}

export interface OrderBookSideRowProps {
  level: OrderbookLevel | undefined;
  side: 'ask' | 'bid';
  theme: AppTheme;
}

export interface RecentTradesTableProps {
  symbol: SymbolCode;
  isActive?: boolean;
}

export interface TradeSlotRowProps {
  item: TradeItem | undefined;
  theme: AppTheme;
}

export interface StreamWaitingPlaceholderProps {
  variant: TradeTab;
  rows?: number;
}
