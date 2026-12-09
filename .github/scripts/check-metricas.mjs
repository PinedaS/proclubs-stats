import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import * as espree from 'espree';

export const ARCHIVOS = [
  'dashboard/app.js',
  'dashboard/calc.js',
  'dashboard/ui.js',
  ...readdirSync(new URL('../../dashboard/views/', import.meta.url))
    .filter((archivo) => archivo.endsWith('.js'))
    .map((archivo) => `dashboard/views/${archivo}`),
];
const LISTAS = [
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
const MAPAS = ['METRIC', 'BALL_Y', 'BALL_METRIC'];
// Listas declaradas dentro de una función (nombre de la función → variables). Si una función
// se renombra, actualizar aquí (#90 movió findFormula a
// findFormulaData en calc.js).
const LISTAS_LOCALES = {
  evalItems: ['A', 'P'],
  findFormulaData: ['D'],
  periodTable: ['M'],
};

const campo = (nodo, nombre) => nodo?.properties?.find((p) => p.type === 'Property' && !p.computed && (p.key.name ?? p.key.value) === nombre)?.value;
const cadena = (nodo) => (nodo?.type === 'Literal' && typeof nodo.value === 'string' ? nodo.value : null);

function clavesDeMap(nodo) {
  // Las variantes de «Amarra y la pierde» se construyen con tuplas y .map().
  const callback = nodo.arguments[0];
  const clave = campo(callback?.body, 'key');
  const indice = clave?.type === 'Identifier' ? callback.params[0]?.elements?.findIndex((p) => p?.name === clave.name) : -1;
  const claves = nodo.callee.object?.elements?.map((fila) => cadena(fila?.elements?.[indice]));
  if (nodo.callee.property?.name !== 'map' || !(indice >= 0) || !claves?.length || claves.some((k) => k == null)) {
    throw new Error('No se pudieron identificar las claves de una lista de métricas construida con una llamada.');
  }
  return claves;
}

export function extraerMetricas(fuentes) {
  const definiciones = new Map();
  const locales = new Map();
  for (const fuente of fuentes) {
    for (const sentencia of espree.parse(fuente, { ecmaVersion: 'latest', sourceType: 'module' }).body) {
      const declaracion = sentencia.declaration ?? sentencia;
      for (const variable of declaracion.declarations ?? []) {
        if (variable.id.type === 'Identifier') definiciones.set(variable.id.name, variable.init);
      }
      if (declaracion.type === 'FunctionDeclaration' && Object.hasOwn(LISTAS_LOCALES, declaracion.id.name)) {
        const nombre = declaracion.id.name;
        const variables = declaracion.body.body.flatMap((nodo) => nodo.declarations ?? []);
        for (const lista of LISTAS_LOCALES[nombre]) {
          locales.set(`${nombre}.${lista}`, variables.find((v) => v.id.name === lista)?.init);
        }
      }
    }
  }
  const claves = new Set();
  const etiquetas = new Set();
  const visitados = new Set();
  function leer(nodo) {
    if (!nodo || visitados.has(nodo)) return;
    visitados.add(nodo);
    const clave = campo(nodo, 'key');
    if (clave) {
      if (!cadena(clave)) throw new Error('Se encontró una clave de métrica que no es un literal.');
      claves.add(clave.value);
      // Si además tiene un nombre visible fijo, también debe estar en el catálogo (así un
      // renombre en el dashboard, como el de #166, no deja el catálogo desactualizado).
      for (const nombre of ['label', 'goodLabel']) {
        const visible = cadena(campo(nodo, nombre));
        if (visible) etiquetas.add(visible);
      }
      return;
    }
    const etiqueta = campo(nodo, 'label') ?? campo(nodo, 'item');
    if (etiqueta) {
      if (!cadena(etiqueta)) throw new Error('Se encontró una etiqueta de métrica que no es un literal.');
      etiquetas.add(etiqueta.value);
      return;
    }
    if (nodo.type === 'ArrayExpression') nodo.elements.forEach(leer);
    if (nodo.type === 'ObjectExpression') nodo.properties.forEach((p) => leer(p.type === 'SpreadElement' ? p.argument : p.value));
    if (nodo.type === 'SpreadElement') leer(nodo.argument);
    if (nodo.type === 'Identifier') leer(definiciones.get(nodo.name));
    if (nodo.type === 'CallExpression') {
      const fabrica = definiciones.get(nodo.callee.name);
      if (fabrica?.type === 'ArrowFunctionExpression') leer(fabrica.body);
      else clavesDeMap(nodo).forEach((k) => claves.add(k));
    }
  }
  const buscar = (nombre) => {
    const nodo = definiciones.get(nombre);
    if (!nodo) throw new Error(`Falta la definición ${nombre} en ${ARCHIVOS.join(' o ')}.`);
    return nodo;
  };
  for (const nombre of LISTAS) leer(buscar(nombre));
  for (const [funcion, listas] of Object.entries(LISTAS_LOCALES)) {
    for (const lista of listas) {
      const nombre = `${funcion}.${lista}`;
      const nodo = locales.get(nombre);
      if (nodo?.type !== 'ArrayExpression') throw new Error(`Falta la lista ${nombre}.`);
      for (const fila of nodo.elements) {
        if (fila?.type === 'ArrayExpression') {
          const etiqueta = cadena(fila.elements[0]);
          if (!etiqueta) throw new Error(`Se encontró una etiqueta de métrica que no es un literal en ${nombre}.`);
          etiquetas.add(etiqueta);
        } else leer(fila);
      }
    }
  }
  for (const nombre of MAPAS) {
    const nodo = buscar(nombre);
    for (const p of nodo.properties) {
      const clave = p.key?.name ?? cadena(p.key);
      if (p.computed || !clave) throw new Error(`Se encontró una clave dinámica en ${nombre}.`);
      claves.add(clave);
      const interna = campo(p.value, 'key');
      if (interna) {
        if (!cadena(interna)) throw new Error(`Se encontró una clave de métrica que no es un literal en ${nombre}.`);
        claves.add(interna.value);
      }
    }
  }
  return { claves, etiquetas };
}

export function faltantes({ claves, etiquetas }, catalogo) {
  const documentadas = new Set();
  const visibles = new Set();
  for (const linea of catalogo.split('\n')) {
    if (!linea.startsWith('|')) continue;
    const [, nombres, llaves] = linea.split('|');
    for (const [, llave] of (llaves ?? '').matchAll(/`([^`]+)`/g)) documentadas.add(llave);
    for (const etiqueta of nombres.split('<br>')) visibles.add(etiqueta.trim().replaceAll('\\*', '*'));
  }
  const clavesAusentes = [...claves].filter((clave) => !documentadas.has(clave));
  const etiquetasAusentes = [...etiquetas].filter((etiqueta) => !visibles.has(etiqueta));
  return clavesAusentes.concat(etiquetasAusentes).sort();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const leerArchivo = (ruta) => readFileSync(new URL(`../../${ruta}`, import.meta.url), 'utf8');
    const metricas = extraerMetricas(ARCHIVOS.map(leerArchivo));
    const ausentes = faltantes(metricas, leerArchivo('docs/metricas.md'));
    if (ausentes.length) throw new Error(`Faltan en docs/metricas.md:\n${ausentes.map((m) => `- ${m}`).join('\n')}`);
    console.log('El catálogo cubre las listas de métricas del dashboard.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
