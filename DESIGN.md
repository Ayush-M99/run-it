# Design System

## Theme

Board-game cartography. Parchment surfaces, ink-dark bars, and gold action color — the visual language of a physical territory game brought to mobile. Bebas Neue provides condensed competitive energy; Inter keeps data readable. The MapLibre basemap is the hero surface; all UI chrome recedes into the board.

## Colors

### Palette

| Token                 | Hex                      | Usage                                      |
| --------------------- | ------------------------ | ------------------------------------------ |
| `cream` / `parchment` | `#F5F0E8`                | Background, card fill, screen base         |
| `ink`                 | `#1A1A2E`                | Navigation bars, primary text, button text |
| `landFill`            | `#E8E0D0`                | Inner Surface border, secondary surface    |
| `landEdge`            | `#C8BEA8`                | Outer Surface border, dividers, map edges  |
| `water`               | `#A8D8EA`                | Map water (Mapbox style reference)         |
| `yellow`              | `#F5C842`                | Primary action (buttons, active tab)       |
| `glowGold`            | `#FFD84A`                | Owned-region border, highlight glow        |
| `parchmentInk`        | `#3A2E1F`                | Body text on parchment surfaces            |
| `parchmentMid`        | `#7A6E5A`                | Secondary / muted text on parchment        |
| `blue`                | `#2D6BE4`                | Secondary accent, links                    |
| `red`                 | `#E84040`                | Danger actions, error state                |
| `green`               | `#3CB371`                | Success state                              |
| `orange`              | `#FF7043`                | Warning                                    |
| `purple`              | `#7C4DFF`                | Rare accent                                |
| `white`               | `#FFFFFF`                | Token ring border                          |
| `dim`                 | `rgba(255,255,255,0.45)` | Inactive tab labels                        |

### Color roles

- **Background**: `cream` — all screens except navigation bars
- **Surface / Card**: `cream` fill, `landEdge` outer border, `landFill` inner border (double-border pattern)
- **Navigation bar**: `ink` background, `cream` text, `yellow` active state
- **Primary action**: `yellow` fill, `ink` text
- **Danger action**: `red` fill, `white` text
- **Player identity**: `userColorHex(uid)` — deterministic HSL-to-hex per user UUID (load-bearing for Mapbox data-driven styling; never replace)
- **Owned region**: `glowGold` border/outline on FillLayer

### Shadows

```
card:  shadowColor ink, offset (0,4), opacity 0.15, radius 12, elevation 6
token: shadowColor ink, offset (0,3), opacity 0.30, radius 8,  elevation 8
lift:  shadowColor ink, offset (0,8), opacity 0.22, radius 18, elevation 12
```

## Typography

### Font families

| Token      | Family     | Role                        |
| ---------- | ---------- | --------------------------- |
| `display`  | BebasNeue  | Headers, scores, CTAs       |
| `body`     | Inter      | All prose, labels, captions |
| `bodyBold` | Inter-Bold | Emphasis, row labels        |

### Type scale

| Token         | Font       | Size       | Tracking | Usage                             |
| ------------- | ---------- | ---------- | -------- | --------------------------------- |
| `hero`        | BebasNeue  | 56px       | 2        | Screen titles, RunSummary heading |
| `score`       | BebasNeue  | 40px       | 1        | Live distance, leaderboard points |
| `title`       | BebasNeue  | 32px       | 1.5      | Section headers                   |
| `badge`       | BebasNeue  | 22px       | 1        | Nav titles, chip labels           |
| `body`        | Inter      | 14px lh 20 | —        | All descriptive text              |
| `bodyBold`    | Inter-Bold | 14px lh 20 | —        | Emphasis text, player names       |
| `caption`     | Inter      | 11px       | 1.2      | Uppercase labels, subtitles       |
| `captionBold` | Inter-Bold | 11px       | 1.2      | Active uppercase labels           |

## Spacing

4-point base. Scale: `0, 4, 8, 12, 16, 24, 32, 48, 64` (tokens `space[0]`–`space[8]`).

## Border Radius

| Token  | Value | Usage                        |
| ------ | ----- | ---------------------------- |
| `xs`   | 4     | Chips, small badges          |
| `sm`   | 8     | Input fields, small cards    |
| `md`   | 12    | Buttons, CountdownBadge      |
| `lg`   | 20    | Surface cards, ChallengeCard |
| `xl`   | 28    | Large overlays               |
| `pill` | 999   | PlayerToken, CoinRow chips   |

## Z-Index

```
map: 0 → hud: 10 → toast: 20 → card: 30 → modal: 40
```

## Components

### Surface

Parchment card with double border (outer `landEdge` 1.5px / inner `landFill` 1px inset). Optional `tilt` prop for board-stack effect. Optional `elevated` prop (uses `shadows.lift` vs `shadows.card`). Border radius `lg` throughout.

### PlayerToken

Sized circle (`sm`=28 / `md`=40 / `lg`=56px) in `userColorHex(uid)` with white 2.5px border. Animated glow ring: `withRepeat(withTiming(scale 1→1.6, 1500ms))` with matching opacity fade. Shows 1-char initial. `pulse` prop disables animation.

### PrimaryButton

`yellow` fill, `ink` text, `BebasNeue` 20px tracking 1.5, `md` radius. `danger` variant: `red` fill, `white` text. Supports `loading` spinner and `disabled` (0.55 opacity).

### SecondaryButton

Outlined parchment button.

### BebasNumber

Display number with optional 0→value count-up via `useAnimatedReaction` → `useState`.

### CoinRow

Horizontal coin chips with stagger pop-in (`withDelay(i×80, withSpring(scale))`).

### ChallengeCard

Slide-up card on region tap (replaces immediate navigation). Shows region leader, points, distance. Primary action navigates to Leaderboard.

### CountdownBadge

Pill with monospaced countdown digits. Client-side `setInterval` to local midnight.

### ScoreboardRow

Leaderboard row: rank chip + `PlayerToken sm` + display name + points + km. `isMe` variant shows `glowGold` deckle border.

### Toast

Top slide-down notification (`withSpring(translateY)`). Auto-dismiss 2.5s. Used for region-claimed events during a run.

## Navigation

- **Tab bar**: `ink` background, `yellow` active, `dim` inactive, Inter 11px labels
- **Stack headers**: `ink` background, `cream` text, BebasNeue 20–22px title
- **Profile screen header**: `parchment` background, `ink` text (light variant)
- **Modal presentation**: `RunSummary` uses `presentation: 'modal'`, `headerShown: false`

## Motion

All animation via `react-native-reanimated` v4.

| Element               | Animation                                                |
| --------------------- | -------------------------------------------------------- |
| PlayerToken glow ring | `withRepeat(withTiming(scale 1→1.6, 1500ms))`            |
| ChallengeCard         | `withSpring(translateY)` on mount                        |
| Toast                 | `withSpring(translateY)`, auto-dismiss 2.5s              |
| RunSummary route draw | SVG `strokeDashoffset` 1800ms `Easing.out(Easing.cubic)` |
| BebasNumber count-up  | `useAnimatedReaction` → `useState`, 1200ms               |
| CoinRow stagger       | `withDelay(i×80, withSpring(scale))`                     |
| Leaderboard row pulse | bg-color tween 600ms on realtime update                  |

## Maps

Keyless: MapLibre + OpenFreeMap (`liberty` style, URL in [lib/ui/mapStyle.ts](lib/ui/mapStyle.ts)). One `<TerritoryMap>` component — native via `@maplibre/maplibre-react-native`, web via `maplibre-gl` (`TerritoryMap.web.tsx`).

- **Basemap**: OpenFreeMap `liberty` vector style (no API key)
- **Region fill**: `userColorHex(owner_uid)`, opacity 0.30–0.40
- **Region border**: `landEdge`, opacity ~0.85
- **Owned region border**: `glowGold`, 3px
- **Live polyline**: `userColorHex(session.user.id)` (run screen)
- **Attribution**: built-in MapLibre attribution control (OSM); never disabled

## Design Patterns

- **Board-game double border**: all Surface cards use outer `landEdge` / inner `landFill` to evoke printed game board edges
- **Ink-on-parchment contrast**: primary text is `parchmentInk` (#3A2E1F) on `cream` — warm, legible, not cold gray
- **BebasNeue for anything competitive**: scores, timers, region names, CTAs — all display-weight in BebasNeue
- **Player identity through color**: every player is represented by a deterministic color derived from their UUID; no avatars or usernames needed for visual identification on the map
