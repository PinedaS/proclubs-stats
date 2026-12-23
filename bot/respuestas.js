// Textos del bot: reciben datos ya leídos y devuelven texto con el formato de WhatsApp (*negrita*, _cursiva_). Sin red ni estado.
import { PODIUM_MIN_MATCHES, fmtDate, fmtNum, fmtPct, metricOptionLabel } from '../dashboard/calc.js';
import { conProporcion, llevaNota, notaEquipo } from './proporciones.js';
import { RANKING_COLUMNS } from '../dashboard/metrics.js';

const TIPO = { leagueMatch: 'Liga', playoffMatch: 'Play-off', friendlyMatch: 'Amistoso' };
const RESULTADO = { win: 'Victoria', draw: 'Empate', loss: 'Derrota' };
const lista = new Intl.ListFormat('es-CO');
const negrita = (texto) => `*${texto}*`;
const cursiva = (texto) => `_${texto}_`;
const campo = (nombre, valor) => `${negrita(`${nombre}:`)} ${valor}`;
/** El nombre de un dato. WhatsApp usa * para la negrita, así que la marca de experimental va con otro asterisco. */
const rotulo = (columna) => metricOptionLabel(columna).replaceAll('*', '∗');
const MEDALLAS = ['🥇', '🥈', '🥉'];
const puestoDe = (n, medallas) => (medallas && MEDALLAS[n - 1]) || `${n}.`;
/** Une bloques con una línea en blanco; los vacíos no dejan hueco. */
const bloques = (...partes) =>
  partes
    .map((lineas) => lineas.filter(Boolean).join('\n'))
    .filter(Boolean)
    .join('\n\n');

/** Los comandos, en el orden de la ayuda. "que" completa la frase «uso: qué». */
export const COMANDOS = [
  { nombre: 'ultimo', uso: '/ultimo 5', que: 'los últimos partidos; sin número, el último', ejemplos: ['/ultimo', '/ultimo 5'] },
  { nombre: 'mejor', uso: '/mejor 20', que: 'la clasificación de Mejor jugador', ejemplos: ['/mejor', '/mejor 20'] },
  { nombre: 'top', uso: '/top asistencias 10', que: 'la tabla de un dato', ejemplos: ['/top asistencias', '/top menos faltas 10'] },
  { nombre: 'jugador', uso: '/jugador A 5', que: 'los datos de un jugador', ejemplos: ['/jugador A', '/jugador A 5'] },
  { nombre: 'comparar', uso: '/comparar A B 10', que: 'dos jugadores frente a frente', ejemplos: ['/comparar A B', '/comparar A B 10'] },
  { nombre: 'bienmal', uso: '/bienmal A 3', que: 'qué hizo bien y mal; sin nombre, todos', ejemplos: ['/bienmal', '/bienmal A 3'] },
  { nombre: 'datos', uso: '/datos', que: 'los datos que puedes pedir', ejemplos: ['/datos'] },
  { nombre: 'ayuda', uso: '/ayuda', que: 'esta lista', ejemplos: ['/ayuda'] },
];
const NUMERO_FINAL = cursiva('El número del final son los últimos partidos. En su lugar puedes poner una fecha: hoy, ayer, esta semana, sábado, 20/12…');
export const AYUDA = [
  '*Comandos:*',
  cursiva('Funcionan siempre. Son más útiles cuando el agente que entiende las frases libres se queda sin cuota, que vuelve a las 7 p. m.'),
  '',
  ...COMANDOS.map(({ uso, que }) => `• ${uso}: ${que}`),
  '',
  NUMERO_FINAL,
  '',
  '*También entiendo frases:*',
  '• quién tiene más goles en los últimos 10 partidos',
  '• pases de cada jugador hoy',
  '• qué hizo mal A en el último partido',
].join('\n');
/** Cómo se escribe un comando, o cuáles hay si no existe. */
export function textoUso(nombre) {
  const comando = COMANDOS.find((c) => c.nombre === nombre);
  if (!comando) return `No conozco ese comando.\n\n${AYUDA}`;
  const nota = nombre === 'top' ? 'Escribe /datos para ver los nombres de los datos.' : null;
  return bloques(
    [`*Así se usa /${nombre}:* ${comando.que}`],
    comando.ejemplos.map((e) => `• ${e}`),
    [comando.ejemplos.length > 1 && NUMERO_FINAL, nota && cursiva(nota)],
  );
}
export const ERROR = 'No pude leer los datos en este momento. Intenta de nuevo en unos minutos.';
export const TARDA = 'Estoy tardando más de lo normal. Intenta de nuevo en un minuto.';
export const LARGA = 'La pregunta es muy larga. Escríbela en menos de 300 caracteres.';
export const SIN_AGENTE = `Ahora mismo solo entiendo las preguntas de esta lista.\n\n${AYUDA}`;
export const SIN_CUOTA =
  'No entendí esa pregunta y por hoy se acabó la cuota del agente que me ayuda con las frases libres. Vuelve a las 7 p. m.\n\nMientras tanto, prueba con un comando, como /top pases 5. Escribe /ayuda para verlos todos.';
const VER_AYUDA = 'Escribe /ayuda para ver qué puedes preguntar.';
/** Qué contestar cuando la pregunta se entiende, pero no hay una consulta para ella. */
export const AVISOS = {
  saludo: `¡Hola! Respondo con los stats del equipo.\n\n${AYUDA}`,
  gracias: '¡Con gusto!',
  periodo:
    'No puedo separar ese periodo.\n\n*Prueba así:*\n• goleadores de hoy\n• mejor jugador de esta semana\n• pases del 20/12\n• mejor jugador en los últimos 8 partidos\n\nPara otros periodos, usa el dashboard.',
  filtro: 'Todavía no separo por tipo de partido, posición, rival ni mínimo de partidos.\n\n*Prueba así:*\n• goleadores\n• goleadores en los últimos 20 partidos\n\nEn el dashboard hay más filtros.',
  sin_dato: `Ese dato no lo tengo. ${VER_AYUDA}`,
  varios: 'Comparo a dos jugadores a la vez. Por ejemplo: comparar A con B en los últimos 10 partidos.',
  ajena: `Solo respondo sobre los stats del equipo. ${VER_AYUDA}`,
};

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
    .filter((j) => Number.isFinite(Number(j[campo])) && Number(j[campo]) > 0)
    .sort((a, b) => b[campo] - a[campo])
    .map((j) => (Number(j[campo]) > 1 ? `${j.person_name} (${j[campo]})` : j.person_name));

/** Cuántos partidos se escriben uno por uno. */
const MAX_ULTIMOS = 10;
/** Hasta cuántos partidos recientes se puede recortar: lo mismo que acepta un enlace al dashboard. */
export const MAX_FILTRO = 100;
const LIMITE = cursiva(`Reviso hasta ${MAX_FILTRO} partidos.`);
const conLimite = (texto, pedidos) => (pedidos > MAX_FILTRO ? `${texto}\n${LIMITE}` : texto);
/** "hoy (22/12), 4 partidos" */
const conFecha = (fecha, n) => `${fecha}, ${contar(n, 'partido', 'partidos')}`;
export const textoSinPartidos = (fecha) => `No hay partidos guardados: ${fecha}.`;
export const textoSinTemporada = (fecha) => `No tengo registrada la ${fecha.replace(/^esta /, '')}.`;
/** " · últimos 8 partidos", con los que de verdad hay. */
function periodoDe(ultimos, jugadores = [], fecha = null) {
  if (fecha) return ` · ${conFecha(fecha, ultimos)}`;
  const hay = Math.max(0, ...jugadores.map((j) => Number(j.club_matches ?? 0)));
  const n = ultimos && hay ? Math.min(ultimos, hay) : ultimos;
  return !n ? '' : n === 1 ? ' · último partido' : ` · últimos ${n} partidos`;
}
const diaMes = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'numeric', timeZone: 'America/Bogota' });
const contar = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
/** Promedio de las calificaciones que hay: una ausente no es un cero. */
function promedio(filas, decimales) {
  const notas = filas
    .filter((f) => f.rating != null)
    .map((f) => Number(f.rating))
    .filter(Number.isFinite);
  return notas.length ? fmtNum(notas.reduce((suma, n) => suma + n, 0) / notas.length, decimales) : 'sin datos';
}

/** "*Victoria 3-1* contra Rival". etiquetar() reconoce esta forma para no tocar el nombre del rival. */
const marcador = (p) => {
  const favor = Number.isFinite(Number(p.goals_for ?? NaN)) ? p.goals_for : '—';
  const contra = Number.isFinite(Number(p.goals_against ?? NaN)) ? p.goals_against : '—';
  return `${negrita(`${RESULTADO[p.outcome] ?? 'Partido'} ${favor}-${contra}`)} contra ${p.opponent_name ?? 'un rival sin nombre'}`;
};

const valorHallado = (h, valor) => (h.forma === 'porcentaje' ? fmtPct(100 * valor, 0) : fmtNum(valor, h.forma === 'promedio' || !Number.isInteger(valor) ? 1 : 0));
const LADOS = { bien: '✅', mal: '⚠️' };
/**
 * Qué hizo bien y mal cada uno, frente a lo habitual en su posición.
 * @param {string[]} nombres Vacío: todos los que jugaron.
 * @param {{ partidos: any[], personas: any[] }} balance
 * @param {any[]} jugadores Todos los del club: quien no jugó también existe.
 * @param {{ lado?: 'bien' | 'mal' | null, pedidos: number, fecha?: string | null }} opciones
 */
export function textoBalance(nombres, { partidos, personas }, jugadores, { lado = null, pedidos, fecha = null }) {
  if (!partidos.length) return conLimite('Todavía no hay partidos guardados.', pedidos);
  const { aviso, elegidos } = nombres.length ? elegir(nombres, jugadores) : { aviso: null, elegidos: personas };
  if (aviso) return aviso;
  const uno = partidos.length === 1;
  const periodo = fecha ? conFecha(fecha, partidos.length) : uno ? 'último partido' : `últimos ${partidos.length} partidos`;
  if (!personas.length) return conLimite('Las estadísticas de los jugadores todavía no están guardadas.', pedidos);
  const maximo = nombres.length ? 3 : 2;
  const lados = lado ? [lado] : ['bien', 'mal'];
  let experimental = false;
  const partes = elegidos.map(({ person_id, person_name }) => {
    const p = personas.find((x) => x.person_id === person_id);
    if (!p) return [`${person_name}: no jugó`];
    const lineas = lados.flatMap((l) =>
      p[l].slice(0, maximo).map((h) => {
        experimental ||= h.nombre.includes('*');
        return `${LADOS[l]} ${h.nombre.replaceAll('*', '∗')}: ${valorHallado(h, h.valor)} (habitual: ${valorHallado(h, h.habitual)})`;
      }),
    );
    const nada = !p.comparado
      ? 'Faltan partidos de otros en su posición para comparar.'
      : lado
        ? `Nada se alejó de lo habitual ${lado === 'bien' ? 'para bien' : 'para mal'}.`
        : 'Todo cerca de lo habitual.';
    return [`${person_name}${uno || p.partidos === partidos.length ? '' : ` · jugó ${p.partidos} de ${partidos.length}`}`, ...(lineas.length ? lineas : [nada])];
  });
  const abandonado = personas.some((p) => p.incompletos);
  return bloques([negrita(`Qué hizo ${lado ?? 'bien y mal'} · ${periodo}`), uno && marcador(partidos[0])], ...partes, [
    cursiva('Habitual: lo de compañeros y rivales en su misma posición, en los mismos minutos.'),
    experimental && cursiva('∗ Dato experimental.'),
    abandonado && cursiva(uno ? 'Partido abandonado.' : 'Incluye partidos abandonados.'),
    pedidos > MAX_FILTRO && LIMITE,
  ]);
}

/** Un total del jugador con su proporción. */
const totalDe = (j, dato, corto = false) => conProporcion(j, { key: dato, kind: 'abs' }, fmtNum(j[dato]), corto);

const mayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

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
export function textoUltimosPartidos({ partidos, filas }, pedidos, fecha = null) {
  if (!partidos.length) return conLimite('Todavía no hay partidos guardados.', pedidos);
  const cuantos = (resultado) => partidos.filter((p) => p.outcome === resultado).length;
  const total = (campo) => {
    const suma = partidos.reduce((suma, p) => suma + Number(p[campo] ?? NaN), 0);
    return Number.isFinite(suma) ? suma : '—';
  };
  const conDatos = new Set(filas.map((f) => f.match_id));
  const sinTerminar = new Set(filas.filter((f) => f.incomplete).map((f) => f.match_id));
  const sinDatos = partidos.filter((p) => !conDatos.has(p.match_id)).length;
  const personas = sumar(filas);
  const goles = conCantidad(personas, 'goals');
  const asistencias = conCantidad(personas, 'assists');
  const encabezado = [
    negrita(fecha ? mayuscula(conFecha(fecha, partidos.length)) : partidos.length === 1 ? 'Último partido' : `Últimos ${partidos.length} partidos`),
    `${contar(cuantos('win'), 'victoria', 'victorias')}, ${contar(cuantos('draw'), 'empate', 'empates')} y ${contar(cuantos('loss'), 'derrota', 'derrotas')}${partidos.length > 1 ? ` (${fmtPct((100 * cuantos('win')) / partidos.length, 0)} ganados)` : ''} · Goles: ${total('goals_for')} a favor y ${total('goals_against')} en contra`,
  ];
  const resultados = [
    ...partidos.slice(0, MAX_ULTIMOS).map((p) => {
      const fecha = new Date(p.played_at ?? NaN);
      return `• ${Number.isFinite(fecha.getTime()) ? diaMes.format(fecha) : '—'} ${marcador(p)} (${TIPO[p.match_type] ?? 'Partido'}${sinTerminar.has(p.match_id) ? ', abandonado' : ''})`;
    }),
    partidos.length > MAX_ULTIMOS && `…y ${partidos.length - MAX_ULTIMOS} más`,
  ];
  return bloques(
    encabezado,
    resultados,
    [goles.length && campo('Goles', goles.join(', ')), asistencias.length && campo('Asistencias', asistencias.join(', '))],
    [sinDatos && cursiva(`Faltan las estadísticas de ${contar(sinDatos, 'partido', 'partidos')}.`), pedidos > MAX_FILTRO && LIMITE],
  );
}

/** Los datos de un jugador en los últimos partidos del club, que pudo no jugar completos. */
export function textoJugadorReciente(nombre, { partidos, filas }, jugadores, pedidos, extras = [], fecha = null) {
  if (!partidos.length) return conLimite('Todavía no hay partidos guardados.', pedidos);
  const { aviso, elegidos } = elegir([nombre], jugadores);
  if (aviso) return aviso;
  const [j] = elegidos;
  const suyas = filas.filter((f) => f.person_id === j.person_id);
  const jugados = new Set(suyas.map((f) => f.match_id)).size;
  const uno = partidos.length === 1;
  const periodo = fecha ? conFecha(fecha, partidos.length) : uno ? 'último partido' : `últimos ${partidos.length} partidos`;
  if (!jugados && fecha) return `${j.person_name} no jugó · ${periodo} del equipo.`;
  if (!jugados) return conLimite(`${j.person_name} no aparece en ${uno ? 'el' : 'los'} ${periodo} del equipo.`, pedidos);
  const avisos = [];
  const abandonados = new Set(suyas.filter((f) => f.incomplete).map((f) => f.match_id)).size;
  if (abandonados) avisos.push(cursiva(uno ? 'Partido abandonado.' : `Incluye ${contar(abandonados, 'partido abandonado', 'partidos abandonados')}.`));
  if (pedidos > MAX_FILTRO) avisos.push(LIMITE);
  if (extras.length) return bloques([`${j.person_name} · ${periodo}`], extras, avisos);
  const suma = (campo) => {
    const total = suyas.reduce((total, f) => total + Number(f[campo] ?? NaN), 0);
    return Number.isFinite(total) ? total : '—';
  };
  const [p] = partidos;
  // Los mismos nombres que usa el resumen de un jugador, para calcular sus proporciones.
  const totales = {
    matches: jugados,
    club_matches: partidos.length,
    goals: suma('goals'),
    shots: suma('shots'),
    assists: suma('assists'),
    team_goals: partidos.filter((x) => suyas.some((f) => f.match_id === x.match_id)).reduce((total, x) => total + Number(x.goals_for ?? NaN), 0),
    mom_count: suyas.filter((f) => f.is_mom).length,
  };
  const escrito = (dato) => conProporcion(totales, { key: dato, kind: 'abs' }, String(totales[dato]));
  return bloques(
    [`${j.person_name} · ${periodo} del equipo`, uno && marcador(p)],
    [
      !uno && campo('Jugó', escrito('matches')),
      campo(`Calificación${uno ? '' : ' promedio'}`, promedio(suyas, uno ? 1 : 2)),
      campo('Goles', escrito('goals')),
      campo('Asistencias', escrito('assists')),
      campo('MVP', uno ? (totales.mom_count ? 'sí' : 'no') : escrito('mom_count')),
    ],
    avisos,
  );
}

export function textoUltimoPartido(datos) {
  if (!datos) return 'Todavía no hay partidos guardados.';
  const { partido, jugadores } = datos;
  const abandonado = jugadores.some((j) => j.incomplete) ? ' · Abandonado' : '';
  const fecha = new Date(partido.played_at ?? NaN);
  const encabezado = [marcador(partido), `${TIPO[partido.match_type] ?? 'Partido'} · ${Number.isFinite(fecha.getTime()) ? fmtDate(fecha) : '—'}${abandonado}`];
  if (!jugadores.length) return bloques(encabezado, ['Las estadísticas de los jugadores todavía no están guardadas.']);
  const goles = conCantidad(jugadores, 'goals');
  const asistencias = conCantidad(jugadores, 'assists');
  const mvp = jugadores.find((j) => j.is_mom);
  const notas = jugadores
    .filter((j) => Number.isFinite(j.rating))
    .sort((a, b) => b.rating - a.rating)
    .map((j) => `${j.person_name} ${fmtNum(j.rating, 1)}`);
  return bloques(encabezado, [
    goles.length && campo('Goles', goles.join(', ')),
    asistencias.length && campo('Asistencias', asistencias.join(', ')),
    campo('MVP', mvp ? mvp.person_name : 'no fue nuestro'),
    notas.length && campo('Calificaciones', notas.join(' · ')),
  ]);
}

/** @param {{ alReves?: boolean, ultimos?: number | null, pedidos?: number, fecha?: string | null }} [recorte] */
export function textoMejorJugador({ puestos, minimo, jugadores }, liderato, { alReves = false, ultimos = null, pedidos, fecha = null } = {}) {
  const titulo = `${negrita('Mejor jugador')}${periodoDe(ultimos, jugadores, fecha)}`;
  if (!puestos.length)
    return conLimite(`${titulo}\n\nNadie llega todavía al mínimo de ${minimo} partidos.${ultimos ? ` Prueba con "mejor calificación en los últimos ${ultimos} partidos".` : ''}`, pedidos);
  const lineas = puestos.map((p, i) => `${puestoDe(i + 1, !alReves)} ${p.nombre}: ${fmtNum(p.puntaje, 1)}`);
  // El mínimo y la fórmula se explican en el enlace.
  if (alReves) lineas.reverse();
  const avisos = liderato.empates.map(({ start, end }) => campo('Empate técnico', lista.format(puestos.slice(start, end + 1).map((p) => p.nombre))));
  if (!liderato.firme && !liderato.empates.some((e) => e.start === 0)) avisos.push(cursiva('Primer puesto por confirmar'));
  if (pedidos > MAX_FILTRO) avisos.push(LIMITE);
  return bloques([titulo], lineas, avisos);
}

/** Los jugadores de esos nombres o, si alguno no está claro, el texto que lo explica. */
export function elegir(nombres, jugadores) {
  const elegidos = [];
  for (const nombre of nombres) {
    const encontrados = buscarJugador(nombre, jugadores);
    if (encontrados.length > 1) return { aviso: `Hay varios jugadores que coinciden con "${nombre}": ${lista.format(encontrados.map((j) => j.person_name))}. Escribe el nombre completo.` };
    if (!encontrados.length) return { aviso: `No encontré a "${nombre}". Jugadores: ${lista.format(jugadores.map((j) => j.person_name))}. Si es un dato, mira cómo se llama con /datos.` };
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
  'shots_missed',
  'outside_goals_exp',
  'weak_foot_goals_exp',
  'beats_exp',
  'passes_made',
  'passes_failed',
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
/** Nombres cortos para /top. Una prueba exige que estén todos los datos. @type {Record<string, Record<string, string>>} */
export const NOMBRES_CORTOS = {
  General: {
    matches: 'partidos',
    minutes_played: 'minutos',
    avg_rating: 'calificación',
    form_rating: 'forma',
    mom_count: 'mvp',
    mom_pct: '% mvp',
    win_pct: '% victorias',
    attendance_pct: 'presencia',
    goal_diff: 'diferencia de gol',
  },
  Ataque: {
    goals: 'goles',
    assists: 'asistencias',
    goal_contributions: 'g+a',
    goal_participation_pct: 'participación en goles',
    second_assists_exp: 'segundas asistencias',
    shots: 'tiros',
    shots_missed: 'tiros sin gol',
    shot_conversion_pct: 'conversión',
    shot_accuracy_exp_pct: 'puntería',
    outside_goals_exp: 'goles de afuera',
    weak_foot_goals_exp: 'goles pierna mala',
    dribbles_exp: 'regates',
    beats_exp: 'rivales superados',
  },
  Pases: {
    pass_accuracy_pct: 'precisión',
    passes_made: 'pases',
    passes_failed: 'pases fallados',
    through_passes_exp: 'filtrados',
    cross_pct_exp: '% centros',
    possession_lost_exp: 'balones perdidos',
  },
  Defensa: {
    tackles_made: 'entradas',
    tackle_success_pct: '% entradas',
    interceptions_exp: 'intercepciones',
    possession_won_exp: 'recuperaciones',
    aerial_duels_won_exp: 'duelos aéreos',
    clean_sheets: 'vallas invictas',
    saves: 'atajadas',
    save_pct: '% atajadas',
  },
  Disciplina: {
    fouls_exp: 'faltas',
    yellow_cards_exp: 'amarillas',
    red_cards: 'rojas',
    penalties_conceded_exp: 'penales cometidos',
    offsides_exp: 'fuera de juego',
    out_of_position_pct_exp: 'fuera de posición',
    oop_sev3_p90_exp: 'avisos graves',
  },
  'Por 90 minutos': {
    goals_per90: 'goles por 90',
    assists_per90: 'asistencias por 90',
    ga_per90: 'g+a por 90',
    dribbles_exp_p90: 'regates por 90',
    possession_lost_exp_p90: 'balones perdidos por 90',
    tackles_made_p90: 'entradas por 90',
    interceptions_exp_p90: 'intercepciones por 90',
    possession_won_exp_p90: 'recuperaciones por 90',
    fouls_exp_p90: 'faltas por 90',
  },
};
export const textoNombres = () =>
  bloques(
    [negrita('Datos para /top')],
    Object.entries(NOMBRES_CORTOS).map(([grupo, nombres]) => campo(grupo, Object.values(nombres).join(', '))),
    [cursiva('Por ejemplo: /top menos faltas 10')],
  );
export const columnaDe = (dato) => COLUMNAS.find((c) => c.key === dato);
const valorDe = (fila, columna) => (columna.key.includes('pct') ? fmtPct(fila[columna.key], columna.digits ?? 1) : fmtNum(fila[columna.key], columna.digits ?? 0));
/** "23 de 26 (88 %)" */
const completo = (fila, columna, corto = false) => (fila[columna.key] == null ? 'sin datos' : conProporcion(fila, columna, valorDe(fila, columna), corto));
/** "*Precisión de pase:* 88,1 % (23 de 26)" */
export const nombreDe = (fila, columna) => campo(rotulo(columna), completo(fila, columna));

/** 1 si va de menor a mayor. Mejor y peor dependen de si en ese dato más es mejor. */
export const sentido = (columna, orden) => ({ mayor: -1, menor: 1, mejor: columna.better === 'low' ? 1 : -1, peor: columna.better === 'low' ? -1 : 1 })[orden];
/** Solo se aclara el orden que no se da por hecho. */
const DE_A = { mayor: '', menor: ' (de menos a más)', mejor: '', peor: ' (de peor a mejor)' };

/** Con tan pocos partidos, o tan poca diferencia entre quien más y quien menos jugó, todos van en la misma tabla. */
const POCOS_PARTIDOS = 10;
const POCA_DIFERENCIA = 3;
const tieneDato = (columna) => (j) => j[columna.key] != null && Number.isFinite(Number(j[columna.key]));

/** Partidos para entrar a una clasificación: con proporciones, o de menos a más, hace falta un mínimo si hay muchos partidos. */
export function minimoDe(columna, orden, jugadores) {
  if (columna.kind !== 'rate' && sentido(columna, orden) < 0) return 1;
  const delClub = Math.max(1, ...jugadores.map((j) => Number(j.club_matches ?? 0)));
  const jugados = jugadores.filter(tieneDato(columna)).map((j) => Number(j.matches));
  // La diferencia es entre dos o más: el único con el dato sigue necesitando el mínimo.
  const parejos = jugados.length > 1 && Math.max(...jugados) - Math.min(...jugados) <= POCA_DIFERENCIA;
  if (delClub <= POCOS_PARTIDOS || parejos) return 1;
  return Math.min(delClub, Math.max(PODIUM_MIN_MATCHES, Math.ceil(0.15 * delClub)));
}

/** Clasificación por un dato. */
export function textoDato(columna, orden, jugadores, ultimos, pedidos = ultimos, fecha = null, fallados = false) {
  const minimo = minimoDe(columna, orden, jugadores);
  const filas = jugadores.filter((j) => tieneDato(columna)(j) && Number(j.matches) >= minimo).sort((a, b) => (Number(a[columna.key]) - Number(b[columna.key])) * sentido(columna, orden));
  const periodo = periodoDe(ultimos, jugadores, fecha);
  const titulo = `${negrita(rotulo(columna))}${periodo}${DE_A[orden]}`;
  // En un recorte largo, quien jugó mucho menos también se ve, sin puesto.
  const pocos = ultimos && minimo > 1 ? jugadores.filter((j) => tieneDato(columna)(j) && Number(j.matches) < minimo) : [];
  const sinTiros = columna.key === 'shot_conversion_pct' && ultimos ? jugadores.filter((j) => Number(j.matches) > 0 && j.shots != null && Number(j.shots) === 0) : [];
  if (!filas.length && !pocos.length && sinTiros.length) return conLimite(`${titulo}\n\nNadie tiró.`, pedidos);
  if (!filas.length && !pocos.length) return conLimite(`${titulo}\n\nNadie tiene este dato con al menos ${contar(minimo, 'partido', 'partidos')}.`, pedidos);
  if (columna.kind === 'abs' && sentido(columna, orden) < 0 && !pocos.length && filas.every((j) => Number(j[columna.key]) === 0)) return conLimite(`${titulo}\n\nTodos están en cero.`, pedidos);
  const textos = filas.map((j) => valorDe(j, columna));
  // Las medallas son para lo bueno: no para quien pierde más balones.
  const medallas = sentido(columna, orden) === sentido(columna, 'mejor');
  const distintos = new Set(filas.map((j) => Number(j.matches))).size > 1;
  const escribir = (j) => {
    const texto = valorDe(j, columna);
    let dato = completo(j, columna, true);
    if (fallados && Number(j.pass_attempts)) dato = `${texto} (${fmtNum(j.passes_made)} bien, ${fmtNum(j.passes_failed)} mal)`;
    // Los partidos jugados solo hacen falta si nada más dice cuánto jugó: así la línea cabe en el celular.
    const partidos = (columna.kind === 'abs' || (minimo === 1 && distintos)) && ultimos !== 1 && (dato === texto || llevaNota(columna.key, [j]));
    return `${j.person_name}: ${dato}${partidos ? ` · ${j.matches} PJ` : ''}`;
  };
  // Tampoco hay medalla por no haber hecho nada: 0 tiros.
  const lineas = filas.map((j, i) => `${puestoDe(textos.indexOf(textos[i]) + 1, medallas && (sentido(columna, orden) > 0 || Number(j[columna.key]) !== 0))} ${escribir(j)}`);
  const fuera = jugadores.some((j) => tieneDato(columna)(j) && Number(j.matches) < minimo);
  const notas = [
    sinTiros.length && cursiva(`Sin tiros: ${lista.format(sinTiros.map((j) => j.person_name))}`),
    llevaNota(columna.key, filas) && cursiva(notaEquipo(rotulo(columna))),
    fuera && !pocos.length && cursiva(`Mínimo: ${minimo} PJ`),
    pedidos > MAX_FILTRO && LIMITE,
  ];
  return bloques([titulo], lineas, [pocos.length && cursiva(`Con menos de ${minimo} PJ:`), ...pocos.map((j) => `• ${escribir(j)}`)], notas);
}

/** @param {string[]} [pedidos] Los datos por los que preguntaron: si hay, la respuesta es solo eso. */
export function textoJugador(nombre, { jugadores, puestos, minimo }, pedidos = []) {
  const { aviso, elegidos } = elegir([nombre], jugadores);
  if (aviso) return aviso;
  const [j] = elegidos;
  if (pedidos.length) return bloques([j.person_name], pedidos);
  const puntaje = puntajeDe(j, puestos);
  return bloques(
    [`${j.person_name} · ${j.matches == null || !Number.isFinite(Number(j.matches)) ? '— partidos' : contar(Number(j.matches), 'partido', 'partidos')}`],
    [
      campo('Mejor jugador', `${puntaje}${puntaje === SIN_PUNTAJE ? ` (mínimo ${minimo} PJ)` : ''}`),
      campo('Calificación', fmtNum(j.avg_rating, 2)),
      campo('Goles', totalDe(j, 'goals')),
      campo('Asistencias', totalDe(j, 'assists')),
      campo('MVP', totalDe(j, 'mom_count')),
    ],
  );
}

/** @param {{ ultimos?: number | null, pedidos?: number, columnas?: any[], fecha?: string | null }} [recorte] Las columnas son los datos por los que preguntaron. */
export function textoComparar(nombres, { jugadores, puestos, minimo, todos = null }, { ultimos = null, pedidos, columnas = [], fecha = null } = {}) {
  const { aviso, elegidos } = elegir(nombres, todos ?? jugadores);
  if (aviso) return aviso;
  if (elegidos[0].person_id === elegidos[1].person_id) return 'Elige dos jugadores distintos.';
  const periodo = periodoDe(ultimos, jugadores, fecha);
  const [a, b] = elegidos.map((e) => jugadores.find((j) => j.person_id === e.person_id));
  const ausentes = elegidos.filter((_, i) => ![a, b][i]).map((e) => e.person_name);
  if (ausentes.length) return conLimite(`${lista.format(ausentes)} no ${ausentes.length > 1 ? 'jugaron' : 'jugó'} en ese periodo${periodo}.`, pedidos);
  const puntaje = (j) => puntajeDe(j, puestos);
  const fila = (titulo, valor) => campo(titulo, `${valor(a)} / ${valor(b)}`);
  const encabezado = `${a.person_name} / ${b.person_name}${periodo}`;
  const limite = pedidos > MAX_FILTRO ? [LIMITE] : [];
  if (columnas.length)
    return bloques(
      [encabezado],
      columnas.map((c) => fila(rotulo(c), (j) => completo(j, c, true))),
      [...columnas.filter((c) => llevaNota(c.key, [a, b])).map((c) => cursiva(notaEquipo(rotulo(c)))), ...limite],
    );
  const total = (dato) => (j) => totalDe(j, dato, true);
  const lineas = [
    fila('Mejor jugador', puntaje),
    fila('Partidos', total('matches')),
    fila('Calificación', (j) => fmtNum(j.avg_rating, 2)),
    fila('Goles', total('goals')),
    fila('Asistencias', total('assists')),
    fila('MVP', total('mom_count')),
  ];
  const nota = elegidos.some((j) => puntaje(j) === SIN_PUNTAJE) && cursiva(`Puntaje: mínimo ${minimo} PJ`);
  return bloques([encabezado], lineas, [llevaNota('assists', [a, b]) && cursiva(notaEquipo('Asistencias')), nota, ...limite]);
}
