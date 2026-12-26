import { SYMBOLS, UI_FLUSH_INTERVAL_MS, WS_CHANNELS } from '../constants/markets';
import {
  MAX_RECENT_TRADES,
  ORDERBOOK_VISIBLE_LEVELS,
} from '../modules/trade/constants/trade.constants';
import { OrderbookSnapshot, SymbolCode, TickerData } from '../types/market';
import {
  ChannelName,
  RawOrderbookMessage,
  RawTickerMessage,
  RawTradeMessage,
  ServerMessage,
} from '../types/ws';
import { parseJsonValue } from '../utils/json.utils';
import { buildOrderbookSnapshot } from '../utils/orderbookMath.utils';
import {
  FixedCapTradeList,
  flushPendingByVersion,
  flushTradeLists,
  isRawServerMessage,
  PendingEntry,
  shouldSkipDirtyBook,
  toTickerData,
} from './ingestionHelpers';
import { useMarketStore } from './marketStore';

export interface SubscriptionVersionProvider {
  getSubscriptionVersion(channel: ChannelName, symbol: SymbolCode): number;
  isSubscribed?(channel: ChannelName, symbol: SymbolCode): boolean;
}

export interface IngestionBuffer {
  start(): void;
  stop(): void;
  markReconnected(): void;
  releaseChannel(channel: ChannelName, symbol: SymbolCode, preserveStore?: boolean): void;
  ingestRaw(rawText: string): void;
  ingestMessage(msg: ServerMessage): void;
  flush(): boolean;
}

/**
 * Buffers high-frequency WebSocket updates outside React/Zustand and commits them in batches:
 * - Drops duplicate 500-level orderbook frames before `JSON.parse` (72-byte header check)
 * - Keeps only the latest ticker/orderbook per symbol and a capped 25-item recent trades list
 * - Ignores outdated `subscriptionVersion` frames and flushes to Zustand every 300ms (16ms on first open)
 *
 * @param versionProvider - Supplies current subscription versions and active flags from `WSManager`.
 * @returns Ingestion buffer controls (`start`, `stop`, `ingestRaw`, `releaseChannel`, `flush`).
 */
export function createIngestionBuffer(
  versionProvider: SubscriptionVersionProvider
): IngestionBuffer {
  const pendingTickers = new Map<SymbolCode, PendingEntry<TickerData>>();
  const pendingOrderBooks = new Map<SymbolCode, PendingEntry<OrderbookSnapshot>>();
  const dirtyOrderBooksPendingFlush = new Set<SymbolCode>();
  const pendingTradeSymbols = new Set<SymbolCode>();
  const tradeLists = new Map<SymbolCode, FixedCapTradeList>();
  const lastTickerPrices = new Map<SymbolCode, number>();
  const suppressTradeFlashSymbols = new Set<SymbolCode>();

  let msgInCurrentSecond = 0;
  let msgPerSecond = 0;
  let flushTimer: ReturnType<typeof setInterval> | null = null;
  let msgRateTimer: ReturnType<typeof setInterval> | null = null;
  let immediateFlushTimer: ReturnType<typeof setTimeout> | null = null;

  const getActiveSubscriptionVersion = (channel: ChannelName, symbol: SymbolCode): number => {
    if (versionProvider.isSubscribed && !versionProvider.isSubscribed(channel, symbol)) {
      return 0;
    }
    return versionProvider.getSubscriptionVersion(channel, symbol);
  };

  const scheduleImmediateFlush = () => {
    if (!flushTimer || immediateFlushTimer) return;
    immediateFlushTimer = setTimeout(() => {
      immediateFlushTimer = null;
      flush();
    }, 16);
  };

  const handleTicker = (raw: RawTickerMessage) => {
    const subscriptionVersion = getActiveSubscriptionVersion(WS_CHANNELS.TICKER, raw.symbol);
    if (subscriptionVersion === 0) return;

    const isFirstForSymbol =
      !pendingTickers.has(raw.symbol) && !(raw.symbol in useMarketStore.getState().tickers);
    const data = toTickerData(raw, lastTickerPrices.get(raw.symbol));
    lastTickerPrices.set(raw.symbol, raw.close);
    pendingTickers.set(raw.symbol, { data, subscriptionVersion });

    if (isFirstForSymbol) scheduleImmediateFlush();
  };

  const handleOrderbook = (raw: RawOrderbookMessage) => {
    const subscriptionVersion = getActiveSubscriptionVersion(
      WS_CHANNELS.ORDERBOOK,
      raw.symbol
    );
    if (subscriptionVersion === 0) return;

    const isFirstForSymbol =
      !pendingOrderBooks.has(raw.symbol) &&
      !(raw.symbol in useMarketStore.getState().orderbooks);

    pendingOrderBooks.set(raw.symbol, {
      data: buildOrderbookSnapshot(raw, ORDERBOOK_VISIBLE_LEVELS),
      subscriptionVersion,
    });
    dirtyOrderBooksPendingFlush.add(raw.symbol);

    if (isFirstForSymbol) scheduleImmediateFlush();
  };

  const handleTrade = (raw: RawTradeMessage) => {
    const subscriptionVersion = getActiveSubscriptionVersion(WS_CHANNELS.TRADES, raw.symbol);
    if (subscriptionVersion === 0) return;

    let tradeList = tradeLists.get(raw.symbol);
    if (!tradeList) {
      tradeList = { items: [], rawQueue: [], subscriptionVersion };
      tradeLists.set(raw.symbol, tradeList);
    } else if (tradeList.subscriptionVersion !== subscriptionVersion) {
      tradeList.subscriptionVersion = subscriptionVersion;
      tradeList.rawQueue = [];
    }

    tradeList.rawQueue.push(raw);
    if (tradeList.rawQueue.length > MAX_RECENT_TRADES * 2) {
      tradeList.rawQueue = tradeList.rawQueue.slice(-MAX_RECENT_TRADES);
    }

    pendingTradeSymbols.add(raw.symbol);
    if (
      tradeList.items.length === 0 &&
      tradeList.rawQueue.length === 1 &&
      !(raw.symbol in useMarketStore.getState().trades)
    ) {
      scheduleImmediateFlush();
    }
  };

  const flush = (): boolean => {
    if (immediateFlushTimer) {
      clearTimeout(immediateFlushTimer);
      immediateFlushTimer = null;
    }

    const tickers = flushPendingByVersion(
      pendingTickers,
      WS_CHANNELS.TICKER,
      getActiveSubscriptionVersion
    );
    const orderbooks = flushPendingByVersion(
      pendingOrderBooks,
      WS_CHANNELS.ORDERBOOK,
      getActiveSubscriptionVersion
    );
    dirtyOrderBooksPendingFlush.clear();
    const trades = flushTradeLists(
      pendingTradeSymbols,
      tradeLists,
      suppressTradeFlashSymbols,
      msgPerSecond,
      getActiveSubscriptionVersion
    );

    if (!tickers && !orderbooks && !trades) return false;
    useMarketStore.getState().commitBatch({ tickers, orderbooks, trades });
    return true;
  };

  const releaseOrderbook = (symbol: SymbolCode, preserveStore: boolean) => {
    pendingOrderBooks.delete(symbol);
    dirtyOrderBooksPendingFlush.delete(symbol);
    if (!preserveStore) {
      useMarketStore.getState().evictSymbolDetail(symbol, WS_CHANNELS.ORDERBOOK);
    }
  };

  const releaseTrades = (symbol: SymbolCode, preserveStore: boolean) => {
    pendingTradeSymbols.delete(symbol);
    if (!preserveStore) {
      tradeLists.delete(symbol);
      suppressTradeFlashSymbols.delete(symbol);
      useMarketStore.getState().evictSymbolDetail(symbol, WS_CHANNELS.TRADES);
      return;
    }

    const tradeList = tradeLists.get(symbol);
    if (tradeList) {
      tradeList.rawQueue = [];
      tradeList.subscriptionVersion = 0;
      tradeList.items = tradeList.items.map((item) =>
        item.isNew ? { ...item, isNew: false } : item
      );
    }
    suppressTradeFlashSymbols.add(symbol);
  };

  return {
    start() {
      if (!flushTimer) flushTimer = setInterval(flush, UI_FLUSH_INTERVAL_MS);
      if (!msgRateTimer) {
        msgRateTimer = setInterval(() => {
          msgPerSecond = msgInCurrentSecond;
          msgInCurrentSecond = 0;
        }, 1000);
      }
    },

    stop() {
      if (flushTimer) {
        clearInterval(flushTimer);
        flushTimer = null;
      }
      if (msgRateTimer) {
        clearInterval(msgRateTimer);
        msgRateTimer = null;
      }
      if (immediateFlushTimer) {
        clearTimeout(immediateFlushTimer);
        immediateFlushTimer = null;
      }
    },

    markReconnected() {
      for (const meta of SYMBOLS) suppressTradeFlashSymbols.add(meta.symbol);
    },

    releaseChannel(channel, symbol, preserveStore = false) {
      if (channel === WS_CHANNELS.ORDERBOOK) releaseOrderbook(symbol, preserveStore);
      else if (channel === WS_CHANNELS.TRADES) releaseTrades(symbol, preserveStore);
    },

    ingestRaw(rawText) {
      msgInCurrentSecond += 1;
      if (shouldSkipDirtyBook(rawText, msgPerSecond, dirtyOrderBooksPendingFlush)) return;
      try {
        const parsed = parseJsonValue(rawText);
        if (isRawServerMessage(parsed)) {
          this.ingestMessage(parsed);
        }
      } catch {
        // Ignore malformed non-JSON frames.
      }
    },

    ingestMessage(msg) {
      if (msg.type === WS_CHANNELS.TICKER) handleTicker(msg);
      else if (msg.type === WS_CHANNELS.ORDERBOOK) handleOrderbook(msg);
      else if (msg.type === WS_CHANNELS.TRADES) handleTrade(msg);
    },

    flush,
  };
}
