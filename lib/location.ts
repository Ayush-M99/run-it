// Background location tracking via expo-task-manager + AsyncStorage crash buffer.
//
// State machine:
//   idle      → startRun() → running
//   running   → stopRun()  → uploading (background task unregistered, buffer flushed to Supabase)
//   uploading → idle on success (buffer cleared)
//
// Filters applied per point:
//   - drop accuracy > 50 m
//   - drop instantaneous speed > 20 km/h (5.56 m/s) vs the prior accepted point

import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { haversine } from './distance';

export const BG_TASK = 'run-it-bg-location';
export const BUFFER_KEY = 'run-it.bg-buffer.v1';
export const ACTIVE_RUN_KEY = 'run-it.active-run.v1';

export type RunPoint = {
  ts: number; // ms
  lat: number;
  lng: number;
  acc: number;
  speed: number; // m/s, may be -1 on iOS
};

export type ActiveRun = { startedAt: number; runId: string };

const ACCURACY_MAX_M = 50;
const MAX_SPEED_MS = 5.56; // 20 km/h
// After this many consecutive speed rejections, re-seed from the incoming fix:
// if the first accepted point was a within-accuracy outlier, every real fix
// would otherwise fail the speed gate forever and the run would record nothing.
const MAX_SPEED_REJECT_STREAK = 5;

// Client-side idempotency key for the upload; crypto.randomUUID isn't
// guaranteed on Hermes, so fall back to a Math.random v4.
export function genRunId(): string {
  const c = globalThis.crypto as { randomUUID?: () => string } | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

let speedRejectStreak = 0;
// Serialize buffer writes: overlapping task deliveries doing read-modify-write
// on the same snapshot would silently drop each other's points.
let bufferWriteQueue: Promise<void> = Promise.resolve();

function appendPoints(newPoints: RunPoint[]): Promise<void> {
  const write = bufferWriteQueue.then(async () => {
    if (newPoints.length === 0) return;
    const raw = await AsyncStorage.getItem(BUFFER_KEY);
    const buf: RunPoint[] = raw ? JSON.parse(raw) : [];
    let last = buf[buf.length - 1];
    for (const p of newPoints) {
      if (p.acc > ACCURACY_MAX_M) continue;
      if (last) {
        const dt = (p.ts - last.ts) / 1000;
        if (dt < 1) continue; // throttle
        const d = haversine(
          { latitude: last.lat, longitude: last.lng },
          { latitude: p.lat, longitude: p.lng },
        );
        if (d / dt > MAX_SPEED_MS) {
          speedRejectStreak += 1;
          if (speedRejectStreak < MAX_SPEED_REJECT_STREAK) continue;
          // fall through: accept this fix as the new seed
        }
      }
      speedRejectStreak = 0;
      buf.push(p);
      last = p;
    }
    await AsyncStorage.setItem(BUFFER_KEY, JSON.stringify(buf));
  });
  bufferWriteQueue = write.catch(() => {});
  return write;
}

// Register the background task once at module load. expo-task-manager requires
// this to happen at the top level of a module that's imported on app start.
if (!TaskManager.isTaskDefined(BG_TASK)) {
  TaskManager.defineTask(BG_TASK, async ({ data, error }) => {
    if (error) {
      console.warn('[bg-location] error', error);
      return;
    }
    const locs = (data as { locations?: Location.LocationObject[] })?.locations;
    if (!locs?.length) return;
    const points: RunPoint[] = locs.map((l) => ({
      ts: l.timestamp,
      lat: l.coords.latitude,
      lng: l.coords.longitude,
      acc: l.coords.accuracy ?? 9999,
      speed: l.coords.speed ?? -1,
    }));
    await appendPoints(points);
  });
}

export async function ensurePermissions(): Promise<{ granted: boolean; reason?: string }> {
  // iOS requires WhenInUse first; request it unconditionally so the OS upgrade
  // prompt ("Change to Always Allow") is shown in the correct sequence.
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return { granted: false, reason: 'Foreground location denied' };

  // Short-circuit if background is already granted — avoids a redundant prompt
  // on subsequent launches after the user already allowed "Always".
  const bgCurrent = await Location.getBackgroundPermissionsAsync();
  if (bgCurrent.status === 'granted') return { granted: true };

  const bg = await Location.requestBackgroundPermissionsAsync();
  if (bg.status !== 'granted') return { granted: false, reason: 'Background location denied' };
  return { granted: true };
}

const BG_LOCATION_OPTIONS: Location.LocationTaskOptions = {
  accuracy: Location.Accuracy.BestForNavigation,
  timeInterval: 2000,
  distanceInterval: 5,
  showsBackgroundLocationIndicator: true,
  foregroundService: {
    notificationTitle: 'Miles is tracking your run',
    notificationBody: 'Tap to return to the app.',
    notificationColor: '#1A1A2E',
  },
  pausesUpdatesAutomatically: false,
  activityType: Location.ActivityType.Fitness,
};

export async function startRun(): Promise<{ ok: boolean; reason?: string }> {
  const perms = await ensurePermissions();
  if (!perms.granted) return { ok: false, reason: perms.reason };

  await AsyncStorage.multiRemove([BUFFER_KEY]);
  speedRejectStreak = 0;
  const startedAt = Date.now();
  const runId = genRunId();
  await AsyncStorage.setItem(
    ACTIVE_RUN_KEY,
    JSON.stringify({ startedAt, runId } satisfies ActiveRun),
  );

  await Location.startLocationUpdatesAsync(BG_TASK, BG_LOCATION_OPTIONS);
  return { ok: true };
}

export async function stopRun(): Promise<{
  runId: string;
  points: RunPoint[];
  startedAt: number;
  endedAt: number;
} | null> {
  const isRunning = await Location.hasStartedLocationUpdatesAsync(BG_TASK);
  if (isRunning) await Location.stopLocationUpdatesAsync(BG_TASK);

  const activeRaw = await AsyncStorage.getItem(ACTIVE_RUN_KEY);
  const bufRaw = await AsyncStorage.getItem(BUFFER_KEY);
  if (!activeRaw) return null;
  const active = normalizeActiveRun(JSON.parse(activeRaw));
  const points: RunPoint[] = bufRaw ? JSON.parse(bufRaw) : [];
  return { runId: active.runId, points, startedAt: active.startedAt, endedAt: Date.now() };
}

export async function clearActiveRun() {
  await AsyncStorage.multiRemove([BUFFER_KEY, ACTIVE_RUN_KEY]);
}

// Markers written before runId existed lack it — assign one on read so the
// upload still gets a stable idempotency key.
function normalizeActiveRun(parsed: Partial<ActiveRun> & { startedAt: number }): ActiveRun {
  return { startedAt: parsed.startedAt, runId: parsed.runId ?? genRunId() };
}

// Called on cold start. If a run marker exists but the OS killed the background
// task (memory pressure, force quit), re-arm tracking — otherwise the UI would
// show an active run while no points were being recorded.
export async function recoverActiveRun(): Promise<ActiveRun | null> {
  const raw = await AsyncStorage.getItem(ACTIVE_RUN_KEY);
  if (!raw) return null;
  const active = normalizeActiveRun(JSON.parse(raw));
  await AsyncStorage.setItem(ACTIVE_RUN_KEY, JSON.stringify(active));
  try {
    const stillTracking = await Location.hasStartedLocationUpdatesAsync(BG_TASK);
    if (!stillTracking) await Location.startLocationUpdatesAsync(BG_TASK, BG_LOCATION_OPTIONS);
  } catch {
    // Permissions revoked mid-run or the task can't restart: keep the recovered
    // run so the buffered points can still be uploaded on Stop.
  }
  return active;
}

// React hook: poll the buffer at 1Hz so the UI can render the live polyline + distance.
export function useLiveRun(active: boolean): RunPoint[] {
  const [points, setPoints] = useState<RunPoint[]>([]);
  useEffect(() => {
    if (!active) {
      setPoints([]);
      return;
    }
    let stop = false;
    const tick = async () => {
      if (stop) return;
      const raw = await AsyncStorage.getItem(BUFFER_KEY);
      setPoints(raw ? JSON.parse(raw) : []);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [active]);
  return points;
}
