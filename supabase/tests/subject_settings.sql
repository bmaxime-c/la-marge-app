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
create function pg_temp.refused(command text) returns boolean language plpgsql as $$
begin
  execute command;
  return false;
exception when insufficient_privilege then return true;
end $$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.subject_settings (data) values ('{"custom":[],"official":{}}');
update public.subject_settings set data = '{"custom":[],"official":{"eps":{"color":"brun"}}}', version = 40;
select pg_temp.verify((select version = 2 and owner = auth.uid() from public.subject_settings), 'version imposée par la base');
select pg_temp.verify(pg_temp.refused('delete from public.subject_settings'), 'A ne supprime pas sa ligne');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select pg_temp.verify((select count(*) = 0 from public.subject_settings), 'B ne lit pas les matières de A');
update public.subject_settings set data = '{}';
select pg_temp.verify(pg_temp.refused($$
  insert into public.subject_settings (owner, data)
  values ('00000000-0000-0000-0000-00000000000a', '{}')$$), 'B ne crée rien pour A');

reset role;
select pg_temp.verify((select version = 2 and data->'official' ? 'eps' from public.subject_settings), 'matières de A intactes');
select pg_temp.verify(pg_temp.refused($$
  set local role authenticated;
  set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
  update public.subject_settings set owner = '00000000-0000-0000-0000-00000000000b'$$), 'A ne donne pas sa ligne à B');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select pg_temp.verify(pg_temp.refused('select * from public.subject_settings'), 'visiteur sans lecture');
select pg_temp.verify(pg_temp.refused($$update public.subject_settings set data = '{}'$$), 'visiteur sans écriture');
select pg_temp.verify(public.schema_ready('20261230120000'), 'migration présente');

reset role;
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.verify((select count(*) = 0 from public.subject_settings), 'compte supprimé avec ses matières');
rollback;
