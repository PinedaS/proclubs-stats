// Entiende una pregunta por partes, sin modelo: jugadores del club, periodo, datos y orden.
// Regla de seguridad: si queda una sola palabra sin explicar, no contesta. Así no confunde
// "goles recibidos" con goles ni adivina lo que no sabe.
import { ULTIMOS, cantidadDe, distancia, mejorDe } from './bot.js';
import { JUEGOS, N } from './numeros.js';
import { buscarJugador, clave } from './respuestas.js';

/** Otras formas de escribir lo mismo. Se aplican en orden, sobre el texto en minúsculas y sin tildes. */
const REESCRIBIR = [
  [/\bq\b/g, 'que'],
  [/\bpa\b/g, 'para'],
  [/\b(?:xfa|porfa|porfis|plis|please|por favor|parce|oe|bro|gracias)\b/g, ' '],
  [/\bn[º°]\s*/g, ' '],
  [/\bult(?:s|\w{0,2}mos)?\b/g, 'ultimos'],
  [/\b(?:partdos?|partiditos?|fechas?|cotejos?)\b/g, 'partidos'],
  [/\bult?im[oa] par de\b/g, 'ultimos 2'],
  [/\bultima docena de\b/g, 'ultimos 12'],
  [/\b(?:por|x|cada|p) ?90\b(?: min\w*)?/g, 'por90'],
  [/\bx\b/g, 'por'],
  [/\bporcentajes?\b/g, '%'],
  [/%/g, ' % '],
  [/\bcada uno\b/g, 'cada'],
  [/\bmin\b/g, 'minutos'],
  [/\bremat(?:o|a|an|aron)\b|\bpate(?:o|a|an|aron)\b/g, 'tiros'],
  [/\b(?:remates?|disparos?|chutes?)\b/g, 'tiros'],
  [/\b(?:gambetas?|dribles?|fintas?)\b/g, 'regates'],
  [/\b(?:bolas?|pelotas?)\b/g, 'balon'],
  [/\bpasando\b/g, 'pase'],
  [/\bpasa (?=con )/g, ' '],
  [/\bmas fino (?:de|en|con el) pase\b/g, 'mejor precision de pase'],
  [/\bgan\w+ (mas |menos )?por arriba\b/g, '$1duelos aereos'],
  [/\bpor (?:jugador|persona|cada)\b|\bcon nosotros\b|\bse deja (?:pillar|coger) en\b|\ble (?:han )?(?:pitaron|pitado|salieron|sacaron|sacado|mostraron)\b(?: a\b)?/g, ' '],
  [/\ble dieron (?:el |la )?(?=mvp|figura)/g, ' '],
  [/\bjug\w*dor\b/g, 'jugador'],
  // El verbo va antes que "más" o "menos": "falló más pases" es "más pases fallados".
  [/\b(?:se )?(?:falla|fallo|erra|erro|bota|boto|desperdicia|desperdicio|equivoca|equivoco) (mas |menos )?(?:de |en )?(?:los? |el )?(pases?|tiros|goles)\b/g, ' $1$2 fallados'],
  [/\b(pases?|tiros|goles) (?:que )?(?:falla|fallo|erra|erro|bota|boto|desperdicio)\b/g, '$1 fallados'],
  // El verbo también vale para lo que sigue: "falló más goles y pases".
  [/\bfallados y (?:mas |menos )?(pases?|tiros|goles)\b(?! (?:fallados|errados|sin))/g, 'fallados y mas $1 fallados'],
  [/\b(?:acierta|acerto|completa|completo) (mas |menos )?(?:los )?pases\b(?! (?:de(?! (?:los? )?ultim)|filtrados|clave|largos|al|a)\b)/g, '$1pases completados'],
  [/\b(?:corta|corto) (mas |menos )?pases(?: (?:del?|al) rival)?\b/g, '$1intercepciones'],
  [/\b(?:recupera|recupero) (mas |menos )?(?:el )?balon(?:es)?\b/g, '$1recuperaciones'],
  [/\bbalon(?:es)? (?:que )?(?:recupera|recupero)\b/g, 'recuperaciones'],
  [/\b(?:pierde|perdio) (mas |menos )?(?:el |la )?balon(?:es)?\b/g, '$1perdidas'],
  [/\bla (?:pierde|perdio)\b|\bse la quitaron\b/g, 'perdidas'],
  [/\b(?:quita|quito) (mas |menos )?(?:el )?balon(?:es)?\b/g, '$1entradas ganadas'],
  [/\b(?:gana|gano) (mas |menos )?(?:entradas)\b/g, '$1entradas ganadas'],
  [/\b(?:se )?(?:ha )?(?:hecho|hizo|hace) echar\b/g, 'rojas'],
  [/\b(?:ataja|atajo|tapa|tapo)\b/g, 'atajadas'],
];

const CUALIDAD = 'acertados|completados|completos|buenos|fallados|errados|malos|perdidos|perdidas|falladas|recuperados|filtrados|sin gol|a puerta|de afuera|ganad[oa]s';
const VARIAS = new RegExp(String.raw`\b(pases|tiros|goles|balones|entradas) ((?:${CUALIDAD})(?: (?:(?:y|e) )?(?:(?:los|las|mas|menos) )*(?:${CUALIDAD}))+)(?![\p{L}\p{N}])`, 'gu');
/** "Pases acertados y fallados" son dos datos: repite el nombre en cada uno. */
export const repetirNombre = (texto) =>
  texto.replace(VARIAS, (_, nombre, cualidades) =>
    [...cualidades.matchAll(new RegExp(String.raw`(?:(mas|menos) )?(${CUALIDAD})`, 'g'))].map(([, orden, cual]) => `${orden ? `${orden} ` : ''}${nombre} ${cual}`).join(' y '),
  );

/** Cómo se nombra cada dato, de lo más preciso a lo más general. */
const DATOS = [
  ['goal_participation_pct', '(?:% (?:de )?)?participacion (?:en|de) (?:los )?gol(?:es)?'],
  ['goal_diff', 'diferencia de gol(?:es)?'],
  ['shot_conversion_pct', 'conversion(?: de (?:los )?tiros)?|% de gol(?:es)? por tiros?'],
  ['shot_accuracy_exp_pct', '(?:%|precision|punteria) (?:de |en )?(?:los )?tiros (?:al arco|a puerta)|(?:punteria|precision) (?:de|en) (?:los )?tiros|punteria'],
  ['cross_pct_exp', '(?:%|precision) (?:de |en )?(?:los )?centros(?: (?:que )?(?:si )?(?:salieron )?(?:buenos|bien|completados|acertados|acierta))?'],
  ['save_pct', '(?:%|efectividad) de (?:atajadas|salvadas|tapadas)'],
  ['tackle_success_pct', '(?:%|precision|efectividad) (?:de |en )?(?:las )?(?:entradas(?: (?:ganadas|gano))?|quitando)'],
  ['win_pct', '% de (?:victorias|(?:partidos )?ganados)'],
  ['attendance_pct', '% de (?:asistencia a partidos|presencia)|presencia'],
  ['out_of_position_pct_exp', '(?:% de )?(?:veces )?(?:mal ubicado|fuera de posicion)'],
  ['second_assists_exp', '(?:segundas asistencias|preasistencias|pases (?:antes de|previos a) la asistencia)'],
  ['outside_goals_exp', 'goles (?:de|desde) (?:afuera|fuera|lejos)(?: del area)?'],
  ['weak_foot_goals_exp', 'goles (?:con|de) (?:la )?(?:pierna|pie) (?:mala|debil)'],
  ['shots_missed', 'tiros (?:sin gol|fallados|errados|botados)|goles (?:fallados|errados|botados)'],
  ['passes_failed', 'pases? (?:fallados|errados|malos|perdidos)'],
  ['through_passes_exp', '(?:pases )?filtrados(?: que (?:si )?llegaron)?|pases (?:al hueco|en profundidad)'],
  ['pass_accuracy_pct', '(?:%|precision|efectividad|acierto) (?:de |en |con )?(?:los |el )?pases?(?: (?:buenos|acertados|completados|completos|bien|acerto|acierta))?|precision'],
  ['assists', 'asist(?:encias?)?|asistidor(?:es)?|pases (?:de|para) gol'],
  ['passes_made', 'pases(?: (?:buenos|completados|completos|acertados|que (?:si )?llegaron))?'],
  ['goal_contributions', 'g ?\\+ ?a|goles \\+ asistencias'],
  ['goals', 'gol(?:es)?|goleador(?:es)?|anotaciones'],
  ['shots', 'tiros'],
  ['dribbles_exp', 'regates(?: (?:buenos|completados))?|gambetero'],
  ['beats_exp', 'rivales (?:superados|(?:que se quito )?de encima)'],
  ['interceptions_exp', 'intercepciones|interceptados'],
  ['aerial_duels_won_exp', '(?:duelos|balon(?:es)?) (?:aereos|por arriba|por alto)(?: ganados)?'],
  ['possession_won_exp', 'recuperaciones|balon(?:es)? recuperados?'],
  ['possession_lost_exp', 'balon(?:es)? perdidos?|perdidas'],
  ['tackles_made', 'entradas(?: ganadas)?|quites'],
  ['clean_sheets', 'vallas? invictas?|(?:arcos?|porterias?|vallas?) en (?:cero|blanco)'],
  ['saves', 'atajadas|tapadas|salvadas|paradas'],
  ['red_cards', '(?:tarjetas )?rojas?|expulsiones|expulsado'],
  ['yellow_cards_exp', '(?:tarjetas )?ama+ril+as?'],
  ['fouls_exp', 'faltas(?: (?:hechas|cometidas))?'],
  ['penalties_conceded_exp', 'penal(?:es|tis)? (?:cometidos|en contra)'],
  ['offsides_exp', 'fueras? de (?:juego|lugar)|off?sides?|ofsaid'],
  ['minutes_played', 'minutos(?: (?:jugados|en cancha))?'],
  ['matches', '(?:partidos|juegos) jugados|pj|(?<=cuantos )(?:partidos|juegos)(?= (?:lleva|tiene|jugo|ha jugado))'],
  ['mom_count', 'premios? (?:de |al )?mvp|mvp de ea|(?<=\\b(?:mas|menos|cuantos) )mvps?|(?<=cuantas veces )(?:fue|ha sido) (?:el )?(?:mvp|figura)'],
  ['avg_rating', '(?:calif(?:icacion)?(?:es)?|notas?|rating)(?: (?:promedio|media|promedia))?|promedio de (?:nota|calificacion)'],
].map(([dato, patron]) => ({ dato, patron: new RegExp(`(?<![\\p{L}\\p{N}])(?:${patron})(?![\\p{L}\\p{N}])`, 'u') }));

export const POR_90 = {
  goals: 'goals_per90',
  assists: 'assists_per90',
  goal_contributions: 'ga_per90',
  dribbles_exp: 'dribbles_exp_p90',
  possession_lost_exp: 'possession_lost_exp_p90',
  tackles_made: 'tackles_made_p90',
  interceptions_exp: 'interceptions_exp_p90',
  possession_won_exp: 'possession_won_exp_p90',
  fouls_exp: 'fouls_exp_p90',
};
const ORDENES = { mas: 'mayor', mayor: 'mayor', menos: 'menor', menor: 'menor', mejor: 'mejor', peor: 'peor' };

/** Palabras largas que se corrigen si les falla una letra: "asistensias". */
const CORREGIBLES =
  'asistencias precision calificacion amarillas recuperaciones intercepciones entradas ganadas perdidos perdidas balones filtrados atajadas efectividad fallados completados acertados centros minutos jugados partidos ultimos ultimo partido rivales goleadores marcador resultados fortalezas debilidades mejorar jugador'.split(
    ' ',
  );
const corregir = (texto) =>
  texto
    .split(' ')
    .map((palabra) => {
      if (palabra.length < 6 || palabra.startsWith('\ue000') || RELLENO.has(palabra) || /^(?:faltan|minuto|partida)$/.test(palabra) || conocida(palabra)) return palabra;
      const cercanas = CORREGIBLES.filter((c) => c === palabra || distancia(c, palabra) === 1);
      return cercanas.includes(palabra) || cercanas.length !== 1 ? palabra : cercanas[0];
    })
    .join(' ');

/** Se entiende, pero no hay una consulta para eso. */
const NO_HAY = [
  ['periodo', /\b(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo|anoche|fin de semana|ano pasado|este ano)\b|\b\d{1,2}\/\d{1,2}\b/],
  [
    'filtro',
    /\b(?:sin contar|sin incluir|no incluyas|excepto|top \d+|segundo|tercero|cuarto|solo (?:los|las) que|amistosos?|los (?:porteros|arqueros|delanteros|defensas|mediocampistas|volantes)|pasa de \d+|no ha \w+ ningun)\b/,
  ],
  [
    'sin_dato',
    /\b(?:corners?|tiros? de esquina|pose[sc]i?on|velocidad|kilometros|travesano|palos?|postes?|goles? (?:de cabeza|con la (?:derecha|izquierda))|dupla|goles por partido|que division|goleada|invictos?|entradas (?:perdidas|falladas))\b|\bbalon lo tuvo\b|\bse la (?:toca|pasa|paso|da|dio)\b|\b(?:le|les) (?:dio|da|paso|pasa) \w+ a\b/,
  ],
];

const PERIODOS = [new RegExp(String.raw`\b(?:(${N}) )(?:(?:${JUEGOS}) )?(?:mas )?recientes\b`), new RegExp(String.raw`\b(?:(${N}) ultim[oa]s|ultim[oa]s (${N}))(?: (?:${JUEGOS}))?\b`)];
const VARIOS = new RegExp(String.raw`\bultim[oa]s(?: (?:${JUEGOS}))?\b|\b(?:${JUEGOS}) (?:mas )?recientes\b`);
const UNO = new RegExp(
  String.raw`\b(?:partido|juego|encuentro) (?:mas (?:reciente|nuevo)|(?:de )?(?:ahorita|ahora|recien)|anterior|pasado|que (?:acaba de pasar|acabamos de jugar))\b|\bque acabamos de jugar\b|\bultim[oa](?: (?:partidos?|juego|encuentro))?(?: que jugamos)?\b`,
);

const EQUIPO =
  /\b(?:ganamos|perdimos|empatamos|encajamos|nos (?:golearon|clavaron|metieron|hicieron|fue)|cuant[oa]s (?:goles )?hicimos|marcador(?:es)?|resultados?|resumen|racha|se (?:termino|salieron|salio)|como (?:quedo|quedamos|termino)|como (?:anda|va|viene|esta|estuvo) el (?:equipo|club)|(?:quien|contra quien)(?: fue)? (?:el |jugamos )?rival|contra quien (?:fue|jugamos)|victorias|empates|derrotas|goles (?:recibidos|en contra)|quien(?:es)? (?:marco|marcaron|metio gol|anoto|anotaron))\b/;
const PEOR = /\b(?:(?:(?:va|queda|quedo|anda|esta) )?de (?:ultimo|colero)|de abajo para arriba|(?:mas )?(?:flojo|maleta|malo)|peor(?:cito|es)?(?: (?:jugador(?:es)?|rendimiento))?)\b/;
const MEJOR = /\b(?:(?:mas )?(?:duro|crack)|crack|figura|mvp|mejor(?:es)?(?: (?:jugador(?:es)?|rendimiento))?)\b/;

const HIZO = '(?:hizo|hace|hicieron|hacen|hicimos|jugo|jugaron|jugamos|estuvo|estuvieron|estuvimos|salio|salieron|fue)';
const BIEN = /\b(?:bien|(?:lo )?bueno|fortalezas?|puntos? (?:fuertes?|altos?)|virtudes?|aciertos?|destac(?:o|a|aron|an))\b/;
const MAL =
  /\b(?:mal|(?:lo )?malo|debilidad(?:es)?|puntos? (?:debil(?:es)?|flojos?|bajos?)|errores|fallas?|fallo|fallaron|fallamos|(?:puede|pueden|podemos|debe|deben|debemos|por|a|tiene que|tienen que) mejorar)\b/;
const ES_BALANCE = new RegExp(
  String.raw`\b${HIZO}(?: (?:lo|que|las cosas|muy|tan))* (?:bien|mal)\b|\b(?:bien|mal) (?:y|o) (?:que )?(?:bien|mal)\b|\blo (?:bueno|malo)\b|\ben que (?:fallo|fallaron|fallamos|destaco|destacaron)\b|\b(?:fortalezas?|debilidad(?:es)?|virtudes|puntos? (?:fuertes?|debil(?:es)?|altos?|bajos?|flojos?)|aciertos|errores)\b|\bque (?:puede|pueden|podemos|debe|deben|debemos|tiene que|tienen que) mejorar\b`,
);

/** Palabras que no cambian lo que se pide. */
const RELLENO = new Set(
  `quien quienes que cual cuales cuanto cuanta cuantos cuantas como el la lo los las un una de del en con a al y o e se su sus ese esa eso este esta estos es son fue fueron ha han sido
  tiene tienen tuvo tuvieron hizo hicieron hecho dio dieron metio metieron metido puso saco lleva llevan va van anda andan estan estuvo acumula mando mete da hace gana gano cometio comete completo conecto visto veces vez
  cada todos todo jugador jugadores equipo club aca aqui total general dame deme muestrame pasame pasen mande tire quiero ver saber dime diganme tabla ranking lista top clasificacion podio datos
  primero lidera puntea punteando ganando premio merece  lleva jugados jugado hubo dejo deja intento intenta cayo cae tal`.split(/\s+/),
);
const DE_UNO = /\b(?:como (?:le )?(?:va|fue|viene|anda|juega|jugo|esta|ha jugado|ha ido)(?: a)?|que tal(?: (?:va|juega|jugo|anda|estuvo))?|numeros|datos|stats|estadisticas)\b/;
const ENTRE_DOS = /\b(?:vs|versus|contra|entre|comp\w*|contraste|duelo|(?:que )?(?:tanta )?diferencia hay|al lado de|ponga|rinde|mejor|hay|por)\b/g;

export const limpiar = (texto) =>
  String(texto)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[¿?¡!,;:()"“”]+/g, ' ')
    .replace(/\.(?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const JUGADOR = (i) => `\ue000${i}\ue000`;
/** Cambia cada nombre del club por una marca. Las palabras del bot nunca se toman por un nombre incompleto. */
export function marcarNombres(texto, nombres) {
  const personas = nombres.map((nombre) => ({ person_name: nombre }));
  const palabras = texto.split(' ');
  const hallados = [];
  const salida = [];
  for (let i = 0; i < palabras.length;) {
    let largo = 0;
    let persona = null;
    for (const cuantas of [4, 3, 2, 1]) {
      const trozo = palabras.slice(i, i + cuantas);
      const buscada = clave(trozo.join(''));
      if (trozo.length < cuantas || !buscada) continue;
      const exacta = personas.filter((p) => clave(p.person_name) === buscada);
      const parecidas = exacta.length || cuantas > 1 || buscada.length < 4 || RELLENO.has(trozo[0]) || conocida(trozo[0]) ? exacta : buscarJugador(buscada, personas);
      if (parecidas.length === 1) [largo, persona] = [cuantas, parecidas[0]];
      if (persona) break;
    }
    if (persona) {
      if (!hallados.includes(persona.person_name)) hallados.push(persona.person_name);
      salida.push(JUGADOR(hallados.indexOf(persona.person_name)));
      i += largo;
    } else salida.push(palabras[i++]);
  }
  return { texto: salida.join(' '), hallados };
}
const conocida = (palabra) => DATOS.some(({ patron }) => patron.test(palabra)) || [EQUIPO, PEOR, MEJOR, BIEN, MAL, DE_UNO, UNO, VARIOS].some((patron) => patron.test(palabra));

/** Saca el periodo del texto. "cantidad" queda en null si no lo dice. */
function sacarPeriodo(texto) {
  for (const patron of PERIODOS) {
    const hallado = patron.exec(texto);
    if (hallado) return { resto: texto.replace(hallado[0], ' '), cantidad: cantidadDe(`ultimos ${hallado[1] ?? hallado[2]} partidos`) };
  }
  if (VARIOS.test(texto)) return { resto: texto.replace(VARIOS, ' '), cantidad: ULTIMOS };
  return UNO.test(texto) ? { resto: texto.replace(UNO, ' '), cantidad: 1 } : { resto: texto, cantidad: null };
}

/** Los datos que nombra, con el orden que los acompaña: el que va justo antes o, si no hay, el que queda después. */
export function sacarDatos(texto) {
  const hallados = [];
  let resto = texto;
  for (const { dato, patron } of DATOS) {
    const hallado = patron.exec(resto);
    if (!hallado) continue;
    const marca = `\ue001${hallados.length}\ue001`;
    hallados.push(dato);
    resto = resto.replace(hallado[0], () => ` ${marca} `);
  }
  const partes = resto.split(/\s+/).filter(Boolean);
  const ordenes = [];
  let pendiente = null;
  const datos = [];
  for (const parte of partes) {
    const marca = /^\ue001(\d+)\ue001$/.exec(parte);
    if (marca) {
      datos.push({ dato: hallados[Number(marca[1])], orden: pendiente });
      pendiente = null;
    } else if (Object.hasOwn(ORDENES, parte)) {
      pendiente = ORDENES[parte];
      ordenes.push(pendiente);
    }
  }
  if (pendiente && datos.length === 1 && !datos[0].orden) datos[0].orden = pendiente;
  else if (pendiente && datos.length) return null;
  return { datos, ordenes, resto: partes.filter((p) => !p.startsWith('\ue001') && !Object.hasOwn(ORDENES, p)).join(' ') };
}

/** Una palabra suelta que abarca varios datos. */
const TEMAS = /** @type {[RegExp, string[]][]} */ ([
  [/^(?:defensa|defensivas?|defensivos?|defendiendo)$/, ['tackles_made', 'interceptions_exp', 'possession_won_exp']],
  [/^(?:ataque|ofensivas?|ofensivos?|atacando)$/, ['goals', 'assists', 'shots']],
  [/^tarjetas?$/, ['yellow_cards_exp', 'red_cards']],
  [/^(?:arqueros?|porteros?|porteria|arco)$/, ['saves', 'clean_sheets']],
  [/^mvps?$/, ['mom_count']],
]);
/** Los datos se nombran en plural. Solo se cambia en un tema: en una frase, "falta" o "pase" pueden ser verbos. */
const EN_PLURAL = /** @type {[RegExp, string][]} */ ([
  [/\b(?:barridas?|quites?)\b/g, 'entradas'],
  [/\bparadas?\b/g, 'atajadas'],
  [/\b(tiro|pase|entrada|regate|falta|atajada|perdida|minuto|centro|filtrado|fallado|errado|acertado|completado|perdido|recuperado|ganada|fallada|tarjeta)\b/g, '$1s'],
  [/\bgol (?=fallados|errados)/g, 'goles '],
  [/\b(intercepcion|recuperacion|expulsion)\b/g, '$1es'],
  [/^tiros (?:al arco|a puerta)$/, 'punteria'],
  [/^centros$/, '% de centros'],
]);
const PIDE_TEMA = /^(?:(?:dame|muestrame|pasame|quiero|ver|las|los) )*(?:datos|estadisticas?|stats|numeros|cifras) (?=(?:del?|sobre|en|con|por) )/;
const VACIAS = '(?:del?|sobre|en|con|por|el|la|los|las)';

/** Los datos de un tema, como "tiro", "pase filtrado" o "defensa"; null si no lo es o si dice algo más. El orden queda en null si no lo pide. */
export function datosDelTema(tema) {
  let texto = tema;
  const varios = TEMAS.find(([patron]) => patron.test(texto));
  if (varios) return varios[1].map((dato) => ({ dato, orden: null }));
  for (const [patron, cambio] of [...REESCRIBIR, ...EN_PLURAL])
    texto = texto
      .replace(/** @type {RegExp} */ (patron), /** @type {string} */ (cambio))
      .replace(/ {2,}/g, ' ')
      .trim();
  const sacados = sacarDatos(repetirNombre(corregir(texto)));
  if (!sacados?.datos.length || !/^(?:(?:y|e|los|las|el|la)(?: |$))*$/.test(sacados.resto)) return null;
  return sacados.datos;
}

/**
 * "Estadísticas de tiro en el último partido": un tema del juego, no un jugador, salvo que alguien del club se llame así.
 * @param {string} pregunta
 * @param {string[]} nombres
 * @returns {import('./bot.js').Pregunta | null}
 */
export function entenderTema(pregunta, nombres) {
  const { texto, hallados } = marcarNombres(limpiar(pregunta), nombres);
  if (hallados.length > 1) return null;
  const { resto, cantidad } = sacarPeriodo(texto);
  if (cantidad === 0) return null;
  const pide = PIDE_TEMA.test(resto);
  let tema = resto
    .replace(PIDE_TEMA, '')
    .replace(/ (?:de|por) (?:cada (?:jugador|uno)|tod[oa]s(?: los jugadores)?|(?:los )?jugadores|el equipo)(?= |$)| del equipo(?= |$)/, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (hallados.length) tema = tema.replace(new RegExp(`(?:^| )(?:del?|para) \ue0000\ue000`), ' ').trim();
  if (tema.includes('\ue000')) return null;
  tema = tema
    .replace(/\s+/g, ' ')
    .trim()
    .replace(new RegExp(`^(?:${VACIAS} )+|(?: ${VACIAS})+$`, 'g'), '');
  if (!tema) return null;
  if (pide && !hallados.length && /^(?:partidos?|juegos?|encuentros?|resultados?)$/.test(tema)) return cantidad === 1 ? { tipo: 'ultimo' } : { tipo: 'ultimos', cantidad: cantidad ?? ULTIMOS };
  const pedidos = datosDelTema(tema);
  if (!pedidos) {
    const falta = pide && NO_HAY.find(([motivo, patron]) => motivo === 'sin_dato' && /** @type {RegExp} */ (patron).test(tema));
    return falta ? { tipo: 'aviso', motivo: 'sin_dato' } : null;
  }
  if (!pide && pedidos.length > 3) return null;
  const datos = pedidos.map(({ dato, orden }) => ({
    // "Estadísticas de tiro" pregunta por lo bien que tiran; "tiros" o "menos tiros", por cuántos.
    dato: pide && !hallados.length && pedidos.length === 1 && dato === 'shots' && !orden ? 'shot_conversion_pct' : dato,
    orden: /** @type {import('./bot.js').Orden} */ (orden ?? 'mayor'),
  }));
  const recientes = cantidad ? { cantidad } : {};
  if (hallados.length) return cantidad ? { tipo: 'reciente', nombres: hallados, cantidad, datos } : { tipo: 'jugador', nombres: hallados, datos };
  return { tipo: 'dato', datos, ...recientes };
}

const sobras = (texto) => texto.split(/\s+/).filter((p) => p && !p.startsWith('\ue000') && !RELLENO.has(p));

/**
 * @param {string} pregunta
 * @param {string[]} [nombres] Jugadores del club: un nombre que no está aquí no se adivina.
 * @returns {import('./bot.js').Pregunta | null} Null si no entiende todo lo que dice.
 */
export function entenderPorPartes(pregunta, nombres = []) {
  const { texto: marcado, hallados } = marcarNombres(limpiar(pregunta), nombres);
  let texto = marcado;
  // Una causa, una condición o una negación cambian el sentido de todo lo demás.
  if (/\bpor ?que\b|\bporque\b|^si\b|\bcuando\b|\bno\b(?! ha \w+ ningun)(?! incluyas)|\bnunca\b/.test(texto)) return null;
  for (const [patron, cambio] of REESCRIBIR) texto = texto.replace(/** @type {RegExp} */ (patron), /** @type {string} */ (cambio)).replace(/ {2,}/g, ' ');
  // Después de los sinónimos: "remates" está a una letra de "regates".
  texto = repetirNombre(corregir(texto.trim()));
  for (const [motivo, patron] of NO_HAY) if (/** @type {RegExp} */ (patron).test(texto)) return { tipo: 'aviso', motivo: /** @type {any} */ (motivo) };

  // "Va de último" es el puesto, no el último partido.
  const colero = /\b(?:va|queda|quedo|anda|esta) de (?:ultimo|colero)\b|\bde abajo para arriba\b/.test(texto);
  if (colero) texto = texto.replace(/\b(?:(?:va|queda|quedo|anda|esta) de (?:ultimo|colero)|de abajo para arriba)\b/, 'peor');
  // "Recuperó más balones y pases": no se sabe si el verbo vale para los dos.
  if (/\b(?:recuper|cort|quit|perdi|pierd|gan)\w* (?:mas |menos )?\w+ y (?:pases?|tiros|goles|entradas|balon(?:es)?)\b/.test(limpiar(pregunta))) return null;
  const { resto: sinPeriodo, cantidad } = sacarPeriodo(texto);

  if (cantidad === 0) return { tipo: 'aviso', motivo: 'periodo' };
  if (ES_BALANCE.test(sinPeriodo) && !sinPeriodo.includes('%')) return balance(sinPeriodo, hallados, cantidad);
  if (hallados.length > 2) return { tipo: 'aviso', motivo: 'varios' };

  const delEquipo = !hallados.length && EQUIPO.exec(sinPeriodo);
  if (delEquipo && cantidad) {
    const resto = sinPeriodo.replace(new RegExp(EQUIPO, 'g'), ' ').replace(/\b(?:asistencias|goles|partidos|juegos|nos|figura|mvp)\b/g, ' ');
    if (sobras(resto).length) return null;
    return cantidad === 1 ? { tipo: 'ultimo' } : { tipo: 'ultimos', cantidad };
  }

  const por90 = /\bpor90\b/.test(sinPeriodo);
  const sacados = sacarDatos(sinPeriodo.replace(/\bpor90\b/, ' '));
  if (!sacados || sacados.datos.length > 3) return null;
  let datos = sacados.datos.map(({ dato, orden }) => ({ dato: por90 ? POR_90[dato] : dato, orden: /** @type {import('./bot.js').Orden} */ (orden ?? 'mayor') }));
  if ((por90 && !datos.length) || datos.some((d) => !d.dato)) return null;
  let { resto } = sacados;

  if (hallados.length === 2) {
    resto = resto.replace(ENTRE_DOS, ' ');
    // "Pases de Uno a Dos" no es una comparación: hace falta un "o", un "vs" o un "entre".
    if (sobras(resto).length || !/\b(?:o|y|vs|versus|contra|entre)\b|\bal lado de\b|\bcomp\w* .*\bcon\b/.test(sinPeriodo)) return null;
    return { tipo: 'comparar', nombres: hallados, ...(cantidad && { cantidad }), ...(datos.length && { datos }) };
  }
  if (hallados.length === 1) {
    // "Pases a Uno" o "goles con Uno" no son los suyos, y "¿y el de Uno?" depende de lo que se dijo antes.
    if (datos.length ? /\S (?:a|al|con|para|contra|sin) \ue000/.test(sinPeriodo) : /^y\b/.test(texto)) return null;
    if (sobras(resto.replace(DE_UNO, ' ')).length || sacados.ordenes.length) return null;
    const extra = datos.length ? { datos } : {};
    return cantidad ? { tipo: 'reciente', nombres: hallados, cantidad, ...extra } : { tipo: 'jugador', nombres: hallados, ...extra };
  }
  if (datos.length) return sobras(resto).length ? null : { tipo: 'dato', datos, ...(cantidad && { cantidad }) };

  if (cantidad && !/^y\b/.test(texto) && !sacados.ordenes.length && !/\b(?:quien|quienes|cuantos|cuantas)\b/.test(resto) && !sobras(resto).length)
    return cantidad === 1 ? { tipo: 'ultimo' } : { tipo: 'ultimos', cantidad };
  // Sin nombres ni datos, solo queda el ranking de Mejor jugador.
  const peor = PEOR.test(sinPeriodo);
  if (!peor && !MEJOR.test(sinPeriodo)) return null;
  const queda = sinPeriodo
    .replace(new RegExp(PEOR, 'g'), ' ')
    .replace(new RegExp(MEJOR, 'g'), ' ')
    .replace(/\b(?:mas|de|para) *$/, ' ');
  return sobras(queda).length ? null : mejorDe(peor ? 'peor' : null, cantidad);
}

/** Qué hizo bien y mal: de los que nombra o, si no nombra a nadie, de todos los que jugaron. */
function balance(texto, hallados, cantidad) {
  const [bien, mal] = [BIEN.test(texto), MAL.test(texto)];
  const lado = /** @type {'bien' | 'mal' | null} */ (bien === mal ? null : bien ? 'bien' : 'mal');
  // "Qué hizo bien Uno y qué hizo mal Dos" son dos preguntas distintas.
  if (/\bbien\b.*\ue000.*\bmal\b.*\ue000|\bmal\b.*\ue000.*\bbien\b.*\ue000/.test(texto)) return null;
  if (/\bquien(?:es)?\b/.test(texto) && !hallados.length) {
    const resto = texto.replace(new RegExp(ES_BALANCE, 'g'), ' ');
    return lado && !sobras(resto).length ? mejorDe(lado === 'mal' ? 'peor' : null, cantidad ?? 1) : null;
  }
  const resto = texto
    .replace(new RegExp(ES_BALANCE, 'g'), ' ')
    .replace(new RegExp(BIEN, 'g'), ' ')
    .replace(new RegExp(MAL, 'g'), ' ')
    .replace(new RegExp(String.raw`\b(?:${HIZO}|cosas|aspectos|nosotros|jugamos|muy)\b`, 'g'), ' ');
  const quedan = sobras(resto);
  // Un nombre que no es del club se devuelve tal cual: la respuesta dice que no lo encontró y quiénes hay.
  if (quedan.length > (hallados.length ? 0 : 2) || quedan.some((p) => /^(?:yo|mi|me|hice|jugue|rival|rivales|arbitro)$/.test(p))) return null;
  const reciente = new RegExp(String.raw`\b(?:hizo|hicieron|hicimos|jugo|jugaron|jugamos|estuvo|estuvieron|fallo|fallaron|fallamos|destaco|destacaron|salio|salieron)\b`).test(texto);
  return { tipo: 'balance', nombres: hallados.length ? hallados : quedan.length ? [quedan.join(' ')] : [], cantidad: cantidad ?? (reciente ? 1 : ULTIMOS), ...(lado && { lado }) };
}
