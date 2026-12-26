import React, { useEffect, useState } from 'react';
import { Animated, DimensionValue, StyleSheet, View } from 'react-native';
import { useTheme } from '../../../theme/ThemeContext';
import { StreamWaitingPlaceholderProps } from '../types/trade.types';

const DEFAULT_SKELETON_ROWS = 12;
const BAR_WIDTHS: readonly DimensionValue[] = ['44%', '36%', '50%', '32%', '46%', '38%'];
const SIZE_WIDTHS: readonly DimensionValue[] = ['26%', '32%', '22%', '30%', '24%', '28%'];

/**
 * Lightweight pulsing skeleton placeholder matching the Order Book and Recent Trades layouts
 * while initial WebSocket stream frames arrive. Uses a single native-driven opacity node.
 */
export const StreamWaitingPlaceholder: React.FC<StreamWaitingPlaceholderProps> = React.memo(
  ({ variant, rows = DEFAULT_SKELETON_ROWS }) => {
    const { colors, spacing } = useTheme();
    const [pulse] = useState(() => new Animated.Value(0.45));

    useEffect(() => {
      const animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, {
            toValue: 1,
            duration: 700,
            useNativeDriver: true,
          }),
          Animated.timing(pulse, {
            toValue: 0.45,
            duration: 700,
            useNativeDriver: true,
          }),
        ])
      );

      animation.start();
      return () => {
        animation.stop();
      };
    }, [pulse]);

    const rowIndices = Array.from({ length: rows }, (_, i) => i);

    if (variant === 'orderbook') {
      return (
        <Animated.View
          style={[
            styles.orderbookContainer,
            { paddingHorizontal: spacing.md, opacity: pulse },
          ]}
        >
          {rowIndices.map((idx) => {
            const priceWidth = BAR_WIDTHS[idx % BAR_WIDTHS.length];
            const sizeWidth = SIZE_WIDTHS[idx % SIZE_WIDTHS.length];

            return (
              <View key={idx} style={styles.orderbookRow}>
                <View style={styles.orderbookHalf}>
                  <View
                    style={[
                      styles.bar,
                      { width: priceWidth, backgroundColor: colors.elevatedSurface },
                    ]}
                  />
                  <View
                    style={[
                      styles.bar,
                      { width: sizeWidth, backgroundColor: colors.elevatedSurface },
                    ]}
                  />
                </View>
                <View style={styles.orderbookSpineGap} />
                <View style={styles.orderbookHalf}>
                  <View
                    style={[
                      styles.bar,
                      { width: sizeWidth, backgroundColor: colors.elevatedSurface },
                    ]}
                  />
                  <View
                    style={[
                      styles.bar,
                      { width: priceWidth, backgroundColor: colors.elevatedSurface },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </Animated.View>
      );
    }

    return (
      <Animated.View style={{ opacity: pulse }}>
        {rowIndices.map((idx) => {
          const priceWidth = BAR_WIDTHS[idx % BAR_WIDTHS.length];
          const sizeWidth = SIZE_WIDTHS[idx % SIZE_WIDTHS.length];

          return (
            <View key={idx} style={[styles.tradeRow, { borderBottomColor: colors.border }]}>
              <View style={styles.tradeHalf}>
                <View
                  style={[
                    styles.bar,
                    { width: priceWidth, backgroundColor: colors.elevatedSurface },
                  ]}
                />
                <View
                  style={[
                    styles.bar,
                    { width: sizeWidth, backgroundColor: colors.elevatedSurface },
                  ]}
                />
              </View>
              <View style={styles.tradeCenterGap} />
              <View style={styles.tradeHalf}>
                <View
                  style={[
                    styles.bar,
                    styles.timeBar,
                    { backgroundColor: colors.elevatedSurface },
                  ]}
                />
                <View
                  style={[
                    styles.bar,
                    styles.takerBar,
                    { backgroundColor: colors.elevatedSurface },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </Animated.View>
    );
  }
);

StreamWaitingPlaceholder.displayName = 'StreamWaitingPlaceholder';

const styles = StyleSheet.create({
  orderbookContainer: {
    paddingVertical: 4,
  },
  orderbookRow: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
  },
  orderbookHalf: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  orderbookSpineGap: {
    width: 4,
  },
  tradeRow: {
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tradeHalf: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tradeCenterGap: {
    width: 18,
  },
  bar: {
    height: 12,
    borderRadius: 4,
  },
  timeBar: {
    width: '54%',
  },
  takerBar: {
    width: 16,
  },
});
