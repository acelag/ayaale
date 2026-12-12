create table public.ayaale_offer_store (
 id text primary key,
 payload jsonb not null check (payload->>'id' = id),
 cover text check (length(cover)<=266668),
 revision uuid not null default gen_random_uuid(),
 created_at timestamptz not null default now()
);
alter table public.ayaale_offer_store enable row level security;
revoke all on public.ayaale_offer_store from public, anon, authenticated;
grant select,insert,update,delete on public.ayaale_offer_store to service_role;
