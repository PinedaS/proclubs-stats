// Versiones del bot, aparte de las del dashboard (la primera es la actual). Al encenderse con una versión nueva,
// el bot publica sus cambios una sola vez, en el grupo elegido con "novedades ID".
//   - MENOR: algo nuevo que se le puede pedir o que cambia en las respuestas. PARCHE: arreglos y textos.
//   - Al grupo van las funciones nuevas que la gente puede usar (changes) y los errores corregidos que se
//     notaban en el grupo (fixes). Los controles contra el spam nunca se anuncian. Lo demás lleva internal: true. Ante la duda, no se publica.
//   - Los textos no nombran clubes ni jugadores.
import fs from 'node:fs';
import path from 'node:path';

/** @type {{ version: string, date: string, title: string, internal?: boolean, changes: string[], fixes?: string[] }[]} */
export const NOVEDADES = [
  {
    version: '0.10.6',
    date: '2026-12-23',
    title: 'Mejor jugador con la fórmula nueva',
    internal: true,
    changes: ['Lee los rivales registrados, que la fórmula de Mejor jugador usa desde la 0.127.0. El puntaje es el mismo del dashboard.'],
  },
  {
    version: '0.10.5',
    date: '2026-12-23',
    title: 'Sin fotos de jugadores',
    internal: true,
    changes: ['Deja de pedir la lista de fotos, que se retiró del dashboard.'],
  },
  {
    version: '0.10.4',
    date: '2026-12-23',
    title: 'Reintento y control de spam',
    internal: true,
    changes: ['Reintenta una respuesta que no salió por un corte y limita los mensajes seguidos.'],
  },
  {
    version: '0.10.3',
    date: '2026-12-23',
    title: 'Temas en singular',
    changes: [],
    fixes: ['«Estadísticas de tiro» buscaba a un jugador llamado «tiro». Ya entiende tiro, pase, falta, defensa, ataque y más.', 'La tabla de tiros ahora dice cuántos fueron gol.'],
  },
  {
    version: '0.10.2',
    date: '2026-12-22',
    title: 'Enlace de las comparaciones',
    internal: true,
    changes: ['El enlace de una comparación de los últimos partidos abre esos mismos partidos.'],
  },
  {
    version: '0.10.1',
    date: '2026-12-22',
    title: 'Una sola tabla con pocos partidos',
    internal: true,
    changes: ['Con pocos partidos, o poca diferencia entre jugadores, todos salen en la misma tabla.'],
  },
  {
    version: '0.10.0',
    date: '2026-12-22',
    title: 'Preguntas por fecha',
    changes: ['Pregunta por fecha: hoy, ayer, esta semana, el sábado, diciembre o el 20/12. También en los comandos: /top goles hoy.'],
    fixes: ['Las tablas de pases y entradas premiaban a quien jugó más. Ahora se ordenan por precisión.', '«Pases acertados y fallados» no se entendía cuando se acababa la cuota.'],
  },
  {
    version: '0.9.0',
    date: '2026-12-22',
    title: 'Proporciones en las respuestas',
    internal: true,
    changes: ['Los totales llevan su proporción: «23 de 26 (88 %)» o «12 (1,3 por 90 min)».'],
  },
  {
    version: '0.8.1',
    date: '2026-12-22',
    title: 'Dos datos abreviados',
    changes: ['Entiende «pases acertados y fallados» sin el modelo y acorta el aviso de cuota.'],
  },
  {
    version: '0.8.0',
    date: '2026-12-22',
    title: 'Comandos',
    changes: ['Ahora también hay comandos cortos, como /ultimo 5 o /comparar A B. Escribe /ayuda para ver la lista.'],
  },
  {
    version: '0.7.0',
    date: '2026-12-22',
    title: 'Qué hizo bien y mal cada uno',
    changes: ['Pregunta qué hizo bien y mal cada jugador, o uno solo, en el último partido o en los últimos 5.'],
  },
  {
    version: '0.6.1',
    date: '2026-12-22',
    title: 'Preguntas que solo nombran el dato',
    changes: ['Entiendo preguntas como «precisión de pases del último partido» o «goles y asistencias».'],
  },
  {
    version: '0.6.0',
    date: '2026-12-22',
    title: 'Respuestas más claras',
    changes: ['Las respuestas se leen mejor: títulos en negrita, medallas y espacios.', 'Si me escriben mientras estoy apagado, al volver contesto las preguntas recientes.'],
  },
  {
    version: '0.5.0',
    date: '2026-12-22',
    title: 'Etiquetas y últimos partidos',
    changes: [
      'Te etiqueto cuando sales en una respuesta y entiendo «mis datos» o «comparar A conmigo».',
      '«Mejor jugador» y las comparaciones también valen para los últimos partidos, hasta 100.',
      'Si pides un filtro que no tengo, te lo digo en vez de contestar otra cosa.',
    ],
  },
  {
    version: '0.4.0',
    date: '2026-12-21',
    title: 'Varios datos por pregunta',
    changes: ['Contesto hasta tres datos en una pregunta, también pases fallados y tiros sin gol.', 'Las respuestas son más cortas.'],
  },
  {
    version: '0.3.0',
    date: '2026-12-21',
    title: 'Clasificaciones y enlaces',
    changes: ['Digo quién tiene más, menos, mejor o peor en cualquier dato, y cada respuesta enlaza al dashboard.'],
  },
  {
    version: '0.2.0',
    date: '2026-12-21',
    title: 'Preguntas con tus palabras',
    changes: ['Entiendo preguntas escritas de otras formas.'],
  },
  {
    version: '0.1.0',
    date: '2026-12-21',
    title: 'El bot llega al grupo',
    changes: ['Contesto cuando me mencionan: último partido, mejor jugador y comparar.'],
  },
];

const archivo = (carpeta) => path.join(carpeta, 'novedades.json');

/** @returns {{ grupo: string, ultima: string | null } | null} Dónde se publican y la última versión publicada. */
export function leerAnuncio(carpeta) {
  try {
    return JSON.parse(fs.readFileSync(archivo(carpeta), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

/** @param {{ grupo: string, ultima: string | null } | null} anuncio null para dejar de publicar. */
export function guardarAnuncio(carpeta, anuncio) {
  if (anuncio) fs.writeFileSync(archivo(carpeta), JSON.stringify(anuncio), { mode: 0o600 });
  else fs.rmSync(archivo(carpeta), { force: true });
}

/** El mensaje con lo que falta por publicar; null si no hay nada. La primera vez es solo la versión actual. */
export function textoNovedades(ultima, novedades = NOVEDADES) {
  const hasta = ultima ? novedades.findIndex((n) => n.version === ultima) : 1;
  // Una versión que no está en la lista (se volvió a una anterior) no publica nada.
  const nuevas = novedades.slice(0, Math.max(0, hasta)).filter((n) => !n.internal);
  if (!nuevas.length) return null;
  const lista = (textos) => textos.map((texto) => `• ${texto}`).join('\n');
  const cambios = lista(nuevas.flatMap((n) => n.changes));
  const arreglos = lista(nuevas.flatMap((n) => n.fixes ?? []));
  return [`*Novedades del bot* · ${nuevas[0].version}`, cambios, arreglos && `*Errores corregidos:*\n${arreglos}`].filter(Boolean).join('\n\n');
}

/**
 * Publica una sola vez lo nuevo, y solo en el grupo elegido.
 * @param {{ carpeta: string, grupos: { has(id: string): boolean }, enviar: (grupo: string, texto: string) => Promise<unknown>, novedades?: typeof NOVEDADES }} opciones
 * @returns {Promise<boolean>} Si publicó.
 */
export async function publicarNovedades({ carpeta, grupos, enviar, novedades = NOVEDADES }) {
  const anuncio = leerAnuncio(carpeta);
  const actual = novedades[0].version;
  if (!anuncio || anuncio.ultima === actual || !grupos.has(anuncio.grupo)) return false;
  const texto = textoNovedades(anuncio.ultima, novedades);
  // Se anota antes de enviar: si algo sale mal, es mejor no avisar que repetir el mensaje en cada reinicio.
  guardarAnuncio(carpeta, { ...anuncio, ultima: actual });
  if (!texto) return false;
  await enviar(anuncio.grupo, texto);
  return true;
}
