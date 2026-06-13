// Keyless basemap. OpenFreeMap serves free MapLibre vector tiles with no API
// key, no signup, and no usage caps — so nothing secret ever lands in the repo.
// "liberty" is a balanced general-purpose style that reads well under our
// parchment UI chrome. If you ever need guaranteed uptime / high volume, see the
// self-host note in README.md (swap this one URL for your own endpoint).
export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

// OpenStreetMap data licence requires visible attribution. The map components
// keep the built-in attribution control enabled; this constant is for any place
// we render attribution ourselves (e.g. the keyless preview fallback).
export const MAP_ATTRIBUTION = '© OpenStreetMap contributors';

// Reasonable default view when no region data is available yet (lower Manhattan).
export const MAP_FALLBACK_CENTER: [number, number] = [-74.006, 40.7128];
