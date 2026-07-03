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
import type { Marathon, Registration, HeatCell } from './types';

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

// Irregular polygon from an explicit [lng,lat] ring (auto-closed).
function poly(pts: [number, number][]): GeoJSON.Polygon {
  const first = pts[0];
  const last = pts[pts.length - 1];
  const ring = first[0] === last[0] && first[1] === last[1] ? pts : [...pts, first];
  return { type: 'Polygon', coordinates: [ring] };
}

// Manipal, Karnataka — uneven, land-only regions over popular runnable spots.
// Avoids water: Arabian Sea (west, lng<74.703), Manipal Lake, Swarna River.
export const PREVIEW_REGIONS: PreviewRegion[] = [
  {
    id: 101,
    name: 'End Point',
    geom: poly([
      [74.7785, 13.3548],
      [74.7808, 13.3545],
      [74.7815, 13.356],
      [74.78, 13.3572],
      [74.7783, 13.3566],
      [74.7778, 13.3556],
    ]),
  },
  {
    id: 102,
    name: 'MIT Campus',
    geom: poly([
      [74.7885, 13.3475],
      [74.7945, 13.347],
      [74.7965, 13.3505],
      [74.794, 13.3535],
      [74.7895, 13.3525],
      [74.7878, 13.3498],
    ]),
  },
  {
    id: 103,
    name: 'KMC',
    geom: poly([
      [74.7815, 13.3508],
      [74.7855, 13.3505],
      [74.7868, 13.3528],
      [74.7848, 13.3545],
      [74.7818, 13.3538],
      [74.7808, 13.3522],
    ]),
  },
  {
    id: 104,
    name: 'Eeshwar Nagar',
    geom: poly([
      [74.7908, 13.3528],
      [74.7955, 13.3522],
      [74.7972, 13.3548],
      [74.795, 13.3568],
      [74.7912, 13.356],
      [74.79, 13.3542],
    ]),
  },
  {
    id: 105,
    name: 'Tiger Circle',
    geom: poly([
      [74.7868, 13.3538],
      [74.7895, 13.3535],
      [74.7905, 13.3552],
      [74.7888, 13.3562],
      [74.787, 13.3555],
    ]),
  },
  {
    id: 106,
    name: 'Marena',
    geom: poly([
      [74.7872, 13.3566],
      [74.7902, 13.3562],
      [74.7912, 13.3582],
      [74.7892, 13.3595],
      [74.787, 13.3585],
    ]),
  },
  {
    id: 107,
    name: 'Lake Park',
    geom: poly([
      [74.7888, 13.3592],
      [74.7912, 13.3588],
      [74.7922, 13.3606],
      [74.7905, 13.3618],
      [74.7886, 13.3608],
    ]),
  },
  {
    id: 108,
    name: 'Food Street',
    geom: poly([
      [74.784, 13.3538],
      [74.7862, 13.3536],
      [74.7868, 13.3552],
      [74.7852, 13.356],
      [74.7838, 13.355],
    ]),
  },
  {
    id: 109,
    name: 'Malpe Beach',
    geom: poly([
      [74.7052, 13.348],
      [74.7072, 13.3478],
      [74.708, 13.356],
      [74.7066, 13.3605],
      [74.705, 13.36],
      [74.7045, 13.352],
    ]),
  },
  {
    id: 110,
    name: 'Udupi Car Street',
    geom: poly([
      [74.7478, 13.3388],
      [74.7515, 13.3384],
      [74.7528, 13.3408],
      [74.7508, 13.3425],
      [74.7476, 13.3418],
      [74.7468, 13.34],
    ]),
  },
];

export const PREVIEW_MAP_CENTER: [number, number] = [74.7875, 13.3535];
export const PREVIEW_MAP_ZOOM = 14;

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

// "me" leads 2 regions today (End Point 101, Tiger Circle 105) → Profile "Leading 2 regions".
const TODAY: Record<number, PreviewOwner> = {
  101: owner(101, PREVIEW_USER_ID, 'Preview Runner', 420),
  102: owner(102, RIVALS.bex, 'Bex', 370),
  103: owner(103, RIVALS.cam, 'Cam', 280),
  104: owner(104, RIVALS.dee, 'Dee', 250),
  105: owner(105, PREVIEW_USER_ID, 'Preview Runner', 210),
  106: owner(106, RIVALS.eli, 'Eli', 180),
  107: owner(107, RIVALS.fin, 'Fin', 140),
  108: owner(108, RIVALS.bex, 'Bex', 300),
  109: owner(109, RIVALS.cam, 'Cam', 160),
  110: owner(110, RIVALS.eli, 'Eli', 120),
};

const YESTERDAY: Record<number, PreviewOwner> = {
  101: owner(101, RIVALS.bex, 'Bex', 390),
  102: owner(102, RIVALS.bex, 'Bex', 410),
  103: owner(103, PREVIEW_USER_ID, 'Preview Runner', 300),
  104: owner(104, RIVALS.dee, 'Dee', 250),
  105: owner(105, RIVALS.eli, 'Eli', 220),
  106: owner(106, RIVALS.fin, 'Fin', 190),
  107: owner(107, PREVIEW_USER_ID, 'Preview Runner', 160),
  108: owner(108, RIVALS.cam, 'Cam', 240),
  109: owner(109, RIVALS.eli, 'Eli', 175),
  110: owner(110, RIVALS.dee, 'Dee', 130),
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

// A pleasant looping route around End Point, Manipal for the simulate-run + summary card.
export const PREVIEW_RUN_COORDS: [number, number][] = Array.from({ length: 28 }, (_, i) => {
  const t = (i / 27) * Math.PI * 2;
  return [74.7796 + Math.cos(t) * 0.0014 + i * 0.000015, 13.3558 + Math.sin(t) * 0.001] as [
    number,
    number,
  ];
});

// ── marathons (BookMyShow demo data — real Indian events across cities) ────────
export const PREVIEW_MARATHONS: Marathon[] = [
  {
    id: 'mar-tmm',
    organizer_id: 'org-procam',
    title: 'Tata Mumbai Marathon',
    city: 'Mumbai',
    venue: 'CSMT',
    start_at: '2027-01-17T04:40:00Z',
    distances: [
      { label: 'Full', km: 42.2, price_inr: 2500 },
      { label: 'Half', km: 21.1, price_inr: 1800 },
      { label: '10K', km: 10, price_inr: 1000 },
    ],
    price_inr: 1000,
    capacity: 55000,
    banner_url: null,
    description: "India's largest marathon — a fast, iconic loop through south Mumbai.",
    status: 'published',
  },
  {
    id: 'mar-tcs10k',
    organizer_id: 'org-procam',
    title: 'TCS World 10K Bengaluru',
    city: 'Bengaluru',
    venue: 'Sree Kanteerava Stadium',
    start_at: '2027-05-16T02:30:00Z',
    distances: [
      { label: '10K', km: 10, price_inr: 1100 },
      { label: 'Open 5K', km: 5, price_inr: 700 },
    ],
    price_inr: 700,
    capacity: 28000,
    banner_url: null,
    description: 'The world’s richest 10K, through the heart of Bengaluru.',
    status: 'published',
  },
  {
    id: 'mar-adhm',
    organizer_id: 'org-procam',
    title: 'Vedanta Delhi Half Marathon',
    city: 'New Delhi',
    venue: 'Jawaharlal Nehru Stadium',
    start_at: '2026-10-18T03:00:00Z',
    distances: [
      { label: 'Half', km: 21.1, price_inr: 1600 },
      { label: '10K', km: 10, price_inr: 1000 },
    ],
    price_inr: 1000,
    capacity: 35000,
    banner_url: null,
    description: 'A flat, fast half marathon past Delhi’s landmarks.',
    status: 'published',
  },
  {
    id: 'mar-manipal',
    organizer_id: 'org-mahe',
    title: 'Manipal Marena Run',
    city: 'Manipal',
    venue: 'Marena, MAHE',
    start_at: '2026-12-06T01:30:00Z',
    distances: [
      { label: '10K', km: 10, price_inr: 500 },
      { label: '5K Fun', km: 5, price_inr: 300 },
    ],
    price_inr: 300,
    capacity: 3000,
    banner_url: null,
    description: 'Campus run around End Point and the lake — students & locals welcome.',
    status: 'published',
  },
  {
    id: 'mar-tmc',
    organizer_id: 'org-ttn',
    title: 'Kaveri Trail Marathon',
    city: 'Mysuru',
    venue: 'Ranganathittu',
    start_at: '2026-09-27T01:00:00Z',
    distances: [
      { label: 'Full', km: 42.2, price_inr: 1500 },
      { label: 'Half', km: 21.1, price_inr: 1200 },
    ],
    price_inr: 1200,
    capacity: 2000,
    banner_url: null,
    description: 'A scenic trail run along the Kaveri and a bird sanctuary.',
    status: 'published',
  },
];

const PREVIEW_REGISTRATIONS: Registration[] = [
  {
    id: 'reg-1',
    marathon_id: 'mar-manipal',
    ticket_type: '10K',
    amount_inr: 500,
    status: 'confirmed',
    created_at: daysAgo(3, 9, 0),
  },
];

// Mock run-density around the Manipal core for the heatmap demo.
export function previewHeatmap(): HeatCell[] {
  const centers: [number, number, number][] = [
    [74.7796, 13.3558, 9],
    [74.7885, 13.3547, 7],
    [74.7927, 13.351, 6],
    [74.784, 13.3525, 5],
    [74.786, 13.354, 4],
  ];
  const cells: HeatCell[] = [];
  for (const [lng, lat, w] of centers) {
    for (let i = 0; i < 8; i++) {
      cells.push({
        lng: lng + (Math.random() - 0.5) * 0.004,
        lat: lat + (Math.random() - 0.5) * 0.004,
        weight: Math.max(1, Math.round(w * Math.random())),
      });
    }
  }
  return cells;
}

export function previewMarathons(): Marathon[] {
  return PREVIEW_MARATHONS;
}
export function previewMarathon(id: string): Marathon | undefined {
  return PREVIEW_MARATHONS.find((m) => m.id === id);
}
export function previewRegistrations(): Registration[] {
  return PREVIEW_REGISTRATIONS;
}

export function previewRunParams() {
  const distanceM = 3120;
  return {
    distanceM,
    durationMs: 18 * 60_000 + 42_000,
    points: Math.floor(distanceM / 10),
    pointCount: PREVIEW_RUN_COORDS.length,
    coords: PREVIEW_RUN_COORDS,
    userId: PREVIEW_USER_ID,
    // The mock route loops around End Point (101), which "me" leads today.
    claimedRegions: ['End Point'],
  };
}
