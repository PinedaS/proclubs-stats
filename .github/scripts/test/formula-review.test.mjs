import assert from 'node:assert/strict';
import { test } from 'node:test';
import { publishResult, RESULT_MARK } from '../formula-review-lib.mjs';
import { analyzeReview } from '../../../tools/evaluate-formula/review.mjs';
import { assertNoPlayers, changeState, clubAlerts, reviewStatus, statusText } from '../../../tools/evaluate-formula/status.mjs';

const POSITIONS = ['forward', 'midfielder', 'defender', 'goalkeeper'];
const block = (se = 0.5) => Object.fromEntries(POSITIONS.map((position) => [position, { mean: 0, se, n: 3 }]));
const metric = (extra = {}) => ({ n: 20, mean: 0, se: 1, t: 0, worsens: false, ...extra });
const damage = (extra = {}) => ({ positions: [block(), block()], repeatedFalls: [], forecast: { rating: metric(), points: metric() }, ...extra });
const worse = metric({ mean: 1, t: 2.5, worsens: true });
const club = (id, change, alert = null) => ({
  id,
  name: `Club ${id}`,
  total: 40,
  published: [{ label: 'Escala', version: '1.0.0', left: 0, damage: damage(), ...change }],
  signals: { items: [{ id: 'mvp', alert }] },
});

test('estado de cada cambio: pendiente, sin datos, daño, peor, mejor o igual', () => {
  const state = (change) => changeState({ left: 0, ...change }).state;
  assert.deepEqual(changeState({ left: 12, damage: null }), { state: 'pending', left: 12 });
  assert.equal(state({ damage: null }), 'unknown');
  assert.equal(state({ damage: damage({ positions: [block(null), block(null)] }) }), 'unknown', 'sin margen de error no se declara sin daños');
  assert.equal(state({ damage: damage({ repeatedFalls: ['forward'] }) }), 'fall');
  assert.equal(state({ damage: damage({ forecast: { rating: worse, points: metric() } }) }), 'worse');
  assert.equal(state({ damage: damage({ forecast: { rating: metric({ mean: -1, t: -2.5 }), points: metric() } }) }), 'better');
  assert.equal(state({ damage: damage() }), 'same');
});

test('la regla de daños alerta por una caída en un club o por peor predicción en todos', () => {
  const alerts = (...clubs) => clubAlerts(reviewStatus({ clubs }), 1).length;
  const worseChange = { damage: damage({ forecast: { rating: worse, points: metric() } }) };
  assert.equal(alerts(club(1), club(2)), 0);
  assert.equal(alerts(club(1), club(2, { damage: damage({ repeatedFalls: ['midfielder'] }) })), 1);
  assert.equal(alerts(club(1, worseChange), club(2)), 0);
  assert.equal(alerts(club(1, worseChange), club(2, { left: 3, damage: null })), 0, 'falta un club por medir');
  assert.equal(alerts(club(1, worseChange), club(2, worseChange)), 1);
  assert.equal(alerts(club(1, {}, 'Revisar.'), club(2)), 1);
  assert.equal(alerts(club(1), club(2, {}, 'Revisar.')), 0, 'las señales son de cada club');
});

function fakeApi(comments = []) {
  const log = [];
  return {
    log,
    comments: () => comments,
    create: (number, body) => (log.push('create'), comments.push({ id: comments.length + 1, body, user: { login: 'github-actions[bot]' } })),
    update: (id, body) => (log.push('update'), (comments.find((c) => c.id === id).body = body)),
  };
}

test('un solo comentario de resultado que se edita, y cada alerta se avisa una vez', () => {
  const api = fakeApi([{ id: 1, body: `${RESULT_MARK} ajeno`, user: { login: 'alguien' } }]);
  const run = (clubs, open = true) => publishResult({ task: { number: 9, open }, status: reviewStatus({ clubs }), clubId: 1, owner: 'duena', api, check: (text) => text });
  run([club(1), club(2)]);
  assert.deepEqual(api.log, ['create'], 'no edita comentarios ajenos');
  assert.deepEqual(run([club(1), club(2)]), []);
  const alerted = [club(1, {}, 'Revisar.'), club(2)];
  run(alerted);
  assert.deepEqual(api.log, ['create', 'update', 'create']);
  assert.match(api.comments().at(-1).body, /@duena/);
  assert.deepEqual(run(alerted), []);
  run([club(1, {}, 'Otra cosa.'), club(2)], false);
  assert.deepEqual(api.log.slice(3), ['create'], 'con la tarea cerrada solo avisa la alerta nueva');
});

test('en modo de prueba no escribe y un nombre de jugador impide publicar', ({ mock }) => {
  mock.method(console, 'log', () => {});
  const api = fakeApi();
  const args = { task: { number: 9, open: true }, status: reviewStatus({ clubs: [club(1, {}, 'Bien, Fulano.'), club(2)] }), clubId: 1, owner: 'duena', api };
  assert.equal(publishResult({ ...args, check: (text) => text, dry: true }).length, 2);
  assert.throws(() => publishResult({ ...args, check: (text) => assertNoPlayers(text, [{ person_name: 'fulano' }]) }), /nombre de un jugador/);
  assert.deepEqual(api.log, []);
});

test('el resumen sale de la revisión real, con los partidos que faltan y sin nombres', () => {
  const start = Date.parse('2026-12-10T00:00:00Z');
  const matches = Array.from({ length: 12 }, (_, i) => ({
    club_id: 1,
    match_id: String(i),
    played_at: new Date(start + i * 864e5).toISOString(),
    match_type: 'leagueMatch',
    winner_by_dnf: false,
    opponent_skill_rating: 1000 + i,
    goals_for: 2,
    goals_against: 1,
    outcome: 'win',
  }));
  const pms = matches.flatMap((m, i) =>
    [1, 2, 3].map((id) => ({
      ...m,
      person_id: id,
      person_name: `Persona${id}`,
      player_id: id,
      position: 'forward',
      rating: 7 + ((i + id) % 3) / 2,
      goals: 1,
      assists: 0,
      shots: 2,
      seconds_played: 5400,
      incomplete: false,
    })),
  );
  const status = reviewStatus(analyzeReview({ clubs: [{ club_id: 1, name: 'Club inventado' }], matches, pms }));
  const text = assertNoPlayers(statusText(status, 1), pms);
  assert.match(text, /\*\*Sin alertas\.\*\* Medido con 12 partidos/);
  assert.match(text, /\| Escala \(0\.104\.0\) \| Faltan 24 partidos \|/); // Del 16 al 21 de diciembre, 6 partidos.
  assert.match(text, /\| Peso de la calificación \(0\.126\.0\) \| Faltan 30 partidos \|/);
});
