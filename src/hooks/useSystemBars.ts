import { NavigationBar } from 'expo-navigation-bar';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { PLATFORMS } from '../constants/platform';
import { ThemeMode } from '../types/settings';
import { dismissActiveInput } from '../utils/keyboard.utils';

/**
 * Syncs Android's bottom system navigation bar style with the active theme
 * (including initial Expo Go overlay settle timers) and blurs active inputs when
 * the app leaves the foreground.
 *
 * @param systemBarStyle - Icon contrast style (`'light'` icons on dark bar, `'dark'` on light bar).
 */
export function useSystemBars(systemBarStyle: ThemeMode): void {
  useEffect(() => {
    const isAndroid = Platform.OS === PLATFORMS.ANDROID;
    if (isAndroid) {
      NavigationBar.setStyle(systemBarStyle);
    }
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        if (isAndroid) NavigationBar.setStyle(systemBarStyle);
      } else {
        dismissActiveInput();
      }
    });
    return () => {
      sub.remove();
    };
  }, [systemBarStyle]);

  useEffect(() => {
    if (Platform.OS !== PLATFORMS.ANDROID) return;
    const t1 = setTimeout(() => NavigationBar.setStyle(systemBarStyle), 150);
    const t2 = setTimeout(() => NavigationBar.setStyle(systemBarStyle), 700);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // Initial mount settle for Expo Go overlay only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
