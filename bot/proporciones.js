// La proporción que acompaña a cada total: "23 de 26 (88 %)", "12 (1,3 por 90 min)".
// Usa los mismos totales con los que el dashboard calcula sus porcentajes.
import { fmtNum, fmtPct } from '../dashboard/calc.js';

/** De qué es parte cada dato: su total y cómo se llama. @type {Record<string, [string, string?]>} */
const PARTE_DE = {
  matches: ['club_matches'],
  mom_count: ['matches', 'partidos'],
  goals: ['shots', 'tiros'],
  shots_missed: ['shots', 'tiros'],
  // Solo los goles de los partidos que traen el dato experimental.
  outside_goals_exp: ['goals_with_counters', 'goles'],
  weak_foot_goals_exp: ['goals_with_counters', 'goles'],
  passes_made: ['pass_attempts'],
  passes_failed: ['pass_attempts'],
  tackles_made: ['tackle_attempts'],
};
/** Porcentajes: las cuentas de las que salen. @type {Record<string, [string, string, string?]>} */
const CUENTAS = {
  pass_accuracy_pct: ['passes_made', 'pass_attempts'],
  tackle_success_pct: ['tackles_made', 'tackle_attempts'],
  shot_conversion_pct: ['goals', 'shots', 'tiros'],
  mom_pct: ['mom_count', 'matches', 'partidos'],
  win_pct: ['wins', 'matches', 'partidos'],
  attendance_pct: ['matches', 'club_matches', 'partidos'],
  goal_participation_pct: ['goal_contributions', 'team_goals', 'goles'],
};
const DEL_EQUIPO = new Set(['assists', 'goal_contributions']);
/** Lo que explica una nota cuando se escriben varios jugadores. */
export const notaEquipo = (nombre) => `${nombre}: el % es su parte de los goles del equipo en sus partidos.`;
export const llevaNota = (dato, filas) => DEL_EQUIPO.has(dato) && filas.some((f) => conProporcion(f, { key: dato, kind: 'abs' }, '', true));
/** Totales que se leen mejor por partido que por 90 minutos. */
const POR_PARTIDO = { minutes_played: 0, goal_diff: 1, clean_sheets: 2 };

const numero = (valor) => (valor == null || valor === '' || !Number.isFinite(Number(valor)) ? null : Number(valor));
const nombrar = (n, nombre) => (!nombre ? '' : ` ${n === 1 ? nombre.replace(/(?:(?<=l)es|s)$/, '') : nombre}`);

/**
 * @param {any} fila Los totales de una persona.
 * @param {{ key: string, kind?: string }} columna
 * @param {string} valor El dato ya escrito.
 * @param {boolean} [corto] Con varios jugadores, "de los goles del equipo" va una vez en la nota.
 * @returns {string} El dato con su proporción, o igual si no hay con qué calcularla.
 */
export function conProporcion(fila, { key, kind }, valor, corto = false) {
  const dato = numero(fila[key]);
  if (dato == null) return valor;
  // Con un solo partido del club, "1 de 1" y "por partido" no dicen nada nuevo.
  const jugados = numero(fila.matches);
  const unSolo = (numero(fila.club_matches) ?? jugados ?? 0) < 2;
  const vacio = (total, campo) => !total || total < 0 || ((campo === 'matches' || campo === 'club_matches') && unSolo);

  if (Object.hasOwn(CUENTAS, key)) {
    const [parte, todo, nombre] = CUENTAS[key];
    const [a, b] = [numero(fila[parte]), numero(fila[todo])];
    return a == null || vacio(b, todo) ? valor : `${valor} (${fmtNum(a)} de ${fmtNum(b)}${nombrar(b, nombre)})`;
  }
  if (Object.hasOwn(PARTE_DE, key)) {
    const [todo, nombre] = PARTE_DE[key];
    const total = numero(fila[todo]);
    return vacio(total, todo) || dato > total ? valor : `${valor} de ${fmtNum(total)}${nombrar(total, nombre)} (${fmtPct((100 * dato) / total, 0)})`;
  }
  if (DEL_EQUIPO.has(key)) {
    const total = numero(fila.team_goals);
    return !dato || !total || dato > total ? valor : `${valor} (${fmtPct((100 * dato) / total, 0)}${corto ? '' : ' de los goles del equipo'})`;
  }
  if (key === 'shots' && dato) {
    const goles = numero(fila.goals);
    if (goles != null && goles <= dato) return `${valor} (${fmtNum(goles)} ${goles === 1 ? 'gol' : 'goles'}, ${fmtPct((100 * goles) / dato, 0)})`;
  }
  if (key === 'saves') return numero(fila.save_pct) == null ? valor : `${valor} (${fmtPct(fila.save_pct, 0)} como arquero)`;
  if (kind !== 'abs' || !dato || !jugados || unSolo) return valor;
  if (Object.hasOwn(POR_PARTIDO, key)) return `${valor} (${fmtNum(dato / jugados, POR_PARTIDO[key])} por partido)`;
  const segundos = numero(fila.seconds_played) ?? 60 * (numero(fila.minutes_played) ?? 0);
  // Si a algún partido le faltan los contadores experimentales, sus minutos bajarían la tasa.
  const conContadores = numero(fila.carries_sec);
  if (!segundos || (key.includes('_exp') && conContadores != null && conContadores !== segundos)) return valor;
  return `${valor} (${fmtNum((5400 * dato) / segundos, 2)} por 90 min)`;
}
