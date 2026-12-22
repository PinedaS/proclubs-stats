// Textos del bot: reciben datos ya leídos y devuelven texto plano. Sin red ni estado.
import { PODIUM_MIN_MATCHES, fmtDate, fmtNum, fmtPct, metricOptionLabel } from '../dashboard/calc.js';
import { RANKING_COLUMNS } from '../dashboard/metrics.js';

const TIPO = { leagueMatch: 'Liga', playoffMatch: 'Play-off', friendlyMatch: 'Amistoso' };
const RESULTADO = { win: 'Victoria', draw: 'Empate', loss: 'Derrota' };
const lista = new Intl.ListFormat('es-CO');

export const AYUDA = [
  'Puedes preguntarme:',
  '• último partido',
  '• últimos 5 partidos',
  '• mejor jugador',
  '• goleadores',
  '• más asistencias, mejor precisión de pase, peor % de entradas ganadas…',
  '• datos de A',
  '• datos de A en los últimos 5 partidos',
  '• comparar A con B',
].join('\n');
export const ERROR = 'No pude leer los datos en este momento. Intenta de nuevo en unos minutos.';
export const TARDA = 'Estoy tardando más de lo normal. Intenta de nuevo en un minuto.';
export const LARGA = 'La pregunta es muy larga. Escríbela en menos de 300 caracteres.';
export const SIN_AGENTE = `Ahora mismo solo entiendo las preguntas de esta lista.\n${AYUDA}`;
const VER_AYUDA = 'Escribe "ayuda" para ver qué puedes preguntar.';
/** Qué contestar cuando la pregunta se entiende, pero no hay una consulta para ella. */
export const AVISOS = {
  saludo: `¡Hola! Respondo con los stats del equipo.\n${AYUDA}`,
  gracias: '¡Con gusto!',
  periodo: 'No puedo filtrar por fechas, meses ni temporadas. Puedo darte el total o hasta los últimos 10 partidos; en el dashboard sí puedes elegir las fechas.',
  sin_dato: `Ese dato no lo tengo. ${VER_AYUDA}`,
  varios: 'Comparo a dos jugadores a la vez, con todos los partidos. Por ejemplo: comparar A con B.',
  ajena: `Solo respondo sobre los stats del equipo. ${VER_AYUDA}`,
};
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

/** Hasta cuántos partidos caben en una respuesta. */
export const MAX_ULTIMOS = 10;
const diaMes = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'numeric', timeZone: 'America/Bogota' });
const contar = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
/** Promedio de las calificaciones que hay: una ausente no es un cero. */
function promedio(filas, decimales) {
  const notas = filas.filter((f) => f.rating != null).map((f) => Number(f.rating));
  return notas.length ? fmtNum(notas.reduce((suma, n) => suma + n, 0) / notas.length, decimales) : 'sin datos';
}

/** Suma los goles y asistencias de cada persona en varios partidos. */
function sumar(filas) {
  const personas = new Map();
  for (const f of filas) {
    const p = personas.get(f.person_id) ?? { person_name: f.person_name, goals: 0, assists: 0 };
    p.goals += Number(f.goals);
    p.assists += Number(f.assists);
    personas.set(f.person_id, p);
  }
  return [...personas.values()];
}

/** @param {number} pedidos Los que pidió la persona, que pueden ser más de los que se muestran. */
export function textoUltimosPartidos({ partidos, filas }, pedidos) {
  if (!partidos.length) return 'Todavía no hay partidos guardados.';
  const cuantos = (resultado) => partidos.filter((p) => p.outcome === resultado).length;
  const total = (campo) => partidos.reduce((suma, p) => suma + Number(p[campo]), 0);
  const conDatos = new Set(filas.map((f) => f.match_id));
  const sinTerminar = new Set(filas.filter((f) => f.incomplete).map((f) => f.match_id));
  const sinDatos = partidos.filter((p) => !conDatos.has(p.match_id)).length;
  const personas = sumar(filas);
  const lineas = [
    partidos.length === 1 ? 'Último partido' : `Últimos ${partidos.length} partidos`,
    `${contar(cuantos('win'), 'victoria', 'victorias')}, ${contar(cuantos('draw'), 'empate', 'empates')} y ${contar(cuantos('loss'), 'derrota', 'derrotas')} · Goles: ${total('goals_for')} a favor y ${total('goals_against')} en contra`,
    ...partidos.map(
      (p) =>
        `• ${diaMes.format(new Date(p.played_at))} ${RESULTADO[p.outcome] ?? 'Partido'} ${p.goals_for}-${p.goals_against} contra ${p.opponent_name ?? 'un rival sin nombre'} (${TIPO[p.match_type] ?? 'Partido'}${sinTerminar.has(p.match_id) ? ', abandonado' : ''})`,
    ),
  ];
  const goles = conCantidad(personas, 'goals');
  const asistencias = conCantidad(personas, 'assists');
  if (goles.length) lineas.push(`Goles: ${goles.join(', ')}`);
  if (asistencias.length) lineas.push(`Asistencias: ${asistencias.join(', ')}`);
  if (sinDatos) lineas.push(`Faltan las estadísticas de ${contar(sinDatos, 'partido', 'partidos')}.`);
  if (pedidos > MAX_ULTIMOS) lineas.push(`Muestro hasta ${MAX_ULTIMOS} partidos.`);
  return lineas.join('\n');
}

/** Los datos de un jugador en los últimos partidos del club, que pudo no jugar completos. */
export function textoJugadorReciente(nombre, { partidos, filas }, jugadores, pedidos, pedido = null) {
  if (!partidos.length) return 'Todavía no hay partidos guardados.';
  const { aviso, elegidos } = elegir([nombre], jugadores);
  if (aviso) return aviso;
  const [j] = elegidos;
  const suyas = filas.filter((f) => f.person_id === j.person_id);
  const jugados = new Set(suyas.map((f) => f.match_id)).size;
  const uno = partidos.length === 1;
  const periodo = uno ? 'último partido' : `últimos ${partidos.length} partidos`;
  if (!jugados) return `${j.person_name} no aparece en ${uno ? 'el' : 'los'} ${periodo} del equipo.`;
  const suma = (campo) => suyas.reduce((total, f) => total + Number(f[campo]), 0);
  const [p] = partidos;
  const lineas = [
    `${j.person_name} · ${periodo} del equipo`,
    uno ? `${RESULTADO[p.outcome] ?? 'Partido'} ${p.goals_for}-${p.goals_against} contra ${p.opponent_name ?? 'un rival sin nombre'}` : `Jugó: ${jugados} de ${partidos.length}`,
    `${uno ? 'Calificación' : 'Calificación promedio'}: ${promedio(suyas, uno ? 1 : 2)}`,
    `Goles: ${suma('goals')}`,
    `Asistencias: ${suma('assists')}`,
    uno ? `MVP: ${suyas.some((f) => f.is_mom) ? 'sí' : 'no'}` : `MVP: ${suyas.filter((f) => f.is_mom).length}`,
  ];
  if (pedido && !lineas.includes(pedido)) lineas.splice(2, 0, pedido);
  const abandonados = new Set(suyas.filter((f) => f.incomplete).map((f) => f.match_id)).size;
  if (abandonados) lineas.push(uno ? 'Partido abandonado.' : `Incluye ${contar(abandonados, 'partido abandonado', 'partidos abandonados')}.`);
  if (pedidos > MAX_ULTIMOS) lineas.push(`Reviso hasta ${MAX_ULTIMOS} partidos.`);
  return lineas.join('\n');
}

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
  const notas = jugadores
    .filter((j) => Number.isFinite(j.rating))
    .sort((a, b) => b.rating - a.rating)
    .map((j) => `${j.person_name} ${fmtNum(j.rating, 1)}`);
  return [
    ...lineas,
    `Goles: ${goles.length ? goles.join(', ') : 'ninguno de nuestros jugadores'}`,
    `Asistencias: ${asistencias.length ? asistencias.join(', ') : 'ninguna de nuestros jugadores'}`,
    `MVP: ${mvp ? mvp.person_name : 'ninguno de nuestros jugadores'}`,
    ...(notas.length ? [`Calificaciones: ${notas.join(' · ')}`] : []),
  ].join('\n');
}

export function textoMejorJugador({ puestos, minimo }, liderato, alReves = false) {
  if (!puestos.length) return `Nadie llega todavía al mínimo de ${minimo} partidos.`;
  const lineas = puestos.map((p, i) => `${i + 1}. ${p.nombre}: ${fmtNum(p.puntaje, 1)}`);
  if (alReves) lineas.reverse();
  const avisos = liderato.empates.map(({ start, end }) => `Empate técnico entre ${lista.format(puestos.slice(start, end + 1).map((p) => p.nombre))}.`);
  if (!liderato.firme && !liderato.empates.some((e) => e.start === 0)) avisos.push('El primer puesto está por confirmar.');
  return ['Mejor jugador · todos los partidos', ...lineas, ...avisos, `Mínimo para entrar: ${minimo} partidos. ${EN_PRUEBA}`].join('\n');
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

const OTROS = [
  'matches',
  'mom_count',
  'minutes_played',
  'attendance_pct',
  'goal_participation_pct',
  'goal_diff',
  'form_rating',
  'shots',
  'outside_goals_exp',
  'weak_foot_goals_exp',
  'beats_exp',
  'passes_made',
  'cross_pct_exp',
  'possession_lost_exp',
  'possession_won_exp',
  'aerial_duels_won_exp',
  'clean_sheets',
  'fouls_exp',
  'offsides_exp',
  'penalties_conceded_exp',
];
/** Los datos por los que se puede preguntar: los que el ranking muestra por defecto y algunos más. */
export const COLUMNAS = RANKING_COLUMNS.filter((c) => c.important || OTROS.includes(c.key));
export const columnaDe = (dato) => COLUMNAS.find((c) => c.key === dato);
const valor = (fila, columna) => (columna.key.includes('pct') ? fmtPct(fila[columna.key], columna.digits ?? 1) : fmtNum(fila[columna.key], columna.digits ?? 0));
/** "Precisión de pase: 88,1 %" */
export const nombreDe = (fila, columna) => `${metricOptionLabel(columna)}: ${fila[columna.key] == null ? 'sin datos' : valor(fila, columna)}`;

/** 1 si va de menor a mayor. Mejor y peor dependen de si en ese dato más es mejor. */
export const sentido = (columna, orden) => ({ mayor: -1, menor: 1, mejor: columna.better === 'low' ? 1 : -1, peor: columna.better === 'low' ? -1 : 1 })[orden];
const DE_A = { mayor: 'de más a menos', menor: 'de menos a más', mejor: 'de mejor a peor', peor: 'de peor a mejor' };

/** Partidos para entrar a una clasificación: con proporciones, o de menos a más, hace falta un mínimo. */
export function minimoDe(columna, orden, jugadores) {
  if (columna.kind !== 'rate' && sentido(columna, orden) < 0) return 1;
  const delClub = Math.max(1, ...jugadores.map((j) => Number(j.club_matches ?? 0)));
  return Math.min(delClub, Math.max(PODIUM_MIN_MATCHES, Math.ceil(0.15 * delClub)));
}

/** Clasificación por un dato. */
export function textoDato(columna, orden, jugadores, ultimos, pedidos = ultimos) {
  const minimo = minimoDe(columna, orden, jugadores);
  const filas = jugadores.filter((j) => j[columna.key] != null && Number(j.matches) >= minimo).sort((a, b) => (Number(a[columna.key]) - Number(b[columna.key])) * sentido(columna, orden));
  const periodo = !ultimos ? 'todos los partidos' : ultimos === 1 ? 'último partido' : `últimos ${ultimos} partidos`;
  const titulo = `${metricOptionLabel(columna)} · ${periodo}`;
  if (!filas.length) return `${titulo}\nNadie tiene este dato con al menos ${contar(minimo, 'partido', 'partidos')}.`;
  if (columna.kind === 'abs' && sentido(columna, orden) < 0 && filas.every((j) => Number(j[columna.key]) === 0)) return `${titulo}\nTodos están en cero.`;
  const textos = filas.map((j) => valor(j, columna));
  const lineas = filas.map((j, i) => `${textos.indexOf(textos[i]) + 1}. ${j.person_name}: ${textos[i]}${columna.kind === 'abs' ? ` en ${contar(Number(j.matches), 'partido', 'partidos')}` : ''}`);
  const notas = [minimo > 1 && `Con al menos ${minimo} partidos.`, columna.exp && '* Dato experimental: es una aproximación.', pedidos > MAX_ULTIMOS && `Reviso hasta ${MAX_ULTIMOS} partidos.`].filter(
    Boolean,
  );
  return [titulo, `Va ${DE_A[orden]}.`, ...lineas, ...notas].join('\n');
}

/** @param {string | null} [pedido] El dato por el que preguntaron, si no está entre los de siempre. */
export function textoJugador(nombre, { jugadores, puestos, minimo }, pedido = null) {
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
  if (pedido && !lineas.includes(pedido)) lineas.splice(1, 0, pedido);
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
