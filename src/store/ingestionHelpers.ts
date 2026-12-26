import { isSymbolCode, SYMBOL_CODES, SYMBOL_MAP } from '../constants/markets';
import {
  FLASH_DISABLE_RX_THRESHOLD,
  MAX_FLASHED_TRADES_PER_FLUSH,
  MAX_RECENT_TRADES,
  PREPARSE_BOOK_SKIP_RX_THRESHOLD,
} from '../modules/trade/constants/trade.constants';
import { SymbolCode, TickDirection, TickerData, TradeItem } from '../types/market';
import { ChannelName, RawTickerMessage, RawTradeMessage, ServerMessage } from '../types/ws';
import { usToMs } from '../utils/formatters.utils';
import { JsonValue } from '../utils/json.utils';
import { parseTradeMessage } from '../utils/tradeParser.utils';

export interface PendingEntry<T> {
  data: T;
  epoch: number;
}

export interface TradeRing {
  items: TradeItem[];
  rawQueue: RawTradeMessage[];
  epoch: number;
  lastPrice?: number;
}

export type ActiveEpochGetter = (channel: ChannelName, symbol: SymbolCode) => number;

/** Scans the first 72 bytes of a raw frame for a known symbol code. */
function extractSymbolFast(rawHead: string): SymbolCode | null {
  for (const sym of SYMBOL_CODES) {
    if (rawHead.includes(`"${sym}"`)) return sym;
  }
  return null;
}

/** Validates that a parsed JSON value matches a known WebSocket `ServerMessage`. */
export function isRawServerMessage(value: JsonValue | ServerMessage): value is ServerMessage {
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value) ||
    !('type' in value) ||
    typeof value.type !== 'string'
  ) {
    return false;
  }
  if (
    value.type === 'v2/ticker' ||
    value.type === 'l2_orderbook' ||
    value.type === 'all_trades'
  ) {
    return 'symbol' in value && typeof value.symbol === 'string' && isSymbolCode(value.symbol);
  }
  return value.type === 'subscriptions';
}

/**
 * Returns true if a 30 KB `l2_orderbook` frame can be skipped before `JSON.parse`
 * because an un-flushed snapshot for the same symbol is already buffered.
 */
export function shouldSkipDirtyBook(
  rawText: string,
  rxPerSec: number,
  dirtyBooks: Set<SymbolCode>
): boolean {
  if (rxPerSec < PREPARSE_BOOK_SKIP_RX_THRESHOLD) return false;
  const head = rawText.slice(0, 72);
  if (!head.includes('"l2_orderbook"')) return false;
  const sym = extractSymbolFast(head);
  return Boolean(sym && dirtyBooks.has(sym));
}

/** Transforms a raw `v2/ticker` wire message into normalized domain `TickerData`. */
export function toTickerData(
  raw: RawTickerMessage,
  prevPrice: number | undefined
): TickerData {
  let tickDirection: TickDirection = 'flat';
  if (prevPrice !== undefined) {
    if (raw.close > prevPrice) tickDirection = 'up';
    else if (raw.close < prevPrice) tickDirection = 'down';
  }

  const meta = SYMBOL_MAP[raw.symbol];
  const markPrice = Number.parseFloat(raw.mark_price);
  const fundingRate = Number.parseFloat(raw.funding_rate);
  const rawPct = Number.parseFloat(raw.ltp_change_24h);
  // Server emits ltp_change_24h centered at 1.0000 (+/- 0.01); normalize to percentage around 0.
  const change24hPct = Number.isFinite(rawPct) ? (rawPct - 1) * 100 : 0;

  return {
    symbol: raw.symbol,
    lastPrice: raw.close,
    markPrice: Number.isFinite(markPrice) ? markPrice : raw.close,
    high24h: raw.high,
    low24h: raw.low,
    volume24h: raw.volume,
    turnoverUsd: raw.turnover_usd,
    fundingRate: Number.isFinite(fundingRate) ? fundingRate : 0,
    change24hPct,
    leverage: raw.leverage ?? meta?.leverage ?? 100,
    description: raw.description ?? meta?.description ?? raw.symbol,
    timestampMs: usToMs(raw.timestamp),
    tickDirection,
  };
}

/** Drains a last-write-wins ticker or orderbook map, discarding entries with stale epochs. */
export function drainPendingByEpoch<T>(
  pending: Map<SymbolCode, PendingEntry<T>>,
  channel: ChannelName,
  getActiveEpoch: ActiveEpochGetter
): Partial<Record<SymbolCode, T>> | undefined {
  if (pending.size === 0) return undefined;
  const out: Partial<Record<SymbolCode, T>> = {};
  let hasAny = false;

  for (const [symbol, entry] of pending.entries()) {
    if (entry.epoch === getActiveEpoch(channel, symbol)) {
      out[symbol] = entry.data;
      hasAny = true;
    }
  }
  pending.clear();
  return hasAny ? out : undefined;
}

/** Formats surviving queued trades per dirty symbol, capping highlights to the newest rows. */
export function drainTradeRings(
  pendingSymbols: Set<SymbolCode>,
  tradeRings: Map<SymbolCode, TradeRing>,
  suppressFlashSymbols: Set<SymbolCode>,
  currentRxPerSec: number,
  getActiveEpoch: ActiveEpochGetter
): Partial<Record<SymbolCode, TradeItem[]>> | undefined {
  if (pendingSymbols.size === 0) return undefined;
  const out: Partial<Record<SymbolCode, TradeItem[]>> = {};
  const rxWithinBudget = currentRxPerSec < FLASH_DISABLE_RX_THRESHOLD;
  let hasAny = false;

  for (const symbol of pendingSymbols) {
    const ring = tradeRings.get(symbol);
    if (!ring || ring.epoch !== getActiveEpoch('all_trades', symbol)) continue;

    for (let i = 0; i < ring.items.length; i++) {
      if (ring.items[i].isNew) {
        ring.items[i] = { ...ring.items[i], isNew: false };
      }
    }

    const allowSymbolFlash = rxWithinBudget && !suppressFlashSymbols.delete(symbol);
    const queue = ring.rawQueue;
    const startIdx = Math.max(0, queue.length - MAX_RECENT_TRADES);
    const parsedNew: TradeItem[] = [];

    for (let i = startIdx; i < queue.length; i++) {
      const distFromNewest = queue.length - 1 - i;
      const shouldFlash = allowSymbolFlash && distFromNewest < MAX_FLASHED_TRADES_PER_FLUSH;
      const item = parseTradeMessage(queue[i], ring.lastPrice, shouldFlash);
      ring.lastPrice = item.price;
      parsedNew.unshift(item);
    }
    ring.rawQueue = [];

    ring.items = parsedNew.concat(ring.items).slice(0, MAX_RECENT_TRADES);
    out[symbol] = ring.items.slice();
    hasAny = true;
  }

  pendingSymbols.clear();
  return hasAny ? out : undefined;
}
