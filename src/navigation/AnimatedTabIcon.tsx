import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';
import { RootTabParamList } from '../types/navigation';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const TAB_ICONS: Record<
  keyof RootTabParamList,
  { active: IoniconName; inactive: IoniconName }
> = {
  Home: { active: 'home', inactive: 'home-outline' },
  Trade: { active: 'swap-horizontal', inactive: 'swap-horizontal-outline' },
  Settings: { active: 'settings', inactive: 'settings-outline' },
};

export interface AnimatedTabIconProps {
  routeName: keyof RootTabParamList;
  color: string;
  focused: boolean;
}

/**
 * Spring-animated bottom navigation icon that gives subtle scale bounce on tab selection.
 */
export const AnimatedTabIcon: React.FC<AnimatedTabIconProps> = ({
  routeName,
  color,
  focused,
}) => {
  const [scaleAnim] = useState(() => new Animated.Value(1));
  const wasFocusedRef = useRef(focused);

  const iconName = focused ? TAB_ICONS[routeName].active : TAB_ICONS[routeName].inactive;

  useEffect(() => {
    if (focused && !wasFocusedRef.current) {
      scaleAnim.setValue(0.78);
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4.5,
        tension: 260,
        useNativeDriver: true,
      }).start();
    }
    wasFocusedRef.current = focused;
  }, [focused, scaleAnim]);

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <Ionicons name={iconName} size={19} color={color} />
    </Animated.View>
  );
};
