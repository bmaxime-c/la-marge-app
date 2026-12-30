-- Essai des droits sur la base locale : A et B sont fictifs. Tout est annulé à la fin.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@example.test');

create function pg_temp.verify(condition boolean, message text) returns void language plpgsql as $$
begin
  if condition is not true then raise exception 'Échec : %', message; end if;
end $$;
-- Exécute une écriture qui doit être refusée.
create function pg_temp.refused(command text) returns boolean language plpgsql as $$
begin
  execute command;
  return false;
exception when insufficient_privilege then return true;
end $$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.school_years (id, number, data)
  values ('11111111-1111-1111-1111-111111111111', 1, '{"id":1}');
update public.school_years set data = '{"id":1,"name":"Modifiée"}', version = 40;
select pg_temp.verify((select version = 2 and owner = auth.uid() from public.school_years), 'version imposée par la base');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select pg_temp.verify((select count(*) = 0 from public.school_years), 'B ne lit pas les années de A');
update public.school_years set data = '{"id":1}';
delete from public.school_years;
select pg_temp.verify(pg_temp.refused($$
  insert into public.school_years (id, owner, number, data)
  values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000a', 2, '{}')$$), 'B ne crée rien pour A');

reset role;
select pg_temp.verify((select version = 2 and data->>'name' = 'Modifiée' from public.school_years), 'année de A intacte');
select pg_temp.verify(pg_temp.refused($$
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
  update public.school_years set owner = '00000000-0000-0000-0000-00000000000b'$$), 'A ne donne pas son année à B');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select pg_temp.verify(pg_temp.refused('select * from public.school_years'), 'visiteur sans lecture');
select pg_temp.verify(pg_temp.refused('delete from public.school_years'), 'visiteur sans écriture');
select pg_temp.verify(pg_temp.refused('select * from supabase_migrations.schema_migrations'), 'historique inaccessible');
select pg_temp.verify(public.schema_ready('20261230000000'), 'migration présente');
select pg_temp.verify(not public.schema_ready('99999999999999'), 'migration absente');

reset role;
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.verify((select count(*) = 0 from public.school_years), 'compte supprimé avec ses années');
rollback;
