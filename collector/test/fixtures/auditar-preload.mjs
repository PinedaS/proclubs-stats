// Servicios controlados para probar la entrada real de npm run auditar sin usar la red.
import { registerHooks } from 'node:module';
import { huellaContenido, huellaOriginal, huellaPerfil } from '../../../.github/scripts/huella.mjs';

const caso = process.env.PCS_AUDIT_CASE;
const ahora = Date.parse('2026-12-03T19:00:00Z');
Date.now = () => ahora;
const club = { club_id: 7, name: 'Club de prueba', platform: 'common-gen5' };
const guardado = {
  matchId: 'prueba-guardado',
  timestamp: ahora / 1000 - 3600,
  clubs: { 7: { goals: 1, goalsAgainst: 0, wins: 1 } },
  players: { 8: { prueba: { playername: 'usuario-anterior' } } },
};
const reciente = {
  ...guardado,
  matchId: 'prueba-pendiente',
  timestamp: ahora / 1000 - (caso === 'limite' ? 45 * 60 : 60),
};
const pendientes = ['reciente', 'reciente-con-tablas', 'reciente-con-crudo', 'limite'];
const enVivo = structuredClone(guardado);
if (caso === 'nombre' || caso === 'nombre-y-marcador') enVivo.players[8].prueba.playername = 'usuario-actual';
if (caso === 'nombre-y-marcador') enVivo.clubs[7].goals = 2;
const partidos = caso === 'sin-ea' ? [] : pendientes.includes(caso) ? [enVivo, reciente] : [enVivo];

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier !== 'proclubs-sdk') return nextResolve(specifier, context);
    const codigo = "export class ProClubsClient { clubs = { search: async () => globalThis.eaFixture.clubs }; matches = { list: async ({ type }) => type === 'leagueMatch' ? globalThis.eaFixture.partidos : [] }; }";
    return { url: 'data:text/javascript,' + encodeURIComponent(codigo), shortCircuit: true };
  },
});
globalThis.eaFixture = { clubs: [{ clubId: club.club_id, clubName: club.name }], partidos };

const fila = (partido, goles = 1) => ({ match_id: partido.matchId, goals_for: goles, goals_against: 0, outcome: 'win' });
const captura = (partido) => ({
  match_id: partido.matchId,
  club_id: club.club_id,
  sha256_original: huellaOriginal(partido),
  sha256_contenido_v1: huellaContenido(partido),
  sha256_contenido_v2: huellaContenido(partido, 'contenido-v2'),
  sha256_perfil: huellaPerfil(partido),
});
const capturas = ['reciente-con-crudo', 'contenido-parcial'].includes(caso) ? [captura(guardado), captura(reciente)] : [captura(guardado)];
const { sha256_original, sha256_contenido_v1, sha256_contenido_v2, sha256_perfil } = captura(guardado);
const encabezado = 'match_id,club_id,sha256,publicada';
const revision = 'a'.repeat(40);
const publicada = (sha) => guardado.matchId + ',' + club.club_id + ',' + sha + ',2026-12-03';

globalThis.fetch = async (url, opciones) => {
  const peticion = new URL(url);
  const ruta = peticion.pathname.split('/').at(-1);
  if (peticion.hostname === 'raw.githubusercontent.com' && !peticion.pathname.includes(`/${revision}/`)) {
    throw new Error('La auditoría debe leer todos los CSV del mismo commit.');
  }
  switch (ruta) {
    case 'huellas':
      return Response.json({ sha: revision });
    case 'commits':
      if (peticion.searchParams.get('sha') !== revision || peticion.searchParams.get('path') !== 'huellas-contenido-v2.csv') {
        throw new Error('La consulta de historial debe usar el commit y la ruta del archivo v2.');
      }
      if (caso === 'historial-503') return new Response(null, { status: 503 });
      return Response.json(caso === 'v2-perdida' ? [{ sha: revision }] : []);
    case 'raw_match_capture_hashes_v2_page': {
      if (caso === 'sin-rpc') return new Response(null, { status: 404 });
      const { p_despues } = JSON.parse(opciones.body);
      if (caso === 'pagina-503' && p_despues !== null) return new Response(null, { status: 503 });
      return Response.json(p_despues === null ? capturas : []);
    }
    case 'clubs':
      return Response.json([club]);
    case 'matches': {
      if (caso === 'error-tablas') return new Response(null, { status: 503 });
      const filas = [fila(guardado, ['diferencia', 'diferencia-e-incompleta'].includes(caso) ? 2 : 1)];
      if (caso === 'reciente-con-tablas') filas.push(fila(reciente));
      return Response.json(filas);
    }
    case 'player_match_stats':
      return Response.json([]);
    case 'huellas.csv': {
      const filas = caso === 'original-vacio' ? [] : [publicada(sha256_original)];
      if (caso === 'contenido-parcial') filas.push(publicada(huellaOriginal(reciente)).replace(guardado.matchId, reciente.matchId));
      return new Response([encabezado, ...filas, ''].join('\n'));
    }
    case 'huellas-contenido-v1.csv': {
      if (['contenido-404', 'diferencia-e-incompleta'].includes(caso)) return new Response(null, { status: 404 });
      if (caso === 'contenido-503') return new Response(null, { status: 503 });
      const filas = caso === 'contenido-vacio' ? '' : publicada(sha256_contenido_v1) + ',' + sha256_original + '\n';
      return new Response(encabezado + ',sha256_original\n' + filas);
    }
    case 'huellas-contenido-v2.csv':
      if (['transicion', 'v2-perdida', 'historial-503'].includes(caso)) return new Response(null, { status: 404 });
      if (caso === 'v2-sin-fila') return new Response(encabezado + ',sha256_original\n');
      return new Response(encabezado + ',sha256_original\n' + publicada(sha256_contenido_v2) + ',' + sha256_original + '\n');
    case 'huellas-perfil-v1.csv':
      return caso === 'perfil-404' ? new Response(null, { status: 404 }) : new Response(encabezado + '\n' + publicada(sha256_perfil) + '\n');
    default:
      throw new Error('Petición sin fixture: ' + ruta);
  }
};
