// Stat — a value + label block. Standardizes the stat trios in RunSummary,
// ChallengeCard, and the Run HUD so "numbers carry status" is consistent.
// The value uses a tabular display role (no digit jitter).
import React from 'react';
import { View, ViewStyle } from 'react-native';
import Text from './Text';
import { darkPalette } from '../tokens';

type ColorToken = keyof typeof darkPalette;

interface StatProps {
  value: string | number;
  label: string;
  size?: 'hero' | 'score' | 'title' | 'badge';
  valueColor?: ColorToken;
  align?: 'center' | 'flex-start' | 'flex-end';
  style?: ViewStyle;
}

export default function Stat({
  value,
  label,
  size = 'badge',
  valueColor = 'blueText',
  align = 'center',
  style,
}: StatProps) {
  return (
    <View style={[{ alignItems: align }, style]}>
      <Text variant={size} color={valueColor}>
        {String(value)}
      </Text>
      <Text variant="caption" color="muted" style={{ marginTop: 2 }}>
        {label}
      </Text>
    </View>
  );
}
