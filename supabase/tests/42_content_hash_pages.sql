-- 042: las páginas juntas dan lo mismo que la consulta completa de la 041.
insert into public.clubs (club_id, name, platform, season) values (4201, 'Prueba 042', 'common-gen5', 'FC27');
insert into public.matches (match_id, club_id, match_type, played_at, goals_for, goals_against, opponent_club_id)
select '042-' || n, 4201, 'leagueMatch', '2026-12-21 20:00:00+00', 1, 0, 4202 from generate_series(1, 250) as n;
insert into public.match_raw (match_id, club_id, match_type, payload)
select '042-' || n, 4201, 'leagueMatch',
       jsonb_build_object('matchId', '042-' || n, 'players', jsonb_build_object('4201', jsonb_build_object(n::text, jsonb_build_object('playername', 'x', 'goals', n))))
  from generate_series(1, 250) as n;

create temp table paginas042 (pagina integer, match_id text, club_id bigint, sha256_original text,
  sha256_contenido_v1 text, sha256_contenido_v2 text, sha256_perfil text);
grant select, insert on paginas042 to anon;

set local role anon;
do $$
declare
  ultimo text;
  filas integer;
  numero integer := 0;
begin
  loop
    insert into paginas042 select numero, h.* from public.raw_match_capture_hashes_v2_page(ultimo) h;
    get diagnostics filas = row_count;
    exit when filas = 0;
    select p.match_id into ultimo from paginas042 p order by p.match_id desc limit 1;
    numero := numero + 1;
    if numero > 50 then raise exception 'FAIL 042: las páginas no terminan'; end if;
  end loop;
end;
$$;
select pg_temp.assert_eq('042: anon recorre todas las páginas y obtiene lo mismo que la 041',
  (select jsonb_agg(to_jsonb(p) - 'pagina' order by p.match_id) from paginas042 p),
  (select jsonb_agg(to_jsonb(h) order by h.match_id) from public.raw_match_capture_hashes_v2() h));
reset role;

select pg_temp.assert_eq('042: ninguna página pasa de 100 partidos y hay más de una',
  (select max(n) = 100 and count(*) >= 3 from (select count(*) as n from paginas042 group by pagina) as q), true);
select pg_temp.assert_eq('042: el límite se acota entre 1 y 100',
  (select array[
    (select count(*) from public.raw_match_capture_hashes_v2_page(null, 1000)),
    (select count(*) from public.raw_match_capture_hashes_v2_page(null, 0)),
    (select count(*) from public.raw_match_capture_hashes_v2_page(null, null)),
    (select count(*) from public.raw_match_capture_hashes_v2_page(null, 7))]),
  array[100, 1, 100, 7]::bigint[]);
select pg_temp.assert_eq('042: permisos para los tres roles y no para PUBLIC',
  (select bool_and(has_function_privilege(rol, 'public.raw_match_capture_hashes_v2_page(text, integer)', 'EXECUTE'))
     from (values ('anon'::name), ('authenticated'), ('service_role')) as roles(rol))
  and not exists (select 1 from pg_proc p cross join lateral aclexplode(p.proacl) permiso
    where p.oid = 'public.raw_match_capture_hashes_v2_page(text, integer)'::regprocedure and permiso.grantee = 0),
  true);

-- Un match_id vacío es inválido: la primera página lo muestra para que quien audita lo rechace.
insert into public.matches (match_id, club_id, match_type, played_at, goals_for, goals_against, opponent_club_id)
values ('', 4201, 'leagueMatch', '2026-12-21 20:00:00+00', 1, 0, 4202);
insert into public.match_raw (match_id, club_id, match_type, payload) values ('', 4201, 'leagueMatch', '{}');
select pg_temp.assert_eq('042: un match_id vacío sale en la primera página y no se repite',
  (select array[
    (select count(*) from public.raw_match_capture_hashes_v2_page(null, 1) h where h.match_id = ''),
    (select count(*) from public.raw_match_capture_hashes_v2_page('', 100) h where h.match_id = '')]),
  array[1, 0]::bigint[]);
