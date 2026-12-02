create table if not exists venue_suggestions (
  id text primary key,
  name text not null,
  url text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
