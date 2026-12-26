import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SYMBOLS } from '../../../constants/markets';
import { useTicker } from '../../../hooks/useTicker';
import { useTheme } from '../../../theme/ThemeContext';
import { SymbolCode } from '../../../types/market';
import { formatPercentChange, formatUsdPrice } from '../../../utils/formatters.utils';
import { SymbolPickerModalProps, SymbolPickerRowProps } from '../types/trade.types';

const PickerRow: React.FC<SymbolPickerRowProps> = ({ meta, isSelected, onPick }) => {
  const { colors, radii, spacing, typography } = useTheme();
  const ticker = useTicker(meta.symbol);
  const chg = ticker?.change24hPct ?? 0;
  const isPos = chg >= 0;

  return (
    <Pressable
      onPress={() => onPick(meta.symbol)}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: isSelected ? colors.elevatedSurface : 'transparent',
          borderColor: isSelected ? colors.accent : colors.border,
          borderRadius: radii.md,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      <View style={styles.rowLeft}>
        <View style={styles.symbolLine}>
          <Text style={[typography.symbol, { color: colors.textPrimary }]}>{meta.symbol}</Text>
          <View
            style={[
              styles.levBadge,
              { backgroundColor: colors.leverageBg, borderRadius: radii.sm },
            ]}
          >
            <Text style={[typography.badge, { color: colors.leverageText }]}>
              {meta.leverage}x
            </Text>
          </View>
        </View>
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          {meta.description}
        </Text>
      </View>

      <View style={styles.rowRight}>
        <View style={styles.priceCol}>
          <Text style={[typography.numericSmall, { color: colors.textPrimary }]}>
            {ticker ? formatUsdPrice(ticker.lastPrice, meta.symbol) : '—'}
          </Text>
          <Text
            style={[
              typography.caption,
              { color: isPos ? colors.bull : colors.bear, fontWeight: '600' },
            ]}
          >
            {ticker ? formatPercentChange(chg) : '0.00%'}
          </Text>
        </View>
        <Ionicons
          name={isSelected ? 'checkmark-circle' : 'chevron-forward'}
          size={18}
          color={isSelected ? colors.accent : colors.textMuted}
        />
      </View>
    </Pressable>
  );
};

const SymbolPickerBody: React.FC<Omit<SymbolPickerModalProps, 'visible'>> = ({
  selectedSymbol,
  onSelect,
  onClose,
}) => {
  const { colors, radii, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const [fadeAnim] = useState(() => new Animated.Value(0));
  const [slideAnim] = useState(() => new Animated.Value(40));
  const isClosingRef = useRef(false);

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 0, duration: 130, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 40, duration: 130, useNativeDriver: true }),
    ]).start(() => {
      onClose();
    });
  }, [fadeAnim, onClose, slideAnim]);

  const handlePick = useCallback(
    (sym: SymbolCode) => {
      onSelect(sym);
      handleClose();
    },
    [handleClose, onSelect]
  );

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 160, useNativeDriver: true }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 200,
        friction: 22,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleClose();
      return true;
    });
    return () => sub.remove();
  }, [handleClose]);

  return (
    <Animated.View
      style={[styles.overlayRoot, { opacity: fadeAnim }]}
      pointerEvents="box-none"
    >
      <Pressable
        style={[styles.backdrop, { backgroundColor: colors.overlay }]}
        onPress={handleClose}
      />
      <Animated.View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderTopLeftRadius: radii.xl,
            borderTopRightRadius: radii.xl,
            paddingBottom: Math.max(insets.bottom, spacing.md),
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <View style={[styles.handle, { backgroundColor: colors.border }]} />
        <View style={[styles.header, { paddingHorizontal: spacing.lg }]}>
          <Text style={[typography.title, { color: colors.textPrimary }]}>
            Switch Contract
          </Text>
          <Pressable onPress={handleClose} hitSlop={12}>
            <Ionicons name="close" size={22} color={colors.textSecondary} />
          </Pressable>
        </View>
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.sm,
            paddingBottom: spacing.md,
            gap: spacing.xs,
          }}
        >
          {SYMBOLS.map((meta) => (
            <PickerRow
              key={meta.symbol}
              meta={meta}
              isSelected={meta.symbol === selectedSymbol}
              onPick={handlePick}
            />
          ))}
        </ScrollView>
      </Animated.View>
    </Animated.View>
  );
};

export const SymbolPickerModal: React.FC<SymbolPickerModalProps> = ({
  visible,
  selectedSymbol,
  onSelect,
  onClose,
}) => {
  if (!visible) return null;
  return (
    <SymbolPickerBody selectedSymbol={selectedSymbol} onSelect={onSelect} onClose={onClose} />
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 40,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheet: {
    maxHeight: '72%',
    borderTopWidth: 1,
    paddingTop: 10,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  rowLeft: {
    gap: 2,
  },
  symbolLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  levBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1.5,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  priceCol: {
    alignItems: 'flex-end',
    gap: 1,
  },
});
