import assert from 'node:assert/strict';
import test from 'node:test';
import { decideNewMatches, latestKey, nextKnown } from '../new-matches.js';

const oldRow = { match_id: '111', first_collected_at: '2026-12-08T01:17:00+00:00' };
const newRow = { match_id: '222', first_collected_at: '2026-12-08T01:32:10+00:00' };
const known = { clubId: 1, key: latestKey(oldRow), recent: [] };
const base = { known, clubId: 1, checkedClubId: 1, latest: newRow, hidden: false, busy: false };

test('recarga cuando se guardó un partido nuevo con sus estadísticas', () => {
  assert.equal(decideNewMatches(base), 'refresh');
});

test('no hace nada si el último partido guardado es el mismo', () => {
  assert.equal(decideNewMatches({ ...base, latest: oldRow }), 'none');
});

test('solo avisa si la persona está en medio de algo', () => {
  assert.equal(decideNewMatches({ ...base, busy: true }), 'notify');
});

test('no revisa con la pestaña en segundo plano', () => {
  assert.equal(decideNewMatches({ ...base, hidden: true }), 'none');
});

test('descarta la respuesta si se cambió de club mientras llegaba', () => {
  assert.equal(decideNewMatches({ ...base, checkedClubId: 2 }), 'none');
});

test('sin referencia del club que se ve, recarga en silencio (si no está ocupado)', () => {
  assert.equal(decideNewMatches({ ...base, known: null }), 'resync');
  assert.equal(decideNewMatches({ ...base, clubId: 2, checkedClubId: 2 }), 'resync');
  assert.equal(decideNewMatches({ ...base, known: null, busy: true }), 'none');
  assert.equal(decideNewMatches({ ...base, known: null, latest: undefined }), 'none');
});

test('sin respuesta no hace nada; el primer partido de un club sin partidos sí cuenta', () => {
  assert.equal(decideNewMatches({ ...base, latest: undefined }), 'none');
  assert.equal(decideNewMatches({ ...base, latest: null }), 'none');
  assert.equal(decideNewMatches({ ...base, known: { clubId: 1, key: null } }), 'refresh');
  assert.equal(latestKey(null), null);
});

test('la referencia avanza solo en la primera carga del club o con datos sin caché', () => {
  const first = nextKnown(null, 1, oldRow, false);
  assert.deepEqual(first, known);
  // Carga desde caché (cambio de pestaña o filtro): no avanza aunque haya uno nuevo.
  assert.equal(nextKnown(known, 1, newRow, false), known);
  // Refresco automático (caché vaciada): avanza.
  assert.deepEqual(nextKnown(known, 1, newRow, true), { clubId: 1, key: latestKey(newRow), recent: [] });
  // Otro club: empieza de cero.
  assert.deepEqual(nextKnown(known, 2, newRow, false), { clubId: 2, key: latestKey(newRow), recent: [] });
});

test('un error en la consulta conserva la referencia del mismo club', () => {
  assert.equal(nextKnown(known, 1, undefined, true), known);
  assert.equal(nextKnown(known, 2, undefined, false), null);
  assert.equal(nextKnown(null, 1, undefined, false), null);
});

test('recarga si un partido guardado antes recibe después sus estadísticas', () => {
  const before = nextKnown(null, 1, { ...newRow, recent: ['222'] }, true);
  const after = { ...newRow, recent: ['222', '111'] };
  assert.equal(decideNewMatches({ ...base, known: before, latest: after }), 'refresh');
  assert.equal(decideNewMatches({ ...base, known: nextKnown(before, 1, after, true), latest: after }), 'none');
});
