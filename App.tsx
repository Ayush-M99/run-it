import { Platform, StyleSheet, View, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { AuthProvider, useAuth } from './lib/auth';
import { ThemeProvider, useAppFonts, useTheme } from './lib/ui';
import SignIn from './screens/SignIn';
import MapHome from './screens/MapHome';
import Run from './screens/Run';
import Leaderboard from './screens/Leaderboard';
import Profile from './screens/Profile';
import RunSummary from './screens/RunSummary';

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
  };
};

type Tabs = { Map: undefined; Run: undefined; Profile: undefined };

const Stack = createNativeStackNavigator<RootStack>();
const Tab = createBottomTabNavigator<Tabs>();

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
      <Tab.Screen name="Map" options={{ title: 'Map', headerShown: false }}>
        {() => (
          <MapHome
            onRegionTap={(regionId, regionName) =>
              navigation.navigate('Leaderboard', { regionId, regionName })
            }
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Run" component={Run} options={{ title: 'Run', headerShown: false }} />
      <Tab.Screen
        name="Profile"
        component={Profile}
        options={{
          title: 'Profile',
          headerStyle: { backgroundColor: palette.bg },
          headerTintColor: palette.text,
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
    <ThemeProvider>
      <AuthProvider>
        <AppFrame>
          <Gate />
        </AppFrame>
        <ThemedStatusBar />
      </AuthProvider>
    </ThemeProvider>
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
