import React, { createContext, useContext, useDeferredValue, useMemo } from 'react';
import { THEME_MODES } from '../constants/theme';
import { useMarketStore } from '../store/marketStore';
import { AppTheme, getTheme } from './tokens';

export interface ThemeProviderProps {
  children: React.ReactNode;
}

interface ThemeContextValue {
  urgent: AppTheme;
  deferred: AppTheme;
}

const DEFAULT_THEME = getTheme(THEME_MODES.DARK);
const ThemeContext = createContext<ThemeContextValue>({
  urgent: DEFAULT_THEME,
  deferred: DEFAULT_THEME,
});

/**
 * Provides Delta Exchange dark/light theme tokens.
 * `urgent` updates immediately for active Settings/chrome, while `deferred` uses
 * React 19 `useDeferredValue` so off-screen bottom tabs never block the toggle tap.
 */
export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const themeMode = useMarketStore((state) => state.themeMode);
  const urgent = useMemo(() => getTheme(themeMode), [themeMode]);
  const deferred = useDeferredValue(urgent);
  const value = useMemo(() => ({ urgent, deferred }), [urgent, deferred]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useUrgentTheme(): AppTheme {
  return useContext(ThemeContext).urgent;
}

export function useTheme(): AppTheme {
  return useContext(ThemeContext).deferred;
}
