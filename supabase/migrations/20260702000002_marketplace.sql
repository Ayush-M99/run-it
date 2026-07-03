-- Marathon marketplace: organizers, marathons, registrations, payments.
-- Adds profiles.role and a coarse run-heatmap RPC. RLS-guarded; PII encrypted.
-- Lives only in migrations (not the schema.sql mirror) — apply after the core schema.

create extension if not exists pgcrypto;

-- Server-side source of truth for whether paid checkout is live. The client's
-- EXPO_PUBLIC_PAYMENTS_ENABLED flag only drives UI; RLS and RPCs must not trust
-- it. Flip BOTH together when enabling Razorpay (see PUBLISHING.md).
create table if not exists app_settings (
  id boolean primary key default true check (id), -- single-row table
  payments_enabled boolean not null default false
);
insert into app_settings (id, payments_enabled)
  values (true, false)
  on conflict (id) do nothing;
alter table app_settings enable row level security;
drop policy if exists app_settings_read on app_settings;
create policy app_settings_read on app_settings for select using (true);
-- No insert/update policy: operators change it via Studio / service role only.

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
-- `not verified` is load-bearing: without it a user self-inserts verified=true
-- and passes the marathons_insert_verified gate. Verification is flipped by an
-- operator (service role / Studio) only.
create policy organizers_insert_own on organizers for insert
  with check (auth.uid() = user_id and not verified);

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
create policy marathons_update_own on marathons for update
  using (organizer_id = auth.uid())
  with check (organizer_id = auth.uid());

-- Registrations: the runner sees their own; the owning organizer sees regs for their
-- marathons. Anyone signed-in inserts their own — but only as 'pending', and only
-- with the amount taken verbatim from the published marathon's ticket tier, so a
-- crafted insert can neither self-confirm nor set its own price. Status leaves
-- 'pending' exclusively server-side: the payment webhook (service role) or the
-- confirm_free_rsvp RPC below.
drop policy if exists registrations_read on registrations;
create policy registrations_read on registrations for select using (
  user_id = auth.uid()
  or exists (
    select 1 from marathons m
    where m.id = registrations.marathon_id and m.organizer_id = auth.uid()
  )
);
drop policy if exists registrations_insert_own on registrations;
create policy registrations_insert_own on registrations for insert with check (
  user_id = auth.uid()
  and status = 'pending'
  and exists (
    select 1
    from marathons m
    cross join lateral jsonb_array_elements(m.distances) d
    where m.id = registrations.marathon_id
      and m.status = 'published'
      and d->>'label' = registrations.ticket_type
      and coalesce((d->>'price_inr')::int, -1) = registrations.amount_inr
  )
);
-- No client update policy: nothing in the app updates registrations directly,
-- and an unqualified `for update using (user_id = auth.uid())` let users flip
-- their own row to 'confirmed' without paying.
drop policy if exists registrations_update_own on registrations;

-- Payments: read your own (via registration). Writes are server-only (Edge Function
-- with the service role) — no insert/update policy is intentional.
drop policy if exists payments_read on payments;
create policy payments_read on payments for select using (
  exists (
    select 1 from registrations r
    where r.id = payments.registration_id and r.user_id = auth.uid()
  )
);

-- ─── confirm_free_rsvp: free-RSVP confirmation while payments are off ─────────
-- The only client-reachable path from 'pending' to 'confirmed'. Refuses when
-- app_settings.payments_enabled is true — once real checkout is live, only the
-- Razorpay webhook (service role) may confirm.
create or replace function public.confirm_free_rsvp(p_registration_id uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if exists (select 1 from app_settings where payments_enabled) then
    raise exception 'payments are enabled — registration requires checkout';
  end if;
  update registrations
     set status = 'confirmed'
   where id = p_registration_id
     and user_id = auth.uid()
     and status = 'pending';
  if not found then
    raise exception 'registration not found or not pending';
  end if;
end;
$$;
grant execute on function public.confirm_free_rsvp(uuid) to authenticated;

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
  -- && against an envelope uses the GIST index; st_x/st_y comparisons forced a
  -- sequential scan over every run point ever recorded.
  where geom && st_makeenvelope(p_min_lng, p_min_lat, p_max_lng, p_max_lat, 4326)
  group by 1, 2;
$$;
grant execute on function public.run_heatmap(float, float, float, float) to anon, authenticated;
