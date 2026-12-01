// Chequeo de integridad (migración 030): compara lo guardado con el JSON crudo de EA.
// Lo corre integrity.yml a diario. Sale con código 1 si algo no cuadra, para que
// GitHub marque la ejecución en rojo y avise por correo.
// Uso: node --env-file-if-exists=.env scripts/check-integrity.ts
import { createServiceClient } from '../src/repository.ts';

interface Mismatch { played_at: string | null; player: string | null; field: string; stored: string | null; from_ea: string | null }
interface Report { matches: number; raw_matches: number; player_rows: number; mismatch_count: number; mismatches: Mismatch[] }

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Integridad: faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

const db = createServiceClient(url, key);
const { data, error } = await db.rpc('integrity_report', { p_club_id: null });
if (error) {
  console.error(`Integridad: no se pudo ejecutar el chequeo: ${error.message}`);
  process.exit(1);
}
const r = data as Report;
console.log(`Integridad: ${r.matches} partidos (${r.raw_matches} con JSON de EA) y ${r.player_rows} registros de jugadores revisados.`);
if (r.mismatch_count === 0) {
  console.log('Integridad: todo cuadra con el JSON de EA.');
  process.exit(0);
}
console.error(`Integridad: ${r.mismatch_count} diferencia(s) con el JSON de EA:`);
for (const m of r.mismatches.slice(0, 50)) {
  console.error(`  ${m.played_at?.slice(0, 16) ?? '¿?'} ${m.player ?? '(partido)'} · ${m.field}: guardado ${m.stored ?? '—'}, EA ${m.from_ea ?? '—'}`);
}
process.exit(1);
