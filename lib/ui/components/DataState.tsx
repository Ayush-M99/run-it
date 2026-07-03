// DataState — one wrapper for loading / error / empty so every list and screen
// gets the same treatment instead of ad-hoc spinners and "Loading…" strings.
// Renders `children` only once data is present.
import React from 'react';
import { ActivityIndicator, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../ThemeProvider';
import Box from './Box';
import Text from './Text';

type MciName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

interface DataStateProps {
  loading?: boolean;
  error?: unknown;
  empty?: boolean;
  onRetry?: () => void;
  /** Optional skeleton shown while loading instead of the spinner. */
  loadingSkeleton?: React.ReactNode;
  emptyTitle?: string;
  emptyHint?: string;
  emptyIcon?: MciName;
  errorTitle?: string;
  errorHint?: string;
  children: React.ReactNode;
}

export default function DataState({
  loading,
  error,
  empty,
  onRetry,
  loadingSkeleton,
  emptyTitle = 'Nothing here yet',
  emptyHint,
  emptyIcon = 'map-search-outline',
  errorTitle = "Couldn't load",
  errorHint = 'Check your connection and try again.',
  children,
}: DataStateProps) {
  const { palette } = useTheme();

  if (loading) {
    if (loadingSkeleton) {
      return (
        <Box px={4} py={4} gap={3}>
          {loadingSkeleton}
        </Box>
      );
    }
    return (
      <Box flex={1} align="center" justify="center" py={7} gap={4}>
        <ActivityIndicator color={palette.rose} />
      </Box>
    );
  }

  if (error) {
    return (
      <Box flex={1} align="center" justify="center" px={5} py={7} gap={2}>
        <MaterialCommunityIcons name="alert-circle-outline" size={46} color={palette.red} />
        <Text variant="rowName" color="red">
          {errorTitle}
        </Text>
        <Text variant="body" color="muted" style={{ textAlign: 'center' }}>
          {errorHint}
        </Text>
        {onRetry && (
          <TouchableOpacity
            onPress={onRetry}
            accessibilityRole="button"
            accessibilityLabel="Retry"
            style={{
              marginTop: 4,
              backgroundColor: palette.surfaceAlt,
              borderColor: palette.lineStrong,
              borderWidth: 1,
              borderRadius: 10,
              paddingHorizontal: 16,
              paddingVertical: 8,
            }}
          >
            <Text variant="buttonSmall">Retry</Text>
          </TouchableOpacity>
        )}
      </Box>
    );
  }

  if (empty) {
    return (
      <Box flex={1} align="center" justify="center" px={5} py={7} gap={2}>
        <MaterialCommunityIcons name={emptyIcon} size={46} color={palette.muted} />
        <Text variant="rowName">{emptyTitle}</Text>
        {emptyHint && (
          <Text variant="body" color="muted" style={{ textAlign: 'center' }}>
            {emptyHint}
          </Text>
        )}
      </Box>
    );
  }

  return <>{children}</>;
}
