import { RawOrderbookMessage } from '../types/ws';
import { buildOrderbookSnapshot } from '../utils/orderbookMath.utils';

describe('buildOrderbookSnapshot', () => {
  it('slices 500-level L2 snapshots to top N levels and computes cumulative depth', () => {
    const bids: [string, string][] = Array.from({ length: 500 }, (_, i) => [
      (60000 - i * 10).toFixed(1),
      ((i % 5) + 1).toFixed(4),
    ]);
    const asks: [string, string][] = Array.from({ length: 500 }, (_, i) => [
      (60010 + i * 10).toFixed(1),
      ((i % 4) + 1).toFixed(4),
    ]);

    const raw: RawOrderbookMessage = {
      type: 'l2_orderbook',
      symbol: 'BTCUSD',
      bids,
      asks,
      timestamp: 1_700_000_000_000_000,
    };

    const snapshot = buildOrderbookSnapshot(raw, 16);

    expect(snapshot.bids).toHaveLength(16);
    expect(snapshot.asks).toHaveLength(16);
    expect(snapshot.spread).toBeCloseTo(10, 5);
    expect(snapshot.midPrice).toBeCloseTo(60005, 5);
    expect(snapshot.timestampMs).toBe(1_700_000_000_000);

    // Cumulative sizes must be monotonically increasing
    for (let i = 1; i < snapshot.bids.length; i++) {
      expect(snapshot.bids[i].cumulativeSize).toBeGreaterThan(
        snapshot.bids[i - 1].cumulativeSize
      );
      expect(snapshot.bids[i].depthRatio).toBeGreaterThanOrEqual(
        snapshot.bids[i - 1].depthRatio
      );
      expect(snapshot.bids[i].depthRatio).toBeLessThanOrEqual(1);
    }
  });
});
