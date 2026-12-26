import { UnderlineTabOption } from '../../common/common.types';
import { TradeTab } from '../types/trade.types';

export const TRADE_TABS: UnderlineTabOption<TradeTab>[] = [
  { key: 'orderbook', label: 'Order Book' },
  { key: 'trades', label: 'Recent Trades' },
];

export const ORDERBOOK_VISIBLE_LEVELS = 16;
export const MAX_RECENT_TRADES = 25;
export const MAX_FLASHED_TRADES_PER_FLUSH = 2;
export const FLASH_DISABLE_RX_THRESHOLD = 350;
export const PREPARSE_BOOK_SKIP_RX_THRESHOLD = 0; // Always skip redundant un-flushed 30KB books
