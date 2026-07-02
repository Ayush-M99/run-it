// Shared domain types — the app-facing shapes returned by lib/api/*, derived
// from the DB types where possible. Screens and the preview layer import these
// instead of redefining row shapes locally.

// A region with its parsed polygon (regions_as_geojson → JSON.parse(geojson)).
export type Region = { id: number; name: string; geom: GeoJSON.Polygon };

// Who leads / owns a region (current_region_leaders or daily_region_winners),
// optionally enriched with the owner's display name.
export type TerritoryOwner = {
  region_id: number;
  user_id: string;
  points: number;
  distance_m?: number;
  display_name?: string;
};

// One row in a region's daily leaderboard.
export type LeaderboardRow = {
  user_id: string;
  display_name: string;
  points: number;
  distance_m: number;
};

// Profile screen aggregates.
export type ProfileStats = {
  displayName: string;
  totalRuns: number;
  totalDistanceM: number;
  regionsWon: number;
  regionsLeadingToday: number;
};

export type RecentRun = { id: string; started_at: string; distance_m: number };

// ── marathon marketplace ──────────────────────────────────────────────────────
export type MarathonDistance = { label: string; km: number; price_inr: number };

export type Marathon = {
  id: string;
  organizer_id: string;
  title: string;
  city: string;
  venue: string | null;
  start_at: string;
  distances: MarathonDistance[];
  price_inr: number;
  capacity: number | null;
  banner_url: string | null;
  description: string | null;
  status: string;
};

export type Registration = {
  id: string;
  marathon_id: string;
  ticket_type: string;
  amount_inr: number;
  status: string;
  created_at: string;
};

// Coarse run-density cell for the heatmap.
export type HeatCell = { lng: number; lat: number; weight: number };
