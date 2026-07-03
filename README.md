# Miles

**Run to own the map. Race the city.** Miles turns your city into a competitive board: run real
distance inside neighborhood polygons → your distance becomes points → the top scorer at midnight
**captures** the region for the day. Plus a **marathon marketplace** — discover and register for
races in any city (a "BookMyShow for marathons"). Built with Expo + Supabase, **map-first dark UI**,
runs on **100% free tiers**.

> Name: **Miles** (the "s" carries the rose accent). Alternatives considered — _Turf_, _Milestone_,
> _Stride_. Package id `com.miles.app`.

**Stack:** Expo · React Native (+ react-native-web) · Supabase (Postgres + PostGIS + pg_cron +
Realtime + Edge Functions) · Leaflet / MapLibre + CARTO basemaps (no key) · Space Grotesk + Inter ·
`@expo/vector-icons` · TanStack Query · TypeScript end-to-end. Every dependency and its cost:
[TECHSTACK.md](TECHSTACK.md).

## Try it in a browser, no setup

```bash
npm install
npm run web        # http://localhost:8081 → click "Preview app UI"
```

A fully clickable tour on **Manipal** mock data — map with captured regions + live-leader pins, a
simulated run → "You took End Point" summary, the marathon marketplace, host console, and profile.
No backend, no account, no keys.

## Features

- **Territory map** — real CARTO basemap, uneven Manipal regions, owner-colored fills, glossy
  teardrop leader pins (contact shadow, gold "you own it" ring, live pulse), "captured by" labels,
  and a run **heatmap** toggle.
- **Run** — background GPS (filtered), live polyline in a formal single color, HUD, region-entered
  toasts, a top-center status chip that cross-fades **"X runners nearby"** ↔ **"You are Y km from
  capturing …"**, opt-in coarse **live presence**.
- **Run Summary** — count-up hero distance, Time · Points · GPS, animated route, coin row, share
  card, and the **"You took {region}"** ownership banner.
- **Leaderboard** — today's top runners per region, realtime re-rank, gold "You" highlight,
  countdown to the daily reset.
- **Marathons** — browse races in any city (filters), detail + distance/price picker, **free RSVP**
  by default (payments off) or Razorpay checkout when enabled; **verified-organizer** host console.
- **Profile** — stats, "regions leading", recent runs, light/dark toggle, runner-tag color.

## Quick start — full backend (free)

Fastest local path uses Docker; cloud Supabase works too (see [PUBLISHING.md](PUBLISHING.md)).

```bash
npx supabase start                          # Postgres+PostGIS+realtime+auth+studio (Docker)
npx supabase status                         # copy URL + anon + service_role → .env (see .env.example)
npx supabase db reset --no-seed             # applies supabase/migrations/*
cp data/regions.manipal.geojson data/regions.geojson
npm run regions:load                        # regions → DB (service role)
npm run seed                                # fake users + runs so boards aren't empty
npm run doctor                              # env + connectivity + RPC check
```

Then `npm run web`, or build a dev client for device GPS (`eas build --profile development`).

- **Payments are OFF by default** (`EXPO_PUBLIC_PAYMENTS_ENABLED=false`) → registration is a free
  RSVP, zero paid dependencies. Flip the flag + set Razorpay keys to enable checkout later.
- **Maps need no key** (CARTO tiles + OpenMapTiles glyphs, attribution shown).

## Capacity

Comfortably fits **~500 users on Supabase's free tier** (DB, egress, auth, edge). The one thing to
watch is realtime concurrent connections (~100 cap); presence is opt-in, coarse (~110 m), and
throttled to stay well under. Details + upgrade path: [TECHSTACK.md](TECHSTACK.md).

## Docs

| Doc                                | What                                                          |
| ---------------------------------- | ------------------------------------------------------------- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System diagram, run pipeline, presence, payment flow, RLS     |
| [TECHSTACK.md](TECHSTACK.md)       | Every service/API/webhook/fetch · free vs paid · alternatives |
| [PUBLISHING.md](PUBLISHING.md)     | Ship to App Store / Play Store / Web (EAS)                    |
| [DESIGN.md](DESIGN.md)             | Design system — Aurora Night / Voyager                        |
| [PRODUCT.md](PRODUCT.md)           | Users, brand, principles, accessibility                       |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Dev setup + conventions                                       |

## Verify

```bash
npm run check      # typecheck · eslint · prettier · unit (drift gate) · integration (CI)
```

Integration tests run against a disposable PostGIS container in CI (see the workflow).

## License

MIT — see [LICENSE](LICENSE).
