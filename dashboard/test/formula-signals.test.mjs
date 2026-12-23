import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formulaSignals, printSignals } from '../../tools/evaluate-formula/signals.mjs';
import { BEST_CRITERIA, POINTS_OF } from '../calc.js';
import { makeFixture, RATING_PER_HUMAN, rng } from './fixture.mjs';

const fixture = makeFixture();

test('evaluación de la fórmula recupera el efecto por humano sembrado en los datos', () => {
  const { items } = formulaSignals(fixture);
  assert.deepEqual(
    items.map(({ id }) => id),
    ['defense', 'attack', 'passing', 'humans', 'position', 'cards', 'level', 'skill-gap'],
  );
  const [rating, points] = items.find(({ id }) => id === 'humans').evidence.map(({ fit }) => fit);
  assert.equal(rating.status, 'replicated');
  assert.ok(Math.abs(rating.b - RATING_PER_HUMAN) < 0.04, String(rating.b));
  assert.equal(points.status, 'unconfirmed');
  assert.equal(items.find(({ id }) => id === 'defense').evidence[1].fit.status, 'insufficient');
  const current = (id) => items.find((item) => item.id === id).current;
  assert.match(current('attack'), /G\+A por 90 min \d+ · .* \(de 100\)$/);
  assert.match(current('position'), new RegExp(`^peso ${BEST_CRITERIA.find(({ key }) => key === 'positioning').weight},`));

  const empty = formulaSignals({ timeline: [] });
  assert.deepEqual(empty.association, []);
  for (const item of empty.items) {
    assert.equal(item.alert, null);
    assert.ok(item.evidence.every(({ fit }) => fit.status === 'insufficient' && fit.matches === 0));
  }
});

test('la evaluación cruza los tiros rivales desde el área con cada partido (#171)', () => {
  const games = [...new Map(fixture.timeline.map((row) => [row.match_id, row])).values()];
  const [partialGame, ...complete] = games;
  // Dos humanos rivales por partido con desglose: 2 + 1 y 3 + 0 → 6 tiros desde el área.
  const oppPlayers = complete.flatMap((row) => [
    { played_at: row.played_at, match_type: row.match_type, box_shots_on_exp: 2, box_shots_off_exp: 1 },
    { played_at: row.played_at, match_type: row.match_type, box_shots_on_exp: 3, box_shots_off_exp: 0 },
  ]);
  // En un partido a un rival le falta el desglose: el total no se conoce.
  oppPlayers.push(
    { played_at: partialGame.played_at, match_type: partialGame.match_type, box_shots_on_exp: 3, box_shots_off_exp: 0 },
    { played_at: partialGame.played_at, match_type: partialGame.match_type, box_shots_on_exp: null, box_shots_off_exp: null },
  );
  // A otro le falta un rival entero, y otro trae la misma hora con otra zona.
  const [missing, otherZone] = complete;
  oppPlayers.splice(1, 1);
  oppPlayers[1].played_at = new Date(otherZone.played_at).toISOString().replace('Z', '+00:00');
  const timeline = fixture.timeline.map((row) => ({ ...row, opponent_humans: 2 }));
  const { matches, items } = formulaSignals({ timeline, oppPlayers });
  const byId = new Map(matches.map((g) => [g.id, g]));
  // #171: antes la unión buscaba played_at en partidos que solo guardaban at y nunca encontraba nada.
  assert.equal(byId.get(partialGame.match_id)?.box ?? null, null);
  assert.equal(byId.get(missing.match_id)?.box ?? null, null);
  assert.equal(byId.get(otherZone.match_id).box, 6);
  const withBox = [...byId.values()].filter((g) => g.box != null);
  assert.ok(withBox.length > 0);
  assert.ok(withBox.every((g) => g.box === 6));
  const [, rivalShots] = items.find(({ id }) => id === 'defense').evidence;
  assert.ok(rivalShots.fit.matches > 0);
});

test('la evaluación alerta cuando las relaciones sembradas se repiten en las dos mitades', () => {
  const random = rng(51);
  const timeline = fixture.timeline.map((row) => {
    const points = POINTS_OF[row.outcome];
    const rate = (5 * points + random()) * (row.seconds_played / 5400);
    return { ...row, beats_exp: rate, through_passes_exp: rate };
  });
  const { items, association } = formulaSignals({ timeline });
  assert.ok(association.some(({ label, matches }) => label === 'Calificación' && matches > 0));
  assert.match(items.find(({ id }) => id === 'attack').alert, /Rivales superados/);
  assert.match(items.find(({ id }) => id === 'passing').alert, /Pases filtrados/);
});

test('el informe muestra el tema, su alerta y la muestra de cada señal', ({ mock }) => {
  const lines = [];
  mock.method(console, 'log', (line) => lines.push(line));
  const fit = { matches: 24, players: 5, b: -0.5, se: 0.1, status: 'replicated' };
  const evidence = [
    { label: 'Dato', fit, unit: 'pts' },
    { label: 'Otro', fit: { matches: 3, players: 2, status: 'insufficient' }, unit: 'goles' },
  ];
  printSignals({ items: [{ id: 'defense', current: 'peso 5', alert: 'Revisar.', evidence }], association: [{ label: 'Tiros', ...fit }] }, new Map([['defense', 'Defensa']]));
  const text = lines.join('\n');
  assert.match(text, /Defensa · en uso: peso 5\n\s+⚠ Revisar\./);
  assert.match(text, /Dato: −0,50 ± 0,10 pts \(24 PJ, 5 jugadores\) · misma dirección en las dos mitades/);
  assert.match(text, /Otro: muestra insuficiente \(3 PJ, 2 jugadores\)/);
  assert.match(text, /Tiros: −0,50/);
});
