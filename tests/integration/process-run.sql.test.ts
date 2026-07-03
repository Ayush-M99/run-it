import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Client } from 'pg';
import { describe, expect, it } from 'vitest';

const dbUrl = process.env.TEST_DATABASE_URL;
const describeDb = dbUrl ? describe : describe.skip;

describeDb('process_run SQL integration', () => {
  it('attributes one synthetic run across two PostGIS regions', async () => {
    const client = new Client({ connectionString: dbUrl });
    await client.connect();

    try {
      await resetDatabase(client);

      const userId = '00000000-0000-4000-8000-000000000101';
      const runId = '00000000-0000-4000-8000-000000000201';
      const runDate = '2026-04-25';

      await client.query(
        `
          insert into auth.users (id, email, raw_user_meta_data)
          values ($1, 'runner@example.com', '{"display_name":"Runner"}'::jsonb)
        `,
        [userId],
      );

      await client.query(`
        insert into regions (id, name, geom)
        values
          (1, 'West', st_geomfromtext('POLYGON((0 0, 0.001 0, 0.001 0.001, 0 0.001, 0 0))', 4326)),
          (2, 'East', st_geomfromtext('POLYGON((0.001 0, 0.002 0, 0.002 0.001, 0.001 0.001, 0.001 0))', 4326))
      `);

      await client.query(
        `
          insert into runs (id, user_id, started_at, ended_at, distance_m)
          values ($1, $2, $3, $4, 180)
        `,
        [runId, userId, `${runDate}T10:00:00Z`, `${runDate}T10:05:00Z`],
      );

      await client.query(
        `
          insert into run_points (run_id, ts, geom)
          values
            ($1, $2, st_setsrid(st_makepoint(0.0002, 0.0005), 4326)),
            ($1, $3, st_setsrid(st_makepoint(0.0010, 0.0005), 4326)),
            ($1, $4, st_setsrid(st_makepoint(0.0018, 0.0005), 4326))
        `,
        [runId, `${runDate}T10:00:00Z`, `${runDate}T10:02:00Z`, `${runDate}T10:04:00Z`],
      );

      await client.query('select public.process_run($1::uuid)', [runId]);

      const processed = await client.query<{ processed_at: Date | null }>(
        'select processed_at from runs where id = $1',
        [runId],
      );
      expect(processed.rows[0]?.processed_at).toBeTruthy();

      const scores = await client.query<{
        region_id: number;
        user_id: string;
        date: string;
        distance_m: string;
        points: number;
      }>(
        `
          select region_id, user_id, date::text, distance_m, points
          from region_scores
          order by region_id
        `,
      );

      expect(scores.rows).toHaveLength(2);
      expect(scores.rows.map((row) => row.region_id)).toEqual([1, 2]);
      for (const row of scores.rows) {
        expect(row.user_id).toBe(userId);
        expect(row.date).toBe(runDate);
        expect(Number(row.distance_m)).toBeGreaterThan(80);
        expect(row.points).toBeGreaterThanOrEqual(8);
      }

      const leaders = await client.query<{
        region_id: number;
        user_id: string;
        points: number;
        distance_m: string;
      }>('select * from public.current_region_leaders($1::date) order by region_id', [runDate]);

      expect(leaders.rows).toHaveLength(2);
      expect(leaders.rows.every((row) => row.user_id === userId)).toBe(true);
    } finally {
      await client.end();
    }
  });

  // Regression for the tie-break fix: current_region_leaders and
  // snapshot_daily_winners must pick the SAME user when points tie. The lower
  // user_id (A) would win a (points, user_id) sort, but the higher distance (B)
  // must win a (points, distance_m desc, user_id) sort — both functions agree on B.
  it('breaks point ties identically for live leaders and the daily snapshot', async () => {
    const client = new Client({ connectionString: dbUrl });
    await client.connect();
    try {
      await resetDatabase(client);
      const userA = '00000000-0000-4000-8000-0000000000aa';
      const userB = '00000000-0000-4000-8000-0000000000bb';
      const date = '2026-04-25';
      await insertUser(client, userA, 'a@example.com');
      await insertUser(client, userB, 'b@example.com');
      await client.query(`
        insert into regions (id, name, geom)
        values (1, 'Tieville', st_geomfromtext('POLYGON((0 0, 0.001 0, 0.001 0.001, 0 0.001, 0 0))', 4326))
      `);
      // Tie on points (50); B ran farther (200 > 100).
      await client.query(
        `insert into region_scores (region_id, user_id, date, distance_m, points)
         values (1, $1, $3, 100, 50), (1, $2, $3, 200, 50)`,
        [userA, userB, date],
      );

      const live = await client.query<{ user_id: string }>(
        'select user_id from public.current_region_leaders($1::date) where region_id = 1',
        [date],
      );
      const written = await client.query<{ count: number }>(
        'select public.snapshot_daily_winners($1::date) as count',
        [date],
      );
      const snap = await client.query<{ user_id: string }>(
        'select user_id from daily_region_winners where region_id = 1 and date = $1',
        [date],
      );

      expect(live.rows[0]?.user_id).toBe(userB);
      expect(snap.rows[0]?.user_id).toBe(userB);
      expect(live.rows[0]?.user_id).toBe(snap.rows[0]?.user_id);
      expect(Number(written.rows[0]?.count)).toBe(1);
    } finally {
      await client.end();
    }
  });

  // process_run must be idempotent: a retry (or a user re-invoking the RPC on
  // their own run) must not add the run's distance to region_scores again.
  it('processes a run at most once — repeat calls credit zero points', async () => {
    const client = new Client({ connectionString: dbUrl });
    await client.connect();
    try {
      await resetDatabase(client);
      const userId = '00000000-0000-4000-8000-0000000000ee';
      const runId = '00000000-0000-4000-8000-0000000002ee';
      const date = '2026-04-25';
      await insertUser(client, userId, 'e@example.com');
      await client.query(`
        insert into regions (id, name, geom)
        values (1, 'Once', st_geomfromtext('POLYGON((0 0, 0.001 0, 0.001 0.001, 0 0.001, 0 0))', 4326))
      `);
      await client.query(
        `insert into runs (id, user_id, started_at, ended_at, distance_m) values ($1, $2, $3, $4, 100)`,
        [runId, userId, `${date}T10:00:00Z`, `${date}T10:05:00Z`],
      );
      await client.query(
        `insert into run_points (run_id, ts, geom) values
           ($1, $2, st_setsrid(st_makepoint(0.0001, 0.0005), 4326)),
           ($1, $3, st_setsrid(st_makepoint(0.0009, 0.0005), 4326))`,
        [runId, `${date}T10:00:00Z`, `${date}T10:02:00Z`],
      );

      const first = await client.query<{ credited: number }>(
        'select public.process_run($1::uuid) as credited',
        [runId],
      );
      const afterFirst = await client.query<{ points: number }>(
        'select points from region_scores where region_id = 1 and user_id = $1',
        [userId],
      );
      const second = await client.query<{ credited: number }>(
        'select public.process_run($1::uuid) as credited',
        [runId],
      );
      const afterSecond = await client.query<{ points: number }>(
        'select points from region_scores where region_id = 1 and user_id = $1',
        [userId],
      );

      expect(Number(first.rows[0]?.credited)).toBeGreaterThan(0);
      // Repeat calls return the stored credit without scoring anything again.
      expect(Number(second.rows[0]?.credited)).toBe(Number(first.rows[0]?.credited));
      expect(afterSecond.rows[0]?.points).toBe(afterFirst.rows[0]?.points);
    } finally {
      await client.end();
    }
  });

  // snapshot_daily_winners is idempotent on (region_id, date): re-running it
  // upserts rather than duplicating, and the winner is unchanged.
  it('snapshots winners idempotently', async () => {
    const client = new Client({ connectionString: dbUrl });
    await client.connect();
    try {
      await resetDatabase(client);
      const user = '00000000-0000-4000-8000-0000000000cc';
      const date = '2026-04-25';
      await insertUser(client, user, 'c@example.com');
      await client.query(`
        insert into regions (id, name, geom)
        values (1, 'Solo', st_geomfromtext('POLYGON((0 0, 0.001 0, 0.001 0.001, 0 0.001, 0 0))', 4326))
      `);
      await client.query(
        `insert into region_scores (region_id, user_id, date, distance_m, points) values (1, $1, $2, 120, 12)`,
        [user, date],
      );

      await client.query('select public.snapshot_daily_winners($1::date)', [date]);
      await client.query('select public.snapshot_daily_winners($1::date)', [date]);

      const rows = await client.query<{ user_id: string; points: number }>(
        'select user_id, points from daily_region_winners where date = $1',
        [date],
      );
      expect(rows.rows).toHaveLength(1);
      expect(rows.rows[0]?.user_id).toBe(user);
    } finally {
      await client.end();
    }
  });

  // A run that never enters any region is still marked processed, with no scores.
  it('processes a run that misses every region without creating scores', async () => {
    const client = new Client({ connectionString: dbUrl });
    await client.connect();
    try {
      await resetDatabase(client);
      const userId = '00000000-0000-4000-8000-0000000000dd';
      const runId = '00000000-0000-4000-8000-0000000002dd';
      const date = '2026-04-25';
      await insertUser(client, userId, 'd@example.com');
      await client.query(`
        insert into regions (id, name, geom)
        values (1, 'Far', st_geomfromtext('POLYGON((0 0, 0.001 0, 0.001 0.001, 0 0.001, 0 0))', 4326))
      `);
      await client.query(
        `insert into runs (id, user_id, started_at, ended_at, distance_m) values ($1, $2, $3, $4, 150)`,
        [runId, userId, `${date}T10:00:00Z`, `${date}T10:05:00Z`],
      );
      // Points far away (~lng/lat 5,5) — nowhere near region 1.
      await client.query(
        `insert into run_points (run_id, ts, geom) values
           ($1, $2, st_setsrid(st_makepoint(5.0, 5.0), 4326)),
           ($1, $3, st_setsrid(st_makepoint(5.001, 5.001), 4326))`,
        [runId, `${date}T10:00:00Z`, `${date}T10:02:00Z`],
      );

      await client.query('select public.process_run($1::uuid)', [runId]);

      const processed = await client.query<{ processed_at: Date | null }>(
        'select processed_at from runs where id = $1',
        [runId],
      );
      const scores = await client.query('select 1 from region_scores');
      expect(processed.rows[0]?.processed_at).toBeTruthy();
      expect(scores.rows).toHaveLength(0);
    } finally {
      await client.end();
    }
  });
});

async function insertUser(client: Client, id: string, email: string) {
  // Inserting into auth.users fires handle_new_user, creating the profiles row
  // that region_scores / daily_region_winners FK to.
  await client.query(
    `insert into auth.users (id, email, raw_user_meta_data)
     values ($1, $2, '{"display_name":"Runner"}'::jsonb)`,
    [id, email],
  );
}

async function resetDatabase(client: Client) {
  await client.query(`
    drop schema if exists auth cascade;
    drop table if exists
      public.daily_region_winners,
      public.region_scores,
      public.run_points,
      public.runs,
      public.regions,
      public.profiles
    cascade;
    drop function if exists public.handle_new_user() cascade;
    drop function if exists public.insert_region(text, text) cascade;
    drop function if exists public.regions_as_geojson() cascade;
    drop function if exists public.process_run(uuid) cascade;
    drop function if exists public.current_region_leaders(date) cascade;
    drop function if exists public.snapshot_daily_winners(date) cascade;
    drop role if exists anon;
    drop role if exists authenticated;

    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (
      id uuid primary key,
      email text,
      raw_user_meta_data jsonb not null default '{}'::jsonb
    );
    create function auth.uid()
    returns uuid
    language sql
    stable
    as $$ select null::uuid $$;
  `);

  const schemaSql = await readFile(join(process.cwd(), 'supabase', 'schema.sql'), 'utf8');
  const functionsSql = await readFile(join(process.cwd(), 'supabase', 'functions.sql'), 'utf8');

  await client.query(schemaSql);
  await client.query(functionsSql);
}
