[English](CONTRIBUTING.md) | **Español**

# Cómo aportar

Gracias por ayudar. Este repo guarda y muestra las estadísticas de nuestros clubes de Clubes (Pro Clubs) de EA SPORTS FC. Lo usa todo el equipo, así que cada cambio pasa por revisión antes de publicarse.

Antes de empezar, lee:

- [README.es.md](README.es.md): qué es y cómo está armado.
- [docs/architecture.es.md](docs/architecture.es.md): colector, base, dashboard y seguridad.
- [CLAUDE.md](CLAUDE.md): las reglas y decisiones vigentes, con su porqué.

Para consultar cuando haga falta: [docs/decision-log.md](docs/decision-log.md), el historial completo de decisiones y mediciones. Si algo parece raro en el código, casi seguro está explicado ahí.

## 0. Qué hay para hacer

El [tablero público](https://github.com/users/PinedaS/projects/1) tiene las tareas pendientes, los errores reportados y las ideas, en cuatro columnas: Pendiente, En curso, En revisión y Hecho. Antes de empezar algo, mira si ya hay una issue; si no, ábrela con su plantilla ("Reportar un error" o "Idea o mejora") y comenta que la vas a tomar.

## 1. Cómo se trabaja

Se usa **GitHub Flow**: una sola rama permanente, `main`, siempre lista para publicar, y una rama corta por cada tarea, que entra por *pull request* y se borra al terminar. No se usa Git Flow (`develop`, `release/*`, `hotfix/*`): aquí hay un solo dashboard, que se publica automáticamente si el cambio llega a `main` y toca `dashboard/` o `pages.yml`, y las versiones se marcan con etiquetas (`vX.Y.Z`), no con ramas.

```mermaid
flowchart LR
  T["Tarea<br/>(issue #N)"] --> B["Rama<br/>task-N-topic"] --> PR["Pull request<br/>Closes #N"] --> CI["CI en verde"] --> R["Aprobación<br/>del dueño"] --> M["Squash merge<br/>a main"] --> P["Se publica solo<br/>(dashboard)"]
```

1. **Crea una rama** desde `main` con el nombre **`task-<N>-<topic>`**: el número de la tarea y dos o tres palabras en minúscula, separadas por guiones. Por ejemplo `task-21-weekly-goals-chart` o `task-34-fix-rival-division`. Si no eres colaborador, haz un *fork* (copia) y crea la rama ahí.
2. **Haz tus cambios** y pruébalos (sección 3).
3. **Abre un *pull request* (PR)** a `main` y completa la plantilla.
4. **Espera la revisión.** `main` está protegida: nada entra sin un PR aprobado por el dueño del repo (`CODEOWNERS`), y no se permite borrar `main` ni reescribir su historia (*force push*).
5. Al hacer *merge* (integración del PR), GitHub Pages publica el dashboard si cambia `dashboard/` o `pages.yml`.

**Cómo se hace el merge:** siempre *squash* (GitHub junta todos los commits del PR en uno solo en `main`, con el título del PR); el repo no permite otro tipo. La rama se borra sola después. Así el historial de `main` queda con un commit por PR, fácil de leer y de revertir. Dentro de tu rama puedes hacer los commits que quieras.

Un PR = un tema. Si arreglas dos cosas distintas, mejor dos PR.

**Todo PR cierra una tarea del tablero, sin excepciones** (salvo los de Dependabot, que la CI exime sola): escribe "Closes #N" en la descripción (en inglés: GitHub solo reconoce *Closes*, *Fixes* o *Resolves*; "Cierra #N" no vincula la tarea). Si la tarea no existe, ábrela primero, también para un texto o un arreglo pequeño: así no hay que decidir caso por caso. La CI lo verifica ("Tarea del PR") y la tarea pasa sola a "En revisión" al abrir el PR y a "Hecho" al hacer merge.

**La regla es para todos, también para el dueño del repo:** nadie sube cambios directo a `main`. El dueño solo puede hacer merge de su propio PR sin una segunda aprobación (nadie puede aprobar su propio PR), y siempre con la CI en verde.

### Si usas agentes de IA (opcional)

Nadie está obligado a usarlos. Si trabajas con uno o varios: un solo escritor por rama y directorio a la vez, una rama y un `git worktree` por tarea en paralelo, y todo entra por el flujo de la sección 1 (tarea, rama, PR, CI, revisión y *squash merge*). Cómo coordinarlos o delegar entre ellos es configuración personal de cada quien y no se guarda en el repositorio.

## 2. Preparar el entorno

Requisitos: **Node.js 22** (≥ 22.18), **Docker** (para las pruebas SQL) y **Python 3** (solo para servir el dashboard en local). En Windows conviene trabajar dentro de **WSL** (Ubuntu).

```bash
git clone https://github.com/PinedaS/proclubs-stats.git
cd proclubs-stats/collector && npm ci
```

**No necesitas ninguna clave para desarrollar.** El dashboard lee la base real con la clave pública que ya está en `dashboard/config.js` (solo lectura). La clave que escribe en la base solo la usa el colector en GitHub Actions; no la pidas ni la guardes en el repo.

## 3. Probar antes de abrir el PR

| Qué cambiaste | Cómo probarlo |
|---|---|
| Dashboard (`dashboard/`) | `python3 -m http.server 8778 -d dashboard` y abre http://127.0.0.1:8778/. Revisa los dos clubes, la pestaña que tocaste y el celular (375 px de ancho): nada debe desbordar. |
| Colector (`collector/`) | `cd collector && npm run typecheck && npm test` |
| Bot (`bot/`) | `npm run test:bot` y las consultas de [bot/README.md](bot/README.md) |
| Base (`supabase/`) | `bash supabase/tests/run_tests.sh` (Postgres desechable en Docker) |
| Todo junto | `cd collector && npm run test:integration` |

La CI (`ci.yml`) corre en los PR y en los envíos a `main`. La comprobación manual del dashboard se complementa con `npm run test:ui` (ver [Pruebas de navegador](#pruebas-de-navegador)). Un PR con la CI en rojo no se revisa.

Para comprobar la sintaxis del JS del dashboard: `node --check dashboard/app.js`.

**Calidad del código** (en la raíz, una vez `npm ci`): `npm run lint` (ESLint: errores comunes) y `npm run format` (Prettier: formato uniforme; `npm run format:check` solo revisa) y `npm run typecheck` (TypeScript revisa los tipos del JS del dashboard, sin compilarlo; en un caso dudoso, anotar con JSDoc). Las pruebas del colector exigen una **cobertura mínima** (80 % de líneas y de ramas, 90 % de funciones: `npm run test:coverage` en `collector/`); si un cambio baja de ahí, el chequeo "Colector" falla y no se puede mezclar en main. Los cálculos del dashboard (fórmula de Mejor jugador, regresiones, alineación, "Con el balón", temporadas) viven en `dashboard/calc.js`, sin DOM, y se prueban con datos inventados (`dashboard/test/`, `npm run test:dashboard`, cobertura mínima 95 % de líneas y funciones y 75 % de ramas). `golden-best.json` guarda los puntajes de Mejor jugador con esos datos: si la fórmula cambia a propósito (y aprobada), se regenera con `UPDATE_GOLDEN=1 npm run test:dashboard`; si cambia sin querer, la prueba falla. La CI corre además `npm run test:scripts`, `node .github/scripts/check-metrics.mjs` y `npm audit` (dependencias con vulnerabilidades altas o críticas). CodeQL analiza el código en su propio flujo.

## 4. Reglas del proyecto

Esta es la fuente de las reglas para aportar, con o sin agentes. `CLAUDE.md` agrega el contexto y el trato con el dueño, y `docs/decision-log.md` guarda el porqué.

### Datos

- **Los datos de EA se guardan y se muestran tal cual.** No se "corrigen" ni se ajustan. Lo especial (partido abandonado, entró tarde, dato parcial) se señala con etiquetas, sin tocar el número.
- **Lo experimental lleva `*`.** Los datos que salen de los contadores sin documentar de EA (`match_event_aggregate`) son aproximaciones: se marcan con `*` en la etiqueta y con `exp: true` en el código. Se pueden usar en comparaciones, gráficas y la fórmula, sin contarlos a la mitad.
- **Lo medido se calcula en vivo.** En el código solo van parámetros decididos (pesos, topes, mínimos), nunca cifras medidas. Los textos tampoco citan cifras medidas fijas.
- **Verificar antes de afirmar.** Un dato nuevo se contrasta con los datos oficiales o con el juego antes de usarlo. La investigación de la comunidad es útil, pero no es EA: si algo no está confirmado, se dice ("sin confirmar").
- **La fórmula de "Mejor jugador" no se cambia sin el visto bueno del dueño.** Criterios, pesos y mínimos son decisiones del equipo. Si propones un cambio, incluye una simulación con los datos reales (cómo cambian los puntajes y los puestos). Un dato o criterio solo se propone cambiar si cumple la [regla de evidencia](tools/evaluate-formula/README.md#3-decidir-si-algo-cambia-la-regla-de-evidencia). Lo que no la cumple queda como pista.

### Dashboard

- **Un club nunca menciona al otro.** Fuera del selector de club, ningún texto, Novedad ni comentario del código nombra a otro club ni a jugadores de un club concreto.
- **Textos para el equipo, en español** y sin códigos de EA. Los términos técnicos en inglés van traducidos entre paréntesis. Se dice "posición", no "rol", y las fechas van en hora de Colombia.
- **Al tocar una sección,** revisa también su diseño, lo repetido, el largo de los textos y los desplegables.
- **Colores:** nunca dos colores parecidos en una gráfica. Usa `personColor()` o la paleta validada (`--s1`…`--s5`, `--pa`/`--pb`); no inventes tonos. Del sexto color en adelante, gris. Siempre texto o leyenda además del color.
- **Sin dependencias:** HTML, CSS y JS sin compilar ni librerías externas.
- **CSP:** `index.html` solo deja cargar código propio, conectarse a Supabase y mostrar imágenes de Supabase y de EA. Si necesitas otro origen, agrégalo ahí y explícalo en el PR.
- **Acciones de GitHub:** el repo solo permite acciones oficiales de GitHub (`actions/*` y `github/*`, como `github/codeql-action`); una de terceros no va a correr.
- **Novedades:** todo cambio visible agrega una entrada arriba en `dashboard/changelog.js`, con la versión siguiente (ver "Versiones") y la fecha de Colombia (UTC−5). Describe qué cambia, sin atribuirlo a personas. Una versión solo técnica lleva `internal: true` y no se muestra; si mezcla las dos cosas, en `changes` va solo lo que nota el equipo.

### Versiones

Se usa **versionado semántico** ([SemVer 2.0.0](https://semver.org/lang/es/)): `MAYOR.MENOR.PARCHE`.

| Mientras dure la beta (`0.y.z`) | Sube | Ejemplo |
|---|---|---|
| Función o sección nueva; cambio de la fórmula de "Mejor jugador"; cambio en qué datos se muestran o cómo se calculan | **MENOR** (`0.55.3` → `0.56.0`) | Una gráfica nueva, un criterio nuevo |
| Arreglo, corrección, texto, nombre, diseño o rendimiento | **PARCHE** (`0.55.3` → `0.55.4`) | Un dato mal mostrado, un texto más claro |

- La **1.0.0** marca el fin de la beta: la fórmula queda congelada. Desde ahí, **MAYOR** sube con un cambio de la fórmula o con algo que se quita; MENOR, con una función nueva; PARCHE, con un arreglo.
- Si un PR mezcla los dos tipos, manda el mayor (MENOR).
- Una sola entrada en Novedades por versión publicada. Si dos PR se publican juntos, se agrupan.
- **El bot tiene su propia versión**, aparte de esta y con las mismas reglas: la primera entrada de `bot/novedades.js`, igual en `bot/package.json` (`cd bot && npm version X.Y.Z --no-git-tag-version`). Sube cuando cambia su código, sin etiqueta ni *Release*. Al encenderse con una versión nueva, publica los cambios en un grupo; con `internal: true` no se publican.
- **Una sola versión para el dashboard, el colector y la base**, que se publican juntos desde `main`. La actual es la primera entrada de `dashboard/changelog.js`; `collector/package.json` debe decir lo mismo (`cd collector && npm version X.Y.Z --no-git-tag-version`).
- **La CI lo revisa** (`.github/scripts/check-version.mjs`): falla si las dos versiones no coinciden, si el formato no es X.Y.Z o si el PR cambia `dashboard/`, `collector/src/` o una migración sin subir la versión. Los cambios solo de documentación, pruebas o CI no necesitan versión. Qué parte subir (MENOR o PARCHE) lo decide quien revisa.
- **Publicar:** después del merge, el dueño crea la etiqueta `vX.Y.Z` en el commit de `main` (`git tag -a vX.Y.Z -m "…" && git push origin vX.Y.Z`). `release.yml` publica sola la *Release* de GitHub con las notas de Novedades (como *pre-release* mientras empiece con 0). Las etiquetas `v*` están protegidas: solo el administrador las crea, mueve o borra.
- Las migraciones de la base tienen su propia numeración (001, 002…): es el orden de los cambios del esquema, no una versión. Si una versión trae una migración, sus notas lo dicen.
- Las versiones viejas (v1.0–v2.62) se renumeraron el 2026-12-01; cada entrada guarda su número anterior en `formerly`, que es el que usan los commits y `docs/decision-log-archive.md`.
- **Texto de EA como texto:** nunca insertes datos de EA como HTML (usa `el()` de `dashboard/ui.js`).

### Base de datos

- **Migración nueva = archivo nuevo** en `supabase/migrations/` con el número siguiente. Nunca edites una migración ya aplicada.
- Agrega sus pruebas en `supabase/tests/01_schema_test.sql`.
- **Permisos explícitos:** cada tabla o vista nueva necesita RLS y su `grant` para `anon` si el dashboard la lee. `match_raw` nunca se expone.
- **Funciones usadas por fila en vistas grandes**: SQL simple, sin `SET` ni subconsultas, para que Postgres las pueda expandir (ver migración 028). Por eso el aviso `function_search_path_mutable` sobre `event_sum` y `filtered_player_matches` es esperado.
- **Huellas publicadas.** Si una migración cambia la RPC del workflow y de la auditoría, aplica el esquema antes de ejecutar el workflow actualizado. El procedimiento de transición y reversión de la 041 está en [Huellas](docs/fingerprints.md#3-despliegue).
- **Las migraciones las aplica el dueño** después del merge (en el SQL Editor de Supabase o con el plugin de Supabase de Claude). Indícalo en el PR.
- **Funciones nuevas del colector.** Agrupa los cambios de base de cada función en un solo archivo y una sola transacción siempre que sea posible. Si requiere varios archivos, el código queda apagado hasta que `schema_features()` confirme que están todas sus piezas. Agrega su clave en la última migración de la función.
- **Despliegue.** Pausa el colector con `gh workflow disable "Colector"`, espera a que terminen las ejecuciones en curso y aplica las migraciones. Desde `collector/`, con `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` en el entorno, ejecuta `npm run check-schema`. Solo con código de salida 0, reactiva con `gh workflow enable "Colector"`. La comprobación también es obligatoria al reactivar el colector después de una recuperación o reversión.
- **Plugin (conector) de Supabase de Claude** (decidido por el dueño el 2026-12-02): tiene acceso total a la base real; se trata como la clave de administrador.
  - **Sí:** consultas de solo lectura para análisis, revisiones de seguridad y rendimiento (*advisors*), registros (*logs*) y buscar en la documentación.
  - **Escritura solo con migraciones ya aprobadas:** el archivo está en `main` (tarea y PR) antes de aplicarlo; nunca SQL que escriba fuera de una migración.
  - **Nunca:** crear proyectos ni *branches* (cuestan dinero: regla de costo cero), aceptar costos, pausar o restaurar el proyecto, desplegar *edge functions* ni borrar datos.

### Seguridad y privacidad

- **El repo es público.** Nunca subas claves, tokens, contraseñas, archivos `.env`, respaldos sin cifrar ni datos de terceros (gamertags o IDs de jugadores de otros clubes). Los *fixtures* de prueba se anonimizan con `collector/scripts/anonymize.ts`. Las issues tampoco llevan nombres de jugadores ni ajustes de seguridad pendientes.
- **Los secretos viven en el entorno `produccion`**, que solo los entrega a workflows que corren en `main`. Un workflow en otra rama o en un PR no los recibe: es a propósito.
- Los cambios en `.github/workflows/` se revisan con más cuidado: corren en GitHub con permisos sobre el repo.
- **La CI revisa cada PR** (`.github/scripts/check-code.mjs`): falla si el código trae nombres o IDs de jugadores escritos a mano, comparaciones con un ID fijo (`person_id === 9`) o dependencias nuevas. Si tu cambio lo necesita de verdad, explícalo en el PR.
- **Los datos se verifican contra EA a diario** (migración 030): cualquier diferencia entre lo guardado y el JSON original de EA aparece en el dashboard ("¿Los datos son confiables?") y en un aviso al dueño.

### Detalles prácticos

- En Windows, si haces reemplazos con tildes por script, usa **Node**, no PowerShell 5.1 (lee los `.ps1` como Windows-1252 y rompe las tildes).
- Los **commits, los títulos y descripciones de PR y los nombres de archivos y ramas van en inglés**. Los commits, en imperativo: "Add the goals chart", "Fix the rival division". Los anteriores al 2026-12-22 están en español.
- **El README, esta guía y la arquitectura están en inglés y español** (`archivo.md` y `archivo.es.md`). Actualiza los dos en el mismo PR; la CI compara su estructura. Los demás documentos van en español.

## 5. Preguntas

Abre un *issue* o pregúntale al dueño del repo antes de empezar algo grande: así no se pierde trabajo en algo que ya se decidió de otra forma.

### Pruebas de navegador

En la raíz, ejecuta `npm ci --ignore-scripts`, `npx playwright install --with-deps chromium --only-shell` y `npm run test:ui`. La prueba sirve el tablero en 127.0.0.1:8786 y simula dos clubes sin partidos. Comprueba la navegación a 375 y 1280 px. El tiempo hasta detectar la cabecera es orientativo y excluye la latencia de Supabase.
