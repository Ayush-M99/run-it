// Skeleton — a pulsing placeholder bar for loading states, so lists fade in
// content instead of snapping from a spinner. Compose several for a row/card.
import React, { useEffect } from 'react';
import { DimensionValue, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '../ThemeProvider';

interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: ViewStyle;
}

export default function Skeleton({
  width = '100%',
  height = 12,
  radius = 6,
  style,
}: SkeletonProps) {
  const { palette, motion } = useTheme();
  const opacity = useSharedValue(0.4);

  useEffect(() => {
    opacity.value = withRepeat(
      withTiming(0.85, { duration: motion.duration.pulse / 2, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [opacity, motion]);

  const anim = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[
        { width, height, borderRadius: radius, backgroundColor: palette.surfaceAlt },
        anim,
        style,
      ]}
    />
  );
}
