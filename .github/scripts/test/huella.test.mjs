// Pruebas offline de la implementación de referencia de las huellas de partido (huella.mjs,
// docs/huellas.md): misma referencia común y mismos casos límite que Postgres.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { METODO_CONTENIDO, METODO_PERFIL, METODOS_CONTENIDO, METODOS_PERFIL, contenidoDe, huellaContenido, huellaOriginal, huellaPerfil, jsonbText, numeroPostgres, perfilDe } from '../huella.mjs';

const leerJson = (ruta) => JSON.parse(fs.readFileSync(new URL(ruta, import.meta.url), 'utf8'));

// Referencia común con supabase/tests/01_schema_test.sql (037): mismo JSON inventado, mismas huellas.
const REFERENCIA = JSON.parse(
  '{"matchId":"m1","timestamp":1795933654,"timeAgo":{"unit":"days","number":3},"clubs":{"9":{"goals":"1","details":{"name":"Club \\"B\\"","teamId":7}},"10":{"goals":"2","TEAM":"5","details":{"name":"Ñandú FC","customKit":{"kitColor1":"ff0000"}}}},"players":{"10":{"77":{"playername":"José","rating":"7.40","derivedLabels":{"exactPlatform":"ps5"}}}},"aggregate":{"10":{"a":1.5,"bb":[1,2,{"z":null,"y":true}],"é":"x"}}}',
);
const ORIGINAL_REF = '2b1393d7df7d38119d0d93e135348902b8b991042557ebc00bc30b51bc160727';
const CONTENIDO_REF = '1a9a0963962244a13c8e8fcf6ab782e0339d723b3473993e41a0a90ba7282ecc';
const copia = () => structuredClone(REFERENCIA);

test('referencia común: las cuatro huellas coinciden con Postgres', () => {
  assert.equal(huellaOriginal(REFERENCIA), ORIGINAL_REF);
  assert.equal(huellaContenido(REFERENCIA), CONTENIDO_REF);
  assert.equal(huellaContenido(REFERENCIA, 'contenido-v1'), CONTENIDO_REF);
  assert.equal(huellaContenido(REFERENCIA, 'contenido-v2'), '729e145e87ac0c276e2e797ed58905323713a3169b270964d2787285d20f31d4');
  assert.equal(huellaPerfil(REFERENCIA), 'ad0820da53e6c91e10b6eb07b15e2e7e6b0490c280e953417ecdbf67a60d6df4');
});

test('casos límite: jsonbText escribe igual que Postgres (verificado en Supabase)', () => {
  const { casos } = leerJson('./casos-jsonb.json');
  assert.ok(casos.length >= 35);
  for (const { caso, entrada, postgres } of casos) assert.equal(jsonbText(JSON.parse(entrada)), postgres, caso);
});

test('numeroPostgres: sin notación exponencial', () => {
  assert.equal(numeroPostgres(1e21), '1000000000000000000000');
  assert.equal(numeroPostgres(-1.25e21), '-1250000000000000000000');
  assert.equal(numeroPostgres(1.5e-7), '0.00000015');
  assert.equal(numeroPostgres(-2.5e-8), '-0.000000025');
  assert.equal(numeroPostgres(1.2345e22), '12345000000000000000000');
  assert.equal(numeroPostgres(1.2345e-5), '0.000012345');
  assert.equal(numeroPostgres(13.5), '13.5');
  assert.equal(numeroPostgres(-0), '0');
  assert.equal(numeroPostgres(Number.NaN), 'null');
  assert.equal(numeroPostgres(Infinity), 'null');
  assert.equal(jsonbText([-0, NaN, Infinity, -Infinity]), '[0, null, null, null]');
});

test('jsonbText: orden de claves, anidados y escapes', () => {
  assert.equal(jsonbText({ bb: 1, a: 2, c: 3 }), '{"a": 2, "c": 3, "bb": 1}');
  assert.equal(jsonbText({ é: 1, b: 2, ab: 3 }), '{"b": 2, "ab": 3, "é": 1}');
  assert.equal(jsonbText([1, 'x', null, true, { z: [] }]), '[1, "x", null, true, {"z": []}]');
  assert.equal(jsonbText({ a: undefined, b: 1 }), '{"b": 1}');
});

test('versionado: método conocido, desconocido y registro congelado', () => {
  assert.deepEqual(Object.keys(METODOS_CONTENIDO), [METODO_CONTENIDO, 'contenido-v2']);
  assert.ok(Object.isFrozen(METODOS_CONTENIDO));
  assert.throws(() => contenidoDe(REFERENCIA, 'contenido-v9'), /desconocido/);
  assert.throws(() => contenidoDe(REFERENCIA, '__proto__'), /desconocido/);
});

test('contenidoDe quita solo timeAgo y clubs.*.details, sin mutar la entrada', () => {
  const p = copia();
  const c = contenidoDe(p);
  assert.deepEqual(p, REFERENCIA);
  assert.equal('timeAgo' in c, false);
  assert.deepEqual(c.clubs, { 9: { goals: '1' }, 10: { goals: '2', TEAM: '5' } });
  assert.deepEqual(c.players, REFERENCIA.players);
  assert.deepEqual(contenidoDe({ timeAgo: 1, matchId: 'x' }), { matchId: 'x' });
  assert.deepEqual(contenidoDe({ clubs: { 1: 'raro' } }), { clubs: { 1: 'raro' } });
  assert.deepEqual(contenidoDe([1, 2]), [1, 2]);
  assert.equal(contenidoDe(null), null);
});

test('perfilDe conserva solo details propios, incluso null, sin mutar la entrada', () => {
  const entrada = { clubs: { a: { details: null, goals: 1 }, b: { details: [1] }, c: Object.create({ details: 2 }) } };
  assert.deepEqual(perfilDe(entrada, 'perfil-v1'), { a: null, b: [1] });
  assert.equal(entrada.clubs.a.goals, 1);
  assert.deepEqual(Object.keys(METODOS_PERFIL), [METODO_PERFIL]);
  assert.ok(Object.isFrozen(METODOS_PERFIL));
  assert.throws(() => perfilDe(entrada, 'perfil-v9'), /desconocido/);
  assert.throws(() => huellaPerfil(entrada, '__proto__'), /desconocido/);
});

test('perfil vacío para cualquier entrada sin clubes con details', () => {
  for (const payload of [null, [], 1, {}, { clubs: null }, { clubs: [{ details: 1 }] }, { clubs: { a: {}, b: true, c: [] } }]) {
    assert.deepEqual(perfilDe(payload), {});
    assert.equal(huellaPerfil(payload), '44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a');
  }
});

test('contenido y perfil conservan un club con clave propia __proto__', () => {
  const entrada = JSON.parse('{"clubs":{"__proto__":{"goals":1,"details":{"name":"Club"}}}}');
  const contenido = contenidoDe(entrada);
  const perfil = perfilDe(entrada);
  assert.ok(Object.hasOwn(contenido.clubs, '__proto__'));
  assert.ok(Object.hasOwn(perfil, '__proto__'));
  assert.equal(jsonbText(contenido), '{"clubs": {"__proto__": {"goals": 1}}}');
  assert.equal(jsonbText(perfil), '{"__proto__": {"name": "Club"}}');
});

test('los campos volátiles no cambian la huella de contenido; la original sí', () => {
  const p = copia();
  p.timeAgo = { unit: 'days', number: 6 };
  p.clubs['9'].details.customKit = { kitColor1: '00ff00' };
  assert.equal(huellaContenido(p), CONTENIDO_REF);
  assert.notEqual(huellaOriginal(p), ORIGINAL_REF);
});

test('los datos del partido sí cambian la huella de contenido', () => {
  const cambios = [
    (p) => (p.clubs['10'].goals = '3'),
    (p) => (p.clubs['10'].TEAM = '6'),
    (p) => (p.players['10']['77'].rating = '7.50'),
    (p) => (p.players['10']['78'] = { goals: '0' }),
    (p) => (p.aggregate['10'].a = 2),
    (p) => (p.timestamp = 1),
    (p) => (p.matchId = 'm2'),
    (p) => (p.players['10']['77'].derivedLabels.exactPlatform = 'pc'),
    (p) => (p.clubs['11'] = { goals: '0' }),
  ];
  for (const cambiar of cambios) {
    const p = copia();
    cambiar(p);
    assert.notEqual(huellaContenido(p), CONTENIDO_REF, String(cambiar));
  }
});

test('contenido-v2: mismos casos límite que las pruebas SQL de la 041', () => {
  for (const payload of [null, [], 1, {}, { players: [] }, { players: null }, { players: 1 }, { players: {} }]) {
    assert.deepEqual(contenidoDe(payload, 'contenido-v2'), payload);
  }
  const entrada = JSON.parse(
    '{"playername":1,"players":{"__proto__":{"__proto__":{"playername":null,"otro":{"playername":1}},"a":[],"b":null,"c":2,"d":{"playername":[]}},"a":[],"b":null,"c":2,"d":{}}}',
  );
  const esperado = JSON.parse('{"playername":1,"players":{"__proto__":{"__proto__":{"otro":{"playername":1}},"a":[],"b":null,"c":2,"d":{}},"a":[],"b":null,"c":2,"d":{}}}');
  const copia = structuredClone(entrada);
  assert.deepEqual(contenidoDe(entrada, 'contenido-v2'), esperado);
  assert.deepEqual(entrada, copia);
});
