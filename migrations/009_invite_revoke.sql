-- Soft-revoke accepted Einladungen so mutual Friends can be removed both ways.
alter table merkliste_invites
  add column if not exists revoked_at timestamptz;

create index if not exists merkliste_invites_active_pair_idx
  on merkliste_invites (from_list_id, to_list_id)
  where accepted_at is not null and revoked_at is null;
