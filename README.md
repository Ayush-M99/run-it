# Run-It

Territory-based running game. You run in real life → your distance inside each neighborhood polygon converts to points → at midnight the top scorer "wins" the region for that day. Built as a 5–10 day MVP to demo GPS tracking, real geospatial logic in PostGIS, realtime leaderboards, and a board-game map UI.

**Stack:** Expo dev-build · React Native (+ react-native-web) · Supabase (Postgres + PostGIS + pg_cron + Realtime) · **Leaflet / MapLibre + CARTO basemaps (no API key)** · Space Grotesk + Inter · expo-location (background) · TypeScript end-to-end.

**Dark, map-first UI — no map token.** The map is the hero: a real basemap with glossy colored pins for each region's leader. Web renders it with **Leaflet** + free **CARTO** raster tiles (`dark_all`); native uses **MapLibre** with the same CARTO tiles — both keyless, nothing secret in the repo, both behind one `<TerritoryMap>` component ([lib/ui/components/TerritoryMap.tsx](lib/ui/components/TerritoryMap.tsx) / `.web.tsx`). The theme is documented in [DESIGN.md](DESIGN.md).

**Try it in a browser, no setup.** `npm run web` → click **"Preview app UI"** on the sign-in screen for a fully clickable tour (map, run→summary, leaderboard, profile) backed by mock data — no backend or account required.

## Architecture

```
   ┌────────────────────────────────┐         ┌─────────────────────────────────────┐
   │  Expo dev-build (phone)        │         │  Supabase                           │
   │                                │         │                                     │
   │  ── lib ─────────────          │         │  Postgres + PostGIS:                │
   │  supabase.ts (client)          │         │   profiles, regions(geom Polygon),  │
   │  auth.tsx (provider)           │         │   runs, run_points(geom Point),     │
   │  location.ts (TaskManager BG)  │         │   region_scores, daily_…_winners    │
   │  runs.ts (upload + rpc)        │         │                                     │
   │  distance.ts (haversine UI)    │  https  │  RPC functions:                     │
   │  colors.ts (uid → HSL)         │ ───────►│   regions_as_geojson()              │
   │                                │         │   process_run(uuid)  ← line clip    │
   │  ── screens ────────           │         │   snapshot_daily_winners(date)      │
   │  SignIn  MapHome  Run          │         │                                     │
   │  Leaderboard  Profile          │         │  Realtime channel:                  │
   │                                │ ◄─────  │   region_scores changes → UI        │
   │  AsyncStorage:                 │  ws     │                                     │
   │   bg-buffer (crash safety)     │         │  pg_cron @ 00:05:                   │
   │   active-run                   │         │   snapshot_daily_winners()          │
   └────────────────────────────────┘         └─────────────────────────────────────┘
```

### Data flow — one run end-to-end

1. Tap **Start** → `expo-location.startLocationUpdatesAsync` registers the BG task.
2. Each fix is filtered (drop `accuracy > 50 m`, drop instantaneous speed > 20 km/h vs prior point) and appended to the AsyncStorage buffer; the UI polls the buffer every 1 s and redraws the polyline.
3. Tap **Stop** → bulk-insert one `runs` row + N `run_points` rows (chunked, 500/insert) → `supabase.rpc('process_run', { p_run_id })`.
4. `process_run` builds a `LINESTRING` from `run_points`, intersects against every region (`ST_Intersection`), measures each piece in meters (`ST_Length(geography)`), upserts `region_scores` for `current_date`.
5. Leaderboard screen subscribes to realtime changes on `region_scores` filtered by region+today.
6. Daily at 00:05 UTC, `pg_cron` runs `snapshot_daily_winners(current_date - 1)` which writes the top scorer per region into `daily_region_winners`.
7. The Map home screen colors each region by yesterday's winner (HSL hashed from their uuid) and outlines regions you won in gold.

### Anti-cheat

Two filters, applied client-side before a point ever enters the buffer: accuracy gate (≤ 50 m) and instantaneous speed gate (≤ 20 km/h vs the prior accepted point). Anything beyond this is out of scope for the MVP.

---

## Files

```
.
├── App.tsx                          nav + auth gate + web phone-frame
├── app.json                         Expo plugins (MapLibre, expo-location), BG-location permissions
├── eas.json                         dev / preview / prod build profiles
├── .env.example                     copy → .env, fill in values (Supabase only)
├── lib/
│   ├── supabase.ts                  client init (RN AsyncStorage persistence)
│   ├── auth.tsx                     AuthProvider + useAuth() (+ preview session)
│   ├── location.ts                  BG TaskManager + filters + AsyncStorage buffer
│   ├── runs.ts                      uploadRun() — insert + chunked points + rpc
│   ├── distance.ts                  haversine (UI live distance only)
│   ├── colors.ts                    stable per-user HSL/hex
│   ├── geo.ts                       bbox + point-in-polygon (region-entered toast)
│   ├── preview.ts                   mock data for the no-login browser tour
│   └── ui/
│       ├── tokens.ts · typography.ts · ThemeProvider.tsx   design system
│       ├── mapStyle.ts             OpenFreeMap style URL (keyless)
│       └── components/             Surface, PlayerToken, CoinRow, ScoreboardRow,
│                                   ChallengeCard, CountdownBadge, BebasNumber, Toast,
│                                   PrimaryButton, SecondaryButton,
│                                   TerritoryMap(.tsx native / .web.tsx maplibre-gl)
├── screens/
│   ├── SignIn.tsx                   email/password (+ "Preview app UI")
│   ├── MapHome.tsx                  territory map, regions colored by owner; tap → ChallengeCard
│   ├── Run.tsx                      Start/Stop, live polyline + distance + timer (web: geolocation)
│   ├── RunSummary.tsx               animated SVG route, count-up, coin row, share card
│   ├── Leaderboard.tsx              today's top 20 in a region, realtime
│   └── Profile.tsx                  totals + sign-out
├── supabase/
│   ├── schema.sql                   tables, indexes, RLS, signup trigger, insert_region helper
│   ├── functions.sql                regions_as_geojson, process_run, snapshot_daily_winners
│   └── cron.sql                     pg_cron schedule + one-time backfill
└── scripts/
    ├── fetch_regions.ts             OSM Overpass → data/regions.geojson
    ├── load_regions.ts              GeoJSON → regions table (service role)
    └── seed_fake_users.ts           8 fake users + 30 synthetic runs
```

---

## Quick start — local Supabase via Docker (no cloud account needed)

This is the fastest path to a populated, queryable backend on your own machine. Requires Docker Desktop running.

```bash
npm install
npx supabase start                                # boots Postgres+PostGIS+pg_cron+auth+realtime+studio in Docker
                                                  # (pulls ~2GB on first run)
npx supabase status                               # copy URL + publishable + secret keys
# write them into .env (see .env.example)

# Apply schema/functions/cron — already mirrored under supabase/migrations/, so:
npx supabase db reset --no-seed                   # OR pipe each *.sql via:  docker exec -i supabase_db_run_it psql -U postgres -d postgres < supabase/schema.sql

npm run regions:fetch -- "Manhattan"              # any city; falls back to community-board polygons
npm run regions:load                              # GeoJSON -> regions table
npm run seed                                      # 8 fake users, 80 random-walk runs, snapshot
npm run doctor                                    # confirms env + connectivity + RPCs
```

After this, Supabase Studio is at http://127.0.0.1:54323. The mobile app reads from `http://127.0.0.1:54321` — works on Android emulator if you replace `127.0.0.1` with `10.0.2.2`, and on a physical phone over the same Wi-Fi if you swap in your computer's LAN IP.

## Browser preview (zero setup)

```bash
npm install
npm run web                # opens http://localhost:19006
```

On the sign-in screen click **"Preview app UI"** — a fully clickable tour (territory map, run → animated summary, leaderboard, profile) driven by mock data in [lib/preview.ts](lib/preview.ts). No Supabase, no account, no map token. Great for a quick look or a portfolio screenshot. To exercise the **real** backend in the browser, start local Supabase (below) and create an account instead.

## Setup (one-time, before any `expo start`)

### 1. External accounts

**Maps** — none. Leaflet/MapLibre + CARTO basemaps are keyless; there is nothing to create, set, or keep secret. (CARTO's standard basemaps are free with attribution; for very high volume see [Self-hosting the basemap](#self-hosting-the-basemap).)

**Supabase** — https://supabase.com (free)

1. Create a project. Settings → API:
   - `Project URL` → `EXPO_PUBLIC_SUPABASE_URL`
   - `anon` public key → `EXPO_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (server scripts only — DO NOT ship in the app)
2. Database → Extensions → enable **postgis** and **pg_cron**.
3. SQL Editor → paste, in this order:
   1. [supabase/schema.sql](supabase/schema.sql)
   2. [supabase/functions.sql](supabase/functions.sql)
   3. [supabase/cron.sql](supabase/cron.sql)

If pg_cron isn't on your plan, skip `cron.sql` and run `select snapshot_daily_winners(current_date - 1);` manually each day, or wrap it in a Supabase Edge Function on a daily cron.

**EAS** (Expo build service)

```bash
npm i -g eas-cli
eas login        # sign up at expo.dev if needed
eas init         # links the project
```

### 2. Configure local env

```bash
cp .env.example .env
# edit .env and paste Supabase URL + anon + service_role  (no map token — maps are keyless)
```

Also paste the same Supabase URL + anon key into `app.json` → `extra` (so they're available at runtime via `Constants.expoConfig.extra`).

### 3. Seed your city's regions

```bash
npx tsx scripts/fetch_regions.ts "Bengaluru"      # or your city / district
npx tsx scripts/load_regions.ts                   # loads data/regions.geojson into Supabase
```

### 4. Seed fake demo users (so leaderboards aren't empty)

```bash
npx tsx scripts/seed_fake_users.ts
```

### 5. Build the dev client and install on a phone

```bash
eas build --profile development --platform android
# wait ~15 min queue + ~10 min build, download APK, install on phone
npx expo start --dev-client
# scan the QR with the dev-build app
```

A dev build is required because the native deps (MapLibre, reanimated, svg, view-shot, expo-font/location) aren't in Expo Go. No build secrets are needed — the map is keyless, so there is **no** `RNMAPBOX_MAPS_DOWNLOAD_TOKEN` / EAS secret step. iOS works too — same `--platform ios` — but Android is the simpler permission story for demo purposes.

Background GPS, the foreground-service notification, and the share-sheet are device-only; in the browser the Run tab uses `navigator.geolocation` (foreground) and the preview tour simulates a run.

### Self-hosting the basemap

The basemap tiles come from [CARTO](https://carto.com/basemaps) (`dark_all` / `voyager`), set in [lib/ui/mapStyle.ts](lib/ui/mapStyle.ts). They're free with attribution and need no key. For very high volume, swap `CARTO_DARK_TILES` for another `{z}/{x}/{y}` raster source — [OpenFreeMap](https://openfreemap.org), a self-hosted tileserver, or a MapTiler key-scoped URL. One constant, one swap; the rest of the app is unchanged.

---

## Verification

Automated checks:

```bash
npm run typecheck
npm run lint
npm run format:check
npm run test:unit

# Optional locally; CI always runs it against a PostGIS service container.
TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/postgres npm run test:integration

npm run check
```

`npm run test:integration` is skipped when `TEST_DATABASE_URL` is not set. Point it at a **disposable** Postgres+PostGIS database — the test drops and rebuilds the schema, so never point it at your dev stack. A throwaway container mirrors CI:

```bash
docker run -d --name runit-test-pg -e POSTGRES_PASSWORD=postgres -p 54399:5432 postgis/postgis:17-3.5
TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54399/postgres npm run test:integration
docker rm -f runit-test-pg
```

Browser (no device, no account):

0. `npm run web` → **"Preview app UI"** → click through Map → Run → **Simulate run** → summary → Profile → tap a region → leaderboard. Every screen reachable, no dead buttons.

On a device / real backend:

1. Open the app → sign up → drop into the Map tab → see real neighborhood polygons drawn on the keyless MapLibre basemap.
2. Switch to the Run tab → grant **Always** location → tap **Start** → walk a short loop → tap **Stop**.
3. The post-run summary shows distance, points, duration, and GPS points. Switch to Map → tap the region you ran in → see your row at the top of today's leaderboard.
4. Re-run the seed script (or run with a second account) → leaderboard reranks live via realtime.
5. Run `select * from daily_region_winners order by date desc limit 5;` in Supabase → see the snapshot rows.

---

## Known sharp edges

- **iOS background `Always` permission** requires a two-step prompt (`WhenInUse` first, then re-prompt). `lib/location.ts → ensurePermissions()` requests foreground first and only re-prompts for background when it isn't already granted; if iOS still denies, demo on Android.
- **Overpass `name=` matching** is exact. If your city has no admin-level-8/9/10 boundaries with that exact name, edit the query in `scripts/fetch_regions.ts` (try `name:en`, or a parent area).
- **`pg_cron` is not on every Supabase plan**. Fallback: invoke `snapshot_daily_winners` from a Supabase Edge Function scheduled with cron-job.org, or just call the function manually before recording demo videos.
- **Random-walk seed runs** can occasionally produce paths that hug a polygon edge tightly; if `process_run` returns 0 distance for a region, re-roll.
