-- Free slots a venue shows on its public page, and the slots the manager rented out after a
-- conversation on Viber. A rented slot is taken for league matches too.
alter table public.venues
  add column public_slots boolean not null default false,
  add column contact_phone text check (contact_phone ~ '^\+3816\d{7,8}$'),
  add constraint venues_public_slots_phone check (not public_slots or contact_phone is not null);

create table public.slot_rentals (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  court_id uuid not null references public.courts (id) on delete cascade,
  slot_date date not null,
  slot_time text not null check (slot_time ~ '^\d{2}:\d{2}$'),
  note text not null default '' check (length(note) <= 80),
  created_at timestamptz not null default now(),
  constraint slot_rentals_one_per_slot unique (venue_id, slot_date, slot_time, court_id)
);

alter table public.slot_rentals enable row level security;
create policy "managers manage slot_rentals" on public.slot_rentals for all to authenticated
  using ((select public.is_venue_manager(venue_id)))
  with check ((select public.is_venue_manager(venue_id)));

revoke all on public.slot_rentals from anon;
