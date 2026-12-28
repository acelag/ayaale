create table public.ayaale_metrics (
  day date not null,
  metric text not null,
  label text not null,
  hits bigint not null default 1,
  primary key(day,metric,label)
);
alter table public.ayaale_metrics enable row level security;
revoke all on public.ayaale_metrics from public, anon, authenticated;
grant select,insert,update on public.ayaale_metrics to service_role;

create function public.ayaale_count(counters jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.ayaale_metrics(day,metric,label)
  select (now() at time zone 'Asia/Colombo')::date, metric, label
  from jsonb_to_recordset(counters) as c(metric text,label text)
  on conflict (day,metric,label) do update set hits=public.ayaale_metrics.hits+1;
$$;
revoke all on function public.ayaale_count(jsonb) from public, anon, authenticated;
grant execute on function public.ayaale_count(jsonb) to service_role;
