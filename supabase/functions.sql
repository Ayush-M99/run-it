-- Run-It server-side functions. Paste after schema.sql.
-- Idempotent: safe to re-run.

-- ─── regions_as_geojson: emit regions for the map client ─────────────────────

create or replace function public.regions_as_geojson()
returns table(id int, name text, geojson text)
language sql
stable
security definer set search_path = public
as $$
  select id, name, st_asgeojson(geom)::text from regions;
$$;

grant execute on function public.regions_as_geojson() to anon, authenticated;

-- ─── process_run: attribute a run's distance to each region it crosses ──────
-- Builds a LINESTRING from run_points, intersects against every region,
-- sums per-region length in geography (meters), upserts region_scores
-- for the user's current_date, marks run.processed_at.
-- Returns the region points this run earned. Idempotent: the FOR UPDATE row
-- lock + processed_at guard make repeat calls (client retry, crash replay, or
-- a user invoking the RPC directly) score nothing — they just return the
-- credit stored on the first pass, so a run can never be counted twice.

-- The return type changed (void → int); create-or-replace cannot do that.
drop function if exists public.process_run(uuid);

create function public.process_run(p_run_id uuid)
returns int
language plpgsql
security definer set search_path = public
as $$
declare
  v_user_id uuid;
  v_date date;
  v_processed timestamptz;
  v_prior_credit int;
  v_points int;
begin
  -- Authorize: only the owner (or the service role) may process.
  -- Use the run's start date (not current_date) so backfilled / synthetic runs
  -- attribute to the day they happened.
  select user_id, (started_at at time zone 'UTC')::date, processed_at, points_credited
    into v_user_id, v_date, v_processed, v_prior_credit
    from runs where id = p_run_id
    for update;
  if v_user_id is null then
    raise exception 'run % not found', p_run_id;
  end if;
  if auth.uid() is not null and auth.uid() <> v_user_id then
    raise exception 'not authorized to process run %', p_run_id;
  end if;
  if v_processed is not null then
    return v_prior_credit;
  end if;

  with line as (
    select st_makeline(geom order by ts) as geom
    from run_points
    where run_id = p_run_id
  ),
  -- ST_Intersection of a LineString with a Polygon can return a MultiLineString.
  -- ST_CollectionExtract(g, 2) keeps only the line components, dropping any
  -- degenerate points so ST_Length(geography) is well-defined.
  segments as (
    -- ST_MakeValid is defensive: OSM polygons sometimes self-intersect, which
    -- crashes ST_Intersection with a TopologyException. Repairing on read is
    -- ~free for the small region count and lets bad data still produce results.
    select r.id as region_id,
           coalesce(
             st_length(
               st_collectionextract(
                 st_intersection(line.geom, st_makevalid(r.geom)),
                 2
               )::geography
             ),
             0
           )::numeric as dist_m
    from regions r, line
    where st_intersects(line.geom, st_makevalid(r.geom))
  ),
  scored as (
    select s.region_id, s.dist_m, floor(s.dist_m / 10)::int as pts
    from segments s
    where s.dist_m > 0
  ),
  -- Data-modifying CTEs always execute, even when the outer query doesn't
  -- reference them — so the upsert runs and the outer SELECT sums the credit.
  upsert as (
    insert into region_scores as rs (region_id, user_id, date, distance_m, points)
    select scored.region_id, v_user_id, v_date, scored.dist_m, scored.pts
    from scored
    on conflict (region_id, user_id, date)
    do update set
      distance_m = rs.distance_m + excluded.distance_m,
      points     = rs.points     + excluded.points
  )
  select coalesce(sum(scored.pts), 0)::int into v_points from scored;

  update runs set processed_at = now(), points_credited = v_points where id = p_run_id;
  return v_points;
end;
$$;

grant execute on function public.process_run(uuid) to authenticated;

-- ─── current_region_leaders: live leader per region for a given date ───────
-- Used by the home map so today's live leaders can color regions before the
-- midnight daily snapshot runs.

create or replace function public.current_region_leaders(p_date date default current_date)
returns table(region_id int, user_id uuid, points int, distance_m numeric)
language sql
stable
security definer set search_path = public
as $$
  with ranked as (
    select
      rs.region_id,
      rs.user_id,
      rs.points,
      rs.distance_m,
      row_number() over (
        partition by rs.region_id
        order by rs.points desc, rs.distance_m desc, rs.user_id
      ) as rk
    from region_scores rs
    where rs.date = p_date and rs.points > 0
  )
  select ranked.region_id, ranked.user_id, ranked.points, ranked.distance_m
  from ranked
  where ranked.rk = 1;
$$;

grant execute on function public.current_region_leaders(date) to anon, authenticated;

-- ─── snapshot_daily_winners: pick top scorer per region for a given date ────
-- Idempotent on (region_id, date).

create or replace function public.snapshot_daily_winners(p_date date default current_date - 1)
returns int
language plpgsql
security definer set search_path = public
as $$
declare
  v_count int;
begin
  with ranked as (
    -- Tie-break MUST match current_region_leaders (points desc, distance_m desc,
    -- user_id) so the live leader the map shows all day is the same user the
    -- midnight snapshot records as the winner.
    select region_id, user_id, points,
           row_number() over (
             partition by region_id
             order by points desc, distance_m desc, user_id
           ) as rk
    from region_scores
    where date = p_date and points > 0
  )
  insert into daily_region_winners (region_id, date, user_id, points)
  select region_id, p_date, user_id, points from ranked where rk = 1
  on conflict (region_id, date)
  do update set user_id = excluded.user_id, points = excluded.points;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.snapshot_daily_winners(date) from public, anon, authenticated;
