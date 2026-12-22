# Stats de Clubes FC 27 — contexto del proyecto

> Antes de trabajar, lee [CONTRIBUTING.es.md](CONTRIBUTING.es.md) (flujo, pruebas y reglas resumidas).
> Este archivo tiene solo lo **vigente**. El historial completo (cada versión, medición y simulación, con fechas) está en [docs/decision-log.md](docs/decision-log.md): ábrelo cuando la tarea lo necesite, no en cada sesión.
> Detalle técnico: [docs/architecture.es.md](docs/architecture.es.md). Datos de EA: [docs/ea-data.md](docs/ea-data.md).

## 1. Objetivo

Guardar **todos los stats de los jugadores de nuestros clubes de Clubes (Pro Clubs) de EA FC 27**, por partido y en total, y visualizarlos. Uso principal: decidir quién fue el **mejor jugador de FC 27** antes de que salga FC 28. Después: comparativas, evolución y apoyo a decisiones del equipo (por eso SQL).

## 2. Requisitos y forma de trabajar

- **Captura 100 % automática**, sin depender de la PC del usuario (no está en todos los partidos).
- **Tipos de partido:** liga (`leagueMatch`), play-off (`playoffMatch`) y amistosos (`friendlyMatch`). Los tres cuentan, y el dashboard permite filtrar por tipo.
- **Usuarios:** todo el equipo consulta el dashboard; nadie escribe.
- **Costo cero, sin excepciones:** solo GitHub Free con repo público, Supabase Free y GitHub Pages. No activar nada que pueda cobrar (complementos, cómputo mayor, *spend cap* desactivado, tarjeta registrada). Ante cualquier opción con costo, preguntar antes.
- **El usuario es programador.** Quiere buenas prácticas (decir cuáles se aplicaron), el porqué de cada decisión, distinguir siempre lo verificado de lo supuesto, y respuestas en español con los términos en inglés traducidos entre paréntesis.
- **Verificar todo contra datos oficiales antes de usarlo.** La comunidad no es EA: citar la fuente y marcar lo no confirmado.

## 3. Arquitectura (resumen)

```
API no oficial de EA ──► Colector (GitHub Actions) ──► Supabase (Postgres) ──► Dashboard (GitHub Pages)
```

- **Colector** (`collector/`): Node.js ≥ 22.18 con `proclubs-sdk`, TypeScript sin compilar (*type stripping*). Consulta los 3 tipos de partido de cada club de `EA_CLUB_NAMES` y hace *upsert* idempotente por `matchId`. Guarda el **JSON crudo** de cada partido (`match_raw`, `jsonb`) además de las tablas normalizadas. Escribe a través de una interfaz de almacenamiento (patrón Repository). Sale con código ≠ 0 si EA o Supabase fallan; cada ejecución queda en `collector_runs`.
- **Disparo:** el cron de GitHub no es confiable (verificado: 1 de ~25 ejecuciones). Supabase lo dispara con `pg_cron` + `pg_net` (`dispatch_collector()`, cada 5 minutos: 4, 9, 14… 59) usando un token *fine-grained* guardado en Vault como `github_dispatch_token`. El token vence: al vencer, GitHub responde 401 y el dashboard lo avisa (`dispatch_status()`); se renueva reemplazando el valor en Vault con el mismo nombre.
- **Base:** Supabase Free. Migraciones en `supabase/migrations/`, pruebas SQL en `supabase/tests/`. RLS en todas las tablas; `anon` solo lee (nunca `match_raw`); el colector escribe con la clave secreta.
- **Dashboard** (`dashboard/`): HTML, CSS y JS sin compilar ni dependencias, en GitHub Pages; lee la API REST de Supabase con la clave **publicable** (`dashboard/config.js`). Los cálculos sin DOM viven en `dashboard/calc.js` (probados en `dashboard/test/` con datos inventados y `golden-best.json`); `app.js` dibuja. Pages solo se despliega si cambia `dashboard/` o `pages.yml`; los archivos se versionan con el commit (`__V__`).
- **Workflows:** `collect` (colector), `backup` (domingos, miércoles y viernes; cifrado AES-256, rama `backups`, solo agrega commits), `restore-drill` (después de cada respaldo: lo restaura en una base temporal y lo compara), `integrity` (diario: tablas contra `match_raw`), `huellas` (diario: rama `huellas`, solo agrega), `revision-formula` (diario: abre la tarea de revisión periódica), `release` (publica la *Release* de cada etiqueta), `pages`, `ci`, `tarea` (exige que el PR cierre una issue).

### Por qué así (no reabrir sin un motivo nuevo)

- **Postgres y no archivos JSON:** por la flexibilidad de consultas, las varias temporadas y la opción de un repo privado (no por espacio).
- **Nube y no la PC del usuario:** él no está en todos los partidos.
- **Frecuencia:** EA da solo los últimos 10 partidos por tipo y cada partido dura ~20 min reales, así que capturar cada 15–30 min deja mucho margen.

## 4. Reglas vigentes del usuario

No se cambian sin que el usuario lo pida. El origen y la fecha de cada una están en el historial.

1. **Todo cambio pasa por tarea y PR, también los del agente.** Issue (`gh issue create`) → rama `task-<N>-<topic>` → commits en inglés (también los PR y los nombres de archivos) → PR con `Closes #N` (en inglés: GitHub no reconoce "Cierra") → CI en verde (`gh pr checks <PR> --watch`) → `gh pr merge <PR> --squash --admin --delete-branch` (nunca con la CI en rojo) → si es versión, etiqueta anotada `vX.Y.Z` en el commit de `main`. No hay push directo a `main`. Pedir autorización al dueño antes de crear tareas, hacer commits, subir cambios, abrir PR o hacer merge, si no la dio ya para esa tarea.
2. **Versionado semántico** (`CONTRIBUTING.es.md` → "Versiones"): en beta `0.MENOR.PARCHE`; MENOR = función o sección nueva o cambio de la fórmula o de los datos que se muestran; PARCHE = arreglos, textos, diseño, rendimiento. El bot usa su propia versión en `bot/novedades.js` y `bot/package.json`, sin etiqueta. La versión de `dashboard/changelog.js` es la del dashboard, el colector y la base y coincide con `collector/package.json`; si un PR cambia `dashboard/`, `collector/src/` o `supabase/migrations/`, la versión sube (lo exige la CI). Una versión solo técnica va con `internal: true`; si mezcla, en `changes` solo lo que nota el equipo.
3. **Datos tal cual los da EA.** No ajustarlos ni ponderarlos al guardarlos o mostrarlos; lo especial (abandonos, entró/salió, parcial) se señala con etiquetas.
4. **Nunca escribir en el código datos medidos que deberían ser dinámicos.** Lo medido se calcula en vivo con los datos y los filtros; en el código solo van parámetros **decididos** (pesos, topes, mínimos). Los textos tampoco citan cifras fijas medidas.
5. **El dashboard de un club nunca hace referencia al otro**, en ninguna parte; única excepción, el selector de club. En textos, Novedades y comentarios de `dashboard/`, no nombrar clubes ni jugadores concretos.
6. **No atribuir funciones a personas** en lo que ve el equipo (nada de "sugerencia de X").
7. **Fórmula de Mejor jugador:** no se cambian criterios, datos, pesos ni mínimos sin aprobación del usuario. Se mide, se simula con datos reales y se le propone (en simple: qué cambia en los puntajes de cada uno; **decir si favorece o perjudica al usuario**, que también juega). El algoritmo se evalúa **constantemente**: cada 15 partidos nuevos de un club, `revision-formula` abre la tarea "Revisión de la fórmula: <club> llegó a N partidos" (pasos en `tools/evaluate-formula/README.md`). **Evaluar seguido, cambiar solo con evidencia** (decisión del usuario, 2026-12-08, #149): un dato o criterio solo se propone cambiar si cumple la regla de evidencia del README (se repite en dos revisiones, aparece en los dos clubes, tiene un mecanismo creíble y no se explica al revés); si no, queda como pista. Los errores se corrigen siempre, y el usuario puede aprobar un cambio por principio sabiendo qué condiciones no cumple. **Al empezar cada sesión, revisar si hay una tarea de revisión abierta.** `golden-best.json` solo se regenera con un cambio aprobado.
8. **Colores de las gráficas:** nunca dos parecidos. Usar `personColor` o la paleta validada (`--s1..--s5`, con `validate_palette.js`); del 6.º color en adelante, gris.
9. **Datos experimentales** (códigos de `match_event_aggregate`): se pueden usar en comparaciones, gráficas y la fórmula, siempre marcados con *. No valen la mitad.
10. **Textos para el equipo:** sin códigos de EA; "posición", no "rol" (EA solo da 4 posiciones); fechas en hora de Colombia.
11. **Dashboard:** probar los dos clubes, la pestaña tocada y el celular (375 px, sin desbordes). Al tocar una sección, revisar su diseño, duplicados, largo de los textos y desplegables.
12. **Secretos y privacidad:** las claves están solo en el entorno `produccion` de GitHub (solo rama `main`); **nunca pedirlas ni escribirlas en el chat** (`SUPABASE_SERVICE_ROLE_KEY`, `BACKUP_PASSPHRASE`, token de Vault). Nunca publicar datos sin cifrar en el repo, que es público. En issues públicas no van ajustes de seguridad pendientes ni nombres de jugadores.
13. **Supabase desde el agente** (plugin): lectura, *advisors*, *logs* y docs sí; escritura solo para aplicar migraciones que ya están en `main`, con aprobación; nunca crear proyectos o *branches*, nada con costo, pausa o restauración, *edge functions* ni borrados.
14. **SQL:** las funciones usadas por fila en vistas grandes deben poder expandirse (*inlining*): SQL simple, sin `SET` ni subconsultas. El aviso `function_search_path_mutable` sobre `event_sum` y `filtered_player_matches` es esperado.
15. **Herramientas:** PowerShell 5.1 lee los `.ps1` como Windows-1252 (para reemplazos con tildes, usar Node). En Node, `String.replace` convierte `$$` en `$` (usar una función como reemplazo).

## 5. Fórmula de Mejor jugador (estado)

**Los valores viven en el código; no copiarlos aquí** (se desactualizan). Pestaña "Mejor jugador", `computeBest` en `dashboard/calc.js`; criterios y pesos en `BEST_CRITERIA` y `SUB`; parámetros con nombre (`BEST_*`, `LEVEL_FACTOR_ON`, etc.). Es **experimental** y sigue en revisión.

Principios decididos (el porqué y las mediciones, en el historial):
- MI-100 combina la referencia del encuentro y el historial filtrado del club a partes iguales en los datos posicionales salvo calificación. Sin pares en la posición, los minutos válidos son neutrales. El cambio de posición no da compensaciones. La revisión compara con 0.90.0 mediante la opción legacy.
- Cada dato se compara con **los demás jugadores habituales de la misma posición** (sin el propio), acercado a 100 con pocos partidos y con pocas personas de referencia. Cada compañero aporta mín(1, PJ efectivos / 10) al recuento por dato y posición. Ataque y defensa pesan según la familia del arquetipo de cada partido; el arquero tiene su propia defensa.
- Nota según la dispersión entre jugadores (escala A). Desde 0.104.0 se amplía la distancia de la nota a 50. Mínimo para entrar: 15 % de los partidos del club en el rango y al menos 5 (`bestMinMatches`).
- Ajustes por contexto calculados **en vivo**: diferencia entre el nivel del rival y el nuestro en ese partido (0.106.0, por decisión del usuario, **en evaluación**: ver `tools/evaluate-formula/README.md`), humanos en cancha, cambio de arquetipo en la posición principal, amistosos a la mitad, abandonos por minutos. El factor de nivel del Pro está apagado (`LEVEL_FACTOR_ON = false`).
- La precisión oficial de pase de los demás compañeros humanos ajusta la calificación propia para el puntaje, en ambos sentidos y por posición. Se requieren 30 actuaciones válidas en 20 partidos y dos personas con 8 actuaciones válidas cada una. Las referencias, los factores y los datos de EA usan la calificación original. La revisión compara la escala y este ajuste por separado y juntos frente a 0.103.3. Las variantes con filtrados y balones recibidos estimados se calculan en la herramienta local.
- Impacto con y sin él, con los puntos menos los esperados por la diferencia de nivel (0.107.0), estratificado por humanos (desde el debut filtrado, ventanas móviles de 20 partidos, peso base 5, lineal hasta 15 partidos equivalentes); MVP ponderado por los humanos de los dos equipos; "Cuida el balón*" castiga perderla, no conducir; "Empate técnico" por remuestreo.
- **Temas abiertos:** la lista viva es `REVIEW_TOPICS` en `dashboard/review-topics.js` (panel "Valores en evaluación" y tareas periódicas). Al cambiar un peso, actualizar el texto del tema.

## 6. Datos de EA: lo esencial

Detalle, endpoints y verificaciones en `docs/ea-data.md`.

- No hay API oficial: `https://proclubs.ea.com/api/fc/`, GET sin clave, plataforma `common-gen5` (PS5, Xbox Series y PC juntos). Desde servidores se usa `proclubs-sdk` (con `curl` EA responde 403).
- **⚠️ Máximo 10 partidos por tipo:** lo que sale de esa ventana sin guardarse se pierde para siempre.
- **Los IDs de club cambian cada año:** el club se busca por nombre exacto (la búsqueda es parcial; no quitar el filtro exacto) y solo aparece después de su primer partido.
- El `playerId` (ID de cuenta) es la llave, no el nombre. Varias cuentas de una persona se unen en `persons` (`merge_persons`); las personas son globales y se filtran por club.
- Casi todos los números llegan como texto. El resultado sale de `wins`/`losses`/`ties`. `secondsPlayed` y `gameTime` permiten deducir quién entró tarde o salió antes (no documentado por EA).
- EA solo da estadísticas de los humanos; goles de la IA = goles del equipo − goles humanos. El MVP se elige entre los humanos de los dos equipos.
- `match_event_aggregate_*`: contadores `código:cantidad` sin documentar; el mapeo es de la comunidad (Interactive-63). Son **experimentales**: aproximaciones verificadas una por una (`docs/ea-data.md` §2c).
- **Divisiones:** división del juego = número de la API − 1 (API 1 = División Élite). Desde el 26-nov-2026 EA mezcla dos escalas: algunos valores llegan ×2 y otros en la original (también los del propio club desde la temporada 3), y un mismo número puede leerse en las dos. Nunca interpretar el número solo: la división se resuelve con los ascensos y descensos de la temporada (`resolveDivision` en `api.js`; `best_division` en `collector/src/club.ts`). Al empezar cada temporada **todos los clubes vuelven a la 5ª** (verificado el 2026-11-30).
- **Temporadas:** por fecha e iguales para todos; EA no da su número. La detección (`collector/src/seasons.ts`) exige persistencia y confirmación independiente: **nunca "vacío = reinicio"** (EA ya devolvió una vez datos viejos). La temporada 3 empezó el 2026-12-03 (hora estimada).
- **Escudo:** con `customKit.dCustomKit` 0 se usa el escudo del `teamId`; si no, el propio (`crestAssetId`).
- **Arquetipos:** nombres oficiales de EA en español de Latinoamérica; qué número es cada uno lo dice la comunidad. Todos confirmados: el 9 (Creador) lo verificó el dueño en el juego el 2026-12-14 y el 7 (Reciclador) queda por descarte.
- **Media del Pro:** EA da una por miembro y club; el colector la anota en el partido reciente del jugador (`pro_overall`).
- **EA no expone:** formación, puesto exacto ni lado; quién le pasa a quién; distancia; posesión; división del rival en el partido.

## 7. Infraestructura y cuentas

- **Supabase:** organización "FC Aston Huila", proyecto `proclubs-stats` (ref `lubikomzgxzuxdaosqxb`, `us-east-1`, cómputo Nano, plan Free). *Automatically expose new tables* desactivado: los permisos son explícitos en las migraciones. Se pausa tras 7 días sin actividad (el colector lo mantiene activo). Sin respaldos automáticos en el plan Free: por eso `backup.yml`.
- **GitHub:** repo público `PinedaS/proclubs-stats`. Variables: `EA_CLUB_NAMES` (obligatoria, nombres exactos separados por `;`) y `SEASON` (opcional, `FC27`). Secretos solo en el entorno `produccion` (el repo tiene 0). Solo *squash merge*; la rama se borra sola.
- **Rulesets:** "Proteger main" (PR, aprobación de CODEOWNERS `@PinedaS`, checks obligatorios: Colector, Base de datos, Revisión de código, Dashboard y Tarea del PR; el administrador hace merge con `--admin`), "Proteger backups" (también la rama `huellas`) y "Proteger versiones" (`refs/tags/v*`).
- **Tablero:** GitHub Projects #1 "Stats de Clubes · tablero" (Pendiente · En curso · En revisión · Hecho), con automatizaciones; plantillas de issues y etiquetas en `.github/`.
- **Colaborador:** Hecodes98 (su aprobación no basta: CODEOWNERS exige la del dueño).
- **Avisos de fallas:** correo de GitHub (fallas de workflows); Discord opcional si existe el secreto `DISCORD_WEBHOOK_URL`.
- **Riesgos aceptados:** fotos de jugadores editables por cualquiera (bucket `player-photos`, decisión del usuario); 6 vistas *security definer* a propósito; GitHub desactiva los workflows programados de un repo público tras 60 días sin actividad.
- **Ajustes de seguridad pendientes del usuario** (al 2026-12-01): desactivar las claves *legacy* JWT de Supabase, desactivar "Allow new users to sign up" en Auth y activar Dependabot alerts y CodeQL.

## 8. Clubes seguidos

- **FC Aston Huila** (`clubId` 2171706) y **100 D CILANTRO** (`clubId` 2240695), los dos en `common-gen5`. El dashboard muestra un selector de club y recuerda el último abierto.
- Jugadores conocidos: PinedaDS (el usuario, juega en los dos clubes), Henoxerwtf, Hecodes98 (dos cuentas, PC y PS5), X_The_Unlucky_X, Andresjimene, AlxCampu, entre otros.
- El club de prueba "Aston Huila" (1330384) es de terceros y se borró: no poner datos de terceros en el repo (los *fixtures* se anonimizan con `scripts/anonymize.ts`).
- **Cambio de club o de juego (FC 28):** `docs/season-change.md`. Activar el colector antes de que el club nuevo juegue.

## 9. Pendientes abiertos

La lista viva está en el tablero y en `REVIEW_TOPICS`. Además:
- **Beta:** sale con la **1.0.0** cuando (1) la detección de temporadas funcione en un reinicio real, (2) haya 50+ partidos capturados y (3) pasen dos semanas sin cambios de pestañas ni de fórmula. Revisar a mediados de diciembre de 2026. Para quitarla: borrar la nota de la beta (`.beta-note`, con su `.beta-tag`) en `setupChangelog` (`app.js`) y la sección "Versión beta" de la guía en `index.html`.
- **Sin confirmar con el juego:** código 212 ("Amarra y la pierde*"), código 174 ("Regates*"), penales (códigos 46 y 203), que la media de EA sea la del arquetipo del último partido, y el escudo de FC Aston Huila (`teamId` 243).
- **Revisión de los textos del dashboard** (pedida el 2026-12-08): poco explicativos, extensos o desactualizados.

## 10. Dónde anotar

- **Decisiones y mediciones nuevas:** al final de `docs/decision-log.md` ("Anotaciones desde el 2026-12-08"), con fecha, qué se decidió, quién lo aprobó y los datos.
- **Este archivo** solo cambia cuando cambia una regla o una decisión vigente; si es una regla para aportantes, actualizar también `CONTRIBUTING.es.md`.
- **Antes de una revisión de la fórmula,** leer en el historial la sección 7 (punto 2 y 2b: fórmula y revisión de los 50 partidos) y las entradas del dashboard de la sección 3 que tocan la fórmula.
- **Documentos en dos idiomas:** solo `README`, `CONTRIBUTING` y `docs/architecture`, con el inglés en `archivo.md` y el español en `archivo.es.md`. Todo cambio actualiza los dos. Lo demás va en español, con nombre de archivo en inglés.
