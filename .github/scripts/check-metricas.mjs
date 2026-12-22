import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import * as espree from 'espree';

export const FILES = [
  'dashboard/app.js',
  'dashboard/metrics.js',
  'dashboard/calc.js',
  'dashboard/ui.js',
  ...readdirSync(new URL('../../dashboard/views/', import.meta.url))
    .filter((file) => file.endsWith('.js'))
    .map((file) => `dashboard/views/${file}`),
];
const LISTS = [
  'RANKING_COLUMNS',
  'ROLE_COLUMNS',
  'H2H_GROUPS',
  'H2H_RELATIVE',
  'ROTATION_METRICS',
  'BEST_CRITERIA',
  'POSITIONING_SPEC',
  'LINEUP_METRICS',
  'VS_METRICS',
  'KEY_METRICS',
  'FIND_X',
  'FIND_Y',
  'SUB',
];
const MAPS = ['METRIC', 'BALL_Y', 'BALL_METRIC'];
// Listas declaradas dentro de una función (nombre de la función → variables). Si una función
// se renombra, actualizar aquí (#90 movió findFormula a
// findFormulaData en calc.js).
const LOCAL_LISTS = {
  evalItems: ['A', 'P'],
  findFormulaData: ['D'],
  periodTable: ['M'],
};

const getProperty = (node, name) => node?.properties?.find((p) => p.type === 'Property' && !p.computed && (p.key.name ?? p.key.value) === name)?.value;
const stringLiteral = (node) => (node?.type === 'Literal' && typeof node.value === 'string' ? node.value : null);

function mapCallKeys(node) {
  // Las variantes de «Amarra y la pierde» se construyen con tuplas y .map().
  const callback = node.arguments[0];
  const key = getProperty(callback?.body, 'key');
  const index = key?.type === 'Identifier' ? callback.params[0]?.elements?.findIndex((p) => p?.name === key.name) : -1;
  const keys = node.callee.object?.elements?.map((row) => stringLiteral(row?.elements?.[index]));
  if (node.callee.property?.name !== 'map' || !(index >= 0) || !keys?.length || keys.some((k) => k == null)) {
    throw new Error('No se pudieron identificar las claves de una lista de métricas construida con una llamada.');
  }
  return keys;
}

export function extractMetrics(sources) {
  const definitions = new Map();
  const localLists = new Map();
  for (const source of sources) {
    for (const statement of espree.parse(source, { ecmaVersion: 'latest', sourceType: 'module' }).body) {
      const declaration = statement.declaration ?? statement;
      for (const variable of declaration.declarations ?? []) {
        if (variable.id.type === 'Identifier') definitions.set(variable.id.name, variable.init);
      }
      if (declaration.type === 'FunctionDeclaration' && Object.hasOwn(LOCAL_LISTS, declaration.id.name)) {
        const name = declaration.id.name;
        const variables = declaration.body.body.flatMap((node) => node.declarations ?? []);
        for (const list of LOCAL_LISTS[name]) {
          localLists.set(`${name}.${list}`, variables.find((v) => v.id.name === list)?.init);
        }
      }
    }
  }
  const keys = new Set();
  const labels = new Set();
  const visited = new Set();
  function visit(node) {
    if (!node || visited.has(node)) return;
    visited.add(node);
    const key = getProperty(node, 'key');
    if (key) {
      if (!stringLiteral(key)) throw new Error('Se encontró una clave de métrica que no es un literal.');
      keys.add(key.value);
      // Si además tiene un nombre visible fijo, también debe estar en el catálogo (así un
      // renombre en el dashboard, como el de #166, no deja el catálogo desactualizado).
      for (const name of ['label', 'goodLabel']) {
        const visible = stringLiteral(getProperty(node, name));
        if (visible) labels.add(visible);
      }
      return;
    }
    const label = getProperty(node, 'label') ?? getProperty(node, 'item');
    if (label) {
      if (!stringLiteral(label)) throw new Error('Se encontró una etiqueta de métrica que no es un literal.');
      labels.add(label.value);
      return;
    }
    if (node.type === 'ArrayExpression') node.elements.forEach(visit);
    if (node.type === 'ObjectExpression') node.properties.forEach((p) => visit(p.type === 'SpreadElement' ? p.argument : p.value));
    if (node.type === 'SpreadElement') visit(node.argument);
    if (node.type === 'Identifier') visit(definitions.get(node.name));
    if (node.type === 'CallExpression') {
      const factory = definitions.get(node.callee.name);
      if (factory?.type === 'ArrowFunctionExpression') visit(factory.body);
      else mapCallKeys(node).forEach((k) => keys.add(k));
    }
  }
  const getDefinition = (name) => {
    const node = definitions.get(name);
    if (!node) throw new Error(`Falta la definición ${name} en ${FILES.join(' o ')}.`);
    return node;
  };
  for (const name of LISTS) visit(getDefinition(name));
  for (const [functionName, lists] of Object.entries(LOCAL_LISTS)) {
    for (const list of lists) {
      const name = `${functionName}.${list}`;
      const node = localLists.get(name);
      if (node?.type !== 'ArrayExpression') throw new Error(`Falta la lista ${name}.`);
      for (const row of node.elements) {
        if (row?.type === 'ArrayExpression') {
          const label = stringLiteral(row.elements[0]);
          if (!label) throw new Error(`Se encontró una etiqueta de métrica que no es un literal en ${name}.`);
          labels.add(label);
        } else visit(row);
      }
    }
  }
  for (const name of MAPS) {
    const node = getDefinition(name);
    for (const p of node.properties) {
      const key = p.key?.name ?? stringLiteral(p.key);
      if (p.computed || !key) throw new Error(`Se encontró una clave dinámica en ${name}.`);
      keys.add(key);
      const innerKey = getProperty(p.value, 'key');
      if (innerKey) {
        if (!stringLiteral(innerKey)) throw new Error(`Se encontró una clave de métrica que no es un literal en ${name}.`);
        keys.add(innerKey.value);
      }
    }
  }
  return { keys, labels };
}

export function findMissing({ keys, labels }, catalog) {
  const documented = new Set();
  const visibleLabels = new Set();
  for (const line of catalog.split('\n')) {
    if (!line.startsWith('|')) continue;
    const [, names, keyCell] = line.split('|');
    for (const [, metricKey] of (keyCell ?? '').matchAll(/`([^`]+)`/g)) documented.add(metricKey);
    for (const label of names.split('<br>')) visibleLabels.add(label.trim().replaceAll('\\*', '*'));
  }
  const missingKeys = [...keys].filter((key) => !documented.has(key));
  const missingLabels = [...labels].filter((label) => !visibleLabels.has(label));
  return missingKeys.concat(missingLabels).sort();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const readFile = (filePath) => readFileSync(new URL(`../../${filePath}`, import.meta.url), 'utf8');
    const metrics = extractMetrics(FILES.map(readFile));
    const missing = findMissing(metrics, readFile('docs/metricas.md'));
    if (missing.length) throw new Error(`Faltan en docs/metricas.md:\n${missing.map((m) => `- ${m}`).join('\n')}`);
    console.log('El catálogo cubre las listas de métricas del dashboard.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
