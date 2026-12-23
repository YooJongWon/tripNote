-- Add an optional address to saved places for Google Maps links and route planning.
alter table public.trip_items
  add column if not exists address text;
