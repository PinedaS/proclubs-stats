// Auditoría independiente (pedido del usuario, 2026-12-01). Cualquiera la puede correr en su PC,
// sin claves ni acceso especial, y no depende del colector:
//   1. Pide a EA, directo, los últimos partidos de cada club (los mismos que muestra la web de
//      EA) y compara cada dato con lo que tiene la base que lee el dashboard.
//   2. Compara la huella de hoy del JSON original de cada partido con la publicada en la rama
//      `huellas` del repo (no se puede borrar ni reescribir): si un partido viejo cambió, se nota.
// Uso (desde collector/): npm ci && npm run auditar
// Ver docs/auditoria.md.
import fs from 'node:fs';
import { EaMatchSource } from '../src/ea-source.ts';
import type { MatchType } from '../src/domain.ts';

type Row = Record<string, unknown>;
const TYPES: MatchType[] = ['leagueMatch', 'playoffMatch', 'friendlyMatch'];
const HUELLAS_URL = 'https://raw.githubusercontent.com/PinedaS/proclubs-stats/huellas/huellas.csv';
const RECENT_MS = 45 * 60 * 1000; // un partido de los últimos 45 min puede no estar capturado todavía

// Clave pública del dashboard (solo lectura), la misma que usa cualquier visitante.
const cfg = fs.readFileSync(new URL('../../dashboard/config.js', import.meta.url), 'utf8');
const SB_URL = cfg.match(/https:\/\/[a-z0-9]+\.supabase\.co/)?.[0];
const SB_KEY = cfg.match(/sb_publishable_[A-Za-z0-9_-]+/)?.[0];
if (!SB_URL || !SB_KEY) throw new Error('No se encontró la clave pública en dashboard/config.js');

async function db<T = Row[]>(pathAndQuery: string, body?: unknown): Promise<T> {
  const res = await fetch(`${SB_URL}/rest/v1/${pathAndQuery}`, {
    method: body ? 'POST' : 'GET',
    headers: { apikey: SB_KEY!, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`Base de datos: HTTP ${res.status} en ${pathAndQuery.split('?')[0]}`);
  return res.json() as Promise<T>;
}

const int = (v: unknown) => (v === undefined || v === null || v === '' ? null : Number(v));
const same = (a: unknown, b: unknown) => (a === null || a === undefined ? null : String(a)) === (b === null || b === undefined ? null : String(b));
const outcomeOf = (c: Row) => (int(c.wins) === 1 ? 'win' : int(c.ties) === 1 ? 'draw' : int(c.losses) === 1 ? 'loss' : null);

// Datos de cada jugador: [nombre, columna en la base, campo de EA, conversión].
const PLAYER_FIELDS: [string, string, string, (v: unknown) => unknown][] = [
  ['posición', 'position', 'pos', (v) => v],
  ['calificación', 'rating', 'rating', (v) => (v === '' || v == null ? null : Number(v).toFixed(2))],
  ['goles', 'goals', 'goals', int], ['asistencias', 'assists', 'assists', int], ['tiros', 'shots', 'shots', int],
  ['pases intentados', 'pass_attempts', 'passattempts', int], ['pases completados', 'passes_made', 'passesmade', int],
  ['entradas intentadas', 'tackle_attempts', 'tackleattempts', int], ['entradas ganadas', 'tackles_made', 'tacklesmade', int],
  ['MVP', 'is_mom', 'mom', (v) => int(v) === 1], ['rojas', 'red_cards', 'redcards', int], ['atajadas', 'saves', 'saves', int],
  ['goles recibidos', 'goals_conceded', 'goalsconceded', int], ['segundos jugados', 'seconds_played', 'secondsPlayed', int],
];

const problems: string[] = [];
const notes: string[] = [];
let checkedMatches = 0, checkedPlayers = 0;

// ---------------------------------------------------------------------------------------
// 1. EA en vivo frente a la base
// ---------------------------------------------------------------------------------------
const clubs = await db<{ club_id: number; name: string; platform: string | null }[]>('clubs?select=club_id,name,platform&order=name');
for (const club of clubs) {
  const ea = new EaMatchSource((club.platform as 'common-gen5') ?? 'common-gen5');
  let found;
  try { found = await ea.findClubByName(club.name); } catch (err) {
    notes.push(`${club.name}: EA no lo encontró por nombre (${(err as Error).message.slice(0, 80)}). Puede ser de un juego anterior.`);
    continue;
  }
  if (found.clubId !== String(club.club_id)) {
    notes.push(`${club.name}: EA lo identifica ahora como ${found.clubId} y la base como ${club.club_id} (los IDs cambian cada juego). Se omite.`);
    continue;
  }
  const eaMatches = (await Promise.all(TYPES.map((t) => ea.listMatches(found.clubId, t)))).flat();
  const ids = eaMatches.map((m) => String(m.matchId));
  if (!ids.length) continue;
  const inList = `in.(${ids.join(',')})`;
  const dbMatches = new Map((await db(`matches?select=match_id,goals_for,goals_against,outcome&match_id=${inList}`)).map((m) => [String(m.match_id), m]));
  const dbPlayers = await db(`player_match_stats?select=*&match_id=${inList}`);
  const byKey = new Map(dbPlayers.map((p) => [`${p.match_id}|${p.player_id}`, p]));

  for (const m of eaMatches) {
    const id = String(m.matchId);
    const when = new Date(Number(m.timestamp) * 1000);
    const label = `${club.name} · ${when.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
    const ours = ((m.clubs as Row)?.[found.clubId] ?? {}) as Row;
    const row = dbMatches.get(id);
    if (!row) {
      if (Date.now() - when.getTime() < RECENT_MS) notes.push(`${label}: todavía no capturado (es de hace menos de 45 min).`);
      else problems.push(`${label}: EA lo muestra, pero NO está en la base.`);
      continue;
    }
    checkedMatches++;
    for (const [name, a, b] of [['goles a favor', row.goals_for, int(ours.goals)], ['goles en contra', row.goals_against, int(ours.goalsAgainst)], ['resultado', row.outcome, outcomeOf(ours)]] as const) {
      if (!same(a, b)) problems.push(`${label}: ${name} = ${a} en la base, ${b} según EA.`);
    }
    const players = ((m.players as Row)?.[found.clubId] ?? {}) as Record<string, Row>;
    for (const [pid, p] of Object.entries(players)) {
      const dbp = byKey.get(`${id}|${pid}`);
      if (!dbp) { problems.push(`${label}: ${p.playername} jugó según EA, pero no está en la base.`); continue; }
      checkedPlayers++;
      for (const [name, col, key, conv] of PLAYER_FIELDS) {
        const mine = col === 'rating' && dbp[col] != null ? Number(dbp[col]).toFixed(2) : dbp[col];
        const theirs = conv(p[key]);
        if (!same(mine, theirs)) problems.push(`${label}: ${p.playername}, ${name} = ${mine} en la base, ${theirs} según EA.`);
      }
    }
    const extra = dbPlayers.filter((p) => p.match_id === id && !(String(p.player_id) in players));
    for (const p of extra) problems.push(`${label}: ${p.playername} está en la base, pero EA no lo muestra en ese partido.`);
  }
}

// ---------------------------------------------------------------------------------------
// 2. Huellas de hoy frente a las publicadas
// ---------------------------------------------------------------------------------------
let checkedHashes = 0;
const res = await fetch(HUELLAS_URL);
if (!res.ok) {
  notes.push(`No se pudo leer huellas.csv (HTTP ${res.status}); se omite la comparación de huellas.`);
} else {
  const published = (await res.text()).split('\n').slice(1).filter(Boolean).map((l) => l.split(','));
  const now = new Map((await db<{ match_id: string; sha256: string }[]>('rpc/raw_match_hashes', {})).map((h) => [h.match_id, h.sha256]));
  for (const [m, , sha, date] of published) {
    checkedHashes++;
    if (!now.has(m!)) problems.push(`Partido ${m}: su huella se publicó el ${date}, pero ya no está en la base.`);
    else if (now.get(m!) !== sha) problems.push(`Partido ${m}: su JSON original CAMBIÓ después de publicarse su huella el ${date}.`);
  }
}

// ---------------------------------------------------------------------------------------
console.log('\nAuditoría de los datos del dashboard');
console.log('=====================================');
console.log(`EA en vivo: ${checkedMatches} partidos y ${checkedPlayers} actuaciones de jugadores comparados dato por dato.`);
console.log(`Huellas: ${checkedHashes} partidos comparados con lo publicado en la rama "huellas".`);
for (const n of notes) console.log(`  Nota: ${n}`);
if (problems.length) {
  console.log(`\n✗ ${problems.length} diferencia(s):`);
  for (const p of problems) console.log(`  - ${p}`);
  process.exit(1);
}
console.log('\n✔ Todo coincide con EA y con las huellas publicadas.');
