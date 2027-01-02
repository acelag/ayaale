-- Server-only session handles. Auth user deletion removes every associated device.
create table if not exists public.ayaale_member_sessions (
  digest text primary key,
  member_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null
);
alter table public.ayaale_member_sessions enable row level security;
revoke all on public.ayaale_member_sessions from public, anon, authenticated;
grant select, insert, delete on public.ayaale_member_sessions to service_role;
create index if not exists ayaale_member_sessions_owner on public.ayaale_member_sessions(member_id);
create index if not exists ayaale_member_sessions_expiry on public.ayaale_member_sessions(expires_at);
notify pgrst, 'reload schema';
