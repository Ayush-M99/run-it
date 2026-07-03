import { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { userColorHex } from '../lib/colors';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/ui';
import { ChallengeCard, StatusChip, TerritoryMap } from '../lib/ui/components';
import type { TerritoryMarker } from '../lib/ui/components';
import { useRunnerPresence } from '../lib/hooks/usePresence';
import { MAP_FALLBACK_CENTER, MAP_DEFAULT_ZOOM } from '../lib/ui/mapStyle';
import { isPreview, PREVIEW_MAP_CENTER, PREVIEW_MAP_ZOOM } from '../lib/preview';
import type { TerritoryOwner } from '../lib/types';
import {
  useRegions,
  useTodayLeaders,
  useYesterdayWinners,
  useOwnerNames,
  useHeatmap,
} from '../lib/hooks/queries';
import { useSupabaseChannel } from '../lib/hooks/useSupabaseChannel';

function centroid(poly: GeoJSON.Polygon): [number, number] {
  const ring = poly.coordinates[0];
  let x = 0,
    y = 0;
  for (const [lng, lat] of ring) {
    x += lng;
    y += lat;
  }
  const n = ring.length || 1;
  return [x / n, y / n];
}

function byRegion(arr: TerritoryOwner[]): Record<number, TerritoryOwner> {
  const map: Record<number, TerritoryOwner> = {};
  for (const o of arr) map[o.region_id] = o;
  return map;
}

export default function MapHome({
  onRegionTap,
}: {
  onRegionTap: (regionId: number, regionName: string) => void;
}) {
  const { session } = useAuth();
  const preview = isPreview(session);
  const { palette, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const today = new Date().toISOString().slice(0, 10);
  const yesterdayDate = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

  const {
    data: regions = [],
    isLoading: loading,
    error: regionsError,
    refetch: refetchRegions,
  } = useRegions(preview);
  const { data: todayArr = [] } = useTodayLeaders(today, preview);
  const { data: yesterdayArr = [] } = useYesterdayWinners(yesterdayDate, preview);

  const [view, setView] = useState<'today' | 'yesterday'>('today');
  const [heatOn, setHeatOn] = useState(false);
  const [cardVisible, setCardVisible] = useState(false);
  const [cardRegion, setCardRegion] = useState<{ id: number; name: string } | null>(null);

  // Manipal-area bbox for the run heatmap.
  const { data: heat = [] } = useHeatmap(
    preview,
    [74.7, 13.33, 74.8, 13.37] as [number, number, number, number],
    heatOn,
  );

  // Realtime: today's scores change → refresh the cached today-leaders.
  useSupabaseChannel(
    preview ? null : `map-current-leaders:${today}`,
    { table: 'region_scores', filter: `date=eq.${today}` },
    () => queryClient.invalidateQueries({ queryKey: ['todayLeaders', today, preview] }),
  );

  const todayLeaders = useMemo(() => byRegion(todayArr), [todayArr]);
  const yesterdayWinners = useMemo(() => byRegion(yesterdayArr), [yesterdayArr]);
  const owners = view === 'today' ? todayLeaders : yesterdayWinners;

  // Resolve display names for all owners (RPC/winner rows have none). Preview
  // owners already carry names, so skip the query there.
  const ownerIds = useMemo(
    () => Array.from(new Set([...todayArr, ...yesterdayArr].map((o) => o.user_id))),
    [todayArr, yesterdayArr],
  );
  const { data: names = {} } = useOwnerNames(preview ? [] : ownerIds);

  const ownerName = (o: TerritoryOwner) =>
    o.display_name ?? names[o.user_id] ?? (preview ? 'Runner' : '…');

  const fc: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: regions.map((r) => {
      const owner = owners[r.id];
      const isMine = !!session && owner?.user_id === session.user.id;
      return {
        type: 'Feature',
        id: r.id,
        properties: {
          regionId: r.id,
          name: r.name,
          fillColor: owner ? userColorHex(owner.user_id) : palette.muted,
          isMine,
          captureLabel: owner ? ownerName(owner) : '',
        },
        geometry: r.geom,
      };
    }),
  };

  const markers: TerritoryMarker[] = regions
    .filter((r) => owners[r.id])
    .map((r) => {
      const o = owners[r.id];
      const [lng, lat] = centroid(r.geom);
      const nm = ownerName(o);
      return {
        id: r.id,
        name: r.name,
        lng,
        lat,
        color: userColorHex(o.user_id),
        initial: (nm || '?').slice(0, 1).toUpperCase(),
        sub: String(o.points),
        isMine: !!session && o.user_id === session.user.id,
        // Today's leaders are "live" (pulse); yesterday's snapshot is static.
        live: view === 'today',
      };
    });

  const center: [number, number] = preview
    ? PREVIEW_MAP_CENTER
    : regions[0]
      ? centroid(regions[0].geom)
      : MAP_FALLBACK_CENTER;

  const cardOwner = cardRegion ? owners[cardRegion.id] : undefined;

  // Top-center status chip: runners nearby + how many regions you hold today.
  const presence = useRunnerPresence({
    userId: session?.user.id,
    active: false,
    optIn: false,
    enabled: !preview,
  });
  const myLeadCount = useMemo(
    () => todayArr.filter((o) => !!session && o.user_id === session.user.id).length,
    [todayArr, session],
  );
  const nearbyN = preview ? 4 : presence.nearby;
  const statusMessages = [
    `${nearbyN} ${nearbyN === 1 ? 'runner' : 'runners'} nearby`,
    ...(myLeadCount > 0
      ? [`You hold ${myLeadCount} ${myLeadCount === 1 ? 'region' : 'regions'} today`]
      : []),
  ];

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <TerritoryMap
        style={styles.map}
        theme={mode}
        center={center}
        zoom={preview ? PREVIEW_MAP_ZOOM : MAP_DEFAULT_ZOOM}
        regions={regions.length > 0 ? fc : null}
        markers={markers}
        heatCells={heatOn ? heat : undefined}
        onRegionPress={(id, name) => {
          setCardRegion({ id, name });
          setCardVisible(true);
        }}
      />

      {/* floating header */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]} pointerEvents="box-none">
        <Text style={[styles.brand, { color: palette.text }]}>
          Mile<Text style={{ color: palette.rose }}>s</Text>
        </Text>
        <View
          style={[styles.toggle, { backgroundColor: palette.glass, borderColor: palette.line }]}
        >
          <ToggleOption label="Today" active={view === 'today'} onPress={() => setView('today')} />
          <ToggleOption
            label="Yesterday"
            active={view === 'yesterday'}
            onPress={() => setView('yesterday')}
          />
        </View>
      </View>

      <StatusChip messages={statusMessages} top={100} />

      <TouchableOpacity
        onPress={() => setHeatOn((v) => !v)}
        style={[
          styles.heatPill,
          {
            top: insets.top + 100,
            backgroundColor: heatOn ? palette.rose : palette.glass,
            borderColor: heatOn ? palette.rose : palette.line,
          },
        ]}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Toggle run heatmap"
        accessibilityState={{ selected: heatOn }}
      >
        <MaterialCommunityIcons
          name="fire"
          size={13}
          color={heatOn ? palette.white : palette.muted}
        />
        <Text
          style={{
            color: heatOn ? palette.white : palette.muted,
            fontFamily: 'Inter-Bold',
            fontSize: 11,
          }}
        >
          Heat
        </Text>
      </TouchableOpacity>

      {loading && (
        <View style={[styles.badge, { backgroundColor: palette.glass, borderColor: palette.line }]}>
          <ActivityIndicator color={palette.rose} />
          <Text style={[styles.badgeText, { color: palette.text }]}>Loading map…</Text>
        </View>
      )}

      {/* A fetch error is not an empty board — say so, and offer a retry. */}
      {!loading && regionsError != null && (
        <View
          style={[styles.emptyBadge, { backgroundColor: palette.glass, borderColor: palette.line }]}
        >
          <Text style={[styles.emptyText, { color: palette.text }]}>
            Couldn’t load the map. Check your connection.
          </Text>
          <TouchableOpacity
            onPress={() => refetchRegions()}
            accessibilityRole="button"
            accessibilityLabel="Retry loading regions"
            hitSlop={8}
            style={{ marginTop: 8, alignSelf: 'flex-start' }}
          >
            <Text style={[styles.emptyText, { color: palette.rose, fontFamily: 'Inter-Bold' }]}>
              Retry
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {!loading && regionsError == null && regions.length === 0 && (
        <View
          style={[styles.emptyBadge, { backgroundColor: palette.glass, borderColor: palette.line }]}
        >
          <Text style={[styles.emptyText, { color: palette.text }]}>
            No regions loaded. Run `npm run regions:load`.
          </Text>
        </View>
      )}

      <ChallengeCard
        visible={cardVisible}
        regionName={cardRegion?.name ?? ''}
        ownerUserId={cardOwner?.user_id}
        ownerName={cardOwner ? ownerName(cardOwner) : undefined}
        isMine={!!session && !!cardOwner && cardOwner.user_id === session.user.id}
        points={cardOwner?.points}
        distanceKm={cardOwner?.distance_m != null ? cardOwner.distance_m / 1000 : undefined}
        onOpenLeaderboard={() => {
          setCardVisible(false);
          if (cardRegion) onRegionTap(cardRegion.id, cardRegion.name);
        }}
        onDismiss={() => setCardVisible(false)}
      />
    </View>
  );
}

function ToggleOption({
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
        styles.toggleOption,
        { backgroundColor: active ? palette.rose : 'transparent', borderRadius: radii.sm },
      ]}
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text
        style={[
          styles.toggleText,
          { color: active ? palette.white : palette.muted, fontFamily: 'Inter-Bold' },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  map: { ...StyleSheet.absoluteFillObject },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  brand: { fontFamily: 'SpaceGrotesk-Bold', fontSize: 26, letterSpacing: -0.5 },
  toggle: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 12,
    padding: 3,
  },
  toggleOption: { paddingHorizontal: 13, paddingVertical: 7 },
  toggleText: { fontSize: 12 },
  badge: {
    position: 'absolute',
    top: 116,
    alignSelf: 'center',
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  badgeText: { fontFamily: 'Inter', fontSize: 13 },
  heatPill: {
    position: 'absolute',
    top: 100,
    left: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  emptyBadge: {
    position: 'absolute',
    bottom: 110,
    left: 16,
    right: 16,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  emptyText: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter' },
});
