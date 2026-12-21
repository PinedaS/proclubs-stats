// Publica las huellas de cada captura en la rama huellas. Ver docs/huellas.md.
// Uso: node .github/scripts/huellas.mjs <carpeta-de-la-rama-huellas> <carpeta-nueva-de-salida> [--arranque-v2]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ejecutar } from './huellas-lib.mjs';

export { ejecutar };

// El lote solo aparece en la ruta de salida tras escribir todos los archivos.
export function escribirLote(salida, archivos, disco = fs) {
  const destino = path.resolve(salida);
  if (disco.existsSync(destino)) throw new Error('La carpeta de salida debe ser nueva.');
  const temporal = disco.mkdtempSync(path.join(path.dirname(destino), '.huellas-'));
  try {
    for (const [nombre, texto] of archivos) disco.writeFileSync(path.join(temporal, nombre), texto, { flag: 'wx' });
    disco.renameSync(temporal, destino);
  } catch (error) {
    disco.rmSync(temporal, { recursive: true, force: true });
    throw error;
  }
}

async function main(dir, salida, opcion) {
  if (!dir || !salida) throw new Error('Indica la carpeta de la rama huellas y una carpeta nueva de salida.');
  if (opcion !== undefined && opcion !== '--arranque-v2') throw new Error(`Opción desconocida: ${opcion}.`);
  const cfg = fs.readFileSync(new URL('../../dashboard/config.js', import.meta.url), 'utf8');
  const url = cfg.match(/https:\/\/[a-z0-9]+\.supabase\.co/)?.[0];
  const key = cfg.match(/sb_publishable_[A-Za-z0-9_-]+/)?.[0];
  if (!url || !key) throw new Error('No se encontró la configuración pública en dashboard/config.js.');

  const r = await ejecutar({
    leerArchivo(nombre) {
      try {
        return fs.readFileSync(path.join(dir, nombre), 'utf8');
      } catch (err) {
        if (err.code === 'ENOENT') return null;
        throw err;
      }
    },
    escribirArchivos: (archivos) => escribirLote(salida, archivos),
    rpc: (nombre, cuerpo) =>
      fetch(`${url}/rest/v1/rpc/${nombre}`, {
        method: 'POST',
        headers: { apikey: key, 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpo),
      }),
    conciliacion: JSON.parse(fs.readFileSync(new URL('./huellas-conciliacion.json', import.meta.url), 'utf8')),
    excepcionesContenido: JSON.parse(fs.readFileSync(new URL('./huellas-excepciones-contenido.json', import.meta.url), 'utf8')),
    arranqueV2: opcion === '--arranque-v2',
    fecha: new Date().toISOString().slice(0, 10),
  });
  for (const linea of r.resumen) console.log(linea);
  for (const aviso of r.avisos) console.log(`AVISO: ${aviso}`);
  if (r.noResueltas.length) {
    console.log('\nDiscrepancias históricas NO RESUELTAS registradas en los archivos de conciliación:');
    for (const linea of r.noResueltas) console.log(`  - ${linea}`);
  }
  for (const falla of r.fallas) console.error(`PROBLEMA: ${falla}`);
  return r.codigo;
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
