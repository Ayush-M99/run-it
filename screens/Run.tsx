import { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Platform, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  startRun,
  stopRun,
  useLiveRun,
  clearActiveRun,
  recoverActiveRun,
  genRunId,
  type RunPoint,
} from '../lib/location';
import { uploadRun, fetchRegions, fetchTodayLeaders } from '../lib/api';
import { useAuth } from '../lib/auth';
import { pathDistanceMeters, haversine } from '../lib/distance';
import { useTheme } from '../lib/ui';
import {
  PrimaryButton,
  BebasNumber,
  CoinRow,
  Toast,
  TerritoryMap,
  StatusChip,
} from '../lib/ui/components';
import { pointInPolygon, bbox } from '../lib/geo';
import { useRunnerPresence } from '../lib/hooks/usePresence';
import { useTodayLeaders } from '../lib/hooks/queries';
import {
  isPreview,
  PREVIEW_RUN_COORDS,
  PREVIEW_MAP_CENTER,
  previewRunParams,
} from '../lib/preview';

type RegionBBox = { minX: number; minY: number; maxX: number; maxY: number };
type RegionRow = { id: number; name: string; geom: GeoJSON.Polygon; bb: RegionBBox };

// A finished run waiting to reach the server. Held (with the crash buffer kept
// intact) after a failed upload so the user can retry — losing a recorded run
// to a dead spot is the one unforgivable failure for this product.
type PendingRun = { runId: string; startedAt: number; endedAt: number; points: RunPoint[] };

const IS_WEB = Platform.OS === 'web';

export default function Run({ navigation }: any) {
  const { session } = useAuth();
  const preview = isPreview(session);
  const { palette, mode, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  const [active, setActive] = useState(false);
  const [presenceOptIn, setPresenceOptIn] = useState(preview);
  const [busy, setBusy] = useState(false);
  const [pendingRun, setPendingRun] = useState<PendingRun | null>(null);
  const [, setTick] = useState(0);
  const startedRef = useRef<number | null>(null);
  const webRunIdRef = useRef<string | null>(null);

  // Point sources: native reads the background-task buffer; web/preview keep a
  // local buffer (browser geolocation, or a played-back mock route).
  const nativePoints = useLiveRun(active && !IS_WEB);
  const [webPoints, setWebPoints] = useState<RunPoint[]>([]);
  const points = IS_WEB ? webPoints : nativePoints;

  const watchIdRef = useRef<number | null>(null);
  const simTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const visitedRegions = useRef<Set<number>>(new Set());
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const [regions, setRegions] = useState<RegionRow[]>([]);

  // load regions for the region-entered toast (bbox + ray-cast)
  useEffect(() => {
    let cancelled = false;
    fetchRegions(preview)
      .then((rs) => {
        if (!cancelled) setRegions(rs.map((r) => ({ ...r, bb: bbox(r.geom) })));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [preview]);

  // recover an interrupted native run on cold start
  useEffect(() => {
    if (IS_WEB) return;
    recoverActiveRun().then((r) => {
      if (r) {
        startedRef.current = r.startedAt;
        setActive(true);
      }
    });
  }, []);

  // 1Hz clock while active
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [active]);

  // region-entry toast on each new point
  useEffect(() => {
    if (!active || points.length === 0) return;
    const last = points[points.length - 1];
    for (const r of regions) {
      if (visitedRegions.current.has(r.id)) continue;
      if (
        last.lng < r.bb.minX ||
        last.lng > r.bb.maxX ||
        last.lat < r.bb.minY ||
        last.lat > r.bb.maxY
      )
        continue;
      if (pointInPolygon(last.lng, last.lat, r.geom)) {
        visitedRegions.current.add(r.id);
        setToastMsg(`Entered ${r.name}!`);
        setToastVisible(true);
      }
    }
  }, [points, active, regions]);

  // cleanup timers/watchers on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current != null && typeof navigator !== 'undefined') {
        navigator.geolocation?.clearWatch(watchIdRef.current);
      }
      if (simTimerRef.current) clearInterval(simTimerRef.current);
    };
  }, []);

  const distance = pathDistanceMeters(points.map((p) => ({ latitude: p.lat, longitude: p.lng })));
  const elapsedMs = active && startedRef.current ? Date.now() - startedRef.current : 0;
  // Formal, single line color for everyone: near-black in light, near-white in dark.
  const polylineColor = palette.text;

  const lineGeoJSON: GeoJSON.Feature = {
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates: points.map((p) => [p.lng, p.lat]) },
  };
  const lastPoint = useMemo<[number, number] | undefined>(
    () =>
      points.length ? [points[points.length - 1].lng, points[points.length - 1].lat] : undefined,
    [points],
  );

  // Live estimate of scoreable distance: only meters run INSIDE region polygons
  // earn points (the server measures the exact intersection), so the HUD must
  // not promise floor(totalDistance/10). Incremental — only new segments are
  // evaluated each tick; a regions change rebuilds from scratch.
  const inRegionAccum = useRef({ idx: 0, dist: 0 });
  const [inRegionDist, setInRegionDist] = useState(0);
  useEffect(() => {
    inRegionAccum.current = { idx: 0, dist: 0 };
    setInRegionDist(0);
  }, [regions]);
  useEffect(() => {
    const acc = inRegionAccum.current;
    if (points.length < acc.idx) {
      // buffer was reset (new run)
      acc.idx = 0;
      acc.dist = 0;
    }
    for (let i = Math.max(1, acc.idx); i < points.length; i++) {
      const b = points[i];
      let inside = false;
      for (const r of regions) {
        if (b.lng < r.bb.minX || b.lng > r.bb.maxX || b.lat < r.bb.minY || b.lat > r.bb.maxY)
          continue;
        if (pointInPolygon(b.lng, b.lat, r.geom)) {
          inside = true;
          break;
        }
      }
      if (inside) {
        const a = points[i - 1];
        acc.dist += haversine(
          { latitude: a.lat, longitude: a.lng },
          { latitude: b.lat, longitude: b.lng },
        );
      }
    }
    acc.idx = points.length;
    setInRegionDist(acc.dist);
  }, [points, regions]);
  const liveRunPoints = Math.floor(inRegionDist / 10);

  // Live presence + "distance to capture" → top-center status chip.
  const today = new Date().toISOString().slice(0, 10);
  const { data: leadersArr = [] } = useTodayLeaders(today, preview);
  const presence = useRunnerPresence({
    userId: session?.user.id,
    active,
    optIn: presenceOptIn,
    lat: lastPoint?.[1],
    lng: lastPoint?.[0],
    enabled: !preview,
  });
  const currentRegion = useMemo(() => {
    if (!lastPoint) return null;
    const [lng, lat] = lastPoint;
    for (const r of regions) {
      if (lng < r.bb.minX || lng > r.bb.maxX || lat < r.bb.minY || lat > r.bb.maxY) continue;
      if (pointInPolygon(lng, lat, r.geom)) return r;
    }
    return null;
  }, [lastPoint, regions]);

  let distanceMsg: string | null = null;
  if (active && currentRegion) {
    const leader = leadersArr.find((l) => l.region_id === currentRegion.id);
    const mine = !!session && leader?.user_id === session.user.id;
    const myRunPoints = liveRunPoints;
    if (leader && !mine) {
      const km = (Math.max(0, leader.points - myRunPoints) * 10) / 1000;
      distanceMsg = `You are ${km.toFixed(1)} km from capturing ${currentRegion.name}`;
    } else if (!leader) {
      distanceMsg = `${currentRegion.name} is unclaimed — take it!`;
    }
  }
  const nearbyN = preview ? 3 : presence.nearby;
  const statusMessages = [
    `${nearbyN} ${nearbyN === 1 ? 'runner' : 'runners'} nearby`,
    ...(distanceMsg ? [distanceMsg] : []),
  ];

  // ── preview: play back a mock route, then open the summary ────────────────────
  function startSimulatedRun() {
    visitedRegions.current = new Set();
    setWebPoints([]);
    startedRef.current = Date.now();
    setActive(true);
    let i = 0;
    simTimerRef.current = setInterval(() => {
      i += 1;
      const now = Date.now();
      setWebPoints(
        PREVIEW_RUN_COORDS.slice(0, i).map((c, idx) => ({
          ts: now - (i - idx) * 1000,
          lat: c[1],
          lng: c[0],
          acc: 5,
          speed: 2.4,
        })),
      );
      if (i >= PREVIEW_RUN_COORDS.length) {
        if (simTimerRef.current) clearInterval(simTimerRef.current);
        simTimerRef.current = null;
        setActive(false);
        navigation?.navigate?.('RunSummary', previewRunParams());
      }
    }, 110);
  }

  // ── web (real session): foreground browser geolocation ────────────────────────
  function startWebRun() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setToastMsg('Geolocation not available in this browser.');
      setToastVisible(true);
      return;
    }
    visitedRegions.current = new Set();
    setWebPoints([]);
    startedRef.current = Date.now();
    webRunIdRef.current = genRunId();
    setActive(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setWebPoints((prev) => [
          ...prev,
          {
            ts: pos.timestamp,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            acc: pos.coords.accuracy ?? 9999,
            speed: pos.coords.speed ?? -1,
          },
        ]);
      },
      (err) => {
        setToastMsg(`Location error: ${err.message}`);
        setToastVisible(true);
      },
      { enableHighAccuracy: true, maximumAge: 1000 },
    );
  }

  async function onStart() {
    if (preview) return startSimulatedRun();
    if (IS_WEB) return startWebRun();
    // native
    setBusy(true);
    visitedRegions.current = new Set();
    const r = await startRun();
    setBusy(false);
    if (!r.ok) {
      setToastMsg(r.reason ?? 'Permission denied');
      setToastVisible(true);
      return;
    }
    startedRef.current = Date.now();
    setActive(true);
  }

  async function onStop() {
    // preview: jump straight to the summary with mock totals
    if (preview) {
      if (simTimerRef.current) clearInterval(simTimerRef.current);
      simTimerRef.current = null;
      setActive(false);
      navigation?.navigate?.('RunSummary', previewRunParams());
      return;
    }

    if (!session) return;

    // web (real): stop the watcher, upload the foreground track
    if (IS_WEB) {
      if (watchIdRef.current != null) navigator.geolocation?.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      setActive(false);
      const pts = webPoints;
      if (pts.length < 2) {
        setToastMsg('Run too short — move around to record GPS points.');
        setToastVisible(true);
        return;
      }
      await finishUpload({
        runId: webRunIdRef.current ?? genRunId(),
        startedAt: startedRef.current ?? pts[0].ts,
        endedAt: Date.now(),
        points: pts,
      });
      return;
    }

    // native
    setBusy(true);
    const r = await stopRun();
    setActive(false);
    if (!r || r.points.length < 2) {
      await clearActiveRun();
      setBusy(false);
      setToastMsg('Run too short — no GPS points recorded.');
      setToastVisible(true);
      return;
    }
    setBusy(false);
    await finishUpload({
      runId: r.runId,
      startedAt: r.startedAt,
      endedAt: r.endedAt,
      points: r.points,
    });
  }

  // Upload a finished run. On failure the run (and, on native, the crash
  // buffer) is kept so "Retry upload" can resend it — the client-generated
  // runId + server-side guards make resending safe, never double-counted.
  async function finishUpload(run: PendingRun) {
    if (!session) return;
    setBusy(true);
    const upload = await uploadRun({
      runId: run.runId,
      userId: session.user.id,
      startedAt: run.startedAt,
      endedAt: run.endedAt,
      points: run.points,
    });
    if ('error' in upload) {
      setBusy(false);
      setPendingRun(run);
      setToastMsg('Upload failed — your run is safe on this device. Retry when you have signal.');
      setToastVisible(true);
      return;
    }
    if (!IS_WEB) await clearActiveRun();
    setPendingRun(null);
    const claimed = await claimedRegionNames(session.user.id);
    setBusy(false);
    navigation?.navigate?.('RunSummary', {
      distanceM: upload.distanceM,
      durationMs: run.endedAt - run.startedAt,
      points: upload.creditedPoints,
      pointCount: run.points.length,
      coords: run.points.map((p) => [p.lng, p.lat] as [number, number]),
      userId: session.user.id,
      claimedRegions: claimed,
    });
  }

  async function discardPendingRun() {
    if (!IS_WEB) await clearActiveRun();
    setPendingRun(null);
    setToastMsg('Run discarded.');
    setToastVisible(true);
  }

  // After process_run, find which entered regions you now lead today —
  // these are the regions you "took" and drive the Run Summary banner.
  async function claimedRegionNames(userId: string): Promise<string[]> {
    const visited = visitedRegions.current;
    if (visited.size === 0) return [];
    const today = new Date().toISOString().slice(0, 10);
    const leaders = await fetchTodayLeaders(today, false).catch(() => []);
    const mine = new Set(
      leaders
        .filter((l) => l.user_id === userId && visited.has(l.region_id))
        .map((l) => l.region_id),
    );
    return regions.filter((r) => mine.has(r.id)).map((r) => r.name);
  }

  const startLabel = preview ? 'Simulate run' : 'Start Run';

  return (
    <View style={styles.root}>
      <Toast message={toastMsg} visible={toastVisible} onHide={() => setToastVisible(false)} />

      <StatusChip messages={statusMessages} top={56} />

      <TerritoryMap
        style={styles.map}
        theme={mode}
        center={IS_WEB ? (lastPoint ?? PREVIEW_MAP_CENTER) : undefined}
        zoom={15}
        followUser={!IS_WEB}
        showUser={!preview}
        routeLine={points.length >= 2 ? lineGeoJSON : null}
        routeColor={polylineColor}
      />

      {/* HUD */}
      <View
        style={[
          styles.hudContainer,
          {
            bottom: insets.bottom + 16,
            backgroundColor: palette.glass,
            borderColor: palette.line,
            ...shadows.card,
          },
        ]}
      >
        <View style={styles.statRow}>
          <HudStat label="Distance" value={`${(distance / 1000).toFixed(2)}`} suffix=" KM" />
          <View style={[styles.divider, { backgroundColor: palette.line }]} />
          <HudStat label="Time" value={fmtTime(elapsedMs)} />
          <View style={[styles.divider, { backgroundColor: palette.line }]} />
          <HudStat label="Points" value={`${liveRunPoints}`} />
        </View>

        {active && (
          <CoinRow points={liveRunPoints} style={{ alignSelf: 'center', marginBottom: 8 }} />
        )}

        {!preview && (
          <Pressable
            onPress={() => setPresenceOptIn((v) => !v)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              alignSelf: 'center',
              marginBottom: 8,
            }}
            accessibilityRole="switch"
            accessibilityState={{ checked: presenceOptIn }}
          >
            <Ionicons
              name={presenceOptIn ? 'radio-button-on' : 'radio-button-off'}
              size={14}
              color={presenceOptIn ? palette.blueText : palette.muted}
            />
            <Text
              style={{
                color: presenceOptIn ? palette.blueText : palette.muted,
                fontFamily: 'Inter',
                fontSize: 12,
              }}
            >
              {presenceOptIn ? 'Sharing coarse presence' : 'Share presence for nearby count'}
            </Text>
          </Pressable>
        )}

        <PrimaryButton
          label={pendingRun ? 'Retry upload' : active ? 'Stop Run' : startLabel}
          onPress={pendingRun ? () => finishUpload(pendingRun) : active ? onStop : onStart}
          loading={busy}
          danger={active && !pendingRun}
        />
        {pendingRun && !busy && (
          <Pressable
            onPress={discardPendingRun}
            style={{ alignSelf: 'center', marginTop: 10, padding: 4 }}
            accessibilityRole="button"
            accessibilityLabel="Discard unsent run"
            hitSlop={8}
          >
            <Text style={{ color: palette.muted, fontFamily: 'Inter', fontSize: 12 }}>
              Discard this run
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function HudStat({ label, value, suffix = '' }: { label: string; value: string; suffix?: string }) {
  const { palette } = useTheme();
  return (
    <View style={styles.stat}>
      <BebasNumber value={value} suffix={suffix} size="badge" style={{ color: palette.text }} />
      <Text
        style={{
          color: palette.muted,
          fontSize: 10,
          fontFamily: 'Inter',
          letterSpacing: 1,
          textTransform: 'uppercase',
        }}
      >
        {label}
      </Text>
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
  map: { flex: 1 },
  hudContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 32,
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 16,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginBottom: 12,
  },
  stat: { alignItems: 'center', flex: 1 },
  divider: { width: 1, height: 36 },
});
