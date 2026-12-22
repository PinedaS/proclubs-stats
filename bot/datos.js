// Lee los datos del bot con la clave pública del dashboard (solo lectura) y su mismo código de carga.
import * as calc from '../dashboard/calc.js';
import { dashboardLink } from '../dashboard/links.js';
import { loadRefreshData } from '../dashboard/refresh-data.js';
import { balanceDe } from './balance.js';

/** El club que contesta el bot: su nombre exacto, como lo guarda EA. */
export const CLUB = process.env.BOT_CLUB_NAME?.trim() || 'FC Aston Huila';

/** Los filtros con los que abre el dashboard: todos los tipos de partido y todas las fechas. */
const TYPES = ['leagueMatch', 'playoffMatch', 'friendlyMatch'];
const filters = (clubId, from = null) => ({ types: TYPES, from, to: null, excludeIncomplete: false, clubId });

/**
 * @param {typeof import('../dashboard/api.js')} api
 * @param {string} clubName Nombre exacto del club, como lo guarda EA.
 */
export function crearDatos(api, clubName) {
  let clubLeido = null;

  async function buscarClub() {
    // Un proceso que queda encendido no puede contestar con lecturas viejas.
    api.invalidateReadCache();
    const club = (await api.getClubs()).find((c) => c.name === clubName);
    if (!club) throw new Error(`No hay datos del club configurado: ${clubName}`);
    return (clubLeido = club.club_id);
  }

  /** Lo mismo que carga el dashboard, con todos los datos del ranking calculados por persona. */
  async function cargar(clubId, ultimos) {
    const datos = await loadRefreshData(api, { base: filters(clubId), lastN: ultimos, photos: new Map(), members: null }, () => true);
    if (datos.timelineFailed) throw new Error('No se pudieron leer los partidos de los jugadores');
    if (datos.lastFailed) throw new Error('No se pudo leer el corte de los últimos partidos');
    return { ...datos, jugadores: calc.addExtraCounters(datos.ranking, datos.timeline, api.EXTRA_COUNTERS).map(calc.deriveRow) };
  }

  async function leerUltimos(clubId, cantidad) {
    const partidos = await api.getRecentMatches(clubId, cantidad);
    if (!partidos.length) return { partidos, filas: [] };
    const ids = new Set(partidos.map((p) => p.match_id));
    const filas = await api.getRatingsTimeline(filters(clubId, partidos.at(-1).played_at));
    return { partidos, filas: filas.filter((f) => ids.has(f.match_id)) };
  }

  return {
    /** Último partido por fecha de juego y las filas de nuestros jugadores; null si no hay partidos. */
    async ultimoPartido() {
      const { partidos, filas } = await leerUltimos(await buscarClub(), 1);
      return partidos.length ? { partido: partidos[0], jugadores: filas } : null;
    },

    /** Los últimos partidos, del más reciente al más antiguo, y las filas de nuestros jugadores en ellos. */
    async ultimosPartidos(cantidad) {
      return leerUltimos(await buscarClub(), cantidad);
    },

    /** Qué se alejó de lo habitual en los últimos partidos, por persona; la referencia es el resto del historial, con los rivales. */
    async balance(cantidad) {
      const clubId = await buscarClub();
      const partidos = await api.getRecentMatches(clubId, cantidad);
      const [todas, rivales] = await Promise.all([api.getRatingsTimeline(filters(clubId)), api.getOpponentPlayers(filters(clubId))]);
      const ids = new Set(partidos.map((p) => p.match_id));
      const horas = new Set(partidos.map((p) => Date.parse(p.played_at)));
      const otras = [...todas.filter((f) => !ids.has(f.match_id)), ...rivales.filter((r) => !horas.has(Date.parse(r.played_at)))];
      const porPersona = Map.groupBy(
        todas.filter((f) => ids.has(f.match_id)),
        (f) => f.person_id,
      );
      const personas = [...porPersona].map(([id, filas]) => ({
        person_id: id,
        person_name: filas[0].person_name,
        partidos: new Set(filas.map((f) => f.match_id)).size,
        incompletos: new Set(filas.filter((f) => f.incomplete).map((f) => f.match_id)).size,
        ...balanceDe(filas, otras),
      }));
      return { partidos, personas: personas.sort((a, b) => b.partidos - a.partidos || a.person_name.localeCompare(b.person_name)) };
    },

    /** Enlace al dashboard en el club de la última lectura. */
    enlace: (destino) => dashboardLink({ club: clubLeido, ...destino }),

    /** Las personas del club, para reconocer un nombre. */
    async nombres() {
      return api.getPersonStats(filters(await buscarClub()));
    },

    /** Todos los datos del ranking por persona. @param {number | null} [ultimos] Solo los últimos partidos del club. */
    async jugadores(ultimos = null) {
      return (await cargar(await buscarClub(), ultimos)).jugadores;
    },

    /** Jugadores del club y el resultado de Mejor jugador, calculado con el código del dashboard. @param {number | null} [ultimos] Solo los últimos partidos del club. */
    async mejorJugador(ultimos = null) {
      const clubId = await buscarClub();
      const { ranking, timeline, members, oppPlayers, jugadores } = await cargar(clubId, ultimos);
      // calc.js guarda un estado global: crearBot atiende las preguntas de a una para no mezclarlo.
      calc.setState({ clubId, ranking, timeline, members, oppPlayers, minMatches: 1, levels: new Map() });
      const { rows, min } = calc.computeBest();
      const puestos = rows.filter((r) => Number.isFinite(r.total)).map((r) => ({ id: r.p.person_id, nombre: r.p.person_name, puntaje: r.total }));
      return { jugadores, puestos, minimo: min, timeline };
    },

    /** Qué tan firme es el orden, con las mismas pruebas del dashboard. */
    async liderato({ puestos, timeline, jugadores }) {
      const u = await calc.bestUncertainty(
        puestos.map((p) => p.id),
        timeline,
        jugadores,
        () => true,
      );
      const { ties, hasTitle } = calc.bestLeaderStatus(u.runs, u.place.get(puestos[0].id)[0], u.pairs);
      return { empates: calc.bestTieGroups(ties), firme: hasTitle };
    },
  };
}
