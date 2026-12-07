// Aviso de revisión de la fórmula del mejor jugador (regla del dueño: cada 15 partidos nuevos de un club).
// Cuenta los partidos de cada club con la clave PÚBLICA y, si un club tiene 15 o más desde la última
// revisión, abre una tarea "Revisión de la fórmula: <club> llegó a N partidos". La última revisión de
// cada club es el N más alto entre las tareas con ese título (abiertas o cerradas).
// No publica nombres de jugadores: solo el nombre del club y el número de partidos.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const EVERY = 15;
const cfg = readFileSync(new URL('../../dashboard/config.js', import.meta.url), 'utf8');
const URL_ = cfg.match(/SUPABASE_URL\s*=\s*['"]([^'"]+)/)[1];
const KEY = cfg.match(/SUPABASE_PUBLISHABLE_KEY\s*=\s*['"]([^'"]+)/)[1];
const repo = process.env.GITHUB_REPOSITORY;
const dry = process.argv.includes('--dry-run');

async function count(path) {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Prefer: 'count=exact', Range: '0-0' } });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return Number(r.headers.get('content-range')?.split('/')[1] ?? 0);
}
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' });

const clubs = await (await fetch(`${URL_}/rest/v1/clubs?select=club_id,name`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } })).json();
const titles = JSON.parse(gh('issue', 'list', '--repo', repo, '--state', 'all', '--limit', '500', '--search', 'in:title "Revisión de la fórmula:"', '--json', 'title')).map((i) => i.title);

for (const c of clubs) {
  const n = await count(`matches?select=match_id&club_id=eq.${Number(c.club_id)}`);
  const prefix = `Revisión de la fórmula: ${c.name} llegó a `;
  const last = Math.max(0, ...titles.filter((t) => t.startsWith(prefix)).map((t) => Number(t.slice(prefix.length).match(/^\d+/)?.[0] ?? 0)));
  console.log(`${c.name}: ${n} partidos; última revisión con ${last || 'ninguna'}`);
  if (!last || n - last < EVERY) continue; // sin revisión previa registrada: no se abre nada (la primera se registra a mano)
  const body = `Este club sumó ${n - last} partidos desde la última revisión (${last} → ${n}). Regla del dueño: todo el algoritmo del mejor jugador se evalúa cada ${EVERY} partidos nuevos de un club.

## Qué hacer

1. Medir: \`node tools/evaluar-formula/datos.mjs <carpeta>\` y \`node tools/evaluar-formula/medir.mjs <carpeta>\` (solo la clave pública; la salida lleva nombres: no publicarla).
2. Simular en una copia del dashboard (\`tools/evaluar-formula/README.md\`): quitar, agregar o cambiar el peso de cada criterio y dato; margen de error del orden.
3. Proponer al dueño los cambios con sus efectos. **Nada se cambia sin su aprobación.**

## Qué revisar

- Cada criterio y cada dato: ¿se relaciona con ganar? ¿repite lo que ya mide otro? ¿es estable? ¿conviene agregar, quitar o cambiar su peso?
- Fiabilidad: comparar puntajes y orden de los primeros puestos entre partidos impares y pares de cada club.
- Validez predictiva: contrastar el puntaje de un tramo con la calificación y los puntos del equipo con cada jugador en el siguiente, frente a lo esperado por nivel rival.
- Estabilidad: revisar la variación media diaria del puntaje por jugador y los cambios de líder en los últimos 12 días con partidos.
- Rivales por partidos jugados: comparar puntos y calificación observados con lo esperado por su nivel en los grupos <10, 10–29, 30–99 y 100+, sin abandonos.
- IA de los rivales: medir los goles en contra que quedan al descontar los goles humanos rivales en esos mismos grupos, sin abandonos.
- Escala de las notas: comparar la escala anterior (dispersión mínima 5) con la A vigente (10) por club. Revisar fiabilidad entre impares y pares, cambio medio diario, cambios de líder, puestos y puntajes. Revisar tamaños de muestra y márgenes de error de las medidas.
- Alineación sugerida: ejecutar \`node tools/evaluar-formula/alineacion.mjs <carpeta>\` con la misma captura. Revisar comparabilidad y estabilidad de humanos propios y rivales por posición según la guía, sin incorporar los resultados rivales a los pesos de producción.
- Pocas personas de referencia (aplicado en la 0.58.0): ¿sigue haciendo falta?

## Decisiones pendientes del dueño (volver a medir y proponer)

Decidido por el dueño el 2026-12-02: no se votan con el equipo; se deciden en estas revisiones.

- [ ] **Escala de las notas:** con más partidos, revisar si la escala A vigente (10) mantiene la mejora en estabilidad y si cambia la fiabilidad frente a la escala anterior (5). La regla fija B (estar 10 % por encima = +15) sigue como opción para simular.
- [ ] **Corrección por el nivel del rival:** hoy 0,5 para todo; medido el 2026-12-02 por dato: calificación ~0,3, pase ~0,4, ataque y defensa ~1,1–1,6. ¿Una por criterio? Casi no movía puestos.
- [ ] **Compensación por rotar** (0.64.0: calificación y ataque, en vivo, a medias según personas que rotan): ¿los factores son estables? ¿cuántas personas rotan? ¿conviene otra regla (más o menos fuerte, defensa y pase)?
- [ ] **Unir las correcciones de humanos y rival en una sola** (contexto conjunto).
- [ ] **Factor de nivel (media del Pro), apagado:** medir con el paso de las semanas como control.
- [ ] **MVP:** ¿se sostiene que valga más con más humanos en cancha? (es la mejor calificación del partido).
- [ ] **Ubicación\\*** (0.66.0: frente a la posición, peso 5): ¿salir de posición sigue sin efecto para el equipo, o ya se ve (como con un medio en CILANTRO)? ¿subir el peso o pesar más el nivel grave? **Defensa:** cantidad o eficacia; **conducciones y regates** (farmeo).
- [ ] **Código 212:** consultar el [repertorio comunitario](https://github.com/Interactive-63/eafc-pro-clubs-api-research#decoded-stat-formulas) y revisar si hay evidencia pública nueva. Distinguir la identificación del aviso «Use the ball» de la interpretación de pérdida por retener. Si se publica una validación reproducible, registrar la fuente y la fecha. Conservar el subítem y su peso hasta una decisión aprobada.
- [ ] **Impacto en el equipo:** comparar los pesos base 10 y 5. Mostrar partidos efectivos comparables con y sin cada jugador, número de humanos, dificultad del rival, alineaciones que se repiten y cambios en puntajes y puestos. Comprobar ambos clubes, partidos completos y estabilidad en un tramo posterior.
- [ ] **Solapamiento de goles + asistencias (G+A):** ejecutar la sección de solapamiento de medir.mjs. Comparar G+A con la calificación de EA, los tiros y la conversión y medir cuánto añade a la asociación con puntos controlando por esos datos. Revisar en ambos clubes y en dos tramos. Simular variantes de pesos antes de proponer cambios.
- [ ] **Exposición en Cuida el balón:** comparar automáticamente los contadores de pases fallidos y pérdidas por actuación y simular la sensibilidad al cambiar el denominador. Las diferencias de conteo no permiten atribuir una pérdida a un pase concreto. Mantener el denominador vigente mientras falte un campo validado que conecte ambos eventos.
- [ ] **Creación sin asistencia:** revisar si EA o la comunidad documentan un contador validado de pases que originan un tiro, o eventos enlazables que permitan calcularlo automáticamente. Si no hay una fuente fiable de estos datos, dejar el indicador fuera de la fórmula.
- [ ] **Disponibilidad** (jugar con pocos humanos): hoy no se premia; revisar si los datos dicen otra cosa.
- [ ] **Respetar la posición:** ¿al equipo le va mejor (puntos, goles a favor y en contra) cuando cada uno no sale de su posición? Medir el % fuera de posición* sobre lo normal de su posición (y el "fuera grave"*), por partido y cada jugador contra sí mismo. Si se confirma, proponer un castigo que reste a quien sale (no subir Ubicación*, que sube a todos). 2026-12-02: sin efecto en los puntos; solo baja la calificación de EA.
- [ ] **Defensa: cantidad o eficacia** (0.68.0: % de entradas ganadas 45 de 90, cantidad 45; antes 15 y 75). ¿Se confirma que la eficacia va con menos goles y tiros rivales? ¿Subir a 60 o volver atrás? Medido el 2026-12-02 (cada uno contra sí mismo): más acciones defensivas no cambian goles recibidos, tiros rivales del área ni puntos; ganar más las entradas va con menos tiros rivales desde el área. Simular variantes (eficacia 45 % o 60 %) y proponer.
- [ ] **Ataque: terminar o conducir** (0.69.0: tiros/90 15, regates* y rival superado* 5 cada uno; antes 10/10/10). ¿Siguen sin relación con los puntos regates, rival superado, conducciones y faltas recibidas? ¿Bajarlos más o subir conversión y tiros?
- [ ] **Pase: avanzar o acumular:** medido el 2026-12-02, ningún dato de pase se relaciona con los puntos; filtrados, pase adelante, decisiones y pase corto sí con los goles a favor. Simulado darles más peso (filtrados 25, pase adelante 20, decisiones 10; pases/90 5, pase largo y primer toque 0): ningún puesto cambia (Aston −0,3/+0,7 a los de arriba; CILANTRO PinedaDS −1,2). Ver el tema en "Valores en evaluación".
- [ ] **Precisión de pase sin centros:** EA cuenta los centros como pases (verificado el 2026-12-02); usar los pases cortos, medios y largos*. Simulado: efecto ≤ 0,2 puntos.
- [ ] **Pesos según lo que hace ganar:** relación de cada criterio y dato con los puntos, validada con partidos que no se usaron para calcularla y en los dos clubes; mover los pesos con moderación. Solo evaluar y proponer.
- [ ] **Tarjetas y faltas:** ¿perjudican al equipo? Medir amarillas*, rojas, faltas* y penales* frente a puntos y goles recibidos, y quién las concentra. Si se confirma, que cada tarjeta reste directamente en Juego limpio (subir su peso no castiga más al que abusa: sube a los demás). 2026-12-02: muy pocas (30 amarillas, 3 rojas en 323 actuaciones), casi todas de una persona; sin efecto medible.`;
  if (dry) {
    console.log(`[prueba] abriría: ${prefix}${n} partidos`);
    continue;
  }
  console.log(gh('issue', 'create', '--repo', repo, '--title', `${prefix}${n} partidos`, '--label', 'fórmula', '--body', body).trim());
}
