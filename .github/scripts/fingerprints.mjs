// Publica las huellas de cada captura en la rama huellas. Ver docs/fingerprints.md.
// Uso: node .github/scripts/fingerprints.mjs <carpeta-de-la-rama-huellas> <carpeta-nueva-de-salida> [--arranque-v2]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { run } from './fingerprints-lib.mjs';

export { run };

// El lote solo aparece en la ruta de salida tras escribir todos los archivos.
export function writeBatch(outputDir, files, disk = fs) {
  const target = path.resolve(outputDir);
  if (disk.existsSync(target)) throw new Error('La carpeta de salida debe ser nueva.');
  const tempDir = disk.mkdtempSync(path.join(path.dirname(target), '.huellas-'));
  try {
    for (const [name, text] of files) disk.writeFileSync(path.join(tempDir, name), text, { flag: 'wx' });
    disk.renameSync(tempDir, target);
  } catch (error) {
    disk.rmSync(tempDir, { recursive: true, force: true });
    throw error;
  }
}

async function main(dir, outputDir, option) {
  if (!dir || !outputDir) throw new Error('Indica la carpeta de la rama huellas y una carpeta nueva de salida.');
  if (option !== undefined && option !== '--arranque-v2') throw new Error(`Opción desconocida: ${option}.`);
  const cfg = fs.readFileSync(new URL('../../dashboard/config.js', import.meta.url), 'utf8');
  const url = cfg.match(/https:\/\/[a-z0-9]+\.supabase\.co/)?.[0];
  const key = cfg.match(/sb_publishable_[A-Za-z0-9_-]+/)?.[0];
  if (!url || !key) throw new Error('No se encontró la configuración pública en dashboard/config.js.');

  const r = await run({
    readFile(name) {
      try {
        return fs.readFileSync(path.join(dir, name), 'utf8');
      } catch (err) {
        if (err.code === 'ENOENT') return null;
        throw err;
      }
    },
    writeFiles: (files) => writeBatch(outputDir, files),
    rpc: (name, body) =>
      fetch(`${url}/rest/v1/rpc/${name}`, {
        method: 'POST',
        headers: { apikey: key, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    reconciliation: JSON.parse(fs.readFileSync(new URL('./fingerprints-reconciliation.json', import.meta.url), 'utf8')),
    contentExceptions: JSON.parse(fs.readFileSync(new URL('./fingerprints-content-exceptions.json', import.meta.url), 'utf8')),
    bootstrapV2: option === '--arranque-v2',
    date: new Date().toISOString().slice(0, 10),
  });
  for (const line of r.summary) console.log(line);
  for (const notice of r.notices) console.log(`AVISO: ${notice}`);
  if (r.unresolved.length) {
    console.log('\nDiscrepancias históricas NO RESUELTAS registradas en los archivos de conciliación:');
    for (const line of r.unresolved) console.log(`  - ${line}`);
  }
  for (const failure of r.failures) console.error(`PROBLEMA: ${failure}`);
  return r.exitCode;
}

// Se ejecuta solo como programa (no al importarlo en las pruebas). No se usa import.meta.main:
// en versiones de Node 22 anteriores vale undefined y el script terminaría "bien" sin hacer nada.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    process.exitCode = await main(...process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
