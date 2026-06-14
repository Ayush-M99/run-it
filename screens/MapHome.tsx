import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { supabase } from '../lib/supabase';
import { userColorHex } from '../lib/colors';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/ui';
import { ChallengeCard, TerritoryMap } from '../lib/ui/components';
import type { TerritoryMarker } from '../lib/ui/components';
import { MAP_FALLBACK_CENTER, MAP_DEFAULT_ZOOM } from '../lib/ui/mapStyle';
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

export default function MapHome({
  onRegionTap,
}: {
  onRegionTap: (regionId: number, regionName: string) => void;
}) {
  const { session } = useAuth();
  const preview = isPreview(session);
  const { palette, mode } = useTheme();
  const [regions, setRegions] = useState<RegionRow[]>(preview ? PREVIEW_REGIONS : []);
  const [yesterdayWinners, setYesterdayWinners] = useState<Record<number, TerritoryOwner>>(
    preview ? previewOwners('yesterday') : {},
  );
  const [todayLeaders, setTodayLeaders] = useState<Record<number, TerritoryOwner>>(
    preview ? previewOwners('today') : {},
  );
  const [loading, setLoading] = useState(!preview);
  const [view, setView] = useState<'today' | 'yesterday'>('today');
  const [names, setNames] = useState<Record<string, string>>({});

  const [cardVisible, setCardVisible] = useState(false);
  const [cardRegion, setCardRegion] = useState<{ id: number; name: string } | null>(null);

  useEffect(() => {
    if (preview) return;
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

  const owners = view === 'today' ? todayLeaders : yesterdayWinners;

  // resolve owner display names (RPC/winner rows have no name)
  useEffect(() => {
    if (preview) return;
    const ids = Array.from(
      new Set(
        [...Object.values(todayLeaders), ...Object.values(yesterdayWinners)].map((o) => o.user_id),
      ),
    ).filter((id) => !(id in names));
    if (ids.length === 0) return;
    supabase
      .from('profiles')
      .select('user_id,display_name')
      .in('user_id', ids)
      .then(({ data }) => {
        if (!data) return;
        setNames((prev) => {
          const next = { ...prev };
          for (const p of data as Array<{ user_id: string; display_name: string }>)
            next[p.user_id] = p.display_name;
          return next;
        });
      });
  }, [todayLeaders, yesterdayWinners, preview, names]);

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
      };
    });

  const center: [number, number] = preview
    ? PREVIEW_MAP_CENTER
    : regions[0]
      ? centroid(regions[0].geom)
      : MAP_FALLBACK_CENTER;

  const cardOwner = cardRegion ? owners[cardRegion.id] : undefined;

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <TerritoryMap
        style={styles.map}
        theme={mode}
        center={center}
        zoom={preview ? PREVIEW_MAP_ZOOM : MAP_DEFAULT_ZOOM}
        regions={regions.length > 0 ? fc : null}
        markers={markers}
        onRegionPress={(id, name) => {
          setCardRegion({ id, name });
          setCardVisible(true);
        }}
      />

      {/* floating header */}
      <View style={styles.header} pointerEvents="box-none">
        <Text style={[styles.brand, { color: palette.text }]}>
          RUN<Text style={{ color: palette.rose }}>·</Text>IT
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

      {loading && (
        <View style={[styles.badge, { backgroundColor: palette.glass, borderColor: palette.line }]}>
          <ActivityIndicator color={palette.rose} />
          <Text style={[styles.badgeText, { color: palette.text }]}>Loading map…</Text>
        </View>
      )}

      {!loading && regions.length === 0 && (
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
    paddingTop: 52,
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
