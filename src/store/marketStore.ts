import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { DEFAULT_SERVER_HOST, normalizeServerHost } from '../constants/markets';
import {
  saveFavorites,
  saveSelectedSymbol,
  saveServerHost,
  saveThemeMode,
} from '../services/storage/persistence';
import { OrderbookSnapshot, SymbolCode, TickerData, TradeItem } from '../types/market';
import { StressPresetKey, ThemeMode } from '../types/settings';
import { ConnectionStatus } from '../types/ws';

export interface MarketStoreState {
  tickers: Partial<Record<SymbolCode, TickerData>>;
  orderbooks: Partial<Record<SymbolCode, OrderbookSnapshot>>;
  trades: Partial<Record<SymbolCode, TradeItem[]>>;

  favorites: SymbolCode[];
  selectedSymbol: SymbolCode;
  themeMode: ThemeMode;
  serverHost: string;
  activePreset: StressPresetKey;

  connectionStatus: ConnectionStatus;
  reconnectAttempt: number;

  commitBatch: (patch: {
    tickers?: Partial<Record<SymbolCode, TickerData>>;
    orderbooks?: Partial<Record<SymbolCode, OrderbookSnapshot>>;
    trades?: Partial<Record<SymbolCode, TradeItem[]>>;
  }) => void;
  evictSymbolDetail: (symbol: SymbolCode, channel: 'l2_orderbook' | 'all_trades') => void;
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

export const useMarketStore = create<MarketStoreState>()(
  subscribeWithSelector((set, get) => ({
    tickers: {},
    orderbooks: {},
    trades: {},

    favorites: ['BTCUSD', 'SOLUSD'],
    selectedSymbol: 'BTCUSD',
    themeMode: 'dark',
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
        if (channel === 'l2_orderbook') {
          if (!(symbol in state.orderbooks)) return state;
          const next = { ...state.orderbooks };
          delete next[symbol];
          return { orderbooks: next };
        }
        if (channel === 'all_trades') {
          if (!(symbol in state.trades)) return state;
          const next = { ...state.trades };
          delete next[symbol];
          return { trades: next };
        }
        return state;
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
      set((state) => {
        const nextBooks = { ...state.orderbooks };
        delete nextBooks[prev];
        const nextTrades = { ...state.trades };
        delete nextTrades[prev];
        return {
          selectedSymbol: symbol,
          orderbooks: nextBooks,
          trades: nextTrades,
        };
      });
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
      const next: ThemeMode = get().themeMode === 'dark' ? 'light' : 'dark';
      set({ themeMode: next });
      void saveThemeMode(next);
    },

    setServerHost: (host) => {
      const normalized = normalizeServerHost(host);
      set({ serverHost: normalized });
      void saveServerHost(normalized);
    },

    setActivePreset: (activePreset) => set({ activePreset }),
  }))
);
