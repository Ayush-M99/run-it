import { supabase } from '../supabase';
import type { TerritoryOwner, LeaderboardRow } from '../types';
import { previewOwners, previewLeaderboard } from '../preview';

// Today's live leader per region (current_region_leaders RPC).
export async function fetchTodayLeaders(date: string, preview: boolean): Promise<TerritoryOwner[]> {
  if (preview) return Object.values(previewOwners('today'));
  const { data, error } = await supabase.rpc('current_region_leaders', { p_date: date });
  if (error) throw error;
  return data ?? [];
}

// Yesterday's snapshot winner per region.
export async function fetchYesterdayWinners(
  date: string,
  preview: boolean,
): Promise<TerritoryOwner[]> {
  if (preview) return Object.values(previewOwners('yesterday'));
  const { data, error } = await supabase
    .from('daily_region_winners')
    .select('region_id,user_id,points')
    .eq('date', date);
  if (error) throw error;
  return data ?? [];
}

// Resolve display names for a set of user ids (RPC/winner rows have no name).
export async function fetchOwnerNames(ids: string[]): Promise<Record<string, string>> {
  if (ids.length === 0) return {};
  const { data, error } = await supabase
    .from('profiles')
    .select('user_id,display_name')
    .in('user_id', ids);
  if (error) throw error;
  const names: Record<string, string> = {};
  for (const p of data ?? []) names[p.user_id] = p.display_name;
  return names;
}

// A region's top-20 leaderboard for a date.
export async function fetchLeaderboard(
  regionId: number,
  date: string,
  preview: boolean,
): Promise<LeaderboardRow[]> {
  if (preview) return previewLeaderboard(regionId);
  const { data, error } = await supabase
    .from('region_scores')
    .select('user_id,points,distance_m,profiles!inner(display_name)')
    .eq('region_id', regionId)
    .eq('date', date)
    .order('points', { ascending: false })
    .limit(20);
  if (error) throw error;
  type RawRow = {
    user_id: string;
    points: number;
    distance_m: number;
    profiles: { display_name: string };
  };
  return ((data ?? []) as unknown as RawRow[]).map((r) => ({
    user_id: r.user_id,
    display_name: r.profiles?.display_name ?? 'unknown',
    points: r.points,
    distance_m: r.distance_m,
  }));
}
