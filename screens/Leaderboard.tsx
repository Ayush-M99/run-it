import { useState } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/ui';
import { Surface, ScoreboardRow, CountdownBadge } from '../lib/ui/components';
import { isPreview } from '../lib/preview';
import { useLeaderboard } from '../lib/hooks/queries';
import { useSupabaseChannel } from '../lib/hooks/useSupabaseChannel';

export default function Leaderboard({
  regionId,
  regionName,
}: {
  regionId: number;
  regionName: string;
}) {
  const { session } = useAuth();
  const preview = isPreview(session);
  const { palette } = useTheme();
  const today = new Date().toISOString().slice(0, 10);
  const queryClient = useQueryClient();

  const { data: rows = [], isLoading } = useLeaderboard(regionId, today, preview);
  const [flashId, setFlashId] = useState<string | null>(null);

  // Realtime: invalidate the cached board and flash the row that changed.
  useSupabaseChannel(
    preview ? null : `region_scores:${regionId}:${today}`,
    { table: 'region_scores', filter: `region_id=eq.${regionId}` },
    (payload) => {
      const uid = (payload.new as { user_id?: string })?.user_id;
      queryClient.invalidateQueries({ queryKey: ['leaderboard', regionId, today, preview] });
      if (uid) {
        setFlashId(uid);
        setTimeout(() => setFlashId(null), 700);
      }
    },
  );

  const loading = isLoading && rows.length === 0;

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <View style={styles.titleBlock}>
        <Text style={[styles.kicker, { color: palette.muted }]}>Today's leaderboard</Text>
        <Text style={[styles.title, { color: palette.text, fontFamily: 'SpaceGrotesk-Bold' }]}>
          {regionName}
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <Text style={[styles.loading, { color: palette.muted }]}>Loading…</Text>
        </View>
      ) : rows.length === 0 ? (
        <View style={styles.center}>
          <Text style={[styles.empty, { color: palette.muted }]}>
            No runs in this region today. Be the first.
          </Text>
        </View>
      ) : (
        <Surface style={{ marginHorizontal: 16, marginBottom: 16, overflow: 'hidden' }}>
          <FlatList
            data={rows}
            keyExtractor={(r) => r.user_id}
            scrollEnabled={false}
            renderItem={({ item, index }) => (
              <ScoreboardRow
                rank={index + 1}
                userId={item.user_id}
                displayName={item.display_name}
                points={item.points}
                distanceM={item.distance_m}
                isMe={!!session && item.user_id === session.user.id}
                flash={flashId === item.user_id}
              />
            )}
          />
        </Surface>
      )}

      <View style={styles.countdown}>
        <CountdownBadge />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  titleBlock: { padding: 20, paddingBottom: 12 },
  kicker: { fontSize: 10, fontFamily: 'Inter', textTransform: 'uppercase', letterSpacing: 1.5 },
  title: { fontSize: 30, letterSpacing: -0.5, marginTop: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loading: { fontFamily: 'Inter', fontSize: 14 },
  empty: { fontFamily: 'Inter', fontSize: 14, textAlign: 'center', lineHeight: 22 },
  countdown: { padding: 20, alignItems: 'center' },
});
