// Qué hizo bien y mal cada jugador en unos partidos, frente a lo habitual en la posición que jugó.
// Es descriptivo: no usa ni cambia la fórmula de Mejor jugador. Sin red ni estado.
import { has, n, sum } from '../dashboard/calc.js';

/** Actuaciones de otros que hacen falta para saber qué es lo habitual. */
const MIN_REFERENCIA = 20;
/** Partidos de un compañero en esa posición para contarlo en la referencia, como en el dashboard. */
const MIN_COMPANERO = 3;
/** Cuántas desviaciones debe alejarse de lo habitual. Más bajo señala azar; más alto casi nunca dice nada de un solo partido. */
const UMBRAL = 1;
/** Diferencia relativa mínima, como en "Puntos fuertes y para mejorar". */
const DIFERENCIA = 0.1;

const minutos = (t) => Number(t.seconds_played) / 5400;
const uno = () => 1;

/**
 * "tema": de cada tema sale un solo hallazgo por lado, para no contar dos veces lo mismo.
 * "lado": 'bien' si tener poco no es un error (tirar poco), 'mal' si tener poco no es un mérito (faltas).
 * "menos": menos es mejor. Un porcentaje tiene sus intentos en "den"; una cantidad, los minutos.
 * @typedef {{ tema: string, nombre: string, forma: 'cantidad' | 'porcentaje' | 'promedio', num: (t: any) => number, den: (t: any) => number, ok?: (t: any) => boolean, menos?: boolean, lado?: 'bien' | 'mal' }} Dato
 */
/** @type {Dato[]} */
const GENERALES = [
  { tema: 'nota', nombre: 'Calificación', forma: 'promedio', num: n('rating'), den: uno, ok: has('rating') },
  { tema: 'faltas', nombre: 'Rojas', forma: 'cantidad', num: n('red_cards'), den: minutos, menos: true, lado: 'mal', ok: has('red_cards') },
  { tema: 'faltas', nombre: 'Amarillas*', forma: 'cantidad', num: n('yellow_cards_exp'), den: minutos, ok: has('yellow_cards_exp'), menos: true, lado: 'mal' },
  { tema: 'faltas', nombre: 'Faltas*', forma: 'cantidad', num: n('fouls_exp'), den: minutos, ok: has('fouls_exp'), menos: true, lado: 'mal' },
  { tema: 'faltas', nombre: 'Penales cometidos*', forma: 'cantidad', num: n('penalties_conceded_exp'), den: minutos, ok: has('penalties_conceded_exp'), menos: true, lado: 'mal' },
  { tema: 'precision', nombre: 'Precisión de pase', forma: 'porcentaje', num: n('passes_made'), den: n('pass_attempts'), ok: has('passes_made', 'pass_attempts') },
];
/** @type {Dato[]} */
const DE_CAMPO = [
  ...GENERALES,
  { tema: 'gol', nombre: 'Goles y asistencias', forma: 'cantidad', num: sum('goals', 'assists'), den: minutos, lado: 'bien', ok: has('goals', 'assists') },
  { tema: 'gol', nombre: 'Conversión de tiros', forma: 'porcentaje', num: n('goals'), den: n('shots'), ok: has('goals', 'shots') },
  {
    tema: 'gol',
    nombre: '% de tiros a puerta*',
    forma: 'porcentaje',
    num: n('shots_on_target_exp'),
    den: sum('shots_on_target_exp', 'shots_off_target_exp'),
    ok: has('shots_on_target_exp', 'shots_off_target_exp'),
  },
  { tema: 'crear', nombre: 'Pases filtrados*', forma: 'cantidad', num: n('through_passes_exp'), den: minutos, ok: has('through_passes_exp'), lado: 'bien' },
  { tema: 'crear', nombre: 'Segundas asistencias*', forma: 'cantidad', num: n('second_assists_exp'), den: minutos, ok: has('second_assists_exp'), lado: 'bien' },
  { tema: 'regate', nombre: 'Regates*', forma: 'cantidad', num: n('dribbles_exp'), den: minutos, ok: has('dribbles_exp'), lado: 'bien' },
  { tema: 'regate', nombre: 'Rivales superados*', forma: 'cantidad', num: n('beats_exp'), den: minutos, ok: has('beats_exp'), lado: 'bien' },
  { tema: 'pases', nombre: 'Pases completados', forma: 'cantidad', num: n('passes_made'), den: minutos, lado: 'bien', ok: has('passes_made') },
  {
    tema: 'balon',
    nombre: 'Balones perdidos por toque*',
    forma: 'porcentaje',
    num: n('possession_lost_exp'),
    den: sum('passes_made', 'carries_exp'),
    ok: has('possession_lost_exp', 'passes_made', 'carries_exp'),
    menos: true,
  },
  { tema: 'entradas', nombre: '% de entradas ganadas', forma: 'porcentaje', num: n('tackles_made'), den: n('tackle_attempts'), ok: has('tackles_made', 'tackle_attempts') },
  { tema: 'entradas', nombre: 'Entradas ganadas', forma: 'cantidad', num: n('tackles_made'), den: minutos, lado: 'bien', ok: has('tackles_made') },
  { tema: 'robo', nombre: 'Intercepciones*', forma: 'cantidad', num: n('interceptions_exp'), den: minutos, ok: has('interceptions_exp'), lado: 'bien' },
  { tema: 'robo', nombre: 'Balones recuperados*', forma: 'cantidad', num: n('possession_won_exp'), den: minutos, ok: has('possession_won_exp'), lado: 'bien' },
  { tema: 'aereo', nombre: 'Duelos aéreos ganados*', forma: 'cantidad', num: n('aerial_duels_won_exp'), den: minutos, ok: has('aerial_duels_won_exp'), lado: 'bien' },
];
/** @type {Dato[]} */
const DE_ARQUERO = [
  ...GENERALES,
  { tema: 'atajar', nombre: '% de atajadas', forma: 'porcentaje', num: n('saves'), den: sum('saves', 'goals_conceded'), ok: has('saves', 'goals_conceded') },
  { tema: 'atajar', nombre: 'Atajadas', forma: 'cantidad', num: n('saves'), den: minutos, lado: 'bien', ok: has('saves') },
];

const sirve = (/** @type {Dato} */ d, t) => Number(t.seconds_played) > 0 && (d.ok ? d.ok(t) : true) && Number.isFinite(d.num(t)) && d.den(t) > 0;
const total = (filas, f) => filas.reduce((suma, t) => suma + f(t), 0);

/** Lo habitual de un dato: su valor por unidad y cuánto varía de una actuación a otra. Null si no alcanza para saberlo. */
function habitual(d, referencia) {
  const filas = referencia.filter((t) => sirve(d, t));
  if (filas.length < MIN_REFERENCIA) return null;
  const den = total(filas, d.den);
  const p = total(filas, d.num) / den;
  const varianza = total(filas, (t) => (d.num(t) - p * d.den(t)) ** 2) / den;
  return { p, varianza };
}

/**
 * Lo que más se alejó de lo habitual, de mayor a menor. Cada actuación se compara con la posición que jugó en ella,
 * y cuenta cuánto varía el dato: 1 pase de 1 no es una gran precisión.
 * @param {any[]} suyas Actuaciones del jugador en los partidos consultados.
 * @param {any[]} otras Actuaciones de los demás, compañeros y rivales, fuera de esos partidos.
 */
export function balanceDe(suyas, otras) {
  const veces = new Map();
  const lugar = (t) => `${t.person_id}|${t.position}`;
  for (const t of otras) if (t.person_id != null) veces.set(lugar(t), (veces.get(lugar(t)) ?? 0) + 1);
  const id = suyas[0]?.person_id;
  const referencia = new Map();
  for (const t of otras) {
    if (!t.position || t.person_id === id || (t.person_id != null && veces.get(lugar(t)) < MIN_COMPANERO)) continue;
    if (!referencia.has(t.position)) referencia.set(t.position, []);
    referencia.get(t.position).push(t);
  }
  const hallazgos = [];
  let comparado = false;
  for (const d of new Set([...DE_CAMPO, ...DE_ARQUERO])) {
    const porPosicion = new Map([...referencia].map(([posicion, filas]) => [posicion, habitual(d, filas)]));
    const filas = suyas.filter((t) => (t.position === 'goalkeeper' ? DE_ARQUERO : DE_CAMPO).includes(d) && porPosicion.get(t.position) && sirve(d, t));
    if (!filas.length) continue;
    const den = total(filas, d.den);
    const valor = total(filas, d.num);
    const esperado = total(filas, (t) => porPosicion.get(t.position).p * d.den(t));
    comparado = true;
    if (Math.abs(valor - esperado) < 1e-9) continue;
    // Si en la referencia nunca varía (nadie vio una roja), cualquier diferencia es la mayor posible.
    const z = ((valor - esperado) / Math.sqrt(total(filas, (t) => porPosicion.get(t.position).varianza * d.den(t)))) * (d.menos ? -1 : 1);
    const lado = z > 0 ? 'bien' : 'mal';
    if (Math.abs(z) < UMBRAL || Math.abs(valor - esperado) < DIFERENCIA * esperado || (d.lado && d.lado !== lado)) continue;
    // Una cantidad se muestra completa, junto a la que se esperaba en esos minutos.
    const entre = d.forma === 'cantidad' ? 1 : den;
    hallazgos.push({ tema: d.tema, nombre: d.nombre, forma: d.forma, lado, valor: valor / entre, habitual: esperado / entre, z });
  }
  // Sin restar: dos infinitos darían NaN.
  hallazgos.sort((a, b) => (Math.abs(a.z) === Math.abs(b.z) ? 0 : Math.abs(a.z) > Math.abs(b.z) ? -1 : 1));
  const deLado = (lado) => hallazgos.filter((h) => h.lado === lado).filter((h, i, todos) => todos.findIndex((o) => o.tema === h.tema) === i);
  return { bien: deLado('bien'), mal: deLado('mal'), comparado };
}
