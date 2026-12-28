alter table public.ayaale_offer_store add column views bigint not null default 0;
create function public.ayaale_record_view(offer_id text) returns void
language sql security invoker set search_path = '' as $$
  update public.ayaale_offer_store set views = views + 1
  where id = offer_id and (payload->>'expires')::bigint > extract(epoch from now()) * 1000;
$$;
revoke all on function public.ayaale_record_view(text) from public,anon,authenticated;
grant execute on function public.ayaale_record_view(text) to service_role;
