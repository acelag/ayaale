alter table public.ayaale_access_settings
  add column if not exists snowfall boolean not null default false;
