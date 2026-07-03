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
import { darkPalette, lightPalette } from '../tokens';
import type { HeatCell } from '../../types';

export interface TerritoryMarker {
  id: number;
  name: string;
  lng: number;
  lat: number;
  color: string;
  initial: string;
  sub?: string;
  isMine?: boolean;
  /** Today's #1 leader for this region — gets a soft glow. */
  live?: boolean;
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
  /** Camera tracks the user (native). Web approximates by feeding `center`. */
  followUser?: boolean;
  showUser?: boolean;
  /** Coarse run-density cells to render as a soft heat layer. */
  heatCells?: HeatCell[];
}

function heatToFC(cells: HeatCell[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: cells.map((c) => ({
      type: 'Feature',
      properties: { w: c.weight },
      geometry: { type: 'Point', coordinates: [c.lng, c.lat] },
    })),
  };
}

function markersToFC(markers: TerritoryMarker[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: markers.map((m) => ({
      type: 'Feature',
      id: m.id,
      properties: {
        regionId: m.id,
        name: m.name,
        color: m.color,
        initial: m.initial,
        sub: m.sub ?? '',
        isMine: !!m.isMine,
        live: !!m.live,
      },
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
  heatCells,
}: TerritoryMapProps) {
  const pal = theme === 'light' ? lightPalette : darkPalette;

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

      {heatCells && heatCells.length > 0 && (
        <GeoJSONSource id="heat" data={heatToFC(heatCells)}>
          <Layer
            type="circle"
            id="heat-circles"
            source="heat"
            paint={{
              'circle-radius': ['interpolate', ['linear'], ['get', 'w'], 1, 8, 10, 26],
              'circle-color': pal.mapRoute,
              'circle-opacity': 0.16,
              'circle-blur': 1,
            }}
          />
        </GeoJSONSource>
      )}

      {regions && regions.features.length > 0 && (
        <GeoJSONSource id="regions" data={regions} onPress={handlePress}>
          <Layer
            type="fill"
            id="regions-fill"
            source="regions"
            paint={{ 'fill-color': ['get', 'fillColor'], 'fill-opacity': 0.14 }}
          />
          {/* Owned territory reads as yours at a glance: gold, heavier outline —
              mirrors the web build's `mine ? pal.mapMine : c` treatment. */}
          <Layer
            type="line"
            id="regions-line"
            source="regions"
            paint={{
              'line-color': [
                'case',
                ['==', ['get', 'isMine'], true],
                pal.mapMine,
                ['get', 'fillColor'],
              ],
              'line-width': ['case', ['==', ['get', 'isMine'], true], 2, 1],
              'line-opacity': ['case', ['==', ['get', 'isMine'], true], 0.9, 0.5],
            }}
          />
          <Layer
            type="symbol"
            id="regions-label"
            source="regions"
            filter={['!=', ['get', 'captureLabel'], '']}
            layout={{
              'text-field': ['get', 'captureLabel'],
              'text-font': ['Noto Sans Regular'],
              'text-size': 11,
              'text-max-width': 8,
            }}
            paint={{
              'text-color': pal.text,
              'text-halo-color': pal.bg,
              'text-halo-width': 1.4,
            }}
          />
        </GeoJSONSource>
      )}

      {markers && markers.length > 0 && (
        <GeoJSONSource id="markers" data={markersToFC(markers)} onPress={handlePress}>
          <Layer
            type="circle"
            id="markers-shadow"
            source="markers"
            paint={{
              'circle-radius': 11,
              'circle-color': '#000',
              'circle-opacity': 0.28,
              'circle-blur': 0.6,
              'circle-translate': [0, 3],
            }}
          />
          <Layer
            type="circle"
            id="markers-live"
            source="markers"
            filter={['==', ['get', 'live'], true]}
            paint={{
              'circle-radius': 20,
              'circle-color': ['get', 'color'],
              'circle-opacity': 0.22,
              'circle-blur': 0.8,
            }}
          />
          <Layer
            type="circle"
            id="markers-ring"
            source="markers"
            filter={['==', ['get', 'isMine'], true]}
            paint={{
              'circle-radius': 16,
              'circle-opacity': 0,
              'circle-stroke-width': 2.5,
              'circle-stroke-color': pal.mapMine,
            }}
          />
          <Layer
            type="circle"
            id="markers-dot"
            source="markers"
            paint={{
              'circle-radius': 13,
              'circle-color': ['get', 'color'],
              'circle-stroke-width': 2.5,
              'circle-stroke-color': pal.onPin,
            }}
          />
          {/* Dark face + owner initial + points pill: the "who leads here"
              signal the web pins carry — parity for the flagship screen. */}
          <Layer
            type="circle"
            id="markers-face"
            source="markers"
            paint={{ 'circle-radius': 10, 'circle-color': pal.pinFace }}
          />
          <Layer
            type="symbol"
            id="markers-initial"
            source="markers"
            layout={{
              'text-field': ['get', 'initial'],
              'text-font': ['Noto Sans Bold'],
              'text-size': 13,
              'text-allow-overlap': true,
            }}
            paint={{ 'text-color': pal.onPin }}
          />
          <Layer
            type="symbol"
            id="markers-sub"
            source="markers"
            filter={['!=', ['get', 'sub'], '']}
            layout={{
              'text-field': ['get', 'sub'],
              'text-font': ['Noto Sans Bold'],
              'text-size': 10,
              'text-offset': [0, 2.1],
              'text-allow-overlap': true,
            }}
            paint={{
              'text-color': pal.onPin,
              'text-halo-color': pal.pinSubBg,
              'text-halo-width': 2,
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
            paint={{ 'line-color': routeColor ?? pal.mapRoute, 'line-width': 6 }}
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
          />
        </GeoJSONSource>
      )}
    </Map>
  );
}
