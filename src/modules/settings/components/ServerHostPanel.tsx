import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useUrgentTheme } from '../../../theme/ThemeContext';
import { dismissActiveInput } from '../../../utils/keyboard.utils';
import { ServerHostPanelProps } from '../types/settings.types';

/**
 * Editable mock WebSocket / config server host override panel.
 * Owns its input draft locally so typing never re-renders SettingsScreen.
 */
const ServerHostPanelInner: React.FC<ServerHostPanelProps> = ({ serverHost, onApplyHost }) => {
  const { colors, radii, typography } = useUrgentTheme();
  const [hostDraft, setHostDraft] = useState<string | null>(null);

  const handleSaveHost = () => {
    const nextHost = (hostDraft ?? serverHost).trim();
    onApplyHost(nextHost);
    setHostDraft(null);
    dismissActiveInput();
  };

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
          <Text style={[styles.applyText, { color: colors.accentText }]}>Apply</Text>
        </Pressable>
      </View>
    </View>
  );
};

export const ServerHostPanel = React.memo(ServerHostPanelInner);

const styles = StyleSheet.create({
  panel: {
    borderWidth: 1,
    padding: 12,
    gap: 8,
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
  applyText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
