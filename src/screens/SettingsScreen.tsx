import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { useIsFocused } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConnectionBanner } from '../modules/common/ConnectionBanner';
import { STRESS_PRESETS } from '../constants/markets';
import { useConnectionInfo } from '../hooks/useConnectionInfo';
import { useStressMode } from '../hooks/useStressMode';
import { useMarketStore } from '../store/marketStore';
import { useUrgentTheme } from '../theme/ThemeContext';
import { RootTabParamList } from '../types/navigation';
import { StressPresetKey } from '../types/settings';
import { dismissActiveInput } from '../utils/keyboard.utils';

type Props = BottomTabScreenProps<RootTabParamList, 'Settings'>;

const PRESET_ORDER: StressPresetKey[] = ['calm', 'normal', 'fast', 'extreme'];

/**
 * Settings & Test Zone screen containing Appearance controls, Stress Test presets,
 * and mock server host config.
 */
export const SettingsScreen: React.FC<Props> = () => {
  const { colors, spacing, radii, typography, mode } = useUrgentTheme();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const { status } = useConnectionInfo();
  const {
    activePreset,
    serverHost,
    isUpdating,
    apiError,
    refreshIntervals,
    applyPreset,
    updateHost,
  } = useStressMode();

  const [hostDraft, setHostDraft] = useState<string | null>(null);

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

  const handleSaveHost = () => {
    const nextHost = (hostDraft ?? serverHost).trim();
    updateHost(nextHost);
    setHostDraft(null);
    dismissActiveInput();
    void refreshIntervals();
  };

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
          <Text style={[typography.caption, { color: colors.textPrimary, fontWeight: '600' }]}>
            {statusLabel}
          </Text>
        </View>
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
          style={{ flexGrow: 1, gap: spacing.md }}
        >
          {/* Appearance */}
          <View
            style={[
              styles.panel,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radii.md,
              },
            ]}
          >
            <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>
              Appearance
            </Text>

            <View style={styles.themeToggleRow}>
              {(['dark', 'light'] as const).map((option) => {
                const isSelected = mode === option;
                return (
                  <Pressable
                    key={option}
                    onPress={() => {
                      dismissActiveInput();
                      if (!isSelected) useMarketStore.getState().toggleThemeMode();
                    }}
                    style={({ pressed }) => [
                      styles.themeBtn,
                      {
                        backgroundColor: isSelected ? colors.accent : colors.elevatedSurface,
                        borderColor: isSelected ? colors.accent : colors.border,
                        borderRadius: radii.md,
                        opacity: pressed ? 0.72 : 1,
                      },
                    ]}
                  >
                    <Ionicons
                      name={option === 'dark' ? 'moon' : 'sunny'}
                      size={15}
                      color={isSelected ? colors.accentText : colors.textSecondary}
                    />
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color: isSelected ? colors.accentText : colors.textPrimary,
                      }}
                    >
                      {option === 'dark' ? 'Dark' : 'Light'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Test Zone */}
          <View style={styles.zoneHeadingRow}>
            <View style={styles.zoneTitleWrap}>
              <Ionicons name="flash" size={16} color={colors.accent} />
              <Text style={[typography.title, { color: colors.textPrimary }]}>Test Zone</Text>
              <View
                style={[
                  styles.zoneBadge,
                  { backgroundColor: colors.leverageBg, borderRadius: radii.sm },
                ]}
              >
                <Text style={[typography.badge, { color: colors.leverageText }]}>
                  POST /intervals
                </Text>
              </View>
            </View>
            <View style={styles.spinnerSlot}>
              {isUpdating ? <ActivityIndicator size="small" color={colors.accent} /> : null}
            </View>
          </View>

          {/* Stress Presets */}
          <View style={styles.presetGrid}>
            {PRESET_ORDER.map((key) => {
              const preset = STRESS_PRESETS[key];
              const isActive = activePreset === key;
              return (
                <Pressable
                  key={key}
                  disabled={isUpdating}
                  onPress={() => {
                    dismissActiveInput();
                    applyPreset(key);
                  }}
                  style={({ pressed }) => [
                    styles.presetBtn,
                    {
                      backgroundColor: isActive ? colors.accent : colors.surface,
                      borderColor: isActive ? colors.accent : colors.border,
                      borderRadius: radii.md,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '700',
                      color: isActive ? colors.accentText : colors.textPrimary,
                    }}
                  >
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {apiError ? (
            <View
              style={[
                styles.errorBox,
                {
                  backgroundColor: 'rgba(229, 72, 77, 0.14)',
                  borderColor: colors.bear,
                  borderRadius: radii.md,
                },
              ]}
            >
              <Text style={{ fontSize: 12, color: colors.bear }}>{apiError}</Text>
            </View>
          ) : (
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Active mode: {STRESS_PRESETS[activePreset].label} —{' '}
              {STRESS_PRESETS[activePreset].subtitle}
            </Text>
          )}

          {/* Mock Server Host */}
          <View
            style={[
              styles.panel,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radii.md,
              },
            ]}
          >
            <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>
              Mock Server Host
            </Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              Use localhost with adb reverse, 10.0.2.2 on Android emulator, or your LAN IP over
              Wi-Fi.
            </Text>
            <View style={styles.hostRow}>
              <TextInput
                value={hostDraft ?? serverHost}
                onChangeText={setHostDraft}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="localhost"
                placeholderTextColor={colors.textMuted}
                returnKeyType="done"
                onSubmitEditing={handleSaveHost}
                style={[
                  styles.hostInput,
                  {
                    color: colors.textPrimary,
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    borderRadius: radii.sm,
                  },
                ]}
              />
              <Pressable
                onPress={handleSaveHost}
                style={[
                  styles.applyBtn,
                  {
                    backgroundColor: colors.accent,
                    borderRadius: radii.sm,
                  },
                ]}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accentText }}>
                  Apply
                </Text>
              </Pressable>
            </View>
          </View>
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
  panel: {
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  themeToggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    paddingVertical: 10,
  },
  zoneHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  zoneTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  zoneBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  spinnerSlot: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  presetBtn: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 10,
    alignItems: 'center',
  },
  errorBox: {
    borderWidth: 1,
    padding: 10,
  },
  hostRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  hostInput: {
    flex: 1,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
  },
  applyBtn: {
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
