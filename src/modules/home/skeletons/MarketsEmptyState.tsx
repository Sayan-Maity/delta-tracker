import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../theme/ThemeContext';
import { MarketsEmptyStateProps } from '../types/home.types';

/**
 * Empty placeholder shown when Favorites has no starred contracts or Search has no matches.
 */
export const MarketsEmptyState: React.FC<MarketsEmptyStateProps> = React.memo(({ mode }) => {
  const { colors, typography } = useTheme();

  return (
    <View style={styles.emptyBox}>
      <Ionicons
        name={mode === 'favorites' ? 'star-outline' : 'search-outline'}
        size={28}
        color={colors.textMuted}
      />
      <Text style={[typography.body, { color: colors.textSecondary, marginTop: 8 }]}>
        {mode === 'favorites'
          ? 'No favorite contracts yet. Tap ☆ on any symbol.'
          : 'No matching contracts found.'}
      </Text>
    </View>
  );
});

MarketsEmptyState.displayName = 'MarketsEmptyState';

const styles = StyleSheet.create({
  emptyBox: {
    padding: 40,
    alignItems: 'center',
  },
});
