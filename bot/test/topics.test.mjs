// "Estadísticas de tiro" pregunta por un dato, no por un jugador llamado "tiro".
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearBot, resolver } from '../bot.js';

const NOMBRES = ['Nube', 'Lince', 'Zorro_7'];
const pedir = (texto, nombres = NOMBRES) =>
  resolver(
    texto,
    () => assert.fail('no hace falta el modelo: ' + texto),
    assert.fail,
    async () => nombres,
  );
const datosDe = (p) => p.datos?.map((d) => d.dato).join('+');

test('un tema en singular o en plural nunca se busca como jugador', async () => {
  for (const [temas, dato] of [
    [['tiro', 'tiros', 'disparo', 'remates'], 'shot_conversion_pct'],
    [['tiro al arco', 'tiros a puerta'], 'shot_accuracy_exp_pct'],
    [['pase', 'pases'], 'passes_made'],
    [['pase filtrado', 'pases filtrados'], 'through_passes_exp'],
    [['entrada', 'barridas', 'quite'], 'tackles_made'],
    [['regate', 'gambetas'], 'dribbles_exp'],
    [['falta', 'faltas'], 'fouls_exp'],
    [['intercepción'], 'interceptions_exp'],
    [['atajada', 'paradas'], 'saves'],
    [['tarjeta roja', 'rojas'], 'red_cards'],
    [['tarjetas'], 'yellow_cards_exp+red_cards'],
    [['MVP'], 'mom_count'],
    [['centros'], 'cross_pct_exp'],
    [['la defensa', 'defensa'], 'tackles_made+interceptions_exp+possession_won_exp'],
    [['ataque'], 'goals+assists+shots'],
    [['tiro fallado', 'gol fallado', 'goles fallados'], 'shots_missed'],
    [['goles, asistencias, tiros y pases'], 'goals+assists+shots+passes_made'],
    [['precisión de pase'], 'pass_accuracy_pct'],
  ])
    for (const tema of temas)
      for (const frase of ['estadísticas de X en el último partido', 'datos de X de los últimos 5 partidos', 'stats de X hoy', 'Estadísticas de X']) {
        const p = /** @type {any} */ (await pedir(frase.replace('X', tema)));
        assert.equal(p.tipo, 'dato', `${frase} ${tema}`);
        assert.equal(datosDe(p), dato, `${frase} ${tema}`);
      }
  assert.deepEqual(await pedir('estadísticas sobre tiros del último partido'), { tipo: 'dato', datos: [{ dato: 'shot_conversion_pct', orden: 'mayor' }], cantidad: 1 });
  assert.deepEqual(await pedir('datos de los partidos'), { tipo: 'ultimos', cantidad: 5 });
  assert.deepEqual(await pedir('datos de velocidad'), { tipo: 'aviso', motivo: 'sin_dato' });
  assert.equal(datosDe(await pedir('/top tiro 5')), 'shots');
  assert.deepEqual(await pedir('/top tiros menos 5'), { tipo: 'uso', comando: 'top' });
  assert.deepEqual(await pedir('estadísticas de menos tiros'), { tipo: 'dato', datos: [{ dato: 'shots', orden: 'menor' }] });
  assert.equal(datosDe(await pedir('tiros del último partido')), 'shots');
});

test('los jugadores mandan, y se puede pedir un tema de uno', async () => {
  assert.deepEqual(await pedir('datos de Tiro', ['Tiro', 'Nube']), { tipo: 'jugador', nombres: ['Tiro'] });
  assert.deepEqual(await pedir('datos de Nube'), { tipo: 'jugador', nombres: ['Nube'] });
  assert.equal(datosDe(await pedir('estadísticas de defensa de Nube en el último partido')), 'tackles_made+interceptions_exp+possession_won_exp');
  assert.deepEqual(await pedir('datos de fulanito'), { tipo: 'jugador', nombres: ['fulanito'] });
  assert.deepEqual(await pedir('estadísticas de tiro de Nube en los últimos 5 partidos'), { tipo: 'reciente', nombres: ['Nube'], cantidad: 5, datos: [{ dato: 'shots', orden: 'mayor' }] });
});

const fila = (id, nombre, goals, shots) => ({ person_id: id, person_name: nombre, matches: 1, club_matches: 1, goals, shots, shot_conversion_pct: shots ? (100 * goals) / shots : null });
test('los tiros dicen cuántos fueron gol, y quien no tiró no recibe medalla', async () => {
  const jugadores = [fila(1, 'Nube', 2, 3), fila(2, 'Lince', 1, 3), fila(3, 'Zorro_7', 0, 0)];
  const decir = crearBot(/** @type {any} */ ({ nombres: async () => jugadores, jugadores: async () => jugadores, enlace: () => 'https://x' }), assert.fail);
  assert.match(await decir('tiros del último partido'), /🥇 Nube: 3 \(2 goles, 67\s%\)\n🥇 Lince: 3 \(1 gol, 33\s%\)\n3\. Zorro_7: 0/);
  assert.match(await decir('estadísticas de tiro en el último partido'), /🥇 Nube: 66,7\s% \(2 de 3 tiros\)\n🥈 Lince[^]*_Sin tiros: Zorro_7_/);
  const nadie = crearBot(/** @type {any} */ ({ nombres: async () => jugadores, jugadores: async () => jugadores.slice(2), enlace: () => 'https://x' }), assert.fail);
  assert.match(await nadie('estadísticas de tiro en el último partido'), /Nadie tiró\./);
});
