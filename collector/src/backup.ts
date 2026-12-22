// Respaldo y restauración. Supabase Free NO incluye respaldos (verificado el
// 2026-11-11), y los partidos no se pueden volver a pedir a EA: esto es la red
// de seguridad.
//
//   * exportTables(): cada tabla -> <tabla>.jsonl, ordenada por llave primaria.
//     Un JSON por línea y orden estable: git guarda solo las líneas nuevas.
//   * exportConsistentTables(): exporta, comprueba las llaves y repite si no cuadran.
//   * buildRestoreSql(): genera un .sql para pegar en el SQL Editor (o psql) de un
//     proyecto con las migraciones aplicadas. Conserva los IDs originales.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * En orden de dependencias (FK): así también se restauran. `optional`: tabla de una
 * migración que puede no estar aplicada todavía en el proyecto (despliegue gradual):
 * si no existe, se anota y el respaldo sigue; cualquier otro error lo hace fallar.
 * `orderBy` es la llave primaria. `references`: columna -> tabla a la que apunta su llave
 * foránea (en la tabla de destino la columna se llama igual).
 */
export interface BackupTable {
  name: string;
  orderBy: string[];
  references?: Record<string, string>;
  optional?: boolean;
}

export const BACKUP_TABLES: BackupTable[] = [
  { name: 'clubs', orderBy: ['club_id'] },
  { name: 'persons', orderBy: ['person_id'] },
  { name: 'accounts', orderBy: ['player_id'], references: { person_id: 'persons' } },
  { name: 'matches', orderBy: ['match_id'], references: { club_id: 'clubs' } },
  { name: 'match_raw', orderBy: ['match_id'], references: { club_id: 'clubs' } },
  { name: 'player_match_stats', orderBy: ['match_id', 'player_id'], references: { match_id: 'matches', player_id: 'accounts' } },
  { name: 'collector_runs', orderBy: ['run_id'], references: { club_id: 'clubs' } },
  { name: 'member_snapshots', orderBy: ['club_id', 'member_name', 'snapshot_date'], references: { club_id: 'clubs' } },
  { name: 'club_snapshots', orderBy: ['club_id', 'snapshot_date'], references: { club_id: 'clubs' } },
  { name: 'ea_snapshots', orderBy: ['for_club_id', 'club_id', 'endpoint', 'snapshot_date'], references: { for_club_id: 'clubs' } },
  { name: 'club_seasons', orderBy: ['club_id', 'season_no'], references: { club_id: 'clubs' } },
  // Migración 035 (detección de reinicios de temporada).
  { name: 'club_season_watch', orderBy: ['club_id'], references: { club_id: 'clubs' }, optional: true },
];

/** La tabla no existe en el proyecto (PostgREST 404 / PGRST205, o Postgres 42P01). */
export function isMissingTable(error: { code?: string; message?: string } | null, status?: number): boolean {
  return !!error && (status === 404 || error.code === 'PGRST205' || error.code === '42P01');
}

/** Tablas con identidad: tras restaurar hay que mover su secuencia. */
const IDENTITY_COLUMNS: Record<string, string> = { persons: 'person_id', collector_runs: 'run_id' };

const PAGE_SIZE = 1000; // máximo de filas por petición en Supabase

/** Filas por tabla; null = tabla opcional que todavía no existe en el proyecto. */
export async function exportTables(db: SupabaseClient, dir: string, tables = BACKUP_TABLES): Promise<Record<string, number | null>> {
  await mkdir(dir, { recursive: true });
  const counts: Record<string, number | null> = {};
  for (const { name, orderBy, optional } of tables) {
    const lines: string[] = [];
    let missing = false;
    for (let from = 0; ; from += PAGE_SIZE) {
      let query = db.from(name).select('*');
      for (const col of orderBy) query = query.order(col, { ascending: true });
      const { data, error, status } = await query.range(from, from + PAGE_SIZE - 1);
      if (error && optional && from === 0 && isMissingTable(error, status)) {
        missing = true;
        break;
      }
      if (error) throw new Error(`Respaldo de ${name}: ${error.message}`);
      for (const row of data ?? []) lines.push(JSON.stringify(row));
      if (!data || data.length < PAGE_SIZE) break;
    }
    if (missing) {
      // Sin archivo: buildRestoreSql lo anota como "sin archivo en el respaldo".
      counts[name] = null;
      continue;
    }
    await writeFile(join(dir, `${name}.jsonl`), lines.length ? `${lines.join('\n')}\n` : '');
    counts[name] = lines.length;
  }
  return counts;
}

/**
 * Comprueba llaves repetidas, llaves foráneas sin su fila y partidos sin su crudo.
 * Los mensajes solo llevan tablas, columnas y cantidades, nunca valores:
 * el registro de la ejecución es público.
 */
export async function findBackupProblems(dir: string, tables = BACKUP_TABLES): Promise<string[]> {
  const problems: string[] = [];
  // Llaves de una sola columna, las únicas a las que apunta una llave foránea.
  const keys = new Map<string, Set<string>>();
  for (const { name, orderBy, references = {} } of tables) {
    let text: string;
    try {
      text = await readFile(join(dir, `${name}.jsonl`), 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue; // tabla opcional que no existe
      throw error;
    }
    const seen = new Set<string>();
    const orphans = new Map<string, number>();
    let repeated = 0;
    for (const line of text.split('\n')) {
      if (!line) continue;
      const row = JSON.parse(line) as Record<string, unknown>;
      const key = orderBy.length === 1 ? String(row[orderBy[0]!]) : JSON.stringify(orderBy.map((column) => row[column]));
      if (seen.has(key)) repeated++;
      seen.add(key);
      for (const [column, target] of Object.entries(references)) {
        if (row[column] == null || keys.get(target)?.has(String(row[column]))) continue;
        orphans.set(column, (orphans.get(column) ?? 0) + 1);
      }
    }
    keys.set(name, seen);
    if (repeated) problems.push(`${name}: ${repeated} filas con la llave repetida`);
    for (const [column, count] of orphans) problems.push(`${name}.${column}: ${count} filas sin su fila en ${references[column]}`);
  }
  if (tables.some(({ name }) => name === 'match_raw')) {
    const rawIds = keys.get('match_raw');
    let missingRaw = 0;
    for (const id of keys.get('matches') ?? []) {
      if (!rawIds?.has(id)) missingRaw++;
    }
    if (missingRaw) problems.push(`matches.match_id: ${missingRaw} filas sin su fila en match_raw`);
  }
  return problems;
}

/**
 * Exporta y comprueba el resultado. Las tablas se leen una tras otra: si el colector guarda
 * algo a mitad, pueden no coincidir, y basta con repetir la exportación.
 */
export async function exportConsistentTables(db: SupabaseClient, dir: string, { tables = BACKUP_TABLES, attempts = 3, onRetry = (_problems: string[]) => {} } = {}): Promise<Record<string, number | null>> {
  for (let attempt = 1; ; attempt++) {
    const counts = await exportTables(db, dir, tables);
    const problems = await findBackupProblems(dir, tables);
    if (!problems.length) return counts;
    if (attempt >= attempts) throw new Error(`El respaldo no se puede restaurar tras ${attempts} intentos: ${problems.join('; ')}`);
    onRetry(problems);
  }
}

/** Etiqueta de dollar-quoting que no aparezca en los datos. */
function dollarTag(text: string): string {
  for (let i = 0; ; i++) {
    const tag = `$bk${i}$`;
    if (!text.includes(tag)) return tag;
  }
}

export async function buildRestoreSql(dir: string): Promise<string> {
  const out: string[] = [
    '-- Restauración generada por collector/scripts/restore-sql.ts',
    '-- Requisito: proyecto con todas las migraciones de supabase/migrations aplicadas y tablas vacías.',
    'begin;',
  ];
  for (const { name } of BACKUP_TABLES) {
    let text: string;
    try {
      text = await readFile(join(dir, `${name}.jsonl`), 'utf8');
    } catch {
      out.push(`-- ${name}: sin archivo en el respaldo`);
      continue;
    }
    const rows = text.split('\n').filter(Boolean);
    if (rows.length === 0) {
      out.push(`-- ${name}: vacía`);
      continue;
    }
    const json = `[${rows.join(',')}]`;
    const tag = dollarTag(json);
    out.push(
      `-- ${name}: ${rows.length} filas`,
      `insert into public.${name} overriding system value`,
      `select * from jsonb_populate_recordset(null::public.${name}, ${tag}${json}${tag}::jsonb);`,
    );
  }
  for (const [table, column] of Object.entries(IDENTITY_COLUMNS)) {
    out.push(
      `select setval(pg_get_serial_sequence('public.${table}', '${column}'),`,
      `              coalesce((select max(${column}) from public.${table}), 0) + 1, false);`,
    );
  }
  out.push('commit;', '');
  return out.join('\n');
}
