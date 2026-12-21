// Auditoría independiente (pedido del usuario, 2026-12-01). Cualquiera la puede correr en su PC,
// sin claves ni acceso especial, y no depende del colector:
//   1. Pide a EA, directo, los últimos partidos de cada club (los mismos que muestra la web de
//      EA) y compara cada dato con lo que tiene la base que lee el dashboard.
//      Además calcula la huella de contenido del JSON que manda EA y la compara con la del JSON
//      guardado: así se comprueba el propio JSON guardado, no solo las tablas.
//   2. Compara las huellas de hoy de cada partido con las publicadas en la rama `huellas` del
//      repo (no se puede borrar ni reescribir): si el contenido de un partido viejo cambió, se nota.
// Uso (desde collector/): npm ci && npm run auditar
// Ver docs/auditoria.md y docs/huellas.md.
import fs from 'node:fs';
import { ClubNotFoundError, EaMatchSource } from '../src/ea-source.ts';
import type { MatchType } from '../src/domain.ts';
import { METODO_CONTENIDO_V2, huellaContenido, huellaPerfil } from '../../.github/scripts/huella.mjs';
import {
  ARCHIVO_CONTENIDO_V2, AVISO_NOMBRE, AVISO_PERFIL, ENCABEZADO_CONTENIDO, ENCABEZADO_ORIGINAL, PARAMETROS_CAPTURAS, RPC_CAPTURAS,
  archivoContenido, archivoPerfil, compararHuellas, leerCapturas, leerConciliacion, leerCsv, leerExcepcionesContenido, listarNoResueltas,
  type Captura, type CsvHuellas,
} from '../../.github/scripts/huellas-lib.mjs';

type Row = Record<string, unknown>;
const TYPES: MatchType[] = ['leagueMatch', 'playoffMatch', 'friendlyMatch'];
const REPOSITORIO = 'PinedaS/proclubs-stats';
const GITHUB_API = `https://api.github.com/repos/${REPOSITORIO}`;
const RECENT_MS = 45 * 60 * 1000; // un partido de los últimos 45 min puede no estar capturado todavía

// Clave pública del dashboard (solo lectura), la misma que usa cualquier visitante.
const configuracionDb = fs.promises.readFile(new URL('../../dashboard/config.js', import.meta.url), 'utf8').then((cfg) => {
  const url = cfg.match(/https:\/\/[a-z0-9]+\.supabase\.co/)?.[0];
  const key = cfg.match(/sb_publishable_[A-Za-z0-9_-]+/)?.[0];
  if (!url || !key) throw new Error('No se encontró la configuración pública en dashboard/config.js');
  return { url, key };
});

async function pedirDb(pathAndQuery: string, body?: unknown) {
  const { url, key } = await configuracionDb;
  return fetch(`${url}/rest/v1/${pathAndQuery}`, {
    method: body ? 'POST' : 'GET',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function db<T = Row[]>(pathAndQuery: string): Promise<T> {
  const res = await pedirDb(pathAndQuery);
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

const discrepancies: string[] = [];
const incomplete: string[] = [];
const notes: string[] = [];
let checkedMatches = 0, checkedPlayers = 0, checkedContent = 0;

const capturas = await pedirDb(`rpc/${RPC_CAPTURAS}`, PARAMETROS_CAPTURAS)
  .then(leerCapturas)
  .catch((err: Error) => {
    incomplete.push(err.message);
    return undefined;
  });

// ---------------------------------------------------------------------------------------
// 1. EA en vivo frente a la base
// ---------------------------------------------------------------------------------------
async function comprobarEa(capturas: Map<string, Captura> | undefined) {
  const clubs = await db<{ club_id: number; name: string; platform: string | null }[]>('clubs?select=club_id,name,platform&order=name');
  for (const club of clubs) {
    const ea = new EaMatchSource((club.platform as 'common-gen5') ?? 'common-gen5');
    let found;
    try { found = await ea.findClubByName(club.name); } catch (err) {
      if (err instanceof ClubNotFoundError) notes.push(`${club.name}: EA no lo encontró por nombre. Puede ser de un juego anterior.`);
      else incomplete.push(`${club.name}: error al buscar el club en EA (${(err as Error).message}).`);
      continue;
    }
    if (found.clubId !== String(club.club_id)) {
      notes.push(`${club.name}: EA lo identifica ahora como ${found.clubId} y la base como ${club.club_id} (los IDs cambian cada juego). Se omite.`);
      continue;
    }
    let eaMatches;
    try {
      eaMatches = (await Promise.all(TYPES.map((t) => ea.listMatches(found.clubId, t)))).flat();
    } catch (err) {
      incomplete.push(`${club.name}: error al pedir los partidos a EA (${(err as Error).message}).`);
      continue;
    }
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
      const guardada = capturas?.get(id);
      if (!row) {
        if (Date.now() - when.getTime() >= RECENT_MS) {
          discrepancies.push(`${label}: EA lo muestra, pero NO está en la base.`);
        } else {
          // El crudo se guarda primero. La normalización puede estar en curso.
          const pendiente = guardada ? 'falta normalizar el partido' : 'todavía no capturado';
          notes.push(`${label}: ${pendiente} (es de hace menos de 45 min).`);
        }
      }
      if (guardada) {
        const payload = JSON.parse(JSON.stringify(m));
        if (row) checkedContent++;
        if (guardada.sha256_contenido_v2 !== huellaContenido(payload, METODO_CONTENIDO_V2)) {
          discrepancies.push(`${label}: el JSON guardado NO coincide con el que manda EA (contenido-v2).`);
        } else if (guardada.sha256_contenido_v1 !== huellaContenido(payload)) {
          notes.push(`${label}: ${AVISO_NOMBRE} (EA frente a la captura guardada).`);
        }
        if (guardada.sha256_perfil !== huellaPerfil(payload)) notes.push(`${label}: ${AVISO_PERFIL} (EA frente a la captura guardada).`);
      } else if (capturas && row) {
        incomplete.push(`${label}: falta la huella guardada del partido ${id} que muestra EA.`);
      }
      if (!row) continue;
      checkedMatches++;
      for (const [name, a, b] of [['goles a favor', row.goals_for, int(ours.goals)], ['goles en contra', row.goals_against, int(ours.goalsAgainst)], ['resultado', row.outcome, outcomeOf(ours)]] as const) {
        if (!same(a, b)) discrepancies.push(`${label}: ${name} = ${a} en la base, ${b} según EA.`);
      }
      const players = ((m.players as Row)?.[found.clubId] ?? {}) as Record<string, Row>;
      for (const [pid, p] of Object.entries(players)) {
        const dbp = byKey.get(`${id}|${pid}`);
        if (!dbp) { discrepancies.push(`${label}: ${p.playername} jugó según EA, pero no está en la base.`); continue; }
        checkedPlayers++;
        for (const [name, col, key, conv] of PLAYER_FIELDS) {
          const mine = col === 'rating' && dbp[col] != null ? Number(dbp[col]).toFixed(2) : dbp[col];
          const theirs = conv(p[key]);
          if (!same(mine, theirs)) discrepancies.push(`${label}: ${p.playername}, ${name} = ${mine} en la base, ${theirs} según EA.`);
        }
      }
      const extra = dbPlayers.filter((p) => p.match_id === id && !(String(p.player_id) in players));
      for (const p of extra) discrepancies.push(`${label}: ${p.playername} está en la base, pero EA no lo muestra en ese partido.`);
    }
  }
}

try {
  await comprobarEa(capturas);
} catch (err) {
  incomplete.push((err as Error).message);
}
if (checkedMatches === 0 || checkedContent === 0) {
  incomplete.push('EA en vivo: ningún partido guardado se pudo comparar en tablas y por huella de contenido.');
}

// ---------------------------------------------------------------------------------------
// 2. Huellas de hoy frente a las publicadas
// ---------------------------------------------------------------------------------------
// Mismas reglas que el workflow huellas.yml (docs/huellas.md): un contenido distinto, un partido
// que falta o un cambio del JSON original sin evidencia es un problema; un cambio demostrado solo
// en campos volátiles es una nota; las discrepancias históricas no resueltas se listan aparte.
let checkedHashes = 0, checkedContentHashes = 0, checkedContentV2Hashes = 0, checkedProfileHashes = 0;
const conciliacion = leerConciliacion(JSON.parse(fs.readFileSync(new URL('../../.github/scripts/huellas-conciliacion.json', import.meta.url), 'utf8')));
let excepciones: ReturnType<typeof leerExcepcionesContenido> | undefined;
try {
  excepciones = leerExcepcionesContenido(JSON.parse(fs.readFileSync(new URL('../../.github/scripts/huellas-excepciones-contenido.json', import.meta.url), 'utf8')));
} catch (err) {
  incomplete.push((err as Error).message);
}
let arranqueV2 = false; // true solo si el historial confirma que el CSV v2 nunca se publicó
const unresolved = listarNoResueltas(conciliacion, excepciones ?? new Map());

async function pedirGitHub(ruta: string) {
  const res = await fetch(`${GITHUB_API}/${ruta}`);
  if (!res.ok) throw new Error(`GitHub: HTTP ${res.status} al consultar el historial de huellas.`);
  return res.json();
}

async function leerPublicadas(revision: string, nombre: string, encabezado: string): Promise<CsvHuellas> {
  const res = await fetch(`https://raw.githubusercontent.com/${REPOSITORIO}/${revision}/${nombre}`);
  if (res.status === 404 && nombre === archivoPerfil()) {
    notes.push(`${nombre}: HTTP 404, falta el archivo de perfil.`);
    return leerCsv(null, encabezado);
  }
  if (res.status === 404 && nombre === ARCHIVO_CONTENIDO_V2) {
    const historial = await pedirGitHub(`commits?sha=${revision}&path=${nombre}&per_page=1`);
    if (!Array.isArray(historial) || historial.length) throw new Error(`Falta ${nombre} y el historial no confirma un primer arranque.`);
    arranqueV2 = true;
    notes.push(`${nombre}: transición pendiente. Se comprueban la v1 y las conciliaciones publicadas.`);
    return leerCsv(null, encabezado);
  }
  if (!res.ok) throw new Error(`No se pudo leer ${nombre} (HTTP ${res.status}).`);
  return leerCsv(await res.text(), encabezado, { historial: nombre === archivoPerfil() });
}

try {
  const { sha } = await pedirGitHub('commits/huellas') as { sha?: unknown };
  if (typeof sha !== 'string' || !/^[0-9a-f]{40}$/.test(sha)) throw new Error('GitHub no devolvió una revisión válida de la rama huellas.');
  const [original, contenido, contenidoV2, perfil] = await Promise.all([
    leerPublicadas(sha, 'huellas.csv', ENCABEZADO_ORIGINAL),
    leerPublicadas(sha, archivoContenido(), ENCABEZADO_CONTENIDO),
    leerPublicadas(sha, ARCHIVO_CONTENIDO_V2, ENCABEZADO_CONTENIDO),
    leerPublicadas(sha, archivoPerfil(), ENCABEZADO_ORIGINAL),
  ]);
  if (capturas && excepciones) {
    const r = compararHuellas({ original, contenido, contenidoV2, perfil, capturas, fecha: '', conciliacion, excepciones, arranqueV2 });
    const comparadas = (csv: CsvHuellas) => [...csv.publicadas.keys()].filter((id) => capturas.has(id)).length;
    checkedHashes = comparadas(original);
    checkedContentHashes = comparadas(contenido);
    checkedContentV2Hashes = comparadas(contenidoV2);
    checkedProfileHashes = comparadas(perfil);
    discrepancies.push(...r.fallas);
    incomplete.push(...r.faltanLineas);
    notes.push(...r.avisos);
    if (checkedHashes === 0) incomplete.push('No se comparó ninguna huella original publicada.');
    if (checkedContentHashes === 0) incomplete.push('No se comparó ninguna huella de contenido-v1 publicada.');
  }
} catch (err) {
  incomplete.push(`No se pudieron comparar las huellas publicadas: ${(err as Error).message}`);
}

// ---------------------------------------------------------------------------------------
console.log('\nAuditoría de los datos del dashboard');
console.log('=====================================');
console.log(`EA en vivo: ${checkedMatches} partidos y ${checkedPlayers} actuaciones de jugadores comparados dato por dato.`);
console.log(`JSON guardado frente a EA (huella de contenido): ${checkedContent} partidos.`);
console.log(`Huellas publicadas en la rama "huellas": ${checkedHashes} originales, ${checkedContentHashes} contenido-v1, ${checkedContentV2Hashes} contenido-v2 y ${checkedProfileHashes} de perfil comparadas.`);
for (const n of notes) console.log(`  Nota: ${n}`);
if (unresolved.length) {
  console.log(`\n⚠ ${unresolved.length} discrepancia(s) histórica(s) NO RESUELTA(S) (registradas; ver docs/huellas.md):`);
  for (const u of unresolved) console.log(`  - ${u}`);
}
if (discrepancies.length) {
  console.log('\n✗ Discrepancias de integridad:');
  for (const p of discrepancies) console.log(`  - ${p}`);
}
if (incomplete.length) {
  console.log('\n! Auditoría incompleta:');
  for (const p of incomplete) console.log(`  - ${p}`);
  process.exitCode = 2;
} else if (discrepancies.length) {
  process.exitCode = 1;
} else {
  console.log(unresolved.length
    ? '\n✔ Auditoría satisfactoria, con las discrepancias históricas no resueltas de arriba.'
    : '\n✔ Auditoría satisfactoria. Las comprobaciones obligatorias coinciden.');
}
