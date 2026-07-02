// TanStack Query hooks over the API layer. These replace the per-screen
// useEffect+fetch pattern: results are cached and deduped across screens, so
// regions/leaders are fetched once and shared. Realtime changes invalidate the
// relevant key (see screens) instead of manual setState.
import { useQuery } from '@tanstack/react-query';
import * as api from '../api';

const FIVE_MIN = 5 * 60_000;

export function useRegions(preview: boolean) {
  return useQuery({
    queryKey: ['regions', preview],
    queryFn: () => api.fetchRegions(preview),
    staleTime: FIVE_MIN,
  });
}

export function useTodayLeaders(date: string, preview: boolean) {
  return useQuery({
    queryKey: ['todayLeaders', date, preview],
    queryFn: () => api.fetchTodayLeaders(date, preview),
  });
}

export function useYesterdayWinners(date: string, preview: boolean) {
  return useQuery({
    queryKey: ['yesterdayWinners', date, preview],
    queryFn: () => api.fetchYesterdayWinners(date, preview),
  });
}

export function useOwnerNames(ids: string[]) {
  const sorted = [...ids].sort();
  return useQuery({
    queryKey: ['ownerNames', sorted.join(',')],
    queryFn: () => api.fetchOwnerNames(sorted),
    enabled: sorted.length > 0,
    staleTime: FIVE_MIN,
  });
}

export function useLeaderboard(regionId: number, date: string, preview: boolean) {
  return useQuery({
    queryKey: ['leaderboard', regionId, date, preview],
    queryFn: () => api.fetchLeaderboard(regionId, date, preview),
  });
}

export function useProfileStats(
  userId: string | undefined,
  email: string | undefined,
  preview: boolean,
) {
  return useQuery({
    queryKey: ['profileStats', userId, preview],
    queryFn: () => api.fetchProfileStats(userId as string, email, preview),
    enabled: !!userId,
  });
}

export function useRecentRuns(userId: string | undefined, preview: boolean) {
  return useQuery({
    queryKey: ['recentRuns', userId, preview],
    queryFn: () => api.fetchRecentRuns(userId as string, preview),
    enabled: !!userId,
  });
}

export function useMarathons(preview: boolean, city?: string) {
  return useQuery({
    queryKey: ['marathons', city ?? 'all', preview],
    queryFn: () => api.fetchMarathons(preview, city),
    staleTime: FIVE_MIN,
  });
}

export function useMarathon(id: string, preview: boolean) {
  return useQuery({
    queryKey: ['marathon', id, preview],
    queryFn: () => api.fetchMarathon(id, preview),
  });
}

export function useMyRegistrations(userId: string | undefined, preview: boolean) {
  return useQuery({
    queryKey: ['myRegistrations', userId, preview],
    queryFn: () => api.fetchMyRegistrations(userId as string, preview),
    enabled: !!userId,
  });
}

export function useHeatmap(
  preview: boolean,
  bbox: [number, number, number, number],
  enabled: boolean,
) {
  return useQuery({
    queryKey: ['heatmap', preview, enabled ? bbox.map((n) => n.toFixed(3)).join(',') : 'off'],
    queryFn: () => api.fetchHeatmap(preview, bbox),
    enabled,
    staleTime: FIVE_MIN,
  });
}
