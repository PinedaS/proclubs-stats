# Evaluar la fórmula del mejor jugador

Regla del dueño: **todo el algoritmo** (cada criterio, cada dato y sus pesos) se evalúa de forma constante, **cada 15 partidos nuevos de un club**. Se pueden agregar o quitar criterios y datos, o cambiar sus pesos, según lo que muestren las mediciones. **Nada se cambia sin la aprobación del dueño:** se mide, se simula y se le propone.

El workflow `Revisión de la fórmula` (`.github/workflows/revision-formula.yml`) cuenta los partidos a diario y abre una tarea cuando un club suma 15 desde su última revisión.

Todo usa solo la **clave pública** del dashboard. La salida lleva nombres de jugadores: es para mirarla en la terminal, **no para publicarla** (ni en tareas ni en PR).

## 1. Medir

```bash
node tools/evaluar-formula/datos.mjs /tmp/ev     # baja los datos a /tmp/ev/r50.json
node tools/evaluar-formula/medir.mjs /tmp/ev     # todas las mediciones
```

Qué mide (cada jugador contra sí mismo, con efecto fijo por persona; ± es el error típico, |t| ≥ 2 ≈ claro):

- Humanos propios y rivales, nivel del rival y media del Pro (también controlando el paso de las semanas).
- Ubicación por posición; defensa en cantidad frente a eficacia.
- Cada dato frente a los puntos del equipo y frente a la calificación.
- Calificación, G+A y MVP contados varias veces.
- Código 212 ("Amarra y la pierde"), MVP (¿es la mejor calificación del partido?) y "farmeo" amarrando el balón.
- Corrección por rival y por humanos, dato por dato.
- Costo de rotar de posición, dato por dato.
- ¿Amarrar el balón perjudica al equipo?, por jugador.
- "Defensa invisible" de cada medio.

## 2. Simular con la fórmula real

Copia del dashboard con la fórmula expuesta en la consola del navegador (no toca el repo):

```bash
rm -rf /tmp/simf && cp -r dashboard /tmp/simf
printf '\nwindow.__sim = { computeBest, SUB, BEST_CRITERIA, state, n, sum, has };\n' >> /tmp/simf/app.js
cd /tmp/simf && python3 -m http.server 8765 --bind 127.0.0.1
```

Abrir `http://127.0.0.1:8765/?club=<id>`, entrar a "Mejor jugador" y, en la consola:

```js
const S = window.__sim;
const ver = () => S.computeBest().rows.map((r, i) => `${i + 1}. ${r.p.person_name} ${r.total.toFixed(1)}`).join(' · ');
ver();                                                   // hoy
// Cambiar el peso de un criterio (y volver a dejarlo):
const c = S.BEST_CRITERIA.find((x) => x.key === 'rating'); c.weight = 15; ver(); c.weight = 25;
// Quitar un dato de un criterio:
const a = S.SUB.attack, copia = a.slice(); a.splice(a.findIndex((x) => /Regates/.test(x.label)), 1); ver(); a.length = 0; a.push(...copia);
// Agregar un dato a un criterio (ejemplo: pases por 90 en Ataque, peso 5):
S.SUB.attack.push({ label: 'prueba', w: 5, kind: 'p90', num: S.n('passes_made') }); ver(); S.SUB.attack.pop();
```

Ataque y defensa toman su peso del arquetipo (no de `weight`). Para variantes que tocan el código (escala de las notas, corrección por rival, rotación) se parchea la copia; los parches usados en la revisión del 2026-12-02 están descritos en `CLAUDE.md`.

## 3. Proponer

Al dueño, en simple: qué se midió, qué cambiaría en los puntajes de cada uno y la recomendación. Si un cambio favorece o perjudica al dueño, decirlo. Después del OK: tarea, rama, PR, versión (ver `CONTRIBUTING.md`), y anotar la revisión en `CLAUDE.md`.
