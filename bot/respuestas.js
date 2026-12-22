// Textos del bot: reciben datos ya leídos y devuelven texto plano. Sin red ni estado.
import { fmtDate, fmtNum } from '../dashboard/calc.js';

const TIPO = { leagueMatch: 'Liga', playoffMatch: 'Play-off', friendlyMatch: 'Amistoso' };
const RESULTADO = { win: 'Victoria', draw: 'Empate', loss: 'Derrota' };
const lista = new Intl.ListFormat('es-CO');

export const AYUDA = ['Puedes preguntarme:', '• último partido', '• mejor jugador', '• goleadores', '• datos de A', '• comparar A con B'].join('\n');
export const ERROR = 'No pude leer los datos en este momento. Intenta de nuevo en unos minutos.';
const EN_PRUEBA = 'El puntaje usa una fórmula en prueba.';

/** Sin tildes, mayúsculas, espacios ni signos, para comparar nombres. */
export const clave = (texto) =>
  String(texto)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

/** Jugadores que coinciden: primero el nombre completo, luego el comienzo y por último una parte. */
export function buscarJugador(nombre, jugadores) {
  const buscado = clave(nombre);
  if (!buscado) return [];
  for (const coincide of [(n) => n === buscado, (n) => n.startsWith(buscado), (n) => n.includes(buscado)]) {
    const encontrados = jugadores.filter((j) => coincide(clave(j.person_name)));
    if (encontrados.length) return encontrados;
  }
  return [];
}

const conCantidad = (jugadores, campo) =>
  jugadores
    .filter((j) => Number(j[campo]) > 0)
    .sort((a, b) => b[campo] - a[campo])
    .map((j) => (Number(j[campo]) > 1 ? `${j.person_name} (${j[campo]})` : j.person_name));

export function textoUltimoPartido(datos) {
  if (!datos) return 'Todavía no hay partidos guardados.';
  const { partido, jugadores } = datos;
  const abandonado = jugadores.some((j) => j.incomplete) ? ' · Abandonado' : '';
  const lineas = [
    `${RESULTADO[partido.outcome] ?? 'Partido'} ${partido.goals_for}-${partido.goals_against} contra ${partido.opponent_name ?? 'un rival sin nombre'}`,
    `${TIPO[partido.match_type] ?? 'Partido'} · ${fmtDate(partido.played_at)}${abandonado}`,
  ];
  if (!jugadores.length) return [...lineas, 'Las estadísticas de los jugadores todavía no están guardadas.'].join('\n');
  const goles = conCantidad(jugadores, 'goals');
  const asistencias = conCantidad(jugadores, 'assists');
  const mvp = jugadores.find((j) => j.is_mom);
  return [
    ...lineas,
    `Goles: ${goles.length ? goles.join(', ') : 'ninguno de nuestros jugadores'}`,
    `Asistencias: ${asistencias.length ? asistencias.join(', ') : 'ninguna de nuestros jugadores'}`,
    `MVP: ${mvp ? mvp.person_name : 'ninguno de nuestros jugadores'}`,
  ].join('\n');
}

export function textoMejorJugador({ puestos, minimo }, liderato) {
  if (!puestos.length) return `Nadie llega todavía al mínimo de ${minimo} partidos.`;
  const lineas = puestos.map((p, i) => `${i + 1}. ${p.nombre}: ${fmtNum(p.puntaje, 1)}`);
  const avisos = liderato.empates.map(({ start, end }) => `Empate técnico entre ${lista.format(puestos.slice(start, end + 1).map((p) => p.nombre))}.`);
  if (!liderato.firme && !liderato.empates.some((e) => e.start === 0)) avisos.push('El primer puesto está por confirmar.');
  return ['Mejor jugador', ...lineas, ...avisos, `Mínimo para entrar: ${minimo} partidos. ${EN_PRUEBA}`].join('\n');
}

/** Los jugadores de esos nombres o, si alguno no está claro, el texto que lo explica. */
function elegir(nombres, jugadores) {
  const elegidos = [];
  for (const nombre of nombres) {
    const encontrados = buscarJugador(nombre, jugadores);
    if (encontrados.length > 1) return { aviso: `Hay varios jugadores que coinciden con "${nombre}": ${lista.format(encontrados.map((j) => j.person_name))}. Escribe el nombre completo.` };
    if (!encontrados.length) return { aviso: `No encontré a "${nombre}". Jugadores: ${lista.format(jugadores.map((j) => j.person_name))}.` };
    elegidos.push(encontrados[0]);
  }
  return { elegidos };
}

const SIN_PUNTAJE = 'sin puntaje';
const puntajeDe = (jugador, puestos) => {
  const puesto = puestos.find((p) => p.id === jugador.person_id);
  return puesto ? fmtNum(puesto.puntaje, 1) : SIN_PUNTAJE;
};

export function textoGoleadores(jugadores) {
  const goleadores = jugadores.filter((j) => Number(j.goals) > 0).sort((a, b) => b.goals - a.goals);
  if (!goleadores.length) return 'Nadie ha marcado goles todavía.';
  const puesto = (j) => goleadores.findIndex((g) => Number(g.goals) === Number(j.goals)) + 1;
  const lineas = goleadores.map((j) => `${puesto(j)}. ${j.person_name}: ${fmtNum(j.goals)} en ${fmtNum(j.matches)} ${Number(j.matches) === 1 ? 'partido' : 'partidos'}`);
  return ['Goleadores · todos los partidos', ...lineas].join('\n');
}

export function textoJugador(nombre, { jugadores, puestos, minimo }) {
  const { aviso, elegidos } = elegir([nombre], jugadores);
  if (aviso) return aviso;
  const [j] = elegidos;
  const puntaje = puntajeDe(j, puestos);
  const lineas = [
    `${j.person_name} · todos los partidos`,
    `Mejor jugador: ${puntaje}`,
    `Partidos: ${fmtNum(j.matches)}`,
    `Calificación: ${fmtNum(j.avg_rating, 2)}`,
    `Goles: ${fmtNum(j.goals)}`,
    `Asistencias: ${fmtNum(j.assists)}`,
    `MVP: ${fmtNum(j.mom_count)}`,
  ];
  if (puntaje === SIN_PUNTAJE) lineas.push(`El puntaje exige al menos ${minimo} partidos.`);
  return [...lineas, EN_PRUEBA].join('\n');
}

export function textoComparar(nombres, { jugadores, puestos, minimo }) {
  const { aviso, elegidos } = elegir(nombres, jugadores);
  if (aviso) return aviso;
  const [a, b] = elegidos;
  if (a.person_id === b.person_id) return 'Elige dos jugadores distintos.';
  const puntaje = (j) => puntajeDe(j, puestos);
  const fila = (titulo, valor) => `${titulo}: ${valor(a)} / ${valor(b)}`;
  const lineas = [
    `${a.person_name} / ${b.person_name}`,
    fila('Mejor jugador', puntaje),
    fila('Partidos', (j) => fmtNum(j.matches)),
    fila('Calificación', (j) => fmtNum(j.avg_rating, 2)),
    fila('Goles', (j) => fmtNum(j.goals)),
    fila('Asistencias', (j) => fmtNum(j.assists)),
    fila('MVP', (j) => fmtNum(j.mom_count)),
  ];
  if (elegidos.some((j) => puntaje(j) === SIN_PUNTAJE)) lineas.push(`El puntaje exige al menos ${minimo} partidos.`);
  return [...lineas, EN_PRUEBA].join('\n');
}
