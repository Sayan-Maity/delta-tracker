import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTheme } from '../../../theme/ThemeContext';
import { MarketSearchBarProps } from '../types/home.types';

const MarketSearchBarInner: React.FC<MarketSearchBarProps> = ({ value, onChangeText }) => {
  const { colors, spacing, radii } = useTheme();

  return (
    <View
      style={[
        styles.wrapper,
        {
          marginHorizontal: spacing.lg,
          marginTop: spacing.md,
          marginBottom: spacing.sm,
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.md,
        },
      ]}
    >
      <Ionicons name="search" size={16} color={colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder="Search contracts (BTC, ETH, SOL...)"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="characters"
        autoCorrect={false}
        returnKeyType="search"
        style={[styles.input, { color: colors.textPrimary }]}
      />
      {value.length > 0 ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={8}>
          <Ionicons name="close-circle" size={17} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
};

export const MarketSearchBar = React.memo(MarketSearchBarInner);

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },
});
