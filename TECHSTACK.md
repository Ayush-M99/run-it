# Miles — Tech Stack (every service, API, webhook, fetch)

Complete inventory of everything Miles talks to or depends on: purpose, provider/URL,
**free vs paid**, limits at ~500 users, and a free alternative where anything costs money.

**Bottom line:** the app runs on **100% free tiers**. The only service that can ever cost
money is the **payment gateway (Razorpay)** — and only a per-transaction fee on _real_ money,
never a subscription. Payments ship **OFF by default** (`EXPO_PUBLIC_PAYMENTS_ENABLED=false`),
so out of the box there are **zero paid dependencies**.

---

## 1. Client (device / web) — all free, MIT/BSD

| Package                                                                         | Role                                                            | License / cost |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------- |
| `expo` ~54 + `react-native` 0.81 + `react` 19                                   | App runtime (iOS/Android/web)                                   | Free (MIT)     |
| `react-native-web` + `react-dom`                                                | Web build                                                       | Free (MIT)     |
| `@react-navigation/*` (native-stack, bottom-tabs)                               | Navigation                                                      | Free (MIT)     |
| `@tanstack/react-query`                                                         | Server-state cache/dedup                                        | Free (MIT)     |
| `@maplibre/maplibre-react-native`, `maplibre-gl`                                | Native map renderer                                             | Free (BSD)     |
| `leaflet`                                                                       | Web map renderer                                                | Free (BSD)     |
| `react-native-reanimated`, `-gesture-handler`, `-screens`, `-safe-area-context` | Animation / gestures / nav / notch                              | Free (MIT)     |
| `react-native-svg`                                                              | Animated route line                                             | Free (MIT)     |
| `react-native-view-shot` + `expo-sharing`                                       | Share card capture + share sheet                                | Free (MIT)     |
| `expo-location` + `expo-task-manager`                                           | GPS + background run tracking                                   | Free (MIT)     |
| `expo-font`, `-constants`, `-status-bar`, `-dev-client`                         | Fonts / config / status bar / dev build                         | Free (MIT)     |
| `@react-native-async-storage/async-storage`                                     | Session + run-buffer persistence                                | Free (MIT)     |
| `@expo/vector-icons`                                                            | Icon set (Ionicons, MaterialCommunityIcons) — bundled with Expo | Free (MIT)     |
| `react-native-url-polyfill`                                                     | `URL` for supabase-js on RN                                     | Free (MIT)     |

No paid/keyed client dependency. No commercial SDK.

## 2. Fonts — self-hosted, free

Bundled TTFs in `assets/fonts/` loaded by `expo-font` ([lib/ui/fonts.ts](lib/ui/fonts.ts)):
**Space Grotesk** (SIL OFL), **Inter** (SIL OFL), **Bebas Neue** (SIL OFL). No Google Fonts CDN
call at runtime → works offline, no network cost. (The Claude-Design preview cards in
`design/claude-design/` do use the Google Fonts CDN, but those are documentation artifacts, not
the app.)

## 3. Supabase — free tier covers ~500 users

One provider for auth, database, geospatial, realtime, edge functions, cron. Client init:
[lib/supabase.ts](lib/supabase.ts) (`createClient<Database>`), keys from `EXPO_PUBLIC_SUPABASE_URL` /
`EXPO_PUBLIC_SUPABASE_ANON_KEY`.

| Capability                             | Used for                                                | Free-tier limit                              | ~500-user estimate       |
| -------------------------------------- | ------------------------------------------------------- | -------------------------------------------- | ------------------------ |
| Postgres + **PostGIS**                 | regions, runs, run_points, scores, winners, marketplace | 500 MB DB                                    | ~50–100 MB               |
| Auth (email + Google OAuth)            | sign-in                                                 | 50,000 MAU, 1 social provider                | ~500 MAU                 |
| Realtime (postgres_changes + presence) | live leaderboard + "runners nearby"                     | ~100–200 concurrent                          | 50–80 (peak) — **watch** |
| Edge Functions (Deno)                  | Razorpay order/webhook, winners snapshot                | 500K invocations/mo                          | ~15K/mo                  |
| `pg_cron`                              | midnight winner snapshot                                | May not be on free plan → **fallback below** | 1 job/day                |
| Egress                                 | GeoJSON, leaderboard, presence                          | 2 GB/mo                                      | ~100–200 MB/mo           |

**pg_cron fallback:** if the free plan lacks `pg_cron`, schedule the `snapshot-winners` Edge
Function via any free cron (e.g. cron-job.org, GitHub Actions schedule) — the function already
exists ([supabase/functions/snapshot-winners](supabase/functions/snapshot-winners/index.ts)).

**Realtime headroom:** presence is opt-in, coarse (~110 m grid), throttled ~10 s, ephemeral
([lib/hooks/usePresence.ts](lib/hooks/usePresence.ts)). If concurrent peaks approach 100, raise the
throttle or shard channels. Upgrade path (only if you outgrow free): Supabase Pro $25/mo.

### 3a. Database RPCs (Postgres functions) the client calls

`regions_as_geojson()` · `current_region_leaders(date)` · `process_run(uuid)` ·
`snapshot_daily_winners(date)` · `insert_region(name, geojson)` (scripts only) ·
`run_heatmap(minLng,minLat,maxLng,maxLat)`. Defined in
[supabase/migrations](supabase/migrations/), typed in [lib/database.types.ts](lib/database.types.ts).

### 3b. Table reads/writes (via `lib/api/*`, RLS-guarded)

`profiles`, `regions`, `runs`, `run_points`, `region_scores`, `daily_region_winners`,
`organizers`, `marathons`, `registrations`, `payments`. Every access goes through the typed
service layer ([lib/api/](lib/api/)); no screen imports the client directly.

### 3c. Realtime channels

- `region_scores` postgres_changes → invalidates leaderboard / map-leader queries
  ([lib/hooks/useSupabaseChannel.ts](lib/hooks/useSupabaseChannel.ts)).
- `presence:runners` presence channel → nearby-runner counts.

## 4. Maps & tiles — free with attribution

| Asset                                            | URL                                                      | Cost                                                   |
| ------------------------------------------------ | -------------------------------------------------------- | ------------------------------------------------------ |
| CARTO basemap (dark `dark_all`, light `voyager`) | `https://{s}.basemaps.cartocdn.com/...`                  | **Free** with "© OpenStreetMap © CARTO" (shown on map) |
| OpenMapTiles glyphs (native text labels)         | `https://fonts.openmaptiles.org/{fontstack}/{range}.pbf` | **Free** community CDN                                 |

Config: [lib/ui/mapStyle.ts](lib/ui/mapStyle.ts). No Mapbox token, no API key, nothing secret.
**Alternative** (only for very high volume): self-host tiles via OpenFreeMap or a MapTiler
key-scoped URL — one constant to swap.

## 5. OSM Overpass — free, one-time setup only

[scripts/fetch_regions.ts](scripts/fetch_regions.ts) queries `https://overpass-api.de/api/interpreter`
to turn a city name into neighborhood polygons (`data/*.geojson`). Public API, no key, run once at
setup. Manipal regions are pre-authored in [data/regions.manipal.geojson](data/regions.manipal.geojson).

## 6. Google OAuth — free

`supabase.auth.signInWithOAuth({ provider: 'google' })` ([lib/auth.tsx](lib/auth.tsx)); Supabase’s
free tier includes one social provider. You create a free Google Cloud OAuth client and paste the
id/secret into Supabase Auth. No cost.

## 7. Payments — Razorpay (the only thing that can cost money)

Off by default. When enabled (`EXPO_PUBLIC_PAYMENTS_ENABLED=true` + keys), the flow is:

1. Client → Edge Function **`razorpay-order`** ([supabase/functions/razorpay-order](supabase/functions/razorpay-order/index.ts)):
   verifies the caller owns the registration, calls `POST https://api.razorpay.com/v1/orders`
   with the **secret key** (server-side only), upserts a `payments` row.
2. Client opens Razorpay Checkout (web `checkout.js`; native would use `react-native-razorpay`).
3. Razorpay → **webhook** `razorpay-webhook`
   ([supabase/functions/razorpay-webhook](supabase/functions/razorpay-webhook/index.ts)): verifies the
   `x-razorpay-signature` HMAC, idempotently marks the payment `captured` and the registration
   `confirmed`.

**Cost:** ~2% per successful transaction; **no monthly/subscription fee**; test mode is free.
**Why not a "free" gateway:** none exists — Stripe (2.9%+₹/$), PayPal, Cashfree, PhonePe all charge
per transaction (moving real money has an interchange cost). Razorpay is the lowest-friction for
India (UPI/cards). **Free alternative now:** keep payments OFF → registration is a **free RSVP**
([screens/MarathonDetail.tsx](screens/MarathonDetail.tsx) + [lib/config.ts](lib/config.ts)); switch on
gateways later without code changes.

**Secrets (never in the client):** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`,
`RAZORPAY_WEBHOOK_SECRET`, plus `SUPABASE_URL`/`SUPABASE_ANON_KEY`/`SUPABASE_SERVICE_ROLE_KEY` — set
via `supabase secrets set`.

## 8. Edge Function module CDN — free

Edge Functions import `@supabase/supabase-js` from `https://esm.sh/@supabase/supabase-js@2` (Deno).
`esm.sh` is a free open-source CDN.

## 9. Build & distribution — free tier + one-time build cost

- **EAS Build** (`eas build`): free tier = 1 concurrent build/limited monthly minutes; heavy use is
  paid per-minute. Budget a one-time ~$0 (free queue) to modest cost for store builds. Not runtime.
- **EAS Hosting / static web export**: free tier hosts the web build.
- Local/dev: `npm run web` (Metro) and Expo dev-client are free.

---

## Secrets & env (all free to obtain)

`.env` (see `.env.example`): `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY` (scripts/edge only), `EXPO_PUBLIC_PAYMENTS_ENABLED` (default false).
Edge secrets (Supabase): the Razorpay trio above. **No secret is bundled in the app**; `.env` and
`.claude/` are git-ignored.

## Free-tier verdict

| Layer                    | Free?      | Note                                                    |
| ------------------------ | ---------- | ------------------------------------------------------- |
| App code + icons + fonts | ✅         | MIT/BSD/OFL, self-hosted                                |
| Maps + glyphs            | ✅         | CARTO + OpenMapTiles, attribution only                  |
| Supabase (all)           | ✅         | free tier fits ~500 users; watch realtime peak          |
| Google OAuth             | ✅         | free                                                    |
| Payments                 | ✅ _(off)_ | Razorpay per-txn only when enabled; free RSVP otherwise |
| EAS builds               | ⚠️         | free queue; per-minute if heavy — one-time, not runtime |
