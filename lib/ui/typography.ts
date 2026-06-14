import { TextStyle } from 'react-native';

// Display = Space Grotesk (geometric, premium). Body = Inter.
export const fontFamily = {
  display: 'SpaceGrotesk-Bold',
  displayMed: 'SpaceGrotesk',
  body: 'Inter',
  bodyBold: 'Inter-Bold',
} as const;

const DISPLAY = 'SpaceGrotesk-Bold';

export const type: Record<string, TextStyle> = {
  hero: { fontFamily: DISPLAY, fontSize: 40, letterSpacing: -0.5 },
  title: { fontFamily: DISPLAY, fontSize: 26, letterSpacing: -0.3 },
  badge: { fontFamily: DISPLAY, fontSize: 20, letterSpacing: -0.2 },
  score: { fontFamily: DISPLAY, fontSize: 34, letterSpacing: -0.5 },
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
