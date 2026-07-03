// ClaimBanner — the "you took it" moment. A celebratory banner that springs in
// when you claim/lead a territory, making ownership feel consequential
// (PRODUCT principle #3). Driven by `visible`; auto-hides after `duration`.
import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  runOnJS,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../ThemeProvider';
import Text from './Text';

interface ClaimBannerProps {
  visible: boolean;
  regionName: string;
  /** owner color (defaults to gold "you own it") */
  accent?: string;
  onHide?: () => void;
  duration?: number;
}

export default function ClaimBanner({
  visible,
  regionName,
  accent,
  onHide,
  duration = 2600,
}: ClaimBannerProps) {
  const { palette, radii, shadows, motion } = useTheme();
  const color = accent ?? palette.gold;
  const progress = useSharedValue(0);
  const [rendered, setRendered] = useState(false);
  const unmount = useCallback(() => setRendered(false), []);

  useEffect(() => {
    if (visible) setRendered(true);
  }, [visible]);

  useEffect(() => {
    if (visible) {
      progress.value = withSpring(1, { damping: 15, stiffness: 180 });
    } else {
      progress.value = withTiming(0, { duration: motion.duration.base }, (finished) => {
        'worklet';
        if (finished) runOnJS(unmount)();
      });
    }
  }, [visible, progress, unmount, motion]);

  // Auto-hide: ask the parent to flip `visible` off after the dwell time.
  useEffect(() => {
    if (!visible || !onHide) return;
    const t = setTimeout(onHide, duration);
    return () => clearTimeout(t);
  }, [visible, onHide, duration]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.9 + progress.value * 0.1 }, { translateY: (1 - progress.value) * 12 }],
  }));

  if (!rendered) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.wrap,
        {
          backgroundColor: palette.glass,
          borderColor: color,
          borderRadius: radii.xl,
          ...shadows.lift,
        },
        animStyle,
      ]}
    >
      <View style={[styles.flag, { backgroundColor: color, borderRadius: radii.sm }]}>
        <MaterialCommunityIcons name="flag" size={24} color={palette.ink} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="caption" style={{ color }}>
          Territory claimed
        </Text>
        <Text variant="title" color="text" numberOfLines={1}>
          You took {regionName}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1.5,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  flag: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
