import { supabase } from '../supabase';
import type { Region } from '../types';
import { PREVIEW_REGIONS } from '../preview';

// All regions as parsed polygons. Preview returns the mock set.
export async function fetchRegions(preview: boolean): Promise<Region[]> {
  if (preview) return PREVIEW_REGIONS;
  const { data, error } = await supabase.rpc('regions_as_geojson');
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    geom: JSON.parse(r.geojson) as GeoJSON.Polygon,
  }));
}
