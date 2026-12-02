create table if not exists merklisten (
  id text primary key,
  interests jsonb not null default '{}'::jsonb,
  known_event_ids jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
