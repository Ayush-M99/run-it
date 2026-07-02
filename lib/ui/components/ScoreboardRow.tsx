import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
} from 'react-native-reanimated';
import { useTheme } from '../ThemeProvider';
import PlayerToken from './PlayerToken';
import Badge from './Badge';

interface ScoreboardRowProps {
  rank: number;
  userId: string;
  displayName: string;
  points: number;
  distanceM: number;
  isMe: boolean;
  flash?: boolean;
}

export default function ScoreboardRow({
  rank,
  userId,
  displayName,
  points,
  distanceM,
  isMe,
  flash = false,
}: ScoreboardRowProps) {
  const { palette, radii } = useTheme();
  const bgOpacity = useSharedValue(0);

  useEffect(() => {
    if (!flash) return;
    bgOpacity.value = withSequence(
      withTiming(1, { duration: 100 }),
      withTiming(0, { duration: 600 }),
    );
  }, [flash, bgOpacity]);

  const flashStyle = useAnimatedStyle(() => ({
    backgroundColor: `rgba(255,216,74,${bgOpacity.value * 0.22})`,
  }));

  return (
    <Animated.View
      style={[
        styles.row,
        {
          borderBottomColor: palette.line,
          backgroundColor: isMe ? 'rgba(255,216,74,0.12)' : undefined,
        },
        flashStyle,
      ]}
    >
      {isMe && <View style={[styles.accent, { backgroundColor: palette.gold }]} />}
      <View
        style={[styles.rankChip, { backgroundColor: palette.surfaceAlt, borderRadius: radii.xs }]}
      >
        <Text
          style={[
            styles.rankText,
            { color: rank <= 3 ? palette.gold : palette.muted, fontFamily: 'SpaceGrotesk-Bold' },
          ]}
        >
          {String(rank).padStart(2, '0')}
        </Text>
      </View>
      <PlayerToken userId={userId} label={displayName} size="sm" pulse={isMe} />
      <View style={styles.nameWrap}>
        <Text style={[styles.name, { color: palette.text }]} numberOfLines={1}>
          {displayName}
        </Text>
        {isMe && <Badge label="You" tone="gold" variant="outline" />}
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[styles.points, { color: palette.blueText, fontFamily: 'SpaceGrotesk-Bold' }]}>
          {points}
        </Text>
        <Text style={[styles.dist, { color: palette.muted }]}>
          {(distanceM / 1000).toFixed(2)} km
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  rankChip: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: { fontSize: 18, letterSpacing: 0.5 },
  accent: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 3 },
  nameWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7 },
  name: { flexShrink: 1, fontFamily: 'Inter', fontSize: 14 },
  points: { fontSize: 22, letterSpacing: 0.5 },
  dist: { fontSize: 11, fontFamily: 'Inter', marginTop: 1 },
});
