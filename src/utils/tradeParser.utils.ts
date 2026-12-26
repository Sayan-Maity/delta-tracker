import { TickDirection, TradeItem } from '../types/market';
import { RawTradeMessage } from '../types/ws';
import { formatCompactSize, formatPrice, formatTimeHms, usToMs } from './formatters.utils';

let tradeSeqCounter = 0;

/**
 * Converts a raw `all_trades` message into a normalized UI trade item,
 * deriving taker side (`B`/`S`), price tick direction, and pre-formatted display strings
 * so shifted table rows never re-format during renders.
 *
 * @param raw - Raw `all_trades` WebSocket payload.
 * @param previousPrice - Prior trade price for computing `up` / `down` / `flat` tick direction.
 * @param allowHighlight - Whether this row should render with a transient new-trade background tint.
 * @returns Normalized `TradeItem` ready for insertion into the recent-trades fixed-capacity list.
 */
export function parseTradeMessage(
  raw: RawTradeMessage,
  previousPrice: number | undefined,
  allowHighlight: boolean
): TradeItem {
  const price = Number.parseFloat(raw.price);
  const safePrice = Number.isFinite(price) ? price : 0;
  let tickDirection: TickDirection = 'flat';
  if (previousPrice !== undefined && Number.isFinite(price)) {
    if (price > previousPrice) tickDirection = 'up';
    else if (price < previousPrice) tickDirection = 'down';
  }

  const timestampMs = usToMs(raw.timestamp);
  tradeSeqCounter += 1;

  return {
    id: `${raw.symbol}-${raw.timestamp}-${tradeSeqCounter}`,
    symbol: raw.symbol,
    price: safePrice,
    priceFormatted: formatPrice(safePrice, raw.symbol),
    size: raw.size,
    sizeFormatted: formatCompactSize(raw.size),
    timeFormatted: formatTimeHms(timestampMs),
    takerSide: raw.buyer_role === 'taker' ? 'B' : 'S',
    tickDirection,
    timestampMs,
    isNew: allowHighlight,
  };
}
