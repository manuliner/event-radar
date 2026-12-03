-- Owner Friend book (name + Share code / list ref), synced across devices.
alter table merklisten
  add column if not exists friends jsonb not null default '[]'::jsonb;
