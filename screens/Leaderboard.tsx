import { useState } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/ui';
import { Surface, ScoreboardRow, CountdownBadge, DataState } from '../lib/ui/components';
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
  const insets = useSafeAreaInsets();
  const today = new Date().toISOString().slice(0, 10);
  const queryClient = useQueryClient();

  const { data: rows = [], isLoading, error, refetch } = useLeaderboard(regionId, today, preview);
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

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <View style={styles.titleBlock}>
        <Text style={[styles.kicker, { color: palette.muted }]}>Today's leaderboard</Text>
        <Text
          style={[styles.title, { color: palette.text, fontFamily: 'SpaceGrotesk-Bold' }]}
          numberOfLines={2}
        >
          {regionName}
        </Text>
      </View>

      <View style={{ flex: 1 }}>
        <DataState
          loading={isLoading && rows.length === 0}
          // Stale rows still render (realtime keeps them fresh); only a board
          // with no data at all should surface the error.
          error={rows.length === 0 ? error : undefined}
          empty={rows.length === 0}
          emptyTitle="No runs here today"
          emptyHint="Be the first to score in this region."
          emptyIcon="run-fast"
          onRetry={() => refetch()}
        >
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
        </DataState>
      </View>

      <View style={[styles.countdown, { paddingBottom: insets.bottom + 20 }]}>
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
  countdown: { padding: 20, alignItems: 'center' },
});
