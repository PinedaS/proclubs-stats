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

### Alineación sugerida y humanos rivales

Con la misma captura pública, ejecuta `node tools/evaluar-formula/alineacion.mjs /tmp/ev`. La revisión no hace lecturas adicionales de Supabase. La vista rival omite la identidad y el identificador de partido. Se une por club observado, fecha con hora y tipo de partido cuando esa combinación identifica un solo partido. Se comparan lados en los mismos partidos sin abandono y actuaciones de 45+ minutos; para cada tasa se requieren cinco intentos por lado. El margen se mide desde la perspectiva de cada lado. Se agrupa partido × posición × lado para evitar contar varias veces el mismo marcador. Se controla el nivel rival y los humanos en ambos lados, con efecto fijo de club observado por tipo de partido.

Primero compara cobertura de campos, minutos, denominadores y distribución de las métricas. La vista rival no trae, por ejemplo, centros, ubicación ni goles al primer toque. Tampoco permite aislar cambios dentro de una misma persona, reconstruir un puesto exacto ni controlar la fuerza de ambos equipos con el mismo criterio. Rival y club comparten partido y marcador. Una coincidencia de signos sugiere una hipótesis para comprobar en partidos nuevos. Las pendientes, errores típicos, cortes temporales y correlaciones se muestran como exploración. Revisa estado del partido, causalidad inversa y métricas redundantes. Conserva por separado los parámetros del modelo, los resultados de cada captura y las hipótesis abiertas. Los resultados rivales quedan fuera de los pesos de producción.

Para las pérdidas por toque aproximado de la alineación, compara la cobertura de pases intentados, conducciones y pérdidas por línea en ambos lados. Separa estilos según la proporción de conducciones sobre la exposición estimada y comprueba si la diferencia persiste dentro de la línea. Las cifras son descripciones de los partidos observados; la vista no permite reconstruir los toques reales. `npm run test:dashboard` comprueba el emparejamiento de rivales, el mínimo de exposición y el aislamiento respecto a los pesos de producción con una captura sintética.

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
