import { supabase } from '../supabase';
import type { ProfileStats, RecentRun } from '../types';
import { PREVIEW_PROFILE_STATS, PREVIEW_RECENT_RUNS } from '../preview';

export async function fetchProfileStats(
  userId: string,
  email: string | undefined,
  preview: boolean,
): Promise<ProfileStats> {
  if (preview) return PREVIEW_PROFILE_STATS;
  const today = new Date().toISOString().slice(0, 10);
  const [profile, runs, wins, leadingToday] = await Promise.all([
    supabase.from('profiles').select('display_name').eq('user_id', userId).single(),
    supabase.from('runs').select('distance_m', { count: 'exact' }).eq('user_id', userId),
    supabase
      .from('daily_region_winners')
      .select('region_id', { count: 'exact', head: true })
      .eq('user_id', userId),
    countLeadingRegions(userId, today),
  ]);
  const totalDist = (runs.data ?? []).reduce((sum, r) => sum + Number(r.distance_m ?? 0), 0);
  return {
    displayName: profile.data?.display_name ?? email ?? 'you',
    totalRuns: runs.count ?? 0,
    totalDistanceM: totalDist,
    regionsWon: wins.count ?? 0,
    regionsLeadingToday: leadingToday,
  };
}

// Set the user's runner-tag color override (null → neutral default).
export async function setMarkerColor(userId: string, color: string | null): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ marker_color: color })
    .eq('user_id', userId);
  if (error) throw error;
}

export async function fetchRecentRuns(userId: string, preview: boolean): Promise<RecentRun[]> {
  if (preview) return PREVIEW_RECENT_RUNS;
  const { data, error } = await supabase
    .from('runs')
    .select('id,started_at,distance_m')
    .eq('user_id', userId)
    .order('started_at', { ascending: false })
    .limit(5);
  if (error) throw error;
  return (data ?? []) as RecentRun[];
}

// How many regions this user currently tops today.
async function countLeadingRegions(userId: string, today: string): Promise<number> {
  const { data, error } = await supabase
    .from('region_scores')
    .select('region_id,user_id,points')
    .eq('date', today)
    .order('points', { ascending: false });
  if (error || !data) return 0;
  const topByRegion = new Map<number, string>();
  for (const r of data) if (!topByRegion.has(r.region_id)) topByRegion.set(r.region_id, r.user_id);
  let count = 0;
  for (const uid of topByRegion.values()) if (uid === userId) count++;
  return count;
}
