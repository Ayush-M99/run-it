import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { supabase } from '../lib/supabase';
import { userColorHex } from '../lib/colors';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/ui';
import { ChallengeCard, TerritoryMap } from '../lib/ui/components';
import { MAP_FALLBACK_CENTER } from '../lib/ui/mapStyle';
import {
  isPreview,
  PREVIEW_REGIONS,
  previewOwners,
  PREVIEW_MAP_CENTER,
  PREVIEW_MAP_ZOOM,
} from '../lib/preview';

type RegionRow = { id: number; name: string; geom: GeoJSON.Polygon };
type TerritoryOwner = {
  region_id: number;
  user_id: string;
  points: number;
  distance_m?: number;
  display_name?: string;
};

export default function MapHome({
  onRegionTap,
}: {
  onRegionTap: (regionId: number, regionName: string) => void;
}) {
  const { session } = useAuth();
  const preview = isPreview(session);
  const { palette } = useTheme();
  const [regions, setRegions] = useState<RegionRow[]>(preview ? PREVIEW_REGIONS : []);
  const [yesterdayWinners, setYesterdayWinners] = useState<Record<number, TerritoryOwner>>(
    preview ? previewOwners('yesterday') : {},
  );
  const [todayLeaders, setTodayLeaders] = useState<Record<number, TerritoryOwner>>(
    preview ? previewOwners('today') : {},
  );
  const [loading, setLoading] = useState(!preview);
  const [view, setView] = useState<'today' | 'yesterday'>('today');

  // card state
  const [cardVisible, setCardVisible] = useState(false);
  const [cardRegion, setCardRegion] = useState<{ id: number; name: string } | null>(null);

  // owner user_id → display_name (RPC/winners rows don't include names)
  const [names, setNames] = useState<Record<string, string>>({});

  useEffect(() => {
    if (preview) return; // mock data is seeded into state above
    let cancelled = false;
    (async () => {
      const { data: rs, error } = await supabase.rpc('regions_as_geojson');
      if (cancelled) return;
      if (error) {
        setLoading(false);
        return;
      }
      const parsed: RegionRow[] = (rs as Array<{ id: number; name: string; geojson: string }>).map(
        (r) => ({ id: r.id, name: r.name, geom: JSON.parse(r.geojson) as GeoJSON.Polygon }),
      );
      setRegions(parsed);

      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const { data: ws } = await supabase
        .from('daily_region_winners')
        .select('region_id,user_id,points')
        .eq('date', yesterday.toISOString().slice(0, 10));
      if (cancelled) return;
      const byRegion: Record<number, TerritoryOwner> = {};
      for (const w of (ws ?? []) as TerritoryOwner[]) byRegion[w.region_id] = w;
      setYesterdayWinners(byRegion);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [preview]);

  useEffect(() => {
    if (preview) return;
    let cancelled = false;
    const today = new Date().toISOString().slice(0, 10);

    async function loadTodayLeaders() {
      const { data, error } = await supabase.rpc('current_region_leaders', { p_date: today });
      if (cancelled || error) return;
      const byRegion: Record<number, TerritoryOwner> = {};
      for (const leader of (data ?? []) as TerritoryOwner[]) byRegion[leader.region_id] = leader;
      setTodayLeaders(byRegion);
    }

    loadTodayLeaders();
    const channel = supabase
      .channel(`map-current-leaders:${today}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'region_scores', filter: `date=eq.${today}` },
        () => loadTodayLeaders(),
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [preview]);

  // resolve display names for whoever currently owns regions
  useEffect(() => {
    if (preview) return;
    const ids = Array.from(
      new Set(
        [...Object.values(todayLeaders), ...Object.values(yesterdayWinners)].map((o) => o.user_id),
      ),
    );
    const missing = ids.filter((id) => !(id in names));
    if (missing.length === 0) return;
    supabase
      .from('profiles')
      .select('user_id,display_name')
      .in('user_id', missing)
      .then(({ data }) => {
        if (!data) return;
        setNames((prev) => {
          const next = { ...prev };
          for (const p of data as Array<{ user_id: string; display_name: string }>) {
            next[p.user_id] = p.display_name;
          }
          return next;
        });
      });
  }, [todayLeaders, yesterdayWinners, preview, names]);

  const owners = view === 'today' ? todayLeaders : yesterdayWinners;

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
          fillColor: owner ? userColorHex(owner.user_id) : palette.landFill,
          isMine,
        },
        geometry: r.geom,
      };
    }),
  };

  const center: [number, number] = preview
    ? PREVIEW_MAP_CENTER
    : regions[0]?.geom.coordinates[0]?.[0]
      ? [regions[0].geom.coordinates[0][0][0], regions[0].geom.coordinates[0][0][1]]
      : MAP_FALLBACK_CENTER;

  const cardOwner = cardRegion ? owners[cardRegion.id] : undefined;

  return (
    <View style={styles.root}>
      {/* header strip */}
      <View
        style={[
          styles.header,
          { backgroundColor: palette.ink, borderBottomColor: palette.glowGold },
        ]}
      >
        <Text style={[styles.appName, { color: palette.glowGold }]}>RUN-IT</Text>
        <View style={[styles.toggle, { borderColor: palette.landEdge }]}>
          <ToggleOption label="Today" active={view === 'today'} onPress={() => setView('today')} />
          <ToggleOption
            label="Yesterday"
            active={view === 'yesterday'}
            onPress={() => setView('yesterday')}
          />
        </View>
      </View>

      <TerritoryMap
        style={styles.map}
        center={center}
        zoom={preview ? PREVIEW_MAP_ZOOM : 12}
        regions={regions.length > 0 ? fc : null}
        onRegionPress={(id, name) => {
          setCardRegion({ id, name });
          setCardVisible(true);
        }}
      />

      {loading && (
        <View style={[styles.loadingBadge, { backgroundColor: `${palette.ink}ee` }]}>
          <ActivityIndicator color={palette.glowGold} />
          <Text style={[styles.loadingText, { color: palette.cream }]}>Loading map…</Text>
        </View>
      )}

      {!loading && regions.length === 0 && (
        <View style={[styles.emptyBadge, { backgroundColor: palette.red }]}>
          <Text style={[styles.emptyText, { color: palette.white }]}>
            No regions loaded. Run `npm run regions:fetch` then `npm run regions:load`.
          </Text>
        </View>
      )}

      {/* region card */}
      <ChallengeCard
        visible={cardVisible}
        regionName={cardRegion?.name ?? ''}
        ownerUserId={cardOwner?.user_id}
        ownerName={cardOwner?.display_name ?? (cardOwner ? names[cardOwner.user_id] : undefined)}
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
        { backgroundColor: active ? palette.glowGold : 'transparent', borderRadius: radii.sm },
      ]}
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.toggleText, { color: active ? palette.ink : palette.dim }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  map: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 52,
    paddingBottom: 12,
    borderBottomWidth: 2,
  },
  appName: { fontFamily: 'BebasNeue', fontSize: 24, letterSpacing: 3 },
  toggle: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 8,
    overflow: 'hidden',
    padding: 2,
  },
  toggleOption: { paddingHorizontal: 12, paddingVertical: 6 },
  toggleText: { fontFamily: 'Inter-Bold', fontSize: 12, letterSpacing: 0.5 },
  loadingBadge: {
    position: 'absolute',
    top: 120,
    alignSelf: 'center',
    flexDirection: 'row',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: { fontFamily: 'Inter', fontSize: 13 },
  emptyBadge: {
    position: 'absolute',
    bottom: 100,
    left: 16,
    right: 16,
    padding: 14,
    borderRadius: 10,
  },
  emptyText: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter' },
});
