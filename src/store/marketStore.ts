import { create } from 'zustand';
import { DEFAULT_SERVER_HOST, normalizeServerHost, WS_CHANNELS } from '../constants/markets';
import { THEME_MODES } from '../constants/theme';
import {
  saveFavorites,
  saveSelectedSymbol,
  saveServerHost,
  saveThemeMode,
} from '../services/storage/persistence';
import { OrderbookSnapshot, SymbolCode, TickerData, TradeItem } from '../types/market';
import { StressPresetKey, ThemeMode } from '../types/settings';
import { ConnectionStatus } from '../types/ws';

/** Returns a shallow copy of `record` without `symbol`, or the same reference if absent. */
function withoutSymbol<T>(
  record: Partial<Record<SymbolCode, T>>,
  symbol: SymbolCode
): Partial<Record<SymbolCode, T>> {
  if (!(symbol in record)) return record;
  const next = { ...record };
  delete next[symbol];
  return next;
}

export interface MarketStoreState {
  // live-market snapshots
  tickers: Partial<Record<SymbolCode, TickerData>>;
  orderbooks: Partial<Record<SymbolCode, OrderbookSnapshot>>;
  trades: Partial<Record<SymbolCode, TradeItem[]>>;

  // user & app preferences
  favorites: SymbolCode[];
  selectedSymbol: SymbolCode;
  themeMode: ThemeMode;
  serverHost: string;
  activePreset: StressPresetKey;

  // connection status
  connectionStatus: ConnectionStatus;
  reconnectAttempt: number;

  // helpers & actions
  commitBatch: (patch: {
    tickers?: Partial<Record<SymbolCode, TickerData>>;
    orderbooks?: Partial<Record<SymbolCode, OrderbookSnapshot>>;
    trades?: Partial<Record<SymbolCode, TradeItem[]>>;
  }) => void;
  evictSymbolDetail: (
    symbol: SymbolCode,
    channel: typeof WS_CHANNELS.ORDERBOOK | typeof WS_CHANNELS.TRADES
  ) => void;
  setConnectionState: (status: ConnectionStatus, attempt: number) => void;
  hydratePreferences: (prefs: {
    favorites: SymbolCode[];
    themeMode: ThemeMode;
    serverHost: string;
    selectedSymbol?: SymbolCode;
  }) => void;
  setSelectedSymbol: (symbol: SymbolCode) => void;
  toggleFavorite: (symbol: SymbolCode) => void;
  toggleThemeMode: () => void;
  setServerHost: (host: string) => void;
  setActivePreset: (preset: StressPresetKey) => void;
}

export const useMarketStore = create<MarketStoreState>((set, get) => ({
  tickers: {},
  orderbooks: {},
  trades: {},

  favorites: ['BTCUSD', 'SOLUSD'],
  selectedSymbol: 'BTCUSD',
  themeMode: THEME_MODES.DARK,
  serverHost: DEFAULT_SERVER_HOST,
  activePreset: 'normal',

  connectionStatus: 'connecting',
  reconnectAttempt: 0,

  commitBatch: (patch) =>
    set((state) => ({
      tickers: patch.tickers ? { ...state.tickers, ...patch.tickers } : state.tickers,
      orderbooks: patch.orderbooks
        ? { ...state.orderbooks, ...patch.orderbooks }
        : state.orderbooks,
      trades: patch.trades ? { ...state.trades, ...patch.trades } : state.trades,
    })),

  evictSymbolDetail: (symbol, channel) =>
    set((state) => {
      if (channel === WS_CHANNELS.ORDERBOOK) {
        const orderbooks = withoutSymbol(state.orderbooks, symbol);
        return orderbooks === state.orderbooks ? state : { orderbooks };
      }
      const trades = withoutSymbol(state.trades, symbol);
      return trades === state.trades ? state : { trades };
    }),

  setConnectionState: (connectionStatus, reconnectAttempt) =>
    set({ connectionStatus, reconnectAttempt }),

  hydratePreferences: (prefs) =>
    set((state) => ({
      favorites: prefs.favorites,
      themeMode: prefs.themeMode,
      serverHost: normalizeServerHost(prefs.serverHost),
      selectedSymbol: prefs.selectedSymbol ?? state.selectedSymbol,
    })),

  setSelectedSymbol: (symbol) => {
    const prev = get().selectedSymbol;
    if (prev === symbol) return;
    set((state) => ({
      selectedSymbol: symbol,
      orderbooks: withoutSymbol(state.orderbooks, prev),
      trades: withoutSymbol(state.trades, prev),
    }));
    void saveSelectedSymbol(symbol);
  },

  toggleFavorite: (symbol) => {
    const current = get().favorites;
    const exists = current.includes(symbol);
    const next = exists ? current.filter((item) => item !== symbol) : [...current, symbol];
    set({ favorites: next });
    void saveFavorites(next);
  },

  toggleThemeMode: () => {
    const next: ThemeMode =
      get().themeMode === THEME_MODES.DARK ? THEME_MODES.LIGHT : THEME_MODES.DARK;
    set({ themeMode: next });
    void saveThemeMode(next);
  },

  setServerHost: (host) => {
    const normalized = normalizeServerHost(host);
    set({ serverHost: normalized });
    void saveServerHost(normalized);
  },

  setActivePreset: (activePreset) => set({ activePreset }),
}));
