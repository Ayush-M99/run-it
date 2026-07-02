// useRunnerPresence — live, OPT-IN, COARSE presence of active runners via Supabase
// Realtime presence. Never stores or exposes exact location: only a ~100m grid cell
// is broadcast, and only while the user is actively running AND has opted in. Counts
// are ephemeral (presence state, not the database).
import { useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../supabase';

// ~0.001° ≈ 111m grid.
const GRID = 0.001;
function coarseCell(lat: number, lng: number): string {
  return `${Math.round(lat / GRID) * GRID},${Math.round(lng / GRID) * GRID}`;
}
function cellNum(cell: string): [number, number] {
  const [a, b] = cell.split(',').map(Number);
  return [a, b];
}

interface Args {
  userId?: string;
  active: boolean;
  optIn: boolean;
  lat?: number;
  lng?: number;
  /** Skip the realtime channel entirely (e.g. preview / no backend). */
  enabled?: boolean;
}

export function useRunnerPresence({ userId, active, optIn, lat, lng, enabled = true }: Args) {
  const [online, setOnline] = useState(0);
  const [nearby, setNearby] = useState(0);
  const chRef = useRef<RealtimeChannel | null>(null);
  // Unique per mount so two tabs/devices count as two runners.
  const keyRef = useRef(`${userId ?? 'anon'}-${Math.random().toString(36).slice(2, 8)}`);
  const myCellRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const ch = supabase.channel('presence:runners', {
      config: { presence: { key: keyRef.current } },
    });
    const recompute = () => {
      const state = ch.presenceState();
      const all = Object.values(state).flat() as Array<{ cell?: string }>;
      setOnline(all.length);
      const mine = myCellRef.current;
      if (!mine) {
        setNearby(all.length);
        return;
      }
      const [mlat, mlng] = cellNum(mine);
      let n = 0;
      for (const p of all) {
        if (!p.cell || p.cell === mine) continue;
        const [plat, plng] = cellNum(p.cell);
        if (Math.abs(plat - mlat) <= GRID + 1e-9 && Math.abs(plng - mlng) <= GRID + 1e-9) n++;
      }
      setNearby(n);
    };
    ch.on('presence', { event: 'sync' }, recompute)
      .on('presence', { event: 'join' }, recompute)
      .on('presence', { event: 'leave' }, recompute)
      .subscribe();
    chRef.current = ch;
    return () => {
      supabase.removeChannel(ch);
      chRef.current = null;
    };
  }, [enabled]);

  useEffect(() => {
    const ch = chRef.current;
    if (!ch) return;
    if (active && optIn && lat != null && lng != null) {
      const cell = coarseCell(lat, lng);
      myCellRef.current = cell;
      ch.track({ userId, cell, at: Date.now() });
    } else {
      myCellRef.current = null;
      ch.untrack();
    }
  }, [active, optIn, lat, lng, userId]);

  return { online, nearby };
}
