import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  runOnJS,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '../ThemeProvider';
import PlayerToken from './PlayerToken';

interface ChallengeCardProps {
  visible: boolean;
  regionName: string;
  ownerUserId?: string;
  ownerName?: string;
  points?: number;
  distanceKm?: number;
  /** True when the signed-in user currently holds this region. */
  isMine?: boolean;
  onOpenLeaderboard: () => void;
  onDismiss: () => void;
}

export default function ChallengeCard({
  visible,
  regionName,
  ownerUserId,
  ownerName,
  points,
  distanceKm,
  isMine = false,
  onOpenLeaderboard,
  onDismiss,
}: ChallengeCardProps) {
  const { palette, radii, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  const translateY = useSharedValue(300);
  const [rendered, setRendered] = useState(false);
  const unmount = useCallback(() => setRendered(false), []);

  useEffect(() => {
    if (visible) setRendered(true);
  }, [visible]);

  useEffect(() => {
    translateY.value = withSpring(
      visible ? 0 : 300,
      { damping: 20, stiffness: 200 },
      (finished) => {
        'worklet';
        if (finished && !visible) runOnJS(unmount)();
      },
    );
  }, [visible, translateY, unmount]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (!rendered) return null;

  return (
    <>
      <Pressable
        style={[styles.backdrop, { backgroundColor: palette.scrim }]}
        onPress={onDismiss}
      />
      <Animated.View
        style={[
          styles.card,
          {
            backgroundColor: palette.glass,
            borderColor: palette.line,
            borderTopLeftRadius: radii.xl,
            borderTopRightRadius: radii.xl,
            paddingBottom: insets.bottom + 20,
            ...shadows.lift,
          },
          animStyle,
        ]}
      >
        <View style={[styles.handle, { backgroundColor: palette.lineStrong }]} />

        <View style={styles.header}>
          {ownerUserId && <PlayerToken userId={ownerUserId} label={ownerName} size="sm" />}
          <View style={{ flex: 1 }}>
            <Text style={[styles.category, { color: isMine ? palette.gold : palette.rose }]}>
              {isMine ? 'You hold this' : 'Territory'}
            </Text>
            <Text style={[styles.regionName, { color: palette.text }]} numberOfLines={2}>
              {regionName}
            </Text>
          </View>
        </View>

        {ownerUserId && (
          <View
            style={[
              styles.statRow,
              {
                backgroundColor: palette.surfaceAlt,
                borderRadius: radii.md,
                borderWidth: isMine ? 1 : 0,
                borderColor: palette.gold,
              },
            ]}
          >
            <StatChip
              label="Leader"
              value={isMine ? 'You' : (ownerName ?? 'Runner')}
              color={isMine ? palette.gold : palette.text}
            />
            {points != null && (
              <StatChip label="Points" value={String(points)} color={palette.blueText} />
            )}
            {distanceKm != null && (
              <StatChip
                label="Distance"
                value={`${distanceKm.toFixed(1)} km`}
                color={palette.text}
              />
            )}
          </View>
        )}

        {!ownerUserId && (
          <Text style={[styles.unclaimed, { color: palette.muted }]}>
            No one has claimed this territory yet. Be the first!
          </Text>
        )}

        <TouchableOpacity
          style={[styles.primaryBtn, { backgroundColor: palette.blue, borderRadius: radii.md }]}
          onPress={onOpenLeaderboard}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`Open ${regionName} leaderboard`}
        >
          <Text style={[styles.primaryBtnText, { color: palette.white }]}>Open leaderboard</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.dismissBtn}
          onPress={onDismiss}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
        >
          <Text style={[styles.dismissText, { color: palette.muted }]}>Dismiss</Text>
        </TouchableOpacity>
      </Animated.View>
    </>
  );
}

function StatChip({ label, value, color }: { label: string; value: string; color: string }) {
  const { palette } = useTheme();
  return (
    <View style={styles.chip}>
      <Text style={[styles.chipLabel, { color: palette.muted }]}>{label}</Text>
      <Text style={[styles.chipValue, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  card: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderWidth: 1.5,
    padding: 20,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  category: {
    fontSize: 10,
    fontFamily: 'Inter-Bold',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  regionName: {
    fontFamily: 'SpaceGrotesk-Bold',
    fontSize: 24,
    letterSpacing: -0.3,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 12,
    marginBottom: 16,
  },
  chip: { alignItems: 'center' },
  chipLabel: { fontSize: 10, fontFamily: 'Inter', textTransform: 'uppercase', letterSpacing: 1 },
  chipValue: { fontSize: 16, fontFamily: 'Inter-Bold', marginTop: 2 },
  unclaimed: {
    fontSize: 13,
    fontFamily: 'Inter',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 20,
  },
  primaryBtn: {
    padding: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  primaryBtnText: {
    fontFamily: 'Inter-Bold',
    fontSize: 15,
    letterSpacing: 0.5,
  },
  dismissBtn: { alignItems: 'center', padding: 8 },
  dismissText: { fontFamily: 'Inter', fontSize: 13 },
});
