# Cómo aportar

Gracias por ayudar. Este repo guarda y muestra las estadísticas de nuestros clubes de Clubes (Pro Clubs) de EA SPORTS FC. Lo usa todo el equipo, así que cada cambio pasa por revisión antes de publicarse.

Antes de empezar, lee:

- [README.md](README.md): qué es y cómo está armado.
- [docs/arquitectura.md](docs/arquitectura.md): colector, base, dashboard y seguridad.
- [CLAUDE.md](CLAUDE.md): todas las decisiones tomadas, con su porqué. Si algo parece raro en el código, casi seguro está explicado ahí.

## 0. Qué hay para hacer

El [tablero público](https://github.com/users/PinedaS/projects/1) tiene las tareas pendientes, los errores reportados y las ideas, en cuatro columnas: Pendiente, En curso, En revisión y Hecho. Antes de empezar algo, mira si ya hay una issue; si no, ábrela con su plantilla ("Reportar un error" o "Idea o mejora") y comenta que la vas a tomar.

## 1. Cómo se trabaja

Se usa **GitHub Flow**: una sola rama permanente, `main`, siempre lista para publicar, y una rama corta por cada tarea, que entra por *pull request* y se borra al terminar. No se usa Git Flow (`develop`, `release/*`, `hotfix/*`): aquí hay un solo dashboard, que se publica en cada merge, y las versiones se marcan con etiquetas (`vX.Y.Z`), no con ramas.

```mermaid
flowchart LR
  T["Tarea<br/>(issue #N)"] --> B["Rama<br/>tarea-N-tema"] --> PR["Pull request<br/>Closes #N"] --> CI["CI en verde"] --> R["Aprobación<br/>del dueño"] --> M["Squash merge<br/>a main"] --> P["Se publica solo<br/>(dashboard)"]
```

1. **Crea una rama** desde `main` con el nombre **`tarea-<N>-<tema>`**: el número de la tarea y dos o tres palabras en minúscula, separadas por guiones. Por ejemplo `tarea-21-grafica-goles-por-semana` o `tarea-34-arreglo-division-rival`. Si no eres colaborador, haz un *fork* (copia) y crea la rama ahí.
2. **Haz tus cambios** y pruébalos (sección 3).
3. **Abre un *pull request* (PR)** a `main` y completa la plantilla.
4. **Espera la revisión.** `main` está protegida: nada entra sin un PR aprobado por el dueño del repo (`CODEOWNERS`), y no se permite borrar `main` ni reescribir su historia (*force push*).
5. Al hacer *merge* (con la CI en verde, que es obligatoria), el dashboard se publica solo en unos segundos.

**Cómo se hace el merge:** siempre *squash* (GitHub junta todos los commits del PR en uno solo en `main`, con el título del PR); el repo no permite otro tipo. La rama se borra sola después. Así el historial de `main` queda con un commit por PR, fácil de leer y de revertir. Dentro de tu rama puedes hacer los commits que quieras.

Un PR = un tema. Si arreglas dos cosas distintas, mejor dos PR.

**Todo PR cierra una tarea del tablero, sin excepciones** (salvo los de Dependabot, que la CI exime sola): escribe "Closes #N" en la descripción (en inglés: GitHub solo reconoce *Closes*, *Fixes* o *Resolves*; "Cierra #N" no vincula la tarea). Si la tarea no existe, ábrela primero, también para un texto o un arreglo pequeño: así no hay que decidir caso por caso. La CI lo verifica ("Tarea del PR") y la tarea pasa sola a "En revisión" al abrir el PR y a "Hecho" al hacer merge.

**La regla es para todos, también para el dueño del repo:** nadie sube cambios directo a `main`. El dueño solo puede hacer merge de su propio PR sin una segunda aprobación (nadie puede aprobar su propio PR), y siempre con la CI en verde.

### Colaboración entre Claude Code y Codex

- **Misma tarea, por turnos.** Mantén la misma rama y el mismo directorio de trabajo si el relevo incluye cambios sin commit. Solo un agente escribe a la vez. Al retomar, comprueba la rama, el commit actual, el estado de Git y las diferencias preparadas y sin preparar. Conserva los cambios existentes. Si continúas en otro directorio, comprueba qué cambios quedaron en el punto de control autorizado.
- **Tareas en paralelo.** Usa una rama y un directorio de trabajo (`git worktree`) independientes por tarea, dentro de WSL. Coordina los cambios que coincidan en la fórmula, Novedades, la versión del colector o la numeración de migraciones. Ejecuta las pruebas SQL y de integración por turnos cuando se use el mismo Docker: los scripts comparten nombres fijos de recursos y la integración usa un puerto fijo.
- **Integración.** Mantén el flujo de la sección 1: tarea, rama, PR, CI, revisión y *squash merge*. Pide autorización antes de crear o actualizar tareas remotas, hacer commits, subir cambios o abrir un PR.

#### Traspaso local persistente

Guarda un Markdown por tarea en `~/.local/state/proclubs-stats/handoff/`, fuera del repositorio y de los worktrees. Usa `issue-123.md` para una Issue y `tmp-integrar-agentes.md` para una tarea sin Issue. Acuerda un identificador temporal único y sigue usando ese registro mientras no haya número. Cuando se asigne una Issue, el agente con el turno pasa el contenido al identificador definitivo e indica de cuál viene.

Actualiza al iniciar la tarea, al cerrar un bloque relevante, al completar pruebas importantes o al encontrar un bloqueo. Al retomar, lee el registro y comprueba el worktree indicado con `git status --short --branch`, `git diff` y `git diff --cached`. Si hay diferencias con el registro, prevalecen Git y los archivos actuales. Guarda resúmenes y rutas de archivos, sin credenciales, contenido de `.env`, datos personales, información sensible ni diffs completos.

El bloque siguiente usa las utilidades de Bash en Ubuntu. Copia la función en la sesión, ejecútala desde el worktree de la tarea y pasa por entrada estándar el registro completo. Usa `Codex` o `Claude Code` como agente. Si el sandbox restringe la escritura fuera del repositorio, solicita aprobación.

```bash
guardar_traspaso() (
  local id=${1-} agente=${2-} dir="$HOME/.local/state/proclubs-stats/handoff"
  local raiz rama head fecha temporal=''
  [[ $id =~ ^(issue-[1-9][0-9]*|tmp-[a-z0-9]+(-[a-z0-9]+)*)$ ]] || return 2
  [[ $agente == Codex || $agente == "Claude Code" ]] || return 2
  raiz=$(git rev-parse --show-toplevel) || return
  rama=$(git symbolic-ref --quiet --short HEAD) || rama='HEAD separado'
  head=$(git rev-parse --verify HEAD) || return
  umask 077
  mkdir -p -- "$dir" || return
  if [[ -L $dir || ! -O $dir || $(stat -c %a -- "$dir") != 700 ]]; then
    printf 'El directorio de traspaso debe ser propio y tener permisos 0700.\n' >&2
    return 1
  fi

  # Bloqueo breve sobre el directorio, común a todos los worktrees.
  exec 9<"$dir" || return
  flock -n 9 || { printf 'Otro agente está guardando un traspaso. Reintenta.\n' >&2; return 1; }
  trap '[[ -z $temporal ]] || rm -f -- "$temporal"' EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
  temporal=$(mktemp -- "$dir/.$id.XXXXXX") || return
  fecha=$(date -u +%FT%TZ) || return
  {
    printf '# %s\n\n- Agente: %s\n- Actualizado (UTC): %s\n' "$id" "$agente" "$fecha" &&
    printf '%s\n' "- Rama: $rama" "- HEAD: $head" "- Directorio de trabajo: $raiz" '' &&
    cat
  } >"$temporal" || return
  mv -fT -- "$temporal" "$dir/$id.md" || return
  temporal=''
)

guardar_traspaso tmp-integrar-agentes Codex <<'EOF'
- Objetivo: …
- Estado de implementación: …
- Cambios locales sin commit: …
- Decisiones y justificación: …
- Pruebas y resultados: …
- Bloqueos y pendientes: …
- Siguiente paso: …
EOF
```

Para leer el registro, abre el Markdown correspondiente en `~/.local/state/proclubs-stats/handoff/`. La función crea archivos con permisos `0600` y los reemplaza de forma atómica en el mismo directorio. Mientras se escribe, cualquier lector sigue viendo el registro anterior. Si una escritura encuentra el bloqueo ocupado, reintenta después de verificar que sigues teniendo el turno. El bloqueo protege el guardado, y el turno protege el trabajo. Una terminación forzada puede dejar un temporal oculto con permisos privados. El archivo que se usa para el relevo es el Markdown final.

Para el resumen público, usa la tarea o el PR con aprobación del dueño y conserva las reglas de privacidad de este documento.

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
| Base (`supabase/`) | `bash supabase/tests/run_tests.sh` (Postgres desechable en Docker) |
| Todo junto | `cd collector && npm run test:integration` |

La CI (`ci.yml`) corre todo esto en cada PR. Un PR con la CI en rojo no se revisa.

Para comprobar la sintaxis del JS del dashboard: `node --check dashboard/app.js`.

**Calidad del código** (en la raíz, una vez `npm ci`): `npm run lint` (ESLint: errores comunes) y `npm run format` (Prettier: formato uniforme; `npm run format:check` solo revisa) y `npm run typecheck` (TypeScript revisa los tipos del JS del dashboard, sin compilarlo; en un caso dudoso, anotar con JSDoc). Las pruebas del colector exigen una **cobertura mínima** (80 % de líneas y de ramas, 90 % de funciones: `npm run test:coverage` en `collector/`); si un cambio baja de ahí, el chequeo "Colector" falla y no se puede mezclar en main. Los cálculos del dashboard (fórmula de Mejor jugador, regresiones, alineación, "Con el balón", temporadas) viven en `dashboard/calc.js`, sin DOM, y se prueban con datos inventados (`dashboard/test/`, `npm run test:dashboard`, cobertura mínima 95 % de líneas y funciones y 75 % de ramas). `golden-best.json` guarda los puntajes de Mejor jugador con esos datos: si la fórmula cambia a propósito (y aprobada), se regenera con `UPDATE_GOLDEN=1 npm run test:dashboard`; si cambia sin querer, la prueba falla. La CI corre además **CodeQL** (seguridad) y `npm audit` (dependencias con vulnerabilidades altas o críticas).

## 4. Reglas del proyecto

Estas reglas salen de decisiones del equipo; el detalle está en `CLAUDE.md`.

### Datos

- **Los datos de EA se guardan y se muestran tal cual.** No se "corrigen" ni se ajustan. Lo especial (partido abandonado, entró tarde, dato parcial) se señala con etiquetas, sin tocar el número.
- **Lo experimental lleva `*`.** Los datos que salen de los contadores sin documentar de EA (`match_event_aggregate`) son aproximaciones: se marcan con `*` en la etiqueta y con `exp: true` en el código.
- **Verificar antes de afirmar.** Un dato nuevo se contrasta con los datos oficiales o con el juego antes de usarlo. La investigación de la comunidad es útil, pero no es EA: si algo no está confirmado, se dice ("sin confirmar").
- **La fórmula de "Mejor jugador" no se cambia sin el visto bueno del dueño.** Criterios, pesos y mínimos son decisiones del equipo. Si propones un cambio, incluye una simulación con los datos reales (cómo cambian los puntajes y los puestos).

### Dashboard

- **Un club nunca menciona al otro.** Fuera del selector de club, ningún texto, Novedad ni comentario del código nombra a otro club ni a jugadores de un club concreto.
- **Textos para el equipo, en español** y sin códigos de EA. Los términos técnicos en inglés van traducidos entre paréntesis.
- **Colores:** nunca dos colores parecidos en una gráfica. Usa `personColor()` o la paleta validada (`--s1`…`--s5`, `--pa`/`--pb`); no inventes tonos. Siempre texto o leyenda además del color.
- **Sin dependencias:** HTML, CSS y JS sin compilar ni librerías externas.
- **CSP:** `index.html` solo deja cargar código propio, conectarse a Supabase y mostrar imágenes de Supabase y de EA. Si necesitas otro origen, agrégalo ahí y explícalo en el PR.
- **Acciones de GitHub:** el repo solo permite acciones oficiales de GitHub (`actions/*`); una de terceros no va a correr.
- **Novedades:** todo cambio visible agrega una entrada arriba en `dashboard/changelog.js`, con la versión siguiente (ver "Versiones") y la fecha de Colombia (UTC−5). Describe qué cambia, sin atribuirlo a personas.

### Versiones

Se usa **versionado semántico** ([SemVer 2.0.0](https://semver.org/lang/es/)): `MAYOR.MENOR.PARCHE`.

| Mientras dure la beta (`0.y.z`) | Sube | Ejemplo |
|---|---|---|
| Función o sección nueva; cambio de la fórmula de "Mejor jugador"; cambio en qué datos se muestran o cómo se calculan | **MENOR** (`0.55.3` → `0.56.0`) | Una gráfica nueva, un criterio nuevo |
| Arreglo, corrección, texto, nombre, diseño o rendimiento | **PARCHE** (`0.55.3` → `0.55.4`) | Un dato mal mostrado, un texto más claro |

- La **1.0.0** marca el fin de la beta: la fórmula queda congelada. Desde ahí, **MAYOR** sube con un cambio de la fórmula o con algo que se quita; MENOR, con una función nueva; PARCHE, con un arreglo.
- Si un PR mezcla los dos tipos, manda el mayor (MENOR).
- Una sola entrada en Novedades por versión publicada. Si dos PR se publican juntos, se agrupan.
- **Una sola versión para todo el proyecto** (dashboard, colector y base se publican juntos desde `main`). La actual es la primera entrada de `dashboard/changelog.js`; `collector/package.json` debe decir lo mismo (`cd collector && npm version X.Y.Z --no-git-tag-version`).
- **La CI lo revisa** (`.github/scripts/check-version.mjs`): falla si las dos versiones no coinciden, si el formato no es X.Y.Z o si el PR cambia `dashboard/`, `collector/src/` o una migración sin subir la versión. Los cambios solo de documentación, pruebas o CI no necesitan versión. Qué parte subir (MENOR o PARCHE) lo decide quien revisa.
- **Publicar:** después del merge, el dueño crea la etiqueta `vX.Y.Z` en el commit de `main` (`git tag -a vX.Y.Z -m "…" && git push origin vX.Y.Z`). `release.yml` publica sola la *Release* de GitHub con las notas de Novedades (como *pre-release* mientras empiece con 0). Las etiquetas `v*` están protegidas: solo el administrador las crea, mueve o borra.
- Las migraciones de la base tienen su propia numeración (001, 002…): es el orden de los cambios del esquema, no una versión. Si una versión trae una migración, sus notas lo dicen.
- Las versiones viejas (v1.0–v2.62) se renumeraron el 2026-12-01; cada entrada guarda su número anterior en `formerly`, que es el que usan los commits y `CLAUDE.md` hasta esa fecha.
- **Texto de EA como texto:** nunca insertes datos de EA como HTML (usa `el()` en `app.js`).

### Base de datos

- **Migración nueva = archivo nuevo** en `supabase/migrations/` con el número siguiente. Nunca edites una migración ya aplicada.
- Agrega sus pruebas en `supabase/tests/01_schema_test.sql`.
- **Permisos explícitos:** cada tabla o vista nueva necesita RLS y su `grant` para `anon` si el dashboard la lee. `match_raw` nunca se expone.
- **Funciones usadas por fila en vistas grandes**: SQL simple, sin `SET` ni subconsultas, para que Postgres las pueda expandir (ver migración 028).
- **Las migraciones las aplica el dueño** después del merge (en el SQL Editor de Supabase o con el plugin de Supabase de Claude). Indícalo en el PR.
- **Plugin (conector) de Supabase de Claude** (decidido por el dueño el 2026-12-02): tiene acceso total a la base real; se trata como la clave de administrador.
  - **Sí:** consultas de solo lectura para análisis, revisiones de seguridad y rendimiento (*advisors*), registros (*logs*) y buscar en la documentación.
  - **Escritura solo con migraciones ya aprobadas:** el archivo está en `main` (tarea y PR) antes de aplicarlo; nunca SQL que escriba fuera de una migración.
  - **Nunca:** crear proyectos ni *branches* (cuestan dinero: regla de costo cero), aceptar costos, pausar o restaurar el proyecto, desplegar *edge functions* ni borrar datos.

### Seguridad y privacidad

- **El repo es público.** Nunca subas claves, tokens, contraseñas, archivos `.env`, respaldos sin cifrar ni datos de terceros (gamertags o IDs de jugadores de otros clubes). Los *fixtures* de prueba se anonimizan con `collector/scripts/anonymize.ts`.
- **Los secretos viven en el entorno `produccion`**, que solo los entrega a workflows que corren en `main`. Un workflow en otra rama o en un PR no los recibe: es a propósito.
- Los cambios en `.github/workflows/` se revisan con más cuidado: corren en GitHub con permisos sobre el repo.
- **La CI revisa cada PR** (`.github/scripts/check-code.mjs`): falla si el código trae nombres o IDs de jugadores escritos a mano, comparaciones con un ID fijo (`person_id === 9`) o dependencias nuevas. Si tu cambio lo necesita de verdad, explícalo en el PR.
- **Los datos se verifican contra EA a diario** (migración 030): cualquier diferencia entre lo guardado y el JSON original de EA aparece en el dashboard ("¿Los datos son confiables?") y en un aviso al dueño.

### Detalles prácticos

- En Windows, si haces reemplazos con tildes por script, usa **Node**, no PowerShell 5.1 (lee los `.ps1` como Windows-1252 y rompe las tildes).
- Los commits, en español y en presente: "Agrega la gráfica de…", "Corrige la división de…".

## 5. Preguntas

Abre un *issue* o pregúntale al dueño del repo antes de empezar algo grande: así no se pierde trabajo en algo que ya se decidió de otra forma.
