import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_SERVER_HOST,
  isSymbolCode,
  normalizeServerHost,
} from '../../constants/markets';
import { THEME_MODES } from '../../constants/theme';
import { SymbolCode } from '../../types/market';
import { ThemeMode } from '../../types/settings';
import { parseJsonValue } from '../../utils/json.utils';

const KEYS = {
  favorites: '@delta_tracker/favorites_v1',
  themeMode: '@delta_tracker/theme_v1',
  serverHost: '@delta_tracker/server_host_v1',
  selectedSymbol: '@delta_tracker/last_symbol_v1',
} as const;

export interface PersistedPreferences {
  favorites: SymbolCode[];
  themeMode: ThemeMode;
  serverHost: string;
  selectedSymbol: SymbolCode;
}

/** Loads persisted favorites, theme mode, server host, and last opened symbol. */
export async function loadPersistedPreferences(): Promise<PersistedPreferences> {
  try {
    const entries = await AsyncStorage.multiGet([
      KEYS.favorites,
      KEYS.themeMode,
      KEYS.serverHost,
      KEYS.selectedSymbol,
    ]);
    const map = new Map(entries);

    let favorites: SymbolCode[] = ['BTCUSD', 'SOLUSD'];
    const rawFavs = map.get(KEYS.favorites);
    if (rawFavs) {
      const parsed = parseJsonValue(rawFavs);
      if (Array.isArray(parsed)) {
        favorites = parsed.filter(
          (item): item is SymbolCode => typeof item === 'string' && isSymbolCode(item)
        );
      }
    }

    const rawTheme = map.get(KEYS.themeMode);
    const themeMode: ThemeMode =
      rawTheme === THEME_MODES.LIGHT ? THEME_MODES.LIGHT : THEME_MODES.DARK;

    const rawHost = map.get(KEYS.serverHost);
    const serverHost = rawHost ? normalizeServerHost(rawHost) : DEFAULT_SERVER_HOST;

    const rawSym = map.get(KEYS.selectedSymbol);
    const selectedSymbol: SymbolCode = rawSym && isSymbolCode(rawSym) ? rawSym : 'BTCUSD';

    return { favorites, themeMode, serverHost, selectedSymbol };
  } catch {
    return {
      favorites: ['BTCUSD', 'SOLUSD'],
      themeMode: THEME_MODES.DARK,
      serverHost: DEFAULT_SERVER_HOST,
      selectedSymbol: 'BTCUSD',
    };
  }
}

export async function saveFavorites(favorites: SymbolCode[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.favorites, JSON.stringify(favorites));
  } catch {
    // Non-fatal persistence failure; in-memory state stays intact.
  }
}

export async function saveThemeMode(mode: ThemeMode): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.themeMode, mode);
  } catch {
    // Non-fatal persistence failure.
  }
}

export async function saveServerHost(host: string): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.serverHost, normalizeServerHost(host));
  } catch {
    // Non-fatal persistence failure.
  }
}

export async function saveSelectedSymbol(symbol: SymbolCode): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.selectedSymbol, symbol);
  } catch {
    // Non-fatal persistence failure.
  }
}
