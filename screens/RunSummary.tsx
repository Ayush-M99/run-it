import { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform } from 'react-native';
import { Svg, Polyline } from 'react-native-svg';
import ViewShot from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import Animated, {
  useSharedValue,
  withTiming,
  withDelay,
  Easing,
  useAnimatedProps,
} from 'react-native-reanimated';
import { useTheme } from '../lib/ui';
import {
  BebasNumber,
  CoinRow,
  PrimaryButton,
  SecondaryButton,
  Surface,
} from '../lib/ui/components';

type Coord = [number, number]; // [lng, lat]

interface RunSummaryProps {
  route: {
    params: {
      distanceM: number;
      durationMs: number;
      points: number;
      pointCount: number;
      coords: Coord[];
      userId: string;
    };
  };
  navigation: any;
}

const AnimatedPolyline = Animated.createAnimatedComponent(Polyline);

const MAP_W = 340;
const MAP_H = 220;

function coordsToPoints(coords: Coord[], w: number, h: number): string {
  if (coords.length < 2) return '';
  const lngs = coords.map((c) => c[0]);
  const lats = coords.map((c) => c[1]);
  const minLng = Math.min(...lngs),
    maxLng = Math.max(...lngs);
  const minLat = Math.min(...lats),
    maxLat = Math.max(...lats);
  const pad = 20;
  const rangeX = maxLng - minLng || 0.001;
  const rangeY = maxLat - minLat || 0.001;
  return coords
    .map((c) => {
      const x = pad + ((c[0] - minLng) / rangeX) * (w - pad * 2);
      const y = h - pad - ((c[1] - minLat) / rangeY) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function polylineLength(pointsStr: string): number {
  const pts = pointsStr.split(' ').map((p) => p.split(',').map(Number));
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dy = pts[i][1] - pts[i - 1][1];
    len += Math.sqrt(dx * dx + dy * dy);
  }
  return len;
}

export default function RunSummary({ route, navigation }: RunSummaryProps) {
  const { distanceM, durationMs, points, pointCount, coords } = route.params;
  const { palette, radii } = useTheme();

  const [sharing, setSharing] = useState(false);
  const shareRef = useRef<ViewShot>(null);

  const progress = useSharedValue(0);
  const [svgPoints] = useState(() => coordsToPoints(coords, MAP_W, MAP_H));
  const [shareSvgPoints] = useState(() => coordsToPoints(coords, 288, 170));
  const totalLength = polylineLength(svgPoints);

  // animate the route drawing in on mount — no map snapshot needed
  useEffect(() => {
    progress.value = withDelay(
      250,
      withTiming(totalLength, { duration: 1800, easing: Easing.out(Easing.cubic) }),
    );
  }, [progress, totalLength]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: totalLength - progress.value,
  }));

  async function handleShare() {
    if (!shareRef.current) return;
    setSharing(true);
    try {
      const uri = await (shareRef.current as any).capture();
      if (Platform.OS === 'web') {
        const a = document.createElement('a');
        a.href = uri;
        a.download = 'run-it-card.png';
        a.click();
      } else if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png' });
      }
    } catch {
      // share/capture failed — leave the screen untouched
    } finally {
      setSharing(false);
    }
  }

  const distKm = (distanceM / 1000).toFixed(2);
  const durationStr = fmtTime(durationMs);

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.closeBtn}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Close run summary"
        >
          <Text style={[styles.closeText, { color: palette.muted, fontFamily: 'Inter' }]}>✕</Text>
        </TouchableOpacity>

        <Text style={[styles.kicker, { color: palette.muted }]}>Run complete</Text>
        <Text style={[styles.hero, { color: palette.text, fontFamily: 'SpaceGrotesk-Bold' }]}>
          RUN COMPLETE
        </Text>

        {/* route card — animated draw on parchment */}
        <Surface tilt={-1} style={{ marginBottom: 20 }}>
          <View style={[styles.mapContainer, { backgroundColor: palette.surfaceAlt }]}>
            {svgPoints ? (
              <Svg width={MAP_W} height={MAP_H} viewBox={`0 0 ${MAP_W} ${MAP_H}`}>
                <AnimatedPolyline
                  points={svgPoints}
                  fill="none"
                  stroke={palette.rose}
                  strokeWidth={3.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={totalLength}
                  animatedProps={animatedProps}
                />
              </Svg>
            ) : (
              <Text style={[styles.noRoute, { color: palette.muted }]}>
                Route too short to draw.
              </Text>
            )}
          </View>
        </Surface>

        {/* big stats */}
        <View style={styles.statsRow}>
          <StatBlock label="Distance" value={distKm} suffix=" KM" color={palette.text} animate />
          <View style={[styles.statDivider, { backgroundColor: palette.landEdge }]} />
          <StatBlock label="Time" value={durationStr} color={palette.text} />
        </View>

        {/* points + coins */}
        <View
          style={[
            styles.pointsBlock,
            { backgroundColor: palette.surfaceAlt, borderRadius: radii.lg },
          ]}
        >
          <Text style={[styles.pointsLabel, { color: palette.muted }]}>Points earned</Text>
          <BebasNumber value={points} animate size="score" style={{ color: palette.blueText }} />
          <CoinRow points={points} animate style={{ marginTop: 8 }} />
        </View>

        <Text style={[styles.gpsNote, { color: palette.muted }]}>
          {pointCount} GPS points recorded
        </Text>

        {/* actions */}
        <View style={styles.actions}>
          <PrimaryButton
            label={sharing ? 'Sharing…' : 'Share card'}
            onPress={handleShare}
            loading={sharing}
            style={{ flex: 1 }}
          />
          <SecondaryButton label="Done" onPress={() => navigation.goBack()} style={{ flex: 1 }} />
        </View>
      </ScrollView>

      {/* off-screen share card — outside ScrollView so view-shot captures it */}
      <ViewShot ref={shareRef} style={styles.shareCard} options={{ format: 'png', quality: 1 }}>
        <View style={[styles.shareInner, { backgroundColor: palette.surface }]}>
          <Text
            style={[styles.shareWordmark, { color: palette.text, fontFamily: 'SpaceGrotesk-Bold' }]}
          >
            RUN-IT
          </Text>
          <View style={[styles.shareMap, { backgroundColor: palette.surfaceAlt }]}>
            {shareSvgPoints ? (
              <Svg width={288} height={170} viewBox="0 0 288 170">
                <Polyline
                  points={shareSvgPoints}
                  fill="none"
                  stroke={palette.rose}
                  strokeWidth={4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            ) : null}
          </View>
          <Text
            style={[styles.shareDistance, { color: palette.text, fontFamily: 'SpaceGrotesk-Bold' }]}
          >
            {distKm} KM · {durationStr} · {points} PTS
          </Text>
        </View>
      </ViewShot>
    </View>
  );
}

function StatBlock({
  label,
  value,
  suffix = '',
  color,
  animate = false,
}: {
  label: string;
  value: string | number;
  suffix?: string;
  color: string;
  animate?: boolean;
}) {
  const { palette } = useTheme();
  return (
    <View style={styles.statBlock}>
      <BebasNumber value={value} suffix={suffix} animate={animate} size="title" style={{ color }} />
      <Text style={[styles.statLabel, { color: palette.muted }]}>{label.toUpperCase()}</Text>
    </View>
  );
}

function fmtTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 60 },
  closeBtn: { alignSelf: 'flex-end', padding: 8, marginBottom: 8 },
  closeText: { fontSize: 20 },
  kicker: { fontSize: 11, fontFamily: 'Inter', textTransform: 'uppercase', letterSpacing: 1.5 },
  hero: { fontSize: 40, letterSpacing: -0.5, marginBottom: 20, marginTop: 4 },
  mapContainer: {
    width: MAP_W,
    height: MAP_H,
    overflow: 'hidden',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noRoute: { fontFamily: 'Inter', fontSize: 13 },
  statsRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  statBlock: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  statLabel: {
    fontSize: 10,
    fontFamily: 'Inter',
    letterSpacing: 1.5,
    marginTop: 2,
    textTransform: 'uppercase',
  },
  statDivider: { width: 1, height: 40 },
  pointsBlock: { padding: 16, alignItems: 'center', marginBottom: 12 },
  pointsLabel: {
    fontSize: 10,
    fontFamily: 'Inter',
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  gpsNote: { fontSize: 11, fontFamily: 'Inter', textAlign: 'center', marginBottom: 20 },
  actions: { flexDirection: 'row', gap: 10 },

  // off-screen share card
  shareCard: { position: 'absolute', left: -9999, width: 320, height: 480 },
  shareInner: { flex: 1, padding: 16, alignItems: 'center', justifyContent: 'center', gap: 12 },
  shareWordmark: { fontSize: 36, letterSpacing: 4 },
  shareMap: { width: 288, height: 170, borderRadius: 12, overflow: 'hidden' },
  shareDistance: { fontSize: 18, letterSpacing: 1 },
});
