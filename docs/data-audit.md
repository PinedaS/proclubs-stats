# Cómo auditar los datos del dashboard

Esta guía es para cualquier persona del equipo que quiera comprobar, **por su cuenta y sin depender de nadie**, que lo que muestra el dashboard es lo que mandó EA.

Hay cuatro formas, de la más simple a la más completa. Las dos primeras no necesitan instalar nada.

## Resumen

| Forma | Qué comprueba | Depende de | Necesitas |
|---|---|---|---|
| 1. Compararlo con la web de EA | Los últimos partidos, dato por dato | Nadie: EA es la fuente | Un navegador |
| 2. El panel "Verificar los datos" | Que lo guardado coincide con el JSON original de EA, y los totales de EA de cada jugador | El colector, que guardó ese JSON | Un navegador |
| 3. El script de auditoría | Los últimos partidos contra EA en vivo, **y** las huellas publicadas de los partidos guardados | Nadie | Node.js 22 y git |
| 4. Leer el código | Cómo se calcula cada número y la fórmula del mejor jugador | Nadie | Un navegador |

## 1. Compararlo con la web de EA

1. Abre https://proclubs.ea.com, busca el club y entra a sus partidos.
2. Abre el mismo partido en el dashboard (pestaña **Partidos**, toca el partido y luego a un jugador).
3. Compara marcador, goles, asistencias, calificación, tiros, pases y entradas.

**Límite:** EA solo muestra los últimos 10 partidos de cada tipo (liga, play-off y amistoso). Los más viejos ya no se pueden comparar así; para esos están las huellas (forma 3).

## 2. El panel "Verificar los datos"

Abre **Verificar los datos** al pie del dashboard.

- **Registros guardados frente al original de EA** compara los datos normalizados del partido con el JSON guardado. Si alguien hubiera cambiado uno de esos datos, aparece en una tabla con el valor guardado y el de EA. No revisa los datos que EA da aparte del partido: el nivel del rival, las divisiones y la media del Pro. Lo puedes correr cuando quieras, y también corre solo todos los días.
- **"Verificación EA vs. capturado"** compara los totales que EA lleva de cada jugador (partidos, goles, asistencias, MVP) con los partidos guardados.

**Límite:** el JSON original lo guardó el colector del proyecto. Si alguien con la clave secreta de la base cambiara a la vez el JSON y las tablas, este panel no lo vería. Las formas 1 y 3 sí.

## 3. El script de auditoría (la más completa)

Corre en tu PC, **no necesita ninguna clave** y no depende del colector ni del dueño del repo. Hace dos cosas:

1. **EA en vivo:** pide a EA, directamente, los últimos partidos de cada club y compara cada dato de cada jugador con lo que muestra el dashboard (marcador, resultado, posición, calificación, goles, asistencias, tiros, pases, entradas, MVP, rojas, atajadas, goles recibidos y minutos). Además compara el JSON que manda EA con el guardado mediante `contenido-v2`. Si v2 coincide y solo difiere el nombre de usuario, muestra una nota sin nombres.
2. **Huellas:** cada día se publica la **huella** (SHA-256) de cada partido nuevo en la rama [`huellas`](https://github.com/PinedaS/proclubs-stats/tree/huellas) del repo. Esa rama no se puede borrar ni reescribir, y una huella publicada no se cambia nunca. Hay cuatro:
   - la de **contenido-v2** (`huellas-contenido-v2.csv`), que excluye el nombre de usuario y detecta cambios en los datos del partido desde que se publicó su línea;
   - la de **contenido-v1** (`huellas-contenido-v1.csv`), que valida la transición a v2 y conserva la referencia de las conciliaciones anteriores. Las excepciones registradas y las discrepancias no resueltas se muestran aparte;
   - la del **JSON original completo** (`huellas.csv`): cambia sola cuando EA actualiza "hace N días" o el perfil de un club. Una diferencia ahí es una nota solo si está demostrado que cambiaron esos campos; si no, es un error. Las discrepancias históricas que no se pudieron demostrar se listan aparte, como "no resueltas";
   - la del **perfil** de los clubes (`huellas-perfil-v1.csv`): solo informativa. Avisa si un club cambió de nombre, equipación o escudo.

   Si falta la RPC de la migración 042 o falla una de sus páginas, la auditoría queda incompleta. Si falta el CSV v2, comprueba el historial de la rama: un primer arranque comprobado permite validar la transición con v1. Un archivo publicado que se perdió deja la auditoría incompleta.

   Cómo se calculan, qué campos se excluyen y por qué: [docs/fingerprints.md](fingerprints.md).

### Cómo correrlo

Necesitas [Node.js 22](https://nodejs.org) y [git](https://git-scm.com). En Windows, mejor dentro de WSL (Ubuntu).

```bash
git clone https://github.com/PinedaS/proclubs-stats.git
cd proclubs-stats/collector
npm ci
npm run auditar
```

El código de salida indica el resultado:

| Código | Resultado |
|---|---|
| 0 | **Auditoría satisfactoria.** Se comparó al menos un partido guardado con EA, tanto en tablas como por su huella de contenido. También se comprobaron las huellas obligatorias publicadas. Las discrepancias históricas registradas siguen apareciendo aparte. |
| 1 | **Discrepancia de integridad.** Se completaron las comprobaciones y se encontró una diferencia. La salida identifica el partido, el dato y los valores comparados. |
| 2 | **Auditoría incompleta.** Faltó evidencia o falló una comprobación obligatoria. Por ejemplo, GitHub devolvió HTTP 404 para el CSV de contenido, se perdió el CSV v2, falta la migración 042 o no se pudo comparar ningún partido guardado con EA. Si además hubo discrepancias de integridad, también se muestran. |

**Notas que no son errores:**
- *"todavía no capturado"* o *"falta normalizar el partido"*: el partido tiene menos de 45 minutos y aún faltan sus datos en las tablas. Si ya existe el crudo, se compara su huella. A partir de 45 minutos, la ausencia en las tablas se informa como discrepancia.
- Un HTTP 404 del CSV de perfil se informa como nota. Esa huella es informativa.
- *"EA no lo encontró por nombre"* o *"EA lo identifica ahora como…"*: pasa con los clubes de un juego anterior (EA cambia los IDs cada año).
- *"partido(s) con el JSON original cambiado solo en campos volátiles…"*: EA actualizó "hace N días", el perfil de un club o un nombre de usuario. La huella de contenido aplicable coincide.

### Antes de correrlo

Estás ejecutando código del repo en tu PC. Si quieres estar seguro de qué hace, léelo antes: es un solo archivo, [`collector/scripts/audit.ts`](../collector/scripts/audit.ts). Lee de EA, de GitHub y de la base, para la que usa la misma clave pública del dashboard. Muestra el informe en la terminal.

## 4. Leer el código

Todo el proyecto es público: https://github.com/PinedaS/proclubs-stats

- **Métricas del dashboard.** Los nombres visibles, orígenes, fórmulas y contrastes se reúnen en el [catálogo de métricas](metrics.md).
- **Cómo se calcula el mejor jugador:** `computeBest` y `bestIndices` en [`dashboard/calc.js`](../dashboard/calc.js). La pestaña "Mejor jugador" muestra además el desglose de cada criterio.
- **Qué se guarda de cada partido:** [`collector/src/transform.ts`](../collector/src/transform.ts).
- **El chequeo contra el JSON de EA:** [`supabase/migrations/20261201000030_integrity_check.sql`](../supabase/migrations/20261201000030_integrity_check.sql).
- **Historial:** cada cambio queda en git con su autor y fecha, y cada versión tiene su [Release](https://github.com/PinedaS/proclubs-stats/releases) con sus notas.
- **Ejecuciones:** en [Actions](https://github.com/PinedaS/proclubs-stats/actions) se ve cada captura del colector, cada chequeo de integridad y cada publicación de huellas.

## Qué no se puede auditar (y por qué)

- **Los partidos que el colector no alcanzó a capturar.** EA solo guarda los últimos 10 de cada tipo; uno que salga de esa ventana sin guardarse se pierde. Los totales de EA de cada jugador (forma 2) muestran si falta alguno.
- **El JSON original completo.** No se publica porque trae nombres e IDs de jugadores de otros clubes. Por eso se publican sus huellas, que permiten comprobar que no cambió sin revelar su contenido.
- **El perfil histórico de cada club dentro del JSON de un partido** (nombre, equipación, escudo). EA lo actualiza cuando el club lo cambia. El perfil queda fuera de la huella de contenido, y `perfil-v1` registra sus cambios como avisos. El chequeo SQL actual compara el ID del rival y aún no contrasta `matches.opponent_name` con la captura guardada.

### Propuesta independiente para comprobar el nombre del rival

En una futura migración, ampliar `integrity_mismatches` para comparar `matches.opponent_name` con `clubs.<id-rival>.details.name` del mismo `match_raw.payload`. Reutilizar la identificación del rival y reproducir la regla del colector: conservar el texto exacto cuando el valor es una cadena y usar NULL cuando falta o tiene otro tipo. La comparación debe distinguir NULL, cadena vacía y diferencias de texto.

Antes de incorporarla al reporte y su caché, medir las discrepancias existentes con una consulta de solo lectura. Probar coincidencia, nombre cambiado, cadena vacía, valor ausente o de otro tipo y recaptura con el perfil actualizado. Una discrepancia en el nombre indicaría que la fila normalizada difiere del crudo guardado. `perfil-v1` seguiría avisando sobre cambios del perfil entre capturas, con sus huellas ya publicadas. Esta propuesta queda fuera de la 037 y de las dos fases de la #103.
