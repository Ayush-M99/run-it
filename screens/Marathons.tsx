import { useState } from 'react';
import { View, FlatList, TouchableOpacity, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../lib/auth';
import { isPreview } from '../lib/preview';
import { useTheme } from '../lib/ui';
import { Text, Box, Row, DataState, Surface, Badge } from '../lib/ui/components';
import { useMarathons } from '../lib/hooks/queries';

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function Marathons({ navigation }: any) {
  const { session } = useAuth();
  const preview = isPreview(session);
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const [city, setCity] = useState<string | null>(null);
  const { data: all = [], isLoading, error, refetch } = useMarathons(preview);
  const cities = Array.from(new Set(all.map((m) => m.city)));
  const list = city ? all.filter((m) => m.city === city) : all;

  return (
    <View style={{ flex: 1, backgroundColor: palette.bg }}>
      {/* headerShown:false tab — pad below the notch, not a fixed constant */}
      <Row
        px={5}
        pb={2}
        justify="space-between"
        align="flex-end"
        style={{ paddingTop: insets.top + 16 }}
      >
        <Box>
          <Text variant="caption" color="muted">
            Marathons · any city
          </Text>
          <Text variant="title" color="text">
            Find a race
          </Text>
        </Box>
        <TouchableOpacity
          onPress={() => navigation.navigate('OrganizerConsole')}
          accessibilityRole="button"
          accessibilityLabel="Host console"
          hitSlop={8}
        >
          <Row gap={1} align="center">
            <Text variant="captionBold" color="rose">
              Host
            </Text>
            <Ionicons name="chevron-forward" size={14} color={palette.rose} />
          </Row>
        </TouchableOpacity>
      </Row>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 8, paddingBottom: 10 }}
        style={{ flexGrow: 0 }}
      >
        <CityChip label="All" active={!city} onPress={() => setCity(null)} />
        {cities.map((c) => (
          <CityChip key={c} label={c} active={city === c} onPress={() => setCity(c)} />
        ))}
      </ScrollView>

      <DataState
        loading={isLoading}
        error={error}
        empty={list.length === 0}
        emptyIcon="run"
        emptyTitle="No marathons yet"
        emptyHint="Check back soon, or host one."
        onRetry={() => refetch()}
      >
        <FlatList
          data={list}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate('MarathonDetail', { marathonId: item.id })}
              accessibilityRole="button"
              accessibilityLabel={`Open ${item.title}`}
            >
              <Surface>
                <Box p={4} gap={2}>
                  <Row justify="space-between">
                    <Badge label={item.city} tone="blue" variant="soft" />
                    <Text variant="captionBold" color="muted">
                      {fmtDate(item.start_at)}
                    </Text>
                  </Row>
                  <Text variant="rowName" color="text" numberOfLines={2}>
                    {item.title}
                  </Text>
                  {item.venue ? (
                    <Text variant="body" color="muted" numberOfLines={1}>
                      {item.venue}
                    </Text>
                  ) : null}
                  <Row gap={2} style={{ marginTop: 4 }}>
                    <Text variant="badge" color="blueText">
                      ₹{item.price_inr}
                    </Text>
                    <Text variant="caption" color="muted">
                      from · {item.distances.map((d) => d.label).join(' / ')}
                    </Text>
                  </Row>
                </Box>
              </Surface>
            </TouchableOpacity>
          )}
        />
      </DataState>
    </View>
  );
}

function CityChip({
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
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: radii.pill,
        backgroundColor: active ? palette.rose : palette.surfaceAlt,
        borderWidth: 1,
        borderColor: active ? palette.rose : palette.line,
      }}
    >
      <Text variant="captionBold" style={{ color: active ? palette.white : palette.muted }}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}
