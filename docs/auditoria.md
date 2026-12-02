# Cómo auditar los datos del dashboard

Esta guía es para cualquier persona del equipo que quiera comprobar, **por su cuenta y sin depender de nadie**, que lo que muestra el dashboard es lo que mandó EA.

Hay cuatro formas, de la más simple a la más completa. Las dos primeras no necesitan instalar nada.

## Resumen

| Forma | Qué comprueba | Depende de | Necesitas |
|---|---|---|---|
| 1. Compararlo con la web de EA | Los últimos partidos, dato por dato | Nadie: EA es la fuente | Un navegador |
| 2. El panel "Verificar los datos" | Que lo guardado coincide con el JSON original de EA, y los totales de EA de cada jugador | El colector, que guardó ese JSON | Un navegador |
| 3. El script de auditoría | Los últimos partidos contra EA en vivo, **y** que ningún partido viejo cambió | Nadie | Node.js 22 y git |
| 4. Leer el código | Cómo se calcula cada número y la fórmula del mejor jugador | Nadie | Un navegador |

## 1. Compararlo con la web de EA

1. Abre https://proclubs.ea.com, busca el club y entra a sus partidos.
2. Abre el mismo partido en el dashboard (pestaña **Partidos**, toca el partido y luego a un jugador).
3. Compara marcador, goles, asistencias, calificación, tiros, pases y entradas.

**Límite:** EA solo muestra los últimos 10 partidos de cada tipo (liga, play-off y amistoso). Los más viejos ya no se pueden comparar así; para esos están las huellas (forma 3).

## 2. El panel "Verificar los datos"

Al pie de cualquier página del dashboard: **"verificar los datos"**.

- **"¿Los datos son confiables?"** vuelve a leer cada dato del JSON original que mandó EA y lo compara con lo que muestra el dashboard. Si alguien hubiera cambiado un número, aparece en una tabla con el valor guardado y el de EA. Lo puedes correr cuando quieras, y también corre solo todos los días.
- **"Verificación EA vs. capturado"** compara los totales que EA lleva de cada jugador (partidos, goles, asistencias, MVP) con los partidos guardados.

**Límite:** el JSON original lo guardó el colector del proyecto. Si alguien con la clave secreta de la base cambiara a la vez el JSON y las tablas, este panel no lo vería. Las formas 1 y 3 sí.

## 3. El script de auditoría (la más completa)

Corre en tu PC, **no necesita ninguna clave** y no depende del colector ni del dueño del repo. Hace dos cosas:

1. **EA en vivo:** pide a EA, directamente, los últimos partidos de cada club y compara cada dato de cada jugador con lo que muestra el dashboard (marcador, resultado, posición, calificación, goles, asistencias, tiros, pases, entradas, MVP, rojas, atajadas, goles recibidos y minutos).
2. **Huellas:** cada día se publica la **huella** (SHA-256) del JSON original de cada partido nuevo en la rama [`huellas`](https://github.com/PinedaS/proclubs-stats/tree/huellas) del repo. Esa rama no se puede borrar ni reescribir, y una huella publicada no se cambia nunca. El script calcula la huella de hoy de cada partido y la compara con la publicada: si el JSON de un partido viejo cambió, aunque ya no esté en la web de EA, aparece.

### Cómo correrlo

Necesitas [Node.js 22](https://nodejs.org) y [git](https://git-scm.com). En Windows, mejor dentro de WSL (Ubuntu).

```bash
git clone https://github.com/PinedaS/proclubs-stats.git
cd proclubs-stats/collector
npm ci
npm run auditar
```

Tarda menos de un minuto. Si todo cuadra, termina con:

```
✔ Todo coincide con EA y con las huellas publicadas.
```

Si algo no cuadra, lista cada diferencia (partido, jugador, dato, valor en la base y valor según EA) y termina con error.

**Notas que no son errores:**
- *"todavía no capturado"*: un partido de hace menos de 45 minutos; el colector captura cada 15.
- *"EA no lo encontró por nombre"* o *"EA lo identifica ahora como…"*: pasa con los clubes de un juego anterior (EA cambia los IDs cada año).

### Antes de correrlo

Estás ejecutando código del repo en tu PC. Si quieres estar seguro de qué hace, léelo antes: es un solo archivo, [`collector/scripts/auditar.ts`](../collector/scripts/auditar.ts). Solo lee de EA y de la base (con la misma clave pública del dashboard); no escribe nada en ninguna parte.

## 4. Leer el código

Todo el proyecto es público: https://github.com/PinedaS/proclubs-stats

- **Cómo se calcula el mejor jugador:** `computeBest` y `bestIndices` en [`dashboard/app.js`](../dashboard/app.js). La pestaña "Mejor jugador" muestra además el desglose de cada criterio.
- **Qué se guarda de cada partido:** [`collector/src/transform.ts`](../collector/src/transform.ts).
- **El chequeo contra el JSON de EA:** [`supabase/migrations/20261201000030_integrity_check.sql`](../supabase/migrations/20261201000030_integrity_check.sql).
- **Historial:** cada cambio queda en git con su autor y fecha, y cada versión tiene su [Release](https://github.com/PinedaS/proclubs-stats/releases) con sus notas.
- **Ejecuciones:** en [Actions](https://github.com/PinedaS/proclubs-stats/actions) se ve cada captura del colector, cada chequeo de integridad y cada publicación de huellas.

## Qué no se puede auditar (y por qué)

- **Los partidos que el colector no alcanzó a capturar.** EA solo guarda los últimos 10 de cada tipo; uno que salga de esa ventana sin guardarse se pierde. Los totales de EA de cada jugador (forma 2) muestran si falta alguno.
- **El JSON original completo.** No se publica porque trae nombres e IDs de jugadores de otros clubes. Por eso se publican sus huellas, que permiten comprobar que no cambió sin revelar su contenido.
