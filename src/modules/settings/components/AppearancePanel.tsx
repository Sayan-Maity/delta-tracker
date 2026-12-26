import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { THEME_MODES } from '../../../constants/theme';
import { useMarketStore } from '../../../store/marketStore';
import { useUrgentTheme } from '../../../theme/ThemeContext';
import { dismissActiveInput } from '../../../utils/keyboard.utils';

const THEME_OPTIONS = [THEME_MODES.DARK, THEME_MODES.LIGHT] as const;

/**
 * Dark / Light theme selector card for SettingsScreen.
 */
const AppearancePanelInner: React.FC = () => {
  const { colors, radii, typography, mode } = useUrgentTheme();

  return (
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
      <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>Appearance</Text>

      <View style={styles.themeToggleRow}>
        {THEME_OPTIONS.map((option) => {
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
                name={option === THEME_MODES.DARK ? 'moon' : 'sunny'}
                size={15}
                color={isSelected ? colors.accentText : colors.textSecondary}
              />
              <Text
                style={[
                  styles.themeLabel,
                  { color: isSelected ? colors.accentText : colors.textPrimary },
                ]}
              >
                {option === THEME_MODES.DARK ? 'Dark' : 'Light'}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

export const AppearancePanel = React.memo(AppearancePanelInner);

const styles = StyleSheet.create({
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
  themeLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
});
