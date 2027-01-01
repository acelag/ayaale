-- Which page visitors see in maintenance mode: 'beach' or 'new-year'. Empty means the beach.
alter table public.ayaale_access_settings add column if not exists screen text;
