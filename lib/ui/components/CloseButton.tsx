// CloseButton — a 44×44 icon close control (replaces inline ✕ text). Accessible
// tap target, themed.
import React from 'react';
import { Pressable, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../ThemeProvider';

interface CloseButtonProps {
  onPress: () => void;
  style?: ViewStyle;
}

export default function CloseButton({ onPress, style }: CloseButtonProps) {
  const { palette } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel="Close"
      style={({ pressed }) => [
        {
          width: 44,
          height: 44,
          alignItems: 'flex-end',
          justifyContent: 'center',
          opacity: pressed ? 0.6 : 1,
        },
        style,
      ]}
    >
      <Ionicons name="close" size={26} color={palette.muted} />
    </Pressable>
  );
}
