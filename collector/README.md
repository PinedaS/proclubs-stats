# Colector

Lee los últimos partidos de cada club configurado en la API no oficial de EA (vía `proclubs-sdk`) y los guarda en Supabase. Supabase dispara el colector cada 15 minutos. GitHub mantiene un disparo de respaldo en los minutos 7 y 37. Repetir una captura conserva un solo registro por partido.

## Requisitos

- Node.js **≥ 22.18**. Corre TypeScript directamente, sin compilar, gracias a *type stripping* (eliminación de tipos).
- Docker, solo para la prueba de integración.

## Uso

```bash
npm ci
```

```bash
cp .env.example .env
```

```bash
npm run collect
```

Sale con código **1** si EA, la transformación o Supabase fallaron. Así GitHub Actions marca la ejecución como fallida.

| Script | Qué hace |
|---|---|
| `npm run collect` | Una ejecución del colector. |
| `npm test` | Pruebas unitarias (sin red ni base de datos). |
| `npm run test:coverage` | Pruebas unitarias con cobertura mínima de 80 % de líneas y ramas y 90 % de funciones. |
| `npm run test:integration` | Repositorio real → PostgREST → Postgres 17 en Docker, con las migraciones del repo. |
| `npm run typecheck` | Verificación de tipos (`tsc --noEmit`). |
| `npm run backup -- <dir>` | Exporta las tablas de respaldo a `<dir>/*.jsonl`. Lee las variables de Supabase del entorno o de `.env`. |
| `npm run restore-sql -- <dir> > restore.sql` | Genera el SQL para restaurar un respaldo en un proyecto con las migraciones aplicadas. |
| `npm run check-schema` | Comprueba que estén disponibles las funciones del esquema requeridas por el colector. Lee las variables de Supabase del entorno. |
| `npm run auditar` | Contrasta los partidos guardados con EA y revisa las huellas publicadas. Usa lecturas públicas. |
| `npm run fetch-fixture` | Descarga partidos reales del club indicado en `EA_CLUB_NAME` y los anonimiza en `test/fixtures/`. |

Además de los partidos, el colector guarda fotos diarias del club y sus miembros, y consulta el nivel y la división del rival. Si falla una consulta complementaria del rival, registra el fallo y puede volver a intentarlo en otra captura. El seguimiento de temporadas depende de las funciones detectadas por `schema_features()`.

## Estructura

```
src/
  config.ts      Variables de entorno validadas con zod
  domain.ts      Tipos de partido y contratos de datos compartidos
  ea-source.ts   MatchSource: búsqueda del club y partidos (proclubs-sdk)
  transform.ts   Partido crudo -> filas. Función PURA y estricta
  repository.ts  StatsRepository (patrón Repository) + implementación Supabase
  collect.ts     Orquestación de una ejecución (dependencias inyectadas)
  seasons.ts     Detección y confirmación del cambio de temporada
  club.ts        Foto del club, división y escudo
  members.ts     Fotos y campos de los miembros
  backup.ts      Exportación de tablas y SQL de restauración
  alerts.ts      Reglas de avisos de fallas
  main.ts        Arma las dependencias reales y define el código de salida
```

## Reglas de una ejecución

1. Se registra la ejecución en `collector_runs` (*heartbeat*: mantiene activo Supabase).
2. Se busca cada club de `EA_CLUB_NAMES` por **nombre exacto** entre los resultados de la búsqueda parcial de EA.
3. Para cada tipo de partido y cada partido:
   1. Primero se guarda el **JSON crudo** de cada partido con identificador válido.
   2. Después se guardan las filas normalizadas.
4. Fallas:
   - **EA falla en un tipo:** se registra y se siguen los demás.
   - **Falla la normalización:** el crudo ya quedó guardado. Se registra el fallo y se sigue.
   - **Supabase falla al guardar:** se interrumpe la captura de ese club. El colector intenta los demás.
   - En los tres casos, la ejecución termina con `status = error` y código de salida 1.

## Hallazgos verificados con datos reales (2026-11-10)

- `proclubs-sdk` 0.3.4 obtiene datos desde una PC doméstica. `Invoke-WebRequest` recibe **403**: el SDK usa `impit`, que imita a un navegador.
- `clubs[id].result` es un **código** (1 victoria, 2 derrota, 4 empate y 10 en un partido abandonado con derrota). El resultado se toma de `wins` / `losses` / `ties`.
- Todo llega como string, salvo `timestamp`, que es un número.
- `secondsPlayed` está en segundos de **juego** (~5.500 en un partido completo); `realtimegame` está en segundos reales.
- El SDK agrega `derivedLabels.exactPlatform` (p. ej. `ps5`) a cada jugador. Se guarda dentro del JSON crudo.

## Decisiones

- **Versiones exactas** en `package.json` (`--save-exact`), con `package-lock.json`.
- `zod` está fijada en la **4.6.7**, también en `overrides` (reemplazo de versiones transitivas). Se forzó porque el SDK traía la 4.6.5, con la vulnerabilidad GHSA-mrhx-c7xc-m3w5. `proclubs-sdk` 0.3.6 ya pide la 4.6.7.
- **No hay bucle de reintentos propio.** El SDK reintenta como máximo 3 veces en 429/5xx y en fallas de red.
- **Transformación estricta:** un número inválido lanza error en vez de convertirse en 0, para no meter datos falsos en el ranking.
