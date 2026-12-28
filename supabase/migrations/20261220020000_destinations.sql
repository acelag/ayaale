create table if not exists public.ayaale_places (
 id text primary key,
 payload jsonb not null,
 cover text
);
alter table public.ayaale_places enable row level security;
revoke all on public.ayaale_places from public, anon, authenticated;
grant select, insert, update on public.ayaale_places to service_role;
