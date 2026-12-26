import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../theme/ThemeContext';
import { StreamWaitingPlaceholderProps } from '../types/trade.types';

/**
 * Simple waiting placeholder shown while initial WebSocket stream frames arrive.
 */
export const StreamWaitingPlaceholder: React.FC<StreamWaitingPlaceholderProps> = React.memo(
  ({ message }) => {
    const { colors, typography } = useTheme();

    return (
      <View style={styles.inline}>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{message}</Text>
      </View>
    );
  }
);

StreamWaitingPlaceholder.displayName = 'StreamWaitingPlaceholder';

const styles = StyleSheet.create({
  inline: {
    padding: 32,
    alignItems: 'center',
  },
});
