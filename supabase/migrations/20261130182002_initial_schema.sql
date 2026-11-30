-- LineUp: initial schema. Every row belongs to a venue (balon, tenant); RLS limits managers to
-- their venues. Captain and free-player link flows run on the server with the secret key after
-- the signed link token is verified, scoped to the venue the token resolves to.

create extension if not exists pgcrypto;

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  city text not null default '',
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,64}$'),
  settings jsonb not null default '{}'::jsonb,
  settings_saved_at timestamptz,
  setup_completed boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.venue_members (
  venue_id uuid not null references public.venues (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'manager' check (role in ('manager')),
  created_at timestamptz not null default now(),
  primary key (venue_id, user_id)
);

create table public.courts (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  position smallint not null,
  unique (venue_id, position)
);

create table public.leagues (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  legs smallint not null default 1 check (legs in (1, 2)),
  start_date date not null,
  created_at timestamptz not null default now(),
  unique (venue_id, name)
);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,
  venue_id uuid not null references public.venues (id) on delete cascade,
  league_id uuid not null references public.leagues (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  captain_name text not null,
  captain_phone text not null check (captain_phone ~ '^\+3816\d{7,8}$'),
  link_version integer not null default 1,
  availability text[] not null default '{}',
  availability_updated_at timestamptz,
  created_at timestamptz not null default now(),
  unique (league_id, name)
);
create index teams_venue_idx on public.teams (venue_id);
create unique index teams_phone_per_venue on public.teams (venue_id, captain_phone);

create table public.rounds (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  league_id uuid not null references public.leagues (id) on delete cascade,
  number integer not null check (number > 0),
  week_start date not null,
  status text not null default 'draft' check (status in ('draft', 'sent')),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (league_id, number)
);
create index rounds_venue_week_idx on public.rounds (venue_id, week_start);

create table public.free_players (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  name text not null check (length(trim(name)) > 1),
  phone text not null check (phone ~ '^\+3816\d{7,8}$'),
  position text not null check (position in ('goalkeeper', 'field', 'both')),
  weekdays smallint[] not null default '{}',
  active boolean not null default true,
  consent_at timestamptz not null default now(),
  link_version integer not null default 1,
  created_at timestamptz not null default now(),
  unique (venue_id, phone)
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  league_id uuid not null references public.leagues (id) on delete cascade,
  round_id uuid not null references public.rounds (id) on delete cascade,
  home_team_id uuid not null references public.teams (id) on delete cascade,
  away_team_id uuid not null references public.teams (id) on delete cascade,
  slot_date date,
  slot_time text check (slot_time ~ '^\d{2}:\d{2}$'),
  court_id uuid references public.courts (id) on delete set null,
  status text not null default 'draft' check (
    status in ('draft', 'pending', 'confirmed', 'reschedule_proposed', 'needs_decision',
               'late_cancelled', 'cancelled', 'postponed')
  ),
  confirmed_home boolean not null default false,
  confirmed_away boolean not null default false,
  proposed_date date,
  proposed_time text,
  proposed_court_id uuid references public.courts (id) on delete set null,
  proposed_by text check (proposed_by in ('home', 'away')),
  cancelled_by text check (cancelled_by in ('home', 'away')),
  deposit_used boolean not null default false,
  home_player_id uuid references public.free_players (id) on delete set null,
  away_player_id uuid references public.free_players (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (home_team_id <> away_team_id),
  check ((slot_date is null) = (slot_time is null))
);
create index matches_round_idx on public.matches (round_id);
create index matches_venue_date_idx on public.matches (venue_id, slot_date);
create unique index matches_one_per_slot on public.matches (venue_id, slot_date, slot_time, court_id)
  where court_id is not null and status not in ('cancelled', 'late_cancelled', 'postponed');

create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  player_id uuid not null references public.free_players (id) on delete cascade,
  team_id uuid not null references public.teams (id) on delete cascade,
  match_id uuid not null references public.matches (id) on delete cascade,
  score smallint not null check (score between 1 and 5),
  comment text check (comment is null or length(comment) <= 500),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  unique (player_id, match_id, team_id)
);

-- History: who confirmed, cancelled or changed a match, and through which channel.
create table public.match_events (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,
  venue_id uuid not null references public.venues (id) on delete cascade,
  match_id uuid not null references public.matches (id) on delete cascade,
  actor text not null check (actor in ('manager', 'home', 'away', 'system')),
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  channel text not null default 'link',
  created_at timestamptz not null default now()
);
create index match_events_match_idx on public.match_events (match_id, seq);

-- Every outgoing message prepared for a channel, with its delivery status.
create table public.message_log (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  kind text not null,
  channel text not null,
  recipient_name text not null,
  recipient_phone text,
  body text not null,
  status text not null default 'prepared' check (status in ('prepared', 'sent', 'failed')),
  match_id uuid references public.matches (id) on delete set null,
  created_at timestamptz not null default now()
);

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger matches_touch before update on public.matches
  for each row execute function public.touch_updated_at();

-- Membership check used by every policy. Security definer so the policy on venue_members does
-- not recurse into itself.
create or replace function public.is_venue_manager(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.venue_members m
    where m.venue_id = target and m.user_id = (select auth.uid())
  );
$$;
revoke all on function public.is_venue_manager(uuid) from public;
grant execute on function public.is_venue_manager(uuid) to authenticated;

alter table public.venues enable row level security;
alter table public.venue_members enable row level security;
alter table public.courts enable row level security;
alter table public.leagues enable row level security;
alter table public.teams enable row level security;
alter table public.rounds enable row level security;
alter table public.free_players enable row level security;
alter table public.matches enable row level security;
alter table public.ratings enable row level security;
alter table public.match_events enable row level security;
alter table public.message_log enable row level security;

create policy "managers read their venues" on public.venues
  for select to authenticated using ((select public.is_venue_manager(id)));
create policy "managers update their venues" on public.venues
  for update to authenticated using ((select public.is_venue_manager(id)))
  with check ((select public.is_venue_manager(id)));

create policy "members read own memberships" on public.venue_members
  for select to authenticated using (user_id = (select auth.uid()));

do $$
declare
  tbl text;
begin
  foreach tbl in array array['courts', 'leagues', 'teams', 'rounds', 'free_players', 'matches',
                             'ratings', 'match_events', 'message_log']
  loop
    execute format(
      'create policy "managers manage %1$s" on public.%1$I for all to authenticated
         using ((select public.is_venue_manager(venue_id)))
         with check ((select public.is_venue_manager(venue_id)))',
      tbl
    );
  end loop;
end;
$$;

-- No anonymous access at all; link flows use the secret key on the server.
revoke all on all tables in schema public from anon;
