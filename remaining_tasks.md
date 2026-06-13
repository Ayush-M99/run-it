# Run-It — Remaining Tasks

Status as of 2026-06-13. TypeScript + lint + format clean; 9 unit + 1 integration test pass. Backend fully connected (verified below). Map stack migrated to **MapLibre + OpenFreeMap (keyless)**; both the no-login browser preview and the real signed-in path verified end-to-end in Chrome.

**This session (June 13):**

- Replaced Mapbox (`@rnmapbox/maps`) with **MapLibre + OpenFreeMap** — no API key anywhere. New `<TerritoryMap>` (native `TerritoryMap.tsx` + web `TerritoryMap.web.tsx` via `maplibre-gl`), `lib/ui/mapStyle.ts`.
- Unified web + native navigation (removed the bespoke `WebPreviewShell`); added a centred phone-frame on web.
- `lib/preview.ts` mock-data layer → the "Preview app UI" tour is fully clickable with no empty/dead screens.
- Web GPS (`navigator.geolocation`) for real web sessions + a "Simulate run" for the preview tour; `RunSummary` now uses the keyless animated SVG route (Mapbox snapshot removed).
- Fixed ChallengeCard "claimed" logic + resolved owner display names (the `current_region_leaders` RPC returns no name).
- Re-seeded so today/yesterday have data; stripped all Mapbox token plumbing from `app.json` / `eas.json` / `.env` / `doctor`.

---

## Backend / Database Integration Status

| Check                                       | Result                                             |
| ------------------------------------------- | -------------------------------------------------- |
| Supabase reachable                          | ✅ (doctor: all 6 checks pass)                     |
| `regions_as_geojson()`                      | ✅ 22 rows                                         |
| `current_region_leaders()`                  | ✅ 16 leaders today                                |
| `snapshot_daily_winners()`                  | ✅ 15 winners yesterday                            |
| `process_run()`                             | ✅                                                 |
| `insert_region()`                           | ✅ (service role only)                             |
| TABLE regions                               | ✅ 22 rows                                         |
| TABLE runs                                  | ✅ 160 rows                                        |
| TABLE run_points                            | ✅ 12 800 rows                                     |
| TABLE region_scores                         | ✅ 241 rows                                        |
| TABLE daily_region_winners                  | ✅ 35 rows                                         |
| TABLE profiles                              | ✅ 13 rows                                         |
| JOIN region_scores + profiles (Leaderboard) | ✅ verified (real leaderboard rendered in browser) |
| JOIN daily_region_winners (Map)             | ✅                                                 |
| Realtime channel (region_scores)            | ✅ (wired in Leaderboard + MapHome)                |
| Auth sign-up → session → map (web)          | ✅ verified end-to-end in Chrome                   |

**Two integration bugs fixed during this audit:**

1. `current_region_leaders` RPC existed in `functions.sql` but was never applied to the local Supabase instance → applied via `docker exec`.
2. `profiles!inner` join in Leaderboard was failing — no FK between `region_scores` and `profiles` → added `region_scores_profile_fkey` and `daily_region_winners_profile_fkey` to DB, `schema.sql`, and migration file.

**For cloud Supabase deployment:** re-run `supabase/schema.sql` + `supabase/functions.sql` via SQL editor, or run `supabase db push` if linked.

---

## Must-Do Before First Real Device Run

### 1. ~~Mapbox token~~ — DONE / not needed ✅

Maps are now MapLibre + OpenFreeMap (keyless). There is no map token to create or set, and nothing secret in the repo. The map works in the browser and on device with zero accounts.

### 2. EAS dev build (only blocker for a physical device)

Native deps (`@maplibre/maplibre-react-native`, `react-native-reanimated`, `react-native-svg`, `react-native-view-shot`, `expo-font`, `expo-location`) aren't in Expo Go, so a dev client build is required. **No EAS secret / download token step** — the map is keyless.

```bash
eas build --profile development --platform android
# wait ~15 min, download APK, install on phone
npx expo start --dev-client
```

Metro hot-reload won't pick up native deps — a full rebuild is required. (Not needed just to demo: `npm run web` runs the whole UI in a browser.)

### 3. ~~Custom Mapbox parchment style~~ — superseded ✅

The OpenFreeMap `liberty` style is the basemap (set in `lib/ui/mapStyle.ts`). To restyle, swap that one URL for any MapLibre style or a self-hosted OpenFreeMap endpoint — see README → "Self-hosting the basemap".

---

## Should-Do (Quality / Completeness)

### 4. Unit tests (vitest) ✅

All three test files written and passing (9 tests):

- `tests/unit/distance.test.ts` — haversine, pathDistanceMeters
- `tests/unit/colors.test.ts` — determinism, valid hex output
- `tests/unit/geo.test.ts` — bbox, pointInPolygon, randomWalk
- `tests/integration/process-run.sql.test.ts` — PostGIS integration (runs in CI with real DB)
- `vitest.config.ts` added

### 5. GitHub Actions CI ✅

`.github/workflows/ci.yml` — runs typecheck, lint, format:check, unit tests, integration tests against PostGIS Docker service.

### 6. ESLint config ✅

`eslint.config.mjs` — typescript-eslint + react-hooks plugin + no-unused-vars.

### 7. Leaderboard `any` cast ✅

`screens/Leaderboard.tsx` — `r: any` replaced with typed `RawRow` interface (cast through `unknown` since Supabase client without generated types infers the join shape differently than PostgREST actually returns).

---

## Nice-to-Have (Polish / Post-MVP)

### 8. On-map PlayerToken overlays

Deferred. Would show the leading player's token at each region centroid on the MapHome map. Recommended approach: a MapLibre `SymbolLayer` (native) / a `symbol` layer or HTML `Marker`s (web) driven by a centroid FeatureCollection. Don't use absolute-positioned `View` overlays over the map — they don't track camera movement.

### 9. Supabase generated types

```bash
npx supabase gen types typescript --local > lib/database.types.ts
```

Eliminates `any` casts in Leaderboard, Profile, MapHome data fetches.

### 10. pg_cron fallback for cloud Supabase

`pg_cron` is not available on all Supabase plans. If not available:

- Create `supabase/functions/snapshot-winners/index.ts` (Deno Edge Function — already exists in repo)
- Schedule it daily via [cron-job.org](https://cron-job.org) or Supabase's built-in Edge Function cron
- OR call `snapshot_daily_winners(current_date - 1)` manually before demo

### 11. iOS background location two-step prompt ✅

`lib/location.ts → ensurePermissions()` — now checks `getBackgroundPermissionsAsync()` before re-prompting (short-circuits if already granted), and explicitly requests foreground before background on every call so iOS shows the correct upgrade flow.

### 12. Crash-recovery on app cold-start

`lib/location.ts` saves the active-run marker to AsyncStorage. On cold-start, `Run.tsx` calls `recoverActiveRun()` and resumes the timer. However, the map polyline is lost (buffer is read but the live hook starts fresh). Consider saving the point buffer too and rehydrating `useLiveRun` state on recovery.

### 13. Doctor script ✅

`scripts/doctor.ts` — checks Supabase env + reachability + `regions_as_geojson` + `current_region_leaders`. No Mapbox/token checks (maps are keyless), so it passes in CI with no extra config.

### 14. Share card — keyless route render ✅

`screens/RunSummary.tsx` — the share/summary card draws the run as an animated SVG `Polyline` on a parchment card (no map snapshot, no token). Share uses `expo-sharing` on device and a PNG download on web (`view-shot` capture).

### 15. Region-entered toast bounding-box pre-filter ✅

`screens/Run.tsx` — each region row now stores a pre-computed `bb` (from `bbox()` at load time). On every GPS point, a cheap min/max check skips the ray-cast for regions whose bounding box doesn't contain the point. Scales to 100+ regions with negligible overhead.

---

## Done (reference)

| Item                                                                                                                                               | Status |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Expo dev-build + EAS config                                                                                                                        | ✅     |
| Supabase schema (6 tables + RLS + trigger)                                                                                                         | ✅     |
| PostGIS functions (process_run, snapshot_daily_winners, current_region_leaders, regions_as_geojson)                                                | ✅     |
| pg_cron schedule                                                                                                                                   | ✅     |
| BG GPS (TaskManager + foreground service notification)                                                                                             | ✅     |
| Anti-cheat filters (accuracy ≤ 50m, speed ≤ 20 km/h)                                                                                               | ✅     |
| AsyncStorage crash buffer                                                                                                                          | ✅     |
| Run upload (chunked 500/insert + process_run RPC)                                                                                                  | ✅     |
| OSM region fetch + load scripts                                                                                                                    | ✅     |
| Seed script (80 runs, 8 users, snapshot)                                                                                                           | ✅     |
| Doctor script                                                                                                                                      | ✅     |
| lib/geo.ts (pointInPolygon, bbox, randomWalk)                                                                                                      | ✅     |
| lib/ui theme system (tokens, typography, ThemeProvider)                                                                                            | ✅     |
| 10 UI primitives (Surface, PlayerToken, CoinRow, ChallengeCard, CountdownBadge, BebasNumber, ScoreboardRow, PrimaryButton, SecondaryButton, Toast) | ✅     |
| Fonts: Bebas Neue + Inter                                                                                                                          | ✅     |
| MapHome — parchment theme, Today/Yesterday toggle, ChallengeCard popup                                                                             | ✅     |
| Run — parchment HUD, per-user polyline color, region-entered toast                                                                                 | ✅     |
| RunSummary — keyless animated SVG route draw, count-up, coin pop-in, share card                                                                    | ✅     |
| Map stack — MapLibre + OpenFreeMap (keyless), `<TerritoryMap>` native + web                                                                        | ✅     |
| Web browser preview — fully clickable mock tour + real signed-in path                                                                              | ✅     |
| Leaderboard — ScoreboardRow, CountdownBadge, realtime flash                                                                                        | ✅     |
| Profile — parchment chrome, Bebas stats                                                                                                            | ✅     |
| SignIn — parchment background, Bebas wordmark                                                                                                      | ✅     |
| TypeScript clean (0 errors)                                                                                                                        | ✅     |
| FK region_scores → profiles (Leaderboard join)                                                                                                     | ✅     |
| FK daily_region_winners → profiles                                                                                                                 | ✅     |
| current_region_leaders RPC deployed to local DB                                                                                                    | ✅     |
