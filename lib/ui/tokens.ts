// Dark "Aurora Night" theme. The real map is the hero; UI chrome is glass over dark.
export const darkPalette = {
  // ── surfaces ──────────────────────────────────────────────
  bg: '#0A0E16', // app background
  bgElev: '#0E1320',
  surface: '#141A28', // cards / panels
  surfaceAlt: '#1B2233', // insets, stat chips
  glass: 'rgba(18,24,38,0.66)', // frosted card over the map
  line: 'rgba(255,255,255,0.09)', // hairline borders
  lineStrong: 'rgba(255,255,255,0.16)',

  // ── text ──────────────────────────────────────────────────
  text: '#EAF0FF', // primary text (light)
  textDim: '#AEB7CC',
  muted: '#8893AC',

  // ── brand / accent ────────────────────────────────────────
  rose: '#FB4D7D', // primary accent
  roseDeep: '#E1245C',
  blue: '#3B82F6', // secondary accent / CTA
  blueDeep: '#2563EB',
  blueText: '#7CC0FF',
  gold: '#FFD84A', // "you" / owned highlight
  glowGold: '#FFD84A',
  teal: '#22D3C5',
  violet: '#8B5CF6',
  amber: '#F5B445',
  green: '#34D399',
  red: '#FF5C7A',
  orange: '#FF7043',
  purple: '#7C4DFF',
  yellow: '#FFD84A',
  water: '#22507A',
  white: '#FFFFFF',
  ink: '#0A0E16', // darkest — for text on gold/light buttons

  // ── semantic extras (themed; used by maps, overlays, tokens) ─
  scrim: 'rgba(4,6,11,0.55)', // modal / bottom-sheet backdrop
  tokenRing: '#FFFFFF', // ring separating a player token from its surface
  coinEmpty: 'rgba(255,255,255,0.14)', // unfilled coin pip
  mapNeutral: '#5B9BD5', // unowned region fill + outline
  mapMine: '#FFD84A', // "you own this" ring on the map (mirrors gold)
  mapRoute: '#FB4D7D', // run polyline default on the map (mirrors rose)
  // Map pins are colored teardrops floating over the basemap, so their
  // dark disc + white face read in BOTH themes — these stay constant.
  pinFace: 'rgba(8,11,18,0.5)', // dark disc behind a pin's initial
  pinSubBg: 'rgba(8,11,18,0.74)', // pin sub-label pill background
  pinBorder: 'rgba(255,255,255,0.12)', // pin sub-label pill border
  onPin: '#FFFFFF', // text + inset stroke on colored pins
  pinNeutral: '#AEB7CC', // "runners nearby" tag when the user hasn't set a color

  // ── legacy aliases (dark-mapped; being phased out) ────────
  cream: '#141A28',
  parchment: '#0A0E16',
  parchmentInk: '#EAF0FF',
  parchmentMid: '#8893AC',
  landFill: '#1B2233',
  landEdge: 'rgba(255,255,255,0.12)',
  dim: 'rgba(255,255,255,0.40)',
  offWhite: 'rgba(255,255,255,0.85)',

  // shadows
  shadowSoft: 'rgba(0,0,0,0.30)',
  shadowMid: 'rgba(0,0,0,0.45)',
  shadowHard: 'rgba(0,0,0,0.60)',
};

// Light "Voyager" theme — same token keys, light-appropriate values, so every
// screen that reads semantic tokens flips automatically.
export const lightPalette: typeof darkPalette = {
  bg: '#EEF1F5',
  bgElev: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceAlt: '#EDF0F4',
  glass: 'rgba(255,255,255,0.82)',
  line: 'rgba(20,26,36,0.10)',
  lineStrong: 'rgba(20,26,36,0.18)',

  text: '#141A24',
  textDim: '#46505F',
  muted: '#6B7686',

  rose: '#E11D48',
  roseDeep: '#BE123C',
  blue: '#2563EB',
  blueDeep: '#1D4ED8',
  blueText: '#1D4ED8',
  gold: '#D99A24',
  glowGold: '#E0A93A',
  teal: '#0EA5A2',
  violet: '#7C3AED',
  amber: '#D97706',
  green: '#059669',
  red: '#DC2626',
  orange: '#EA580C',
  purple: '#7C3AED',
  yellow: '#D99A24',
  water: '#A8D8EA',
  white: '#FFFFFF',
  ink: '#0A0E16',

  scrim: 'rgba(20,26,36,0.32)',
  tokenRing: '#FFFFFF',
  coinEmpty: 'rgba(20,26,36,0.12)',
  mapNeutral: '#3B6FA0',
  mapMine: '#D99A24',
  mapRoute: '#E11D48',
  pinFace: 'rgba(8,11,18,0.5)',
  pinSubBg: 'rgba(8,11,18,0.74)',
  pinBorder: 'rgba(255,255,255,0.12)',
  onPin: '#FFFFFF',
  pinNeutral: '#556070',

  cream: '#FFFFFF',
  parchment: '#EEF1F5',
  parchmentInk: '#141A24',
  parchmentMid: '#6B7686',
  landFill: '#EDF0F4',
  landEdge: 'rgba(20,26,36,0.12)',
  dim: 'rgba(20,26,36,0.40)',
  offWhite: 'rgba(20,26,36,0.06)',

  shadowSoft: 'rgba(20,26,36,0.10)',
  shadowMid: 'rgba(20,26,36,0.16)',
  shadowHard: 'rgba(20,26,36,0.24)',
};

// Default export stays dark (primary). Direct importers (e.g. auth screen) keep dark.
export const palette = darkPalette;

export const space = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 24,
  6: 32,
  7: 48,
  8: 64,
} as const;

export const radii = {
  xs: 6,
  sm: 10,
  md: 13,
  lg: 20,
  xl: 26,
  pill: 999,
} as const;

export const shadows = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 24,
    elevation: 10,
  },
  token: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 8,
  },
  lift: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.5,
    shadowRadius: 40,
    elevation: 16,
  },
} as const;

export const z = {
  map: 0,
  hud: 10,
  toast: 20,
  card: 30,
  modal: 40,
} as const;

// Motion — one source of truth for timing. Durations in ms; pair with
// Easing.out(Easing.cubic) for enters and Easing.inOut(Easing.ease) for loops.
// 150–300ms for micro-interactions; ~1200ms for the score count-up.
export const motion = {
  duration: {
    instant: 100,
    fast: 150,
    base: 220,
    slow: 320,
    count: 1200,
    pulse: 1500,
  },
  press: { scale: 0.97, opacity: 0.9 },
} as const;
