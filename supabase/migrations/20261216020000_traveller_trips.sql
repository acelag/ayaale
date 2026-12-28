create table public.ayaale_trips (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plans jsonb not null check(jsonb_typeof(plans)='array'),
  revision uuid not null
);
alter table public.ayaale_trips enable row level security;
revoke all on public.ayaale_trips from public,anon,authenticated;
grant select,insert,update on public.ayaale_trips to service_role;
