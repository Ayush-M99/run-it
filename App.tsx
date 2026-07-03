import { Platform, StyleSheet, View, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from './lib/auth';
import { ThemeProvider, useAppFonts, useTheme } from './lib/ui';
import { ErrorBoundary } from './lib/ui/components';
import SignIn from './screens/SignIn';
import MapHome from './screens/MapHome';
import Run from './screens/Run';
import Leaderboard from './screens/Leaderboard';
import Profile from './screens/Profile';
import RunSummary from './screens/RunSummary';
import Marathons from './screens/Marathons';
import MarathonDetail from './screens/MarathonDetail';
import OrganizerConsole from './screens/OrganizerConsole';

type RootStack = {
  Tabs: undefined;
  Leaderboard: { regionId: number; regionName: string };
  RunSummary: {
    distanceM: number;
    durationMs: number;
    points: number;
    pointCount: number;
    coords: [number, number][];
    userId: string;
    /** Regions you lead after this run — drives the "You took X" banner. */
    claimedRegions?: string[];
  };
  MarathonDetail: { marathonId: string };
  OrganizerConsole: undefined;
};

type Tabs = { Map: undefined; Run: undefined; Marathons: undefined; Profile: undefined };

const Stack = createNativeStackNavigator<RootStack>();
const Tab = createBottomTabNavigator<Tabs>();

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

function useNavTheme() {
  const { palette, mode } = useTheme();
  return {
    ...DefaultTheme,
    dark: mode === 'dark',
    fonts: DefaultTheme.fonts,
    colors: {
      ...DefaultTheme.colors,
      background: palette.bg,
      card: palette.surface,
      text: palette.text,
      border: palette.line,
      primary: palette.rose,
      notification: palette.rose,
    },
  };
}

function TabsNav({ navigation }: any) {
  const { palette } = useTheme();
  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: palette.surface },
        headerTintColor: palette.text,
        headerTitleStyle: { fontFamily: 'SpaceGrotesk-Bold', fontSize: 20 },
        tabBarStyle: { backgroundColor: palette.bgElev, borderTopColor: palette.line },
        tabBarActiveTintColor: palette.rose,
        tabBarInactiveTintColor: palette.muted,
        tabBarLabelStyle: { fontFamily: 'Inter', fontSize: 11 },
      }}
    >
      <Tab.Screen
        name="Map"
        options={{
          title: 'Map',
          headerShown: false,
          tabBarIcon: ({ color, size }) => <Ionicons name="map" size={size} color={color} />,
        }}
      >
        {() => (
          <MapHome
            onRegionTap={(regionId, regionName) =>
              navigation.navigate('Leaderboard', { regionId, regionName })
            }
          />
        )}
      </Tab.Screen>
      <Tab.Screen
        name="Run"
        component={Run}
        options={{
          title: 'Run',
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="run" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Marathons"
        component={Marathons}
        options={{
          title: 'Races',
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="trophy" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Profile"
        component={Profile}
        options={{
          title: 'Profile',
          headerStyle: { backgroundColor: palette.bg },
          headerTintColor: palette.text,
          tabBarIcon: ({ color, size }) => <Ionicons name="person" size={size} color={color} />,
        }}
      />
    </Tab.Navigator>
  );
}

function Gate() {
  const { session, loading } = useAuth();
  const { palette } = useTheme();
  const navTheme = useNavTheme();
  const [fontsLoaded, fontsError] = useAppFonts();

  if (loading || (!fontsLoaded && !fontsError)) {
    return (
      <View style={[styles.center, { backgroundColor: palette.bg }]}>
        <ActivityIndicator color={palette.rose} />
      </View>
    );
  }

  if (!session) return <SignIn />;

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: palette.surface },
          headerTintColor: palette.text,
          headerTitleStyle: { fontFamily: 'SpaceGrotesk-Bold', fontSize: 19 },
        }}
      >
        <Stack.Screen name="Tabs" component={TabsNav} options={{ headerShown: false }} />
        <Stack.Screen
          name="Leaderboard"
          component={LeaderboardScreen}
          options={({ route }) => ({ title: route.params.regionName })}
        />
        <Stack.Screen
          name="RunSummary"
          component={RunSummary}
          options={{ headerShown: false, presentation: 'modal' }}
        />
        <Stack.Screen
          name="MarathonDetail"
          component={MarathonDetail}
          options={{ headerShown: false, presentation: 'modal' }}
        />
        <Stack.Screen
          name="OrganizerConsole"
          component={OrganizerConsole}
          options={{ title: 'Host console' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function LeaderboardScreen({ route }: any) {
  return <Leaderboard regionId={route.params.regionId} regionName={route.params.regionName} />;
}

// On web, present the app inside a centred phone-width frame so the demo reads as
// a mobile product rather than a stretched full-bleed page. No-op on device.
function AppFrame({ children }: { children: React.ReactNode }) {
  const { palette } = useTheme();
  if (Platform.OS !== 'web') return <>{children}</>;
  return (
    <View style={styles.webPage}>
      <View style={[styles.webFrame, { backgroundColor: palette.bg, borderColor: palette.line }]}>
        {children}
      </View>
    </View>
  );
}

function ThemedStatusBar() {
  const { mode } = useTheme();
  return <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <AppFrame>
              <ErrorBoundary>
                <Gate />
              </ErrorBoundary>
            </AppFrame>
            <ThemedStatusBar />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  webPage: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#05070C',
  },
  webFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 460,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    overflow: 'hidden',
  },
});
