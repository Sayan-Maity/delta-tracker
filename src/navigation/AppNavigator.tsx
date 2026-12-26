import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, DefaultTheme, NavigationContainer, Theme } from '@react-navigation/native';
import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PLATFORMS } from '../constants/platform';
import { THEME_MODES } from '../constants/theme';
import { useSystemBars } from '../hooks/useSystemBars';
import { HomeScreen } from '../screens/HomeScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { TradeScreen } from '../screens/TradeScreen';
import { useUrgentTheme } from '../theme/ThemeContext';
import { RootTabParamList } from '../types/navigation';
import { AnimatedTabIcon } from './AnimatedTabIcon';
import { renderTabBarButton } from './TabBarButton';

const Tab = createBottomTabNavigator<RootTabParamList>();

/**
 * Root 3-tab bottom navigator (`Home` | `Trade` | `Settings`) with system bar theme sync.
 */
export const AppNavigator: React.FC = () => {
  const { mode, colors } = useUrgentTheme();
  const insets = useSafeAreaInsets();
  const tabBottomClearance = insets.bottom + 8;
  // In expo-navigation-bar Android Kotlin, style='light' sets light icons on dark bar (matching StatusBar).
  const systemBarStyle = mode === THEME_MODES.DARK ? THEME_MODES.LIGHT : THEME_MODES.DARK;

  // Use static base themes so NavigationContainer never cascades extra object diffs on toggle.
  const navTheme: Theme = useMemo(
    () => (mode === THEME_MODES.DARK ? DarkTheme : DefaultTheme),
    [mode]
  );

  useSystemBars(systemBarStyle);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={systemBarStyle} />
      {Platform.OS === PLATFORMS.ANDROID ? <NavigationBar style={systemBarStyle} /> : null}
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
            tabBarIcon: ({ focused, color }) => (
              <AnimatedTabIcon routeName={route.name} color={color} focused={focused} />
            ),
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

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
