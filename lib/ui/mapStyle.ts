// Keyless basemaps. CARTO's standard basemap tiles are free with attribution —
// no API key, nothing secret in the repo. Web uses Leaflet with these raster
// tiles; native uses MapLibre with the raster style built below.
export const CARTO_DARK_TILES = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
export const CARTO_LIGHT_TILES =
  'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

export const MAP_ATTRIBUTION = '© OpenStreetMap © CARTO';

// Default view (Manipal, Karnataka) when no region data is available yet.
export const MAP_FALLBACK_CENTER: [number, number] = [74.7875, 13.3535];
export const MAP_DEFAULT_ZOOM = 14;

// MapLibre (native) raster style backed by the same CARTO tiles. MapLibre has no
// {s} subdomain token, so we expand the four CDN subdomains explicitly.
export function cartoRasterStyle(theme: 'dark' | 'light' = 'dark') {
  const path = theme === 'dark' ? 'dark_all' : 'rastertiles/voyager';
  const tiles = ['a', 'b', 'c', 'd'].map(
    (s) => `https://${s}.basemaps.cartocdn.com/${path}/{z}/{x}/{y}.png`,
  );
  return {
    version: 8,
    // Free glyph server so MapLibre can render text (region capture labels).
    glyphs: 'https://fonts.openmaptiles.org/{fontstack}/{range}.pbf',
    sources: {
      carto: { type: 'raster', tiles, tileSize: 256, attribution: MAP_ATTRIBUTION },
    },
    layers: [{ id: 'carto-base', type: 'raster', source: 'carto' }],
  } as unknown as string;
}
