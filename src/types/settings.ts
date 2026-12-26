import { THEME_MODES } from '../constants/theme';

export type StressPresetKey = 'calm' | 'normal' | 'fast' | 'extreme';

export type ThemeMode = (typeof THEME_MODES)[keyof typeof THEME_MODES];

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
