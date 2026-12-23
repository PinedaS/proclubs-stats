# Corrección de la temporada 3 de FC 27 (tarea #7)

Inicio **estimado** de la temporada 3: **3 de diciembre de 2026, 06:55 UTC** (01:55 en Colombia). Intervalo de incertidumbre: **06:52–06:58 UTC**, deducido de partidos de liga de clubes rivales frente a su conteo de la temporada 3 en EA (suponiendo que la hora de EA es el final del partido), de nuestras capturas (última con la temporada 2 a las 06:32:01; primera vacía a las 07:02:01) y del calendario no oficial de PRO11 (07:00). La fecha y las fuentes quedan en `club_seasons.evidence` y `started_at_estimated = true`.

La migración 036 omite cualquier club que tenga un partido desde las **06:52 UTC inclusive**. Si el club es elegible, cierra la temporada 2 y abre la 3 a las **06:55 UTC**. La revalidación operativa exige que ambos clubes pasen el control antes de aplicar la corrección.

El despliegue tiene **dos fases con autorizaciones separadas**. Ninguna se empieza sin la aprobación explícita del dueño.

## Disparadores del colector

| Disparador | Cuándo |
|---|---|
| pg_cron en Supabase (`dispatch-collector`) → `workflow_dispatch` | minutos 2, 17, 32 y 47 |
| cron de GitHub en `collect.yml` (respaldo) | minutos 7 y 37 |
| ejecución manual (GitHub, interfaz o API) | a pedido |
| `npm run collect` en una PC | solo con la clave de escritura en su `.env` (hoy ninguna la tiene) |

`collect.yml` tiene concurrencia `colector` **sin cancelar**: una ejecución nueva espera en cola a la anterior.

**Pausa (requisito de toda la Fase B y de cualquier reversión de datos o de esquema):**

```bash
gh workflow disable "Colector" --repo PinedaS/proclubs-stats
gh run list --repo PinedaS/proclubs-stats --workflow collect.yml --status in_progress
gh run list --repo PinedaS/proclubs-stats --workflow collect.yml --status queued
```

Seguir solo cuando **G** confirme que el workflow está deshabilitado manualmente y que no quedan ejecuciones activas ni pendientes. Mientras dure la pausa, pg_cron no puede disparar el workflow y la cabecera del dashboard muestra que el disparo falló: es lo esperado. Para reanudar desde la raíz del repo, usa las variables de entorno indicadas en [CONTRIBUTING.es.md](../CONTRIBUTING.es.md#base-de-datos):

```bash
npm --prefix collector run check-schema &&
  gh workflow enable "Colector" --repo PinedaS/proclubs-stats &&
  gh workflow run collect.yml --repo PinedaS/proclubs-stats
```

**La pausa no garantiza que EA conserve todos los partidos.** EA entrega como máximo los últimos 10 de cada tipo, y un club puede jugar más rápido de lo habitual. Pausar lo menos posible: el objetivo es menos de 30 minutos y, si una fase se alarga, abortarla, reanudar el colector y reprogramar. Al reanudar, revisar en la primera ejecución si EA ya no ofrece algún partido jugado durante la pausa.

## Fase A: publicación del código (autorización 1)

Solo código: colector y dashboard 0.73.0, migraciones y scripts en el repositorio, **sin aplicarlos** en Supabase. El código nuevo funciona sin el esquema nuevo: el colector usa la detección anterior (que no puede abrir la temporada 3 por su cuenta; retirada en la 0.109.1: sin el esquema, el colector no evalúa la temporada) y el dashboard la cabecera anterior.

Comprobaciones después de publicar (al menos 2 ejecuciones del colector):

1. Cada ejecución termina bien y registra "Seguimiento de temporada aún no disponible".
2. `club_seasons` no cambia (consulta **R** abajo, comparada con la del inicio).
3. Se siguen capturando partidos.
4. El dashboard muestra v0.73.0 sin errores, con los mismos números y la cabecera de hoy; la vista nueva se pide una sola vez por sesión.
5. El respaldo semanal no falla por la tabla nueva (se anota "no existe todavía").

Si algo falla: revertir el código (R3). No hay datos que revertir.

## Fase B: Supabase real (autorización 2)

| Paso | Acción | Para seguir hace falta… | Si no se cumple |
|---|---|---|---|
| B1 Pausa | Pausa del colector (arriba) y comprobación **G** | workflow deshabilitado y sin ejecuciones activas ni pendientes | esperar y volver a comprobar |
| B2 Revalidación | Con el colector pausado, ejecutar **G**, **R**, **P**, **C** y **A**; consultar en EA los partidos recientes de ambos clubes | `club_seasons` igual a la referencia, solo la temporada 2 abierta por club; **0 partidos desde las 06:52 UTC** en cada club en Supabase y en los resultados de EA; últimas fotos válidas 54/54 y 93/65; **C** con 54 y 93 partidos en la 2; 035 y 036 sin aplicar | **detener la Fase B**, reanudar el colector y replantear con la evidencia nueva |
| B3 Respaldo | (i) workflow "Respaldo" a mano (`gh workflow run backup.yml`) y confirmar que terminó bien; (ii) exportar **R** a un JSON privado fuera del repositorio con su SHA-256; (iii) cargar ese JSON en un Postgres local y compararlo fila por fila | respaldo correcto y comparación idéntica | detener |
| B4 Migración 035 | Repetir la revalidación de B2 **después del respaldo B3 e inmediatamente antes** de aplicar el archivo exacto de `main` (verificar SHA-256) | antes, **R** también coincide con B3; después, **A** confirma los objetos y permisos de la 035 y la ausencia de la 036, **R** coincide fila por fila con B3 y **N** devuelve cero filas | si falla la revalidación, detener sin aplicar; si falla la validación posterior, evaluar R2 y detener |
| B5 Migración 036 | Inmediatamente antes, repetir **G**, **R**, **P**, **C**, **A**, **N** y la consulta a EA de B2; verificar SHA-256 y aplicar el archivo exacto de `main` | antes, datos y conteos de B2/B3 intactos, cero partidos desde las 06:52 UTC y estado de esquema posterior a B4; después, **A** confirma las funciones de la 036; **V** confirma solo la temporada 3 abierta por club, cierre de la 2 e inicio estimado de la 3 a las 06:55 UTC, intervalo, fuentes y 54/54 y 93/65; **C** conserva los partidos en la 2 y da cero en la 3 | si falla la revalidación, detener sin aplicar la 036; si falla la validación posterior, evaluar R1 |
| B6 Reanudar | reanudar el colector y una ejecución manual | ejecución correcta; `club_season_watch` con filas; **sigue abierta la 3, sin avanzar**; la cabecera dice "Temporada 3 · sin partidos todavía" | R1 (y R2 si hace falta) |
| B7 Observación | 24 h y el primer partido de la temporada 3 | partidos de temporada coherentes; división bien mostrada | evaluar R1 |

Anotar la hora y el resultado de la última revalidación de cada migración. Si hay una interrupción entre la comprobación y la ejecución, repetirla. Un resultado incompleto de EA o un partido desde las 06:52 UTC obliga a detenerse. Si la 035 ya quedó aplicada y validada, dejar constancia del estado parcial. Resolver ese estado antes de reanudar el colector y reintentar la Fase B.

## Reversión por capas (independientes)

**Antes de R1 o R2, siempre: pausa del colector y comprobación G.** Después, reanudar solo con `check-schema` en verde.

| Capa | Cómo | Nota |
|---|---|---|
| R1 Datos | Ejecutar `select public.revert_season_reset('036');`. Comparar **R** fila por fila con el JSON de B3 y comprobar por separado que **N** devuelve cero filas | La función conserva las temporadas que ya tienen partidos. Si queda alguna fila diferente o **N** devuelve resultados, detener la reversión automática y revisar con el JSON de B3 antes de considerar R2 |
| R2 Esquema | [`revert-035-036.sql` de la v0.123.0](https://github.com/PinedaS/proclubs-stats/blob/v0.123.0/supabase/scripts/revert-035-036.sql) | Se retiró del repositorio el 2026-12-23: la temporada 3 ya tiene partidos y la detección se usa a diario. La última prueba fue con las migraciones hasta la 049. Si hiciera falta, primero completar R1 y volver a probarlo con el esquema vigente. Tras revertir, comprobar **A** y **R**. Si se registraron versiones al aplicar, conciliar únicamente las filas de las versiones revertidas |
| R3 Código | revertir el merge con un PR nuevo | En cualquier momento; el código anterior funciona con o sin el esquema nuevo |

Aplicar, repetir y revertir los datos (R1) se prueba en Postgres 17 (`supabase/tests/`). La prueba de R2 se retiró con su script.

## Consultas

**G** comprueba que el colector está pausado inmediatamente antes de cada migración. El bloque debe salir con código 0. Un error de consulta o cualquier ejecución abierta impide seguir.

```bash
(
  set -e
  repo=PinedaS/proclubs-stats
  state=$(gh api "repos/$repo/actions/workflows/collect.yml" --jq '.state')
  test "$state" = disabled_manually
  for status in queued in_progress requested waiting pending; do
    runs=$(gh run list --repo "$repo" --workflow collect.yml --status "$status" --limit 1 --json databaseId)
    test "$runs" = '[]'
  done
)
```

**A** comprueba el catálogo y el historial de migraciones. En el Dashboard de Supabase, abrir el **SQL Editor** del proyecto de producción con una cuenta administradora. Confirmar que la referencia del proyecto coincide con la URL de producción del dashboard. Ejecutar ambas lecturas en transacciones de solo lectura.

```sql
begin read only;

select to_regclass('public.club_season_watch') as tabla_035,
       to_regclass('public.v_club_season_status') as vista_035,
       to_regprocedure('public.advance_club_season(bigint,integer,timestamptz,boolean,integer,integer,jsonb)') as funcion_035,
       to_regprocedure('public.fix_season_reset(text,integer,timestamptz,timestamptz,jsonb)') as aplicar_036,
       to_regprocedure('public.revert_season_reset(text)') as revertir_036,
       to_regclass('supabase_migrations.schema_migrations') as tabla_historial;

select table_name, column_name, data_type, is_nullable, column_default
  from information_schema.columns
 where table_schema = 'public'
   and ((table_name = 'club_seasons' and column_name in ('evidence', 'started_at_estimated'))
         or table_name = 'v_club_season_status')
 order by table_name, ordinal_position;

select p.oid::regprocedure as funcion,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_ejecuta,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_ejecuta
  from pg_catalog.pg_proc p
 where p.oid in (
   to_regprocedure('public.advance_club_season(bigint,integer,timestamptz,boolean,integer,integer,jsonb)'),
   to_regprocedure('public.fix_season_reset(text,integer,timestamptz,timestamptz,jsonb)'),
   to_regprocedure('public.revert_season_reset(text)')
 )
 order by funcion;

rollback;
```

Si `tabla_historial` existe, buscar por versión y por nombre. El sistema que registra la ejecución puede asignar una versión distinta del prefijo del archivo, como ocurrió con la 034.

```sql
begin read only;

select version, name
  from supabase_migrations.schema_migrations
 where version in ('20261203000035', '20261203000036')
    or name in ('season_watch', 'season3_correction')
 order by version;

rollback;
```

- **Antes de B4** deben faltar los objetos y columnas de ambas migraciones y las dos versiones deben estar ausentes del historial, si existe.
- **Después de B4 y antes de B5** deben existir la tabla, la vista de tres columnas (`club_id`, `status`, `since`), la función de avance y las dos columnas nuevas. La función no debe ser ejecutable por `anon` ni por `authenticated`. La 036 debe seguir ausente del catálogo y del historial.
- **Después de B5** deben existir ambas funciones de la 036 sin permiso de ejecución para esos dos roles. Si se usó un mecanismo que registra migraciones, comprobar la fila de cada versión al aplicarla. Una ejecución manual en el SQL Editor puede dejar objetos sin fila en el historial. Registrar por separado lo observado en el catálogo y en el historial, e investigar discrepancias antes de seguir. [Historial de migraciones en Supabase](https://supabase.com/docs/guides/deployment/database-migrations#how-migration-tracking-works)

**R** exporta las ocho columnas originales de `club_seasons`. Es la misma proyección antes de la 035, después de B4 y después de R1. Comparar el JSON por valor, fila por fila en el orden indicado. La huella SHA-256 identifica el archivo de B3 y se comprueba antes de usar esa copia.

```sql
select coalesce(jsonb_agg(to_jsonb(s) order by s.club_id, s.season_no), '[]'::jsonb)
  from (
    select club_id, season_no, started_at, ended_at, detected_by, expected_end_at, prev_games, prev_points
      from public.club_seasons
  ) s;
```

**N** comprueba las columnas añadidas por la 035. Después de B4, antes de B5 y después de R1 debe devolver cero filas. El catálogo comprueba que las columnas existen; esta consulta comprueba que todas las filas tienen `evidence = NULL` y `started_at_estimated = false`.

```sql
select club_id, season_no, evidence, started_at_estimated
  from public.club_seasons
 where evidence is not null or started_at_estimated is distinct from false
 order by club_id, season_no;
```

**P** (partidos desde el borde inferior del intervalo y última foto válida):

```sql
select c.club_id,
       (select count(*) from public.matches m
         where m.club_id = c.club_id and m.played_at >= timestamptz '2026-12-03 06:52:00+00') as partidos_desde_0652,
       (select season_games || '/' || season_points from public.club_snapshots s
         where s.club_id = c.club_id and s.season_games is not null
         order by s.captured_at desc, s.snapshot_date desc limit 1) as ultima_valida
  from public.clubs c where c.season = 'FC27' order by c.club_id;
```

**V** (después de la 036): la primera consulta debe devolver cero filas; la segunda, una fila por club corregido.

```sql
select club_id from public.club_seasons group by club_id
having count(*) filter (where ended_at is null) <> 1;

select nueva.club_id,
       anterior.ended_at at time zone 'UTC' as cierre_2_utc,
       nueva.started_at at time zone 'UTC' as inicio_3_utc,
       nueva.started_at_estimated, nueva.prev_games, nueva.prev_points,
       nueva.evidence->'intervalo' as intervalo,
       nueva.evidence->'fuentes' as fuentes
  from public.club_seasons nueva
  join public.club_seasons anterior on anterior.club_id = nueva.club_id and anterior.season_no = 2
 where nueva.season_no = 3 and nueva.evidence->>'correccion' = '036'
 order by nueva.club_id;
```

**C** (partidos por temporada; conservar los conteos de la 2 al aplicar la corrección y verificar cero en la 3 mientras el colector siga pausado):

```sql
select s.club_id, s.season_no, count(m.match_id) as partidos
  from public.club_seasons s
  join public.clubs c using (club_id)
  left join public.matches m on m.club_id = s.club_id
   and m.played_at >= s.started_at and (s.ended_at is null or m.played_at < s.ended_at)
 where c.season = 'FC27'
 group by s.club_id, s.season_no
 order by s.club_id, s.season_no;
```
