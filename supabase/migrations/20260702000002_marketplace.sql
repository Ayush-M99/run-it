-- Marathon marketplace: organizers, marathons, registrations, payments.
-- Adds profiles.role and a coarse run-heatmap RPC. RLS-guarded; PII encrypted.
-- Lives only in migrations (not the schema.sql mirror) — apply after the core schema.

create extension if not exists pgcrypto;

alter table profiles
  add column if not exists role text not null default 'runner';
alter table profiles
  drop constraint if exists profiles_role_check;
alter table profiles
  add constraint profiles_role_check check (role in ('runner', 'organizer', 'admin'));

create table if not exists organizers (
  user_id uuid primary key references auth.users on delete cascade,
  org_name text not null,
  verified boolean not null default false,
  kyc jsonb,
  created_at timestamptz not null default now()
);

create table if not exists marathons (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references auth.users on delete cascade,
  title text not null,
  city text not null,
  venue text,
  geom geometry(Point, 4326),
  start_at timestamptz not null,
  distances jsonb not null default '[]'::jsonb, -- [{ label, km, price_inr }]
  price_inr int not null default 0, -- "from" price
  capacity int,
  banner_url text,
  description text,
  status text not null default 'published' check (status in ('draft', 'published', 'cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists marathons_city_idx on marathons (city, start_at);

create table if not exists registrations (
  id uuid primary key default gen_random_uuid(),
  marathon_id uuid not null references marathons on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  ticket_type text not null,
  amount_inr int not null,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'cancelled', 'refunded')),
  -- PII encrypted at rest (pgp_sym); decrypt only server-side with the Vault key.
  contact_enc bytea,
  emergency_enc bytea,
  created_at timestamptz not null default now(),
  unique (marathon_id, user_id, ticket_type)
);
create index if not exists registrations_user_idx on registrations (user_id, created_at desc);
create index if not exists registrations_marathon_idx on registrations (marathon_id);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references registrations on delete cascade unique,
  provider text not null default 'razorpay',
  order_id text,
  payment_id text,
  signature text,
  amount_inr int not null,
  currency text not null default 'INR',
  status text not null default 'created' check (status in ('created', 'captured', 'failed', 'refunded')),
  created_at timestamptz not null default now()
);

-- ─── RLS ──────────────────────────────────────────────────────────────────────
alter table organizers enable row level security;
alter table marathons enable row level security;
alter table registrations enable row level security;
alter table payments enable row level security;

drop policy if exists organizers_read_own on organizers;
create policy organizers_read_own on organizers for select using (auth.uid() = user_id);
drop policy if exists organizers_insert_own on organizers;
create policy organizers_insert_own on organizers for insert with check (auth.uid() = user_id);

-- Marathons are world-readable when published; verified organizers manage their own.
drop policy if exists marathons_read on marathons;
create policy marathons_read on marathons for select
  using (status = 'published' or organizer_id = auth.uid());
drop policy if exists marathons_insert_verified on marathons;
create policy marathons_insert_verified on marathons for insert with check (
  organizer_id = auth.uid()
  and exists (select 1 from organizers o where o.user_id = auth.uid() and o.verified)
);
drop policy if exists marathons_update_own on marathons;
create policy marathons_update_own on marathons for update using (organizer_id = auth.uid());

-- Registrations: the runner sees their own; the owning organizer sees regs for their
-- marathons. Anyone signed-in inserts their own.
drop policy if exists registrations_read on registrations;
create policy registrations_read on registrations for select using (
  user_id = auth.uid()
  or exists (
    select 1 from marathons m
    where m.id = registrations.marathon_id and m.organizer_id = auth.uid()
  )
);
drop policy if exists registrations_insert_own on registrations;
create policy registrations_insert_own on registrations for insert with check (user_id = auth.uid());
drop policy if exists registrations_update_own on registrations;
create policy registrations_update_own on registrations for update using (user_id = auth.uid());

-- Payments: read your own (via registration). Writes are server-only (Edge Function
-- with the service role) — no insert/update policy is intentional.
drop policy if exists payments_read on payments;
create policy payments_read on payments for select using (
  exists (
    select 1 from registrations r
    where r.id = payments.registration_id and r.user_id = auth.uid()
  )
);

-- ─── coarse run heatmap (aggregate run_points into a ~110m grid) ───────────────
create or replace function public.run_heatmap(
  p_min_lng float, p_min_lat float, p_max_lng float, p_max_lat float
)
returns table(lng float, lat float, weight int)
language sql
stable
security definer set search_path = public
as $$
  select round(st_x(geom)::numeric, 3)::float as lng,
         round(st_y(geom)::numeric, 3)::float as lat,
         count(*)::int as weight
  from run_points
  where st_x(geom) between p_min_lng and p_max_lng
    and st_y(geom) between p_min_lat and p_max_lat
  group by 1, 2;
$$;
grant execute on function public.run_heatmap(float, float, float, float) to anon, authenticated;
