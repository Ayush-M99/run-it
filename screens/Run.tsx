import { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import {
  startRun,
  stopRun,
  useLiveRun,
  clearActiveRun,
  recoverActiveRun,
  type RunPoint,
} from '../lib/location';
import { uploadRun } from '../lib/runs';
import { useAuth } from '../lib/auth';
import { pathDistanceMeters } from '../lib/distance';
import { userColorHex } from '../lib/colors';
import { useTheme } from '../lib/ui';
import { PrimaryButton, BebasNumber, CoinRow, Toast, TerritoryMap } from '../lib/ui/components';
import { pointInPolygon, bbox } from '../lib/geo';
import { supabase } from '../lib/supabase';
import {
  isPreview,
  PREVIEW_REGIONS,
  PREVIEW_RUN_COORDS,
  PREVIEW_MAP_CENTER,
  previewRunParams,
} from '../lib/preview';

type RegionBBox = { minX: number; minY: number; maxX: number; maxY: number };
type RegionRow = { id: number; name: string; geom: GeoJSON.Polygon; bb: RegionBBox };

const IS_WEB = Platform.OS === 'web';

export default function Run({ navigation }: any) {
  const { session } = useAuth();
  const preview = isPreview(session);
  const { palette } = useTheme();
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [, setTick] = useState(0);
  const startedRef = useRef<number | null>(null);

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
    if (preview) {
      setRegions(PREVIEW_REGIONS.map((r) => ({ ...r, bb: bbox(r.geom) })));
      return;
    }
    supabase.rpc('regions_as_geojson').then(({ data }) => {
      if (!data) return;
      setRegions(
        (data as Array<{ id: number; name: string; geojson: string }>).map((r) => {
          const geom = JSON.parse(r.geojson) as GeoJSON.Polygon;
          return { id: r.id, name: r.name, geom, bb: bbox(geom) };
        }),
      );
    });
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
  const polylineColor = session ? userColorHex(session.user.id) : palette.blue;

  const lineGeoJSON: GeoJSON.Feature = {
    type: 'Feature',
    properties: {},
    geometry: { type: 'LineString', coordinates: points.map((p) => [p.lng, p.lat]) },
  };
  const lastPoint: [number, number] | undefined = points.length
    ? [points[points.length - 1].lng, points[points.length - 1].lat]
    : undefined;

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
      setBusy(true);
      const upload = await uploadRun({
        userId: session.user.id,
        startedAt: startedRef.current ?? pts[0].ts,
        endedAt: Date.now(),
        points: pts,
      });
      setBusy(false);
      if ('error' in upload) {
        setToastMsg('Upload failed: ' + upload.error);
        setToastVisible(true);
        return;
      }
      navigation?.navigate?.('RunSummary', {
        distanceM: upload.distanceM,
        durationMs: Date.now() - (startedRef.current ?? pts[0].ts),
        points: Math.floor(upload.distanceM / 10),
        pointCount: pts.length,
        coords: pts.map((p) => [p.lng, p.lat] as [number, number]),
        userId: session.user.id,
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
    const upload = await uploadRun({
      userId: session.user.id,
      startedAt: r.startedAt,
      endedAt: r.endedAt,
      points: r.points,
    });
    setBusy(false);
    await clearActiveRun();
    if ('error' in upload) {
      setToastMsg('Upload failed: ' + upload.error);
      setToastVisible(true);
      return;
    }
    navigation?.navigate?.('RunSummary', {
      distanceM: upload.distanceM,
      durationMs: r.endedAt - r.startedAt,
      points: Math.floor(upload.distanceM / 10),
      pointCount: r.points.length,
      coords: r.points.map((p) => [p.lng, p.lat] as [number, number]),
      userId: session.user.id,
    });
  }

  const startLabel = preview ? 'Simulate run' : 'Start Run';

  return (
    <View style={styles.root}>
      <Toast message={toastMsg} visible={toastVisible} onHide={() => setToastVisible(false)} />

      <TerritoryMap
        style={styles.map}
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
          { backgroundColor: palette.cream, borderColor: palette.landEdge },
        ]}
      >
        <View style={styles.statRow}>
          <HudStat label="Distance" value={`${(distance / 1000).toFixed(2)}`} suffix=" KM" />
          <View style={[styles.divider, { backgroundColor: palette.landEdge }]} />
          <HudStat label="Time" value={fmtTime(elapsedMs)} />
          <View style={[styles.divider, { backgroundColor: palette.landEdge }]} />
          <HudStat label="Points" value={`${Math.floor(distance / 10)}`} />
        </View>

        {active && (
          <CoinRow
            points={Math.floor(distance / 10)}
            style={{ alignSelf: 'center', marginBottom: 8 }}
          />
        )}

        <PrimaryButton
          label={active ? 'Stop Run' : startLabel}
          onPress={active ? onStop : onStart}
          loading={busy}
          danger={active}
        />
      </View>
    </View>
  );
}

function HudStat({ label, value, suffix = '' }: { label: string; value: string; suffix?: string }) {
  const { palette } = useTheme();
  return (
    <View style={styles.stat}>
      <BebasNumber value={value} suffix={suffix} size="badge" style={{ color: palette.ink }} />
      <Text
        style={{
          color: palette.parchmentMid,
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
    shadowColor: '#1A1A2E',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 12,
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
