create table if not exists public.ayaale_hotel_accounts (
  id text primary key,
  email text,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.ayaale_hotel_accounts enable row level security;
revoke all on public.ayaale_hotel_accounts from public, anon, authenticated;
grant select, insert, update on public.ayaale_hotel_accounts to service_role;
-- Hotels that already have an offer or a profile stay live. Only new ones wait.
insert into public.ayaale_hotel_accounts (id, email, approved)
select o.id, u.email, true
from (
  select payload->>'accountId' as id from public.ayaale_offer_store
  union
  select owner from public.ayaale_hotel_profiles
) o
left join auth.users u on u.id::text = o.id
where o.id is not null and o.id <> 'original-hotel'
on conflict (id) do nothing;
