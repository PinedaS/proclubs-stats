// Comandos con "/": exactos, sin modelo y con ejemplo de uso cuando están mal escritos.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearBot, resolver } from '../bot.js';
import { COLUMNAS, COMANDOS, AYUDA, NOMBRES_CORTOS, textoNombres, textoUso } from '../respuestas.js';

const NOMBRES = ['Nube', 'Nube Azul', 'pirata', 'Lince', 'Zorro_7'];
const pedir = (texto, nombres = async () => NOMBRES) => resolver(texto, () => assert.fail('un comando no usa el modelo'), assert.fail, nombres);
const dato = (d, orden = 'mayor', cantidad = null) => ({ tipo: 'dato', datos: [{ dato: d, orden }], ...(cantidad && { cantidad }) });

test('cada comando pide lo suyo', async () => {
  for (const [texto, esperado] of /** @type {[string, any][]} */ ([
    ['/ayuda', { tipo: 'ayuda', pedida: true }],
    ['/ultimo', { tipo: 'ultimo' }],
    ['/último 1', { tipo: 'ultimo' }],
    ['/ULTIMO 5', { tipo: 'ultimos', cantidad: 5 }],
    ['/ultimos 5 partidos', { tipo: 'ultimos', cantidad: 5 }],
    ['/ ultimo 5', { tipo: 'ultimos', cantidad: 5 }],
    ['/mejor', { tipo: 'mejor' }],
    ['/mejor 20', { tipo: 'mejor', cantidad: 20 }],
    ['/mejor 1', { tipo: 'ultimo' }],
    ['/top asistencias 10', dato('assists', 'mayor', 10)],
    ['/top menos faltas', dato('fouls_exp', 'menor')],
    ['/top goles por 90', dato('goals_per90')],
    ['/top goles por 90 5', dato('goals_per90', 'mayor', 5)],
    ['/top peor precisión de pase 8', dato('pass_accuracy_pct', 'peor', 8)],
    ['/top remates', dato('shots')],
    ['/top mejor calificación media de sus últimos 5 partidos', dato('form_rating', 'mejor')],
    ['/goles 5', dato('goals', 'mayor', 5)],
    ['/jugador pirata', { tipo: 'jugador', nombres: ['pirata'] }],
    ['/jugador Zorro 7', { tipo: 'jugador', nombres: ['Zorro_7'] }],
    ['/jugador zorro 7 3', { tipo: 'reciente', nombres: ['Zorro_7'], cantidad: 3 }],
    ['/jugador Nube Azul 5', { tipo: 'reciente', nombres: ['Nube Azul'], cantidad: 5 }],
    ['/jugador perico', { tipo: 'jugador', nombres: ['perico'] }],
    ['/comparar lince nube azul 10', { tipo: 'comparar', nombres: ['Lince', 'Nube Azul'], cantidad: 10 }],
    ['/comparar Nube y Lince', { tipo: 'comparar', nombres: ['Nube', 'Lince'] }],
    ['/comparar Nube perico', { tipo: 'comparar', nombres: ['Nube', 'perico'] }],
    ['/comparar juan pedro', { tipo: 'comparar', nombres: ['juan', 'pedro'] }],
    ['/bienmal', { tipo: 'balance', nombres: [], cantidad: 1 }],
    ['/bienmal 3', { tipo: 'balance', nombres: [], cantidad: 3 }],
    ['/bien-mal pirata 3', { tipo: 'balance', nombres: ['pirata'], cantidad: 3 }],
    ['/bienmal todos', { tipo: 'balance', nombres: [], cantidad: 1 }],
    ['/datos', { tipo: 'nombres' }],
  ]))
    assert.deepEqual(await pedir(texto), esperado, texto);
});

test('mal escrito explica el uso, sin adivinar ni llamar al modelo', async () => {
  for (const [texto, comando] of [
    ['/', undefined],
    ['/borrar todo', undefined],
    ['//', undefined],
    ['/top', 'top'],
    ['/top velocidad', 'top'],
    ['/top goles y faltas', 'top'],
    ['/top 10 goles', 'top'],
    ['/top goles 0', 'top'],
    ['/ultimo rapido', 'ultimo'],
    ['/ultimo -3', 'ultimo'],
    ['/ultimo 2.5', 'ultimo'],
    ['/mejor delantero', 'mejor'],
    ['/jugador', 'jugador'],
    ['/jugador Nube Lince', 'jugador'],
    ['/comparar Nube', 'comparar'],
    ['/comparar Nube Lince pirata', 'comparar'],
    ['/bienmal Nube 0', 'bienmal'],
    ['/bienmal con', 'bienmal'],
    ['/datos Nube', 'datos'],
  ])
    assert.deepEqual(await pedir(texto), { tipo: 'uso', ...(comando && { comando }) }, texto);
  for (const { nombre, ejemplos } of COMANDOS) for (const ejemplo of ejemplos) assert.ok(textoUso(nombre).includes(ejemplo));
  assert.ok(textoUso(undefined).includes(AYUDA));
});

test('los ejemplos de la ayuda funcionan y /datos solo lista nombres que /top entiende', async () => {
  for (const { ejemplos, uso } of COMANDOS) for (const texto of [uso, ...ejemplos]) assert.notEqual((await pedir(texto, async () => ['A', 'B'])).tipo, 'uso', texto);
  const cortos = Object.values(NOMBRES_CORTOS).flatMap((nombres) => Object.entries(nombres));
  assert.deepEqual(cortos.map(([clave]) => clave).sort(), COLUMNAS.map((c) => c.key).sort(), 'están todos los datos');
  for (const [clave, nombre] of cortos) {
    assert.ok(textoNombres().includes(nombre));
    for (const texto of [`/top ${nombre}`, `/top ${nombre} 5`, `/top menos ${nombre}`])
      assert.deepEqual(
        (await pedir(texto)).datos?.map((d) => d.dato),
        [clave],
        texto,
      );
  }
});

test('responde de principio a fin, y sin nombres sigue con lo demás', async () => {
  const responder = crearBot(/** @type {any} */ ({ nombres: () => Promise.reject(new Error('sin red')) }), () => {}, assert.fail);
  assert.equal(await responder('/ayuda'), AYUDA);
  assert.match(AYUDA, /sin cuota/);
  for (const { uso } of COMANDOS) assert.ok(AYUDA.includes(uso), uso);
  assert.match(await responder('/top'), /^\*Así se usa \/top:\*[^]*\/datos/);
  assert.match(await responder('/datos'), /goles/);
  assert.match(await responder('/jugador Nube'), /No pude leer/);
});
