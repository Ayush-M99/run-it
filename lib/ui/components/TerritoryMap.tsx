// Native (iOS/Android) territory map — MapLibre + OpenFreeMap, no API key.
// The web build resolves TerritoryMap.web.tsx instead (Metro platform suffix),
// so @maplibre/maplibre-react-native is never bundled for web.
//
// One component serves both map screens:
//   • MapHome → pass `regions` (FeatureCollection w/ fillColor/isMine/regionId/name) + onRegionPress
//   • Run     → pass `routeLine` (LineString) + followUser/showUser
import React from 'react';
import type { ViewStyle } from 'react-native';
import { Map, Camera, GeoJSONSource, Layer, UserLocation } from '@maplibre/maplibre-react-native';
import { MAP_STYLE_URL, MAP_FALLBACK_CENTER } from '../mapStyle';
import { useTheme } from '../ThemeProvider';

export interface TerritoryMapProps {
  style?: ViewStyle;
  center?: [number, number];
  zoom?: number;
  /** Region polygons (MapHome). Features carry properties.fillColor / isMine / regionId / name. */
  regions?: GeoJSON.FeatureCollection | null;
  onRegionPress?: (regionId: number, name: string) => void;
  /** Live run polyline (Run). */
  routeLine?: GeoJSON.Feature | null;
  routeColor?: string;
  /** Camera tracks the device location (Run). */
  followUser?: boolean;
  /** Render the blue user-location dot (Run). */
  showUser?: boolean;
}

export default function TerritoryMap({
  style,
  center,
  zoom = 12,
  regions,
  onRegionPress,
  routeLine,
  routeColor,
  followUser = false,
  showUser = false,
}: TerritoryMapProps) {
  const { palette } = useTheme();

  function handlePress(e: {
    features?: GeoJSON.Feature[];
    nativeEvent?: { features?: GeoJSON.Feature[] };
  }) {
    const features = e.features ?? e.nativeEvent?.features ?? [];
    const props = features[0]?.properties as { regionId?: number; name?: string } | undefined;
    if (props?.regionId != null && props.name && onRegionPress) {
      onRegionPress(Number(props.regionId), String(props.name));
    }
  }

  return (
    <Map
      style={[{ flex: 1 }, style]}
      mapStyle={MAP_STYLE_URL}
      logo={false}
      attribution
      compass={false}
    >
      <Camera
        center={followUser ? undefined : (center ?? MAP_FALLBACK_CENTER)}
        zoom={followUser ? 16 : zoom}
        trackUserLocation={followUser ? 'default' : undefined}
      />

      {showUser && <UserLocation />}

      {regions && regions.features.length > 0 && (
        <GeoJSONSource id="regions" data={regions} onPress={handlePress}>
          <Layer
            type="fill"
            id="regions-fill"
            source="regions"
            paint={{ 'fill-color': ['get', 'fillColor'], 'fill-opacity': 0.3 }}
          />
          <Layer
            type="line"
            id="regions-line"
            source="regions"
            paint={{
              'line-color': ['case', ['get', 'isMine'], palette.glowGold, palette.landEdge],
              'line-width': ['case', ['get', 'isMine'], 3, 1.5],
              'line-opacity': 0.85,
            }}
          />
        </GeoJSONSource>
      )}

      {routeLine && (
        <GeoJSONSource id="run-path" data={routeLine}>
          <Layer
            type="line"
            id="run-path-line"
            source="run-path"
            paint={{ 'line-color': routeColor ?? palette.blue, 'line-width': 6 }}
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
          />
        </GeoJSONSource>
      )}
    </Map>
  );
}
