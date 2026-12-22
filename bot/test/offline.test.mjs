// Lo que el bot entiende sin el modelo: es lo que queda cuando se acaba la cuota del día.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { balanceDe } from '../balance.js';
import { crearBot, resolver } from '../bot.js';
import { clave, textoBalance } from '../respuestas.js';

const NOMBRES = ['Nube', 'pirata', 'Lince', 'Zorro_7'];
const banco = (archivo) => JSON.parse(readFileSync(new URL(`./fixtures/${archivo}`, import.meta.url), 'utf8'));
const sinCuota = () => Promise.reject(Object.assign(new Error('sin cuota'), { sinCuota: true }));
const preguntar = (texto) =>
  resolver(
    texto,
    sinCuota,
    () => {},
    async () => NOMBRES,
  );

test('sin cuota responde las preguntas del banco y no contesta otra cosa en las trampas', async () => {
  for (const [texto, tipo, nombres, cantidad, dato, orden] of banco('offline-questions.json')) {
    const o = await preguntar(texto);
    const detalle = `${texto}: ${JSON.stringify(o)}`;
    assert.ok(tipo.split('|').includes(o.motivo ?? o.tipo), detalle);
    if (o.tipo === 'ayuda' || o.tipo === 'aviso') continue;
    if (nombres) assert.deepEqual(o.nombres.map(clave), nombres.map(clave), detalle);
    if (cantidad && o.tipo !== 'ultimo') assert.equal(o.cantidad, cantidad, detalle);
    if (dato) assert.equal(o.datos.map((d) => d.dato).join(), dato, detalle);
    if (orden) assert.equal(o.datos?.map((d) => d.orden).join() ?? o.orden ?? o.lado, orden, detalle);
  }
});

test('en el banco general, sin cuota, lo que no entiende lo dice en vez de contestar otra cosa', async () => {
  let entendidas = 0;
  const casos = banco('questions.json');
  for (const [texto, tipo] of casos) {
    const o = await preguntar(texto);
    if (o.tipo === 'ayuda') continue;
    // "Y el segundo" depende de lo que se dijo antes: avisar que no hay ese filtro también es correcto.
    if (texto !== 'y el segundo?') assert.ok(tipo.split('|').includes(o.motivo ?? o.tipo), `${texto}: ${JSON.stringify(o)}`);
    entendidas++;
  }
  assert.ok(entendidas >= 75, `${entendidas} de ${casos.length}`);
});

test('"remates" son tiros, no regates', async () => {
  for (const texto of ['remates', 'remates de Nube', 'más remates en los últimos 6 partidos', 'cuántos remates hizo Nube']) assert.equal((await preguntar(texto)).datos[0].dato, 'shots', texto);
});

test('si no puede leer los nombres, sigue con lo demás', async () => {
  const errores = [];
  const falla = async () => Promise.reject(new Error('sin red'));
  assert.equal((await resolver('quien falló más tiros', null, (e) => errores.push(e), falla)).datos[0].dato, 'shots_missed');
  assert.equal(errores.length, 1);
});

const fila = (persona, datos = {}) => ({
  person_id: persona,
  position: 'midfielder',
  seconds_played: 5400,
  rating: 7,
  red_cards: 0,
  passes_made: 16,
  pass_attempts: 20,
  goals: 0,
  assists: 0,
  shots: 2,
  tackles_made: 1,
  tackle_attempts: 4,
  ...datos,
});
/** Otros que aciertan entre 70 % y 90 % de los pases y reciben notas de 6 a 8. */
const OTROS = Array.from({ length: 30 }, (_, i) => fila(null, { rating: 6 + (i % 5) / 2, passes_made: 14 + (i % 5), shots: 1 + (i % 4), goals: i % 2 }));

test('señala lo que se alejó de lo habitual, y pocos intentos no alcanzan', () => {
  const b = balanceDe([fila(1, { rating: 9.5, passes_made: 8, shots: 0 })], OTROS);
  assert.deepEqual([b.bien.map((h) => h.nombre), b.mal.map((h) => h.nombre)], [['Calificación'], ['Precisión de pase']]);
  assert.equal(b.mal[0].valor, 0.4);
  assert.deepEqual(balanceDe([fila(1, { passes_made: 1, pass_attempts: 1 })], OTROS).bien, [], '1 de 1 no es una gran precisión');
});

test('hacer poco no es hacerlo mal, y sin referencia lo dice', () => {
  const b = balanceDe([fila(1, { shots: 0, goals: 0, passes_made: 4, pass_attempts: 5 })], OTROS);
  assert.deepEqual(b.mal, []);
  const solo = balanceDe([fila(1)], OTROS.slice(0, 5));
  assert.deepEqual([solo.comparado, solo.bien.length + solo.mal.length], [false, 0]);
  assert.deepEqual(balanceDe([fila(1, { seconds_played: 0, rating: 10 })], OTROS).bien, []);
});

test('la referencia no incluye al propio jugador ni a compañeros ocasionales', () => {
  const propias = Array.from({ length: 40 }, () => fila(1, { rating: 10 }));
  const ocasional = [fila(2, { rating: 1 }), fila(2, { rating: 1 })];
  const con = balanceDe([fila(1, { rating: 9.5 })], [...OTROS, ...propias, ...ocasional]);
  assert.equal(con.bien[0].habitual, balanceDe([fila(1, { rating: 9.5 })], OTROS).bien[0].habitual);
});

test('el texto dice a quién, de qué lado y frente a qué', async () => {
  const partidos = [{ match_id: 'm', outcome: 'win', goals_for: 2, goals_against: 0, opponent_name: 'Rival' }];
  const jugadores = [
    { person_id: 1, person_name: 'Nube' },
    { person_id: 2, person_name: 'Lince' },
  ];
  const h = { tema: 'precision', nombre: 'Pases filtrados*', forma: 'cantidad', valor: 5, habitual: 2.34, z: 2 };
  const personas = [{ ...jugadores[0], partidos: 1, incompletos: 0, comparado: true, bien: [h], mal: [] }];
  const texto = textoBalance([], { partidos, personas }, jugadores, { pedidos: 1 });
  assert.match(texto, /^\*Qué hizo bien y mal · último partido\*\n\*Victoria 2-0\* contra Rival\n\nNube\n✅ Pases filtrados∗: 5 \(habitual: 2,3\)\n\n_Habitual/);
  assert.match(textoBalance(['nube'], { partidos, personas }, jugadores, { lado: 'mal', pedidos: 1 }), /Nada se alejó de lo habitual para mal/);
  assert.match(textoBalance(['lince'], { partidos, personas }, jugadores, { pedidos: 1 }), /Lince: no jugó/);
  assert.match(textoBalance(['Perico'], { partidos, personas }, jugadores, { pedidos: 1 }), /^No encontré a "Perico"/);
  const datos = { balance: async () => ({ partidos, personas }), nombres: async () => jugadores, enlace: (d) => `enlace ${JSON.stringify(d)}` };
  const responder = crearBot(/** @type {any} */ (datos), assert.fail);
  assert.match(await responder('qué hizo bien nube en el último partido'), /Nube\n✅[^]*enlace \{"partido":"m"\}$/);
  assert.match(await responder('qué hizo bien y mal cada jugador en los últimos 3 partidos'), /enlace \{"view":"matches","ultimos":3\}$/);
});

test('un dato ausente no es un cero, y una roja se señala aunque nadie más tenga', () => {
  const sinPases = Array.from({ length: 60 }, () => fila(null, { passes_made: null }));
  assert.equal(balanceDe([fila(1)], [...OTROS, ...sinPases]).bien.length, balanceDe([fila(1)], OTROS).bien.length);
  const iguales = Array.from({ length: 20 }, () => fila(null));
  const b = balanceDe([fila(1, { rating: 4, red_cards: 1 })], iguales);
  assert.deepEqual([b.comparado, b.mal.map((h) => h.nombre)], [true, ['Calificación', 'Rojas']]);
});

test('sin estadísticas guardadas no dice que alguien no jugó', () => {
  const partidos = [{ match_id: 'm' }];
  assert.match(textoBalance(['nube'], { partidos, personas: [] }, [{ person_id: 1, person_name: 'Nube' }], { pedidos: 1 }), /todavía no están guardadas/);
});
