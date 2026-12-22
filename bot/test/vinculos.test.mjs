// Reconocer y etiquetar jugadores, con cuentas y nombres inventados.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ERROR } from '../respuestas.js';
import { vincular, crearReconocedor, desvincular, etiquetar, guardarVinculos, leerVinculos } from '../vinculos.js';

const PERSONAS = [
  { person_id: 1, person_name: 'Ana' },
  { person_id: 2, person_name: 'Ana_Dos' },
  { person_id: 3, person_name: 'Beto.7' },
  { person_id: 4, person_name: 'Trébol [X]+ Conmigo' },
];
const MIEMBROS = [
  { id: '10001@lid', phoneNumber: '57001@s.whatsapp.net' },
  { id: '10002@lid', phoneNumber: '57002@s.whatsapp.net' },
];
const ENLACE = '\nhttps://ejemplo.test/?jugador=1';

function escenario(t, { respuesta = (p) => `Eco: ${p}${ENLACE}`, participantes = async () => MIEMBROS, personasDe = async () => PERSONAS } = {}) {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'vinculos-'));
  t.after(() => fs.rmSync(carpeta, { recursive: true }));
  const visto = { preguntas: [], notas: [] };
  const atender = crearReconocedor({
    carpeta,
    personasDe,
    anotar: (n) => visto.notas.push(n),
    responder: async (p) => (visto.preguntas.push(p), respuesta(p)),
  });
  return { carpeta, visto, decir: (texto, autor = ['10001:4@lid', '57001@s.whatsapp.net']) => atender({ texto, grupo: 'g', autor, participantes }) };
}

describe('vínculos desde la terminal', () => {
  test('solo el administrador puede cambiar la asociación', async (t) => {
    const { carpeta, decir } = escenario(t);
    assert.equal(vincular(carpeta, '10001@lid', 'ana', PERSONAS), 'Ana');
    if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(carpeta, 'jugadores.json')).mode & 0o777, 0o600);
    for (const texto of ['soy Beto.7', 'olvídame', 'no soy Ana']) await decir(texto);
    assert.equal(await decir('¿quién soy?'), 'Eres Ana.');
    assert.deepEqual(leerVinculos(carpeta), new Map([['10001@lid', 1]]));
    assert.equal(desvincular(carpeta, 'Ana', PERSONAS), 1);
    assert.match(await decir('quién soy'), /administrador/);
  });
  test('rechaza teléfonos, nombres ambiguos, desconocidos y jugadores ocupados', (t) => {
    const { carpeta } = escenario(t);
    const agregar = (id, nombre) => vincular(carpeta, id, nombre, PERSONAS);
    assert.throws(() => agregar('57001@s.whatsapp.net', 'Ana'), /@lid/);
    assert.throws(() => agregar('10001@lid', 'An'));
    assert.throws(() => agregar('10001@lid', 'nadie'));
    agregar('10001@lid', 'Ana');
    assert.throws(() => agregar('10002@lid', 'Ana'), /ya está vinculado/);
  });
  test('distingue una lectura fallida de la falta de vínculo', async (t) => {
    const falla = async () => {
      throw new Error('fallo');
    };
    const { carpeta, decir, visto } = escenario(t, { personasDe: falla });
    guardarVinculos(carpeta, new Map([['10001@lid', 1]]));
    for (const texto of ['mis datos', 'quién soy', 'comparar Ana conmigo', 'datos de @10002']) assert.equal(await decir(texto), ERROR);
    assert.deepEqual(visto.preguntas, []);
    assert.equal(await escenario(t, { participantes: falla }).decir('datos de @10002'), ERROR);
  });
});

describe('reconocer en la pregunta', () => {
  test('una etiqueta y la primera persona pasan a ser el nombre del jugador', async (t) => {
    const { carpeta, decir, visto } = escenario(t);
    guardarVinculos(
      carpeta,
      new Map([
        ['10001@lid', 1],
        ['10002@lid', 3],
      ]),
    );
    for (const p of [
      'datos de @10002',
      'comparar @10001 con @57002',
      'mis datos en el último partido',
      'comparar Ana_Dos conmigo',
      'compararme con @10002',
      'goleadores',
      '/jugador yo 5',
      '/comparar yo @10002',
    ])
      await decir(p);
    assert.deepEqual(visto.preguntas, [
      'datos de Beto.7',
      'comparar Ana con Beto.7',
      'datos de Ana en el último partido',
      'comparar Ana_Dos con Ana',
      'comparar Ana con Beto.7',
      'goleadores',
      '/jugador Ana 5',
      '/comparar Ana Beto.7',
    ]);
  });
  test('un jugador llamado "Yo-Yo" no es quien pregunta', async (t) => {
    const { decir, visto } = escenario(t);
    for (const p of ['/jugador Yo-Yo', '/top yo']) await decir(p);
    assert.deepEqual(visto.preguntas, ['/jugador Yo-Yo', '/top yo']);
  });
  test('sin vínculo explica cómo hacerlo y no calcula nada', async (t) => {
    const { decir, visto } = escenario(t);
    assert.match(await decir('mis datos'), /administrador/);
    assert.match(await decir('datos de @10002'), /esa persona/);
    assert.match(await decir('mis datos', []), /administrador/);
    assert.match(await decir('/jugador yo'), /administrador/);
    assert.deepEqual(visto.preguntas, []);
  });
  test('la mención respeta los símbolos y las palabras del nombre', async (t) => {
    const { carpeta, decir, visto } = escenario(t);
    guardarVinculos(carpeta, new Map([['10002@lid', 4]]));
    assert.deepEqual(await decir('datos de @57002'), { text: `Eco: datos de @10002${ENLACE}`, mentions: ['10002@lid'] });
    assert.deepEqual(visto.preguntas, ['datos de Trébol [X]+ Conmigo']);
  });
  test('si alguien salió del grupo, la mención recibe un aviso sin teléfonos', async (t) => {
    const { carpeta, decir, visto } = escenario(t, { participantes: async () => MIEMBROS.slice(0, 1) });
    guardarVinculos(carpeta, new Map([['10002@lid', 3]]));
    for (const texto of ['datos de @10002', 'datos de @57002', 'soy @57002', 'soy +99 555 222 9876', 'datos de +99 555 222 9876']) {
      const aviso = await decir(texto);
      assert.equal(typeof aviso, 'string', texto);
      assert.doesNotMatch(aviso, /10002|57002|9876/, texto);
    }
    assert.deepEqual(visto, { preguntas: [], notas: [] });
  });
});

describe('etiquetar la respuesta', () => {
  test('solo a los vinculados que están en el grupo', async (t) => {
    const { carpeta, decir } = escenario(t, { respuesta: () => `1. Ana: 3\n2. Ana_Dos: 2\n3. Beto.7: 1${ENLACE}` });
    guardarVinculos(
      carpeta,
      new Map([
        ['10001@lid', 1],
        ['99999@lid', 3],
      ]),
    );
    assert.deepEqual(await decir('goleadores'), { text: `1. @10001: 3\n2. Ana_Dos: 2\n3. Beto.7: 1${ENLACE}`, mentions: ['10001@lid'] });
  });
  test('no confunde nombres parecidos, rivales ni enlaces, y etiqueta una vez a cada uno', () => {
    const etiquetas = new Map([
      ['Ana', '1@lid'],
      ['Ana_Dos', '2@lid'],
      ['Beto.7', '3@lid'],
    ]);
    assert.deepEqual(etiquetar('Victoria 2-1 contra Taller Ana\nGoles: Ana_Dos (2), Ana\nMVP: Ana\nAnabel, Ana.7, Beto.77, BetoX7\nhttps://x.test/Ana', etiquetas), {
      text: 'Victoria 2-1 contra Taller Ana\nGoles: @2 (2), @1\nMVP: @1\nAnabel, Ana.7, Beto.77, BetoX7\nhttps://x.test/Ana',
      mentions: ['2@lid', '1@lid'],
    });
  });
  test('tampoco toca al rival con el resultado en negrita', () => {
    const etiquetas = new Map([['Ana', '1@lid']]);
    assert.equal(
      etiquetar('*Victoria 2-1* contra Ana\n• 2/12 *Empate 1-1* contra Ana (Liga)\n\n*Goles:* Ana', etiquetas).text,
      '*Victoria 2-1* contra Ana\n• 2/12 *Empate 1-1* contra Ana (Liga)\n\n*Goles:* @1',
    );
  });
  test('un aviso con la lista de jugadores no etiqueta a nadie', async (t) => {
    const { carpeta, decir } = escenario(t, { respuesta: () => 'No encontré a "x". Jugadores: Ana y Beto.7.' });
    guardarVinculos(carpeta, new Map([['10001@lid', 1]]));
    assert.equal(await decir('datos de x'), 'No encontré a "x". Jugadores: Ana y Beto.7.');
  });
  test('si algo falla, contesta sin etiquetas', async (t) => {
    const falla = async () => {
      throw new Error('detalle 57001');
    };
    const grupo = escenario(t, { participantes: falla, respuesta: () => `Ana${ENLACE}` });
    guardarVinculos(grupo.carpeta, new Map([['10001@lid', 1]]));
    assert.deepEqual(await grupo.decir('x'), { text: `Ana${ENLACE}`, mentions: [] });
    const datos = escenario(t, { personasDe: falla, respuesta: () => `Ana${ENLACE}` });
    guardarVinculos(datos.carpeta, new Map([['10001@lid', 1]]));
    assert.equal(await datos.decir('x'), `Ana${ENLACE}`);
    const roto = escenario(t);
    fs.writeFileSync(path.join(roto.carpeta, 'jugadores.json'), '{57001');
    assert.equal(await roto.decir('x'), `Eco: x${ENLACE}`);
    assert.doesNotMatch([...grupo.visto.notas, ...datos.visto.notas, ...roto.visto.notas].join(), /57001/);
  });
});
