# Miles — Architecture

Miles is an Expo/React Native app (iOS · Android · web) on a Supabase (Postgres + PostGIS +
Realtime + Edge Functions) backend. Two products share one map + identity: a **territory
running game** and a **marathon marketplace**.

## System overview

```
┌──────────────────────────────────────────┐        ┌──────────────────────────────────────────┐
│  Client — Expo / React Native (+ web)      │        │  Supabase                                  │
│                                            │        │                                            │
│  screens/  MapHome Run RunSummary          │        │  Postgres + PostGIS:                        │
│            Leaderboard Profile SignIn      │        │   profiles(role,marker_color) regions(geom)│
│            Marathons MarathonDetail        │        │   runs run_points(geom) region_scores      │
│            OrganizerConsole                │  https │   daily_region_winners                      │
│                                            │ ─────► │   organizers marathons registrations       │
│  lib/api/*      ── the only Supabase seam  │        │   payments                                 │
│  lib/hooks/     queries (React Query),     │        │                                            │
│                 useSupabaseChannel,        │        │  RPCs: regions_as_geojson process_run      │
│                 usePresence                │        │   current_region_leaders                   │
│  lib/ui/        tokens + primitives +      │        │   snapshot_daily_winners run_heatmap       │
│                 TerritoryMap(.tsx/.web)    │  ws    │                                            │
│  AsyncStorage:  session, bg-run buffer     │ ◄────► │  Realtime: region_scores + presence        │
│                                            │        │  Edge Fns (Deno): razorpay-order /         │
│  MapLibre (native) / Leaflet (web)         │        │   razorpay-webhook / snapshot-winners      │
│  + CARTO tiles + OpenMapTiles glyphs       │        │  pg_cron @00:05 (or edge fallback)         │
└──────────────────────────────────────────┘        └──────────────────────────────────────────┘
                    │                                            ▲
                    └── Razorpay Checkout (only if payments on) ─┘  (webhook → confirm)
```

## Layers (client)

- **Screens** — pure view + interaction; never import `supabase` directly.
- **`lib/api/*`** — the single typed seam to Supabase and the single `isPreview` branch
  (regions, leaderboard, profile, marathons, payments, heatmap, runs).
- **`lib/hooks/`** — `queries.ts` (TanStack Query: caching, dedup, one fetch shared across
  screens), `useSupabaseChannel` (auto-cleanup realtime), `usePresence` (opt-in coarse presence).
- **`lib/ui/`** — design tokens + primitives (`Text/Box/Row/Badge/DataState/StatusChip/Stat/
CloseButton/TextField/Skeleton/ClaimBanner`) + one `<TerritoryMap>` API with native
  (MapLibre) and web (`.web.tsx`, Leaflet) implementations.
- **`lib/database.types.ts`** — hand-authored `Database` type threaded into `createClient<Database>`
  so every `.from()`/`.rpc()` is typed at the boundary.

## The run pipeline (game core)

```
Start ─► expo-location bg task ─► filter (accuracy ≤50m, speed ≤20km/h)
      ─► AsyncStorage buffer (crash-safe) ─► live polyline + HUD + region-entered toast
Stop  ─► uploadRun(): insert runs row + run_points (chunked, EWKT geom)
      ─► rpc process_run(run_id):  LINESTRING ∩ region polygons (ST_Intersection),
                                   ST_Length(geography) → points (1pt/10m),
                                   upsert region_scores(date), mark processed_at
      ─► claimedRegions = entered ∩ current_region_leaders where you're #1
      ─► RunSummary: hero distance + Stat row + animated route + coins + "You took X" banner
Realtime ─► region_scores change → invalidate leaderboard/map-leader queries (live re-rank)
Midnight ─► pg_cron (or edge) snapshot_daily_winners(yesterday) → immutable daily_region_winners
Map      ─► regions colored by owner (userColorHex), gold ring for yours, "captured by" label,
            live-leader pulse; tap → ChallengeCard → Leaderboard
```

Tie-break is identical in `current_region_leaders` and `snapshot_daily_winners`
(`points desc, distance_m desc, user_id`) so the day's live leader == the recorded winner.

## Presence ("runners nearby")

Opt-in per run. Client `channel.track({ cell })` every ~10 s with location rounded to a ~110 m
grid — never exact, never stored (ephemeral presence state). `usePresence` derives nearby / online
counts; the top-center `StatusChip` cross-fades "X nearby" ↔ "You are Y km from capturing …".
Privacy by design; disabled in preview.

## Marketplace + payment flow

```
Marathons (any city, filter) ─► MarathonDetail (pick distance)
   └─ payments OFF → createRegistration(status:confirmed)  [free RSVP]
   └─ payments ON  → createRegistration(pending)
                     → Edge razorpay-order (secret side) → Razorpay Checkout
                     → Edge razorpay-webhook (verify HMAC, idempotent)
                        → payments.captured + registrations.confirmed
Organizer: profiles.role + organizers.verified gate → OrganizerConsole → create marathon
```

## Security / RLS model

- `runs`/`run_points`: owner-only (auth.uid()).
- `regions`/`region_scores`/`daily_region_winners`/`marathons(published)`: world-readable;
  scores/winners written server-side (SECURITY DEFINER RPC / service role) only.
- `registrations`: runner sees own; owning organizer sees their marathon’s; insert own.
- `payments`: read own via registration; **writes server-only** (no insert/update policy → Edge
  Function w/ service role).
- `marathons` insert restricted to **verified** organizers.
- **PII** (contact/emergency) columns are `bytea`, encrypted with `pgcrypto pgp_sym_encrypt` using a
  Supabase Vault key — decrypt only server-side.
- No secret in the client; anon key is public by design; service role + Razorpay keys live only in
  Edge Function secrets.

## Cross-platform map

One `<TerritoryMap>` prop API; `TerritoryMap.tsx` (MapLibre, native) and `TerritoryMap.web.tsx`
(Leaflet, web) share a token-driven view model: owner-colored region fills, glossy teardrop leader
pins (contact shadow, gold "mine" ring, live pulse), capture labels, run polyline, and a coarse
heat layer (`run_heatmap`). Colors come from palette tokens; both themes (Aurora Night / Voyager).

## Free-tier data flow

All reads cached/deduped by React Query; regions fetched once; realtime invalidates instead of
polling; presence coarse + throttled; egress dominated by small JSON. Fits Supabase free tier for
~500 users (see [TECHSTACK.md](TECHSTACK.md) for limits and the realtime-peak caveat).
