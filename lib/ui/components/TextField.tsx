// TextField — themed text input (replaces the inline-styled TextInputs).
import React from 'react';
import { TextInput, TextInputProps } from 'react-native';
import { useTheme } from '../ThemeProvider';

export default function TextField(props: TextInputProps) {
  const { palette, radii } = useTheme();
  return (
    <TextInput
      placeholderTextColor={palette.muted}
      {...props}
      style={[
        {
          backgroundColor: palette.surface,
          color: palette.text,
          borderColor: palette.line,
          borderWidth: 1,
          borderRadius: radii.md,
          padding: 14,
          marginBottom: 10,
          fontFamily: 'Inter',
          fontSize: 15,
        },
        props.style,
      ]}
    />
  );
}
