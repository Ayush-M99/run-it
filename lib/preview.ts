// Preview (no-login) mock-data layer.
//
// The "Preview app UI" button on SignIn injects a fake session (lib/auth.tsx)
// whose access_token is 'preview-token'. When that session is active there is no
// real backend behind the screens, so every screen reads its data from here
// instead of Supabase. This keeps the no-login tour fully populated and every
// control live — no empty states, no dead buttons.
//
// Shapes intentionally mirror the screen-local types so screens can drop these
// in without casting.

import type { Session } from '@supabase/supabase-js';

// The id baked into the preview session in lib/auth.tsx — "me" in preview.
export const PREVIEW_USER_ID = '550e8400-e29b-41d4-a716-446655440000';

export function isPreview(session: Session | null): boolean {
  return !!session && (session as { access_token?: string }).access_token === 'preview-token';
}

// ── regions ──────────────────────────────────────────────────────────────────

export type PreviewRegion = { id: number; name: string; geom: GeoJSON.Polygon };
export type PreviewOwner = {
  region_id: number;
  user_id: string;
  points: number;
  distance_m: number;
  display_name: string;
};

// Square polygon centred on (cx, cy) with half-edge `h` degrees.
function square(cx: number, cy: number, h: number): GeoJSON.Polygon {
  return {
    type: 'Polygon',
    coordinates: [
      [
        [cx - h, cy - h],
        [cx + h, cy - h],
        [cx + h, cy + h],
        [cx - h, cy + h],
        [cx - h, cy - h],
      ],
    ],
  };
}

const H = 0.0085;
export const PREVIEW_REGIONS: PreviewRegion[] = [
  { id: 101, name: 'Harbor Loop', geom: square(-74.02, 40.7, H) },
  { id: 102, name: 'Market Mile', geom: square(-74.0, 40.7, H) },
  { id: 103, name: 'River Ward', geom: square(-73.98, 40.7, H) },
  { id: 104, name: 'Old Town', geom: square(-74.02, 40.72, H) },
  { id: 105, name: 'Parkside', geom: square(-74.0, 40.72, H) },
  { id: 106, name: 'North Grid', geom: square(-73.98, 40.72, H) },
];

export const PREVIEW_MAP_CENTER: [number, number] = [-74.0, 40.71];
export const PREVIEW_MAP_ZOOM = 12.4;

// Distinct uuids so userColorHex() gives each rival a stable, different colour.
const RIVALS = {
  bex: 'b1000000-0000-4000-8000-000000000001',
  cam: 'c2000000-0000-4000-8000-000000000002',
  dee: 'd3000000-0000-4000-8000-000000000003',
  eli: 'e4000000-0000-4000-8000-000000000004',
  fin: 'f5000000-0000-4000-8000-000000000005',
};

function owner(
  region_id: number,
  user_id: string,
  display_name: string,
  points: number,
): PreviewOwner {
  return { region_id, user_id, display_name, points, distance_m: points * 10 };
}

// "me" leads 2 regions today (101, 104) → Profile shows "Leading 2 regions".
const TODAY: Record<number, PreviewOwner> = {
  101: owner(101, PREVIEW_USER_ID, 'Preview Runner', 420),
  102: owner(102, RIVALS.bex, 'Bex', 370),
  103: owner(103, RIVALS.cam, 'Cam', 280),
  104: owner(104, PREVIEW_USER_ID, 'Preview Runner', 210),
  105: owner(105, RIVALS.eli, 'Eli', 180),
  106: owner(106, RIVALS.fin, 'Fin', 140),
};

const YESTERDAY: Record<number, PreviewOwner> = {
  101: owner(101, RIVALS.bex, 'Bex', 390),
  102: owner(102, RIVALS.bex, 'Bex', 410),
  103: owner(103, PREVIEW_USER_ID, 'Preview Runner', 300),
  104: owner(104, RIVALS.dee, 'Dee', 250),
  105: owner(105, RIVALS.eli, 'Eli', 220),
  106: owner(106, PREVIEW_USER_ID, 'Preview Runner', 160),
};

export function previewOwners(view: 'today' | 'yesterday'): Record<number, PreviewOwner> {
  return view === 'today' ? TODAY : YESTERDAY;
}

// ── leaderboard ──────────────────────────────────────────────────────────────

export type PreviewRow = {
  user_id: string;
  display_name: string;
  points: number;
  distance_m: number;
};

const ROSTER: { user_id: string; display_name: string }[] = [
  { user_id: PREVIEW_USER_ID, display_name: 'Preview Runner' },
  { user_id: RIVALS.bex, display_name: 'Bex' },
  { user_id: RIVALS.cam, display_name: 'Cam' },
  { user_id: RIVALS.dee, display_name: 'Dee' },
  { user_id: RIVALS.eli, display_name: 'Eli' },
  { user_id: RIVALS.fin, display_name: 'Fin' },
];

// Coherent per-region board: the region's current owner sits at #1, everyone
// else descends below them — so the map owner always matches the leaderboard top.
export function previewLeaderboard(regionId: number): PreviewRow[] {
  const lead = TODAY[regionId];
  const topPts = lead ? lead.points : 360;
  const step = Math.max(18, Math.ceil(topPts / 8));
  const rest = ROSTER.filter((u) => !lead || u.user_id !== lead.user_id).map((u, i) => {
    const pts = Math.max(40, topPts - (i + 1) * step);
    return { user_id: u.user_id, display_name: u.display_name, points: pts, distance_m: pts * 10 };
  });
  const head: PreviewRow[] = lead
    ? [
        {
          user_id: lead.user_id,
          display_name: lead.display_name,
          points: lead.points,
          distance_m: lead.distance_m,
        },
      ]
    : [];
  return [...head, ...rest];
}

// ── profile ──────────────────────────────────────────────────────────────────

export const PREVIEW_PROFILE_STATS = {
  displayName: 'Preview Runner',
  totalRuns: 14,
  totalDistanceM: 52340,
  regionsWon: 3,
  regionsLeadingToday: 2,
};

export const PREVIEW_RECENT_RUNS = [
  { id: 'pr-1', started_at: daysAgo(0, 7, 12), distance_m: 4210 },
  { id: 'pr-2', started_at: daysAgo(1, 18, 40), distance_m: 3120 },
  { id: 'pr-3', started_at: daysAgo(2, 6, 50), distance_m: 5560 },
  { id: 'pr-4', started_at: daysAgo(4, 19, 5), distance_m: 2870 },
  { id: 'pr-5', started_at: daysAgo(5, 8, 25), distance_m: 6010 },
];

function daysAgo(d: number, h: number, m: number): string {
  const date = new Date();
  date.setDate(date.getDate() - d);
  date.setHours(h, m, 0, 0);
  return date.toISOString();
}

// ── run / summary ────────────────────────────────────────────────────────────

// A pleasant looping route near Harbor Loop for the simulate-run + summary card.
export const PREVIEW_RUN_COORDS: [number, number][] = Array.from({ length: 28 }, (_, i) => {
  const t = (i / 27) * Math.PI * 2;
  return [-74.02 + Math.cos(t) * 0.006 + i * 0.00018, 40.7 + Math.sin(t) * 0.0042] as [
    number,
    number,
  ];
});

export function previewRunParams() {
  const distanceM = 3120;
  return {
    distanceM,
    durationMs: 18 * 60_000 + 42_000,
    points: Math.floor(distanceM / 10),
    pointCount: PREVIEW_RUN_COORDS.length,
    coords: PREVIEW_RUN_COORDS,
    userId: PREVIEW_USER_ID,
  };
}
