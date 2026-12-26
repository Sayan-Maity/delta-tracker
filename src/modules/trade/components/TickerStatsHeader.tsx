import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { SYMBOL_MAP } from '../../../constants/markets';
import { useConnectionInfo } from '../../../hooks/useConnectionInfo';
import { useIsFavorite } from '../../../hooks/useIsFavorite';
import { useTicker } from '../../../hooks/useTicker';
import { useMarketStore } from '../../../store/marketStore';
import { useTheme } from '../../../theme/ThemeContext';
import { AppTheme } from '../../../theme/tokens';
import { SymbolCode, SymbolMeta, TickerData } from '../../../types/market';
import {
  formatCompactUsd,
  formatFundingRate,
  formatPercentChange,
  formatPrice,
  formatUsdPrice,
} from '../../../utils/formatters.utils';
import { TickerStatsHeaderProps } from '../types/trade.types';

interface HeaderDisplay {
  leverage: number;
  description: string;
  lastPriceText: string;
  changeText: string;
  markText: string;
  volText: string;
  rangeText: string;
  fundingText: string;
  heroColor: string;
  changeColor: string;
  fundingColor: string;
  arrowIcon: 'arrow-up' | 'arrow-down' | null;
}

/** Computes formatted labels and semantic colors for the ticker header & 24h strip. */
function buildHeaderDisplay(
  symbol: SymbolCode,
  meta: SymbolMeta,
  ticker: TickerData | undefined,
  colors: AppTheme['colors']
): HeaderDisplay {
  if (!ticker) {
    return {
      leverage: meta.leverage,
      description: meta.description,
      lastPriceText: '—',
      changeText: '0.00%',
      markText: '—',
      volText: '—',
      rangeText: '—',
      fundingText: '—',
      heroColor: colors.bull,
      changeColor: colors.bull,
      fundingColor: colors.bull,
      arrowIcon: null,
    };
  }

  const isUp = ticker.tickDirection !== 'down';
  return {
    leverage: ticker.leverage,
    description: ticker.description,
    lastPriceText: formatUsdPrice(ticker.lastPrice, symbol),
    changeText: formatPercentChange(ticker.change24hPct),
    markText: formatPrice(ticker.markPrice, symbol),
    volText: formatCompactUsd(ticker.turnoverUsd),
    rangeText: `${formatPrice(ticker.high24h, symbol)} / ${formatPrice(ticker.low24h, symbol)}`,
    fundingText: formatFundingRate(ticker.fundingRate),
    heroColor: isUp ? colors.bull : colors.bear,
    changeColor: ticker.change24hPct >= 0 ? colors.bull : colors.bear,
    fundingColor: ticker.fundingRate >= 0 ? colors.bull : colors.bear,
    arrowIcon: isUp ? 'arrow-up' : 'arrow-down',
  };
}

interface StatCellProps {
  label: string;
  value: string;
  valueColor: string;
  colStyle: StyleProp<ViewStyle>;
  theme: AppTheme;
}

const StatCell: React.FC<StatCellProps> = ({ label, value, valueColor, colStyle, theme }) => (
  <View style={[styles.statItem, colStyle]}>
    <Text
      numberOfLines={1}
      style={[theme.typography.caption, { color: theme.colors.textMuted }]}
    >
      {label}
    </Text>
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.85}
      style={[theme.typography.numericSmall, { color: valueColor }]}
    >
      {value}
    </Text>
  </View>
);

/**
 * Delta Exchange–styled product detail header + compact 24h market stats strip.
 */
const TickerStatsHeaderInner: React.FC<TickerStatsHeaderProps> = ({
  symbol,
  onOpenSymbolPicker,
}) => {
  const theme = useTheme();
  const { colors, spacing, radii, typography } = theme;
  const meta = SYMBOL_MAP[symbol];
  const ticker = useTicker(symbol);
  const isFavorite = useIsFavorite(symbol);
  const { status: connectionStatus, reconnectAttempt } = useConnectionInfo();

  const isStale =
    connectionStatus === 'offline' ||
    (connectionStatus === 'reconnecting' && reconnectAttempt >= 1);
  const display = buildHeaderDisplay(symbol, meta, ticker, colors);

  return (
    <View
      style={{
        backgroundColor: colors.background,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.border,
        opacity: isStale ? 0.78 : 1,
      }}
    >
      {/* Top Navigation + Hero Price Bar */}
      <View
        style={[
          styles.topBar,
          {
            paddingHorizontal: spacing.lg,
            paddingVertical: 10,
          },
        ]}
      >
        <View style={styles.leftGroup}>
          <Pressable
            onPress={() => useMarketStore.getState().toggleFavorite(symbol)}
            hitSlop={10}
          >
            <Ionicons
              name={isFavorite ? 'star' : 'star-outline'}
              size={19}
              color={isFavorite ? colors.starActive : colors.starInactive}
            />
          </Pressable>

          <Pressable
            onPress={onOpenSymbolPicker}
            hitSlop={8}
            style={({ pressed }) => [styles.symbolPickerBtn, { opacity: pressed ? 0.72 : 1 }]}
          >
            <View style={styles.symbolRow}>
              <Text style={[styles.symbolTitle, { color: colors.textPrimary }]}>{symbol}</Text>
              <Ionicons name="caret-down" size={12} color={colors.accent} />
              <View
                style={[
                  styles.levBadge,
                  { backgroundColor: colors.leverageBg, borderRadius: radii.sm },
                ]}
              >
                <Text style={[typography.badge, { color: colors.leverageText }]}>
                  {display.leverage}x
                </Text>
              </View>
            </View>
            <Text style={[styles.symbolSubtitle, { color: colors.textSecondary }]}>
              {display.description}
            </Text>
          </Pressable>
        </View>

        <View style={styles.rightGroup}>
          <View style={styles.priceAlign}>
            <View style={styles.heroPriceRow}>
              <Text style={[typography.heroPrice, { color: display.heroColor }]}>
                {display.lastPriceText}
              </Text>
              {display.arrowIcon ? (
                <Ionicons
                  name={display.arrowIcon}
                  size={14}
                  color={display.heroColor}
                  style={styles.heroArrow}
                />
              ) : null}
            </View>
            <Text
              style={[typography.numericSmall, styles.chgText, { color: display.changeColor }]}
            >
              {display.changeText}
            </Text>
          </View>
        </View>
      </View>

      {/* Compact 24h Ticker Stats Strip */}
      <View
        style={[
          styles.statsStrip,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.sm,
          },
        ]}
      >
        <StatCell
          label="Mark"
          value={display.markText}
          valueColor={colors.textPrimary}
          colStyle={styles.statMarkCol}
          theme={theme}
        />
        <StatCell
          label="24h Vol"
          value={display.volText}
          valueColor={colors.textPrimary}
          colStyle={styles.statVolCol}
          theme={theme}
        />
        <StatCell
          label="24h H / L"
          value={display.rangeText}
          valueColor={colors.textPrimary}
          colStyle={styles.statRangeCol}
          theme={theme}
        />
        <StatCell
          label="Funding"
          value={display.fundingText}
          valueColor={display.fundingColor}
          colStyle={styles.statFundingCol}
          theme={theme}
        />
      </View>
    </View>
  );
};

export const TickerStatsHeader = React.memo(TickerStatsHeaderInner);

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  symbolPickerBtn: {
    paddingVertical: 1,
  },
  symbolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  symbolTitle: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  symbolSubtitle: {
    fontSize: 11.5,
    fontWeight: '400',
    marginTop: 1,
  },
  levBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  rightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  priceAlign: {
    alignItems: 'flex-end',
  },
  heroPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  heroArrow: {
    marginTop: 1,
  },
  chgText: {
    fontWeight: '600',
    marginTop: 2,
  },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  statItem: {
    gap: 2,
  },
  statMarkCol: {
    flex: 0.9,
  },
  statVolCol: {
    flex: 0.95,
  },
  statRangeCol: {
    flex: 1.55,
  },
  statFundingCol: {
    flex: 0.9,
    alignItems: 'flex-end',
  },
});
