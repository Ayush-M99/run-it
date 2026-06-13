// Web territory map — maplibre-gl + OpenFreeMap, no API key.
// Metro resolves this file for web; the native build uses TerritoryMap.tsx.
// Renders a real interactive map into a raw DOM container (react-native-web
// renders to the DOM, so a <div> nested in the RN tree is valid).
import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MAP_STYLE_URL, MAP_FALLBACK_CENTER } from '../mapStyle';
import { useTheme } from '../ThemeProvider';
import type { TerritoryMapProps } from './TerritoryMap';

const EMPTY_FC: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const loadedRef = useRef(false);

  // Latest props in refs so the map's async 'load' handler (registered once)
  // always reads current data, not a stale first-render closure.
  const regionsRef = useRef(regions);
  const routeRef = useRef(routeLine);
  const routeColorRef = useRef(routeColor);
  const paletteRef = useRef(palette);
  const onRegionPressRef = useRef(onRegionPress);
  regionsRef.current = regions;
  routeRef.current = routeLine;
  routeColorRef.current = routeColor;
  paletteRef.current = palette;
  onRegionPressRef.current = onRegionPress;

  function syncRegions() {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const data = (regionsRef.current ?? EMPTY_FC) as GeoJSON.FeatureCollection;
    const existing = map.getSource('regions') as maplibregl.GeoJSONSource | undefined;
    if (existing) {
      existing.setData(data);
      return;
    }
    map.addSource('regions', { type: 'geojson', data });
    map.addLayer({
      id: 'regions-fill',
      type: 'fill',
      source: 'regions',
      paint: { 'fill-color': ['get', 'fillColor'], 'fill-opacity': 0.4 } as never,
    });
    map.addLayer({
      id: 'regions-line',
      type: 'line',
      source: 'regions',
      paint: {
        'line-color': [
          'case',
          ['get', 'isMine'],
          paletteRef.current.glowGold,
          paletteRef.current.landEdge,
        ],
        'line-width': ['case', ['get', 'isMine'], 3, 1.5],
        'line-opacity': 0.9,
      } as never,
    });
  }

  function syncRoute() {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const route = routeRef.current;
    const existing = map.getSource('run-path') as maplibregl.GeoJSONSource | undefined;
    if (!route) {
      if (existing) existing.setData(EMPTY_FC);
      return;
    }
    if (existing) {
      existing.setData(route as GeoJSON.Feature);
      return;
    }
    map.addSource('run-path', { type: 'geojson', data: route as GeoJSON.Feature });
    map.addLayer({
      id: 'run-path-line',
      type: 'line',
      source: 'run-path',
      paint: {
        'line-color': routeColorRef.current ?? paletteRef.current.blue,
        'line-width': 6,
      } as never,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
    });
  }

  // init once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: MAP_STYLE_URL,
      center: center ?? MAP_FALLBACK_CENTER,
      zoom,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    if (showUser) {
      map.addControl(
        new maplibregl.GeolocateControl({
          positionOptions: { enableHighAccuracy: true },
          trackUserLocation: true,
          showUserLocation: true,
        }),
        'top-right',
      );
    }

    map.on('load', () => {
      loadedRef.current = true;
      syncRegions();
      syncRoute();
    });
    map.on('click', 'regions-fill', (e) => {
      const f = e.features?.[0];
      const props = f?.properties as { regionId?: number; name?: string } | undefined;
      if (props?.regionId != null && props.name) {
        onRegionPressRef.current?.(Number(props.regionId), String(props.name));
      }
    });
    map.on('mouseenter', 'regions-fill', () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'regions-fill', () => {
      map.getCanvas().style.cursor = '';
    });

    return () => {
      map.remove();
      mapRef.current = null;
      loadedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    syncRegions();
  }, [regions]);

  useEffect(() => {
    syncRoute();
  }, [routeLine, routeColor]);

  // follow / recenter
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !center) return;
    map.easeTo({ center, zoom, duration: followUser ? 600 : 800 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center?.[0], center?.[1], zoom, followUser]);

  return (
    <View style={[{ flex: 1, overflow: 'hidden' }, style]}>
      <div
        ref={containerRef}
        style={{ position: 'absolute', inset: 0, backgroundColor: palette.landFill }}
      />
    </View>
  );
}
