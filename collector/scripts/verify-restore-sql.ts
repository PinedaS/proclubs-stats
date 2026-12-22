// Genera el SQL que compara una base restaurada con el respaldo del que salió.
// Cada fila del resultado es: tabla | filas en el respaldo | filas restauradas | filas distintas.
// Solo devuelve tablas y cantidades: el registro de la ejecución es público.
// Uso: node scripts/verify-restore-sql.ts <directorio-del-respaldo> > verify.sql
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BACKUP_TABLES } from '../src/backup.ts';

const dir = process.argv[2];
if (!dir) {
  console.error('Uso: node scripts/verify-restore-sql.ts <directorio-del-respaldo> > verify.sql');
  process.exit(1);
}

// PostgREST exporta las fechas en UTC.
const out = ["set timezone = 'UTC';"];
for (const { name, optional } of BACKUP_TABLES) {
  const file = join(dir, `${name}.jsonl`);
  if (!existsSync(file)) {
    if (optional) continue;
    console.error(`El respaldo no trae la tabla ${name}.`);
    process.exit(1);
  }
  const rows = (await readFile(file, 'utf8')).split('\n').filter(Boolean);
  const json = `[${rows.join(',')}]`;
  let tag = '$vr$';
  for (let i = 0; json.includes(tag); i++) tag = `$vr${i}$`;
  // Solo se comparan las columnas del respaldo: una migración posterior puede agregar otras.
  // Una columna del respaldo que ya no existe en la base cuenta como diferencia.
  out.push(`with expected as materialized (
  select value as row from jsonb_array_elements(${tag}${json}${tag}::jsonb)
), columns as materialized (
  select distinct jsonb_object_keys(row) as name from expected
), restored as materialized (
  select coalesce((select jsonb_object_agg(c.name, to_jsonb(t) -> c.name) from columns c), '{}') as row from public.${name} t
)
select '${name}', (select count(*) from expected), (select count(*) from restored),
  (select count(*) from (select row from expected except all select row from restored) lost)
  + (select count(*) from (select row from restored except all select row from expected) extra);`);
}
process.stdout.write(`${out.join('\n')}\n`);
