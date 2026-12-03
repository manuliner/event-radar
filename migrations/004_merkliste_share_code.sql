alter table merklisten
  add column if not exists share_code text;

create unique index if not exists merklisten_share_code_uidx
  on merklisten (share_code);
