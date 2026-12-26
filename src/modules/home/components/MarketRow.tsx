import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useConnectionInfo } from '../../../hooks/useConnectionInfo';
import { useIsFavorite } from '../../../hooks/useIsFavorite';
import { useTicker } from '../../../hooks/useTicker';
import { useMarketStore } from '../../../store/marketStore';
import { useTheme } from '../../../theme/ThemeContext';
import {
  formatCompactUsd,
  formatPercentChange,
  formatUsdPrice,
} from '../../../utils/formatters.utils';
import { MarketRowProps } from '../types/home.types';

/**
 * Memoized product list row subscribed only to its own symbol ticker & favorite state.
 * Matches Delta Exchange Markets list layout (star, symbol + leverage tag, price/vol, % pill).
 */
const MarketRowInner: React.FC<MarketRowProps> = ({ meta, onSelect }) => {
  const { colors, spacing, radii, typography } = useTheme();
  const ticker = useTicker(meta.symbol);
  const isFavorite = useIsFavorite(meta.symbol);
  const { status: connectionStatus, reconnectAttempt } = useConnectionInfo();
  const [starScale] = useState(() => new Animated.Value(1));

  const handleFavouritePress = () => {
    starScale.setValue(0.8);
    Animated.spring(starScale, {
      toValue: 1,
      friction: 4,
      tension: 260,
      useNativeDriver: true,
    }).start();
    useMarketStore.getState().toggleFavorite(meta.symbol);
  };

  const isStale =
    connectionStatus === 'offline' ||
    (connectionStatus === 'reconnecting' && reconnectAttempt >= 1);
  const chgPct = ticker?.change24hPct ?? 0;
  const isPositive = chgPct >= 0;
  const pillBg = isPositive ? colors.bullBg : colors.bearBg;

  return (
    <Pressable
      onPress={() => onSelect(meta.symbol)}
      style={({ pressed }) => [
        styles.row,
        {
          borderBottomColor: colors.border,
          paddingHorizontal: spacing.lg,
          paddingVertical: 13,
          backgroundColor: pressed ? colors.surface : 'transparent',
          opacity: isStale ? 0.72 : 1,
        },
      ]}
    >
      {/* Left: Star + Symbol + Leverage Pill + Subtitle */}
      <View style={styles.leftCol}>
        <Pressable
          onPress={handleFavouritePress}
          hitSlop={10}
          style={styles.starBtn}
          accessibilityLabel={`Toggle favorite ${meta.symbol}`}
        >
          <Animated.View style={{ transform: [{ scale: starScale }] }}>
            <Ionicons
              name={isFavorite ? 'star' : 'star-outline'}
              size={17}
              color={isFavorite ? colors.starActive : colors.starInactive}
            />
          </Animated.View>
        </Pressable>

        <View style={styles.nameWrap}>
          <View style={styles.symbolLine}>
            <Text style={[typography.symbol, { color: colors.textPrimary }]}>
              {meta.symbol}
            </Text>
            <View
              style={[
                styles.leveragePill,
                {
                  backgroundColor: colors.leverageBg,
                  borderRadius: radii.sm,
                },
              ]}
            >
              <Text style={[typography.badge, { color: colors.leverageText }]}>
                {ticker?.leverage ?? meta.leverage}x
              </Text>
            </View>
          </View>
          <Text
            style={[typography.caption, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {ticker?.description ?? meta.description}
          </Text>
        </View>
      </View>

      {/* Right: Price / Volume + 24h Chg Pill */}
      <View style={styles.rightCol}>
        <View style={styles.priceWrap}>
          <Text style={[typography.numeric, styles.priceText, { color: colors.textPrimary }]}>
            {ticker ? formatUsdPrice(ticker.lastPrice, meta.symbol) : '—'}
          </Text>
          <Text style={[typography.numericSmall, { color: colors.textSecondary }]}>
            {ticker ? formatCompactUsd(ticker.turnoverUsd) : '—'}
          </Text>
        </View>

        <View
          style={[
            styles.chgPill,
            {
              backgroundColor: ticker ? pillBg : colors.elevatedSurface,
              borderRadius: 6,
            },
          ]}
        >
          <Text
            style={[
              typography.numericSmall,
              {
                color: ticker ? '#FFFFFF' : colors.textMuted,
                fontWeight: '700',
              },
            ]}
          >
            {ticker ? formatPercentChange(chgPct) : '0.00%'}
          </Text>
        </View>
      </View>
    </Pressable>
  );
};

export const MarketRow = React.memo(MarketRowInner);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  leftCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingRight: 8,
  },
  starBtn: {
    paddingVertical: 4,
  },
  nameWrap: {
    flex: 1,
    gap: 2,
  },
  symbolLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  leveragePill: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
  },
  rightCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  priceWrap: {
    alignItems: 'flex-end',
    gap: 2,
  },
  priceText: {
    fontSize: 14,
    fontWeight: '700',
  },
  chgPill: {
    minWidth: 74,
    paddingVertical: 7,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
