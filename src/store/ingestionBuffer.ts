import { SYMBOLS, UI_FLUSH_INTERVAL_MS } from '../constants/markets';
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
  drainPendingByEpoch,
  drainTradeRings,
  isRawServerMessage,
  PendingEntry,
  shouldSkipDirtyBook,
  toTickerData,
  TradeRing,
} from './ingestionHelpers';
import { useMarketStore } from './marketStore';

export interface BufferEpochProvider {
  getEpoch(channel: ChannelName, symbol: SymbolCode): number;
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
 * Creates a mutable high-frequency ingestion buffer outside React/Zustand:
 * - Skips redundant 500-level orderbooks before `JSON.parse` via a 72-byte header check
 * - Coalesces tickers/orderbooks (last-write-wins) and trades (30-item ring buffer)
 * - Commits to Zustand every 300ms (~3.3 Hz), plus a 16ms lead flush for fresh screens
 */
export function createIngestionBuffer(epochProvider: BufferEpochProvider): IngestionBuffer {
  const pendingTickers = new Map<SymbolCode, PendingEntry<TickerData>>();
  const pendingBooks = new Map<SymbolCode, PendingEntry<OrderbookSnapshot>>();
  const dirtyBooksPendingFlush = new Set<SymbolCode>();
  const pendingTradeSymbols = new Set<SymbolCode>();
  const tradeRings = new Map<SymbolCode, TradeRing>();
  const lastTickerPrices = new Map<SymbolCode, number>();
  const suppressTradeFlashSymbols = new Set<SymbolCode>();

  let rxCount = 0;
  let currentRxPerSec = 0;
  let flushTimer: ReturnType<typeof setInterval> | null = null;
  let rxRateTimer: ReturnType<typeof setInterval> | null = null;
  let immediateFlushTimer: ReturnType<typeof setTimeout> | null = null;

  const getActiveEpoch = (channel: ChannelName, symbol: SymbolCode): number => {
    if (epochProvider.isSubscribed && !epochProvider.isSubscribed(channel, symbol)) {
      return 0;
    }
    return epochProvider.getEpoch(channel, symbol);
  };

  const scheduleImmediateFlush = () => {
    if (!flushTimer || immediateFlushTimer) return;
    immediateFlushTimer = setTimeout(() => {
      immediateFlushTimer = null;
      flush();
    }, 16);
  };

  const handleTicker = (raw: RawTickerMessage) => {
    const epoch = getActiveEpoch('v2/ticker', raw.symbol);
    if (epoch === 0) return;

    const isFirstForSymbol =
      !pendingTickers.has(raw.symbol) && !(raw.symbol in useMarketStore.getState().tickers);
    const data = toTickerData(raw, lastTickerPrices.get(raw.symbol));
    lastTickerPrices.set(raw.symbol, raw.close);
    pendingTickers.set(raw.symbol, { data, epoch });

    if (isFirstForSymbol) scheduleImmediateFlush();
  };

  const handleOrderbook = (raw: RawOrderbookMessage) => {
    const epoch = getActiveEpoch('l2_orderbook', raw.symbol);
    if (epoch === 0) return;

    const isFirstForSymbol =
      !pendingBooks.has(raw.symbol) && !(raw.symbol in useMarketStore.getState().orderbooks);

    pendingBooks.set(raw.symbol, {
      data: buildOrderbookSnapshot(raw, ORDERBOOK_VISIBLE_LEVELS),
      epoch,
    });
    dirtyBooksPendingFlush.add(raw.symbol);

    if (isFirstForSymbol) scheduleImmediateFlush();
  };

  const handleTrade = (raw: RawTradeMessage) => {
    const epoch = getActiveEpoch('all_trades', raw.symbol);
    if (epoch === 0) return;

    let ring = tradeRings.get(raw.symbol);
    if (!ring) {
      ring = { items: [], rawQueue: [], epoch };
      tradeRings.set(raw.symbol, ring);
    } else if (ring.epoch !== epoch) {
      ring.epoch = epoch;
      ring.rawQueue = [];
    }

    ring.rawQueue.push(raw);
    if (ring.rawQueue.length > MAX_RECENT_TRADES * 2) {
      ring.rawQueue = ring.rawQueue.slice(-MAX_RECENT_TRADES);
    }

    pendingTradeSymbols.add(raw.symbol);
    if (
      ring.items.length === 0 &&
      ring.rawQueue.length === 1 &&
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

    const tickers = drainPendingByEpoch(pendingTickers, 'v2/ticker', getActiveEpoch);
    const orderbooks = drainPendingByEpoch(pendingBooks, 'l2_orderbook', getActiveEpoch);
    dirtyBooksPendingFlush.clear();
    const trades = drainTradeRings(
      pendingTradeSymbols,
      tradeRings,
      suppressTradeFlashSymbols,
      currentRxPerSec,
      getActiveEpoch
    );

    if (!tickers && !orderbooks && !trades) return false;
    useMarketStore.getState().commitBatch({ tickers, orderbooks, trades });
    return true;
  };

  return {
    start() {
      if (!flushTimer) flushTimer = setInterval(flush, UI_FLUSH_INTERVAL_MS);
      if (!rxRateTimer) {
        rxRateTimer = setInterval(() => {
          currentRxPerSec = rxCount;
          rxCount = 0;
        }, 1000);
      }
    },

    stop() {
      if (flushTimer) {
        clearInterval(flushTimer);
        flushTimer = null;
      }
      if (rxRateTimer) {
        clearInterval(rxRateTimer);
        rxRateTimer = null;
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
      if (channel === 'l2_orderbook') {
        pendingBooks.delete(symbol);
        dirtyBooksPendingFlush.delete(symbol);
        if (!preserveStore)
          useMarketStore.getState().evictSymbolDetail(symbol, 'l2_orderbook');
      } else if (channel === 'all_trades') {
        pendingTradeSymbols.delete(symbol);
        if (preserveStore) {
          const ring = tradeRings.get(symbol);
          if (ring) {
            ring.rawQueue = [];
            ring.epoch = 0;
            ring.items = ring.items.map((item) =>
              item.isNew ? { ...item, isNew: false } : item
            );
          }
          suppressTradeFlashSymbols.add(symbol);
        } else {
          tradeRings.delete(symbol);
          suppressTradeFlashSymbols.delete(symbol);
          useMarketStore.getState().evictSymbolDetail(symbol, 'all_trades');
        }
      }
    },

    ingestRaw(rawText) {
      rxCount += 1;
      if (shouldSkipDirtyBook(rawText, currentRxPerSec, dirtyBooksPendingFlush)) return;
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
      if (msg.type === 'v2/ticker') handleTicker(msg);
      else if (msg.type === 'l2_orderbook') handleOrderbook(msg);
      else if (msg.type === 'all_trades') handleTrade(msg);
    },

    flush,
  };
}
