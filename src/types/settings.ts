export type StressPresetKey = 'calm' | 'normal' | 'fast' | 'extreme';

export type ThemeMode = 'dark' | 'light';

export interface ChannelIntervalRange {
  min: number;
  max: number;
}

export interface IntervalsConfig {
  all_trades: ChannelIntervalRange;
  candlestick?: ChannelIntervalRange;
  l2_orderbook: ChannelIntervalRange;
  'v2/ticker': ChannelIntervalRange;
}
