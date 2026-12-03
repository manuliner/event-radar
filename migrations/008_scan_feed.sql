create table if not exists scan_feed (
  id smallint primary key default 1 check (id = 1),
  scanned_at timestamptz not null,
  next_scan_after timestamptz not null,
  events jsonb not null default '[]'::jsonb,
  statuses jsonb not null default '[]'::jsonb,
  beyond_window_count integer not null default 0
);
