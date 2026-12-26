import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useIsFocused } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConnectionBanner } from '../modules/common/ConnectionBanner';
import { UnderlineTabs } from '../modules/common/UnderlineTabs';
import { RecentTradesTable } from '../modules/trade/components/RecentTradesTable';
import { SplitOrderBook } from '../modules/trade/components/SplitOrderBook';
import { SymbolPickerModal } from '../modules/trade/components/SymbolPickerModal';
import { TickerStatsHeader } from '../modules/trade/components/TickerStatsHeader';
import { TRADE_TABS } from '../modules/trade/constants/trade.constants';
import { TradeTab } from '../modules/trade/types/trade.types';
import { WS_CHANNELS } from '../constants/markets';
import { useChannelSubscription } from '../hooks/useChannelSubscription';
import { useMarketStore } from '../store/marketStore';
import { useTheme } from '../theme/ThemeContext';
import { SymbolCode } from '../types/market';
import { RootTabParamList } from '../types/navigation';

type Props = BottomTabScreenProps<RootTabParamList, 'Trade'>;

/**
 * Trade / Product Detail tab holding concurrent WebSocket leases for
 * v2/ticker, l2_orderbook, and all_trades while focused.
 */
export const TradeScreen: React.FC<Props> = () => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const selectedSymbol = useMarketStore((state) => state.selectedSymbol);

  const [activeTab, setActiveTab] = useState<TradeTab>('orderbook');
  const [pickerVisible, setPickerVisible] = useState(false);

  // Concurrent leases active only while Trade tab is focused; unsubscribes cleanly on blur.
  useChannelSubscription(WS_CHANNELS.TICKER, selectedSymbol, isFocused);
  useChannelSubscription(WS_CHANNELS.ORDERBOOK, selectedSymbol, isFocused);
  useChannelSubscription(WS_CHANNELS.TRADES, selectedSymbol, isFocused);

  const handleOpenSymbolPicker = useCallback(() => {
    setPickerVisible(true);
  }, []);

  const handleSelectSymbol = useCallback((nextSymbol: SymbolCode) => {
    useMarketStore.getState().setSelectedSymbol(nextSymbol);
  }, []);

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
      <TickerStatsHeader symbol={selectedSymbol} onOpenSymbolPicker={handleOpenSymbolPicker} />

      <ConnectionBanner />

      <UnderlineTabs tabs={TRADE_TABS} activeTab={activeTab} onChange={setActiveTab} />

      <View style={styles.body}>
        <View style={[styles.tabPane, activeTab !== 'orderbook' && styles.hiddenPane]}>
          <SplitOrderBook symbol={selectedSymbol} isActive={activeTab === 'orderbook'} />
        </View>
        <View style={[styles.tabPane, activeTab !== 'trades' && styles.hiddenPane]}>
          <RecentTradesTable symbol={selectedSymbol} isActive={activeTab === 'trades'} />
        </View>
      </View>

      <SymbolPickerModal
        visible={pickerVisible}
        selectedSymbol={selectedSymbol}
        onSelect={handleSelectSymbol}
        onClose={() => setPickerVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
  tabPane: {
    flex: 1,
  },
  hiddenPane: {
    display: 'none',
  },
});
