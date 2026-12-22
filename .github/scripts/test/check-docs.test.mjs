import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { checkDocs } from '../check-docs.mjs';

const pairs = [['guide.md', 'es/guide.md']];
const example = '~~~js\nconst example = "[broken](missing.md)";\n~~~';
const en = `**English** | [Español](es/guide.md)

# Guide

## Use \`x\`

| A | B |
|---|---|
| 1 | 2 |

${example}

[Use](#use-x) · [Uso](es/guide.md#cómo-usar-x-1)
`;
const es = `[English](../guide.md) | **Español**

# Guía

## Cómo usar \`x-1\`

| A | B |
|---|---|
| 1 | 2 |

${example}

[Uso](#c%C3%B3mo-usar-x-1)
`;

function fixture(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'check-docs-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(path.join(root, 'es'));
  const write = (file, content) => writeFileSync(path.join(root, file), content);
  write('guide.md', en);
  write('es/guide.md', es);
  return { root, write, check: () => checkDocs(root, pairs, []) };
}

test('acepta la estructura equivalente y anclas traducidas y codificadas', (t) => {
  assert.deepEqual(fixture(t).check(), []);
});

test('exige los dos documentos y comprueba los selectores en la primera línea', (t) => {
  const { root, write, check } = fixture(t);
  write('guide.md', '\n' + en);
  assert.match(check().join('\n'), /guide\.md: selector incorrecto/);
  rmSync(path.join(root, 'es/guide.md'));
  assert.match(check().join('\n'), /es\/guide\.md: archivo ausente/);
});

test('detecta títulos de otro nivel, filas ausentes y cambios de código', (t) => {
  const { write, check } = fixture(t);
  write('es/guide.md', es.replace('## Cómo', '### Cómo').replace('| 1 | 2 |\n', '').replace('const example', 'const changed'));
  for (const issue of ['niveles de títulos', 'filas de las tablas', 'bloques de código']) {
    assert.ok(
      check().some((message) => message.includes(issue)),
      issue,
    );
  }
});

test('detecta rutas y anclas rotas en enlaces en línea, referencias y HTML', (t) => {
  const { write, check } = fixture(t);
  write('guide.md', en + '\n[A](nowhere.md) [B](#unknown) [C][ref]\n\n[ref]: es/guide.md#unknown\n<a href="unknown.html">D</a>\n');
  assert.match(check().join('\n'), /nowhere\.md: destino inexistente/);
  assert.match(check().join('\n'), /#unknown: ancla inexistente/);
  assert.match(check().join('\n'), /es\/guide\.md#unknown: ancla inexistente/);
  assert.match(check().join('\n'), /unknown\.html: destino inexistente/);
});

test('reconoce anclas duplicadas, explícitas y de línea', (t) => {
  const { write, check } = fixture(t);
  write('example.js', 'const x = 1;\nconst y = 2;\n');
  write('guide.md', en + '\n## Use x\n\n<a name="manual"></a>\n\n[Duplicado](#use-x-1) [Manual](#manual) [Líneas](example.js#L1-L2)\n');
  write('es/guide.md', es + '\n## Otro\n');
  assert.deepEqual(check(), []);
  write('example.js', 'const x = 1;\n');
  assert.match(check().join('\n'), /example\.js#L1-L2: ancla inexistente/);
});

test('permite traducir los diagramas, pero no quitarles líneas', (t) => {
  const { write, check } = fixture(t);
  const diagram = (label, extra = '') => `\n\`\`\`mermaid\nflowchart LR\n  A["${label}"]\n${extra}\`\`\`\n`;
  write('guide.md', en + diagram('Database'));
  write('es/guide.md', es + diagram('Base de datos'));
  assert.deepEqual(check(), []);
  write('es/guide.md', es + diagram('Base de datos', '  B\n'));
  assert.match(check().join('\n'), /bloques de código/);
});
