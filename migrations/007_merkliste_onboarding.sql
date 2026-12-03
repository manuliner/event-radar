-- Owner onboarding completion, synced across devices with the Geräteschlüssel.
alter table merklisten
  add column if not exists onboarding_completed_at timestamptz;
