// Badge / Chip — one component for the pills scattered across the app
// (rank chips, "You" tags, status pills). Three variants keyed off a palette tone.
import React from 'react';
import { View, Text, ViewStyle } from 'react-native';
import { useTheme } from '../ThemeProvider';
import { darkPalette } from '../tokens';

type ColorToken = keyof typeof darkPalette;

interface BadgeProps {
  label: string;
  tone?: ColorToken;
  variant?: 'soft' | 'solid' | 'outline';
  style?: ViewStyle;
}

export default function Badge({ label, tone = 'blue', variant = 'soft', style }: BadgeProps) {
  const { palette, radii, type } = useTheme();

  const container: ViewStyle = {
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  };
  let textColor: string = palette[tone];

  if (variant === 'solid') {
    container.backgroundColor = palette[tone];
    textColor = palette.ink;
  } else if (variant === 'outline') {
    container.borderWidth = 1;
    container.borderColor = palette[tone];
  } else {
    container.backgroundColor = palette.surfaceAlt;
  }

  return (
    <View style={[container, style]}>
      <Text style={[type.captionBold, { color: textColor }]}>{label}</Text>
    </View>
  );
}
