import { ORDERBOOK_VISIBLE_LEVELS } from '../modules/trade/constants/trade.constants';
import { OrderbookLevel, OrderbookSnapshot } from '../types/market';
import { RawOrderbookMessage } from '../types/ws';
import { formatPrice, usToMs } from './formatters.utils';

/**
 * Slices one side of a raw L2 orderbook (`asks` or `bids`) to `limit` levels and accumulates depth totals.
 *
 * @param rawSide - Array of `[price, size]` string tuples sorted from best price outward.
 * @param symbol - Contract symbol used to format price levels cleanly.
 * @param limit - Maximum number of price levels to retain.
 * @returns Parsed `OrderbookLevel` entries (with `depthRatio` initialized to `0`) and total cumulative size.
 */
function buildSideLevels(
  rawSide: [string, string][],
  symbol: RawOrderbookMessage['symbol'],
  limit: number
): { levels: OrderbookLevel[]; maxCumulative: number } {
  const sliced = rawSide.slice(0, limit);
  const levels: OrderbookLevel[] = new Array(sliced.length);
  let cumulative = 0;

  for (let i = 0; i < sliced.length; i++) {
    const price = Number.parseFloat(sliced[i][0]);
    const size = Number.parseFloat(sliced[i][1]);
    cumulative += Number.isFinite(size) ? size : 0;

    levels[i] = {
      price: Number.isFinite(price) ? price : 0,
      priceFormatted: formatPrice(Number.isFinite(price) ? price : 0, symbol),
      size: Number.isFinite(size) ? size : 0,
      cumulativeSize: cumulative,
      depthRatio: 0,
    };
  }

  return { levels, maxCumulative: cumulative };
}

/**
 * Slices raw 500-level L2 snapshots down to top `limit` levels immediately on ingestion,
 * computing cumulative sizes, normalized `[0..1]` depth ratios across both sides, mid price, and spread.
 *
 * @param raw - Raw `l2_orderbook` WebSocket payload containing asks, bids, and timestamp.
 * @param limit - Maximum bid/ask levels to keep per side (defaults to `ORDERBOOK_VISIBLE_LEVELS`).
 * @returns Normalized orderbook snapshot ready for UI rendering.
 */
export function buildOrderbookSnapshot(
  raw: RawOrderbookMessage,
  limit: number = ORDERBOOK_VISIBLE_LEVELS
): OrderbookSnapshot {
  const asksData = buildSideLevels(raw.asks, raw.symbol, limit);
  const bidsData = buildSideLevels(raw.bids, raw.symbol, limit);
  const maxCum = Math.max(asksData.maxCumulative, bidsData.maxCumulative, 1e-9);

  for (let i = 0; i < asksData.levels.length; i++) {
    asksData.levels[i].depthRatio = Math.min(1, asksData.levels[i].cumulativeSize / maxCum);
  }
  for (let i = 0; i < bidsData.levels.length; i++) {
    bidsData.levels[i].depthRatio = Math.min(1, bidsData.levels[i].cumulativeSize / maxCum);
  }

  const bestAsk = asksData.levels[0]?.price ?? 0;
  const bestBid = bidsData.levels[0]?.price ?? 0;
  const midPrice = bestAsk > 0 && bestBid > 0 ? (bestAsk + bestBid) / 2 : bestAsk || bestBid;
  const spread = bestAsk > 0 && bestBid > 0 ? Math.max(0, bestAsk - bestBid) : 0;
  const spreadPct = midPrice > 0 ? (spread / midPrice) * 100 : 0;

  return {
    symbol: raw.symbol,
    asks: asksData.levels,
    bids: bidsData.levels,
    spread,
    spreadPct,
    midPrice,
    timestampMs: usToMs(raw.timestamp),
  };
}
