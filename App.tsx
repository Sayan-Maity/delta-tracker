import { Ionicons } from '@expo/vector-icons';
import {
  BottomTabBarButtonProps,
  createBottomTabNavigator,
} from '@react-navigation/bottom-tabs';
import { DarkTheme, DefaultTheme, NavigationContainer, Theme } from '@react-navigation/native';
import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import React, {
  Component,
  ErrorInfo,
  ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  AppState,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { HomeScreen } from './src/screens/HomeScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TradeScreen } from './src/screens/TradeScreen';
import { startMarketRuntime, stopMarketRuntime } from './src/services/ws/marketRuntime';
import { ThemeProvider, useUrgentTheme } from './src/theme/ThemeContext';
import { RootTabParamList } from './src/types/navigation';
import { dismissActiveInput } from './src/utils/keyboard.utils';

const Tab = createBottomTabNavigator<RootTabParamList>();

/**
 * Custom borderless-free Pressable tab button to disable Android's oversized circular ripple ring.
 */
const TabBarButton: React.FC<BottomTabBarButtonProps> = ({
  children,
  onPress,
  onLongPress,
  style,
  testID,
  'aria-label': ariaLabel,
  'aria-selected': ariaSelected,
}) => (
  <Pressable
    onPress={(e) => {
      dismissActiveInput();
      onPress?.(e);
    }}
    onLongPress={onLongPress ?? undefined}
    testID={testID}
    accessibilityLabel={ariaLabel}
    accessibilityRole="tab"
    accessibilityState={{ selected: Boolean(ariaSelected) }}
    style={({ pressed }) => [style, { opacity: pressed ? 0.65 : 1 }]}
  >
    {children}
  </Pressable>
);

const renderTabBarButton = (props: BottomTabBarButtonProps) => <TabBarButton {...props} />;

const AnimatedTabIcon: React.FC<{
  name: React.ComponentProps<typeof Ionicons>['name'];
  color: string;
  focused: boolean;
}> = ({ name, color, focused }) => {
  const [scaleAnim] = useState(() => new Animated.Value(1));
  const wasFocusedRef = useRef(focused);

  useEffect(() => {
    if (focused && !wasFocusedRef.current) {
      scaleAnim.setValue(0.78);
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4.5,
        tension: 260,
        useNativeDriver: true,
      }).start();
    }
    wasFocusedRef.current = focused;
  }, [focused, scaleAnim]);

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <Ionicons name={name} size={19} color={color} />
    </Animated.View>
  );
};

const AppNavigator: React.FC = () => {
  const { mode, colors } = useUrgentTheme();
  const insets = useSafeAreaInsets();
  const tabBottomClearance = insets.bottom + 8;
  // In expo-navigation-bar Android Kotlin, style='light' sets light icons on dark bar (matching StatusBar).
  const systemBarStyle = mode === 'dark' ? 'light' : 'dark';

  // Use static base themes so NavigationContainer never cascades extra object diffs on toggle.
  const navTheme: Theme = useMemo(() => (mode === 'dark' ? DarkTheme : DefaultTheme), [mode]);

  // Apply Android navigation bar style on resume/toggle, and blur active inputs when leaving app.
  useEffect(() => {
    if (Platform.OS === 'android') {
      NavigationBar.setStyle(systemBarStyle);
    }
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        if (Platform.OS === 'android') NavigationBar.setStyle(systemBarStyle);
      } else {
        dismissActiveInput();
      }
    });
    return () => {
      sub.remove();
    };
  }, [systemBarStyle]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const t1 = setTimeout(() => NavigationBar.setStyle(systemBarStyle), 150);
    const t2 = setTimeout(() => NavigationBar.setStyle(systemBarStyle), 700);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // Initial mount settle for Expo Go overlay only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={systemBarStyle} />
      {Platform.OS === 'android' ? <NavigationBar style={systemBarStyle} /> : null}
      <NavigationContainer theme={navTheme}>
        <Tab.Navigator
          initialRouteName="Home"
          detachInactiveScreens={false}
          screenOptions={({ route }) => ({
            headerShown: false,
            lazy: false,
            tabBarHideOnKeyboard: true,
            animation: 'none',
            sceneStyle: { backgroundColor: colors.background },
            tabBarActiveTintColor: colors.accent,
            tabBarInactiveTintColor: colors.textMuted,
            tabBarButton: renderTabBarButton,
            tabBarStyle: {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              borderTopWidth: StyleSheet.hairlineWidth,
              height: 52 + tabBottomClearance,
              paddingTop: 4,
              paddingBottom: tabBottomClearance,
            },
            tabBarItemStyle: {
              paddingVertical: 2,
            },
            tabBarLabelStyle: {
              fontSize: 10,
              fontWeight: '500',
              marginTop: 1,
            },
            tabBarIcon: ({ focused, color }) => {
              const iconName =
                route.name === 'Home'
                  ? focused
                    ? 'home'
                    : 'home-outline'
                  : route.name === 'Trade'
                    ? focused
                      ? 'swap-horizontal'
                      : 'swap-horizontal-outline'
                    : focused
                      ? 'settings'
                      : 'settings-outline';
              return <AnimatedTabIcon name={iconName} color={color} focused={focused} />;
            },
          })}
        >
          <Tab.Screen name="Home" component={HomeScreen} />
          <Tab.Screen name="Trade" component={TradeScreen} />
          <Tab.Screen name="Settings" component={SettingsScreen} />
        </Tab.Navigator>
      </NavigationContainer>
    </View>
  );
};

interface RootErrorBoundaryProps {
  children: ReactNode;
}

interface RootErrorBoundaryState {
  error: Error | null;
}

/**
 * Catches unexpected render errors so production/non-dev sessions display a recoverable
 * message instead of failing to a blank black/white screen.
 */
class RootErrorBoundary extends Component<RootErrorBoundaryProps, RootErrorBoundaryState> {
  state: RootErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): RootErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('RootErrorBoundary caught error:', error.message, info.componentStack);
  }

  handleRetry = (): void => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <View style={styles.errorScreen}>
        <Text style={styles.errorTitle}>Delta Tracker hit a startup error</Text>
        <ScrollView
          style={styles.errorScroll}
          contentContainerStyle={styles.errorScrollContent}
        >
          <Text style={styles.errorText}>{error.message || String(error)}</Text>
        </ScrollView>
        <Pressable onPress={this.handleRetry} style={styles.retryBtn}>
          <Text style={styles.retryBtnText}>Retry</Text>
        </Pressable>
      </View>
    );
  }
}

export default function App() {
  useEffect(() => {
    void startMarketRuntime();
    return () => {
      stopMarketRuntime();
    };
  }, []);

  return (
    <RootErrorBoundary>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <ThemeProvider>
          <AppNavigator />
        </ThemeProvider>
      </SafeAreaProvider>
    </RootErrorBoundary>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  errorScreen: {
    flex: 1,
    backgroundColor: '#111317',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 14,
  },
  errorTitle: {
    color: '#F3F5F8',
    fontSize: 17,
    fontWeight: '700',
  },
  errorScroll: {
    maxHeight: 220,
    width: '100%',
    backgroundColor: '#1A1D24',
    borderRadius: 10,
    padding: 12,
  },
  errorScrollContent: {
    flexGrow: 1,
  },
  errorText: {
    color: '#E5484D',
    fontSize: 13,
  },
  retryBtn: {
    backgroundColor: '#F36E21',
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
