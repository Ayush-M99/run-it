// Web territory map — Leaflet + CARTO raster tiles, no API key.
// Metro resolves this for web; native uses TerritoryMap.tsx (MapLibre).
// Renders into a raw DOM container (react-native-web renders to the DOM).
import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CARTO_DARK_TILES,
  CARTO_LIGHT_TILES,
  MAP_ATTRIBUTION,
  MAP_FALLBACK_CENTER,
  MAP_DEFAULT_ZOOM,
} from '../mapStyle';
import type { TerritoryMapProps, TerritoryMarker } from './TerritoryMap';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function pinHTML(m: TerritoryMarker): string {
  const halo = `<div style="position:absolute;left:50%;top:-6px;width:56px;height:56px;border-radius:50%;filter:blur(9px);opacity:.55;transform:translateX(-50%);background:${m.color}"></div>`;
  const face = m.isMine ? 'box-shadow:0 0 0 2px #FFD84A inset;' : '';
  const sub = m.sub
    ? `<div style="position:absolute;left:50%;top:44px;transform:translateX(-50%);font:700 10px 'SpaceGrotesk-Bold',system-ui;color:#fff;background:rgba(8,11,18,.74);border:1px solid rgba(255,255,255,.12);padding:1px 7px;border-radius:999px;white-space:nowrap">${esc(m.sub)}</div>`
    : '';
  return (
    `<div style="position:relative;width:42px;height:54px">` +
    halo +
    `<div style="position:absolute;top:0;left:0;width:42px;height:42px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${m.color};box-shadow:0 10px 16px rgba(0,0,0,.55);overflow:hidden">` +
    `<div style="position:absolute;inset:0;background:radial-gradient(58% 48% at 32% 26%,rgba(255,255,255,.6),transparent 60%)"></div>` +
    `</div>` +
    `<div style="position:absolute;top:6px;left:6px;width:30px;height:30px;border-radius:50%;background:rgba(8,11,18,.5);display:flex;align-items:center;justify-content:center;font:700 14px 'SpaceGrotesk-Bold',system-ui;color:#fff;${face}">${esc(m.initial)}</div>` +
    sub +
    `</div>`
  );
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
  showUser = false,
}: TerritoryMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const regionLayerRef = useRef<L.GeoJSON | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.Polyline | null>(null);
  const userDotRef = useRef<L.CircleMarker | null>(null);

  const onPressRef = useRef(onRegionPress);
  onPressRef.current = onRegionPress;

  // init once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: true,
      center: center ? [center[1], center[0]] : [MAP_FALLBACK_CENTER[1], MAP_FALLBACK_CENTER[0]],
      zoom,
    });
    mapRef.current = map;
    tileRef.current = L.tileLayer(theme === 'light' ? CARTO_LIGHT_TILES : CARTO_DARK_TILES, {
      attribution: MAP_ATTRIBUTION,
      subdomains: 'abcd',
      maxZoom: 20,
    }).addTo(map);
    L.control.zoom({ position: 'topright' }).addTo(map);
    syncRegions();
    syncMarkers();
    syncRoute();
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function syncRegions() {
    const map = mapRef.current;
    if (!map) return;
    if (regionLayerRef.current) {
      regionLayerRef.current.remove();
      regionLayerRef.current = null;
    }
    if (!regions || regions.features.length === 0) return;
    regionLayerRef.current = L.geoJSON(regions, {
      style: (f) => {
        const c = (f?.properties as { fillColor?: string })?.fillColor ?? '#5b9bd5';
        const mine = (f?.properties as { isMine?: boolean })?.isMine;
        return {
          color: mine ? '#FFD84A' : c,
          weight: mine ? 2 : 1,
          opacity: 0.55,
          fillColor: c,
          fillOpacity: 0.12,
        };
      },
      onEachFeature: (f, layer) => {
        const p = f.properties as { regionId?: number; name?: string };
        if (p?.regionId != null && p.name) {
          layer.on('click', () => onPressRef.current?.(Number(p.regionId), String(p.name)));
        }
      },
    }).addTo(map);
  }

  function syncMarkers() {
    const map = mapRef.current;
    if (!map) return;
    if (markerLayerRef.current) {
      markerLayerRef.current.remove();
      markerLayerRef.current = null;
    }
    if (!markers || markers.length === 0) return;
    const group = L.layerGroup();
    for (const m of markers) {
      const icon = L.divIcon({
        className: '',
        html: pinHTML(m),
        iconSize: [42, 54],
        iconAnchor: [21, 42],
      });
      const mk = L.marker([m.lat, m.lng], { icon, riseOnHover: true });
      mk.on('click', () => onPressRef.current?.(m.id, m.name));
      group.addLayer(mk);
    }
    group.addTo(map);
    markerLayerRef.current = group;
  }

  function syncRoute() {
    const map = mapRef.current;
    if (!map) return;
    if (routeLayerRef.current) {
      routeLayerRef.current.remove();
      routeLayerRef.current = null;
    }
    const coords = (routeLine?.geometry as GeoJSON.LineString | undefined)?.coordinates;
    if (!coords || coords.length < 2) return;
    routeLayerRef.current = L.polyline(
      coords.map((c) => [c[1], c[0]]),
      { color: routeColor ?? '#FB4D7D', weight: 6, lineCap: 'round', lineJoin: 'round' },
    ).addTo(map);
  }

  // swap basemap tiles when the theme changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) tileRef.current.remove();
    tileRef.current = L.tileLayer(theme === 'light' ? CARTO_LIGHT_TILES : CARTO_DARK_TILES, {
      attribution: MAP_ATTRIBUTION,
      subdomains: 'abcd',
      maxZoom: 20,
    }).addTo(map);
  }, [theme]);

  useEffect(() => {
    syncRegions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regions]);
  useEffect(() => {
    syncMarkers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markers]);
  useEffect(() => {
    syncRoute();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeLine, routeColor]);

  // recenter / follow + optional user dot
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !center) return;
    map.setView([center[1], center[0]], zoom, { animate: true });
    if (showUser) {
      if (!userDotRef.current) {
        userDotRef.current = L.circleMarker([center[1], center[0]], {
          radius: 7,
          color: '#fff',
          weight: 2,
          fillColor: routeColor ?? '#FB4D7D',
          fillOpacity: 1,
        }).addTo(map);
      } else {
        userDotRef.current.setLatLng([center[1], center[0]]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center?.[0], center?.[1], zoom, showUser]);

  return (
    <View style={[{ flex: 1, overflow: 'hidden' }, style]}>
      <div ref={containerRef} style={{ position: 'absolute', inset: 0, background: '#0A0E16' }} />
    </View>
  );
}
