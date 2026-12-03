#!/usr/bin/env bash
# Prueba ocho avances simultáneos contra el Postgres desechable del runner.
set -euo pipefail

CONTAINER="${1:-pc-stats-pg-test}"
TEST_CLUB=-35001
result_dir="$(mktemp -d)"
fixture_created=false

psql_run() {
  docker exec -i "$CONTAINER" psql -X -U postgres -v ON_ERROR_STOP=1 -qAt "$@"
}

cleanup() {
  if [[ "$fixture_created" == true ]]; then
    psql_run -c "delete from public.clubs where club_id = $TEST_CLUB" || true
  fi
  rm -rf -- "$result_dir"
}
trap cleanup EXIT

psql_run <<SQL
begin;
insert into public.clubs (club_id, name, platform, season)
values ($TEST_CLUB, 'Prueba de concurrencia', 'common-gen5', 'FC27');
insert into public.club_seasons (club_id, season_no, started_at, detected_by)
values ($TEST_CLUB, 2, '2026-10-22 07:00:00+00', 'inicio del registro');
commit;
SQL
fixture_created=true

# Las ocho conexiones esperan el mismo instante del reloj del servidor.
start_epoch="$(psql_run -c "select extract(epoch from now() + interval '3 seconds')")"
pids=()
for attempt in {1..8}; do
  psql_run -c "set role service_role; set statement_timeout = '30s'" \
    -c "do \$\$ begin perform pg_sleep_until(to_timestamp($start_epoch)); end; \$\$" \
    -c "select public.advance_club_season($TEST_CLUB, 2, '2026-12-03 06:55:00+00', true, 18, 33, '{}')" \
    >"$result_dir/$attempt" &
  pids+=("$!")
done

failed=false
for pid in "${pids[@]}"; do
  if ! wait "$pid"; then
    failed=true
  fi
done
if [[ "$failed" == true ]]; then
  echo "FAIL concurrencia: al menos una conexión falló" >&2
  exit 1
fi

expected=$'avanzada\nya_avanzada\nya_avanzada\nya_avanzada\nya_avanzada\nya_avanzada\nya_avanzada\nya_avanzada'
actual="$(LC_ALL=C sort "$result_dir"/[1-8])"
open_seasons="$(psql_run -c "select season_no from public.club_seasons where club_id = $TEST_CLUB and ended_at is null")"
if [[ "$actual" != "$expected" || "$open_seasons" != 3 ]]; then
  printf 'FAIL concurrencia\nResultados:\n%s\nTemporadas abiertas:\n%s\n' "$actual" "$open_seasons" >&2
  exit 1
fi

echo "PASS concurrencia: un avance, siete reintentos y una sola temporada abierta"
