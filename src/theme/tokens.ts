import { TextStyle } from 'react-native';
import { THEME_MODES } from '../constants/theme';
import { ThemeMode } from '../types/settings';

export interface ThemeColors {
  background: string;
  surface: string;
  elevatedSurface: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentText: string;
  bull: string;
  bullBg: string;
  bullDepth: string;
  bear: string;
  bearBg: string;
  bearDepth: string;
  warning: string;
  warningBg: string;
  leverageBg: string;
  leverageText: string;
  starActive: string;
  starInactive: string;
  chipActiveBg: string;
  chipActiveBorder: string;
  overlay: string;
}

const DARK_COLORS: ThemeColors = {
  background: '#111317',
  surface: '#1A1D24',
  elevatedSurface: '#222630',
  border: '#262B35',
  textPrimary: '#F3F4F6',
  textSecondary: '#9CA3AF',
  textMuted: '#6B7280',
  accent: '#FF6B00',
  accentText: '#FFFFFF',
  bull: '#00B578',
  bullBg: '#00B578',
  bullDepth: 'rgba(0, 181, 120, 0.20)',
  bear: '#E5484D',
  bearBg: '#E5484D',
  bearDepth: 'rgba(229, 72, 77, 0.20)',
  warning: '#F59E0B',
  warningBg: 'rgba(245, 158, 11, 0.16)',
  leverageBg: '#2D2118',
  leverageText: '#E08E45',
  starActive: '#F59E0B',
  starInactive: '#4B5563',
  chipActiveBg: '#222630',
  chipActiveBorder: '#4B5563',
  overlay: 'rgba(0, 0, 0, 0.65)',
};

const LIGHT_COLORS: ThemeColors = {
  background: '#F4F6F9',
  surface: '#FFFFFF',
  elevatedSurface: '#EBEEF3',
  border: '#E2E6EC',
  textPrimary: '#111827',
  textSecondary: '#4B5563',
  textMuted: '#6B7280',
  accent: '#EA580C',
  accentText: '#FFFFFF',
  bull: '#059669',
  bullBg: '#059669',
  bullDepth: 'rgba(5, 150, 105, 0.16)',
  bear: '#DC2626',
  bearBg: '#DC2626',
  bearDepth: 'rgba(220, 38, 38, 0.16)',
  warning: '#D97706',
  warningBg: 'rgba(217, 119, 6, 0.14)',
  leverageBg: '#FEF3C7',
  leverageText: '#B45309',
  starActive: '#D97706',
  starInactive: '#9CA3AF',
  chipActiveBg: '#FFFFFF',
  chipActiveBorder: '#CBD5E1',
  overlay: 'rgba(17, 24, 39, 0.45)',
};

const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

const RADII = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 18,
  pill: 999,
} as const;

const TYPOGRAPHY: Record<string, TextStyle> = {
  title: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  heroPrice: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
  symbol: {
    fontSize: 15,
    fontWeight: '700',
  },
  bodyMedium: {
    fontSize: 14,
    fontWeight: '600',
  },
  body: {
    fontSize: 13,
    fontWeight: '500',
  },
  numeric: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  numericSmall: {
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  caption: {
    fontSize: 12,
    fontWeight: '400',
  },
  badge: {
    fontSize: 11,
    fontWeight: '700',
  },
};

export interface AppTheme {
  mode: ThemeMode;
  colors: ThemeColors;
  spacing: typeof SPACING;
  radii: typeof RADII;
  typography: typeof TYPOGRAPHY;
}

export function getTheme(mode: ThemeMode): AppTheme {
  return {
    mode,
    colors: mode === THEME_MODES.DARK ? DARK_COLORS : LIGHT_COLORS,
    spacing: SPACING,
    radii: RADII,
    typography: TYPOGRAPHY,
  };
}
