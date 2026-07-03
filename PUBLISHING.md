# Miles — Publishing guide (App Store, Play Store, Web)

How to take Miles from repo to installable app. Native store builds need **your** Apple/Google
accounts; this is the runbook. Nothing here runs automatically.

## 0. Prereqs

```bash
npm i -g eas-cli
eas login            # free Expo account
eas init             # links the project (writes projectId to app.json → extra.eas)
```

Set runtime env (`.env`) + Supabase Edge secrets before a production build:

- App: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, and optionally
  `EXPO_PUBLIC_PAYMENTS_ENABLED=true`. Also paste URL + anon key into `app.json → extra`.
- Edge (only if payments on): `supabase secrets set RAZORPAY_KEY_ID=... RAZORPAY_KEY_SECRET=... RAZORPAY_WEBHOOK_SECRET=...`

## 1. Backend live (once)

1. Create a Supabase project (free). Enable extensions **postgis** and **pgcrypto** (and
   **pg_cron** if available).
2. Apply SQL in order: `supabase/migrations/*.sql` (or paste `supabase/schema.sql` →
   `functions.sql` → `cron.sql`, then the `2026070200000{1,2}` migrations).
3. Load regions: copy `data/regions.manipal.geojson` → `data/regions.geojson`, then
   `npm run regions:load` (needs `SUPABASE_SERVICE_ROLE_KEY`). Optionally `npm run seed`.
4. Auth → enable **Google** provider (paste a Google Cloud OAuth client id/secret; free).
5. If no `pg_cron`: deploy + schedule the snapshot fallback —
   `supabase functions deploy snapshot-winners` and trigger daily via cron-job.org / GitHub Actions.
6. If payments on: `supabase functions deploy razorpay-order razorpay-webhook`; add the webhook URL
   in the Razorpay dashboard for `payment.captured` / `order.paid`. **Then flip the server-side
   flag too** — `update app_settings set payments_enabled = true;` (SQL editor). The DB flag is the
   source of truth: while it's false, `confirm_free_rsvp` grants free RSVPs and checkout is
   pointless; once true, free-RSVP confirmation is refused and only the webhook can confirm.
   `EXPO_PUBLIC_PAYMENTS_ENABLED` only switches the client UI — always change both together.

## 2. Icons & splash

`assets/icon.png` (1024²), `assets/adaptive-icon.png` (Android foreground, 1024², safe-zone
centered), `assets/splash-icon.png`, `assets/favicon.png` already exist. Refresh art if rebranding
the mark visually; keep 1024² PNGs. `app.json` already sets name **Miles**, ids `com.miles.app`,
scheme `miles`, dark splash `#0A0E16`.

## 3. Build

```bash
eas build --profile production --platform android    # AAB
eas build --profile production --platform ios        # IPA (needs Apple Developer, $99/yr)
```

First run: EAS **auto-generates** the Android keystore and iOS certs/profiles (stored in your Expo
account — keep them). `eas.json` has dev/preview/production profiles; add a `submit` profile for
store upload creds.

## 4. Store submission

```bash
eas submit --profile production --platform android   # → Play Console
eas submit --profile production --platform ios        # → App Store Connect / TestFlight
```

Provide per store: **privacy policy URL** + **terms URL** (required by both), 3+ screenshots per
device size (capture from simulator: Map, Leaderboard, Run Summary, Marathons), a short + long
description (adapt from [README.md](README.md)), category (Health & Fitness), content rating, and
data-safety answers (location, account). **iOS 17+ privacy manifest** (`PrivacyInfo.xcprivacy`):
declare location usage + AsyncStorage/UserDefaults API reasons; Expo config generates most — verify.

### Data-safety / privacy disclosures (be accurate)

- Location: foreground + background, used for run tracking; coarse presence shared while running
  (opt-in), not stored.
- Account: email (auth). Payments (if on): handled by Razorpay; card data never touches our servers.

## 5. Web deploy (free)

```bash
npx expo export --platform web        # static build in dist/
eas deploy                            # EAS Hosting (free tier)  — or host dist/ anywhere static
```

Keep the map attribution visible ("© OpenStreetMap © CARTO").

## 6. Pre-launch checklist

- [ ] `npm run check` green.
- [ ] Supabase project + migrations + regions loaded; RLS on (default).
- [ ] Google OAuth configured.
- [ ] Payments: keep OFF for a free launch, or set keys + `EXPO_PUBLIC_PAYMENTS_ENABLED=true` and
      deploy the two Razorpay functions.
- [ ] Privacy policy + ToS hosted; URLs in store listings.
- [ ] Screenshots + descriptions + data-safety forms.
- [ ] Version/build numbers (`app.json version`, `eas.json autoIncrement`).
- [ ] A basic security review before real payments/PII (Vault key set, webhook signature verified).

## Costs summary

Free: Supabase (free tier), maps, OAuth, web hosting, Android build queue. Paid only if you choose:
Apple Developer ($99/yr for iOS), Razorpay (~2%/txn when payments on), Supabase Pro ($25/mo) only
if you outgrow the free tier. See [TECHSTACK.md](TECHSTACK.md).
