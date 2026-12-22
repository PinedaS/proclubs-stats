// Preguntas que solo nombran un dato, sin decir "quién" ni "más".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cantidadDe, entender } from '../bot.js';
import { COLUMNAS, clave } from '../respuestas.js';

const pide = (texto) => {
  const { tipo, datos, cantidad = null } = entender(texto);
  return tipo === 'dato' ? [datos.map((d) => d.dato).join(), datos[0].orden, cantidad] : tipo;
};

test('un dato solo, con plurales, artículos y otras palabras', () => {
  for (const [texto, dato, cantidad] of [
    ['precisión de pases del último partido', 'pass_accuracy_pct', 1],
    ['Precision de pase', 'pass_accuracy_pct', null],
    ['¿cuál fue la precisión de los pases en el último partido?', 'pass_accuracy_pct', 1],
    ['dame los goles de los últimos 8 partidos', 'goals', 8],
    ['tabla de goles', 'goals', null],
    ['calificaciones del último partido', 'avg_rating', 1],
    ['porcentaje de entradas ganadas', 'tackle_success_pct', null],
    ['entradas ganadas', 'tackles_made', null],
    ['tarjetas rojas', 'red_cards', null],
    ['goles por 90 minutos', 'goals_per90', null],
    ['goles y asistencias del último partido', 'goals,assists', 1],
    ['regates del último partido', 'dribbles_exp', 1],
    ['asistensias', 'assists', null],
    ['balones recuperaos', 'possession_won_exp', null],
    ['porcentage de atajadas', 'save_pct', null],
    ['porcentaje de victorias de los ultimos 12', 'win_pct', 12],
    ['intercepciones cada 90 en los ultimos 9', 'interceptions_exp_p90', 9],
    ['balones perdidos en los últimos 5 partidos', 'possession_lost_exp', 5],
  ])
    assert.deepEqual(pide(texto), [dato, 'mayor', cantidad], texto);
});

test('cada dato se puede pedir por el nombre que muestra el bot', () => {
  for (const c of COLUMNAS) {
    const visible = c.pick ?? c.label;
    if (visible.length < 3) continue;
    const pedido = pide(visible + ' del último partido');
    const [encontrado] = Array.isArray(pedido) ? pedido : [];
    // Dos datos pueden compartir nombre; entonces responde el primero.
    const iguales = COLUMNAS.filter((o) => [o.title, o.label, o.pick].some((n) => n && clave(n) === clave(visible))).map((o) => o.key);
    assert.ok(iguales.includes(encontrado), `${visible}: ${JSON.stringify(pedido)}`);
  }
});

test('conserva el orden cuando sí lo dicen y no inventa un dato', () => {
  assert.deepEqual(pide('peor precisión de pases del último partido'), ['pass_accuracy_pct', 'peor', 1]);
  assert.deepEqual(pide('quién tuvo la mejor precisión de pases en el último partido'), ['pass_accuracy_pct', 'mejor', 1]);
  for (const texto of ['kilómetros del último partido', 'goles y kilómetros del último partido', 'a', 'g', 'de']) assert.ok(!Array.isArray(pide(texto)), texto);
  assert.deepEqual(entender('quien va de ultimo en el ranking'), { tipo: 'mejor', orden: 'peor' });
  assert.deepEqual(entender('Nube contra Lince en goles'), { tipo: 'comparar', nombres: ['Nube', 'Lince'], datos: [{ dato: 'goals', orden: 'mayor' }] });
  for (const texto of ['goleadores contra Bosque', 'más goles en victorias', 'goleadores contra Bosque en goles']) assert.equal(entender(texto).motivo, 'filtro', texto);
  for (const texto of ['el juego de ahorita', 'el partido pasado']) assert.equal(cantidadDe(texto), 1, texto);
  assert.equal(entender('a quien le da mas pases Nube').motivo, 'sin_dato');
  assert.deepEqual(entender('goles en contra del club de los ultimos 9'), { tipo: 'ultimos', cantidad: 9 });
  assert.deepEqual(entender('cuantas faltas ha hecho ese man Pirata'), { tipo: 'jugador', nombres: ['Pirata'], datos: [{ dato: 'fouls_exp', orden: 'mayor' }] });
  assert.deepEqual(entender('¿Cuántos goles hizo Nube en el último partido?'), { tipo: 'reciente', nombres: ['Nube'], cantidad: 1, datos: [{ dato: 'goals', orden: 'mayor' }] });
  assert.ok(!('nombres' in entender('cuántos goles lleva el equipo')));
  assert.equal(entender('quien recibe mas pases').motivo, 'sin_dato');
  assert.notEqual(entender('quién recibió el MVP del último partido').motivo, 'sin_dato');
  assert.ok(!Array.isArray(pide('goles por 60 minutos')), 'un número distinto no es un error de escritura');
  assert.deepEqual(entender('dame los goles del equipo del último partido'), { tipo: 'ultimo' }, 'los de la IA no salen en la lista de jugadores');
  assert.deepEqual(pide('goles del juego de ahorita'), ['goals', 'mayor', 1]);
  assert.equal(entender('Nube contra Lince en goles de los últimos cero partidos').motivo, 'periodo');
  assert.equal(entender('último partido').tipo, 'ultimo');
  for (const texto of ['mejor jugador', 'cómo va la tabla de los mejores', 'ranking', 'ranking de mejor jugador']) assert.deepEqual(entender(texto), { tipo: 'mejor' }, texto);
  assert.equal(entender('precisión de pases en diciembre').motivo, 'periodo');
});
