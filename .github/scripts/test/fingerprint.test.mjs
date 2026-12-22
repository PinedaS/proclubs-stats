// Pruebas offline de la implementación de referencia de las huellas de partido (fingerprint.mjs,
// docs/fingerprints.md): misma referencia común y mismos casos límite que Postgres.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { METHOD_CONTENT, METHOD_PROFILE, CONTENT_METHODS, PROFILE_METHODS, contentOf, contentHash, originalHash, profileHash, jsonbText, postgresNumber, profileOf } from '../fingerprint.mjs';

const readJson = (filePath) => JSON.parse(fs.readFileSync(new URL(filePath, import.meta.url), 'utf8'));

// Referencia común con supabase/tests/01_schema_test.sql (037): mismo JSON inventado, mismas huellas.
const REFERENCE = JSON.parse(
  '{"matchId":"m1","timestamp":1795933654,"timeAgo":{"unit":"days","number":3},"clubs":{"9":{"goals":"1","details":{"name":"Club \\"B\\"","teamId":7}},"10":{"goals":"2","TEAM":"5","details":{"name":"Ñandú FC","customKit":{"kitColor1":"ff0000"}}}},"players":{"10":{"77":{"playername":"José","rating":"7.40","derivedLabels":{"exactPlatform":"ps5"}}}},"aggregate":{"10":{"a":1.5,"bb":[1,2,{"z":null,"y":true}],"é":"x"}}}',
);
const ORIGINAL_REF = '2b1393d7df7d38119d0d93e135348902b8b991042557ebc00bc30b51bc160727';
const CONTENT_REF = '1a9a0963962244a13c8e8fcf6ab782e0339d723b3473993e41a0a90ba7282ecc';
const copy = () => structuredClone(REFERENCE);

test('referencia común: las cuatro huellas coinciden con Postgres', () => {
  assert.equal(originalHash(REFERENCE), ORIGINAL_REF);
  assert.equal(contentHash(REFERENCE), CONTENT_REF);
  assert.equal(contentHash(REFERENCE, 'contenido-v1'), CONTENT_REF);
  assert.equal(contentHash(REFERENCE, 'contenido-v2'), '729e145e87ac0c276e2e797ed58905323713a3169b270964d2787285d20f31d4');
  assert.equal(profileHash(REFERENCE), 'ad0820da53e6c91e10b6eb07b15e2e7e6b0490c280e953417ecdbf67a60d6df4');
});

test('casos límite: jsonbText escribe igual que Postgres (verificado en Supabase)', () => {
  const { casos: cases } = readJson('./jsonb-cases.json');
  assert.ok(cases.length >= 35);
  for (const { caso: label, entrada: input, postgres } of cases) assert.equal(jsonbText(JSON.parse(input)), postgres, label);
});

test('numeroPostgres: sin notación exponencial', () => {
  assert.equal(postgresNumber(1e21), '1000000000000000000000');
  assert.equal(postgresNumber(-1.25e21), '-1250000000000000000000');
  assert.equal(postgresNumber(1.5e-7), '0.00000015');
  assert.equal(postgresNumber(-2.5e-8), '-0.000000025');
  assert.equal(postgresNumber(1.2345e22), '12345000000000000000000');
  assert.equal(postgresNumber(1.2345e-5), '0.000012345');
  assert.equal(postgresNumber(13.5), '13.5');
  assert.equal(postgresNumber(-0), '0');
  assert.equal(postgresNumber(Number.NaN), 'null');
  assert.equal(postgresNumber(Infinity), 'null');
  assert.equal(jsonbText([-0, NaN, Infinity, -Infinity]), '[0, null, null, null]');
});

test('jsonbText: orden de claves, anidados y escapes', () => {
  assert.equal(jsonbText({ bb: 1, a: 2, c: 3 }), '{"a": 2, "c": 3, "bb": 1}');
  assert.equal(jsonbText({ é: 1, b: 2, ab: 3 }), '{"b": 2, "ab": 3, "é": 1}');
  assert.equal(jsonbText([1, 'x', null, true, { z: [] }]), '[1, "x", null, true, {"z": []}]');
  assert.equal(jsonbText({ a: undefined, b: 1 }), '{"b": 1}');
});

test('versionado: método conocido, desconocido y registro congelado', () => {
  assert.deepEqual(Object.keys(CONTENT_METHODS), [METHOD_CONTENT, 'contenido-v2']);
  assert.ok(Object.isFrozen(CONTENT_METHODS));
  assert.throws(() => contentOf(REFERENCE, 'contenido-v9'), /desconocido/);
  assert.throws(() => contentOf(REFERENCE, '__proto__'), /desconocido/);
});

test('contenidoDe quita solo timeAgo y clubs.*.details, sin mutar la entrada', () => {
  const p = copy();
  const c = contentOf(p);
  assert.deepEqual(p, REFERENCE);
  assert.equal('timeAgo' in c, false);
  assert.deepEqual(c.clubs, { 9: { goals: '1' }, 10: { goals: '2', TEAM: '5' } });
  assert.deepEqual(c.players, REFERENCE.players);
  assert.deepEqual(contentOf({ timeAgo: 1, matchId: 'x' }), { matchId: 'x' });
  assert.deepEqual(contentOf({ clubs: { 1: 'raro' } }), { clubs: { 1: 'raro' } });
  assert.deepEqual(contentOf([1, 2]), [1, 2]);
  assert.equal(contentOf(null), null);
});

test('perfilDe conserva solo details propios, incluso null, sin mutar la entrada', () => {
  const input = { clubs: { a: { details: null, goals: 1 }, b: { details: [1] }, c: Object.create({ details: 2 }) } };
  assert.deepEqual(profileOf(input, 'perfil-v1'), { a: null, b: [1] });
  assert.equal(input.clubs.a.goals, 1);
  assert.deepEqual(Object.keys(PROFILE_METHODS), [METHOD_PROFILE]);
  assert.ok(Object.isFrozen(PROFILE_METHODS));
  assert.throws(() => profileOf(input, 'perfil-v9'), /desconocido/);
  assert.throws(() => profileHash(input, '__proto__'), /desconocido/);
});

test('perfil vacío para cualquier entrada sin clubes con details', () => {
  for (const payload of [null, [], 1, {}, { clubs: null }, { clubs: [{ details: 1 }] }, { clubs: { a: {}, b: true, c: [] } }]) {
    assert.deepEqual(profileOf(payload), {});
    assert.equal(profileHash(payload), '44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a');
  }
});

test('contenido y perfil conservan un club con clave propia __proto__', () => {
  const input = JSON.parse('{"clubs":{"__proto__":{"goals":1,"details":{"name":"Club"}}}}');
  const content = contentOf(input);
  const profile = profileOf(input);
  assert.ok(Object.hasOwn(content.clubs, '__proto__'));
  assert.ok(Object.hasOwn(profile, '__proto__'));
  assert.equal(jsonbText(content), '{"clubs": {"__proto__": {"goals": 1}}}');
  assert.equal(jsonbText(profile), '{"__proto__": {"name": "Club"}}');
});

test('los campos volátiles no cambian la huella de contenido; la original sí', () => {
  const p = copy();
  p.timeAgo = { unit: 'days', number: 6 };
  p.clubs['9'].details.customKit = { kitColor1: '00ff00' };
  assert.equal(contentHash(p), CONTENT_REF);
  assert.notEqual(originalHash(p), ORIGINAL_REF);
});

test('los datos del partido sí cambian la huella de contenido', () => {
  const mutations = [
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
  for (const mutate of mutations) {
    const p = copy();
    mutate(p);
    assert.notEqual(contentHash(p), CONTENT_REF, String(mutate));
  }
});

test('contenido-v2: mismos casos límite que las pruebas SQL de la 041', () => {
  for (const payload of [null, [], 1, {}, { players: [] }, { players: null }, { players: 1 }, { players: {} }]) {
    assert.deepEqual(contentOf(payload, 'contenido-v2'), payload);
  }
  const input = JSON.parse(
    '{"playername":1,"players":{"__proto__":{"__proto__":{"playername":null,"otro":{"playername":1}},"a":[],"b":null,"c":2,"d":{"playername":[]}},"a":[],"b":null,"c":2,"d":{}}}',
  );
  const expected = JSON.parse('{"playername":1,"players":{"__proto__":{"__proto__":{"otro":{"playername":1}},"a":[],"b":null,"c":2,"d":{}},"a":[],"b":null,"c":2,"d":{}}}');
  const copy = structuredClone(input);
  assert.deepEqual(contentOf(input, 'contenido-v2'), expected);
  assert.deepEqual(input, copy);
});
