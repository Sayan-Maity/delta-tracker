import React, { useEffect, useRef, useState } from 'react';
import { Animated, LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';

import { UnderlineTabsProps } from './common.types';

export type { UnderlineTabOption, UnderlineTabsProps } from './common.types';

interface TabLayout {
  x: number;
  width: number;
}

/**
 * Delta Exchange–style horizontal tabs with a UI-thread spring-gliding
 * orange underline indicator (`translateX` + `scaleX`, `useNativeDriver: true`).
 */
export function UnderlineTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
}: UnderlineTabsProps<T>) {
  const { colors, spacing } = useTheme();
  const layoutsRef = useRef<Partial<Record<T, TabLayout>>>({});
  const hasAnimatedInitial = useRef(false);

  const [translateX] = useState(() => new Animated.Value(0));
  const [scaleX] = useState(() => new Animated.Value(0));

  const animateToTab = (key: T, immediate: boolean = false) => {
    const layout = layoutsRef.current[key];
    if (!layout || layout.width <= 0) return;

    // A 1px-wide base bar scaled by `width` expands symmetrically around x=0.5.
    const targetTranslateX = layout.x + layout.width / 2 - 0.5;
    const targetScaleX = layout.width;

    if (immediate) {
      translateX.setValue(targetTranslateX);
      scaleX.setValue(0);
      Animated.spring(scaleX, {
        toValue: targetScaleX,
        tension: 210,
        friction: 22,
        useNativeDriver: true,
      }).start();
      return;
    }

    Animated.parallel([
      Animated.spring(translateX, {
        toValue: targetTranslateX,
        tension: 210,
        friction: 24,
        useNativeDriver: true,
      }),
      Animated.spring(scaleX, {
        toValue: targetScaleX,
        tension: 210,
        friction: 24,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleTabLayout = (key: T) => (e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    layoutsRef.current[key] = { x, width };

    if (key === activeTab) {
      if (!hasAnimatedInitial.current) {
        hasAnimatedInitial.current = true;
        animateToTab(key, true);
      } else {
        animateToTab(key, false);
      }
    }
  };

  useEffect(() => {
    if (hasAnimatedInitial.current) {
      animateToTab(activeTab, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  return (
    <View
      style={[
        styles.row,
        {
          borderBottomColor: colors.border,
          paddingHorizontal: spacing.lg,
          gap: spacing.lg,
        },
      ]}
    >
      {tabs.map((tab) => {
        const isActive = tab.key === activeTab;
        return (
          <Pressable
            key={tab.key}
            onLayout={handleTabLayout(tab.key)}
            onPress={() => onChange(tab.key)}
            style={({ pressed }) => [styles.tabBtn, { opacity: pressed ? 0.72 : 1 }]}
          >
            <Text
              style={[
                styles.label,
                {
                  color: isActive ? colors.textPrimary : colors.textSecondary,
                  fontWeight: isActive ? '600' : '400',
                },
              ]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}

      {/* 1px base indicator animated on UI thread via translateX + scaleX */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.slidingIndicator,
          {
            backgroundColor: colors.accent,
            transform: [{ translateX }, { scaleX }],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  tabBtn: {
    paddingTop: 9,
    paddingBottom: 9,
    alignItems: 'center',
  },
  label: {
    fontSize: 13.5,
  },
  slidingIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: 1,
    height: 2,
  },
});
