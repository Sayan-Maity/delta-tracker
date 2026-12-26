import { isSymbolCode, SYMBOL_CODES, SYMBOL_MAP, WS_CHANNELS } from '../constants/markets';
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
  subscriptionVersion: number;
}

export interface FixedCapTradeList {
  items: TradeItem[];
  rawQueue: RawTradeMessage[];
  subscriptionVersion: number;
  lastPrice?: number;
}

export type ActiveSubscriptionVersionGetter = (
  channel: ChannelName,
  symbol: SymbolCode
) => number;

/**
 * Scans the first 72 bytes of a raw JSON frame for a known symbol code.
 *
 * @param rawHead - Leading slice of the raw WebSocket message text.
 * @returns Matching `SymbolCode`, or `null` if none matched.
 */
function extractSymbolFast(rawHead: string): SymbolCode | null {
  for (const sym of SYMBOL_CODES) {
    if (rawHead.includes(`"${sym}"`)) return sym;
  }
  return null;
}

/**
 * Runtime type guard validating that a parsed JSON value matches a known WebSocket `ServerMessage`.
 *
 * @param value - Parsed JSON value from `parseJsonValue`.
 * @returns `true` if `value` is a supported ticker, orderbook, trade, or subscription ack message.
 */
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
    value.type === WS_CHANNELS.TICKER ||
    value.type === WS_CHANNELS.ORDERBOOK ||
    value.type === WS_CHANNELS.TRADES
  ) {
    return 'symbol' in value && typeof value.symbol === 'string' && isSymbolCode(value.symbol);
  }
  return value.type === WS_CHANNELS.SUBSCRIPTIONS;
}

/**
 * Returns true if a 30 KB `l2_orderbook` frame can be skipped before `JSON.parse`
 * because an un-flushed snapshot for the same symbol is already buffered.
 *
 * @param rawText - Raw WebSocket text frame.
 * @param msgPerSecond - Recent incoming message rate per second.
 * @param dirtyBooks - Set of symbols already queued for the next orderbook flush.
 * @returns `true` when parsing can safely be skipped without losing the newest snapshot.
 */
export function shouldSkipDirtyBook(
  rawText: string,
  msgPerSecond: number,
  dirtyBooks: Set<SymbolCode>
): boolean {
  if (msgPerSecond < PREPARSE_BOOK_SKIP_RX_THRESHOLD) return false;
  const head = rawText.slice(0, 72);
  if (!head.includes(`"${WS_CHANNELS.ORDERBOOK}"`)) return false;
  const sym = extractSymbolFast(head);
  return Boolean(sym && dirtyBooks.has(sym));
}

/**
 * Transforms a raw `v2/ticker` wire message into normalized domain `TickerData`.
 *
 * @param raw - Raw ticker message from the mock WebSocket server.
 * @param prevPrice - Previous last price for this symbol used to derive tick direction.
 * @returns Normalized `TickerData` ready for store commit and UI formatting.
 */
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

/**
 * Flushes a last-write-wins ticker or orderbook map, discarding entries with stale versions.
 *
 * @param pending - Mutable map of buffered symbol snapshots awaiting commit.
 * @param channel - Market channel corresponding to `pending`.
 * @param getActiveSubscriptionVersion - Getter returning the current active version (`0` if unsubscribed).
 * @returns Symbol map of surviving snapshots, or `undefined` if nothing valid was pending.
 */
export function flushPendingByVersion<T>(
  pending: Map<SymbolCode, PendingEntry<T>>,
  channel: ChannelName,
  getActiveSubscriptionVersion: ActiveSubscriptionVersionGetter
): Partial<Record<SymbolCode, T>> | undefined {
  if (pending.size === 0) return undefined;
  const out: Partial<Record<SymbolCode, T>> = {};
  let hasAny = false;

  for (const [symbol, entry] of pending.entries()) {
    if (entry.subscriptionVersion === getActiveSubscriptionVersion(channel, symbol)) {
      out[symbol] = entry.data;
      hasAny = true;
    }
  }
  pending.clear();
  return hasAny ? out : undefined;
}

/**
 * Formats surviving queued trades per dirty symbol, capping highlights to the newest rows
 * and keeping each symbol's history bounded to `MAX_RECENT_TRADES`.
 *
 * @param pendingSymbols - Set of symbols that received new raw trades since the last flush.
 * @param tradeLists - Per-symbol fixed-capacity trade lists holding `items` and `rawQueue`.
 * @param suppressFlashSymbols - Symbols whose next flush should suppress row highlight flashes.
 * @param msgPerSecond - Measured incoming message rate per second used for flash throttling.
 * @param getActiveSubscriptionVersion - Getter returning the current active version (`0` if unsubscribed).
 * @returns Symbol map of updated `TradeItem[]` arrays, or `undefined` if nothing flushed.
 */
export function flushTradeLists(
  pendingSymbols: Set<SymbolCode>,
  tradeLists: Map<SymbolCode, FixedCapTradeList>,
  suppressFlashSymbols: Set<SymbolCode>,
  msgPerSecond: number,
  getActiveSubscriptionVersion: ActiveSubscriptionVersionGetter
): Partial<Record<SymbolCode, TradeItem[]>> | undefined {
  if (pendingSymbols.size === 0) return undefined;
  const out: Partial<Record<SymbolCode, TradeItem[]>> = {};
  const msgRateWithinBudget = msgPerSecond < FLASH_DISABLE_RX_THRESHOLD;
  let hasAny = false;

  for (const symbol of pendingSymbols) {
    const tradeList = tradeLists.get(symbol);
    if (
      !tradeList ||
      tradeList.subscriptionVersion !==
        getActiveSubscriptionVersion(WS_CHANNELS.TRADES, symbol)
    )
      continue;

    for (let i = 0; i < tradeList.items.length; i++) {
      if (tradeList.items[i].isNew) {
        tradeList.items[i] = { ...tradeList.items[i], isNew: false };
      }
    }

    const allowSymbolFlash = msgRateWithinBudget && !suppressFlashSymbols.delete(symbol);
    const queue = tradeList.rawQueue;
    const startIdx = Math.max(0, queue.length - MAX_RECENT_TRADES);
    const parsedNew: TradeItem[] = [];

    for (let i = startIdx; i < queue.length; i++) {
      const distFromNewest = queue.length - 1 - i;
      const shouldFlash = allowSymbolFlash && distFromNewest < MAX_FLASHED_TRADES_PER_FLUSH;
      const item = parseTradeMessage(queue[i], tradeList.lastPrice, shouldFlash);
      tradeList.lastPrice = item.price;
      parsedNew.unshift(item);
    }
    tradeList.rawQueue = [];

    tradeList.items = parsedNew.concat(tradeList.items).slice(0, MAX_RECENT_TRADES);
    out[symbol] = tradeList.items.slice();
    hasAny = true;
  }

  pendingSymbols.clear();
  return hasAny ? out : undefined;
}
