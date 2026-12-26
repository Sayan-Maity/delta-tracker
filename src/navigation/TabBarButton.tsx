import { BottomTabBarButtonProps } from '@react-navigation/bottom-tabs';
import React from 'react';
import { Pressable } from 'react-native';
import { dismissActiveInput } from '../utils/keyboard.utils';

/**
 * Custom Pressable tab button that disables Android's oversized circular ripple ring
 * and dismisses any active TextInput before switching tabs.
 */
const TabBarButton: React.FC<BottomTabBarButtonProps> = ({
  children,
  onPress,
  onLongPress,
  style,
  testID,
  'aria-label': ariaLabel,
  'aria-selected': ariaSelected,
}) => (
  <Pressable
    onPress={(e) => {
      dismissActiveInput();
      onPress?.(e);
    }}
    onLongPress={onLongPress ?? undefined}
    testID={testID}
    accessibilityLabel={ariaLabel}
    accessibilityRole="tab"
    accessibilityState={{ selected: Boolean(ariaSelected) }}
    style={({ pressed }) => [style, { opacity: pressed ? 0.65 : 1 }]}
  >
    {children}
  </Pressable>
);

export const renderTabBarButton = (props: BottomTabBarButtonProps) => (
  <TabBarButton {...props} />
);
