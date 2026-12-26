import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useConnectionInfo } from '../../hooks/useConnectionInfo';
import { useTheme } from '../../theme/ThemeContext';

const SILENT_RECONNECT_GRACE_MS = 750;

/**
 * Non-blocking status banner that retains last-known market data on screen:
 * - Shows immediately when OS is offline (`NetInfo`) or after `reconnectAttempt >= 1`
 * - Uses a 750ms silent grace window on foreground resume so normal sub-second
 *   reconnections never flash or cause layout jitter.
 */
const ConnectionBannerInner: React.FC = () => {
  const { colors, spacing, radii } = useTheme();
  const { status, reconnectAttempt, retryConnection } = useConnectionInfo();
  const [checking, setChecking] = useState(false);
  const [expandAnim] = useState(() => new Animated.Value(0));

  const isOffline = status === 'offline';
  const accentColor = isOffline ? colors.bear : colors.warning;
  const bgColor = isOffline ? 'rgba(229, 72, 77, 0.14)' : colors.warningBg;

  const message = useMemo(() => {
    if (isOffline) return 'No internet connection';
    if (status === 'reconnecting') return 'Reconnecting to server...';
    return 'Connecting to server...';
  }, [isOffline, status]);

  const handleRetry = useCallback(async () => {
    if (checking) return;
    setChecking(true);
    try {
      await retryConnection();
    } finally {
      setChecking(false);
    }
  }, [checking, retryConnection]);

  useEffect(() => {
    const shouldShow = status !== 'live';
    const isTransientResume =
      (status === 'connecting' || status === 'reconnecting') && reconnectAttempt === 0;

    const anim = Animated.timing(expandAnim, {
      toValue: shouldShow ? 1 : 0,
      duration: shouldShow ? 180 : 140,
      delay: shouldShow && isTransientResume ? SILENT_RECONNECT_GRACE_MS : 0,
      useNativeDriver: false,
    });
    anim.start();

    return () => {
      anim.stop();
    };
  }, [expandAnim, reconnectAttempt, status]);

  return (
    <Animated.View
      pointerEvents={status === 'live' ? 'none' : 'auto'}
      style={[
        styles.wrapper,
        {
          opacity: expandAnim,
          maxHeight: expandAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [0, 52],
          }),
        },
      ]}
    >
      <View
        style={[
          styles.container,
          {
            backgroundColor: bgColor,
            borderBottomColor: colors.border,
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.sm,
          },
        ]}
      >
        <View style={styles.left}>
          <Ionicons
            name={isOffline ? 'cloud-offline-outline' : 'sync-outline'}
            size={15}
            color={accentColor}
          />
          <Text style={[styles.message, { color: accentColor }]} numberOfLines={1}>
            {message}
          </Text>
        </View>

        <Pressable
          onPress={handleRetry}
          style={({ pressed }) => [
            styles.retryBtn,
            {
              borderColor: accentColor,
              borderRadius: radii.sm,
              opacity: pressed ? 0.6 : 1,
            },
          ]}
        >
          {checking ? (
            <ActivityIndicator size="small" color={accentColor} />
          ) : (
            <Text style={[styles.retryText, { color: accentColor }]}>Retry</Text>
          )}
        </Pressable>
      </View>
    </Animated.View>
  );
};

export const ConnectionBanner = React.memo(ConnectionBannerInner);

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  message: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  retryBtn: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    minWidth: 56,
    alignItems: 'center',
  },
  retryText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
