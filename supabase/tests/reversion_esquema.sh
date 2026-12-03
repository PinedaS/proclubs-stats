#!/usr/bin/env bash
# Prueba la reversión completa de la tarea #7 en el Postgres desechable del runner:
# datos (036) -> esquema (035/036) -> volver a aplicar. Deja la base como la encontró.
set -euo pipefail

CONTAINER="${1:-pc-stats-pg-test}"
CLUB=-35101
PROTEGIDO=-35102
q() { docker exec -i "$CONTAINER" psql -X -U postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
fail() { echo "FAIL reversión: $*" >&2; exit 1; }
ok() { echo "PASS reversión: $*"; }

cleanup() { q -c "delete from public.clubs where club_id in ($CLUB, $PROTEGIDO)" >/dev/null 2>&1 || true; }
trap cleanup EXIT

q <<SQL >/dev/null
insert into public.clubs (club_id, name, platform, season) values ($CLUB, 'Prueba de reversión', 'common-gen5', 'FC27'),
       ($PROTEGIDO, 'Prueba de protección al reaplicar', 'common-gen5', 'FC27');
insert into public.club_seasons (club_id, season_no, started_at, detected_by)
values ($CLUB, 2, '2026-10-22 07:00:00+00', 'calendario del juego'),
       ($PROTEGIDO, 2, '2026-10-22 07:00:00+00', 'calendario del juego');
insert into public.matches (match_id, club_id, match_type, played_at, goals_for, goals_against)
values ('proteccion-reaplicacion-036', $PROTEGIDO, 'leagueMatch', '2026-12-03 06:52:00+00', 1, 0);
insert into public.club_snapshots (club_id, snapshot_date, captured_at, season_games, season_points, raw)
values ($CLUB, '2026-12-02', '2026-12-02 23:47:00+00', 54, 54, '{}'::jsonb);
SQL
before=$(q -c "select md5(json_agg(s order by season_no)::text) from (select club_id, season_no, started_at, ended_at, detected_by, expected_end_at, prev_games, prev_points from public.club_seasons where club_id = $CLUB) s")

# Corrección de datos (como la 036) y reversión del esquema SIN revertir datos: debe negarse.
q -c "select public.fix_season_reset('FC27', 2, timestamptz '2026-12-03 06:55:00+00', timestamptz '2026-12-03 06:52:00+00', '{\"correccion\":\"036\"}'::jsonb)" >/dev/null
[[ $(q -c "select count(*) from public.club_seasons where club_id = $CLUB and season_no = 3") == 1 ]] || fail "no se abrió la temporada 3"
if q -f /supabase/scripts/revertir-035-036.sql >/dev/null 2>&1; then fail "el esquema se revirtió con datos sin revertir"; fi
[[ $(q -c "select to_regclass('public.club_season_watch') is not null") == t ]] || fail "la negativa dejó el esquema a medias"
ok "se niega mientras queden datos del mecanismo nuevo y no cambia nada"

# Reversión en orden: datos y luego esquema.
q -c "select public.revert_season_reset('036')" >/dev/null
after=$(q -c "select md5(json_agg(s order by season_no)::text) from (select club_id, season_no, started_at, ended_at, detected_by, expected_end_at, prev_games, prev_points from public.club_seasons where club_id = $CLUB) s")
[[ "$before" == "$after" ]] || fail "los datos revertidos no son idénticos a los originales"
ok "datos idénticos a los originales tras revertir la 036"
q -f /supabase/scripts/revertir-035-036.sql >/dev/null
[[ $(q -c "select (to_regclass('public.club_season_watch') is null) and (to_regclass('public.v_club_season_status') is null)
  and not exists (select 1 from pg_proc where proname in ('advance_club_season','fix_season_reset','revert_season_reset'))
  and not exists (select 1 from information_schema.columns where table_name = 'club_seasons' and column_name in ('evidence','started_at_estimated'))") == t ]] || fail "quedan objetos de la 035/036"
ok "esquema sin objetos de la 035/036"
after2=$(q -c "select md5(json_agg(s order by season_no)::text) from (select club_id, season_no, started_at, ended_at, detected_by, expected_end_at, prev_games, prev_points from public.club_seasons where club_id = $CLUB) s")
[[ "$before" == "$after2" ]] || fail "la reversión del esquema cambió los datos"
ok "la reversión del esquema no toca los datos"
q -f /supabase/scripts/revertir-035-036.sql >/dev/null
ok "repetir la reversión del esquema no hace nada"

# Volver a aplicar (la base queda como estaba para el resto de las pruebas).
q -f /supabase/migrations/20261203000035_season_watch.sql >/dev/null
q -f /supabase/migrations/20261203000036_season3_correction.sql >/dev/null
[[ $(q -c "select to_regclass('public.club_season_watch') is not null and exists (select 1 from pg_proc where proname = 'advance_club_season')") == t ]] || fail "no se pudo volver a aplicar"
ok "la 035 y la 036 se vuelven a aplicar después de revertir"
[[ $(q -c "select season_no from public.club_seasons where club_id = $CLUB and ended_at is null and started_at = timestamptz '2026-12-03 06:55:00+00'") == 3 ]] || fail "la 036 reaplicada no abrió la temporada a las 06:55"
[[ $(q -c "select array_agg(season_no order by season_no) = array[2] and bool_and(ended_at is null) from public.club_seasons where club_id = $PROTEGIDO") == t ]] || fail "la 036 reaplicada cambió el club con partido a las 06:52"
ok "la 036 reaplicada protege desde las 06:52 y abre la nueva temporada a las 06:55"
