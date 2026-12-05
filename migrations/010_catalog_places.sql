create table if not exists catalog_places (
  id text primary key,
  name text not null,
  normalized_name text not null unique,
  status text not null check (status in ('pending', 'confirmed', 'dismissed')),
  origin text not null check (origin in ('scan', 'suggestion')),
  source_page_url text,
  profile_json text,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
