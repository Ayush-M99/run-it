import { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useAuth } from '../lib/auth';
import { userColorHex } from '../lib/colors';
import { useTheme } from '../lib/ui';
import { Surface, BebasNumber, SecondaryButton } from '../lib/ui/components';
import { isPreview } from '../lib/preview';
import { useProfileStats, useRecentRuns } from '../lib/hooks/queries';
import { setMarkerColor } from '../lib/api';

const MARKER_SWATCHES = ['#FB4D7D', '#3B82F6', '#34D399', '#FFD84A', '#A78BFA', '#FF7A45'];

export default function Profile() {
  const { session, signOut } = useAuth();
  const preview = isPreview(session);
  const { palette, radii, mode, setMode } = useTheme();
  const { data: stats } = useProfileStats(session?.user.id, session?.user.email, preview);
  const { data: recent = [] } = useRecentRuns(session?.user.id, preview);
  const [markerColor, setMarkerColorState] = useState<string | null>(null);

  async function pickMarker(color: string | null) {
    setMarkerColorState(color);
    if (!preview && session) {
      try {
        await setMarkerColor(session.user.id, color);
      } catch {
        // keep local selection; write can be retried
      }
    }
  }

  if (!session) return null;

  const avatarColor = userColorHex(session.user.id);

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: palette.bg }]}
      contentContainerStyle={{ padding: 24 }}
    >
      {/* avatar */}
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: avatarColor, borderColor: palette.line }]}>
          <Text style={[styles.avatarInitial, { color: '#fff', fontFamily: 'SpaceGrotesk-Bold' }]}>
            {(stats?.displayName ?? '?').slice(0, 1).toUpperCase()}
          </Text>
        </View>
        <Text style={[styles.name, { color: palette.text, fontFamily: 'SpaceGrotesk-Bold' }]}>
          {stats?.displayName ?? '…'}
        </Text>
        <Text style={[styles.email, { color: palette.muted }]}>{session.user.email}</Text>
      </View>

      {/* stats */}
      <Surface style={{ marginBottom: 16 }}>
        <View style={styles.statsRow}>
          <StatBlock label="Runs" value={stats?.totalRuns ?? 0} />
          <View style={[styles.divider, { backgroundColor: palette.line }]} />
          <StatBlock label="Total km" value={((stats?.totalDistanceM ?? 0) / 1000).toFixed(1)} />
          <View style={[styles.divider, { backgroundColor: palette.line }]} />
          <StatBlock label="Won" value={stats?.regionsWon ?? 0} />
        </View>
      </Surface>

      {/* leading callout */}
      <View
        style={[
          styles.callout,
          { backgroundColor: `${avatarColor}22`, borderColor: avatarColor, borderRadius: radii.md },
        ]}
      >
        <Text style={[styles.calloutLabel, { color: palette.muted }]}>Leading right now</Text>
        <Text
          style={[styles.calloutValue, { color: palette.text, fontFamily: 'SpaceGrotesk-Bold' }]}
        >
          {stats?.regionsLeadingToday ?? 0}{' '}
          {(stats?.regionsLeadingToday ?? 0) === 1 ? 'region' : 'regions'}
        </Text>
      </View>

      {/* recent runs */}
      <Text style={[styles.sectionLabel, { color: palette.muted }]}>Recent runs</Text>
      {recent.length === 0 ? (
        <Text style={[styles.empty, { color: palette.muted }]}>No runs yet.</Text>
      ) : (
        <Surface style={{ overflow: 'hidden', marginBottom: 24 }}>
          {recent.map((r, i) => (
            <View
              key={r.id}
              style={[
                styles.runRow,
                {
                  borderBottomColor: palette.line,
                  borderBottomWidth: i < recent.length - 1 ? 1 : 0,
                },
              ]}
            >
              <Text style={[styles.runDate, { color: palette.text }]}>
                {new Date(r.started_at).toLocaleString()}
              </Text>
              <Text
                style={[
                  styles.runDist,
                  { color: palette.blueText, fontFamily: 'SpaceGrotesk-Bold' },
                ]}
              >
                {(Number(r.distance_m) / 1000).toFixed(2)} KM
              </Text>
            </View>
          ))}
        </Surface>
      )}

      <Text style={[styles.sectionLabel, { color: palette.muted }]}>Runner tag color</Text>
      <View
        style={[
          styles.modeRow,
          { backgroundColor: palette.surface, borderColor: palette.line, borderRadius: radii.md },
        ]}
      >
        <TouchableOpacity
          onPress={() => pickMarker(null)}
          style={[
            styles.swatch,
            {
              backgroundColor: palette.surfaceAlt,
              borderColor: markerColor === null ? palette.text : palette.line,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Default marker color"
        >
          <Text style={{ color: palette.muted, fontSize: 9, fontFamily: 'Inter-Bold' }}>AUTO</Text>
        </TouchableOpacity>
        {MARKER_SWATCHES.map((c) => (
          <TouchableOpacity
            key={c}
            onPress={() => pickMarker(c)}
            style={[
              styles.swatch,
              { backgroundColor: c, borderColor: markerColor === c ? palette.text : 'transparent' },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Marker color ${c}`}
          />
        ))}
      </View>

      <Text style={[styles.sectionLabel, { color: palette.muted }]}>Appearance</Text>
      <View
        style={[
          styles.modeRow,
          { backgroundColor: palette.surface, borderColor: palette.line, borderRadius: radii.md },
        ]}
      >
        <ModeBtn label="Dark" active={mode === 'dark'} onPress={() => setMode('dark')} />
        <ModeBtn label="Light" active={mode === 'light'} onPress={() => setMode('light')} />
      </View>

      <SecondaryButton label="Sign out" onPress={signOut} />
    </ScrollView>
  );
}

function ModeBtn({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  const { palette, radii } = useTheme();
  return (
    <TouchableOpacity
      style={[
        styles.modeBtn,
        { backgroundColor: active ? palette.blue : 'transparent', borderRadius: radii.sm },
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text
        style={{
          color: active ? palette.white : palette.muted,
          fontFamily: 'Inter-Bold',
          fontSize: 13,
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function StatBlock({ label, value }: { label: string; value: number | string }) {
  const { palette } = useTheme();
  return (
    <View style={styles.statBlock}>
      <BebasNumber value={value} size="score" style={{ color: palette.blueText }} />
      <Text style={[styles.statLabel, { color: palette.muted }]}>{label.toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { alignItems: 'center', marginBottom: 24 },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginBottom: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  avatarInitial: { fontSize: 36, lineHeight: 40 },
  name: { fontSize: 32, letterSpacing: 1 },
  email: { fontFamily: 'Inter', fontSize: 13, marginTop: 2 },
  statsRow: { flexDirection: 'row', padding: 12 },
  statBlock: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  statLabel: {
    fontSize: 10,
    fontFamily: 'Inter',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  divider: { width: 1, marginVertical: 4 },
  callout: { padding: 16, alignItems: 'center', marginBottom: 24, borderWidth: 1.5 },
  calloutLabel: {
    fontSize: 10,
    fontFamily: 'Inter',
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  calloutValue: { fontSize: 28, letterSpacing: 1, marginTop: 4 },
  sectionLabel: {
    fontSize: 10,
    fontFamily: 'Inter',
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  empty: { fontFamily: 'Inter', fontSize: 14, marginBottom: 24 },
  modeRow: { flexDirection: 'row', borderWidth: 1, padding: 3, marginBottom: 16, gap: 4 },
  modeBtn: { flex: 1, alignItems: 'center', paddingVertical: 10 },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  runRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 12 },
  runDate: { fontFamily: 'Inter', fontSize: 13 },
  runDist: { fontSize: 18 },
});
