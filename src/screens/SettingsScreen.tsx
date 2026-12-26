import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useIsFocused } from '@react-navigation/native';
import React, { useCallback, useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStressMode } from '../hooks/useStressMode';
import { ConnectionBanner } from '../modules/common/ConnectionBanner';
import { ConnectionStatusPill } from '../modules/common/ConnectionStatusPill';
import { AppearancePanel } from '../modules/settings/components/AppearancePanel';
import { ServerHostPanel } from '../modules/settings/components/ServerHostPanel';
import { TestZonePanel } from '../modules/settings/components/TestZonePanel';
import { useUrgentTheme } from '../theme/ThemeContext';
import { RootTabParamList } from '../types/navigation';
import { dismissActiveInput } from '../utils/keyboard.utils';

type Props = BottomTabScreenProps<RootTabParamList, 'Settings'>;

/**
 * Settings & Test Zone screen containing Appearance controls, Stress Test presets,
 * and mock server host config.
 */
export const SettingsScreen: React.FC<Props> = () => {
  const { colors, spacing, typography } = useUrgentTheme();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const {
    activePreset,
    serverHost,
    isUpdating,
    apiError,
    refreshIntervals,
    applyPreset,
    updateHost,
  } = useStressMode();

  const handleApplyHost = useCallback(
    (nextHost: string) => {
      updateHost(nextHost);
      void refreshIntervals();
    },
    [refreshIntervals, updateHost]
  );

  useEffect(() => {
    if (!isFocused) {
      dismissActiveInput();
      return;
    }
    const timer = setTimeout(() => {
      void refreshIntervals();
    }, 50);
    return () => {
      clearTimeout(timer);
    };
  }, [isFocused, refreshIntervals]);

  return (
    <Pressable
      accessible={false}
      onPress={dismissActiveInput}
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
      {/* Top Bar */}
      <View
        style={[
          styles.topBar,
          {
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.sm,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View>
          <Text style={[typography.title, { color: colors.textPrimary }]}>Settings</Text>
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            Preferences, Server Host &amp; Test Zone
          </Text>
        </View>

        <ConnectionStatusPill urgent />
      </View>

      <ConnectionBanner />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          flexGrow: 1,
          padding: spacing.lg,
          paddingBottom: spacing.xl,
        }}
      >
        <Pressable
          accessible={false}
          onPress={dismissActiveInput}
          style={[styles.scrollInner, { gap: spacing.md }]}
        >
          <AppearancePanel />

          <TestZonePanel
            activePreset={activePreset}
            isUpdating={isUpdating}
            apiError={apiError}
            onSelectPreset={applyPreset}
          />

          <ServerHostPanel serverHost={serverHost} onApplyHost={handleApplyHost} />
        </Pressable>
      </ScrollView>
    </Pressable>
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
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  scrollInner: {
    flexGrow: 1,
  },
});
