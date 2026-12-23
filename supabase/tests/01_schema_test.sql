-- Pruebas del esquema. Se corren con ON_ERROR_STOP: el primer fallo detiene todo.
-- Cada prueba imprime "PASS ..." como NOTICE.

-- Helper: falla si a <> b.
create function pg_temp.assert_eq(label text, got anyelement, expected anyelement)
returns void language plpgsql as $$
begin
  if got is distinct from expected then
    raise exception 'FAIL %: obtuve %, esperaba %', label, got, expected;
  end if;
  raise notice 'PASS %', label;
end $$;

-- =============================================================================
-- 1. Escrituras del colector (service_role) con upsert idempotente
-- =============================================================================
set role service_role;

insert into public.clubs (club_id, name, platform, season)
values (1330384, 'Aston Huila', 'common-gen5', 'FC27')
on conflict (club_id) do update set name = excluded.name;

insert into public.collector_runs (runner, club_id) values ('test', 1330384);

-- Se ejecuta dos veces para probar idempotencia.
\ir 02_collector_batch.sql
\ir 02_collector_batch.sql

select pg_temp.assert_eq('upsert no duplica partidos',       (select count(*) from public.matches), 2::bigint);
select pg_temp.assert_eq('upsert no duplica match_raw',      (select count(*) from public.match_raw), 2::bigint);
select pg_temp.assert_eq('upsert no duplica stats',          (select count(*) from public.player_match_stats), 4::bigint);
select pg_temp.assert_eq('upsert no duplica cuentas',        (select count(*) from public.accounts), 3::bigint);
select pg_temp.assert_eq('trigger no crea personas huérfanas', (select count(*) from public.persons), 3::bigint);
select pg_temp.assert_eq('upsert actualiza el nombre',
  (select last_known_name from public.accounts where player_id = '333'), 'PinedaDS'::text);

update public.collector_runs set status = 'success', finished_at = now(), matches_seen = 2, matches_new = 2;
insert into public.collector_runs (runner, status, finished_at) values ('test', 'error', now());
insert into public.collector_runs (runner, status, finished_at) values ('test', 'error', now());

reset role;

-- La CHECK de consistencia de collector_runs.
do $$ begin
  begin
    insert into public.collector_runs (runner, status) values ('test', 'success');
    raise exception 'FAIL: success sin finished_at fue aceptado';
  exception when check_violation then raise notice 'PASS check finished_at/status';
  end;
end $$;

-- =============================================================================
-- 2. Unir las dos cuentas de Hecodes98
-- =============================================================================
select public.merge_persons(
  (select person_id from public.accounts where player_id = '111'),
  (select person_id from public.accounts where player_id = '222'));

select pg_temp.assert_eq('merge deja 2 personas', (select count(*) from public.persons), 2::bigint);
select pg_temp.assert_eq('merge une las cuentas',
  (select count(distinct person_id) from public.accounts where player_id in ('111', '222')), 1::bigint);

-- =============================================================================
-- 3. El dashboard (anon) solo lee
-- =============================================================================
set role anon;

select pg_temp.assert_eq('anon lee matches',   (select count(*) from public.matches), 2::bigint);
select pg_temp.assert_eq('anon lee la vista de detalle', (select count(*) from public.v_player_match_stats), 4::bigint);

do $$ begin
  begin
    insert into public.matches (match_id, club_id, match_type, played_at, goals_for, goals_against)
    values ('x', 1330384, 'leagueMatch', now(), 0, 0);
    raise exception 'FAIL: anon pudo insertar en matches';
  exception when insufficient_privilege then raise notice 'PASS anon no inserta';
  end;
  begin
    update public.persons set display_name = 'hack';
    raise exception 'FAIL: anon pudo actualizar persons';
  exception when insufficient_privilege then raise notice 'PASS anon no actualiza';
  end;
  begin
    delete from public.player_match_stats;
    raise exception 'FAIL: anon pudo borrar stats';
  exception when insufficient_privilege then raise notice 'PASS anon no borra';
  end;
  begin
    perform 1 from public.match_raw;
    raise exception 'FAIL: anon pudo leer match_raw';
  exception when insufficient_privilege then raise notice 'PASS anon no lee match_raw';
  end;
  begin
    perform error_message from public.collector_runs;
    raise exception 'FAIL: anon pudo leer error_message';
  exception when insufficient_privilege then raise notice 'PASS anon no lee error_message';
  end;
  begin
    perform public.merge_persons(1, 2);
    raise exception 'FAIL: anon pudo ejecutar merge_persons';
  exception when insufficient_privilege then raise notice 'PASS anon no ejecuta merge_persons';
  end;
  begin
    perform public.purge_club(1330384);
    raise exception 'FAIL: anon pudo ejecutar purge_club';
  exception when insufficient_privilege then raise notice 'PASS anon no ejecuta purge_club';
  end;
end $$;

select pg_temp.assert_eq('anon lee columnas permitidas de collector_runs',
  (select count(*) from (select run_id, status, started_at from public.collector_runs) t), 3::bigint);

-- =============================================================================
-- 4. Estadísticas por persona (como anon, igual que el dashboard)
-- =============================================================================
select pg_temp.assert_eq('Hecodes98: partidos (2 cuentas, 1 persona)',
  (select matches from public.person_stats() where person_name = 'Hecodes98'), 2::bigint);
select pg_temp.assert_eq('Hecodes98: goles',
  (select goals from public.person_stats() where person_name = 'Hecodes98'), 1::bigint);
select pg_temp.assert_eq('Hecodes98: G+A',
  (select goal_contributions from public.person_stats() where person_name = 'Hecodes98'), 2::bigint);
select pg_temp.assert_eq('Hecodes98: % MVP',
  (select mom_pct from public.person_stats() where person_name = 'Hecodes98'), 50.0::numeric);
select pg_temp.assert_eq('Hecodes98: calificación media',
  (select avg_rating from public.person_stats() where person_name = 'Hecodes98'), 6.75::numeric);
-- La persona de la cuenta 333 se creó con su nombre viejo; se busca por cuenta.
select pg_temp.assert_eq('PinedaDS: victorias/derrotas',
  (select wins || '-' || draws || '-' || losses from public.person_stats() t
    join public.accounts a on a.person_id = t.person_id where a.player_id = '333'), '1-0-1'::text);
select pg_temp.assert_eq('PinedaDS: precisión de pase',
  (select pass_accuracy_pct from public.person_stats() t
    join public.accounts a on a.person_id = t.person_id where a.player_id = '333'), 75.0::numeric);
select pg_temp.assert_eq('filtro por tipo: solo liga',
  (select matches from public.person_stats(p_match_types => array['leagueMatch']) where person_name = 'Hecodes98'), 1::bigint);
select pg_temp.assert_eq('filtro por fecha (p_to exclusivo)',
  (select count(*) from public.person_stats(p_to => '2026-11-02T00:00:00Z')), 2::bigint);
select pg_temp.assert_eq('filtro por fecha excluye todo',
  (select count(*) from public.person_stats(p_to => '2026-11-01T00:00:00Z')), 0::bigint);
-- Métricas calculadas (migración 006). Hecodes98: m1 1 gol en 5400 s (2-1), m2 0 goles en 5400 s (0-1).
select pg_temp.assert_eq('G por 90 min',
  (select goals_per90 from public.person_stats() where person_name = 'Hecodes98'), 0.50::numeric);
select pg_temp.assert_eq('goles del equipo en sus partidos',
  (select team_goals from public.person_stats() where person_name = 'Hecodes98'), 2::bigint);
select pg_temp.assert_eq('participación en goles (G+A / goles del equipo)',
  (select goal_participation_pct from public.person_stats() where person_name = 'Hecodes98'), 100.0::numeric);
select pg_temp.assert_eq('diferencia de goles con él en cancha',
  (select goal_diff from public.person_stats() where person_name = 'Hecodes98'), 0::bigint);
select pg_temp.assert_eq('presencia (partidos del club jugados)',
  (select attendance_pct from public.person_stats() where person_name = 'Hecodes98'), 100.0::numeric);
select pg_temp.assert_eq('forma (calificación de los últimos 5)',
  (select form_rating from public.person_stats() where person_name = 'Hecodes98'), 6.75::numeric);
select pg_temp.assert_eq('conversión de tiros (1 gol / 4 tiros)',
  (select shot_conversion_pct from public.person_stats() where person_name = 'Hecodes98'), 25.0::numeric);
select pg_temp.assert_eq('filtro: presencia relativa a los partidos filtrados',
  (select club_matches from public.person_stats(p_match_types => array['leagueMatch']) where person_name = 'Hecodes98'), 1::bigint);

select pg_temp.assert_eq('estado del colector: fallas seguidas',
  (select consecutive_failures from public.v_collector_status), 2::bigint);
select pg_temp.assert_eq('estado del colector: hay última captura exitosa',
  (select last_success_at is not null from public.v_collector_status), true);

reset role;

-- =============================================================================
-- 4b. Datos experimentales (migración 005)
-- =============================================================================
select pg_temp.assert_eq('parse_event_aggregates suma por código',
  public.parse_event_aggregates('{"match_event_aggregate_0":"1:2,174:3","match_event_aggregate_1":"174:1","match_event_aggregate_2":""}'),
  '{"1": 2, "174": 4}'::jsonb);
select pg_temp.assert_eq('parse_event_aggregates sin cadenas -> {}',
  public.parse_event_aggregates('{}'), '{}'::jsonb);
select pg_temp.assert_eq('event_sum suma códigos y trata ausentes como 0',
  public.event_sum('{"105":2,"107":1}', array['105','106','107']), 3);
select pg_temp.assert_eq('event_sum sin contadores -> null',
  public.event_sum(null, array['174']), null::integer);
-- 028: con más de 4 códigos usa la versión anterior (event_sum_many).
select pg_temp.assert_eq('event_sum con 5 códigos',
  public.event_sum('{"1":1,"2":2,"3":3,"4":4,"5":5}', array['1','2','3','4','5']), 15);
select pg_temp.assert_eq('event_sum con contadores vacíos -> 0',
  public.event_sum('{}', array['174']), 0);
-- 028: event_sum debe expandirse en la consulta (inlining). Si alguien le vuelve a poner
-- una subconsulta o "set search_path", aparece en el plan y el dashboard se vuelve lento.
do $$
declare
  r record;
  plan text := '';
begin
  for r in execute 'explain (verbose, costs off) select public.event_sum(s.event_counts, array[''174'', ''6'']) from public.player_match_stats s' loop
    plan := plan || r."QUERY PLAN" || E'\n';
  end loop;
  if plan like '%event_sum%' then
    raise exception 'FAIL event_sum no se expande en la consulta:%', E'\n' || plan;
  end if;
  raise notice 'PASS event_sum se expande en la consulta (inlining)';
end $$;

update public.player_match_stats set event_counts = '{"174": 5, "6": 2}'
 where match_id = 'm1' and player_id = '333';

set role anon;
select pg_temp.assert_eq('person_stats: regates experimentales (null de otro partido se ignora)',
  (select dribbles_exp from public.person_stats() t
     join public.accounts a on a.person_id = t.person_id where a.player_id = '333'), 5::bigint);
select pg_temp.assert_eq('vista por partido: intercepciones experimentales',
  (select interceptions_exp from public.v_player_match_stats where match_id = 'm1' and player_id = '333'), 2);
do $$ begin
  begin
    perform public.parse_event_aggregates('{}');
    raise exception 'FAIL: anon pudo ejecutar parse_event_aggregates';
  exception when insufficient_privilege then raise notice 'PASS anon no ejecuta parse_event_aggregates';
  end;
end $$;
reset role;

-- =============================================================================
-- 4c. Fotos de miembros y fuerza del rival (migración 006)
-- =============================================================================
set role service_role;
insert into public.member_snapshots (club_id, member_name, snapshot_date, captured_at, pro_overall, games_played, raw)
values (1330384, 'PinedaDS', '2026-11-01', '2026-11-01T00:00:00Z', 76, 40, '{"secreto":"x"}'),
       (1330384, 'PinedaDS', '2026-11-02', '2026-11-02T00:00:00Z', 77, 42, '{}');
update public.matches set opponent_skill_rating = 1600 where match_id = 'm1';
update public.matches set opponent_skill_rating = 1400 where match_id = 'm2';
reset role;

set role anon;
select pg_temp.assert_eq('miembro: última media del Pro',
  (select pro_overall from public.v_member_latest where member_name = 'PinedaDS'), 77::smallint);
select pg_temp.assert_eq('miembro: partidos que EA sumó desde la primera foto',
  (select ea_games_since_first from public.v_member_latest where member_name = 'PinedaDS'), 2);
select pg_temp.assert_eq('miembro: partidos capturados desde la primera foto (m1 y m2 son del 1-nov)',
  (select captured_since_first from public.v_member_latest where member_name = 'PinedaDS'), 2::bigint);
select pg_temp.assert_eq('miembro: enlazado con su persona por gamertag',
  (select person_id is not null from public.v_member_latest where member_name = 'PinedaDS'), true);
select pg_temp.assert_eq('fuerza media de los rivales',
  (select avg_opponent_skill from public.person_stats() t
     join public.accounts a on a.person_id = t.person_id where a.player_id = '333'), 1500::numeric);
-- Conciliación (migración 009): EA sumó 2 partidos (40 -> 42) y capturamos m1 y m2.
select pg_temp.assert_eq('conciliación: partidos que EA sumó',
  (select ea_games from public.v_reconciliation where member_name = 'PinedaDS'), 2);
select pg_temp.assert_eq('conciliación: partidos capturados en el mismo período',
  (select cap_games from public.v_reconciliation where member_name = 'PinedaDS'), 2::bigint);
select pg_temp.assert_eq('conciliación: todo cuadra',
  (select status from public.v_reconciliation where member_name = 'PinedaDS'), 'ok'::text);
do $$ begin
  begin
    perform raw from public.member_snapshots;
    raise exception 'FAIL: anon pudo leer member_snapshots.raw';
  exception when insufficient_privilege then raise notice 'PASS anon no lee member_snapshots.raw';
  end;
  begin
    insert into public.member_snapshots (club_id, member_name, snapshot_date, raw) values (1330384, 'x', current_date, '{}');
    raise exception 'FAIL: anon pudo insertar fotos de miembros';
  exception when insufficient_privilege then raise notice 'PASS anon no inserta fotos de miembros';
  end;
end $$;
reset role;

-- Conciliación con un partido perdido: EA dice 45 partidos en la foto siguiente (+5),
-- pero solo capturamos 2. Además, un miembro sin ningún partido capturado no desaparece.
set role service_role;
insert into public.member_snapshots (club_id, member_name, snapshot_date, captured_at, games_played, raw)
values (1330384, 'PinedaDS', '2026-11-03', '2026-11-03T00:00:00Z', 45, '{}'),
       (1330384, 'SinPartidos', '2026-11-01', '2026-11-01T00:00:00Z', 3, '{}'),
       (1330384, 'SinPartidos', '2026-11-03', '2026-11-03T00:00:00Z', 4, '{}');
reset role;
set role anon;
select pg_temp.assert_eq('conciliación: detecta partidos perdidos',
  (select status || ' ' || diff_games from public.v_reconciliation where member_name = 'PinedaDS'), 'faltan -3'::text);
select pg_temp.assert_eq('conciliación: miembro sin partidos capturados sigue apareciendo',
  (select status || ' ' || cap_games from public.v_reconciliation where member_name = 'SinPartidos'), 'faltan 0'::text);
reset role;
delete from public.member_snapshots where snapshot_date = '2026-11-03' or member_name = 'SinPartidos';

-- =============================================================================
-- 4c2. Rendimiento relativo al rol (migración 008).
--      Para tener un rol compartido, PinedaDS juega de delantero en m2:
--      delanteros = Hecodes m1 (7,5; 1 gol), Hecodes m2 (6,0; 1 asist.), Pineda m2 (6,5; 0)
--      promedio de calificación de delanteros = 6,667; G+A/90 de delanteros = 2·5400/16200 = 0,667
-- =============================================================================
update public.player_match_stats set position = 'forward' where match_id = 'm2' and player_id = '333';
set role anon;
select pg_temp.assert_eq('relativo: Pineda como delantero (6,5 / 6,667)',
  (select rating_idx from public.relative_stats_detail('position') where person_name <> 'Hecodes98' and group_key = 'forward'), 97.5::numeric);
-- 6,75 / 6,6666… = 1,01249… (la media periódica queda apenas por encima de 20/3) -> 101,2
select pg_temp.assert_eq('relativo: Hecodes como delantero (6,75 / 6,667)',
  (select rating_idx from public.relative_stats_detail('position') where person_name = 'Hecodes98' and group_key = 'forward'), 101.2::numeric);
select pg_temp.assert_eq('relativo: Pineda solo en su rol de medio = 100',
  (select rating_idx from public.relative_stats_detail('position') where person_name <> 'Hecodes98' and group_key = 'midfielder'), 100.0::numeric);
select pg_temp.assert_eq('relativo: índice final ponderado por minutos (97,5 y 100 con 5400 s cada uno)',
  (select rating_idx from public.relative_stats('position') t join public.accounts a on a.person_id = t.person_id where a.player_id = '333'), 98.8::numeric);
select pg_temp.assert_eq('relativo: G+A/90 de Hecodes vs delanteros (1,0 / 0,667)',
  (select ga90_idx from public.relative_stats_detail('position') where person_name = 'Hecodes98' and group_key = 'forward'), 150.0::numeric);
select pg_temp.assert_eq('relativo: roles jugados por Pineda',
  (select roles_played from public.relative_stats('position') t join public.accounts a on a.person_id = t.person_id where a.player_id = '333'), 2::bigint);
select pg_temp.assert_eq('relativo por arquetipo: devuelve filas',
  (select count(*) > 0 from public.relative_stats('archetype')), true);
reset role;
update public.player_match_stats set position = 'midfielder' where match_id = 'm2' and player_id = '333';

-- =============================================================================
-- 4d. Análisis (migración 007). Datos: m1 liga 2-1 (Hecodes 1 gol MVP, Pineda),
--     m2 amistoso 0-1 (Hecodes con su 2ª cuenta, Pineda). 2 jugadores por partido.
-- =============================================================================
set role service_role;
insert into public.club_snapshots (club_id, snapshot_date, skill_rating, current_division, season_points, raw)
values (1330384, '2026-11-02', 1595, 3, 47, '{"x":1}');
reset role;

set role anon;
select pg_temp.assert_eq('récords: más goles en un partido',
  (select max_goals_match from public.person_records() where person_name = 'Hecodes98'), 1::bigint);
select pg_temp.assert_eq('récords: racha goleadora',
  (select longest_scoring_streak from public.person_records() where person_name = 'Hecodes98'), 1::bigint);
select pg_temp.assert_eq('récords: invicto actual (el último partido fue derrota)',
  (select current_unbeaten_streak from public.person_records() where person_name = 'Hecodes98'), 0::bigint);
select pg_temp.assert_eq('comparar por tipo: liga',
  (select win_pct from public.person_split_stats('type') where person_name = 'Hecodes98' and bucket = 'Liga'), 100.0::numeric);
select pg_temp.assert_eq('comparar por tipo: amistoso',
  (select win_pct from public.person_split_stats('type') where person_name = 'Hecodes98' and bucket = 'Amistoso'), 0.0::numeric);
select pg_temp.assert_eq('comparar por tamaño del equipo',
  (select matches from public.person_split_stats('team_size') where person_name = 'Hecodes98' and bucket = '2 jugadores'), 2::bigint);
select pg_temp.assert_eq('comparar por rival: m1 (1600) fuerte, m2 (1400) débil',
  (select string_agg(bucket || '=' || matches, ',' order by bucket_order) from public.person_split_stats('rival') where person_name = 'Hecodes98'),
  'Rival fuerte=1,Rival débil=1'::text);
select pg_temp.assert_eq('foto del club: anon lee el nivel',
  (select skill_rating from public.club_snapshots), 1595);
do $$ begin
  begin
    perform raw from public.club_snapshots;
    raise exception 'FAIL: anon pudo leer club_snapshots.raw';
  exception when insufficient_privilege then raise notice 'PASS anon no lee club_snapshots.raw';
  end;
end $$;
reset role;

-- Partido incompleto: m2 con 3000 s de juego para todos (< 4860).
update public.player_match_stats set seconds_played = 3000 where match_id = 'm2';
set role anon;
select pg_temp.assert_eq('incompleto: se marca en la vista',
  (select bool_and(incomplete) from public.v_player_match_stats where match_id = 'm2'), true);
select pg_temp.assert_eq('incompleto: se puede excluir del ranking',
  (select matches from public.person_stats(p_exclude_incomplete => true) where person_name = 'Hecodes98'), 1::bigint);
select pg_temp.assert_eq('incompleto: se cuenta aparte',
  (select incomplete_matches from public.person_stats() where person_name = 'Hecodes98'), 1::bigint);
reset role;
update public.player_match_stats set seconds_played = 5400 where match_id = 'm2';

-- =============================================================================
-- 4e. Sugerencias del equipo (migración 011).
-- =============================================================================
-- División: los partidos son del 2026-11-01 y la única foto es del 2026-11-02 -> sin dato.
set role anon;
select pg_temp.assert_eq('división: sin foto previa -> sin dato',
  (select count(*) from public.v_player_match_stats where club_division is not null), 0::bigint);
select pg_temp.assert_eq('comparar por división: sin dato',
  (select bucket from public.person_split_stats('division') where person_name = 'Hecodes98'), 'Sin dato'::text);
reset role;
set role service_role;
insert into public.club_snapshots (club_id, snapshot_date, current_division, raw)
values (1330384, '2026-10-30', 5, '{"x":1}'), (1330384, '2026-11-01', 4, '{"x":1}');
reset role;
set role anon;
select pg_temp.assert_eq('división: foto del mismo día (no la anterior ni la siguiente)',
  (select string_agg(distinct club_division::text, ',') from public.v_player_match_stats), '4'::text);
select pg_temp.assert_eq('comparar por división: 2 partidos en 4ª',
  (select bucket || '=' || matches from public.person_split_stats('division') where person_name = 'Hecodes98'), 'División 4=2'::text);

reset role;

-- =============================================================================
-- 4e2. Promedios tal cual EA (018 deshace la ponderación por minutos de 017).
--      Aunque m2 dure solo 30 min (1800 s), cada partido pesa igual:
--      PinedaDS: (8,00 + 6,50) / 2 = 7,25; Hecodes98: 1 MVP / 2 PJ = 50 %.
-- =============================================================================
begin;
update public.player_match_stats set seconds_played = 1800 where match_id = 'm2';
set local role anon;
select pg_temp.assert_eq('tal cual EA: calificación media de PinedaDS (sin ponderar)',
  (select avg_rating from public.person_stats() t join public.accounts a on a.person_id = t.person_id where a.player_id = '333'), 7.25::numeric);
select pg_temp.assert_eq('tal cual EA: % MVP de Hecodes98 (sin ponderar)',
  (select mom_pct from public.person_stats() where person_name = 'Hecodes98'), 50.0::numeric);
select pg_temp.assert_eq('tal cual EA: partidos jugados',
  (select matches from public.person_stats() where person_name = 'Hecodes98'), 2::bigint);
rollback;

-- =============================================================================
-- 4f. Mejoras (migración 014).
-- =============================================================================
-- La división anotada al capturar tiene prioridad sobre la foto diaria (4ª).
set role service_role;
update public.matches set club_division = 2 where match_id = 'm1';
reset role;
set role anon;
select pg_temp.assert_eq('división: la anotada al capturar gana a la foto diaria',
  (select string_agg(distinct match_id || '=' || club_division, ',' order by match_id || '=' || club_division) from public.v_player_match_stats), 'm1=2,m2=4'::text);
select pg_temp.assert_eq('división: anon lee la columna en matches',
  (select club_division from public.matches where match_id = 'm1'), 2::smallint);
-- Sin pg_net ni vault (Docker) la función responde "no disponible" en vez de fallar.
select pg_temp.assert_eq('disparo: anon NO puede ejecutar dispatch_collector (tras 015 sigue revocado)',
  has_function_privilege('anon', 'public.dispatch_collector()', 'execute'), false);
select pg_temp.assert_eq('estado del disparo: anon lo consulta sin error',
  (select available::text || '/' || token_configured::text from public.dispatch_status()), 'false/false'::text);
reset role;
do $$ begin
  begin
    update public.matches set club_division = 0 where match_id = 'm1';
    raise exception 'FAIL: división 0 aceptada';
  exception when check_violation then raise notice 'PASS división fuera de rango rechazada';
  end;
end $$;
update public.matches set club_division = null;

-- 040: nivel del club en cada partido.
set role service_role;
update public.matches set club_skill_rating = 1650 where match_id = 'm1';
reset role;
set role anon;
select pg_temp.assert_eq('040: anon lee el nivel del club en matches',
  (select club_skill_rating from public.matches where match_id = 'm1'), 1650);
do $$ begin
  update public.matches set club_skill_rating = 1 where match_id = 'm1';
  raise exception 'FAIL 040: anon escribió el nivel del club';
exception when insufficient_privilege then raise notice 'PASS 040: anon no puede escribir el nivel del club';
end $$;
reset role;
do $$ begin
  update public.matches set club_skill_rating = 0 where match_id = 'm1';
  raise exception 'FAIL 040: nivel 0 aceptado';
exception when check_violation then raise notice 'PASS 040: nivel 0 rechazado';
end $$;
update public.matches set club_skill_rating = null;

-- =============================================================================
-- 4g. 019: fotos crudas de EA (ea_snapshots) y división del rival
-- =============================================================================
insert into public.ea_snapshots (for_club_id, club_id, endpoint, snapshot_date, is_opponent, payload) values
  (1330384, 1330384, 'clubs/info', '2026-11-10', false, '{"name":"x"}'),
  (1330384, 999001, 'clubs/overallStats', '2026-11-10', true, '{"skillRating":"1500"}');
insert into public.ea_snapshots (for_club_id, club_id, endpoint, snapshot_date, is_opponent, payload) values
  (1330384, 1330384, 'clubs/info', '2026-11-10', false, '{"name":"y"}')
  on conflict (for_club_id, club_id, endpoint, snapshot_date) do update set payload = excluded.payload;
select pg_temp.assert_eq('ea_snapshots: una fila por club, endpoint y día', (select count(*) from public.ea_snapshots), 2::bigint);
do $$
begin
  begin
    insert into public.ea_snapshots (for_club_id, club_id, endpoint, snapshot_date, payload) values (1330384, 1, 'otro/endpoint', '2026-11-10', '{}');
    raise exception 'FAIL: endpoint desconocido aceptado';
  exception when check_violation then raise notice 'PASS endpoint desconocido rechazado';
  end;
  begin
    update public.matches set opponent_division = 0;
    raise exception 'FAIL: división del rival 0 aceptada';
  exception when check_violation then raise notice 'PASS división del rival fuera de rango rechazada';
  end;
end $$;
update public.matches set opponent_division = 6 where match_id = (select min(match_id) from public.matches);
set role anon;
select pg_temp.assert_eq('anon lee la división del rival', (select count(*) from public.matches where opponent_division = 6), 1::bigint);
do $$
begin
  perform 1 from public.ea_snapshots;
  raise exception 'FAIL: anon pudo leer ea_snapshots';
exception when insufficient_privilege then raise notice 'PASS anon no lee ea_snapshots';
end $$;
reset role;

-- =============================================================================
-- 4h. 020: temporadas, escudo y contadores nuevos
-- =============================================================================
insert into public.club_seasons (club_id, season_no, started_at, ended_at, detected_by) values
  (1330384, 1, '2026-10-22T07:00Z', '2026-12-03T07:00Z', 'calendario del juego'),
  (1330384, 2, '2026-12-03T07:00Z', null, 'reinicio de EA');
do $$
begin
  begin
    insert into public.club_seasons (club_id, season_no, started_at, detected_by) values (1330384, 3, now(), 'reinicio de EA');
    raise exception 'FAIL: dos temporadas abiertas en el mismo club';
  exception when unique_violation then raise notice 'PASS una sola temporada abierta por club';
  end;
  begin
    insert into public.club_seasons (club_id, season_no, started_at, ended_at, detected_by) values (1330384, 9, '2026-12-05', '2026-12-01', 'reinicio de EA');
    raise exception 'FAIL: temporada que termina antes de empezar';
  exception when check_violation then raise notice 'PASS fin anterior al inicio rechazado';
  end;
end $$;
update public.clubs set team_id = 243, crest_asset_id = 99020510 where club_id = 1330384;
set role anon;
select pg_temp.assert_eq('anon lee las temporadas', (select count(*) from public.club_seasons), 2::bigint);
select pg_temp.assert_eq('anon lee el escudo', (select crest_asset_id from public.clubs where club_id = 1330384), 99020510::bigint);
select pg_temp.assert_eq('vista con contadores nuevos', (select count(*) from public.v_player_match_stats where (short_passes_ok_exp is null) <> (dribbles_exp is null) or (out_of_position_severe_exp is null) <> (dribbles_exp is null)), 0::bigint);
select pg_temp.assert_eq('vista con tipos de atajada', (select count(parry_saves) >= 0 from public.v_player_match_stats), true);
select pg_temp.assert_eq('022: vista con media del Pro por partido', (select count(pro_overall) >= 0 from public.v_player_match_stats), true);
select pg_temp.assert_eq('023: vista con humanos del rival', (select count(opponent_humans) >= 0 from public.v_player_match_stats), true);
select pg_temp.assert_eq('023: anon lee los humanos del rival', (select count(opponent_humans) >= 0 from public.matches), true);
select pg_temp.assert_eq('024: vista con contadores nuevos útiles', (select count(outside_goals_exp) + count(corner_assists_exp) + count(backward_passes_ok_exp) + count(aerial_won_def_exp) >= 0 from public.v_player_match_stats), true);
select pg_temp.assert_eq('024: vista con contadores solo guardados', (select count(fb_use_the_ball_exp) + count(penalties_taken_exp) + count(tackles_lost_exp) >= 0 from public.v_player_match_stats), true);
select pg_temp.assert_eq('024: los nuevos son null donde faltan los contadores, igual que los demás', (select count(*) from public.v_player_match_stats where (outside_goals_exp is null) <> (dribbles_exp is null)), 0::bigint);
do $$
begin
  insert into public.club_seasons (club_id, season_no, started_at, detected_by) values (1330384, 5, now(), 'reinicio de EA');
  raise exception 'FAIL: anon pudo escribir temporadas';
exception when insufficient_privilege then raise notice 'PASS anon no escribe temporadas';
end $$;
reset role;

-- 023: el relleno desde el JSON crudo cuenta los jugadores del rival (mismo UPDATE que la migración).
insert into public.match_raw (match_id, club_id, match_type, payload) values
  ('m23', 1330384, 'leagueMatch', '{"players": {"1330384": {"1": {}}, "777": {"a": {}, "b": {}, "c": {}}}}');
insert into public.matches (match_id, club_id, match_type, played_at, goals_for, goals_against, outcome, opponent_club_id) values
  ('m23', 1330384, 'leagueMatch', '2026-11-05T20:00:00Z', 1, 0, 'win', 777);
update public.matches m
   set opponent_humans = (select count(*)::smallint from jsonb_object_keys(r.payload -> 'players' -> m.opponent_club_id::text))
  from public.match_raw r
 where r.match_id = m.match_id and m.opponent_club_id is not null and m.opponent_humans is null
   and jsonb_typeof(r.payload -> 'players' -> m.opponent_club_id::text) = 'object';
select pg_temp.assert_eq('023: humanos del rival desde el JSON crudo', (select opponent_humans from public.matches where match_id = 'm23'), 3::smallint);
select pg_temp.assert_eq('023: sin JSON del rival queda en null', (select opponent_humans from public.matches where match_id = 'm3'), null::smallint);
do $$
begin
  update public.matches set opponent_humans = 12 where match_id = 'm23';
  raise exception 'FAIL: se aceptaron 12 humanos rivales';
exception when check_violation then raise notice 'PASS 023 rechaza más de 11 humanos';
end $$;

-- 025: vistas de datos de EA que antes no se mostraban (forma real de las respuestas de EA).
insert into public.ea_snapshots (for_club_id, club_id, endpoint, snapshot_date, is_opponent, payload) values
  (1330384, 1330384, 'members/career/stats', '2026-11-20', false, '{"members":[{"name":"Viejo","gamesPlayed":"1","goals":"0","assists":"0","ratingAve":"6.0","manOfTheMatch":"0","favoritePosition":"defender"}]}'),
  (1330384, 1330384, 'members/career/stats', '2026-11-22', false, '{"members":[{"name":"PinedaDS","gamesPlayed":"56","goals":"40","assists":"33","ratingAve":"7.7","manOfTheMatch":"12","favoritePosition":"forward"}],"positionCount":{}}'),
  (1330384, 1330384, 'club/playoffAchievements', '2026-11-22', false, '[{"seasonId":"5","bestDivision":"3"}]'),
  (1330384, 777, 'clubs/overallStats', '2026-11-05', true, '{"skillRating":"1442","gamesPlayed":"23","wins":"9","ties":"3","losses":"11","goals":"63","goalsAgainst":"67","promotions":"2","relegations":"0"}'),
  (1330384, 777, 'currentSeasonLeaderboard', '2026-11-05', true, '{"currentDivision":"5","points":"30","promotions":"1","relegations":"0","clubInfo":{"name":"Rival 777"}}');
update public.member_snapshots set raw = '{"nationality":{"label":"Colombia","isoCode":"CO"}}' where member_name = 'PinedaDS' and snapshot_date = '2026-11-02';
set role anon;
select pg_temp.assert_eq('046/050: sin las funciones y vistas retiradas', (
  select count(*) from (
    select proname as name from pg_proc where pronamespace = 'public'::regnamespace
    union all select relname from pg_class where relnamespace = 'public'::regnamespace
  ) o where name in ('pair_stats', 'with_without_stats', 'v_person_totals', 'v_member_career',
                          'position_fit', 'position_stats', 'v_playoff_achievements')), 0::bigint);
select pg_temp.assert_eq('025: rival, nivel', (select skill_rating from public.v_opponent_snapshots where opponent_club_id = 777), 1442);
select pg_temp.assert_eq('025: rival, división y nombre', (select current_division || ' ' || name from public.v_opponent_snapshots where opponent_club_id = 777), '5 Rival 777');
select pg_temp.assert_eq('029: rival, ascensos y descensos de la temporada', (select season_promotions || '/' || season_relegations from public.v_opponent_snapshots where opponent_club_id = 777), '1/0');
select pg_temp.assert_eq('029: rival, los de toda su historia siguen igual', (select promotions || '/' || relegations from public.v_opponent_snapshots where opponent_club_id = 777), '2/0');
select pg_temp.assert_eq('025: perfil, nacionalidad', (select nationality from public.v_member_profile where member_name = 'PinedaDS'), 'Colombia');
do $$
begin
  perform 1 from public.ea_snapshots limit 1;
  raise exception 'FAIL: anon pudo leer ea_snapshots';
exception when insufficient_privilege then raise notice 'PASS 025 anon sigue sin leer ea_snapshots';
end $$;
do $$
begin
  perform raw from public.member_snapshots limit 1;
  raise exception 'FAIL: anon pudo leer member_snapshots.raw';
exception when insufficient_privilege then raise notice 'PASS 025 anon sigue sin leer el JSON crudo de miembros';
end $$;
reset role;

-- 026: humanos rivales sin identificar (forma real de players[<rival>] en el JSON de EA).
insert into public.match_raw (match_id, club_id, match_type, payload) values
  ('m26', 1330384, 'leagueMatch', '{"players": {"1330384": {"1": {"pos": "forward"}}, "888": {"9001": {"playername": "Tercero", "pos": "midfielder", "secondsPlayed": "5400", "goals": "1", "assists": "2", "shots": "3", "passesmade": "20", "passattempts": "25", "match_event_aggregate_0": "97:7,105:1,106:2", "match_event_aggregate_1": "182:4,152:3,112:2,115:1"}, "9002": {"playername": "Otro", "pos": "forward", "secondsPlayed": "2700", "goals": "0", "assists": "0", "shots": "1", "passesmade": "5", "passattempts": "8"}}}}');
insert into public.matches (match_id, club_id, match_type, played_at, goals_for, goals_against, outcome, opponent_club_id) values
  ('m26', 1330384, 'leagueMatch', '2026-11-06T20:00:00Z', 0, 1, 'loss', 888);
set role anon;
select pg_temp.assert_eq('026: dos humanos rivales', (select count(*) from public.v_opponent_player_stats where played_at = '2026-11-06T20:00:00Z'), 2::bigint);
select pg_temp.assert_eq('026: conducciones y pérdidas del medio rival', (select carries_exp || '/' || possession_lost_exp from public.v_opponent_player_stats where position = 'midfielder' and played_at = '2026-11-06T20:00:00Z'), '7/3');
select pg_temp.assert_eq('026: pase peor, filtrados, superados y 2ª asist.', (select should_have_passed_exp || '/' || through_passes_exp || '/' || beats_exp || '/' || second_assists_exp from public.v_opponent_player_stats where position = 'midfielder' and played_at = '2026-11-06T20:00:00Z'), '4/3/2/1');
select pg_temp.assert_eq('026: oficiales del medio rival', (select goals || '/' || assists || '/' || shots || '/' || passes_made || '/' || pass_attempts || '/' || seconds_played from public.v_opponent_player_stats where position = 'midfielder' and played_at = '2026-11-06T20:00:00Z'), '1/2/3/20/25/5400');
select pg_temp.assert_eq('026: sin contadores queda en null, no en 0', (select carries_exp from public.v_opponent_player_stats where position = 'forward' and played_at = '2026-11-06T20:00:00Z'), null::integer);
reset role;
-- 027: más datos del mismo rival (agregados a m26 con la forma real de EA).
update public.match_raw set payload = jsonb_set(payload, '{players,888,9001}', (payload #> '{players,888,9001}') || '{"rating": "7.80", "tacklesmade": "4", "tackleattempts": "6", "saves": "0", "goalsconceded": "1", "cleansheetsgk": "0", "redcards": "0", "mom": "1", "match_event_aggregate_2": "6:5,108:2,109:1,265:1,266:2,13:2,19:1,30:9,31:3,177:6,158:2"}'::jsonb)
 where match_id = 'm26';
set role anon;
select pg_temp.assert_eq('027: calificación y entradas del medio rival', (select rating || '/' || tackles_made || '/' || tackle_attempts from public.v_opponent_player_stats where position = 'midfielder' and played_at = '2026-11-06T20:00:00Z'), '7.80/4/6');
select pg_temp.assert_eq('027: MVP del rival', (select is_mom from public.v_opponent_player_stats where position = 'midfielder' and played_at = '2026-11-06T20:00:00Z'), true);
select pg_temp.assert_eq('027: intercep., recuperaciones y aéreos', (select interceptions_exp || '/' || possession_won_exp || '/' || aerial_duels_won_exp || '/' || aerial_won_att_exp || '/' || aerial_won_def_exp from public.v_opponent_player_stats where position = 'midfielder' and played_at = '2026-11-06T20:00:00Z'), '5/3/3/1/2');
select pg_temp.assert_eq('027: tiros por zona, pase adelante, mejor opción y quitados', (select box_shots_on_exp || '/' || outside_shots_off_exp || '/' || forward_passes_ok_exp || '/' || forward_passes_failed_exp || '/' || best_option_exp || '/' || dispossessed_exp from public.v_opponent_player_stats where position = 'midfielder' and played_at = '2026-11-06T20:00:00Z'), '2/1/9/3/6/2');
select pg_temp.assert_eq('027: los contadores de la 026 siguen iguales', (select carries_exp || '/' || possession_lost_exp || '/' || should_have_passed_exp from public.v_opponent_player_stats where position = 'midfielder' and played_at = '2026-11-06T20:00:00Z'), '7/3/4');
reset role;
select pg_temp.assert_eq('026: la vista no expone nombres, cuentas ni el club rival',
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'v_opponent_player_stats'
     and column_name in ('playername', 'player_id', 'person_id', 'person_name', 'opponent_club_id', 'opponent_name', 'match_id')), 0::bigint);
set role anon;
do $$
begin
  perform 1 from public.match_raw limit 1;
  raise exception 'FAIL: anon pudo leer match_raw';
exception when insufficient_privilege then raise notice 'PASS 026 anon sigue sin leer match_raw';
end $$;
reset role;

-- 030: chequeo de integridad contra el JSON crudo de EA.
insert into public.match_raw (match_id, club_id, match_type, payload) values
  ('mint', 1330384, 'leagueMatch', '{"timestamp": "1764000000", "clubs": {"1330384": {"goals": "2", "goalsAgainst": "1", "wins": "1", "ties": "0", "losses": "0"}, "999": {"goals": "1"}}, "players": {"1330384": {"55501": {"playername": "Integro", "pos": "midfielder", "archetypeid": "11", "rating": "7.40", "goals": "1", "assists": "0", "shots": "3", "passattempts": "20", "passesmade": "18", "tackleattempts": "2", "tacklesmade": "1", "mom": "1", "redcards": "0", "saves": "0", "goalsconceded": "1", "cleansheetsdef": "0", "cleansheetsgk": "0", "secondsPlayed": "5400", "gameTime": "5400", "match_event_aggregate_0": "174:3,6:1"}}, "999": {"9": {}, "10": {}}}}');
insert into public.matches (match_id, club_id, match_type, played_at, goals_for, goals_against, outcome, opponent_club_id, opponent_humans) values
  ('mint', 1330384, 'leagueMatch', to_timestamp(1764000000), 2, 1, 'win', 999, 2);
insert into public.accounts (player_id, last_known_name) values ('55501', 'Integro');
insert into public.player_match_stats (match_id, player_id, playername, position, archetype_id, rating, goals, assists, shots, pass_attempts, passes_made,
  tackle_attempts, tackles_made, is_mom, red_cards, saves, goals_conceded, clean_sheets_def, clean_sheets_gk, seconds_played, game_time, event_counts) values
  ('mint', '55501', 'Integro', 'midfielder', 11, 7.40, 1, 0, 3, 20, 18, 2, 1, true, 0, 0, 1, 0, 0, 5400, 5400, '{"174": 3, "6": 1}');
select pg_temp.assert_eq('030: un partido íntegro no tiene diferencias', (select count(*) from public.integrity_mismatches() where match_id = 'mint'), 0::bigint);
update public.player_match_stats set goals = 2 where match_id = 'mint';
select pg_temp.assert_eq('030: un gol alterado aparece', (select field || ' ' || stored || ' frente a ' || from_ea from public.integrity_mismatches() where match_id = 'mint'), 'goles 2 frente a 1');
update public.player_match_stats set goals = 1 where match_id = 'mint';
update public.matches set outcome = 'draw' where match_id = 'mint';
select pg_temp.assert_eq('030: un resultado alterado aparece', (select field || ' ' || stored || ' frente a ' || from_ea from public.integrity_mismatches() where match_id = 'mint'), 'resultado draw frente a win');
update public.matches set outcome = 'win' where match_id = 'mint';
update public.match_raw set payload = jsonb_set(payload, '{players,1330384,55502}', '{"playername": "Fantasma"}') where match_id = 'mint';
select pg_temp.assert_eq('030: un jugador que falta aparece', (select field || ' ' || player_id from public.integrity_mismatches() where match_id = 'mint'), 'jugador 55502');
update public.match_raw set payload = payload #- '{players,1330384,55502}' where match_id = 'mint';
select pg_temp.assert_eq('030: el filtro por club deja fuera los demás clubes', (select count(*) from public.integrity_mismatches(424242)), 0::bigint);
set role anon;
select pg_temp.assert_eq('030: el equipo puede ver el reporte con la clave pública', (select (public.integrity_report(1330384) ->> 'matches') is not null), true);
do $$
begin
  perform public.integrity_mismatches();
  raise exception 'FAIL: anon ejecutó integrity_mismatches';
exception when insufficient_privilege then raise notice 'PASS 030 anon no ejecuta integrity_mismatches directo';
end $$;
reset role;

-- 031: el reporte se reutiliza 5 minutos y nadie lee la caché directo.
select pg_temp.assert_eq('031: la primera llamada calcula', (select (public.integrity_report(424242) ->> 'cached')::boolean), false);
select pg_temp.assert_eq('031: la segunda llamada reutiliza el resultado', (select (public.integrity_report(424242) ->> 'cached')::boolean), true);
set role anon;
do $$
begin
  perform 1 from public.integrity_cache limit 1;
  raise exception 'FAIL: anon leyó integrity_cache';
exception when insufficient_privilege then raise notice 'PASS 031 anon no lee la caché del chequeo';
end $$;
reset role;
select pg_temp.assert_eq('031: anon sin TRUNCATE en las vistas', has_table_privilege('anon', 'public.v_opponent_player_stats', 'TRUNCATE'), false);

-- 033: código 212 de los rivales.
update public.match_raw set payload = jsonb_set(payload, '{players,888,9001}', (payload #> '{players,888,9001}') || '{"match_event_aggregate_3": "212:2"}'::jsonb)
 where match_id = 'm26';
set role anon;
select pg_temp.assert_eq('033: 212 del medio rival', (select fb_use_the_ball_exp from public.v_opponent_player_stats where position = 'midfielder' and played_at = '2026-11-06T20:00:00Z'), 2);
select pg_temp.assert_eq('033: sin contadores, 212 en null', (select fb_use_the_ball_exp from public.v_opponent_player_stats where position = 'forward' and played_at = '2026-11-06T20:00:00Z'), null::integer);
select pg_temp.assert_eq('033: los contadores anteriores siguen iguales', (select carries_exp || '/' || possession_lost_exp || '/' || interceptions_exp from public.v_opponent_player_stats where position = 'midfielder' and played_at = '2026-11-06T20:00:00Z'), '7/3/5');
reset role;
-- 034: arquetipo de los rivales.
update public.match_raw set payload = jsonb_set(payload, '{players,888,9001}', (payload #> '{players,888,9001}') || '{"archetypeid": "10"}'::jsonb)
 where match_id = 'm26';
set role anon;
select pg_temp.assert_eq('034: arquetipo del medio rival', (select archetype_id from public.v_opponent_player_stats where position = 'midfielder' and played_at = '2026-11-06T20:00:00Z'), 10);
select pg_temp.assert_eq('034: los contadores anteriores siguen iguales', (select carries_exp || '/' || fb_use_the_ball_exp from public.v_opponent_player_stats where position = 'midfielder' and played_at = '2026-11-06T20:00:00Z'), '7/2');
reset role;
select pg_temp.assert_eq('033: sigue sin nombres, cuentas ni club rival',
  (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'v_opponent_player_stats'
     and column_name in ('playername', 'player_id', 'person_id', 'person_name', 'opponent_club_id', 'opponent_name', 'match_id')), 0::bigint);

-- 044: recuperaciones por zona de los rivales y propias.
update public.match_raw set payload = jsonb_set(payload, '{players,888,9001}', (payload #> '{players,888,9001}') || '{"match_event_aggregate_3": "212:2,108:4,110:1"}'::jsonb)
 where match_id = 'm26';
set role anon;
select pg_temp.assert_eq('044: las zonas del rival suman sus recuperaciones', (select possession_won_def_exp + possession_won_mid_exp + possession_won_att_exp = possession_won_exp and possession_won_def_exp >= 4 and possession_won_att_exp >= 1 from public.v_opponent_player_stats where position = 'midfielder' and played_at = '2026-11-06T20:00:00Z'), true);
select pg_temp.assert_eq('044: rival sin contadores, zonas en null', (select possession_won_def_exp from public.v_opponent_player_stats where position = 'forward' and played_at = '2026-11-06T20:00:00Z'), null::integer);
reset role;
update public.player_match_stats set event_counts = event_counts || '{"108": 3, "110": 2}'::jsonb where match_id = 'mint';
set role anon;
select pg_temp.assert_eq('044: zonas propias', (select possession_won_def_exp || '/' || possession_won_mid_exp || '/' || possession_won_att_exp || '/' || possession_won_exp from public.v_player_match_stats where match_id = 'mint'), '3/0/2/5'::text);
reset role;
update public.player_match_stats set event_counts = event_counts - '108' - '110' where match_id = 'mint';

-- 045: los contadores del rival se leen igual limpios, con comas de más, repetidos o con pares no válidos.
create temp table forms045 (label text, a0 text, a1 text, expected text);
insert into forms045 values
  ('limpios', '97:7,6:2', '105:1,107:2', '7/2/3'),
  ('comas de más', ',97:7,,6:2,', ',105:1,107:2', '7/2/3'),
  ('código repetido', '97:3,6:2', '97:4,105:1,107:2', '7/2/3'),
  ('pares no válidos', '97:7,x:1,6:2,8', '105:1,107:2', '7/2/3'),
  ('ceros a la izquierda', '97:07,6:2', '105:1,107:2', '7/2/3'),
  ('sin pares válidos', 'x', '', null),
  ('vacíos', '', '', null);
do $$
declare f record; got text;
begin
  for f in select * from forms045 loop
    update public.match_raw set payload = jsonb_set(payload, '{players,888,9002}', (payload #> '{players,888,9002}')
      || jsonb_build_object('match_event_aggregate_0', f.a0, 'match_event_aggregate_1', f.a1)) where match_id = 'm26';
    select carries_exp || '/' || interceptions_exp || '/' || possession_lost_exp into got
      from public.v_opponent_player_stats where position = 'forward' and played_at = '2026-11-06T20:00:00Z';
    if got is distinct from f.expected then raise exception 'FAIL 045 %: % en vez de %', f.label, got, f.expected; end if;
    raise notice 'PASS 045 %', f.label;
  end loop;
end $$;
drop table forms045;
update public.match_raw set payload = payload #- '{players,888,9002,match_event_aggregate_0}' #- '{players,888,9002,match_event_aggregate_1}' where match_id = 'm26';

-- =============================================================================
-- 052. Totales de rivales por día y posición: suman lo mismo que la vista.
-- =============================================================================
begin;
select pg_temp.assert_eq('052: hay rivales con los que probar', (select count(*) > 0 from public.v_opponent_player_stats where seconds_played >= 2700 and position <> 'goalkeeper' and rating is not null), true);
select public.refresh_rival_totals();
create function pg_temp.rival_diff() returns bigint language sql as $$
  select count(*) from (
    select (played_at at time zone 'America/Bogota')::date as day, position, carries_exp is not null as has_events, count(*) as appearances, sum(seconds_played) as seconds_played,
           sum(rating) as rating, sum(passes_made) as passes_made, sum(carries_exp) as carries_exp, sum(possession_lost_exp) as possession_lost_exp
      from public.v_opponent_player_stats where seconds_played >= 2700 and position <> 'goalkeeper' and rating is not null group by 1, 2, 3
  ) v
  full join public.rival_daily_totals t using (day, position, has_events)
  where row(v.appearances, v.seconds_played, v.rating, v.passes_made, v.carries_exp, v.possession_lost_exp)
        is distinct from row(t.appearances, t.seconds_played, t.rating, t.passes_made, t.carries_exp, t.possession_lost_exp)
$$;
select pg_temp.assert_eq('052: los totales coinciden con la vista', pg_temp.rival_diff(), 0::bigint);
select pg_temp.assert_eq('052: sin arqueros', (select count(*) from public.rival_daily_totals where position = 'goalkeeper'), 0::bigint);
select pg_temp.assert_eq('052: sin contadores queda en null, no en 0', (select count(*) from public.rival_daily_totals where has_events = (carries_exp is null)), 0::bigint);
-- Desde un día: no toca los anteriores y repone los siguientes.
update public.rival_daily_totals set appearances = 999;
select public.refresh_rival_totals((select max(day) from public.rival_daily_totals));
select pg_temp.assert_eq('052: solo vuelve a sumar desde el día pedido', (select count(*) from public.rival_daily_totals where (appearances = 999) = (day = (select max(day) from public.rival_daily_totals))), 0::bigint);
select public.refresh_rival_totals();
select pg_temp.assert_eq('052: completa, repone todo', pg_temp.rival_diff(), 0::bigint);
set local role anon;
select pg_temp.assert_eq('052: anon lee los totales', (select count(*) > 0 from public.rival_daily_totals), true);
reset role;
select pg_temp.assert_eq('052: los roles públicos no escriben ni recalculan', (
  select count(*) from (values ('anon'), ('authenticated')) r(role_name), (values ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE')) p(privilege)
   where has_table_privilege(role_name::name, 'public.rival_daily_totals', privilege) or has_function_privilege(role_name::name, 'public.refresh_rival_totals(date)', 'EXECUTE')), 0::bigint);
rollback;

-- 032: huellas públicas del JSON original (sin su contenido).
set role anon;
select pg_temp.assert_eq('032: anon ve la huella de cada partido', (select length(sha256) from public.raw_match_hashes(1330384) where match_id = 'mint'), 64);
select pg_temp.assert_eq('032: solo match_id, club y huella', (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'raw_match_hashes'), 0::bigint);
reset role;
select pg_temp.assert_eq('032: la huella es estable', (select sha256 from public.raw_match_hashes(1330384) where match_id = 'mint') = (select sha256 from public.raw_match_hashes(1330384) where match_id = 'mint'), true);
create temp table h032 as select sha256 from public.raw_match_hashes(1330384) where match_id = 'mint';
update public.match_raw set payload = jsonb_set(payload, '{players,1330384,55501,goals}', '"2"') where match_id = 'mint';
select pg_temp.assert_eq('032: si cambia el JSON, cambia la huella', (select sha256 from public.raw_match_hashes(1330384) where match_id = 'mint') <> (select sha256 from h032), true);
update public.match_raw set payload = jsonb_set(payload, '{players,1330384,55501,goals}', '"1"') where match_id = 'mint';
select pg_temp.assert_eq('032: al volver al original, vuelve la huella', (select sha256 from public.raw_match_hashes(1330384) where match_id = 'mint') = (select sha256 from h032), true);

-- 037: huellas original-v1, contenido-v1 y perfil-v1. Ver docs/fingerprints.md.
begin;

-- Mismo JSON y mismas referencias que en las pruebas de JavaScript.
create temp table j037 as select '{"matchId":"m1","timestamp":1795933654,"timeAgo":{"unit":"days","number":3},"clubs":{"9":{"goals":"1","details":{"name":"Club \"B\"","teamId":7}},"10":{"goals":"2","TEAM":"5","details":{"name":"Ñandú FC","customKit":{"kitColor1":"ff0000"}}}},"players":{"10":{"77":{"playername":"José","rating":"7.40","derivedLabels":{"exactPlatform":"ps5"}}}},"aggregate":{"10":{"a":1.5,"bb":[1,2,{"z":null,"y":true}],"é":"x"}}}'::jsonb as j;
select pg_temp.assert_eq('037: referencia común, huella original',
  (select encode(sha256(convert_to(j::text, 'UTF8')), 'hex') from j037),
  '2b1393d7df7d38119d0d93e135348902b8b991042557ebc00bc30b51bc160727');
select pg_temp.assert_eq('037: referencia común, huella de contenido',
  (select encode(sha256(convert_to(public.match_payload_content_v1(j)::text, 'UTF8')), 'hex') from j037),
  '1a9a0963962244a13c8e8fcf6ab782e0339d723b3473993e41a0a90ba7282ecc');
select pg_temp.assert_eq('037: referencia común, huella de perfil',
  (select encode(sha256(convert_to(public.match_payload_profile_v1(j)::text, 'UTF8')), 'hex') from j037),
  'ad0820da53e6c91e10b6eb07b15e2e7e6b0490c280e953417ecdbf67a60d6df4');
select pg_temp.assert_eq('037: el despachador usa perfil-v1',
  (select public.match_payload_profile(j, 'perfil-v1') from j037),
  '{"9":{"name":"Club \"B\"","teamId":7},"10":{"name":"Ñandú FC","customKit":{"kitColor1":"ff0000"}}}'::jsonb);
select pg_temp.assert_eq('037: huella de perfil vacío en cada caso',
  (select array_agg(distinct encode(sha256(convert_to(public.match_payload_profile_v1(payload)::text, 'UTF8')), 'hex'))
     from (values ('[1, 2]'::jsonb), ('{}'), ('{"clubs":[]}'), ('{"clubs":{}}'),
                  ('{"clubs":{"1":null,"2":{},"3":[]}}'), (null)) as casos(payload)),
  array['44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a']);
select pg_temp.assert_eq('037: se incluye details si la clave existe, incluso con valor null',
  public.match_payload_profile_v1('{"clubs":{"1":{"details":null},"2":{},"3":[]}}'::jsonb),
  '{"1":null}'::jsonb);
select pg_temp.assert_eq('037: el despachador usa contenido-v1',
  (select public.match_payload_content(j, 'contenido-v1') = public.match_payload_content_v1(j) from j037), true);
select pg_temp.assert_eq('037: sin clubs no inventa la clave',
  public.match_payload_content_v1('{"timeAgo": 1, "matchId": "x"}'::jsonb), '{"matchId": "x"}'::jsonb);
select pg_temp.assert_eq('037: un JSON que no es objeto queda igual',
  public.match_payload_content_v1('[1, 2]'::jsonb), '[1, 2]'::jsonb);
-- Casos límite de escritura (los mismos que .github/scripts/test/jsonb-cases.json, verificados en Supabase).
select pg_temp.assert_eq('037: números como los escribe Postgres',
  ('[1e+21, 1.5e-7, -2.5e-8, 0.30000000000000004, 9007199254740992]'::jsonb)::text,
  '[1000000000000000000000, 0.00000015, -0.000000025, 0.30000000000000004, 9007199254740992]');
select pg_temp.assert_eq('037: claves por longitud en bytes y luego byte a byte',
  ('{"😀":1,"é":2,"ab":3,"b":4,"":5,"aa":6,"B":7}'::jsonb)::text,
  '{"": 5, "B": 7, "b": 4, "aa": 6, "ab": 3, "é": 2, "😀": 1}');
select pg_temp.assert_eq('037: escapes de texto',
  ('"\u0001\u001f\b\f\n\r\t a\"b\\c/d"'::jsonb)::text, '"\u0001\u001f\b\f\n\r\t a\"b\\c/d"');

update public.match_raw
   set payload = jsonb_set(payload || '{"timeAgo": {"unit": "days", "number": 1}}', '{clubs,1330384,details}', '{"name": "Club", "customKit": {"kitColor1": "aa"}}')
 where match_id = 'mint';
create temp table p037 as select payload from public.match_raw where match_id = 'mint';
create temp table h037 as
  select * from public.raw_match_capture_hashes(1330384) where match_id = 'mint';

create function pg_temp.check037(p_label text, p_payload jsonb, p_content_changes boolean, p_profile_changes boolean)
returns void language plpgsql as $$
begin
  update public.match_raw set payload = p_payload where match_id = 'mint';
  perform pg_temp.assert_eq('037: ' || p_label || ' | original cambia y contenido/perfil según el caso',
    (select array[a.sha256_original <> h.sha256_original,
                  a.sha256_contenido <> h.sha256_contenido,
                  a.sha256_perfil <> h.sha256_perfil]
       from public.raw_match_capture_hashes(1330384) a join h037 h using (match_id)),
    array[true, p_content_changes, p_profile_changes]);
  update public.match_raw set payload = (select payload from p037) where match_id = 'mint';
end;
$$;

-- Campos volátiles: cambia la original y solo details cambia el perfil.
select pg_temp.check037('cambiar timeAgo', (select jsonb_set(payload, '{timeAgo}', '{"unit": "days", "number": 6}') from p037), false, false);
select pg_temp.check037('cambiar details', (select jsonb_set(payload, '{clubs,1330384,details,customKit,kitColor1}', '"bb"') from p037), false, true);
select pg_temp.check037('quitar timeAgo', (select payload - 'timeAgo' from p037), false, false);
-- Datos del partido: cambia el contenido y se conserva el perfil.
select pg_temp.check037('cambiar los goles de un jugador', (select jsonb_set(payload, '{players,1330384,55501,goals}', '"9"') from p037), true, false);
select pg_temp.check037('cambiar los goles del club', (select jsonb_set(payload, '{clubs,1330384,goals}', '"9"') from p037), true, false);
select pg_temp.check037('cambiar TEAM', (select jsonb_set(payload, '{clubs,1330384,TEAM}', '"123"') from p037), true, false);
select pg_temp.check037('cambiar la fecha', (select jsonb_set(payload, '{timestamp}', '1') from p037), true, false);
select pg_temp.check037('cambiar aggregate', (select jsonb_set(payload, '{aggregate}', '{"x": 1}') from p037), true, false);
select pg_temp.check037('agregar un jugador', (select jsonb_set(payload, '{players,1330384,99999}', '{"goals": "0"}') from p037), true, false);
select pg_temp.assert_eq('037: al restaurar el JSON se recuperan las tres huellas',
  (select to_jsonb(a) from public.raw_match_capture_hashes(1330384) a where a.match_id = 'mint'),
  (select to_jsonb(h) from h037 h));

insert into public.clubs (club_id, name, platform, season)
values (3702, 'Segundo club de prueba 037', 'common-gen5', 'FC27');
insert into public.match_raw (match_id, club_id, match_type, payload)
select 'referencia-037', 3702, 'leagueMatch', j from j037;

-- Calcular el resultado esperado sobre cada payload antes de asumir el rol público.
create temp table esperadas037 as
select r.match_id, r.club_id,
       encode(sha256(convert_to(r.payload::text, 'UTF8')), 'hex') as sha256_original,
       'contenido-v1'::text as metodo_contenido,
       encode(sha256(convert_to(public.match_payload_content_v1(r.payload)::text, 'UTF8')), 'hex') as sha256_contenido,
       'perfil-v1'::text as metodo_perfil,
       encode(sha256(convert_to(public.match_payload_profile_v1(r.payload)::text, 'UTF8')), 'hex') as sha256_perfil
  from public.match_raw r
 where r.club_id in (1330384, 3702);
grant select on esperadas037 to anon;

set local role anon;
select pg_temp.assert_eq('037: anon recibe solo las filas y huellas exactas del club ' || c.club_id,
  (select jsonb_agg(to_jsonb(a) order by a.match_id) from public.raw_match_capture_hashes(p_club_id => c.club_id) a),
  (select jsonb_agg(to_jsonb(e) order by e.match_id) from esperadas037 e where e.club_id = c.club_id))
  from (values (1330384::bigint), (3702::bigint)) as c(club_id);
select pg_temp.assert_eq('037: misma cantidad de partidos que la 032',
  (select count(*) from public.raw_match_capture_hashes()), (select count(*) from public.raw_match_hashes()));
select pg_temp.assert_eq('037: el club de prueba para el filtro vacío no tiene filas',
  (select count(*) from public.raw_match_capture_hashes(-1)), 0::bigint);

do $$
declare
  club bigint;
begin
  foreach club in array array[1330384::bigint, -1::bigint] loop
    begin
      perform * from public.raw_match_capture_hashes(club, p_metodo_contenido => 'contenido-v9');
      raise exception 'FAIL 037: aceptó un método de contenido desconocido para el club %', club;
    exception when sqlstate '22023' then
      raise notice 'PASS 037: método de contenido desconocido para el club % da 22023', club;
    end;
    begin
      perform * from public.raw_match_capture_hashes(club, p_metodo_perfil => 'perfil-v9');
      raise exception 'FAIL 037: aceptó un método de perfil desconocido para el club %', club;
    exception when sqlstate '22023' then
      raise notice 'PASS 037: método de perfil desconocido para el club % da 22023', club;
    end;
  end loop;
end;
$$;
reset role;

select pg_temp.assert_eq('037: columnas y tipos exactos, en el orden de la RPC',
  (select array_agg(parameter_name || ' ' || data_type order by ordinal_position) from information_schema.parameters
    where specific_schema = 'public' and specific_name ~ '^raw_match_capture_hashes_[0-9]+$' and parameter_mode = 'OUT'),
  array['match_id text', 'club_id bigint', 'sha256_original text', 'metodo_contenido text',
        'sha256_contenido text', 'metodo_perfil text', 'sha256_perfil text']);
select pg_temp.assert_eq('037: solo service_role tiene EXECUTE entre los roles de la API para las cuatro funciones internas',
  (select array_agg(role_name || '/' || signature order by role_name, signature)
     from (values ('anon', false), ('authenticated', false), ('service_role', true)) as roles(role_name, permitido)
    cross join (values ('public.match_payload_content_v1(jsonb)'), ('public.match_payload_content(jsonb,text)'),
                       ('public.match_payload_profile_v1(jsonb)'), ('public.match_payload_profile(jsonb,text)')) as f(signature)
    where has_function_privilege(role_name::name, signature, 'EXECUTE') is distinct from permitido),
  null::text[]);
select pg_temp.assert_eq('037: el JSON original sigue sin ser legible para anon',
  has_table_privilege('anon', 'public.match_raw', 'SELECT'), false);

\ir 41_content_hash_v2.sql
\ir 42_content_hash_pages.sql

rollback;

-- =============================================================================
-- 5. Borrar el club de prueba
-- =============================================================================
select public.purge_club(1330384);
select pg_temp.assert_eq('purge: sin temporadas', (select count(*) from public.club_seasons), 0::bigint);
select pg_temp.assert_eq('purge: sin fotos crudas de EA', (select count(*) from public.ea_snapshots), 0::bigint);

select pg_temp.assert_eq('purge: sin partidos',  (select count(*) from public.matches), 0::bigint);
select pg_temp.assert_eq('purge: sin raw',       (select count(*) from public.match_raw), 0::bigint);
select pg_temp.assert_eq('purge: sin cuentas',   (select count(*) from public.accounts), 0::bigint);
select pg_temp.assert_eq('purge: sin personas',  (select count(*) from public.persons), 0::bigint);
select pg_temp.assert_eq('purge: runs conservados', (select count(*) from public.collector_runs), 3::bigint);
select pg_temp.assert_eq('purge: sin fotos de miembros', (select count(*) from public.member_snapshots), 0::bigint);

-- =============================================================================
-- 035–036: seguimiento, avance atómico y corrección reversible
-- =============================================================================
begin;

insert into public.clubs (club_id, name, platform, season) values
  (3501, 'Prueba avance', 'common-gen5', 'FC27'),
  (3502, 'Prueba sin temporada', 'common-gen5', 'FC27'),
  (3503, 'Prueba transacción', 'common-gen5', 'FC27'),
  (3504, 'Prueba corrección', 'common-gen5', 'FC27'),
  (3505, 'Prueba corte con partido', 'common-gen5', 'FC27'),
  (3506, 'Prueba otro juego', 'common-gen5', 'FC26'),
  (3507, 'Prueba corrección con partido posterior', 'common-gen5', 'FC27'),
  (3508, 'Prueba otra marca', 'common-gen5', 'FC27'),
  (3509, 'Prueba dentro del intervalo', 'common-gen5', 'FC27'),
  (3510, 'Prueba al inicio estimado', 'common-gen5', 'FC27');

insert into public.club_seasons (club_id, season_no, started_at, detected_by)
select club_id, 2, timestamptz '2026-10-22 07:00:00+00', 'inicio del registro'
  from public.clubs where club_id in (3501, 3503, 3504, 3505, 3506, 3507, 3509, 3510);
insert into public.club_seasons (club_id, season_no, started_at, ended_at, detected_by, evidence) values
  (3504, 1, '2026-09-01 07:00:00+00', '2026-10-22 07:00:00+00', 'inicio del registro', null),
  (3508, 3, '2026-12-03 06:55:00+00', null, 'reinicio de EA', '{"correccion":"otra"}');

insert into public.club_snapshots (club_id, snapshot_date, captured_at, season_games, season_points, raw) values
  (3504, '2026-12-01', '2026-12-01 06:00:00+00', 14, 24, '{}'),
  (3504, '2026-12-02', '2026-12-02 06:00:00+00', 18, 33, '{}'),
  (3504, '2026-12-03', '2026-12-03 07:00:00+00', null, 99, '{}');
insert into public.matches (match_id, club_id, match_type, played_at, goals_for, goals_against) values
  ('temporada-1', 3504, 'leagueMatch', '2026-10-21 06:00:00+00', 2, 0),
  ('antes-de-proteccion', 3504, 'leagueMatch', '2026-12-03 06:51:59.999999+00', 1, 0),
  ('en-proteccion', 3505, 'leagueMatch', '2026-12-03 06:52:00+00', 0, 1),
  ('despues-de-proteccion', 3509, 'leagueMatch', '2026-12-03 06:52:00.000001+00', 2, 1),
  ('en-inicio-estimado', 3510, 'leagueMatch', '2026-12-03 06:55:00+00', 1, 1);

create temp table historial_temporadas as
select * from public.club_seasons where club_id = 3504 and season_no = 1;
create temp table historial_partidos as
select * from public.matches where club_id between 3501 and 3510;

set local role service_role;

select pg_temp.assert_eq('035: avanza una vez',
  public.advance_club_season(3501, 2, '2026-12-03 06:55:00+00', true, 16, 30, '{"fuente":"prueba"}'), 'avanzada');
select pg_temp.assert_eq('035: repetir el avance es idempotente',
  public.advance_club_season(3501, 2, '2026-12-03 06:55:00+00', true, 16, 30, '{"fuente":"prueba"}'), 'ya_avanzada');
select pg_temp.assert_eq('035: rechaza temporada distinta',
  public.advance_club_season(3501, 2, '2026-12-03 06:56:00+00', true, 16, 30, '{}'), 'rechazada: temporada distinta');
select pg_temp.assert_eq('035: rechaza fecha anterior al inicio',
  public.advance_club_season(3501, 3, '2026-12-03 06:54:00+00', true, null, null, '{}'), 'rechazada: fecha inválida');
select pg_temp.assert_eq('035: rechaza fecha igual al inicio',
  public.advance_club_season(3501, 3, '2026-12-03 06:55:00+00', true, null, null, '{}'), 'rechazada: fecha inválida');
select pg_temp.assert_eq('035: rechaza fecha futura fuera del margen',
  public.advance_club_season(3501, 3, now() + interval '61 minutes', true, null, null, '{}'), 'rechazada: fecha inválida');
select pg_temp.assert_eq('035: rechaza club sin temporada abierta',
  public.advance_club_season(3502, 2, '2026-12-03 06:55:00+00', true, null, null, '{}'), 'rechazada: sin temporada abierta');
select pg_temp.assert_eq('035: una sola temporada abierta',
  (select array_agg(season_no) from public.club_seasons where club_id = 3501 and ended_at is null), array[3]);
select pg_temp.assert_eq('035: la anterior conserva su inicio y termina en el corte',
  (select array[started_at, ended_at] from public.club_seasons where club_id = 3501 and season_no = 2),
  array[timestamptz '2026-10-22 07:00:00+00', timestamptz '2026-12-03 06:55:00+00']);
select pg_temp.assert_eq('035: la nueva comienza en el mismo corte',
  (select started_at from public.club_seasons where club_id = 3501 and season_no = 3),
  timestamptz '2026-12-03 06:55:00+00');
select pg_temp.assert_eq('035: guarda evidencia y marca de estimación',
  (select jsonb_build_array(evidence, started_at_estimated) from public.club_seasons where club_id = 3501 and season_no = 3),
  '[{"fuente":"prueba"}, true]'::jsonb);

insert into public.club_season_watch (club_id, status, missing_since, unavailable_since, updated_at) values
  (3501, 'posible_transicion', '2026-12-03 06:50:00+00', null, '2026-12-03 07:00:00+00'),
  (3502, 'ea_no_disponible', null, '2026-12-03 06:40:00+00', '2026-12-03 07:00:00+00'),
  (3503, 'activa', null, null, '2026-12-03 07:00:00+00'),
  (3504, 'reinicio_confirmado', null, null, '2026-12-03 07:00:00+00');

reset role;

-- El trigger solo existe durante la prueba y falla después del UPDATE.
create function pg_temp.fail_season_insert()
returns trigger language plpgsql as $$
begin
  raise exception using errcode = 'P2035', message = 'fallo de INSERT simulado';
end;
$$;
create trigger fail_season_insert before insert on public.club_seasons
  for each row when (new.club_id = 3503) execute function pg_temp.fail_season_insert();

set local role service_role;
do $$
begin
  perform public.advance_club_season(3503, 2, '2026-12-03 06:55:00+00', true, null, null, '{}');
  raise exception 'FAIL 035: el INSERT debía fallar';
exception when sqlstate 'P2035' then
  raise notice 'PASS 035: falla el INSERT';
end;
$$;
select pg_temp.assert_eq('035: el fallo revierte el cierre y conserva la anterior abierta',
  (select array_agg(season_no) from public.club_seasons where club_id = 3503 and ended_at is null), array[2]);
reset role;
drop trigger fail_season_insert on public.club_seasons;

select pg_temp.assert_eq('035–036: anon y authenticated sin EXECUTE',
  (select array_agg(role_name || '/' || signature order by role_name, signature)
     from (values ('anon'), ('authenticated')) as roles(role_name)
    cross join (values
      ('public.advance_club_season(bigint,integer,timestamptz,boolean,integer,integer,jsonb)'),
      ('public.fix_season_reset(text,integer,timestamptz,timestamptz,jsonb)'),
      ('public.revert_season_reset(text)')
    ) as functions(signature)
    where has_function_privilege(role_name::name, signature, 'EXECUTE')),
  null::text[]);
select pg_temp.assert_eq('035: authenticated puede leer la vista',
  has_table_privilege('authenticated', 'public.v_club_season_status', 'SELECT'), true);

set local role anon;
do $$
begin
  perform 1 from public.club_season_watch;
  raise exception 'FAIL 035: anon leyó club_season_watch';
exception when insufficient_privilege then
  raise notice 'PASS 035: anon no lee club_season_watch';
end;
$$;
select pg_temp.assert_eq('035: la vista pública solo tiene tres columnas',
  (select array_agg(column_name::text order by ordinal_position) from information_schema.columns
    where table_schema = 'public' and table_name = 'v_club_season_status'),
  array['club_id', 'status', 'since']);
select pg_temp.assert_eq('035: anon lee las fechas correspondientes al estado',
  (select array_agg(since order by club_id) from public.v_club_season_status where club_id between 3501 and 3504),
  array[timestamptz '2026-12-03 06:50:00+00', timestamptz '2026-12-03 06:40:00+00',
        timestamptz '2026-12-03 07:00:00+00', timestamptz '2026-12-03 07:00:00+00']);
reset role;

-- La temporada de la prueba del trigger queda fuera de los candidatos.
update public.clubs set season = 'FC26' where club_id = 3503;
create trigger fail_season_insert before insert on public.club_seasons
  for each row when (new.club_id = 3507) execute function pg_temp.fail_season_insert();

set local role service_role;
do $$
begin
  perform public.fix_season_reset('FC27', 2, '2026-12-03 06:55:00+00', '2026-12-03 06:52:00+00', '{}');
  raise exception 'FAIL 036: el INSERT del segundo club debía fallar';
exception when sqlstate 'P2035' then
  raise notice 'PASS 036: se propaga el fallo del INSERT del segundo club';
end;
$$;
select pg_temp.assert_eq('036: un fallo deja intactos ambos clubes elegibles',
  (select jsonb_agg(jsonb_build_array(club_id, season_no, ended_at) order by club_id, season_no)
     from public.club_seasons where club_id in (3504, 3507) and season_no >= 2),
  '[[3504, 2, null], [3507, 2, null]]'::jsonb);
reset role;
drop trigger fail_season_insert on public.club_seasons;
drop function pg_temp.fail_season_insert();

set local role service_role;
do $$
begin
  perform public.fix_season_reset('FC27', 2, '2026-12-03 06:55:00+00', null, '{}');
  raise exception 'FAIL 036: el límite nulo debía rechazarse';
exception when invalid_parameter_value then
  raise notice 'PASS 036: rechaza un límite de protección nulo';
end;
$$;
select pg_temp.assert_eq('036: corrige solo los dos clubes elegibles',
  public.fix_season_reset('FC27', 2, '2026-12-03 06:55:00+00', '2026-12-03 06:52:00+00', '{"fuente":"prueba"}'), 2);
select pg_temp.assert_eq('036: copia partidos y puntos de la última foto válida',
  (select array[prev_games, prev_points] from public.club_seasons where club_id = 3504 and season_no = 3), array[18, 33]);
select pg_temp.assert_eq('036: añade el marcador y guarda el inicio como estimado',
  (select jsonb_build_array(evidence, started_at_estimated) from public.club_seasons where club_id = 3504 and season_no = 3),
  '[{"fuente":"prueba","correccion":"036"}, true]'::jsonb);
select pg_temp.assert_eq('036: aplicar dos veces devuelve cero',
  public.fix_season_reset('FC27', 2, '2026-12-03 06:55:00+00', '2026-12-03 06:52:00+00', '{"fuente":"prueba"}'), 0);
select pg_temp.assert_eq('036: un partido justo antes de las 06:52 permite cerrar e iniciar a las 06:55',
  (select array_agg(case season_no when 2 then ended_at else started_at end order by season_no)
     from public.club_seasons where club_id = 3504 and season_no >= 2),
  array[timestamptz '2026-12-03 06:55:00+00', timestamptz '2026-12-03 06:55:00+00']);
select pg_temp.assert_eq('036: un partido exactamente a las 06:52 protege al club',
  (select jsonb_agg(jsonb_build_array(season_no, ended_at) order by season_no)
     from public.club_seasons where club_id = 3505), '[[2, null]]'::jsonb);
select pg_temp.assert_eq('036: un partido después de las 06:52 y antes de las 06:55 protege al club',
  (select jsonb_agg(jsonb_build_array(season_no, ended_at) order by season_no)
     from public.club_seasons where club_id = 3509), '[[2, null]]'::jsonb);
select pg_temp.assert_eq('036: respeta al club con partido a las 06:55 y al de otro juego',
  (select jsonb_agg(jsonb_build_array(club_id, season_no, ended_at) order by club_id, season_no)
     from public.club_seasons where club_id in (3506, 3510)), '[[3506, 2, null], [3510, 2, null]]'::jsonb);

reset role;
select pg_temp.assert_eq('036: los partidos quedan intactos al aplicar',
  (select jsonb_agg(to_jsonb(m) order by match_id) from public.matches m where club_id between 3501 and 3510),
  (select jsonb_agg(to_jsonb(m) order by match_id) from historial_partidos m));
select pg_temp.assert_eq('036: la temporada cerrada anterior queda intacta al aplicar',
  (select to_jsonb(s) from public.club_seasons s where club_id = 3504 and season_no = 1),
  (select to_jsonb(s) from historial_temporadas s));

set local role service_role;
insert into public.matches (match_id, club_id, match_type, played_at, goals_for, goals_against)
values ('tras-correccion', 3507, 'leagueMatch', '2026-12-03 07:05:00+00', 1, 0);
select pg_temp.assert_eq('036: revierte solo la temporada marcada que sigue sin partidos',
  public.revert_season_reset('036'), 1);
select pg_temp.assert_eq('036: reabre la temporada 2 y borra la 3',
  (select jsonb_agg(jsonb_build_array(season_no, ended_at) order by season_no)
     from public.club_seasons where club_id = 3504 and season_no >= 2), '[[2, null]]'::jsonb);
select pg_temp.assert_eq('036: conserva la corregida con partidos, la otra marca y el avance sin marca',
  (select array_agg(club_id order by club_id) from public.club_seasons
    where club_id in (3501, 3507, 3508) and season_no = 3 and ended_at is null),
  array[3501, 3507, 3508]::bigint[]);
select pg_temp.assert_eq('036: revertir dos veces devuelve cero', public.revert_season_reset('036'), 0);

reset role;
select pg_temp.assert_eq('036: las temporadas cerradas históricas quedan intactas al revertir',
  (select to_jsonb(s) from public.club_seasons s where club_id = 3504 and season_no = 1),
  (select to_jsonb(s) from historial_temporadas s));
select pg_temp.assert_eq('036: los partidos anteriores quedan intactos al revertir',
  (select jsonb_agg(to_jsonb(m) order by match_id) from public.matches m
    where club_id between 3501 and 3510 and match_id <> 'tras-correccion'),
  (select jsonb_agg(to_jsonb(m) order by match_id) from historial_partidos m));

rollback;

-- =============================================================================
-- 038. Contadores de temporada del club y permisos de lectura.
-- =============================================================================
begin;

select pg_temp.assert_eq('038: ambas columnas son integer',
  (select array_agg(data_type::text order by column_name) from information_schema.columns
    where table_schema = 'public' and table_name = 'club_snapshots'
      and column_name in ('season_promotions', 'season_relegations')),
  array['integer', 'integer']);

insert into public.clubs (club_id, name, platform, season)
values (3801, 'Prueba contadores de temporada', 'common-gen5', 'FC27');

insert into public.club_snapshots (club_id, snapshot_date, promotions, relegations, raw) values
  (3801, '2026-12-08', 5, 1, '{"currentSeason":{"promotions":"1","relegations":0}}'),
  (3801, '2026-12-09', 5, 1, '{"currentSeason":{"promotions":"1.5","relegations":"2147483648"}}'),
  (3801, '2026-12-10', 5, 1, '{"currentSeason":null}'),
  (3801, '2026-12-11', 5, 1, '{"currentSeason":{"promotions":2,"relegations":""}}');

-- Las fotos de prueba se agregan después de montar el esquema. Repetir la
-- migración ejecuta el mismo relleno sobre las fotos históricas.
\ir ../migrations/20261208000038_club_season_counters.sql

select pg_temp.assert_eq('038: authenticated puede leer ambos contadores',
  has_column_privilege('authenticated', 'public.club_snapshots', 'season_promotions', 'SELECT')
  and has_column_privilege('authenticated', 'public.club_snapshots', 'season_relegations', 'SELECT'), true);

set local role anon;
select pg_temp.assert_eq('038: anon lee los contadores rellenados desde la temporada',
  (select jsonb_agg(jsonb_build_array(promotions, relegations, season_promotions, season_relegations) order by snapshot_date)
     from public.club_snapshots where club_id = 3801),
  '[[5,1,1,0],[5,1,null,null],[5,1,null,null],[5,1,2,null]]'::jsonb);

select pg_temp.assert_eq('038: anon sigue sin poder leer raw',
  has_column_privilege('public.club_snapshots', 'raw', 'SELECT'), false);

rollback;

-- =============================================================================
-- 039. Disponibilidad de funciones opcionales del colector.
-- =============================================================================
begin;

set local role service_role;
select pg_temp.assert_eq('039: seguimiento disponible con todas las migraciones',
  public.schema_features()->>'season_watch', 'true'::text);
select pg_temp.assert_eq('040: nivel del club disponible para el colector',
  public.schema_features()->>'club_skill', 'true'::text);
select pg_temp.assert_eq('048 schema_features confirma la huella de captura',
  public.schema_features()->>'capture_hash', 'true'::text);
select pg_temp.assert_eq('048 anon no lee la huella de captura',
  has_column_privilege('anon', 'public.match_raw', 'capture_hash', 'SELECT'), false);
savepoint p048;
insert into public.clubs (club_id, name, platform, season) values (4801, 'Prueba 048', 'common-gen5', 'FC27');
insert into public.match_raw (match_id, club_id, match_type, payload, capture_hash) values ('048', 4801, 'leagueMatch', '{"a": 1}', repeat('a', 64));
select pg_temp.assert_eq('048 la huella se conserva al insertar', (select capture_hash from public.match_raw where match_id = '048'), repeat('a', 64));
update public.match_raw set payload = '{"a": 2}' where match_id = '048';
select pg_temp.assert_eq('048 escribir el JSON borra la huella', (select capture_hash from public.match_raw where match_id = '048'), null::text);
update public.match_raw set capture_hash = repeat('b', 64) where match_id = '048';
select pg_temp.assert_eq('048 la huella se puede escribir sola', (select capture_hash from public.match_raw where match_id = '048'), repeat('b', 64));
rollback to savepoint p048;
reset role;

drop function public.fix_season_reset(text, integer, timestamptz, timestamptz, jsonb);

set local role service_role;
select pg_temp.assert_eq('039: seguimiento apagado si falta una función de la 036',
  public.schema_features()->>'season_watch', 'false'::text);
reset role;

select pg_temp.assert_eq('039: authenticated sin EXECUTE',
  has_function_privilege('authenticated', 'public.schema_features()', 'EXECUTE'), false);

set local role anon;
do $$
begin
  perform public.schema_features();
  raise exception 'FAIL 039: anon ejecutó schema_features';
exception when insufficient_privilege then
  raise notice 'PASS 039: anon no puede ejecutar schema_features';
end;
$$;

rollback;

-- =============================================================================
-- 043. filtered_player_matches se expande dentro de la consulta que la llama.
-- =============================================================================
do $$
declare plan jsonb;
begin
  execute 'explain (format json, verbose) select person_id from public.filtered_player_matches(null, null, null, null, 1, false)' into plan;
  if plan::text like '%Function Scan%' or plan::text like '%event_counts ->>%' then
    raise exception 'FAIL 043: filtered_player_matches no se expande o calcula contadores que no se piden: %', plan;
  end if;
  raise notice 'PASS 043: filtered_player_matches se expande y solo calcula las columnas pedidas';
end;
$$;

-- =============================================================================
-- 049. Las fotos se retiraron: el público no puede verlas, subirlas, cambiarlas ni quitarlas.
-- =============================================================================
begin;
select pg_temp.assert_eq('049: el bucket es privado', (select public from storage.buckets where id = 'player-photos'), false);
select pg_temp.assert_eq('049: sin la función de los nombres', to_regprocedure('public.is_valid_player_photo_name(text)') is null, true);

-- Nombres de personas que existen: la 016 sí los habría aceptado.
insert into storage.objects (bucket_id, name)
select 'player-photos', min(person_id) || '.webp' from public.persons;

do $$
declare
  rol text;
  otra text := (select max(person_id) || '.webp' from public.persons);
  filas bigint;
begin
  foreach rol in array array['anon', 'authenticated'] loop
    execute format('set local role %I', rol);

    select count(*) into filas from storage.objects;
    if filas <> 0 then raise exception 'FAIL 049: % ve las fotos', rol; end if;

    begin
      insert into storage.objects (bucket_id, name) values ('player-photos', otra);
      raise exception 'FAIL 049: % subió una foto', rol;
    exception when insufficient_privilege then null;
    end;

    -- Sin WHERE: así no depende del permiso de lectura.
    update storage.objects set name = otra;
    get diagnostics filas = row_count;
    if filas <> 0 then raise exception 'FAIL 049: % cambió una foto', rol; end if;

    delete from storage.objects;
    get diagnostics filas = row_count;
    if filas <> 0 then raise exception 'FAIL 049: % quitó una foto', rol; end if;

    reset role;
    raise notice 'PASS 049: % no puede ver, subir, cambiar ni quitar fotos', rol;
  end loop;
end;
$$;
rollback;

-- =============================================================================
-- 051. Conteo de vistas: la clave pública solo suma, con lista cerrada y tope.
--      Después de la fecha de cierre la función no cuenta y se esperan ceros.
-- =============================================================================
begin;
insert into public.clubs (club_id, name, platform, season) values (-51, 'Prueba de vistas', 'common-gen5', 'FC27');
create function pg_temp.open_count(n bigint) returns bigint language sql as
  $$ select case when now() < timestamptz '2027-01-21 05:00:00+00' then n else 0 end $$;
set local role anon;
select public.count_view(-51, 'ranking'), public.count_view(-51, 'ranking'), public.count_view(-51, 'best');
select public.count_view(-51, 'members'), public.count_view(-51, null), public.count_view(-52, 'ranking'), public.count_view(null, 'ranking');
reset role;
select pg_temp.assert_eq('051: suma por vista', (select coalesce(sum(views), 0) from public.view_counts where club_id = -51 and view = 'ranking'), pg_temp.open_count(2));
select pg_temp.assert_eq('051: ignora vistas y clubes desconocidos', (select count(*) from public.view_counts), pg_temp.open_count(2));
select pg_temp.assert_eq('051: el día es el de Colombia', (select count(*) from public.view_counts where day <> (now() at time zone 'America/Bogota')::date), 0::bigint);
update public.view_counts set views = 500 where view = 'ranking';
set local role anon;
select public.count_view(-51, 'ranking');
reset role;
select pg_temp.assert_eq('051: se detiene en el tope diario', (select coalesce(max(views), 0)::bigint from public.view_counts), pg_temp.open_count(500));
select pg_temp.assert_eq('051: los roles públicos no tocan la tabla', (
  select count(*) from (values ('anon'), ('authenticated')) r(role_name), (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE')) p(privilege)
   where has_table_privilege(role_name::name, 'public.view_counts', privilege)), 0::bigint);
rollback;
