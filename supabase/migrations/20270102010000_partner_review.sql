-- Lets partners say they are ready to be checked, and keeps the reason if they are turned down.
-- Nothing already saved changes.
alter table public.ayaale_hotel_accounts
  add column if not exists submitted_at timestamptz,
  add column if not exists decline_reason text;
