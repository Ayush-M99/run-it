import { supabase } from '../supabase';
import type { HeatCell } from '../types';
import { previewHeatmap } from '../preview';

// Coarse run-density cells within a bbox [minLng, minLat, maxLng, maxLat].
export async function fetchHeatmap(
  preview: boolean,
  bbox: [number, number, number, number],
): Promise<HeatCell[]> {
  if (preview) return previewHeatmap();
  const [minLng, minLat, maxLng, maxLat] = bbox;
  const { data, error } = await supabase.rpc('run_heatmap', {
    p_min_lng: minLng,
    p_min_lat: minLat,
    p_max_lng: maxLng,
    p_max_lat: maxLat,
  });
  if (error) throw error;
  return (data ?? []) as HeatCell[];
}
