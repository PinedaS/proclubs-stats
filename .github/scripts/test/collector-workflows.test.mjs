import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('la revisión de EA acepta la variable singular para repositorios con un solo club', () => {
  const workflow = read('../../workflows/ea-drift.yml');
  assert.match(workflow, /EA_CLUB_NAMES: \$\{\{ vars\.EA_CLUB_NAMES \|\| vars\.EA_CLUB_NAME \}\}/);
});

test('el aviso de huecos usa la salida del colector de la misma ejecución', () => {
  const workflow = read('../../workflows/collect.yml');
  assert.match(workflow, /- name: Ejecutar colector\n\s+id: collector\b/);
  assert.match(workflow, /if: always\(\)[\s\S]*?WINDOW_GAP: \$\{\{ steps\.collector\.outputs\.window-gap \}\}[\s\S]*?run: node scripts\/notify\.ts/);
});
