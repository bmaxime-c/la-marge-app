-- Matières créées et réglages des matières officielles : une ligne par compte.
create table public.subject_settings (
  owner uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  version integer not null default 1,
  -- Format du contenu de `data`, à faire évoluer sans rendre illisibles les précédents.
  format smallint not null default 1,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 100000),
  updated_at timestamptz not null default now()
);

-- Chaque modification fait monter la version, ce qui permet de refuser un écrasement.
create function public.subject_settings_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end $$;
create trigger subject_settings_touch before update on public.subject_settings
  for each row execute function public.subject_settings_touch();

-- La ligne n’est jamais supprimée par l’application. Elle disparaît avec le compte.
alter table public.subject_settings enable row level security;
revoke all on public.subject_settings from anon, authenticated;
grant select, insert, update on public.subject_settings to authenticated;
create policy subject_settings_select on public.subject_settings for select to authenticated
  using (owner = (select auth.uid()));
create policy subject_settings_insert on public.subject_settings for insert to authenticated
  with check (owner = (select auth.uid()));
create policy subject_settings_update on public.subject_settings for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
