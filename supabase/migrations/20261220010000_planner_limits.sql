create table if not exists public.ayaale_ai_requests (
  id bigint generated always as identity primary key,
  account_hash text not null,
  requested_at timestamptz not null default now()
);
alter table public.ayaale_ai_requests enable row level security;
revoke all on public.ayaale_ai_requests from public, anon, authenticated;
grant select,insert,delete on public.ayaale_ai_requests to service_role;

create or replace function public.ayaale_reserve_plan(account_key text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(2026122001);
  delete from public.ayaale_ai_requests where requested_at < now() - interval '31 days';
  if (select count(*) from public.ayaale_ai_requests) >= 100
     or (select count(*) from public.ayaale_ai_requests
         where account_hash = account_key and requested_at > now() - interval '24 hours') >= 2
  then return false; end if;
  insert into public.ayaale_ai_requests(account_hash) values(account_key);
  return true;
end;
$$;
revoke execute on function public.ayaale_reserve_plan(text) from public, anon, authenticated;
grant execute on function public.ayaale_reserve_plan(text) to service_role;
