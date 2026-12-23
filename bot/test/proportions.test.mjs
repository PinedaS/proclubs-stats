// Los totales llevan su proporción, y sin con qué calcularla se quedan como estaban.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { conProporcion } from '../proporciones.js';
import { COLUMNAS, columnaDe, nombreDe, textoComparar, textoDato, textoJugador, textoJugadorReciente } from '../respuestas.js';

const FILA = {
  person_id: 1,
  person_name: 'Nube',
  matches: 4,
  club_matches: 5,
  wins: 3,
  minutes_played: 360,
  goals: 6,
  shots: 12,
  shots_missed: 6,
  assists: 2,
  goal_contributions: 8,
  team_goals: 16,
  passes_made: 90,
  passes_failed: 10,
  pass_attempts: 100,
  pass_accuracy_pct: 90,
  tackles_made: 1,
  tackle_attempts: 4,
  tackle_success_pct: 25,
  mom_count: 1,
  mom_pct: 25,
  win_pct: 75,
  attendance_pct: 80,
  fouls_exp: 2,
  saves: 3,
  save_pct: 60,
  goal_diff: 6,
  weak_foot_goals_exp: 1,
  goals_with_counters: 5,
  avg_rating: 8,
};
const decir = (dato, fila = FILA) => nombreDe(fila, columnaDe(dato)).split(':* ')[1].replaceAll('\u00a0', ' ');

test('cada total lleva la proporción que le corresponde', () => {
  for (const [dato, esperado] of Object.entries({
    passes_made: '90 de 100 (90 %)',
    passes_failed: '10 de 100 (10 %)',
    tackles_made: '1 de 4 (25 %)',
    goals: '6 de 12 tiros (50 %)',
    assists: '2 (13 % de los goles del equipo)',
    goal_contributions: '8 (50 % de los goles del equipo)',
    mom_count: '1 de 4 partidos (25 %)',
    matches: '4 de 5 (80 %)',
    saves: '3 (60 % como arquero)',
    fouls_exp: '2 (0,50 por 90 min)',
    goal_diff: '6 (1,5 por partido)',
    weak_foot_goals_exp: '1 de 5 goles (20 %)',
    pass_accuracy_pct: '90,0 % (90 de 100)',
    win_pct: '75,0 % (3 de 4 partidos)',
    avg_rating: '8,00',
  }))
    assert.equal(decir(dato), esperado, dato);
});

test('sin total, con cero o en un solo partido no inventa una proporción', () => {
  assert.equal(decir('goals', { ...FILA, goals: 0, shots: 0 }), '0');
  assert.equal(decir('goals', { ...FILA, goals: 0 }), '0 de 12 tiros (0 %)');
  assert.equal(decir('goals', { ...FILA, goals: 1, shots: 1 }), '1 de 1 tiro (100 %)');
  assert.equal(decir('weak_foot_goals_exp', { ...FILA, goals_with_counters: 1 }), '1 de 1 gol (100 %)');
  assert.equal(decir('passes_made', { ...FILA, pass_attempts: null }), '90');
  assert.equal(decir('assists', { ...FILA, team_goals: 0 }), '2');
  assert.equal(decir('fouls_exp', { ...FILA, fouls_exp: 0 }), '0');
  assert.equal(decir('fouls_exp', { ...FILA, seconds_played: 21600, carries_sec: 16200 }), '2', 'a un partido le faltan los contadores');
  assert.equal(decir('shots', { ...FILA, shots: 1, goals: null, seconds_played: 90, minutes_played: 2 }), '1 (60,00 por 90 min)');
  assert.equal(decir('fouls_exp', { ...FILA, matches: 1, minutes_played: 90 }), '2 (2,00 por 90 min)', 'jugó uno de los cinco');
  assert.equal(decir('goals', { ...FILA, goals: null }), 'sin datos');
  const uno = { ...FILA, matches: 1, club_matches: 1 };
  for (const [dato, esperado] of Object.entries({ fouls_exp: '2', mom_count: '1', goal_diff: '6', matches: '1', win_pct: '75,0 %' })) assert.equal(decir(dato, uno), esperado, dato);
  for (const columna of COLUMNAS) assert.doesNotMatch(conProporcion({ [columna.key]: 1, matches: 3 }, columna, '1'), /NaN|undefined|Infinity/, columna.key);
});

test('las respuestas las muestran', () => {
  const otro = { ...FILA, person_id: 2, person_name: 'Lince', goals: 3 };
  assert.match(textoDato(columnaDe('goals'), 'mayor', [FILA, otro], null), /Nube: 6 de 12 tiros \(50\s%\)\n.*Lince: 3 de 12 tiros \(25\s%\)/);
  assert.match(textoDato(columnaDe('assists'), 'mayor', [FILA, otro], null), /Nube: 2 \(13\s%\) · 4 PJ[^]*_Asistencias: el % es su parte de los goles del equipo en sus partidos\._/);
  const sinAsistencias = [FILA, otro].map((j) => ({ ...j, assists: 0 }));
  assert.doesNotMatch(textoComparar(['Nube', 'Lince'], { jugadores: sinAsistencias, puestos: [], minimo: 5 }, { columnas: [columnaDe('assists'), columnaDe('pass_accuracy_pct')] }), /el % es/);
  const mejor = { jugadores: [FILA, otro], puestos: [], minimo: 5 };
  assert.match(textoJugador('Nube', mejor), /\*Goles:\* 6 de 12 tiros/);
  assert.match(textoComparar(['Nube', 'Lince'], mejor), /\*Goles:\* 6 de 12 tiros \(50\s%\) \/ 3 de 12 tiros/);
  const partidos = [1, 2, 3].map((id) => ({ match_id: id, goals_for: 2, goals_against: 0, outcome: 'win' }));
  const filas = [1, 2].map((id) => ({ match_id: id, person_id: 1, goals: 1, assists: 0, shots: 4, rating: 8, is_mom: id === 1 }));
  const reciente = textoJugadorReciente('Nube', { partidos, filas }, [FILA], 3);
  assert.match(reciente, /\*Jugó:\* 2 de 3 \(67\s%\)/);
  assert.match(reciente, /\*Goles:\* 2 de 8 tiros \(25\s%\)/);
  assert.match(reciente, /\*Asistencias:\* 0\n/);
});
