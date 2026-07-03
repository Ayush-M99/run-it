// Box / Row — token-driven layout primitives so screens stop hardcoding
// padding / gap / radius / colors. All spacing props take a `space` scale key
// (0–8 → 0,4,8,12,16,24,32,48,64); colors take a palette token.
import React from 'react';
import { View, ViewProps, ViewStyle } from 'react-native';
import { useTheme } from '../ThemeProvider';
import { space as spaceScale, radii as radiiScale, darkPalette } from '../tokens';

type SpaceKey = keyof typeof spaceScale;
type RadiusKey = keyof typeof radiiScale;
type ColorToken = keyof typeof darkPalette;

export interface BoxProps extends ViewProps {
  p?: SpaceKey;
  px?: SpaceKey;
  py?: SpaceKey;
  pt?: SpaceKey;
  pr?: SpaceKey;
  pb?: SpaceKey;
  pl?: SpaceKey;
  m?: SpaceKey;
  mx?: SpaceKey;
  my?: SpaceKey;
  gap?: SpaceKey;
  radius?: RadiusKey;
  bg?: ColorToken;
  borderColor?: ColorToken;
  borderWidth?: number;
  row?: boolean;
  align?: ViewStyle['alignItems'];
  justify?: ViewStyle['justifyContent'];
  flex?: number;
  style?: ViewProps['style'];
}

export default function Box({
  p,
  px,
  py,
  pt,
  pr,
  pb,
  pl,
  m,
  mx,
  my,
  gap,
  radius,
  bg,
  borderColor,
  borderWidth,
  row,
  align,
  justify,
  flex,
  style,
  ...rest
}: BoxProps) {
  const { palette } = useTheme();
  const s: ViewStyle = {};

  if (p != null) s.padding = spaceScale[p];
  if (px != null) s.paddingHorizontal = spaceScale[px];
  if (py != null) s.paddingVertical = spaceScale[py];
  if (pt != null) s.paddingTop = spaceScale[pt];
  if (pr != null) s.paddingRight = spaceScale[pr];
  if (pb != null) s.paddingBottom = spaceScale[pb];
  if (pl != null) s.paddingLeft = spaceScale[pl];
  if (m != null) s.margin = spaceScale[m];
  if (mx != null) s.marginHorizontal = spaceScale[mx];
  if (my != null) s.marginVertical = spaceScale[my];
  if (gap != null) s.gap = spaceScale[gap];
  if (radius != null) s.borderRadius = radiiScale[radius];
  if (bg) s.backgroundColor = palette[bg];
  if (borderColor) {
    s.borderColor = palette[borderColor];
    s.borderWidth = borderWidth ?? 1;
  } else if (borderWidth != null) {
    s.borderWidth = borderWidth;
  }
  if (row) s.flexDirection = 'row';
  if (align) s.alignItems = align;
  if (justify) s.justifyContent = justify;
  if (flex != null) s.flex = flex;

  return <View style={[s, style]} {...rest} />;
}

export function Row({ align = 'center', ...rest }: BoxProps) {
  return <Box row align={align} {...rest} />;
}
