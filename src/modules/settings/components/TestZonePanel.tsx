import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { STRESS_PRESETS } from '../../../constants/markets';
import { useUrgentTheme } from '../../../theme/ThemeContext';
import { StressPresetKey } from '../../../types/settings';
import { dismissActiveInput } from '../../../utils/keyboard.utils';
import { TestZonePanelProps } from '../types/settings.types';

const PRESET_ORDER: StressPresetKey[] = ['calm', 'normal', 'fast', 'extreme'];

/**
 * High-frequency mock stream preset selector (`POST /intervals`) and status display.
 */
const TestZonePanelInner: React.FC<TestZonePanelProps> = ({
  activePreset,
  isUpdating,
  apiError,
  onSelectPreset,
}) => {
  const { colors, radii, typography } = useUrgentTheme();

  return (
    <>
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
                onSelectPreset(key);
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
                style={[
                  styles.presetLabel,
                  { color: isActive ? colors.accentText : colors.textPrimary },
                ]}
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
          <Text style={[styles.errorText, { color: colors.bear }]}>{apiError}</Text>
        </View>
      ) : (
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          Active mode: {STRESS_PRESETS[activePreset].label} —{' '}
          {STRESS_PRESETS[activePreset].subtitle}
        </Text>
      )}
    </>
  );
};

export const TestZonePanel = React.memo(TestZonePanelInner);

const styles = StyleSheet.create({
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
  presetLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  errorBox: {
    borderWidth: 1,
    padding: 10,
  },
  errorText: {
    fontSize: 12,
  },
});
