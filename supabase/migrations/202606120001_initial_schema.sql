create extension if not exists pgcrypto;

create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  destination text not null default '',
  start_date date,
  end_date date,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trip_dates_valid check (start_date is null or end_date is null or end_date >= start_date)
);

create table if not exists public.trip_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('checklist', 'place', 'itinerary')),
  title text not null check (char_length(title) between 1 and 200),
  detail text not null default '',
  done boolean not null default false,
  item_date date,
  created_at timestamptz not null default now()
);

create index if not exists trips_user_start_date_idx on public.trips(user_id, start_date);
create index if not exists trip_items_trip_created_idx on public.trip_items(trip_id, created_at);

alter table public.trips enable row level security;
alter table public.trip_items enable row level security;

create policy "Users can read their trips" on public.trips for select to authenticated using (auth.uid() = user_id);
create policy "Users can create their trips" on public.trips for insert to authenticated with check (auth.uid() = user_id);
create policy "Users can update their trips" on public.trips for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users can delete their trips" on public.trips for delete to authenticated using (auth.uid() = user_id);

create policy "Users can read their trip items" on public.trip_items for select to authenticated using (auth.uid() = user_id);
create policy "Users can create their trip items" on public.trip_items for insert to authenticated
  with check (auth.uid() = user_id and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid()));
create policy "Users can update their trip items" on public.trip_items for update to authenticated
  using (auth.uid() = user_id and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid()))
  with check (auth.uid() = user_id and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid()));
create policy "Users can delete their trip items" on public.trip_items for delete to authenticated
  using (auth.uid() = user_id and exists (select 1 from public.trips t where t.id = trip_id and t.user_id = auth.uid()));

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
drop trigger if exists trips_set_updated_at on public.trips;
create trigger trips_set_updated_at before update on public.trips for each row execute function public.set_updated_at();

-- Keep each item's user_id aligned to its parent trip; client input cannot claim another owner.
create or replace function public.set_trip_item_owner()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  select user_id into new.user_id from public.trips where id = new.trip_id;
  if new.user_id is null then raise exception 'Trip not found'; end if;
  return new;
end; $$;
drop trigger if exists trip_items_set_owner on public.trip_items;
create trigger trip_items_set_owner before insert or update of trip_id on public.trip_items for each row execute function public.set_trip_item_owner();
