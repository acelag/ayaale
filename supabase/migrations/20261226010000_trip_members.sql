-- Server-only access, same RLS and grants as ayaale_trips. The row revision
-- guards membership and itinerary changes together.
alter table public.ayaale_trips
  add column if not exists teams jsonb not null default '[]',
  add column if not exists collaborators uuid[] not null default '{}';
create index if not exists ayaale_trip_collaborators on public.ayaale_trips using gin (collaborators);
