import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useIsFocused } from '@react-navigation/native';
import React, { useCallback, useDeferredValue, useState } from 'react';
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
  const deferredTab = useDeferredValue(activeTab);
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
        <View
          pointerEvents={activeTab === 'orderbook' ? 'auto' : 'none'}
          style={[
            styles.tabPane,
            activeTab === 'orderbook' ? styles.visiblePane : styles.hiddenPane,
          ]}
        >
          <SplitOrderBook symbol={selectedSymbol} isActive={deferredTab === 'orderbook'} />
        </View>
        <View
          pointerEvents={activeTab === 'trades' ? 'auto' : 'none'}
          style={[
            styles.tabPane,
            activeTab === 'trades' ? styles.visiblePane : styles.hiddenPane,
          ]}
        >
          <RecentTradesTable symbol={selectedSymbol} isActive={deferredTab === 'trades'} />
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
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  visiblePane: {
    opacity: 1,
    zIndex: 1,
  },
  hiddenPane: {
    opacity: 0,
    zIndex: 0,
  },
});
