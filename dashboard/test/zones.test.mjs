import assert from 'node:assert/strict';
import test from 'node:test';
import * as api from '../api.js';

const filters = { clubId: 101, types: ['leagueMatch'], from: null, to: null, excludeIncomplete: true };

test('sin las columnas por zona, la línea de tiempo se lee igual y no se vuelven a pedir', async (t) => {
  const asked = [];
  let status = 503;
  t.mock.method(globalThis, 'fetch', (url) => {
    const { searchParams } = new URL(url);
    const zones = searchParams.get('select').includes('possession_won_def_exp');
    asked.push(zones);
    assert.equal(searchParams.get('incomplete'), 'is.false');
    if (status === 503) return Response.json({}, { status });
    return zones ? Response.json({ code: '42703' }, { status: 400 }) : Response.json([{ match_id: 'a' }]);
  });
  // Una caída no se confunde con una columna que falta.
  await assert.rejects(api.getRatingsTimeline(filters));
  status = 200;
  asked.length = 0;
  api.invalidateReadCache();
  assert.deepEqual(await api.getRatingsTimeline(filters), [{ match_id: 'a' }]);
  api.invalidateReadCache();
  await api.getRatingsTimeline(filters);
  assert.deepEqual(asked, [true, false, false]);
});
