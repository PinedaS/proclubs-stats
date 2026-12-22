import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestUncertainty } from '../calc.js';
import { orderUncertainty } from '../uncertainty.js';

const timeline = Array.from({ length: 24 }, (_, i) => ({
  match_id: `m${i >> 1}`,
  person_id: (i % 2) + 1,
  played_at: new Date(Date.UTC(2026, 10, 1 + (i >> 1))).toISOString(),
  position: 'midfielder',
  seconds_played: 5400,
  rating: 6 + (i % 5) / 2,
  outcome: 'win',
  team_size: 2,
}));
const ranking = [1, 2].map((id) => ({ person_id: id, person_name: `J${id}`, matches: 12, club_matches: 12 }));
const job = { order: [1, 2], timeline, ranking };

function fakeWorker(onPost) {
  const worker = { terminated: 0, terminate: () => worker.terminated++, postMessage: (data) => onPost(worker, data) };
  return /** @type {any} */ (worker);
}

test('entrega el resultado del worker y lo cierra', async () => {
  const worker = fakeWorker((w, data) => queueMicrotask(() => w.onmessage({ data: { runs: data.order.length } })));
  assert.deepEqual(
    await orderUncertainty(
      job,
      () => true,
      bestUncertainty,
      () => worker,
    ),
    { runs: 2 },
  );
  assert.equal(worker.terminated, 1);
});

test('sin worker, calcula en la página lo mismo', async () => {
  const expected = await bestUncertainty(job.order, timeline, ranking, () => true);
  const refuse = () => {
    throw new Error('sin soporte');
  };
  assert.deepEqual(await orderUncertainty(job, () => true, bestUncertainty, refuse), expected);
  const broken = fakeWorker((w) => queueMicrotask(() => w.onerror({ preventDefault() {} })));
  assert.deepEqual(
    await orderUncertainty(
      job,
      () => true,
      bestUncertainty,
      () => broken,
    ),
    expected,
  );
  assert.equal(broken.terminated, 1);
});

test('un ranking nuevo descarta el encargo anterior', async () => {
  const slow = fakeWorker(() => {});
  const first = orderUncertainty(
    job,
    () => true,
    bestUncertainty,
    () => slow,
  );
  const quick = fakeWorker((w) => queueMicrotask(() => w.onmessage({ data: { runs: 100 } })));
  const second = orderUncertainty(
    job,
    () => true,
    bestUncertainty,
    () => quick,
  );
  assert.equal(await first, null);
  assert.equal(slow.terminated, 1);
  assert.deepEqual(await second, { runs: 100 });
  assert.equal(
    await orderUncertainty(
      job,
      () => false,
      bestUncertainty,
      () => fakeWorker((w) => queueMicrotask(() => w.onmessage({ data: {} }))),
    ),
    null,
  );
});

test('al salir de la sección, el worker se cierra sin esperar su respuesta', async () => {
  let visible = true;
  const slow = fakeWorker(() => {});
  const pending = orderUncertainty(
    job,
    () => visible,
    bestUncertainty,
    () => slow,
  );
  visible = false;
  assert.equal(await pending, null);
  assert.equal(slow.terminated, 1);
});
