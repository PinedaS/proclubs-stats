#!/usr/bin/env bash
# Simulacro de restauración: restaura un respaldo ya descifrado en un Postgres desechable,
# con las migraciones del repo, y comprueba que quede igual. No se conecta a producción.
#
# Uso (WSL/Linux con Docker): restore-drill.sh <dir-del-respaldo>
#
# El registro de GitHub es público: solo se imprimen tablas y cantidades. Al cargar datos,
# los errores de Postgres salen solo con su código, porque el texto puede traer valores.
set -euo pipefail

BACKUP_DIR="$(cd "$1" && pwd)"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PG="pcstats-drill-$$"
WORK="$(mktemp -d)"

cleanup() {
  docker rm -f "$PG" >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

fail() { echo "FALLA: $1" >&2; exit 1; }

docker run -d --name "$PG" --network none -e POSTGRES_PASSWORD=localtest \
  -v "$ROOT/supabase":/supabase:ro postgres:17 >/dev/null
# El arranque inicial responde un momento por el socket y se reinicia: por TCP solo responde el definitivo.
for _ in $(seq 1 60); do
  docker exec "$PG" pg_isready -q -h 127.0.0.1 -U postgres && break
  sleep 1
done

psql_run() { docker exec -i "$PG" psql -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
psql_data() { psql_run -v VERBOSITY=sqlstate "$@"; }

echo "== Esquema"
psql_run -f /supabase/tests/00_supabase_roles.sql
for f in "$ROOT"/supabase/migrations/*.sql; do
  psql_run -f "/supabase/migrations/$(basename "$f")"
done

echo "== Restauración"
node "$ROOT/collector/scripts/restore-sql.ts" "$BACKUP_DIR" > "$WORK/restore.sql"
psql_data -o /dev/null < "$WORK/restore.sql" || fail "el respaldo no se pudo cargar"

echo "== Comparación con el respaldo"
node "$ROOT/collector/scripts/verify-restore-sql.ts" "$BACKUP_DIR" > "$WORK/verify.sql"
psql_data -At < "$WORK/verify.sql" > "$WORK/result.txt" || fail "no se pudo comparar"
awk -F'|' '{ printf "%-20s respaldo %6d · restauradas %6d · distintas %d\n", $1, $2, $3, $4
             if ($2 != $3 || $4 != 0) bad = 1
             if ($1 == "matches" && $3 == 0) bad = 1 }
           END { exit bad || NR == 0 }' "$WORK/result.txt" || fail "la base restaurada no es igual al respaldo"

echo "== Comparación con el JSON de EA"
INTEGRITY="$(psql_data -At -c "select r ->> 'matches', r ->> 'player_rows', r ->> 'mismatch_count' from public.integrity_report(null) r")" \
  || fail "no se pudo comprobar la integridad"
IFS='|' read -r MATCHES PLAYER_ROWS MISMATCHES <<< "$INTEGRITY"
echo "partidos $MATCHES · registros de jugadores $PLAYER_ROWS · diferencias $MISMATCHES"
[ "$MISMATCHES" = "0" ] || fail "los datos restaurados no cuadran con el JSON de EA"

echo "== Escritura"
# Una persona nueva debe recibir un ID libre: la secuencia se movió al restaurar.
psql_data -c "begin; insert into public.persons (display_name) values ('nuevo'); rollback;" || fail "la base restaurada no acepta datos nuevos"

echo "Simulacro OK: el respaldo se puede restaurar."
