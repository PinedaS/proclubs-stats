import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VIEW_COUNT_DWELL_MS, VIEW_COUNT_UNTIL, countsHere, createViewCounter } from '../view-counter.js';

function setup(t, options = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const doc = Object.assign(new EventTarget(), { hidden: false });
  const sent = [];
  const counter = createViewCounter({ send: async (...visit) => void sent.push(visit), enabled: () => true, doc, now: () => VIEW_COUNT_UNTIL - 1, ...options });
  const visible = (value) => {
    doc.hidden = !value;
    doc.dispatchEvent(new Event('visibilitychange'));
  };
  return { counter, sent, visible, wait: (ms = VIEW_COUNT_DWELL_MS) => t.mock.timers.tick(ms) };
}

test('cuenta una vez por club y vista, después del tiempo mínimo', (t) => {
  const { counter, sent, wait } = setup(t);
  counter.shown(1, 'best');
  wait(VIEW_COUNT_DWELL_MS - 1);
  assert.deepEqual(sent, []);
  wait(1);
  counter.shown(1, 'best');
  wait();
  counter.shown(2, 'best');
  wait();
  assert.deepEqual(sent, [
    [1, 'best'],
    [2, 'best'],
  ]);
});

test('no cuenta lo que se deja antes de tiempo ni lo que está oculto', (t) => {
  const { counter, sent, visible, wait } = setup(t);
  counter.shown(1, 'ranking');
  wait(VIEW_COUNT_DWELL_MS - 1);
  counter.left();
  wait();
  visible(false);
  counter.shown(1, 'compare');
  wait();
  assert.deepEqual(sent, []);
  visible(true);
  wait();
  assert.deepEqual(sent, [[1, 'compare']]);
});

test('no cuenta si está desactivado o terminó el plazo, y un fallo no se propaga', async (t) => {
  let enabled = false;
  let now = VIEW_COUNT_UNTIL;
  let calls = 0;
  const { counter, wait } = setup(t, { enabled: () => enabled, now: () => now, send: () => (calls++, Promise.reject(new Error('sin conexión'))) });
  counter.shown(1, 'best');
  wait();
  enabled = true;
  counter.shown(1, 'best');
  wait();
  assert.equal(calls, 0);
  now--;
  counter.shown(1, 'best');
  wait();
  await Promise.resolve();
  assert.equal(calls, 1);
});

test('solo cuenta el sitio publicado y respeta las señales de privacidad', () => {
  assert.equal(countsHere('pinedas.github.io', {}), true);
  assert.equal(countsHere('pinedas.github.io', { doNotTrack: '0', webdriver: false }), true);
  for (const nav of [{ webdriver: true }, { doNotTrack: '1' }, { globalPrivacyControl: true }]) assert.equal(countsHere('pinedas.github.io', nav), false);
  for (const host of ['127.0.0.1', 'localhost', 'otro.github.io']) assert.equal(countsHere(host, {}), false);
});
