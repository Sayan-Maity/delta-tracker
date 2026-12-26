import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SYMBOL_MAP } from '../../../constants/markets';
import { useTrades } from '../../../hooks/useTrades';
import { useTheme } from '../../../theme/ThemeContext';
import { ThemeColors } from '../../../theme/tokens';
import { TickDirection } from '../../../types/market';
import { MAX_RECENT_TRADES } from '../constants/trade.constants';
import { StreamWaitingPlaceholder } from '../skeletons/StreamWaitingPlaceholder';
import { RecentTradesTableProps, TradeSlotRowProps } from '../types/trade.types';

const SLOT_INDICES = Array.from({ length: MAX_RECENT_TRADES }, (_, i) => i);

/** Resolves trade price color from tick direction, falling back to taker side color. */
function getTradePriceColor(
  tickDirection: TickDirection,
  sideColor: string,
  colors: ThemeColors
): string {
  if (tickDirection === 'down') return colors.bear;
  if (tickDirection === 'up') return colors.bull;
  return sideColor;
}

/** Resolves row flash highlight background for newly arrived trades. */
function getTradeHighlightBg(isNew: boolean, isBuy: boolean, colors: ThemeColors): string {
  if (!isNew) return 'transparent';
  return isBuy ? colors.bullDepth : colors.bearDepth;
}

/**
 * Fixed-slot trade row matching Delta Exchange's centered 50/50 split columns:
 * Left half: Price (with crisp diagonal tick arrow) + Size
 * Right half: Time + Taker (B / S)
 */
const TradeSlotRowInner: React.FC<TradeSlotRowProps> = ({ item, theme }) => {
  if (!item) return null;

  const { colors, typography } = theme;
  const isBuy = item.takerSide === 'B';
  const sideColor = isBuy ? colors.bull : colors.bear;
  const priceColor = getTradePriceColor(item.tickDirection, sideColor, colors);
  const highlightBg = getTradeHighlightBg(item.isNew, isBuy, colors);

  return (
    <View
      style={[
        styles.row,
        {
          borderBottomColor: colors.border,
          backgroundColor: highlightBg,
        },
      ]}
    >
      <View style={styles.leftHalf}>
        <View style={styles.priceWrap}>
          <Text style={[typography.numericSmall, { color: priceColor }]}>
            {item.priceFormatted}
          </Text>
          {item.tickDirection !== 'flat' ? (
            <MaterialCommunityIcons
              name={item.tickDirection === 'up' ? 'arrow-top-right' : 'arrow-bottom-left'}
              size={13}
              color={priceColor}
            />
          ) : null}
        </View>
        <Text style={[typography.numericSmall, { color: colors.textPrimary }]}>
          {item.sizeFormatted}
        </Text>
      </View>

      <View style={styles.centerGap} />

      <View style={styles.rightHalf}>
        <Text style={[typography.numericSmall, { color: colors.textSecondary }]}>
          {item.timeFormatted}
        </Text>
        <Text style={[typography.numericSmall, { color: sideColor, fontWeight: '700' }]}>
          {item.takerSide}
        </Text>
      </View>
    </View>
  );
};

const TradeSlotRow = React.memo(TradeSlotRowInner);

/**
 * Delta Exchange–style 4-column Recent Trades list aligned cleanly across the center axis.
 */
const RecentTradesTableInner: React.FC<RecentTradesTableProps> = ({
  symbol,
  isActive = true,
}) => {
  const theme = useTheme();
  const { colors, spacing, typography } = theme;
  const trades = useTrades(symbol, isActive);
  const baseAsset = SYMBOL_MAP[symbol]?.baseAsset ?? symbol;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            paddingHorizontal: spacing.lg,
          },
        ]}
      >
        <View style={styles.leftHalf}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>Price (USD)</Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            Size ({baseAsset})
          </Text>
        </View>

        <View style={styles.centerGap} />

        <View style={styles.rightHalf}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>Time</Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>Taker</Text>
        </View>
      </View>

      {trades.length === 0 ? (
        <StreamWaitingPlaceholder message="Waiting for live trades..." />
      ) : (
        <ScrollView>
          {SLOT_INDICES.map((slotIdx) => (
            <TradeSlotRow key={slotIdx} item={trades[slotIdx]} theme={theme} />
          ))}
        </ScrollView>
      )}
    </View>
  );
};

export const RecentTradesTable = React.memo(RecentTradesTableInner);

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  leftHalf: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  centerGap: {
    width: 18,
  },
  rightHalf: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
});
