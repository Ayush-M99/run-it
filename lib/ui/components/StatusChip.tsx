// StatusChip — a top-center pill that cross-fades through a list of short status
// lines (e.g. "3 runners nearby" ↔ "You are 1.2 km from capturing MIT Campus").
// Screens build the message list; this owns the fade timing only.
import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  runOnJS,
  Easing,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../ThemeProvider';
import Text from './Text';

interface StatusChipProps {
  messages: string[];
  intervalMs?: number;
  top?: number;
}

export default function StatusChip({ messages, intervalMs = 4000, top = 56 }: StatusChipProps) {
  const { palette, radii, shadows, z, motion } = useTheme();
  const insets = useSafeAreaInsets();
  const [idx, setIdx] = useState(0);
  const opacity = useSharedValue(1);
  const msgs = messages.length ? messages : [''];

  useEffect(() => {
    setIdx((i) => (i < msgs.length ? i : 0));
    if (msgs.length <= 1) return;
    const t = setInterval(() => {
      opacity.value = withSequence(
        withTiming(0, { duration: motion.duration.slow, easing: Easing.in(Easing.ease) }, (f) => {
          'worklet';
          if (f) runOnJS(setIdx)((i) => (i + 1) % msgs.length);
        }),
        withTiming(1, { duration: motion.duration.slow, easing: Easing.out(Easing.ease) }),
      );
    }, intervalMs);
    return () => clearInterval(t);
  }, [msgs.length, intervalMs, opacity, motion]);

  const animStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  if (!msgs[0]) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.wrap,
        {
          top: top + insets.top,
          backgroundColor: palette.glass,
          borderColor: palette.line,
          borderRadius: radii.pill,
          zIndex: z.hud,
          ...shadows.card,
        },
        animStyle,
      ]}
    >
      <Text variant="captionBold" color="text" numberOfLines={1}>
        {msgs[idx % msgs.length]}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderWidth: 1,
    maxWidth: '86%',
  },
});
