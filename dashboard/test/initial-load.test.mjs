// Qué código se pide al abrir el dashboard.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { loadOnce } from '../cache.js';

const root = new URL('../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');

/** Módulos que `file` importa al cargarse, directa o indirectamente. */
function staticImports(file, found = new Set()) {
  for (const [, path] of read(file).matchAll(/^(?:import|export|\})[^;]*?from '([^']+)\?v=__V__';/gm)) {
    const module = new URL(path, new URL(file, root)).href.slice(root.href.length);
    if (found.has(module)) continue;
    found.add(module);
    staticImports(module, found);
  }
  return found;
}

test('index.html adelanta justo los módulos que app.js importa al cargarse', () => {
  const preloaded = [...read('index.html').matchAll(/rel="modulepreload" href="([^"]+)\?v=__V__"/g)].map(([, file]) => file);
  assert.deepEqual(preloaded.toSorted(), [...staticImports('app.js')].toSorted());
});

test('Partidos y Plan de equipo no se piden al abrir', () => {
  const initial = staticImports('app.js');
  for (const file of ['views/matches.js', 'views/team-plan.js', 'team-plan.js', 'facilities.js']) assert.ok(!initial.has(file), file);
});

test('loadOnce carga una vez y vuelve a intentar si falló', async () => {
  let calls = 0;
  const load = loadOnce(async () => {
    calls++;
    if (calls === 1) throw new Error('sin red');
    return calls;
  });
  await assert.rejects(Promise.all([load(), load()]), /sin red/);
  assert.equal(calls, 1);
  assert.deepEqual(await Promise.all([load(), load()]), [2, 2]);
  assert.equal(await load(), 2);
});
