import React from 'react';
import { Pressable, Text, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '../ThemeProvider';

interface SecondaryButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  style?: ViewStyle;
}

export default function SecondaryButton({ label, onPress, disabled, style }: SecondaryButtonProps) {
  const { palette, radii, type, motion } = useTheme();

  return (
    <Pressable
      style={({ pressed }) => [
        styles.btn,
        {
          borderColor: palette.lineStrong,
          backgroundColor: palette.surfaceAlt,
          borderRadius: radii.md,
          opacity: disabled ? 0.55 : pressed ? motion.press.opacity : 1,
        },
        pressed && !disabled && { transform: [{ scale: motion.press.scale }] },
        style,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
    >
      <Text style={[type.buttonSmall, { color: palette.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignItems: 'center',
    borderWidth: 1,
  },
});
