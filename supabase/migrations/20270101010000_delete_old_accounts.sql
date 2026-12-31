-- Lets accounts from the first version of Ayaale be deleted.
--
-- Its tables still point at the logins and refuse to let one go. Today's site doesn't use
-- them, so this only unhooks them from the logins. No old record is removed.
do $$
declare
  link text;
begin
  if to_regclass('public.profiles') is null then
    return;
  end if;
  for link in
    select conname from pg_constraint
    where contype = 'f'
      and conrelid = to_regclass('public.profiles')
      and confrelid = to_regclass('auth.users')
  loop
    execute format('alter table public.profiles drop constraint %I', link);
  end loop;
end;
$$;

-- When a login goes, its old profile stops showing a name. This never stops the deletion.
create or replace function public.ayaale_forget_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set display_name = 'Deleted account' where id = old.id;
  return null;
exception when others then
  return null;
end;
$$;
revoke all on function public.ayaale_forget_profile() from public, anon, authenticated;
drop trigger if exists ayaale_forget_profile on auth.users;
create trigger ayaale_forget_profile after delete on auth.users
  for each row execute function public.ayaale_forget_profile();

-- The answer should be 0: nothing left that can refuse to let a login go.
select count(*) as still_blocking
from pg_constraint
where contype = 'f'
  and confrelid = 'auth.users'::regclass
  and confdeltype in ('a', 'r')
  and connamespace <> 'auth'::regnamespace;
