// Divider — a hairline using a palette token, replacing the repeated
// `{ width: 1, height: X, backgroundColor: palette.line }` snippets.
import React from 'react';
import { View, ViewStyle } from 'react-native';
import { useTheme } from '../ThemeProvider';
import { darkPalette } from '../tokens';

type ColorToken = keyof typeof darkPalette;

interface DividerProps {
  vertical?: boolean;
  color?: ColorToken;
  /** length of the line along its axis; defaults to filling the cross-axis */
  length?: number;
  style?: ViewStyle;
}

export default function Divider({ vertical, color = 'line', length, style }: DividerProps) {
  const { palette } = useTheme();
  const base: ViewStyle = vertical
    ? { width: 1, height: length ?? '100%' }
    : { height: 1, width: length ?? '100%', alignSelf: 'stretch' };
  return <View style={[base, { backgroundColor: palette[color] }, style]} />;
}
