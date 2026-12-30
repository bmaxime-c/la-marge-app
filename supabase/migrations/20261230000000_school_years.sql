-- Paramétrage de la classe : une ligne par année scolaire et par compte.
create table public.school_years (
  id uuid primary key,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  number integer not null check (number > 0),
  version integer not null default 1,
  -- Format du contenu de `data`, à faire évoluer sans rendre illisibles les précédents.
  format smallint not null default 1,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 500000),
  updated_at timestamptz not null default now(),
  unique (owner, number)
);

-- Chaque modification fait monter la version, ce qui permet de refuser un écrasement.
create function public.school_years_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end $$;
create trigger school_years_touch before update on public.school_years
  for each row execute function public.school_years_touch();

alter table public.school_years enable row level security;
revoke all on public.school_years from anon, authenticated;
grant select, insert, update, delete on public.school_years to authenticated;
create policy school_years_select on public.school_years for select to authenticated
  using (owner = (select auth.uid()));
create policy school_years_insert on public.school_years for insert to authenticated
  with check (owner = (select auth.uid()));
create policy school_years_update on public.school_years for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy school_years_delete on public.school_years for delete to authenticated
  using (owner = (select auth.uid()));

-- Répond seulement présente ou absente. L’historique des migrations reste inaccessible.
create function public.schema_ready(migration text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from supabase_migrations.schema_migrations where version = migration)
$$;
revoke all on function public.schema_ready(text) from public;
grant execute on function public.schema_ready(text) to anon, authenticated;
