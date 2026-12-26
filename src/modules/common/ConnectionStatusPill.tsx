import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useConnectionInfo } from '../../hooks/useConnectionInfo';
import { useTheme, useUrgentTheme } from '../../theme/ThemeContext';
import { ConnectionStatus } from '../../types/ws';

export interface ConnectionStatusPillProps {
  /** Use urgent theme tokens when rendered on immediate-toggle screens like Settings. */
  urgent?: boolean;
}

const STATUS_LABELS: Record<ConnectionStatus, string> = {
  live: 'Live',
  offline: 'Offline',
  reconnecting: 'Reconnecting',
  connecting: 'Connecting',
};

/**
 * Compact header status indicator pill displaying current WebSocket connectivity state.
 */
const ConnectionStatusPillInner: React.FC<ConnectionStatusPillProps> = ({
  urgent = false,
}) => {
  const deferredTheme = useTheme();
  const urgentTheme = useUrgentTheme();
  const { colors, radii, typography } = urgent ? urgentTheme : deferredTheme;
  const { status } = useConnectionInfo();

  const statusColor =
    status === 'live' ? colors.bull : status === 'offline' ? colors.bear : colors.warning;

  return (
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
        {STATUS_LABELS[status]}
      </Text>
    </View>
  );
};

export const ConnectionStatusPill = React.memo(ConnectionStatusPillInner);

const styles = StyleSheet.create({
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
});
