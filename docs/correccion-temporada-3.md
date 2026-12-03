# Corrección de la temporada 3 de FC 27 (tarea #7)

Inicio **estimado** de la temporada 3: **3 de diciembre de 2026, 06:55 UTC** (01:55 en Colombia). Intervalo de incertidumbre: **06:52–06:58 UTC**, deducido de partidos de liga de clubes rivales frente a su conteo de la temporada 3 en EA (suponiendo que la hora de EA es el final del partido), de nuestras capturas (última con la temporada 2 a las 06:32:01; primera vacía a las 07:02:01) y del calendario no oficial de PRO11 (07:00). La fecha y las fuentes quedan en `club_seasons.evidence` y `started_at_estimated = true`.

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

Seguir solo cuando las dos listas estén vacías. Mientras dure la pausa, pg_cron no puede disparar el workflow y la cabecera del dashboard muestra que el disparo falló: es lo esperado. Reanudar:

```bash
gh workflow enable "Colector" --repo PinedaS/proclubs-stats
gh workflow run collect.yml --repo PinedaS/proclubs-stats
```

**La pausa no garantiza que EA conserve todos los partidos.** EA entrega como máximo los últimos 10 de cada tipo, y un club puede jugar más rápido de lo habitual. Pausar lo menos posible: el objetivo es menos de 30 minutos y, si una fase se alarga, abortarla, reanudar el colector y reprogramar. Al reanudar, revisar en la primera ejecución si EA ya no ofrece algún partido jugado durante la pausa.

## Fase A: publicación del código (autorización 1)

Solo código: colector y dashboard 0.73.0, migraciones y scripts en el repositorio, **sin aplicarlos** en Supabase. El código nuevo funciona sin el esquema nuevo: el colector usa la detección anterior (que no puede abrir la temporada 3 por su cuenta) y el dashboard la cabecera anterior.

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
| B1 Pausa | Pausa del colector (arriba) | 0 en curso y 0 en cola | esperar |
| B2 Revalidación | Consultas **R** y **P** de solo lectura, justo antes | `club_seasons` igual a lo esperado; **0 partidos desde las 06:52** en cada club; última foto válida 54/54 y 93/65; 035 y 036 sin aplicar | **detener la Fase B**, reanudar el colector y replantear con la evidencia nueva |
| B3 Respaldo | (i) workflow "Respaldo" a mano (`gh workflow run backup.yml`) y confirmar que terminó bien; (ii) exportar **R** a un JSON privado fuera del repositorio con su SHA-256; (iii) cargar ese JSON en un Postgres local y compararlo fila por fila | respaldo correcto y comparación idéntica | detener |
| B4 Migración 035 | contenido exacto del archivo de `main` (comparar la huella) | existen la tabla, la vista y la función; `anon` sin EXECUTE; la vista con 3 columnas; **R** idéntica al respaldo | revertir el esquema (R2) y detener |
| B5 Migración 036 | la corrección | consulta **V**: 1 temporada abierta por club (la 3); la 2 cerrada a las 06:55; la 3 estimada con intervalo y fuentes; 54/54 y 93/65; consulta **C**: partidos por temporada iguales (todos en la 2) | revertir los datos (R1) |
| B6 Reanudar | reanudar el colector y una ejecución manual | ejecución correcta; `club_season_watch` con filas; **sigue abierta la 3, sin avanzar**; la cabecera dice "Temporada 3 · sin partidos todavía" | R1 (y R2 si hace falta) |
| B7 Observación | 24 h y el primer partido de la temporada 3 | partidos de temporada coherentes; división bien mostrada | evaluar R1 |

## Reversión por capas (independientes)

**Antes de R1 o R2, siempre: pausa del colector y 0 ejecuciones en curso o en cola.** Después, reanudar.

| Capa | Cómo | Nota |
|---|---|---|
| R1 Datos | `select public.revert_season_reset('036');` y validar **R** contra el JSON de B3 | Deja el estado exacto; repetirla no hace nada. Si fallara, el JSON de B3 es la fuente para restaurar |
| R2 Esquema | [`supabase/scripts/revertir-035-036.sql`](../supabase/scripts/revertir-035-036.sql) | **Solo después de R1**: el script se niega mientras queden datos del mecanismo nuevo. Si las migraciones se aplicaron con el registro de Supabase, quitar también sus dos filas de `supabase_migrations.schema_migrations` |
| R3 Código | revertir el merge con un PR nuevo | En cualquier momento; el código anterior funciona con o sin el esquema nuevo |

Todo esto está probado en Postgres 17 (`supabase/tests/`): aplicar, idempotencia, revertir datos, negativa a revertir el esquema con datos, revertir el esquema, volver a aplicar.

## Consultas

**R** (temporadas, completas):

```sql
select coalesce(jsonb_agg(to_jsonb(s) order by s.club_id, s.season_no), '[]'::jsonb)
  from public.club_seasons s;
```

**P** (partidos desde el borde inferior del intervalo y última foto válida):

```sql
select c.club_id,
       (select count(*) from public.matches m
         where m.club_id = c.club_id and m.played_at >= timestamptz '2026-12-03 06:52:00+00') as partidos_desde_0652,
       (select season_games || '/' || season_points from public.club_snapshots s
         where s.club_id = c.club_id and s.season_games is not null
         order by s.captured_at desc limit 1) as ultima_valida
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
       nueva.evidence->'intervalo' as intervalo
  from public.club_seasons nueva
  join public.club_seasons anterior on anterior.club_id = nueva.club_id and anterior.season_no = 2
 where nueva.season_no = 3 and nueva.evidence->>'correccion' = '036'
 order by nueva.club_id;
```

**C** (partidos por temporada; antes y después deben coincidir, salvo partidos capturados en medio):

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
