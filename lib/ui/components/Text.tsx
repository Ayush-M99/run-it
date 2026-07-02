// Text — the one place font + size + color come from the design system.
// Use `variant` for the type role and `color` for a palette token instead of
// hardcoding fontFamily/fontSize/color on every screen.
import React from 'react';
import { Text as RNText, TextProps as RNTextProps } from 'react-native';
import { useTheme } from '../ThemeProvider';
import { darkPalette } from '../tokens';

type Variant =
  | 'hero'
  | 'title'
  | 'badge'
  | 'score'
  | 'button'
  | 'buttonSmall'
  | 'rowName'
  | 'label'
  | 'body'
  | 'bodyBold'
  | 'caption'
  | 'captionBold';

type ColorToken = keyof typeof darkPalette;

export interface TextProps extends RNTextProps {
  variant?: Variant;
  color?: ColorToken;
}

export default function Text({ variant = 'body', color = 'text', style, ...rest }: TextProps) {
  const { type, palette } = useTheme();
  return <RNText style={[type[variant], { color: palette[color] }, style]} {...rest} />;
}
