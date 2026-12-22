-- =============================================================================
-- Huellas de tablas: procedimiento estándar para comprobar que una operación sobre la base
-- (una migración que toca datos, una corrección) no cambió lo que no debía (docs/fingerprints.md §2).
--
-- Se corre ANTES y DESPUÉS de la operación, con un rol que lea todas las tablas (SQL Editor
-- de Supabase, psql con la conexión del proyecto o la herramienta de SQL de un agente), y se
-- comparan las dos salidas. Dos personas o agentes que lo corran sobre la misma base en el
-- mismo momento obtienen exactamente los mismos valores.
--
-- Reglas del método (no cambiarlas sin actualizar docs/fingerprints.md):
--   - transacción de SOLO LECTURA y zona horaria UTC (la zona cambia cómo se escriben las
--     fechas, y con ello la huella);
--   - md5 del jsonb_agg de las filas ORDENADAS por su llave primaria;
--   - sin las columnas de registro que cambian en cada captura aunque los datos no cambien:
--     matches.last_collected_at, match_raw.fetched_at y accounts.last_seen_at;
--   - match_raw: huella contenido-v1 de cada partido, sin timeAgo ni clubs.*.details.
--     La expresión va en línea para poder comparar las huellas con y sin la 037.
-- Las fotos diarias (club_snapshots, member_snapshots, ea_snapshots) crecen solas con cada
-- captura: se informa su cantidad de filas, no su huella. Pausar el colector durante la
-- operación evita que cambien entre las dos corridas.
-- =============================================================================

begin read only;
set local timezone = 'UTC';

select tabla, filas, huella
  from (
    select 1 as orden, 'matches' as tabla, count(*) as filas,
           md5(coalesce(jsonb_agg(to_jsonb(m) - 'last_collected_at' order by m.match_id)::text, '[]')) as huella
      from public.matches m
    union all
    select 2, 'player_match_stats', count(*),
           md5(coalesce(jsonb_agg(to_jsonb(s) order by s.match_id, s.player_id)::text, '[]'))
      from public.player_match_stats s
    union all
    select 3, 'match_raw (contenido-v1)', count(*),
           md5(coalesce(jsonb_agg(jsonb_build_object(
             'match_id', r.match_id, 'club_id', r.club_id, 'match_type', r.match_type,
             'contenido', encode(sha256(convert_to(c.contenido::text, 'UTF8')), 'hex'))
             order by r.match_id)::text, '[]'))
      from public.match_raw r
      cross join lateral (select r.payload as p_payload) p
      cross join lateral (
        select case
          when jsonb_typeof(p_payload) is distinct from 'object' then p_payload
          when jsonb_typeof(p_payload -> 'clubs') = 'object' then
            (p_payload - 'timeAgo') || jsonb_build_object('clubs', coalesce(
              (select jsonb_object_agg(e.key, case when jsonb_typeof(e.value) = 'object' then e.value - 'details' else e.value end)
                 from jsonb_each(p_payload -> 'clubs') as e),
              '{}'::jsonb))
          else p_payload - 'timeAgo'
        end as contenido
      ) c
    union all
    select 4, 'club_seasons', count(*),
           md5(coalesce(jsonb_agg(to_jsonb(cs) order by cs.club_id, cs.season_no)::text, '[]'))
      from public.club_seasons cs
    union all
    select 5, 'clubs', count(*),
           md5(coalesce(jsonb_agg(to_jsonb(c) order by c.club_id)::text, '[]'))
      from public.clubs c
    union all
    select 6, 'accounts', count(*),
           md5(coalesce(jsonb_agg(to_jsonb(a) - 'last_seen_at' order by a.player_id)::text, '[]'))
      from public.accounts a
    union all
    select 7, 'persons', count(*),
           md5(coalesce(jsonb_agg(to_jsonb(p) order by p.person_id)::text, '[]'))
      from public.persons p
    union all
    select 8, 'club_snapshots (solo filas)', count(*), null from public.club_snapshots
    union all
    select 9, 'member_snapshots (solo filas)', count(*), null from public.member_snapshots
    union all
    select 10, 'ea_snapshots (solo filas)', count(*), null from public.ea_snapshots
  ) as t
 order by orden;

commit;
