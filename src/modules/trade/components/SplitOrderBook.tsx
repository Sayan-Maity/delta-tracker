import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { ORDERBOOK_VISIBLE_LEVELS } from '../constants/trade.constants';
import { useOrderBook } from '../../../hooks/useOrderBook';
import { useTheme } from '../../../theme/ThemeContext';
import { formatCompactSize, formatPrice } from '../../../utils/formatters.utils';
import { StreamWaitingPlaceholder } from '../skeletons/StreamWaitingPlaceholder';
import { OrderBookSideRowProps, SplitOrderBookProps } from '../types/trade.types';

const SLOT_INDICES = Array.from({ length: ORDERBOOK_VISIBLE_LEVELS }, (_, i) => i);

/**
 * Fixed-slot row with percentage depth bar anchored at the center spine.
 * Receives theme via props so 24 slots don't subscribe individually to Context.
 */
const OrderBookSideRowInner: React.FC<OrderBookSideRowProps> = ({ level, side, theme }) => {
  const { colors, typography } = theme;
  const isAsk = side === 'ask';
  const ratio = level ? Math.max(0, Math.min(1, level.depthRatio)) : 0;
  const widthPct = `${Math.round(ratio * 100)}%` as `${number}%`;
  const barColor = isAsk ? colors.bearDepth : colors.bullDepth;
  const priceColor = isAsk ? colors.bear : colors.bull;

  return (
    <View style={styles.sideCell}>
      {ratio > 0 ? (
        <View
          pointerEvents="none"
          style={[
            styles.depthFill,
            isAsk ? styles.depthRight : styles.depthLeft,
            {
              width: widthPct,
              backgroundColor: barColor,
            },
          ]}
        />
      ) : null}

      {isAsk ? (
        <>
          <Text style={[typography.numericSmall, { color: priceColor }]}>
            {level ? level.priceFormatted : '—'}
          </Text>
          <Text style={[typography.numericSmall, { color: colors.textPrimary }]}>
            {level ? formatCompactSize(level.size) : '—'}
          </Text>
        </>
      ) : (
        <>
          <Text style={[typography.numericSmall, { color: colors.textPrimary }]}>
            {level ? formatCompactSize(level.size) : '—'}
          </Text>
          <Text style={[typography.numericSmall, { color: priceColor }]}>
            {level ? level.priceFormatted : '—'}
          </Text>
        </>
      )}
    </View>
  );
};

const OrderBookSideRow = React.memo(OrderBookSideRowInner);

/**
 * Delta Exchange–style mirrored two-column L2 Order Book (Asks left, Bids right).
 */
const SplitOrderBookInner: React.FC<SplitOrderBookProps> = ({ symbol, isActive = true }) => {
  const theme = useTheme();
  const { colors, spacing, typography } = theme;
  const book = useOrderBook(symbol, isActive);

  return (
    <View style={styles.container}>
      {/* Spread & Mid Summary Strip */}
      <View
        style={[
          styles.spreadBar,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingHorizontal: spacing.lg,
            paddingVertical: 7,
          },
        ]}
      >
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          Mid:{' '}
          <Text style={[typography.numericSmall, { color: colors.textPrimary }]}>
            {book ? formatPrice(book.midPrice, symbol) : '—'}
          </Text>
        </Text>
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          Spread:{' '}
          <Text style={[typography.numericSmall, { color: colors.textPrimary }]}>
            {book
              ? `${formatPrice(book.spread, symbol)} (${book.spreadPct.toFixed(2)}%)`
              : '—'}
          </Text>
        </Text>
      </View>

      {/* Column Headers */}
      <View
        style={[
          styles.headerRow,
          {
            borderBottomColor: colors.border,
            paddingHorizontal: spacing.md,
          },
        ]}
      >
        <View style={styles.halfHeader}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>Price (USD)</Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>Size</Text>
        </View>
        <View style={styles.spineGap} />
        <View style={styles.halfHeader}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>Size</Text>
          <Text style={[typography.caption, { color: colors.textMuted }]}>Price (USD)</Text>
        </View>
      </View>

      {/* Fixed 12-Slot Mirrored Rows or Skeleton */}
      {!book ? (
        <StreamWaitingPlaceholder variant="orderbook" rows={ORDERBOOK_VISIBLE_LEVELS} />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: spacing.md, paddingVertical: 4 }}
        >
          {SLOT_INDICES.map((slotIdx) => (
            <View key={slotIdx} style={styles.splitRow}>
              <View style={styles.halfCol}>
                <OrderBookSideRow level={book.asks[slotIdx]} side="ask" theme={theme} />
              </View>
              <View style={styles.spineGap} />
              <View style={styles.halfCol}>
                <OrderBookSideRow level={book.bids[slotIdx]} side="bid" theme={theme} />
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
};

export const SplitOrderBook = React.memo(SplitOrderBookInner);

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  spreadBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  halfHeader: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  halfCol: {
    flex: 1,
  },
  spineGap: {
    width: 4,
  },
  sideCell: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    overflow: 'hidden',
  },
  depthFill: {
    position: 'absolute',
    top: 1,
    bottom: 1,
  },
  depthRight: {
    right: 0,
  },
  depthLeft: {
    left: 0,
  },
});
