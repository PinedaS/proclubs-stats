// Resultados del equipo frente a lo esperado (0.99.0, #240). Datos inventados.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findCombosData, lineupData, lineupResults, OUTCOME_MIN, outcomeOverExpected, playerContributionData } from '../calc.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} frente a ${b}`);
const flat = () => 1; // lo esperado: 1 punto por partido
let seq = 0;
const row = (match_id, person_id, position, outcome, extra = {}) => ({
  match_id,
  person_id,
  person_name: `P${person_id}`,
  position,
  outcome,
  seconds_played: 5400,
  goals_for: 2,
  goals_against: 1,
  opponent_skill_rating: 1500,
  rating: 7,
  goals: 0,
  assists: 0,
  played_at: `2026-11-${String(1 + (seq++ % 28)).padStart(2, '0')}T20:00:00Z`,
  ...extra,
});

test('outcomeOverExpected cuenta una vez cada partido y calcula el margen', () => {
  const rows = [
    row(1, 1, 'forward', 'win'),
    row(1, 2, 'midfielder', 'win'),
    row(2, 1, 'forward', 'loss', { goals_for: 0, goals_against: 2 }),
    row(3, 1, 'forward', 'draw'),
    row(4, 1, 'forward', null),
  ];
  const s = outcomeOverExpected(rows, flat);
  assert.deepEqual([s.n, s.w, s.d, s.l], [3, 1, 1, 1]);
  close(s.ppm, 4 / 3);
  close(s.over, (2 - 1 + 0) / 3);
  // Residuos 2, −1 y 0: error típico de la media.
  const res = [2, -1, 0],
    m = 1 / 3;
  close(s.se, Math.sqrt(res.reduce((a, v) => a + (v - m) ** 2, 0) / 2 / 3));
  close(s.gf, 4 / 3);
  close(s.ga, 4 / 3);
  assert.equal(outcomeOverExpected([row(9, 1, 'forward', 'win')], flat).se, null);
  assert.deepEqual(outcomeOverExpected([], flat), { n: 0, w: 0, d: 0, l: 0, ppm: null, over: null, se: null, gf: null, ga: null });
});

test('lineupResults distingue la alineación exacta de las parejas', () => {
  const tl = [];
  // 6 partidos: 1 DEL + 2 MED (solos); 2 de ellos con un tercero; 1 con posiciones cambiadas.
  for (let m = 1; m <= 6; m++) tl.push(row(m, 1, 'forward', 'win'), row(m, 2, 'midfielder', 'win'));
  tl.push(row(5, 3, 'defender', 'win'), row(6, 3, 'defender', 'win'));
  tl.push(row(7, 1, 'midfielder', 'loss'), row(7, 2, 'forward', 'loss'));
  const picks = [
    { personId: 1, position: 'forward' },
    { personId: 2, position: 'midfielder' },
  ];
  const r = lineupResults(tl, picks, flat);
  assert.equal(r.exact.n, 4); // sin el tercero y con las mismas posiciones
  assert.equal(r.pairs.length, 1);
  assert.equal(r.pairs[0].summary.n, 6); // la pareja admite otros humanos
  const three = lineupResults(tl, [...picks, { personId: 3, position: 'defender' }], flat);
  assert.equal(three.exact.n, 2);
  assert.deepEqual(
    three.pairs.map((p) => p.summary.n),
    [6],
  ); // las parejas con el 3 tienen 2 partidos: quedan fuera
  assert.equal(OUTCOME_MIN, 5);
});

test('findCombosData separa por posición cuando se pide y agrega el resumen', () => {
  const tl = [];
  for (let m = 1; m <= 3; m++) tl.push(row(m, 1, 'forward', 'win'), row(m, 2, 'midfielder', 'win'));
  for (let m = 4; m <= 6; m++) tl.push(row(m, 1, 'midfielder', 'loss'), row(m, 2, 'forward', 'loss'));
  const plain = findCombosData(tl, { expected: flat });
  assert.equal(plain.rows.length, 1);
  assert.equal(plain.rows[0].n, 6);
  assert.deepEqual(plain.rows[0].who, ['P1', 'P2']);
  close(plain.rows[0].summary.over, 0.5); // 3 victorias y 3 derrotas: 1,5 puntos frente a 1 esperado
  const pos = findCombosData(tl, { withPositions: true, expected: flat });
  assert.equal(pos.rows.length, 2);
  assert.equal(pos.rows[0].summary.ppm, 3);
  assert.deepEqual(
    pos.rows[0].members.map((m) => m.position),
    ['forward', 'midfielder'],
  );
  close(pos.rows[1].summary.over, -1);
  // Menos de 60 min no cuenta para el grupo.
  const short = findCombosData([...tl, row(1, 3, 'defender', 'win', { seconds_played: 1200 })], { expected: flat });
  assert.equal(short.rows[0].n, 6);
});

test('revisión cruzada: partidos sin resultado, esperado fuera de rango y nombres repetidos', () => {
  // Un partido sin resultado no cuenta en el grupo (ni PJ ni puntos).
  const tl = [];
  for (let m = 1; m <= 3; m++) tl.push(row(m, 1, 'forward', 'win'), row(m, 2, 'midfielder', 'win'));
  tl.push(row(4, 1, 'forward', null), row(4, 2, 'midfielder', null));
  const g = findCombosData(tl, { expected: flat }).rows[0];
  assert.equal(g.n, 3);
  assert.equal(g.p / g.n, 3);
  assert.equal(g.summary.n, 3);
  // Lo esperado se acota a 0–3.
  close(outcomeOverExpected([row(1, 1, 'forward', 'loss')], () => -1.67).over, 0);
  close(outcomeOverExpected([row(1, 1, 'forward', 'win')], () => 4).over, 0);
  // Dos personas con el mismo nombre forman un solo grupo aunque lleguen en otro orden.
  const same = [];
  for (let m = 1; m <= 4; m++) {
    const a = row(m, 10, 'forward', 'win', { person_name: 'Igual' }),
      b = row(m, 11, 'midfielder', 'win', { person_name: 'Igual' });
    same.push(...(m % 2 ? [a, b] : [b, a]));
  }
  assert.equal(findCombosData(same, { expected: flat }).rows[0].n, 4);
});

test('playerContributionData divide por gol, asistencia, calificación y arquetipo', () => {
  const tl = [];
  for (let m = 1; m <= 6; m++) tl.push(row(m, 1, 'forward', m <= 3 ? 'win' : 'loss', { goals: m <= 3 ? 1 : 0, rating: m <= 3 ? 8 : 6, archetype_id: m % 2 ? 12 : 10 }));
  // Dos cuentas en el mismo partido: se suman los goles y se promedia la calificación.
  tl.push(row(7, 1, 'forward', 'draw', { goals: 0, rating: 9, archetype_id: 12 }), row(7, 1, 'forward', 'draw', { goals: 1, rating: 5, seconds_played: 600, archetype_id: 10 }));
  // Un partido sin calificación queda fuera del corte de calificación.
  tl.push(row(8, 1, 'forward', 'win', { rating: null, archetype_id: 12 }));
  const out = playerContributionData(tl, 1, flat);
  const get = (a, m) => out.find((x) => (a == null ? x.group === 'total' : x.group === 'archetype' && x.archetypeId === a) && x.metric === m);
  const goal = get(null, 'goal');
  assert.equal(goal.yes.n, 4); // 1, 2, 3 y 7 (sumando las dos cuentas)
  assert.equal(goal.no.n, 4);
  close(goal.yes.ppm, (3 * 3 + 1) / 4);
  const rating = get(null, 'rating');
  assert.equal(rating.yes.n + rating.no.n, 7); // sin el partido 8
  assert.equal(get(null, 'assist').yes.n, 0);
  // Arquetipo del partido 7: el de la cuenta con más minutos (12).
  assert.equal(get(12, 'goal').yes.n + get(12, 'goal').no.n, 5); // 1, 3, 5, 7 y 8
  assert.equal(get(10, 'goal').yes.n + get(10, 'goal').no.n, 3);
  assert.equal(out[0].group, 'total');
});

test('playerContributionData también divide por posición (0.100.0)', () => {
  const tl = [];
  // De delantero: marca en 4 de 6 y el equipo gana cuando marca. De medio: nunca marca.
  for (let m = 1; m <= 6; m++) tl.push(row(m, 1, 'forward', m <= 4 ? 'win' : 'loss', { goals: m <= 4 ? 1 : 0, rating: m <= 4 ? 8 : 6 }));
  for (let m = 7; m <= 11; m++) tl.push(row(m, 1, 'midfielder', m <= 8 ? 'win' : 'draw', { goals: 0, rating: 7 }));
  // Dos cuentas en un partido: cuenta la posición de la de más minutos.
  tl.push(row(12, 1, 'forward', 'win', { goals: 1, rating: 8 }), row(12, 1, 'midfielder', 'win', { goals: 0, seconds_played: 600 }));
  const out = playerContributionData(tl, 1, flat);
  const pos = (p, m) => out.find((x) => x.group === 'position' && x.position === p && x.metric === m);
  assert.deepEqual([...new Set(out.filter((x) => x.group === 'position').map((x) => x.position))], ['forward', 'midfielder']); // ordenadas por partidos (7 y 5)
  assert.equal(pos('forward', 'goal').yes.n, 5);
  assert.equal(pos('forward', 'goal').no.n, 2);
  assert.equal(pos('midfielder', 'goal').yes.n, 0);
  assert.equal(pos('midfielder', 'goal').no.n, 5);
  // Las filas por posición no se mezclan con el total ni con los arquetipos.
  assert.equal(out.filter((x) => x.group === 'total').length, 3);
  assert.ok(out.filter((x) => x.group === 'position').every((x) => x.archetypeId === null));
  // Sin posición registrada, el partido solo cuenta en el total.
  const none = playerContributionData([row(1, 2, null, 'win', { goals: 1 })], 2, flat);
  assert.equal(none.filter((x) => x.group === 'position').length, 0);
  assert.equal(none.find((x) => x.group === 'total' && x.metric === 'goal').yes.n, 1);
});

test('lineupData agrega a cada posición el resultado con margen sin cambiar la ubicación', () => {
  const tl = [];
  for (let m = 1; m <= 12; m++) tl.push(row(m, 1, m <= 8 ? 'forward' : 'midfielder', m % 3 ? 'win' : 'loss', { team_size: 3 }), row(m, 2, 'midfielder', m % 3 ? 'win' : 'loss', { team_size: 3 }));
  const data = lineupData(tl);
  const p1 = data.per.get(1);
  const fw = p1.lines.get('forward');
  assert.equal(fw.outcome.n, 8);
  assert.ok(fw.outcome.se > 0);
  assert.equal(fw.rows, undefined);
  close(fw.outcome.over, fw.overPpm);
});
