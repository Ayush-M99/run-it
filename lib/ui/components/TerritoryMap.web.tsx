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
import { darkPalette, lightPalette } from '../tokens';

type Pal = typeof darkPalette;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function polygonCentroid(g: GeoJSON.Geometry): [number, number] | null {
  if (g.type !== 'Polygon') return null;
  const ring = g.coordinates[0];
  let x = 0,
    y = 0;
  for (const [lng, lat] of ring) {
    x += lng;
    y += lat;
  }
  const n = ring.length || 1;
  return [x / n, y / n];
}

// Inject the live-leader pulse keyframes once (web only).
let pulseInjected = false;
function injectPulseStyle() {
  if (pulseInjected || typeof document === 'undefined') return;
  pulseInjected = true;
  const s = document.createElement('style');
  s.textContent =
    '@keyframes runit-pulse{0%{transform:translateX(-50%) scale(1);opacity:.5}70%{transform:translateX(-50%) scale(1.6);opacity:0}100%{opacity:0}}';
  document.head.appendChild(s);
}

function pinHTML(m: TerritoryMarker, pal: Pal): string {
  const haloAnim = m.live ? 'animation:runit-pulse 1.6s ease-in-out infinite;' : '';
  const halo = `<div style="position:absolute;left:50%;top:-6px;width:56px;height:56px;border-radius:50%;filter:blur(9px);opacity:.5;transform:translateX(-50%);background:${m.color};${haloAnim}"></div>`;
  const shadow = `<div style="position:absolute;left:50%;top:47px;width:22px;height:7px;border-radius:50%;background:rgba(0,0,0,.45);filter:blur(3px);transform:translateX(-50%)"></div>`;
  const face = m.isMine ? `box-shadow:0 0 0 2px ${pal.mapMine} inset;` : '';
  const sub = m.sub
    ? `<div style="position:absolute;left:50%;top:44px;transform:translateX(-50%);font:700 10px 'SpaceGrotesk-Bold',system-ui;color:${pal.onPin};background:${pal.pinSubBg};border:1px solid ${pal.pinBorder};padding:1px 7px;border-radius:999px;white-space:nowrap">${esc(m.sub)}</div>`
    : '';
  return (
    `<div style="position:relative;width:42px;height:54px">` +
    shadow +
    halo +
    `<div style="position:absolute;top:0;left:0;width:42px;height:42px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${m.color};box-shadow:0 10px 16px rgba(0,0,0,.55);overflow:hidden">` +
    `<div style="position:absolute;inset:0;background:radial-gradient(58% 48% at 32% 26%,rgba(255,255,255,.6),transparent 60%)"></div>` +
    `</div>` +
    `<div style="position:absolute;top:6px;left:6px;width:30px;height:30px;border-radius:50%;background:${pal.pinFace};display:flex;align-items:center;justify-content:center;font:700 14px 'SpaceGrotesk-Bold',system-ui;color:${pal.onPin};${face}">${esc(m.initial)}</div>` +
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
  heatCells,
}: TerritoryMapProps) {
  const pal = theme === 'light' ? lightPalette : darkPalette;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const regionLayerRef = useRef<L.GeoJSON | null>(null);
  const labelLayerRef = useRef<L.LayerGroup | null>(null);
  const heatLayerRef = useRef<L.LayerGroup | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.Polyline | null>(null);
  const userDotRef = useRef<L.CircleMarker | null>(null);

  const onPressRef = useRef(onRegionPress);
  onPressRef.current = onRegionPress;

  // init once
  useEffect(() => {
    injectPulseStyle();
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
    syncHeat();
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
        const c = (f?.properties as { fillColor?: string })?.fillColor ?? pal.mapNeutral;
        const mine = (f?.properties as { isMine?: boolean })?.isMine;
        return {
          color: mine ? pal.mapMine : c,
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

    // "Captured by X" labels at owned-region centroids.
    if (labelLayerRef.current) {
      labelLayerRef.current.remove();
      labelLayerRef.current = null;
    }
    const labels = L.layerGroup();
    for (const f of regions.features) {
      const lbl = (f.properties as { captureLabel?: string })?.captureLabel;
      if (!lbl) continue;
      const c = polygonCentroid(f.geometry);
      if (!c) continue;
      const icon = L.divIcon({
        className: '',
        html: `<div style="font:700 10px 'SpaceGrotesk-Bold',system-ui;color:${pal.text};background:${pal.glass};border:1px solid ${pal.line};padding:2px 8px;border-radius:8px;white-space:nowrap;transform:translate(-50%,-50%);box-shadow:0 4px 10px rgba(0,0,0,.3)">${esc(lbl)}</div>`,
        iconSize: [0, 0],
      });
      L.marker([c[1], c[0]], { icon, interactive: false }).addTo(labels);
    }
    labels.addTo(map);
    labelLayerRef.current = labels;
  }

  function syncHeat() {
    const map = mapRef.current;
    if (!map) return;
    if (heatLayerRef.current) {
      heatLayerRef.current.remove();
      heatLayerRef.current = null;
    }
    if (!heatCells || heatCells.length === 0) return;
    const group = L.layerGroup();
    for (const c of heatCells) {
      L.circle([c.lat, c.lng], {
        radius: 45 + c.weight * 22,
        color: pal.mapRoute,
        weight: 0,
        fillColor: pal.mapRoute,
        fillOpacity: 0.1,
      }).addTo(group);
    }
    group.addTo(map);
    heatLayerRef.current = group;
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
        html: pinHTML(m, pal),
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
      { color: routeColor ?? pal.mapRoute, weight: 6, lineCap: 'round', lineJoin: 'round' },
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
    // Re-sync overlays so themed colors (mine ring, neutral fill, route, pins)
    // follow the basemap swap.
    syncHeat();
    syncRegions();
    syncMarkers();
    syncRoute();
    if (userDotRef.current) {
      userDotRef.current.setStyle({ color: pal.onPin, fillColor: routeColor ?? pal.mapRoute });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);

  useEffect(() => {
    syncRegions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regions]);
  useEffect(() => {
    syncHeat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heatCells]);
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
          color: pal.onPin,
          weight: 2,
          fillColor: routeColor ?? pal.mapRoute,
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
      <div ref={containerRef} style={{ position: 'absolute', inset: 0, background: pal.bg }} />
    </View>
  );
}
