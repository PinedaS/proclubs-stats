// Lee los datos del bot con la clave pública del dashboard (solo lectura) y su mismo código de carga.
import * as calc from '../dashboard/calc.js';
import { loadRefreshData } from '../dashboard/refresh-data.js';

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
  async function buscarClub() {
    // Un proceso que queda encendido no puede contestar con lecturas viejas.
    api.invalidateReadCache();
    const club = (await api.getClubs()).find((c) => c.name === clubName);
    if (!club) throw new Error(`No hay datos del club configurado: ${clubName}`);
    return club.club_id;
  }

  return {
    /** Último partido por fecha de juego y las filas de nuestros jugadores; null si no hay partidos. */
    async ultimoPartido() {
      const clubId = await buscarClub();
      const [partido] = await api.getRecentMatches(clubId, 1);
      if (!partido) return null;
      const filas = await api.getRatingsTimeline(filters(clubId, partido.played_at));
      return { partido, jugadores: filas.filter((f) => f.match_id === partido.match_id) };
    },

    /** Totales de los jugadores del club, sin calcular Mejor jugador. */
    async jugadores() {
      return api.getPersonStats(filters(await buscarClub()));
    },

    /** Jugadores del club y el resultado de Mejor jugador, calculado con el código del dashboard. */
    async mejorJugador() {
      const clubId = await buscarClub();
      const datos = await loadRefreshData(api, { base: filters(clubId), lastN: null, photos: new Map(), members: null }, () => true);
      if (datos.timelineFailed) throw new Error('No se pudieron leer los partidos de los jugadores');
      const { ranking, timeline, members, oppPlayers } = datos;
      // calc.js guarda un estado global: crearBot atiende las preguntas de a una para no mezclarlo.
      calc.setState({ clubId, ranking, timeline, members, oppPlayers, minMatches: 1, levels: new Map() });
      const { rows, min } = calc.computeBest();
      const puestos = rows.filter((r) => Number.isFinite(r.total)).map((r) => ({ id: r.p.person_id, nombre: r.p.person_name, puntaje: r.total }));
      return { jugadores: ranking, puestos, minimo: min, timeline };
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
