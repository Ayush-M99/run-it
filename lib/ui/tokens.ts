// Dark "Aurora Night" theme. The real map is the hero; UI chrome is glass over dark.
export const palette = {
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
