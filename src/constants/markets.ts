import { SymbolCode, SymbolMeta } from '../types/market';
import { IntervalsConfig, StressPresetKey } from '../types/settings';

export const WS_CHANNELS = {
  TICKER: 'v2/ticker',
  ORDERBOOK: 'l2_orderbook',
  TRADES: 'all_trades',
  SUBSCRIPTIONS: 'subscriptions',
} as const;

export const SYMBOL_CODES: readonly SymbolCode[] = [
  'BTCUSD',
  'ETHUSD',
  'PAXGUSD',
  'SOLUSD',
  'XRPUSD',
  'DOGEUSD',
];

export const SYMBOL_MAP: Record<SymbolCode, SymbolMeta> = {
  BTCUSD: {
    symbol: 'BTCUSD',
    baseAsset: 'BTC',
    description: 'Bitcoin Perpetual',
    precision: 1,
    leverage: 200,
  },
  ETHUSD: {
    symbol: 'ETHUSD',
    baseAsset: 'ETH',
    description: 'Ethereum Perpetual',
    precision: 2,
    leverage: 200,
  },
  PAXGUSD: {
    symbol: 'PAXGUSD',
    baseAsset: 'PAXG',
    description: 'PAX Gold Perpetual',
    precision: 2,
    leverage: 100,
  },
  SOLUSD: {
    symbol: 'SOLUSD',
    baseAsset: 'SOL',
    description: 'Solana Perpetual',
    precision: 4,
    leverage: 100,
  },
  XRPUSD: {
    symbol: 'XRPUSD',
    baseAsset: 'XRP',
    description: 'Ripple Perpetual',
    precision: 4,
    leverage: 100,
  },
  DOGEUSD: {
    symbol: 'DOGEUSD',
    baseAsset: 'DOGE',
    description: 'Dogecoin Perpetual',
    precision: 6,
    leverage: 50,
  },
};

export const SYMBOLS: readonly SymbolMeta[] = SYMBOL_CODES.map((code) => SYMBOL_MAP[code]);

/** Runtime type guard verifying whether a string is a supported contract `SymbolCode`. */
export function isSymbolCode(value: string): value is SymbolCode {
  return Object.prototype.hasOwnProperty.call(SYMBOL_MAP, value);
}

export const UI_FLUSH_INTERVAL_MS = 300; // ~3.3 Hz calm readable cadence with JS headroom
export const WATCHDOG_SILENCE_MS = 5000;
export const WATCHDOG_CHECK_MS = 2000;

export const DEFAULT_SERVER_HOST = 'localhost';
const WS_PORT = 8080;
const HTTP_PORT = 3000;

/**
 * Extracts a bare hostname/IP from user-entered server strings
 * (strips protocol prefixes, paths, and accidental `:port` suffixes).
 */
export function normalizeServerHost(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return DEFAULT_SERVER_HOST;
  const withoutProtocol = trimmed.replace(/^(wss?|https?):\/\//i, '');
  const hostAndPort = withoutProtocol.split('/')[0] ?? '';
  const withoutPort = hostAndPort.replace(/:\d+$/, '').trim();
  return withoutPort || DEFAULT_SERVER_HOST;
}

export function buildWsUrl(host: string): string {
  return `ws://${normalizeServerHost(host)}:${WS_PORT}`;
}

export function buildHttpBaseUrl(host: string): string {
  return `http://${normalizeServerHost(host)}:${HTTP_PORT}`;
}

export const STRESS_PRESETS: Record<
  StressPresetKey,
  { label: string; subtitle: string; intervals: IntervalsConfig }
> = {
  calm: {
    label: 'Calm',
    subtitle: 'Battery-friendly debug cadence',
    intervals: {
      [WS_CHANNELS.TRADES]: { min: 150, max: 300 },
      [WS_CHANNELS.ORDERBOOK]: { min: 200, max: 400 },
      [WS_CHANNELS.TICKER]: { min: 250, max: 500 },
    },
  },
  normal: {
    label: 'Normal',
    subtitle: 'Mock server default frequency',
    intervals: {
      [WS_CHANNELS.TRADES]: { min: 5, max: 20 },
      [WS_CHANNELS.ORDERBOOK]: { min: 10, max: 40 },
      [WS_CHANNELS.TICKER]: { min: 10, max: 50 },
    },
  },
  fast: {
    label: 'Fast',
    subtitle: 'High-frequency market surge',
    intervals: {
      [WS_CHANNELS.TRADES]: { min: 3, max: 10 },
      [WS_CHANNELS.ORDERBOOK]: { min: 5, max: 15 },
      [WS_CHANNELS.TICKER]: { min: 5, max: 20 },
    },
  },
  extreme: {
    label: 'Extreme',
    subtitle: '1–5 ms max stress firehose',
    intervals: {
      [WS_CHANNELS.TRADES]: { min: 1, max: 5 },
      [WS_CHANNELS.ORDERBOOK]: { min: 1, max: 5 },
      [WS_CHANNELS.TICKER]: { min: 1, max: 5 },
    },
  },
};
