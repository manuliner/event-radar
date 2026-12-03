alter table merklisten
  add column if not exists display_name text,
  add column if not exists name_tag text;

create unique index if not exists merklisten_handle_uidx
  on merklisten (lower(display_name), name_tag)
  where display_name is not null and name_tag is not null;

create table if not exists merkliste_invites (
  id text primary key,
  from_list_id text not null,
  from_share_code text not null,
  from_display_name text not null,
  from_name_tag text not null,
  to_list_id text,
  to_share_code text,
  to_display_name text,
  to_name_tag text,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);

create index if not exists merkliste_invites_from_list_id_idx
  on merkliste_invites (from_list_id);

create index if not exists merkliste_invites_to_list_id_idx
  on merkliste_invites (to_list_id);
