import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SYMBOL_MAP } from '../../../constants/markets';
import { useConnectionInfo } from '../../../hooks/useConnectionInfo';
import { useIsFavorite } from '../../../hooks/useIsFavorite';
import { useTicker } from '../../../hooks/useTicker';
import { useMarketStore } from '../../../store/marketStore';
import { useTheme } from '../../../theme/ThemeContext';
import {
  formatCompactUsd,
  formatFundingRate,
  formatPercentChange,
  formatPrice,
  formatUsdPrice,
} from '../../../utils/formatters.utils';
import { TickerStatsHeaderProps } from '../types/trade.types';

/**
 * Delta Exchange–styled product detail header + compact 24h market stats strip.
 */
const TickerStatsHeaderInner: React.FC<TickerStatsHeaderProps> = ({
  symbol,
  onOpenSymbolPicker,
}) => {
  const { colors, spacing, radii, typography } = useTheme();
  const meta = SYMBOL_MAP[symbol];
  const ticker = useTicker(symbol);
  const isFavorite = useIsFavorite(symbol);
  const { status: connectionStatus, reconnectAttempt } = useConnectionInfo();

  const isStale =
    connectionStatus === 'offline' ||
    (connectionStatus === 'reconnecting' && reconnectAttempt >= 1);
  const isUp = (ticker?.tickDirection ?? 'up') !== 'down';
  const chgPct = ticker?.change24hPct ?? 0;
  const isChgPos = chgPct >= 0;
  const heroColor = isUp ? colors.bull : colors.bear;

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
                  {ticker?.leverage ?? meta.leverage}x
                </Text>
              </View>
            </View>
            <Text style={[styles.symbolSubtitle, { color: colors.textSecondary }]}>
              {ticker?.description ?? meta.description}
            </Text>
          </Pressable>
        </View>

        <View style={styles.rightGroup}>
          <View style={styles.priceAlign}>
            <View style={styles.heroPriceRow}>
              <Text style={[typography.heroPrice, { color: heroColor }]}>
                {ticker ? formatUsdPrice(ticker.lastPrice, symbol) : '—'}
              </Text>
              {ticker ? (
                <Ionicons
                  name={isUp ? 'arrow-up' : 'arrow-down'}
                  size={14}
                  color={heroColor}
                  style={styles.heroArrow}
                />
              ) : null}
            </View>
            <Text
              style={[
                typography.numericSmall,
                styles.chgText,
                { color: isChgPos ? colors.bull : colors.bear },
              ]}
            >
              {ticker ? formatPercentChange(chgPct) : '0.00%'}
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
        <View style={[styles.statItem, styles.statMarkCol]}>
          <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
            Mark
          </Text>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={[typography.numericSmall, { color: colors.textPrimary }]}
          >
            {ticker ? formatPrice(ticker.markPrice, symbol) : '—'}
          </Text>
        </View>

        <View style={[styles.statItem, styles.statVolCol]}>
          <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
            24h Vol
          </Text>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={[typography.numericSmall, { color: colors.textPrimary }]}
          >
            {ticker ? formatCompactUsd(ticker.turnoverUsd) : '—'}
          </Text>
        </View>

        <View style={[styles.statItem, styles.statRangeCol]}>
          <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
            24h H / L
          </Text>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={[typography.numericSmall, { color: colors.textPrimary }]}
          >
            {ticker
              ? `${formatPrice(ticker.high24h, symbol)} / ${formatPrice(ticker.low24h, symbol)}`
              : '—'}
          </Text>
        </View>

        <View style={[styles.statItem, styles.statFundingCol]}>
          <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
            Funding
          </Text>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={[
              typography.numericSmall,
              {
                color: (ticker?.fundingRate ?? 0) >= 0 ? colors.bull : colors.bear,
              },
            ]}
          >
            {ticker ? formatFundingRate(ticker.fundingRate) : '—'}
          </Text>
        </View>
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
