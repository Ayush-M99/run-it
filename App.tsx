import { Platform, StyleSheet, View, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { AuthProvider, useAuth } from './lib/auth';
import { ThemeProvider, useAppFonts, palette as P } from './lib/ui';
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

const navTheme = {
  ...DefaultTheme,
  dark: false,
  // React Navigation v7 reads theme.fonts.{regular,medium,bold,heavy} — keep its
  // defaults so headers/tabs don't crash; our screens set BebasNeue/Inter directly.
  fonts: DefaultTheme.fonts,
  colors: {
    ...DefaultTheme.colors,
    background: P.parchment,
    card: P.ink,
    text: P.cream,
    border: P.landEdge,
    primary: P.yellow,
    notification: P.red,
  },
};

function TabsNav({ navigation }: any) {
  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: P.ink },
        headerTintColor: P.cream,
        headerTitleStyle: { fontFamily: 'BebasNeue', fontSize: 22 },
        tabBarStyle: { backgroundColor: P.ink, borderTopColor: P.landEdge },
        tabBarActiveTintColor: P.yellow,
        tabBarInactiveTintColor: P.dim,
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
          headerStyle: { backgroundColor: P.parchment },
          headerTintColor: P.ink,
        }}
      />
    </Tab.Navigator>
  );
}

function Gate() {
  const { session, loading } = useAuth();
  const [fontsLoaded, fontsError] = useAppFonts();

  if (loading || (!fontsLoaded && !fontsError)) {
    return (
      <View style={[styles.center, { backgroundColor: P.parchment }]}>
        <ActivityIndicator color={P.ink} />
      </View>
    );
  }

  if (!session) return <SignIn />;

  // Web and native share one navigation tree. Preview sessions read mock data
  // inside each screen (see lib/preview.ts), so every screen is reachable and
  // populated regardless of platform or whether a backend is connected.
  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: P.ink },
          headerTintColor: P.cream,
          headerTitleStyle: { fontFamily: 'BebasNeue', fontSize: 20 },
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
  if (Platform.OS !== 'web') return <>{children}</>;
  return (
    <View style={styles.webPage}>
      <View style={styles.webFrame}>{children}</View>
    </View>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppFrame>
          <Gate />
        </AppFrame>
        <StatusBar style="light" />
      </AuthProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  webPage: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: P.landEdge,
  },
  webFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 460,
    backgroundColor: P.parchment,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: P.parchmentMid,
    overflow: 'hidden',
  },
});
