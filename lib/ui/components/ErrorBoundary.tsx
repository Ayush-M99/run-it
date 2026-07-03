// App-level error boundary: an uncaught render error anywhere in the tree
// otherwise unmounts everything — a blank screen with no way back. Class
// component because boundaries must be; the themed fallback is functional.
import React from 'react';
import { TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../ThemeProvider';
import Box from './Box';
import Text from './Text';

function CrashFallback({ onReset }: { onReset: () => void }) {
  const { palette } = useTheme();
  return (
    <Box
      flex={1}
      align="center"
      justify="center"
      px={5}
      gap={2}
      style={{ backgroundColor: palette.bg }}
    >
      <MaterialCommunityIcons name="alert-circle-outline" size={46} color={palette.red} />
      <Text variant="rowName" color="red">
        Something went wrong
      </Text>
      <Text variant="body" color="muted" style={{ textAlign: 'center' }}>
        The app hit an unexpected error. Your runs are safe.
      </Text>
      <TouchableOpacity
        onPress={onReset}
        accessibilityRole="button"
        accessibilityLabel="Reload the app"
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
        <Text variant="buttonSmall">Try again</Text>
      </TouchableOpacity>
    </Box>
  );
}

type Props = { children: React.ReactNode };
type State = { hasError: boolean };

export default class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    // The one place render crashes surface in production diagnostics.
    console.error('[error-boundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return <CrashFallback onReset={() => this.setState({ hasError: false })} />;
    }
    return this.props.children;
  }
}
