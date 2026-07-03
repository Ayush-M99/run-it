import React from 'react';
import { Pressable, Text, StyleSheet, ActivityIndicator, ViewStyle } from 'react-native';
import { useTheme } from '../ThemeProvider';

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  danger?: boolean;
  style?: ViewStyle;
}

export default function PrimaryButton({
  label,
  onPress,
  disabled,
  loading,
  danger,
  style,
}: PrimaryButtonProps) {
  const { palette, radii, type, motion } = useTheme();
  const bg = danger ? palette.red : palette.blue;
  const fg = palette.white;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: bg,
          borderRadius: radii.md,
          opacity: disabled ? 0.55 : pressed ? motion.press.opacity : 1,
        },
        pressed && !disabled && { transform: [{ scale: motion.press.scale }] },
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[type.button, { color: fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { paddingVertical: 15, paddingHorizontal: 24, alignItems: 'center' },
});
