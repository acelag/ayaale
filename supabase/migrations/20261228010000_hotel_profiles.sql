create table if not exists public.ayaale_hotel_profiles (
  owner text primary key,
  profile jsonb not null check (jsonb_typeof(profile) = 'object')
);
alter table public.ayaale_hotel_profiles enable row level security;
revoke all on public.ayaale_hotel_profiles from public, anon, authenticated;
grant select, insert, update on public.ayaale_hotel_profiles to service_role;
