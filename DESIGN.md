# Design System — "Aurora Night"

## Theme

Dark, map-first. The real map (CARTO basemap) is the hero surface; UI chrome is glass and hairline borders floating over it. Glossy colored pins mark each region's leader. Space Grotesk gives a premium, geometric, competitive voice; Inter keeps data legible. Energetic without being neon-esports — premium first.

A **light "Voyager"** theme ships alongside dark (toggle in Profile → Appearance). It reuses the same semantic tokens with light values (`lightPalette` in `lib/ui/tokens.ts`) and swaps the basemap to CARTO `voyager`; `useTheme().mode` drives the map theme, nav chrome, and status bar. Dark is the default.

## Colors

Dark "Aurora Night" palette (`lib/ui/tokens.ts`).

| Token                     | Hex / value             | Usage                            |
| ------------------------- | ----------------------- | -------------------------------- |
| `bg`                      | `#0A0E16`               | App background                   |
| `bgElev`                  | `#0E1320`               | Tab bar / elevated bars          |
| `surface`                 | `#141A28`               | Cards, panels, inputs            |
| `surfaceAlt`              | `#1B2233`               | Insets, stat chips, rank chips   |
| `glass`                   | `rgba(18,24,38,0.66)`   | Frosted card/header over the map |
| `line`                    | `rgba(255,255,255,.09)` | Hairline borders, dividers       |
| `lineStrong`              | `rgba(255,255,255,.16)` | Stronger borders, grips          |
| `text`                    | `#EAF0FF`               | Primary text                     |
| `textDim`                 | `#AEB7CC`               | Secondary text                   |
| `muted`                   | `#8893AC`               | Captions, labels, placeholders   |
| `rose`                    | `#FB4D7D`               | Primary brand accent, active tab |
| `blue` / `blueText`       | `#3B82F6` / `#7CC0FF`   | CTA buttons / numeric highlights |
| `gold`                    | `#FFD84A`               | "You" / owned highlight, coins   |
| `teal/violet/amber/green` | —                       | Territory / player hues          |
| `red`                     | `#FF5C7A`               | Danger / urgent                  |
| `white`                   | `#FFFFFF`               | Pin faces, wordmark              |

### Roles

- **Background**: `bg`; cards `surface`; floating card/header `glass` (frosted).
- **Primary CTA**: `blue` fill, white text. **Danger**: `red` fill, white text.
- **Secondary**: `surfaceAlt` fill, `lineStrong` border, `text`.
- **Player identity**: `userColorHex(uid)` — deterministic hue per user (load-bearing for pins + map; never replace).
- **Owned region**: `gold` ring on the pin + gold tint on the leaderboard row.

## Typography

| Token        | Family            | Role                          |
| ------------ | ----------------- | ----------------------------- |
| `display`    | SpaceGrotesk-Bold | Headers, scores, region names |
| `displayMed` | SpaceGrotesk      | Medium display                |
| `body`       | Inter             | Prose, labels                 |
| `bodyBold`   | Inter-Bold        | Emphasis, row labels          |

Scale (`type` in `lib/ui/typography.ts`): hero 40 · score 34 · title 26 · badge 20, all Space Grotesk with slight negative tracking; body 14/Inter; caption 11 uppercase.

## Spacing / Radius / Z

4-pt spacing scale. Radii: xs 6 · sm 10 · md 13 · lg 20 · xl 26 · pill. Z: map 0 → hud 10 → toast 20 → card 30 → modal 40.

## Maps

Keyless. **Web** uses **Leaflet** + **CARTO** raster tiles (`dark_all`); **native** uses **MapLibre** with the same CARTO tiles. One `<TerritoryMap>` API (`TerritoryMap.tsx` native / `TerritoryMap.web.tsx` web), style URLs in `lib/ui/mapStyle.ts`.

- **Basemap**: CARTO `dark_all` (no API key, OSM + CARTO attribution, never hidden).
- **Leader pin**: glossy teardrop in `userColorHex(owner)` with the leader's initial + points; gold ring when it's you.
- **Region underlay** (optional): faint `userColorHex` fill (~0.12) + thin outline.
- **Run polyline**: `userColorHex(session.user.id)` on the map; `rose` on the summary route card.

## Components (`lib/ui/components/`)

Surface (dark card, hairline borders), PlayerToken (color circle + white ring + pulse), CoinRow (gold pips, 1/50 pts), ChallengeCard (glass slide-up sheet, blue CTA), CountdownBadge (pill, turns red < 1h), BebasNumber (count-up display number — now Space Grotesk), ScoreboardRow (rank chip + token + points), PrimaryButton (blue) / SecondaryButton (outlined), Toast (top slide-down), TerritoryMap (the map).

## Motion

react-native-reanimated v4. PlayerToken pulse ring; ChallengeCard `withSpring` slide-up + unmount-on-dismiss; Toast slide-down auto-dismiss 2.5s; RunSummary SVG route draw (`strokeDashoffset`, 1.8s); BebasNumber count-up (1.2s); CoinRow stagger pop-in; leaderboard row flash on realtime update. Durations 150–300ms for micro-interactions; ease-out.

## Patterns

- **Map is the hero** — chrome recedes into glass over a real dark basemap.
- **Pins over polygons** — the leader per region is a glossy colored pin at the centroid; tap → ChallengeCard.
- **Identity by color** — every player is a deterministic hue; no avatars needed to read the board.
- **Light text on dark, ≥4.5:1** — `text` on `bg`/`surface`; `muted` only for captions/large text.
