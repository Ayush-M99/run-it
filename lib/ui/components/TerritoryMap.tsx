// Native (iOS/Android) territory map — MapLibre + CARTO dark raster tiles, no key.
// The web build resolves TerritoryMap.web.tsx (Leaflet) instead.
//
// One component, two screens:
//   • MapHome → `markers` (leader pin per region) + optional faint `regions` underlay
//   • Run     → `routeLine` + followUser/showUser
import React from 'react';
import type { ViewStyle } from 'react-native';
import { Map, Camera, GeoJSONSource, Layer, UserLocation } from '@maplibre/maplibre-react-native';
import { cartoRasterStyle, MAP_FALLBACK_CENTER, MAP_DEFAULT_ZOOM } from '../mapStyle';

export interface TerritoryMarker {
  id: number;
  name: string;
  lng: number;
  lat: number;
  color: string;
  initial: string;
  sub?: string;
  isMine?: boolean;
}

export interface TerritoryMapProps {
  style?: ViewStyle;
  center?: [number, number];
  zoom?: number;
  theme?: 'dark' | 'light';
  /** Faint region polygons under the pins (optional). */
  regions?: GeoJSON.FeatureCollection | null;
  /** Leader pins (the primary signal). */
  markers?: TerritoryMarker[];
  onRegionPress?: (regionId: number, name: string) => void;
  /** Live run polyline (Run). */
  routeLine?: GeoJSON.Feature | null;
  routeColor?: string;
  followUser?: boolean;
  showUser?: boolean;
}

function markersToFC(markers: TerritoryMarker[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: markers.map((m) => ({
      type: 'Feature',
      id: m.id,
      properties: { regionId: m.id, name: m.name, color: m.color, isMine: !!m.isMine },
      geometry: { type: 'Point', coordinates: [m.lng, m.lat] },
    })),
  };
}

export default function TerritoryMap({
  style,
  center,
  zoom = MAP_DEFAULT_ZOOM,
  theme = 'dark',
  regions,
  markers,
  onRegionPress,
  routeLine,
  routeColor,
  followUser = false,
  showUser = false,
}: TerritoryMapProps) {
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
      mapStyle={cartoRasterStyle(theme)}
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
            paint={{ 'fill-color': ['get', 'fillColor'], 'fill-opacity': 0.14 }}
          />
          <Layer
            type="line"
            id="regions-line"
            source="regions"
            paint={{ 'line-color': ['get', 'fillColor'], 'line-width': 1, 'line-opacity': 0.5 }}
          />
        </GeoJSONSource>
      )}

      {markers && markers.length > 0 && (
        <GeoJSONSource id="markers" data={markersToFC(markers)} onPress={handlePress}>
          <Layer
            type="circle"
            id="markers-ring"
            source="markers"
            filter={['==', ['get', 'isMine'], true]}
            paint={{ 'circle-radius': 17, 'circle-color': '#FFD84A', 'circle-opacity': 0.25 }}
          />
          <Layer
            type="circle"
            id="markers-dot"
            source="markers"
            paint={{
              'circle-radius': 9,
              'circle-color': ['get', 'color'],
              'circle-stroke-width': 2.5,
              'circle-stroke-color': '#FFFFFF',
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
            paint={{ 'line-color': routeColor ?? '#FB4D7D', 'line-width': 6 }}
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
          />
        </GeoJSONSource>
      )}
    </Map>
  );
}
