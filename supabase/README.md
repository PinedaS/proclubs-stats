# Base de datos (Supabase Postgres)

## Migraciones

Los archivos se aplican en orden y siguen el formato del Supabase CLI (interfaz de línea de comandos): `AAAAMMDDhhmmss_nombre.sql`. El directorio [migrations/](migrations/) las contiene todas.

| Migraciones | Qué incorporan |
|---|---|
| 001–004 | Modelo inicial, vínculos entre cuentas y personas, funciones de administración, vistas, permisos y seguridad a nivel de fila (RLS). |
| 005–016 | Contadores experimentales, fotos de miembros y contexto de rivales, estadísticas por posición, conciliación, disparo del colector y fotos de jugadores (retiradas en la 049). |
| 017–025 | Calificaciones de EA, capturas crudas complementarias, temporadas, escudos, media del Pro por partido, humanos rivales y vistas de datos adicionales. |
| 026–034 | Vista anónima de actuaciones rivales, contadores de división, integridad y caché de su informe, huellas originales y datos rivales para Con el balón y arquetipos. |
| 035–039 | Seguimiento y corrección de temporadas, huellas de contenido y perfil, ascensos y descensos de temporada, y detección de funciones del esquema para el colector. |
| 040–050 | Nivel del club por partido, huellas de contenido v2 y por páginas, consultas más rápidas, recuperaciones por zona, disparo cada 5 minutos, huella de la captura y retiro de fotos, funciones y vistas sin uso. |
| 051 | Conteo temporal de vistas abiertas en el dashboard. |

### Cómo aplicarlas

El procedimiento de despliegue y la comprobación del esquema están en [CONTRIBUTING.es.md](../CONTRIBUTING.es.md#base-de-datos).

## Pruebas locales (Docker)

Desde WSL o Linux, con Docker:

```bash
bash supabase/tests/run_tests.sh
```

Levanta un Postgres 17 desechable, simula los roles de Supabase y aplica las migraciones. [01_schema_test.sql](tests/01_schema_test.sql) comprueba, entre otros, permisos, escrituras idempotentes, cuentas y personas, estadísticas, integridad, huellas y estado de temporadas. El mismo comando ejecuta las pruebas de [concurrencia de temporadas](tests/season_concurrency.sh) y [reversión de las huellas](tests/revert_037.sh).

**Límite:** es una imitación de Supabase. Aplicar las migraciones al proyecto real sigue siendo la validación final.

La CI también ejecuta [la integración del colector](../collector/test/integration/run.sh) con PostgREST local, incluidas las pruebas de respaldo y restauración. [Configuración de CI](../.github/workflows/ci.yml)

## Modelo

```
clubs 1─* matches 1─* player_match_stats *─1 accounts *─1 persons
clubs 1─* match_raw          (sin clave foránea a matches)
clubs 1─* collector_runs     (club_id puede ser nulo)
clubs 1─* club_snapshots, member_snapshots, ea_snapshots
clubs 1─* club_seasons
clubs 1─0..1 club_season_watch
```

- Un disparador de la base crea una persona para cada cuenta nueva. `player_match_stats` resuelve la persona a través de `accounts`, así que unir cuentas también corrige el historial.
- `player_match_stats` contiene las actuaciones del club capturado. `v_opponent_player_stats` extrae las de humanos rivales desde `match_raw.payload` sin exponer su identidad.
- `club_snapshots` y `member_snapshots` conservan campos consultables y su JSON. `ea_snapshots` guarda respuestas complementarias y fotos de rivales. `v_opponent_snapshots` expone el contexto de los rivales.
- `clubs.season` identifica el juego. `club_seasons` guarda las temporadas del juego por club. `club_season_watch` conserva el seguimiento privado y `v_club_season_status` expone su estado. `schema_features()` indica al colector si dispone de todas las piezas de ese seguimiento.
- `integrity_report()` reutiliza resultados de `integrity_cache` durante cinco minutos. Las funciones de huellas devuelven resúmenes SHA-256 del JSON guardado. [Arquitectura](../docs/architecture.es.md#3-modelo-de-datos)

## Contrato para el colector (orden de escritura)

1. Inserta una fila en `collector_runs` con `status = 'running'`.
2. Busca el nombre exacto en EA y hace *upsert* (inserta o actualiza) en `clubs`.
3. Guarda primero cada partido en `match_raw`, para conservar el JSON aunque falle la normalización. Luego guarda `matches`, `accounts` y `player_match_stats`. El disparador resuelve el `person_id` de las cuentas nuevas y se conserva el de las cuentas existentes.
4. Actualiza `collector_runs` con `success` o `error`. Si hubo error, el proceso termina con un código distinto de cero.

Las escrituras de partidos, cuentas y actuaciones son idempotentes por `match_id`, `player_id` y `(match_id, player_id)`, respectivamente.

## Tareas de administración (SQL Editor)

Para unir dos cuentas de una persona, consulta sus identificadores y usa `merge_persons`.

```sql
select a.player_id, a.last_known_name, a.person_id
from accounts a
order by a.last_known_name;

select public.merge_persons(<person_id que se queda>, <person_id que desaparece>);
```

`persons.display_name` conserva el nombre de la cuenta cuando se crea la persona. `accounts.last_known_name` sigue los cambios en EA. El nombre visible de una persona se puede actualizar en `persons` desde el editor SQL.

### Conteo de vistas (temporal)

Total por club y vista. Ranking sale alto porque es la vista que abre por defecto.

```sql
select c.name, v.view, sum(v.views) as visitas, count(*) as dias
from public.view_counts v
join public.clubs c using (club_id)
group by c.name, v.view
order by c.name, visitas desc;
```

El conteo termina el 2027-01-21 05:00 UTC. Después hay que retirar la tabla, `count_view()`, `dashboard/view-counter.js`, `countView` de `api.js` y la casilla de la guía.

## Consultas del dashboard

[dashboard/api.js](../dashboard/api.js) usa `fetch` contra PostgREST con la clave publicable en la cabecera `apikey`.

| Método y ruta bajo `/rest/v1` | Función en `api.js` | Datos |
|---|---|---|
| `POST /rpc/person_stats` | `getPersonStats` | Ranking. El cuerpo JSON contiene tipos de partido, fechas, club y exclusión de abandonos. |
| `GET /v_collector_status?select=*` | `getCollectorStatus` | Estado de la última captura. |
| `GET /v_player_match_stats` | `getRatingsTimeline` | Actuaciones propias filtradas y paginadas. |
| `GET /v_opponent_player_stats` | `getOpponentPlayers` | Actuaciones rivales filtradas. |
| `GET /v_club_season_status?select=status&club_id=eq.<id>` | `getSeasonStatus` | Estado público del seguimiento de temporada. |
| `POST /rpc/integrity_report` | `getIntegrityReport` | Verificación de partidos guardados, con el club en el cuerpo JSON. |

## Decisiones (y por qué)

- **IDs de EA como texto** (`match_id`, `player_id`). Llegan como texto. Guardarlos así evita suponer un rango numérico sin verificar.
- **Pocas restricciones `CHECK`.** Por la ventana de diez partidos de EA, un rechazo al guardar podría perder un partido. Por eso `position` admite posiciones nuevas y los conteos tienen un mínimo de cero.
- **`match_raw` separado y privado.** Conserva el JSON completo, incluidos datos de los rivales. Las vistas públicas seleccionan los campos que exponen.
- **`collector_runs` con permisos por columna.** El dashboard ve estado y fechas. `error_message` es privado, así que `select=*` falla con la clave pública: hay que pedir las columnas por nombre.
- **Permisos de vistas.** Las vistas con `security_invoker` aplican los permisos de quien consulta. Sin esa opción, una vista usa los de su dueño y se salta la RLS. Las vistas que leen tablas privadas, como `v_club_season_status`, tienen permisos explícitos y seleccionan una parte de esas tablas.
- **Borrado de un club.** `ON DELETE CASCADE` elimina las filas dependientes configuradas así. Las ejecuciones se conservan con `club_id` nulo.
- **Funciones administrativas con `search_path = ''`.** Usan nombres calificados, para que nadie pueda suplantar un objeto con otro del mismo nombre en otro esquema.
