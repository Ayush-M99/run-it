import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '../ThemeProvider';

interface SecondaryButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  style?: ViewStyle;
}

export default function SecondaryButton({ label, onPress, disabled, style }: SecondaryButtonProps) {
  const { palette, radii } = useTheme();

  return (
    <TouchableOpacity
      style={[
        styles.btn,
        {
          borderColor: palette.lineStrong,
          backgroundColor: palette.surfaceAlt,
          borderRadius: radii.md,
          opacity: disabled ? 0.55 : 1,
        },
        style,
      ]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
    >
      <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  btn: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignItems: 'center',
    borderWidth: 1,
  },
  label: { fontFamily: 'SpaceGrotesk-Bold', fontSize: 15, letterSpacing: 0.2 },
});
