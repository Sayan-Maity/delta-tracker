import {
  MAX_FLASHED_TRADES_PER_FLUSH,
  MAX_RECENT_TRADES,
} from '../modules/trade/constants/trade.constants';
import { createIngestionBuffer } from '../store/ingestionBuffer';
import { useMarketStore } from '../store/marketStore';
import { SymbolCode } from '../types/market';
import { ChannelName } from '../types/ws';

describe('IngestionBuffer', () => {
  it('coalesces high-frequency tickers (last-write-wins) and caps recent trades list at MAX_RECENT_TRADES (25)', () => {
    const versions = new Map<string, number>([
      ['v2/ticker:BTCUSD', 1],
      ['all_trades:BTCUSD', 1],
    ]);

    const buffer = createIngestionBuffer({
      getSubscriptionVersion: (ch: ChannelName, sym: SymbolCode) =>
        versions.get(`${ch}:${sym}`) ?? 0,
    });

    // Push 5 ticker updates before a single flush -> only last price commits
    for (let i = 1; i <= 5; i++) {
      buffer.ingestMessage({
        type: 'v2/ticker',
        symbol: 'BTCUSD',
        close: 60000 + i * 100,
        open: 60000,
        high: 61000,
        low: 59000,
        mark_price: '60500.0',
        spot_price: '60490.0',
        volume: 1000,
        turnover_usd: 60_000_000,
        funding_rate: '0.0001',
        mark_change_24h: '1.005',
        ltp_change_24h: '1.008',
        timestamp: 1_700_000_000_000_000 + i * 1000,
      });
    }

    // Push 45 trades before flush -> capped to MAX_RECENT_TRADES (25), newest first
    for (let i = 1; i <= 45; i++) {
      buffer.ingestMessage({
        type: 'all_trades',
        symbol: 'BTCUSD',
        price: (60000 + i).toFixed(1),
        size: 100 + i,
        buyer_role: i % 2 === 0 ? 'taker' : 'maker',
        seller_role: i % 2 === 0 ? 'maker' : 'taker',
        timestamp: 1_700_000_000_000_000 + i * 1000,
      });
    }

    const committed = buffer.flush();
    expect(committed).toBe(true);

    const state = useMarketStore.getState();
    expect(state.tickers.BTCUSD?.lastPrice).toBe(60500);
    expect(state.tickers.BTCUSD?.change24hPct).toBeCloseTo(0.8, 4);

    const btcTrades = state.trades.BTCUSD ?? [];
    expect(btcTrades).toHaveLength(MAX_RECENT_TRADES);
    expect(btcTrades[0].price).toBe(60045);
    expect(btcTrades[0].takerSide).toBe('S'); // i=45 -> buyer_role='maker' -> 'S'
    expect(btcTrades[1].takerSide).toBe('B'); // i=44 -> buyer_role='taker' -> 'B'
    // Flash highlights capped to newest top rows so bursts don't paint the whole screen
    expect(btcTrades.filter((t) => t.isNew).length).toBeLessThanOrEqual(
      MAX_FLASHED_TRADES_PER_FLUSH
    );
    expect(btcTrades[0].isNew).toBe(true);
    expect(btcTrades[MAX_FLASHED_TRADES_PER_FLUSH].isNew).toBe(false);

    // Reconnect suppresses trade highlights per-symbol even if an unrelated ticker flush runs first
    buffer.markReconnected();
    buffer.ingestMessage({
      type: 'v2/ticker',
      symbol: 'BTCUSD',
      close: 60600,
      open: 60000,
      high: 61000,
      low: 59000,
      mark_price: '60600.0',
      spot_price: '60590.0',
      volume: 1010,
      turnover_usd: 60_500_000,
      funding_rate: '0.0001',
      mark_change_24h: '1.005',
      ltp_change_24h: '1.008',
      timestamp: 1_700_000_000_100_000,
    });
    expect(buffer.flush()).toBe(true);

    buffer.ingestMessage({
      type: 'all_trades',
      symbol: 'BTCUSD',
      price: '60605.0',
      size: 12,
      buyer_role: 'taker',
      seller_role: 'maker',
      timestamp: 1_700_000_000_200_000,
    });
    expect(buffer.flush()).toBe(true);
    expect((useMarketStore.getState().trades.BTCUSD ?? []).some((t) => t.isNew)).toBe(false);

    // Simulate unmount / subscriptionVersion increment & channel eviction
    versions.set('all_trades:BTCUSD', 2);
    buffer.releaseChannel('all_trades', 'BTCUSD');
    expect(useMarketStore.getState().trades.BTCUSD).toBeUndefined();
  });

  it('ignores in-flight orderbook frames while channel is unsubscribed even with non-zero subscriptionVersion', () => {
    let subscribed = true;
    let subscriptionVersion = 1;
    const buffer = createIngestionBuffer({
      getSubscriptionVersion: () => subscriptionVersion,
      isSubscribed: () => subscribed,
    });

    subscribed = false;
    subscriptionVersion = 2;
    buffer.releaseChannel('l2_orderbook', 'SOLUSD');

    buffer.ingestMessage({
      type: 'l2_orderbook',
      symbol: 'SOLUSD',
      bids: [['74.00', '10']],
      asks: [['74.10', '10']],
      timestamp: 1_700_000_061_000_000,
    });

    expect(buffer.flush()).toBe(false);
    expect(useMarketStore.getState().orderbooks.SOLUSD).toBeUndefined();
  });

  it('commits the first frame within 16ms instead of waiting for the full 300ms batch window', () => {
    jest.useFakeTimers();
    try {
      const buffer = createIngestionBuffer({
        getSubscriptionVersion: () => 1,
        isSubscribed: () => true,
      });
      buffer.start();

      buffer.ingestMessage({
        type: 'all_trades',
        symbol: 'ETHUSD',
        price: '1605.00',
        size: 12,
        buyer_role: 'taker',
        seller_role: 'maker',
        timestamp: 1_700_000_181_000_000,
      });

      expect(useMarketStore.getState().trades.ETHUSD).toBeUndefined();
      jest.advanceTimersByTime(16);
      expect(useMarketStore.getState().trades.ETHUSD).toHaveLength(1);

      buffer.stop();
    } finally {
      jest.useRealTimers();
    }
  });

  it('preserves active symbol snapshots on blur when preserveStore is true and evicts on symbol change', () => {
    let subscriptionVersion = 1;
    let subscribed = true;
    const buffer = createIngestionBuffer({
      getSubscriptionVersion: () => subscriptionVersion,
      isSubscribed: () => subscribed,
    });

    useMarketStore.getState().setSelectedSymbol('BTCUSD');
    buffer.ingestMessage({
      type: 'all_trades',
      symbol: 'BTCUSD',
      price: '61000.0',
      size: 10,
      buyer_role: 'taker',
      seller_role: 'maker',
      timestamp: 1_700_000_000_000_000,
    });
    expect(buffer.flush()).toBe(true);
    expect(useMarketStore.getState().trades.BTCUSD).toHaveLength(1);

    // Blur to Home/Settings: unsubscribes on wire while keeping committed snapshot for 0ms return
    subscribed = false;
    subscriptionVersion = 2;
    buffer.releaseChannel('all_trades', 'BTCUSD', true);
    expect(useMarketStore.getState().trades.BTCUSD).toHaveLength(1);

    // Returning appends fresh trade on top of preserved history without resetting to 1 row
    subscribed = true;
    subscriptionVersion = 3;
    buffer.ingestMessage({
      type: 'all_trades',
      symbol: 'BTCUSD',
      price: '61050.0',
      size: 5,
      buyer_role: 'maker',
      seller_role: 'taker',
      timestamp: 1_700_000_001_000_000,
    });
    expect(buffer.flush()).toBe(true);
    expect(useMarketStore.getState().trades.BTCUSD).toHaveLength(2);

    // Switching to another product immediately evicts previous symbol's detail data
    useMarketStore.getState().setSelectedSymbol('ETHUSD');
    expect(useMarketStore.getState().trades.BTCUSD).toBeUndefined();
  });
});
