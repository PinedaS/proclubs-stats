# Documentación técnica

Sistema 100 % automático y gratuito: captura las estadísticas de un club de Clubes (Pro Clubs) de EA SPORTS FC, las guarda en Postgres y las muestra en una web estática.

- **Para el equipo:** [manual-de-usuario.md](manual-de-usuario.md).
- **Datos que da EA:** [datos-ea.md](datos-ea.md).
- **Cambio de club o de juego:** [cambio-de-temporada.md](cambio-de-temporada.md).
- **Decisiones vigentes:** [CLAUDE.md](../CLAUDE.md). **Historial de decisiones y mediciones:** [historial-decisiones.md](historial-decisiones.md).

## 1. Vista general

```mermaid
flowchart LR
  EA["API pública de EA<br/>proclubs.ea.com/api/fc"]
  subgraph Supabase["Supabase (plan Free)"]
    CRON["pg_cron + pg_net<br/>cada 15 min"]
    DB[("Postgres<br/>tablas, vistas y funciones")]
    ST[("Storage<br/>player-photos")]
    V["Vault<br/>token de GitHub"]
  end
  subgraph GitHub["GitHub (repo público)"]
    GA["Actions: collect.yml<br/>colector Node 22"]
    PG["Pages<br/>dashboard/"]
    BK["Rama backups<br/>respaldos cifrados"]
  end
  U["Equipo<br/>(navegador)"]

  CRON -- "workflow_dispatch<br/>(token en Vault)" --> GA
  V -.-> CRON
  GA -- "GET sin clave<br/>(proclubs-sdk)" --> EA
  GA -- "upsert con clave secreta<br/>(service_role)" --> DB
  U -- "HTML/JS" --> PG
  U -- "REST con clave publicable<br/>(anon + RLS: solo lectura)" --> DB
  U -- "fotos" --> ST
  DB -- "backup.yml (domingos)" --> BK
```

**Por qué así:**
- **Postgres** y no archivos JSON: por la flexibilidad del SQL y para poder tener varias temporadas y clubes.
- **Disparo desde Supabase:** el cron de GitHub resultó poco confiable (1 de unas 25 ejecuciones el 2026-11-11). El cron de `collect.yml` (minutos 7 y 37) queda como respaldo.
- **Dashboard sin compilar ni dependencias:** HTML, CSS y JS nativos. No hay CDN ni paso de compilación que pueda romperse.
- **Costo cero:** solo planes gratuitos. Ver CLAUDE.md §2.

## 2. Una ejecución del colector

Antes de recorrer los clubes, el colector consulta `schema_features()` una vez y habilita el seguimiento de temporadas solo si están disponibles todas sus piezas.

```mermaid
sequenceDiagram
  autonumber
  participant S as Supabase pg_cron
  participant G as GitHub Actions
  participant C as Colector
  participant E as API de EA
  participant D as Postgres

  S->>G: POST workflow_dispatch (cada 15 min)
  G->>C: npm run collect (recorre EA_CLUB_NAMES)
  C->>D: collector_runs: running
  C->>E: buscar club por nombre exacto
  loop liga, play-off, amistoso
    C->>E: clubs/matches (máx. 10)
    C->>D: match_raw (JSON crudo, primero)
    C->>D: matches, accounts, player_match_stats (upsert)
  end
  C->>E: overallStats + ranking de cada rival nuevo
  C->>D: nivel y división del rival, foto cruda (ea_snapshots)
  C->>E: members/stats
  C->>D: member_snapshots (foto del día)
  C->>E: overallStats + ranking de la temporada
  C->>D: club_snapshots y división en partidos nuevos (< 6 h)
  C->>E: clubs/info, playoffAchievements, members/career/stats
  C->>D: ea_snapshots (crudos del día)
  C->>D: collector_runs: success / error
```

**Reglas:**
- **Idempotente:** todo es *upsert* (insertar o actualizar) por llave natural. Correr dos veces, o en la nube y en casa a la vez, no duplica nada.
- **El crudo va primero:** `match_raw` se guarda antes de normalizar. Si la transformación falla, el partido no se pierde y se puede reprocesar.
- **Fallas:**
  - Si EA falla en un tipo de partido, se registra y se siguen los demás.
  - Si falla la base de datos, se aborta.
  - Cualquier falla deja la ejecución en `error` y el proceso sale con código ≠ 0. GitHub manda un correo y, si existe el secreto `DISCORD_WEBHOOK_URL`, también un aviso a Discord desde la 3.ª falla seguida.
- **Datos complementarios** (nivel y división del rival, clubs/info, play-off, carrera): una falla de EA solo se anota en el log.
- **Divisiones:** la propia y la del rival se anotan solo en partidos nuevos de menos de 6 h. Un partido más viejo pudo jugarse en otra división.

### Código del colector (`collector/src`)

| Archivo | Responsabilidad |
|---|---|
| `main.ts` | Entrada: lee la configuración y ejecuta `collect()` por cada club. |
| `config.ts` | Variables de entorno validadas con Zod. |
| `ea-source.ts` | `MatchSource`: interfaz hacia EA (`proclubs-sdk`). Se reemplaza por un doble en los tests. |
| `collect.ts` | Orquestación de una ejecución (inyección de dependencias). |
| `transform.ts` | Transformación **pura** de partido crudo a filas. Probada con un JSON real anonimizado. |
| `club.ts`, `members.ts` | Fotos diarias del club y de los miembros. |
| `repository.ts` | `StatsRepository` (patrón Repository) sobre Supabase. |
| `backup.ts` | Exporta las tablas y genera el SQL de restauración. |
| `alerts.ts` | Cuándo avisar a Discord. |

## 3. Modelo de datos

```mermaid
erDiagram
  clubs ||--o{ matches : "juega"
  clubs ||--o{ club_snapshots : "foto diaria"
  clubs ||--o{ member_snapshots : "foto diaria"
  clubs ||--o{ ea_snapshots : "crudos del día"
  matches ||--|| match_raw : "JSON crudo"
  matches ||--o{ player_match_stats : "jugadores"
  accounts ||--o{ player_match_stats : "cuenta de EA"
  persons ||--o{ accounts : "una persona, varias cuentas"
  clubs ||--o{ collector_runs : "ejecuciones"
  clubs ||--o{ club_seasons : "temporadas del juego"

  club_seasons {
    bigint club_id PK
    int season_no PK
    timestamptz started_at
    timestamptz ended_at
    text detected_by
    timestamptz expected_end_at
  }

  clubs {
    bigint club_id PK "cambia cada juego"
    text name
    text season
    text platform
  }
  matches {
    text match_id PK
    bigint club_id FK
    text match_type
    timestamptz played_at
    text outcome
    int goals_for
    int goals_against
    int opponent_skill_rating
    smallint club_division
    smallint opponent_division
  }
  player_match_stats {
    text match_id PK
    bigint player_id PK
    text position
    int archetype_id
    numeric rating
    int seconds_played
    int game_time
    jsonb event_counts
  }
  accounts {
    bigint player_id PK "ID de cuenta de EA"
    bigint person_id FK
    text playername
  }
  persons {
    bigint person_id PK
    text display_name
  }
  match_raw {
    text match_id PK
    jsonb payload
  }
  club_snapshots {
    bigint club_id PK
    date snapshot_date PK
    int skill_rating
    smallint current_division
    jsonb raw
  }
  member_snapshots {
    bigint club_id PK
    text member_name PK
    date snapshot_date PK
    int pro_overall
    jsonb raw
  }
  ea_snapshots {
    bigint for_club_id PK
    bigint club_id PK
    text endpoint PK
    date snapshot_date PK
    bool is_opponent
    jsonb payload
  }
  collector_runs {
    bigint run_id PK
    text status
    int matches_new
    text error_message
  }
```

- **Identidad:** la llave de un jugador es su `player_id` de EA, porque el nombre puede cambiar. Una **persona** agrupa varias cuentas: alguien que juega en PC y en PS5 se une con `merge_persons()`. Los rankings son por persona.
- **No se pierde nada:** el JSON completo se guarda en `match_raw.payload`, `club_snapshots.raw`, `member_snapshots.raw` y `ea_snapshots.payload`. Los contadores sin documentar de EA (`match_event_aggregate_*`) se guardan todos en `player_match_stats.event_counts`.
- **Experimentales:** se calculan en la vista `v_player_match_stats` con `event_sum(event_counts, códigos)`, con sufijo `_exp`. Los códigos y su contraste con datos oficiales están en `datos-ea.md`.
- **Juego y temporada:** `clubs.season` es el juego (FC27) y `club_seasons` guarda las temporadas dentro de él.
  - EA no da el número ni las fechas. El colector (`seasons.ts`) abre una temporada nueva cuando bajan los partidos de `currentSeason` y no suben los puntos.
  - El dashboard filtra una temporada por su rango de fechas, con los mismos `p_from`/`p_to` de todas las funciones.
- **Escudo:** `clubs.crest_asset_id` y `team_id` salen de `currentSeason.clubInfo`. La imagen y los íconos de división se cargan de las direcciones públicas de EA que documenta la comunidad.
- **Valores de EA tal cual:** la división se guarda con el número de EA; el dashboard muestra uno menos, como el juego. La calificación media y el % MVP son los de EA, sin ponderar.
  - **Desde el 26-nov-2026, EA mezcla dos escalas en la división actual:** la vieja (1 = Élite … 6 = 5ª) y una con dos números por división (1–2 = Élite … 9–10 = 4ª, 11–12 = 5ª), según el club. Como cada temporada todos empiezan en la 5ª, la división real (escala vieja) = 6 − ascensos + descensos de la temporada (verificado con 109 clubes). `api.js` (`loadDivisionContext`, `resolveDivision`, `normalizeDivisions`, `DIVISION_X2_FROM`) carga esos contadores (`club_snapshots` para el club, `v_opponent_snapshots.season_promotions/season_relegations` para los rivales, migración 029) y, al leer `current_division`, `club_division` y `opponent_division` con fecha posterior, elige la lectura (número o ⌈número/2⌉) que coincide con ellos; un número ≥ 7 siempre es de la escala nueva; un ≤ 6 sin contadores queda sin dato. El original se conserva en `*_ea`. `bestDivision` sigue en la escala vieja. El colector (`club.ts`) hace lo mismo solo para calcular la mejor división; en la base todo queda tal cual. "Comparar → División" se calcula en el navegador por eso.

### Funciones de análisis (RPC que lee el dashboard)

Todas reciben los mismos filtros: tipos de partido, fechas, club y excluir abandonos.

| Función o vista | Para qué |
|---|---|
| `v_player_match_stats` | Un jugador en un partido, con contexto (división, nivel del rival, abandono, experimentales). |
| `person_stats` | Totales y tasas por persona (Ranking). |
| `relative_stats`, `relative_stats_detail` | Índices relativos a la posición: 100 = promedio de la posición o arquetipo. |
| `person_split_stats` | Comparar: rival fuerte/débil, tipo, jugadores en cancha, división. |
| `position_stats`, `position_fit` | Valores por posición y posición recomendada. |
| `person_records` | Récords y rachas. |
| `v_member_latest`, `v_reconciliation` | Última foto de members/stats y conciliación EA vs. capturado. |
| `dispatch_status()` | Estado del disparo desde Supabase (sin exponer el token). |

`pair_stats` y `with_without_stats` siguen en la base, pero desde la v0.11.0 (antes v2.7) la pestaña Compañeros (antes "Duplas") se calcula en el navegador a partir de `v_player_match_stats`.

## 4. Seguridad

```mermaid
flowchart TB
  subgraph anon["Clave publicable (dashboard, cualquiera)"]
    R1["SELECT en tablas y vistas de estadísticas"]
    R2["EXECUTE en funciones de análisis"]
    R3["Fotos: subir, cambiar y borrar (decisión del usuario)"]
  end
  subgraph no["anon NO puede"]
    N1["Escribir en ninguna tabla"]
    N2["Leer match_raw, ea_snapshots ni error_message"]
    N3["Ejecutar merge_persons, purge_club ni dispatch_collector"]
  end
  subgraph svc["Clave secreta (solo en el entorno produccion de GitHub)"]
    S1["Escribe en todas las tablas"]
  end
```

- **RLS** (seguridad a nivel de fila) en todas las tablas, con permisos explícitos (migración 004): las tablas nuevas no quedan expuestas solas.
- **XSS:** el dashboard inserta todo texto de EA como texto, nunca como HTML (`el()` en `ui.js`).
- **Secretos:** `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `BACKUP_PASSPHRASE` y `DISCORD_WEBHOOK_URL` (opcional) viven en el **entorno `produccion`** de GitHub, no a nivel de repo. El entorno solo los entrega a la rama `main`, y solo los jobs que lo declaran (`collect` y `backup`) los reciben. Así, un workflow subido en otra rama o en un PR no puede leerlos (verificado el 2026-12-01 con una rama de prueba: el job que pidió el entorno fue rechazado). El token de GitHub que dispara el colector está en Supabase Vault. Nada de esto va en el repo, que es público.
- **Rama `main` protegida** (*ruleset* "Proteger main"): PR obligatorio con 1 aprobación y revisión de `CODEOWNERS` (el dueño), la aprobación se descarta si hay pushes nuevos, y no se permite borrarla ni reescribir su historia. Solo el rol administrador puede saltarse la regla. El token de los workflows es de solo lectura por defecto y no puede aprobar PR.
- **Respaldos:** cifrados con AES-256 antes de publicarse en la rama `backups`. En la rama quedan los últimos 12, y cada respaldo es un commit nuevo: la rama está protegida (*ruleset* "Proteger backups": no se puede borrar ni reescribir), así que los anteriores siguen en el historial.
- **Integridad de los datos (030):** `integrity_mismatches()` vuelve a leer cada dato del JSON crudo (`match_raw`) con una implementación independiente de `transform.ts` y lo compara con `matches` y `player_match_stats`. `integrity_report(p_club_id)` la resume y la puede ejecutar la clave pública: el dashboard la muestra en `#verificacion` ("¿Los datos son confiables?", enlazado al pie) para que cualquiera la corra. `integrity.yml` la corre a diario y falla (correo) si algo no cuadra. Al aplicarla el 2026-12-01: 124 partidos, 328 registros, 0 diferencias.
- **Endurecimiento (031, 2026-12-01, tras una auditoría):** `integrity_report` guarda su resultado en `integrity_cache` (RLS sin políticas: nadie la lee directo) y lo reutiliza 5 minutos por club, así llamarlo en bucle no satura el cómputo gratuito (~0,5 s por cálculo); se quitaron permisos sobrantes (`TRUNCATE`, `TRIGGER`, `REFERENCES`) de 5 vistas. El dashboard tiene una CSP (*Content Security Policy*) en `index.html`: solo código propio, conexiones a Supabase e imágenes de Supabase y de EA; si se agrega otro origen, hay que sumarlo ahí. En GitHub: los workflows de PR desde forks necesitan aprobación siempre, y solo se permiten acciones de GitHub.
- **Auditoría independiente (032, 2026-12-01):** `raw_match_hashes()` (clave pública) da la huella SHA-256 de `match_raw.payload::text` (jsonb normalizado, así que es estable), sin su contenido. `huellas.yml` las publica en la rama `huellas` (solo crece; ruleset sin borrado ni *force push*). `collector/scripts/auditar.ts` (`npm run auditar`, sin claves) compara EA en vivo con la base y las huellas de hoy con las publicadas. Guía: `docs/auditoria.md`.
- **Revisión automática de PR (`.github/scripts/check-code.mjs`, job "Revisión de código" de la CI):** falla si el código del dashboard o del colector trae nombres o IDs de cuenta de jugadores escritos a mano (los lee de la base con la clave pública, no están en el repo), comparaciones con un ID fijo (`person_id === 9`) o dependencias nuevas.
- **Datos de terceros:** los fixtures de prueba se anonimizan (`scripts/anonymize.ts`).

## 5. Dashboard (`dashboard/`)

```mermaid
flowchart LR
  I["index.html"] --> A["app.js<br/>estado, pestañas y gráficas SVG/HTML"]
  A --> P["api.js<br/>fetch a PostgREST y Storage"]
  A --> CH["changelog.js<br/>versiones"]
  A --> V["views/matches.js<br/>vista Partidos"]
  A --> R["views/summary.js<br/>resultados y comparación con EA"]
  A --> UI["ui.js<br/>utilidades de dibujo"]
  V --> UI
  V --> P
  P --> CF["config.js<br/>URL y clave publicable"]
```

- **Encuentros sospechosos:** `missing-matches.js` registra discrepancias investigadas con rival probable, intervalo y marcador deducido de los acumulados de EA. En la verificación, se oculta un caso si ya existe un partido guardado que coincide en club, rival, tipo, marcador e intervalo. La consulta no depende de los filtros del ranking.
- **Estado:** un objeto `state`. Cada cambio de filtro llama a `refresh()`, que pide en paralelo `person_stats`, `person_records`, `relative_stats`, la línea de tiempo y las fotos, y dibuja la pestaña activa. `requestId` descarta respuestas viejas.
- **Refresco automático (0.80.0):** cada minuto `checkNewMatches` pide, sin caché, el último partido **guardado** del club (`getLatestMatch`, por `first_collected_at`, una fila con `player_match_stats` embebido). La decisión vive en `new-matches.js` (sin DOM, probada en `test/new-matches.test.mjs`): hay novedad si el partido es posterior a la referencia **y** ya tiene estadísticas de jugadores (el colector guarda el partido antes y todas sus estadísticas en una sola petición). Entonces vacía la caché de lecturas y llama a `refresh()`; si hay un `<dialog>` abierto o algo cargando, solo muestra el aviso `#new-matches`; con la pestaña oculta no consulta y revisa en `visibilitychange`. La referencia (`nextKnown`) solo avanza cuando la vista activa terminó de cargar bien, en la primera carga de un club o tras un refresco que vació la caché; un error de red la conserva, y si falta (falló la consulta al cargar) la primera revisión exitosa recarga en silencio. Usa partidos guardados y no la fecha de juego, para detectar también un partido viejo guardado tarde, y no las ejecuciones del colector, para no recargar en capturas sin partidos nuevos. `?simular=1` finge un partido nuevo cada dos revisiones (cada 10 s) para probarlo sin tocar la base.
- **Columnas del ranking:** `RANKING_COLUMNS` define cada dato con:
  - `kind`: `base`, `abs` (total) o `rate` (proporción);
  - `exp`: experimental;
  - `important`: visible por defecto;
  - `better`: `high`, `low` o `null`.

  Los botones "Datos" y "+ Añadir dato" filtran sobre eso. Lo agregado a mano se guarda en `localStorage`.
- **Calculado en el navegador** con la línea de tiempo (`getRatingsTimeline`):
  - posiciones por minutos;
  - por 90 min de los experimentales;
  - promedio del equipo;
  - Compañeros;
  - resultados por semana.
- **Datos parciales:** `coverage()` mide en cuántos partidos existe un dato. Por debajo del 50 % la columna no se muestra; si falta en algunos, lleva la etiqueta "Parcial".
- **Gráficas:** SVG o HTML propios, sin librerías. Usan un color por serie; para dos series, el par azul y naranja validado para daltonismo (`--pa`, `--pb`). Siempre llevan texto o leyenda además del color.
- **Alineación sugerida:** `lineupData` calcula con la línea de tiempo filtrada. El equipo elige la formación y el navegador recuerda su elección por club. El catálogo de Pro Clubs HQ queda pendiente de confirmar con el juego. Cada perfil tiene pesos de partida por responsabilidad. En EXT se priorizan centros, creación y desequilibrio. En DC, definición, calidad de tiro y juego aéreo ofensivo. En MC, progresión, creación y pase. En MCD, recuperación, acierto en la entrada y ubicación. En MCO\*, creación y llegada. En VOL\*, centros, desborde y recuperación. Para decidir quién va por fuera se comparan volumen y acierto en los centros y desborde. El reparto reserva la banda para otra persona o para la IA si el jugador queda claramente por debajo de la referencia en centros completados y rivales superados. En CAR\*, centros, desborde y cobertura defensiva. Los carrileros de las formaciones con tres centrales se evalúan con actuaciones de defensa y se mantienen adelantados en el dibujo. En DFC\*, entradas, intercepciones y juego aéreo defensivo. En LAT\*, entradas, recuperación y centros. En POR, eficacia de atajadas, goles recibidos y distribución. En todos cuentan la ubicación\* y las pérdidas por oportunidad\* (pérdidas ÷ (pases intentados + conducciones\*); en el dashboard se llaman así para no confundirlas con las pérdidas por toque\* de Mejor jugador y Con el balón, que dividen por pases completados + conducciones\*). La marca experimental no cambia el peso. Usar intentos evita que un pase fallido reduzca el denominador de pérdidas y también baje la precisión de pase. Las conducciones y los pases pueden ocurrir en una misma posesión; la tasa estima exposición y se compara dentro de cada línea.
  - Las tasas se calculan con exposiciones observadas. Un partido sin dato no aporta al numerador ni al denominador. Se acercan las tasas al promedio de la línea con pocos intentos (parámetro propio de cada dato) o minutos (equivalente a tres partidos completos). La referencia da más peso a compañeros con más partidos observados en el dato, de forma gradual. El índice de cada métrica tiene dispersión mínima y tope ±2. Para volumen de tiros, centros, entradas, pases y atajadas, la contribución positiva se modera con la eficacia correspondiente. Las métricas correlacionadas tienen pesos base contenidos y se revisa su redundancia periódicamente.
  - Para elegir la línea, se combina calificación ajustada (55 % de la diferencia de índice, acotada y moderada por partidos), margen de error, contexto de resultados acercado a cero con el equivalente a 15 partidos y hasta 24 puntos del perfil del puesto mejor ajustado. Este último se modera por partidos y compañeros de referencia. El reparto resta hasta 16 puntos según la diferencia entre el respaldo de la línea propuesta y el de la más jugada por esa persona. El respaldo se calcula como partidos ÷ (partidos + 8). Los cupos salen de la formación. Tras el reparto principal, los delanteros sin cupo pueden ocupar los puestos libres de mediapunta, volante o interior, en ese orden y con confianza baja. Si el delantero todavía queda fuera, el reparto puede mover a un mediocampista a un lugar libre y usar su plaza. También puede intercambiar la plaza de un delantero reubicado con un mediapunta. Cada movimiento exige encaje parecido, conserva la evidencia de banda y respeta la elección manual. Para repartir los puestos dentro de la línea, se compara cada perfil disponible con la mejor alternativa y se priorizan las tareas principales si hay poca diferencia. Las posiciones sugeridas del arquetipo añaden un aporte menor que disminuye al acumular partidos. La referencia es la [transcripción de Clublytics](https://clublytics.online/guides/best-playstyles-in-pro-clubs-fc-26), pendiente de verificación directa. El carrilero es una equivalencia del dashboard para los arquetipos sugeridos tanto de lateral como de volante. Reciclador y Creador solo pesan si se eligen explícitamente mientras su identificación numérica siga sin confirmar. Los puestos de cupo único (pivote, delantero centro, mediapunta) no tienen prioridad: decide solo el encaje. Con menos de tres partidos no se sugiere esa línea. Con un jugador sin pares, el perfil es neutral. La referencia de la línea usa la unión de métricas de todos sus perfiles.
  - Los pesos se recalculan en navegador con partidos completos de 45+ minutos y controles conocidos (humanos de ambos lados y nivel rival). Se contrasta margen de gol con efecto fijo de jugador y errores agrupados por partido. Cada prueba requiere 40 partidos, dos jugadores con seis partidos cada uno y, para tasas, cinco intentos por actuación. Se recortan los extremos al 2,5–97,5 % y se exige coincidencia de signo en ambas mitades cronológicas. El umbral conservador aumenta con el número de contrastes. Las métricas que ya se usaban conservan su umbral histórico y las incorporadas usan el total ampliado. El multiplicador empieza en 1, cambia gradualmente al superar el umbral y permanece entre 0,8 y 1,2. Una asociación inversa reduce el peso y genera aviso sin invertir el sentido. Los goles, asistencias y tasas que incluyen el marcador mantienen su peso base.
  - Los errores agrupados cubren dependencia dentro del partido y el corte temporal reduce la sensibilidad a un tramo. Los dos cortes comparten jugadores. Estado del marcador, alineación, tiempo, rivales repetidos y métricas correlacionadas todavía pueden explicar la asociación. La revisión periódica contrasta además las actuaciones humanas rivales a nivel de partido, con los límites de las vistas públicas. La caché de lecturas se conserva y el cálculo de alineación se reutiliza mientras se use la misma línea de tiempo.
- **Caché:** `pages.yml` reemplaza `__V__` por el commit en cada publicación, para no mezclar archivos viejos y nuevos.
- **Versiones:** versionado semántico (`0.y.z` en beta; ver `CONTRIBUTING.md`). Al publicar un cambio visible, agregar una entrada arriba en `changelog.js`, con la fecha de Colombia, y la etiqueta de git `vX.Y.Z`.

## 6. Workflows de GitHub Actions

| Workflow | Cuándo | Qué hace |
|---|---|---|
| `collect.yml` | Disparo desde Supabase cada 15 min; cron de respaldo | Ejecuta el colector (entorno `produccion`), avisa a Discord si falla seguido y mantiene activo el cron. Cada ejecución aparece como un *deployment* del entorno. |
| `pages.yml` | Cada push a `main` | Publica `dashboard/` en GitHub Pages. |
| `ci.yml` | Cada push y PR | Revisión de código y de la versión (`check-code.mjs`, `check-version.mjs`); tipos y tests unitarios; migraciones y pruebas SQL en Postgres 17 (Docker); integración colector → PostgREST → Postgres; prueba de restauración; sintaxis del dashboard. |
| `backup.yml` | Domingos | Exporta, comprime, cifra y publica en la rama `backups` (entorno `produccion`). Cada respaldo se abre solo con la contraseña con que se cifró: si `BACKUP_PASSPHRASE` cambia, los anteriores necesitan la vieja. |
| `integrity.yml` | Todos los días | Compara cada dato guardado con el JSON crudo de EA (030); falla y avisa por correo si algo no cuadra. |
| `release.yml` | Cada etiqueta `vX.Y.Z` | Publica la *Release* de GitHub con las notas de esa versión (de `changelog.js`); *pre-release* mientras la versión empiece con 0. |
| `huellas.yml` | Todos los días | Publica la huella SHA-256 del JSON original de cada partido nuevo (032, `raw_match_hashes`) en la rama `huellas` (protegida, solo crece); falla si una huella ya publicada no coincide. Sin secretos. |
| `ea-drift.yml` | Lunes | Compara las respuestas reales de EA con los contratos del SDK, para detectar cambios de la API. |

## 7. Pruebas y desarrollo local

```bash
cd collector && npm ci
```

```bash
npm run typecheck && npm test
```

```bash
bash supabase/tests/run_tests.sh
```

```bash
npm run test:integration
```

- `npm test`: tests unitarios con dobles de EA y de la base.
- `run_tests.sh`: migraciones y pruebas SQL en un Postgres desechable (Docker).
- `test:integration`: el colector contra Postgres y PostgREST reales en Docker.

- **Dashboard en local:** `python3 -m http.server 8778 -d dashboard` y abrir http://127.0.0.1:8778/. Lee la base real con la clave pública de `config.js`; no hace falta ninguna clave.

**Para aplicar una migración nueva:** súbela al repo, ábrela en el SQL Editor de Supabase, ejecútala y verifica el resultado con consultas al catálogo. Todas las migraciones aplicadas están en `supabase/migrations` (001–032). Las aplica el dueño del repo después del merge.

Cómo aportar (ramas, PR, reglas del proyecto): [CONTRIBUTING.md](../CONTRIBUTING.md).

### Comparación periódica de Mejor jugador

El dashboard, el historial y el remuestreo usan MI-100 en computeBest. Cada posición acumula el valor esperado de cada dato ponderado por su denominador (segundos o intentos). roleIndex usa la mitad del valor histórico y la mitad del encuentro cuando ambos son utilizables, con los mismos ajustes para numeradores propios y de referencia. La calificación conserva el promedio histórico. Los datos inversos aplican 2 × referencia / (referencia + propio), con 1 para dos ceros y límites de 0,25 a 2,5 antes de moderar por confianza.

La herramienta local de revisión activa la opción legacy para reconstruir la 0.90.0 sobre cada corte de la misma captura. Los resultados de esa comparación quedan fuera de la clasificación pública. No requiere cambios en la base de datos.
