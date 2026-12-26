import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useIsFocused } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, ListRenderItemInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConnectionBanner } from '../modules/common/ConnectionBanner';
import { UnderlineTabs, UnderlineTabOption } from '../modules/common/UnderlineTabs';
import { MarketRow } from '../modules/home/components/MarketRow';
import { MarketSearchBar } from '../modules/home/components/MarketSearchBar';
import { MarketsEmptyState } from '../modules/home/skeletons/MarketsEmptyState';
import { SYMBOL_CODES, SYMBOLS } from '../constants/markets';
import { useMultiSymbolSubscription } from '../hooks/useChannelSubscription';
import { useConnectionInfo } from '../hooks/useConnectionInfo';
import { useMarketStore } from '../store/marketStore';
import { useTheme } from '../theme/ThemeContext';
import { SymbolMeta } from '../types/market';
import { RootTabParamList, SymbolCode } from '../types/navigation';
import { dismissActiveInput } from '../utils/keyboard.utils';

type HomeTab = 'all' | 'favorites';
type Props = BottomTabScreenProps<RootTabParamList, 'Home'>;

const keyExtractor = (item: SymbolMeta) => item.symbol;

/**
 * Home Product List & Favorites screen matching Delta Exchange Markets layout.
 */
export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { colors, spacing, radii, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const favorites = useMarketStore((state) => state.favorites);
  const { status } = useConnectionInfo();

  const isFocused = useIsFocused();
  const [activeTab, setActiveTab] = useState<HomeTab>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Keep live v2/ticker stream active only while Home screen is focused.
  useMultiSymbolSubscription('v2/ticker', SYMBOL_CODES, isFocused);

  const tabs: UnderlineTabOption<HomeTab>[] = useMemo(
    () => [
      { key: 'all', label: `Futures (${SYMBOLS.length})` },
      { key: 'favorites', label: `Favorites (${favorites.length})` },
    ],
    [favorites.length]
  );

  const filteredSymbols = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SYMBOLS.filter((item) => {
      if (activeTab === 'favorites' && !favorites.includes(item.symbol)) {
        return false;
      }
      if (!q) return true;
      return (
        item.symbol.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.baseAsset.toLowerCase().includes(q)
      );
    });
  }, [activeTab, favorites, searchQuery]);

  const handleSelectSymbol = useCallback(
    (symbol: SymbolCode) => {
      dismissActiveInput();
      useMarketStore.getState().setSelectedSymbol(symbol);
      navigation.navigate('Trade');
    },
    [navigation]
  );

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<SymbolMeta>) => (
      <MarketRow meta={item} onSelect={handleSelectSymbol} />
    ),
    [handleSelectSymbol]
  );

  const statusColor =
    status === 'live' ? colors.bull : status === 'offline' ? colors.bear : colors.warning;

  const statusLabel =
    status === 'live'
      ? 'Live'
      : status === 'offline'
        ? 'Offline'
        : status === 'reconnecting'
          ? 'Reconnecting'
          : 'Connecting';

  useEffect(() => {
    if (!isFocused) dismissActiveInput();
  }, [isFocused]);

  return (
    <View
      style={[
        styles.screen,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      {/* Top App Bar */}
      <Pressable
        accessible={false}
        onPress={dismissActiveInput}
        style={[styles.topBar, { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm }]}
      >
        <View style={styles.brandGroup}>
          <Text style={[typography.title, { color: colors.textPrimary }]}>Delta Markets</Text>
          <View
            style={[
              styles.statusPill,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radii.pill,
              },
            ]}
          >
            <View style={[styles.dot, { backgroundColor: statusColor }]} />
            <Text
              style={[typography.caption, { color: colors.textPrimary, fontWeight: '600' }]}
            >
              {statusLabel}
            </Text>
          </View>
        </View>
      </Pressable>

      <ConnectionBanner />

      <UnderlineTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(next) => {
          dismissActiveInput();
          setActiveTab(next);
        }}
      />

      <MarketSearchBar value={searchQuery} onChangeText={setSearchQuery} />

      {/* Table Column Header */}
      <Pressable
        accessible={false}
        onPress={dismissActiveInput}
        style={[
          styles.colHeader,
          {
            borderBottomColor: colors.border,
            paddingHorizontal: spacing.lg,
          },
        ]}
      >
        <Text
          numberOfLines={1}
          style={[typography.caption, styles.colContract, { color: colors.textMuted }]}
        >
          Contract
        </Text>
        <Text
          numberOfLines={1}
          style={[typography.caption, styles.colPriceVol, { color: colors.textMuted }]}
        >
          Price | Vol
        </Text>
        <Text
          numberOfLines={1}
          style={[typography.caption, styles.colChg, { color: colors.textMuted }]}
        >
          24h Chg.
        </Text>
      </Pressable>

      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={filteredSymbols}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListFooterComponentStyle={styles.listFooter}
        ListFooterComponent={
          filteredSymbols.length > 0 ? (
            <Pressable
              accessible={false}
              onPress={dismissActiveInput}
              style={styles.listSpacer}
            />
          ) : undefined
        }
        ListEmptyComponent={
          <Pressable accessible={false} onPress={dismissActiveInput} style={styles.emptyWrap}>
            <MarketsEmptyState mode={activeTab === 'favorites' ? 'favorites' : 'search'} />
          </Pressable>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  colHeader: {
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  colContract: {
    flex: 1,
  },
  colPriceVol: {
    textAlign: 'right',
  },
  colChg: {
    width: 74,
    textAlign: 'right',
  },
  list: {
    flex: 1,
  },
  listContent: {
    flexGrow: 1,
  },
  listFooter: {
    flexGrow: 1,
  },
  listSpacer: {
    flex: 1,
    minHeight: 40,
  },
  emptyWrap: {
    flex: 1,
  },
});
