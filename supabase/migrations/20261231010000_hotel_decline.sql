-- Lets a Super Admin turn down a registration. Nothing already saved changes.
alter table public.ayaale_hotel_accounts
  add column if not exists declined boolean not null default false;
