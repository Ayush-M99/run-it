import { TextStyle } from 'react-native';

// Display = Space Grotesk (geometric, premium). Body = Inter.
export const fontFamily = {
  display: 'SpaceGrotesk-Bold',
  displayMed: 'SpaceGrotesk',
  body: 'Inter',
  bodyBold: 'Inter-Bold',
} as const;

const DISPLAY = 'SpaceGrotesk-Bold';

// Tabular figures keep digits a fixed width so count-ups, timers, and scores
// don't jitter as the numbers change. Applied to every numeric display role.
const TNUM: TextStyle['fontVariant'] = ['tabular-nums'];

export const type: Record<string, TextStyle> = {
  hero: { fontFamily: DISPLAY, fontSize: 40, letterSpacing: -0.5, fontVariant: TNUM },
  title: { fontFamily: DISPLAY, fontSize: 26, letterSpacing: -0.3, fontVariant: TNUM },
  badge: { fontFamily: DISPLAY, fontSize: 20, letterSpacing: -0.2, fontVariant: TNUM },
  score: { fontFamily: DISPLAY, fontSize: 34, letterSpacing: -0.5, fontVariant: TNUM },
  // Interactive + list roles (so buttons/rows stop hardcoding font + size).
  button: { fontFamily: DISPLAY, fontSize: 16, letterSpacing: 0.2 },
  buttonSmall: { fontFamily: DISPLAY, fontSize: 15, letterSpacing: 0.2 },
  rowName: { fontFamily: DISPLAY, fontSize: 18, letterSpacing: -0.2 },
  label: { fontFamily: 'Inter-Bold', fontSize: 13, lineHeight: 18 },
  body: { fontFamily: 'Inter', fontSize: 14, lineHeight: 20 },
  bodyBold: { fontFamily: 'Inter-Bold', fontSize: 14, lineHeight: 20 },
  caption: {
    fontFamily: 'Inter',
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  captionBold: {
    fontFamily: 'Inter-Bold',
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
};
