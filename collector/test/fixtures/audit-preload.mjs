// Servicios controlados para probar la entrada real de npm run auditar sin usar la red.
import { registerHooks } from 'node:module';
import { contentHash, originalHash, profileHash } from '../../../.github/scripts/fingerprint.mjs';

const scenario = process.env.PCS_AUDIT_CASE;
const now = Date.parse('2026-12-03T19:00:00Z');
Date.now = () => now;
const club = { club_id: 7, name: 'Club de prueba', platform: 'common-gen5' };
const storedMatch = {
  matchId: 'prueba-guardado',
  timestamp: now / 1000 - 3600,
  clubs: { 7: { goals: 1, goalsAgainst: 0, wins: 1 } },
  players: { 8: { testPlayer: { playername: 'usuario-anterior' } } },
};
const recentMatch = {
  ...storedMatch,
  matchId: 'prueba-pendiente',
  timestamp: now / 1000 - (scenario === 'limite' ? 45 * 60 : 60),
};
const pendingScenarios = ['reciente', 'reciente-con-tablas', 'reciente-con-crudo', 'limite'];
const liveMatch = structuredClone(storedMatch);
if (scenario === 'nombre' || scenario === 'nombre-y-marcador') liveMatch.players[8].testPlayer.playername = 'usuario-actual';
if (scenario === 'nombre-y-marcador') liveMatch.clubs[7].goals = 2;
const liveMatches = scenario === 'sin-ea' ? [] : pendingScenarios.includes(scenario) ? [liveMatch, recentMatch] : [liveMatch];

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier !== 'proclubs-sdk') return nextResolve(specifier, context);
    const code = "export class ProClubsClient { clubs = { search: async () => globalThis.eaFixture.clubs }; matches = { list: async ({ type }) => type === 'leagueMatch' ? globalThis.eaFixture.liveMatches : [] }; }";
    return { url: 'data:text/javascript,' + encodeURIComponent(code), shortCircuit: true };
  },
});
globalThis.eaFixture = { clubs: [{ clubId: club.club_id, clubName: club.name }], liveMatches };

const matchRow = (match, goals = 1) => ({ match_id: match.matchId, goals_for: goals, goals_against: 0, outcome: 'win' });
const capture = (match) => ({
  match_id: match.matchId,
  club_id: club.club_id,
  sha256_original: originalHash(match),
  sha256_contenido_v1: contentHash(match),
  sha256_contenido_v2: contentHash(match, 'contenido-v2'),
  sha256_perfil: profileHash(match),
});
const captures = ['reciente-con-crudo', 'contenido-parcial'].includes(scenario) ? [capture(storedMatch), capture(recentMatch)] : [capture(storedMatch)];
const { sha256_original, sha256_contenido_v1, sha256_contenido_v2, sha256_perfil } = capture(storedMatch);
const header = 'match_id,club_id,sha256,publicada';
const revision = 'a'.repeat(40);
const publishedLine = (sha) => storedMatch.matchId + ',' + club.club_id + ',' + sha + ',2026-12-03';

globalThis.fetch = async (url, options) => {
  const request = new URL(url);
  const route = request.pathname.split('/').at(-1);
  if (request.hostname === 'raw.githubusercontent.com' && !request.pathname.includes(`/${revision}/`)) {
    throw new Error('La auditoría debe leer todos los CSV del mismo commit.');
  }
  switch (route) {
    case 'huellas':
      return Response.json({ sha: revision });
    case 'commits':
      if (request.searchParams.get('sha') !== revision || request.searchParams.get('path') !== 'huellas-contenido-v2.csv') {
        throw new Error('La consulta de historial debe usar el commit y la ruta del archivo v2.');
      }
      if (scenario === 'historial-503') return new Response(null, { status: 503 });
      return Response.json(scenario === 'v2-perdida' ? [{ sha: revision }] : []);
    case 'raw_match_capture_hashes_v2_page': {
      if (scenario === 'sin-rpc') return new Response(null, { status: 404 });
      const { p_despues } = JSON.parse(options.body);
      if (scenario === 'pagina-503' && p_despues !== null) return new Response(null, { status: 503 });
      return Response.json(p_despues === null ? captures : []);
    }
    case 'clubs':
      return Response.json([club]);
    case 'matches': {
      if (scenario === 'error-tablas') return new Response(null, { status: 503 });
      const rows = [matchRow(storedMatch, ['diferencia', 'diferencia-e-incompleta'].includes(scenario) ? 2 : 1)];
      if (scenario === 'reciente-con-tablas') rows.push(matchRow(recentMatch));
      return Response.json(rows);
    }
    case 'player_match_stats':
      return Response.json([]);
    case 'huellas.csv': {
      const rows = scenario === 'original-vacio' ? [] : [publishedLine(sha256_original)];
      if (scenario === 'contenido-parcial') rows.push(publishedLine(originalHash(recentMatch)).replace(storedMatch.matchId, recentMatch.matchId));
      return new Response([header, ...rows, ''].join('\n'));
    }
    case 'huellas-contenido-v1.csv': {
      if (['contenido-404', 'diferencia-e-incompleta'].includes(scenario)) return new Response(null, { status: 404 });
      if (scenario === 'contenido-503') return new Response(null, { status: 503 });
      const rows = scenario === 'contenido-vacio' ? '' : publishedLine(sha256_contenido_v1) + ',' + sha256_original + '\n';
      return new Response(header + ',sha256_original\n' + rows);
    }
    case 'huellas-contenido-v2.csv':
      if (['transicion', 'v2-perdida', 'historial-503'].includes(scenario)) return new Response(null, { status: 404 });
      if (scenario === 'v2-sin-fila') return new Response(header + ',sha256_original\n');
      return new Response(header + ',sha256_original\n' + publishedLine(sha256_contenido_v2) + ',' + sha256_original + '\n');
    case 'huellas-perfil-v1.csv':
      return scenario === 'perfil-404' ? new Response(null, { status: 404 }) : new Response(header + '\n' + publishedLine(sha256_perfil) + '\n');
    default:
      throw new Error('Petición sin fixture: ' + route);
  }
};
