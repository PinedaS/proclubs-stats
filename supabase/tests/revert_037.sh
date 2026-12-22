#!/usr/bin/env bash
# En el Postgres desechable: comprueba la reversión, las consultas sin la 037
# y que al reaplicar se obtienen las mismas huellas. Limpia los datos de prueba.
set -euo pipefail

CONTAINER="${1:-pc-stats-pg-test}"
SCRIPTS="$(cd "$(dirname "$0")/../scripts" && pwd)"
CLUB=-37101
RIVAL=-37102
VERSION=20261203000037
VERSION_041=20261221000041
VERSION_042=20261221000042
VERSION_SUPABASE=20261203201706
OTRA_VERSION=00000000000037
OTRA_VERSION_041=00000000000041
esquema_creado=false
registro_creado=false
datos_creados=false
fila_creada=
fila_041_creada=
fila_042_creada=
otra_fila_creada=
fila_supabase_creada=false
otra_fila_041_creada=false
fila_anterior=

q() { docker exec -i "$CONTAINER" psql -X -U postgres -v ON_ERROR_STOP=1 -qAt "$@"; }
fail() { echo "FAIL reversión 037: $*" >&2; exit 1; }
ok() { echo "PASS reversión 037: $*"; }

cleanup() {
  local estado=$?
  if $datos_creados; then
    # Las llaves foráneas del club limpian su crudo, partido y fotos.
    q -c "delete from public.clubs where club_id = $CLUB" >/dev/null || estado=1
  fi
  if $registro_creado; then
    q -c 'drop table supabase_migrations.schema_migrations' || estado=1
  else
    if [[ -n "$fila_042_creada" ]]; then
      q -c "delete from supabase_migrations.schema_migrations where version = '$VERSION_042'" || estado=1
    fi
    if $otra_fila_041_creada; then
      q -c "delete from supabase_migrations.schema_migrations where version = '$OTRA_VERSION_041'" || estado=1
    fi
    if [[ -n "$fila_041_creada" ]]; then
      q -c "delete from supabase_migrations.schema_migrations where version = '$VERSION_041'" || estado=1
    fi
    if [[ -n "$fila_creada" ]]; then
      q -c "delete from supabase_migrations.schema_migrations where version = '$VERSION'" || estado=1
    fi
    if $fila_supabase_creada; then
      q -c "delete from supabase_migrations.schema_migrations where version = '$VERSION_SUPABASE'" || estado=1
    fi
    if [[ -n "$otra_fila_creada" ]]; then
      q -c "delete from supabase_migrations.schema_migrations where version = '$OTRA_VERSION'" || estado=1
    fi
    if [[ -n "$fila_anterior" ]]; then
      q -v fila_anterior="$fila_anterior" <<'SQL' || estado=1
insert into supabase_migrations.schema_migrations
select * from jsonb_populate_record(null::supabase_migrations.schema_migrations, :'fila_anterior'::jsonb)
on conflict (version) do nothing;
SQL
    fi
  fi
  if $esquema_creado; then
    q -c 'drop schema supabase_migrations' || estado=1
  fi
  exit "$estado"
}
trap cleanup EXIT

q <<SQL >/dev/null
begin;
insert into public.clubs (club_id, name, platform, season) values ($CLUB, 'Prueba de reversión 037', 'common-gen5', 'FC27');
insert into public.matches (match_id, club_id, match_type, played_at, goals_for, goals_against, opponent_club_id)
values ('reversion-037', $CLUB, 'leagueMatch', '2026-12-03 20:00:00+00', 2, 1, $RIVAL);
insert into public.match_raw (match_id, club_id, match_type, payload)
values ('reversion-037', $CLUB, 'leagueMatch',
        '{"matchId": "reversion-037", "timeAgo": {"unit": "hours", "number": 1}, "clubs": {"$CLUB": {"goals": "2"}, "$RIVAL": {"goals": "1", "details": {"name": "Actual"}}}}');
insert into public.ea_snapshots (for_club_id, club_id, endpoint, snapshot_date, captured_at, is_opponent, payload) values
  ($CLUB, $RIVAL, 'currentSeasonLeaderboard', '2026-11-29', '2026-11-29 09:00:00+00', true, '{"clubInfo":{"name":"Anterior"}}'),
  ($CLUB, $RIVAL, 'currentSeasonLeaderboard', '2026-12-04', '2026-12-04 09:00:00+00', true, '{"clubInfo":{"name":"Anterior"}}'),
  ($CLUB, $RIVAL, 'clubs/info', '2026-12-03', '2026-12-03 09:00:00+00', true, '{"clubInfo":{"name":"Anterior"}}');
commit;
SQL
datos_creados=true

if [[ $(q -c "select to_regnamespace('supabase_migrations') is null") == t ]]; then
  q -c 'create schema supabase_migrations'
  esquema_creado=true
fi
if [[ $(q -c "select to_regclass('supabase_migrations.schema_migrations') is null") == t ]]; then
  q -c 'create table supabase_migrations.schema_migrations (version text primary key, name text, statements text[])'
  registro_creado=true
fi
registro() {
  q -c "select to_jsonb(m) from supabase_migrations.schema_migrations m where version = '$1'"
}
fila_anterior=$(registro "$VERSION")
fila_creada=$(q -c "insert into supabase_migrations.schema_migrations (version) values ('$VERSION') on conflict (version) do nothing returning version")
otra_fila_creada=$(q -c "insert into supabase_migrations.schema_migrations (version, name, statements)
  values ('$OTRA_VERSION', 'content_hashes', array['select 1;']) on conflict (version) do nothing returning version")
otra_fila_antes=$(registro "$OTRA_VERSION")
[[ -n "$(registro "$VERSION")" && -n "$otra_fila_antes" ]] || fail "faltan filas en el registro antes de revertir"

# Si la versión registrada en producción trae otro SQL, se debe cancelar toda la reversión.
q -c "insert into supabase_migrations.schema_migrations (version, name, statements)
  values ('$VERSION_SUPABASE', 'content_hashes', array['select 2;'])"
fila_supabase_creada=true

datos="select md5(coalesce(jsonb_agg(to_jsonb(r) - 'fetched_at' order by match_id)::text, '')) || md5(coalesce((select jsonb_agg(to_jsonb(m) - 'last_collected_at' order by match_id)::text from public.matches m), '')) from public.match_raw r"
captura="select to_jsonb(h) from public.raw_match_capture_hashes() h order by match_id"
original="select string_agg(match_id || ':' || sha256, ',' order by match_id) from public.raw_match_hashes()"
huella_match_raw() {
  q -f /supabase/scripts/fingerprint-tables.sql | awk -F'|' '
    $1 == "match_raw (contenido-v1)" { cantidad++; huella = $3 }
    END { if (cantidad != 1 || huella == "") exit 1; print huella }
  '
}

datos_antes=$(q -c "$datos")
captura_antes=$(q -c "$captura")
captura_v2="select to_jsonb(h) from public.raw_match_capture_hashes_v2() h order by match_id"
captura_v2_antes=$(q -c "$captura_v2")
fila_041_creada=$(q -c "insert into supabase_migrations.schema_migrations (version) values ('$VERSION_041') on conflict (version) do nothing returning version")
original_antes=$(q -c "$original")
huella_antes=$(huella_match_raw) || fail "fingerprint-tables.sql antes de revertir"
[[ -n "$captura_antes" ]] || fail "sin huellas de captura antes de revertir"

# La 042 usa funciones de la 037 y la 041: hay que revertirla antes.
paginas="select to_jsonb(h) from public.raw_match_capture_hashes_v2_page() h order by match_id"
paginas_antes=$(q -c "$paginas")
fila_042_creada=$(q -c "insert into supabase_migrations.schema_migrations (version) values ('$VERSION_042') on conflict (version) do nothing returning version")
for reversion in revert-041.sql revert-037.sql; do
  if rechazo=$(q -f "/supabase/scripts/$reversion" 2>&1); then fail "$reversion se confirmó con la 042 aplicada"; fi
  [[ "$rechazo" == *"ejecuta antes revert-042.sql"* && "$(q -c "$paginas")" == "$paginas_antes" ]] || fail "$reversion no protegió la 042"
done
q -f /supabase/scripts/revert-042.sql >/dev/null
q -f /supabase/scripts/revert-042.sql >/dev/null
[[ -z "$(registro "$VERSION_042")" && "$(q -c "$captura_v2")" == "$captura_v2_antes" &&
  "$(q -c "select to_regprocedure('public.raw_match_capture_hashes_v2_page(text, integer)') is null")" == t ]] ||
  fail "revertir la 042 cambió la 041 o dejó la función o su registro"
ok "la 042 se revierte primero y no cambia las huellas"

if rechazo=$(q -f /supabase/scripts/revert-037.sql 2>&1); then
  fail "se permitió revertir con un registro de producción distinto"
fi
[[ "$rechazo" == *"reversión cancelada"* && "$(q -c "$captura")" == "$captura_antes" && "$(q -c "$captura_v2")" == "$captura_v2_antes" ]] ||
  fail "el rechazo no dejó las funciones de la 037 intactas"
[[ -n "$(registro "$VERSION")" && -n "$(registro "$VERSION_041")" && "$(registro "$OTRA_VERSION")" == "$otra_fila_antes" ]] ||
  fail "el rechazo cambió el historial"
ok "el SQL distinto en el identificador de producción cancela toda la reversión"

# Una entrada de la 041 con otro identificador y otro SQL cancela las dos reversiones sin cambiar nada.
q -c "delete from supabase_migrations.schema_migrations where version = '$VERSION_SUPABASE'"
fila_supabase_creada=false
q -c "insert into supabase_migrations.schema_migrations (version, name, statements)
  values ('$OTRA_VERSION_041', 'content_hash_v2', array['select 3;', 'select 4;'])"
otra_fila_041_creada=true
for reversion in revert-041.sql revert-037.sql; do
  if rechazo=$(q -f "/supabase/scripts/$reversion" 2>&1); then
    fail "$reversion se confirmó con una entrada de la 041 sin cotejar"
  fi
  [[ "$rechazo" == *"entrada de la 041"* && "$(q -c "$captura")" == "$captura_antes" && "$(q -c "$captura_v2")" == "$captura_v2_antes" &&
    -n "$(registro "$VERSION")" && -n "$(registro "$VERSION_041")" ]] || fail "el rechazo de $reversion cambió las funciones o el historial"
done
q -c "delete from supabase_migrations.schema_migrations where version = '$OTRA_VERSION_041'"
otra_fila_041_creada=false
q -c "insert into supabase_migrations.schema_migrations (version, name, statements)
  values ('$VERSION_SUPABASE', 'content_hashes', array['select 2;'])"
fila_supabase_creada=true
ok "una entrada de la 041 sin cotejar cancela las dos reversiones"

q -f /supabase/scripts/revert-041.sql >/dev/null
q -f /supabase/scripts/revert-041.sql >/dev/null
[[ -z "$(registro "$VERSION_041")" && "$(q -c "$captura")" == "$captura_antes" ]] ||
  fail "revertir solo la 041 cambió la RPC de la 037 o dejó su registro"
[[ "$(q -c "select to_regprocedure('public.raw_match_capture_hashes_v2(bigint)') is null")" == t ]] ||
  fail "revertir solo la 041 dejó la RPC v2"
if rechazo=$(q -c "select public.match_payload_content('{}', 'contenido-v2')" 2>&1); then
  fail "revertir solo la 041 dejó disponible contenido-v2"
fi
[[ "$rechazo" == *"método de huella desconocido"* ]] || fail "la reversión de la 041 no restauró el despachador"
q -f /supabase/migrations/20261221000041_content_hash_v2.sql >/dev/null
[[ "$(q -c "$captura_v2")" == "$captura_v2_antes" ]] || fail "reaplicar la 041 cambió sus huellas"
fila_041_creada=$(q -c "insert into supabase_migrations.schema_migrations (version) values ('$VERSION_041') returning version")
ok "se puede revertir y reaplicar la 041 por separado"

# El conector almacena el archivo como una sola sentencia. Conservar sus bytes y el salto final.
{
  printf "update supabase_migrations.schema_migrations set statements = array[\044sql037\044"
  cat "$SCRIPTS/../migrations/20261203000037_content_hashes.sql"
  printf "\044sql037\044] where version = '%s';\n" "$VERSION_SUPABASE"
} | q
q -f /supabase/scripts/revert-037.sql >/dev/null
[[ $(q -c "select not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('raw_match_capture_hashes', 'match_payload_content',
    'match_payload_content_v1', 'match_payload_profile', 'match_payload_profile_v1',
    'raw_match_capture_hashes_v2', 'match_payload_content_v2'))") == t ]] || fail "quedan funciones de la 037"
[[ -z "$(registro "$VERSION")" && -z "$(registro "$VERSION_041")" && -z "$(registro "$VERSION_SUPABASE")" && "$(registro "$OTRA_VERSION")" == "$otra_fila_antes" ]] || fail "la reversión debe quitar solo las entradas de la 037 y la 041"
ok "esquema sin las funciones ni el registro de la 037"
[[ "$(q -c "$datos")" == "$datos_antes" ]] || fail "la reversión cambió los datos"
[[ "$(q -c "$original")" == "$original_antes" ]] || fail "la reversión cambió la huella original (032)"
ok "datos y huella original (032) intactos"
q -f /supabase/scripts/revert-037.sql >/dev/null || fail "repetir la reversión dio error"
ok "la reversión se puede repetir"

huella_sin_037=$(huella_match_raw) || fail "fingerprint-tables.sql sin la 037"
[[ "$huella_sin_037" == "$huella_antes" ]] || fail "cambió la huella de match_raw sin la 037"
q -f /supabase/scripts/reconcile-fingerprints.sql >/dev/null || fail "reconcile-fingerprints.sql sin la 037"

# Dos huellas para el mismo partido (con y sin foto), más una entrada ausente.
huellas_publicadas=$(q <<SQL
with prueba as (
  select jsonb_set(payload, '{timeAgo}', '{"unit":"days","number":2}') as crudo
    from public.match_raw where match_id = 'reversion-037'
)
select encode(sha256(convert_to(crudo::text, 'UTF8')), 'hex'),
       encode(sha256(convert_to(jsonb_set(crudo, '{clubs,$RIVAL,details}', '{"name":"Anterior"}')::text, 'UTF8')), 'hex')
  from prueba;
SQL
)
IFS='|' read -r sha_tiempo sha_foto <<< "$huellas_publicadas"
[[ -n "$sha_tiempo" && -n "$sha_foto" ]] || fail "faltan las huellas publicadas de prueba"
sed "s/('<match_id>', '<sha256 publicada>')/('reversion-037', '$sha_tiempo'), ('reversion-037', '$sha_foto'), ('ausente-037', '$sha_foto')/" \
  "$SCRIPTS/reconcile-fingerprints.sql" | q | awk -F'|' -v tiempo="$sha_tiempo" -v foto="$sha_foto" '
    $1 == "ausente-037" && $3 == "ausente" && $5 == "" && $7 == "" && $8 == "" && $9 == "" { ausente++ }
    $1 == "reversion-037" && $3 == "explicada" && $7 == "{\"unit\": \"days\", \"number\": 2}" {
      if ($2 == tiempo && $4 == "timeAgo" && $8 == "" && $9 == "") solo_tiempo++
      if ($2 == foto && $4 ~ /foto del rival del 2026-12-04/ && $8 == "2026-12-04" && $9 == "2026-12-04 09:00:00+00") con_foto++
    }
    END { if (NR != 3 || ausente != 1 || solo_tiempo != 1 || con_foto != 1) exit 1 }
  ' || fail "la conciliación sin la 037 no devolvió el resultado esperado"
ok "fingerprint-tables.sql y reconcile-fingerprints.sql funcionan sin la 037"

q -f /supabase/migrations/20261203000037_content_hashes.sql >/dev/null
[[ "$(q -c "$captura")" == "$captura_antes" ]] || fail "al volver a aplicar, las huellas de captura cambiaron"
huella_reaplicada=$(huella_match_raw) || fail "fingerprint-tables.sql después de reaplicar"
[[ "$huella_reaplicada" == "$huella_antes" ]] || fail "cambió la huella de match_raw después de reaplicar"
ok "la 037 se puede reaplicar y conserva las huellas de captura y de match_raw"

q -f /supabase/migrations/20261221000041_content_hash_v2.sql >/dev/null
[[ "$(q -c "$captura_v2")" == "$captura_v2_antes" ]] || fail "al volver a aplicar ambas migraciones, las huellas v2 cambiaron"
ok "revertir la 037 con la 041 aplicada permite restaurar ambas sin cambiar las huellas"

q -f /supabase/migrations/20261221000042_content_hash_pages.sql >/dev/null
[[ "$(q -c "$paginas")" == "$paginas_antes" ]] || fail "al volver a aplicar la 042, sus páginas cambiaron"
ok "la 042 se puede reaplicar y conserva las huellas"
