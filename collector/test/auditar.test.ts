import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ruta = (relativa: string) => fileURLToPath(new URL(relativa, import.meta.url));

for (const [caso, codigo, detalle] of [
  ['completo', 0, /comprobaciones obligatorias coinciden/],
  ['perfil-404', 0, /huellas-perfil-v1\.csv: HTTP 404/],
  ['contenido-404', 2, /huellas-contenido-v1\.csv \(HTTP 404\)/],
  ['contenido-503', 2, /huellas-contenido-v1\.csv \(HTTP 503\)/],
  ['contenido-vacio', 2, /No se comparó ninguna huella de contenido publicada/],
  ['contenido-parcial', 2, /Falta la huella de contenido publicada.*prueba-pendiente/],
  ['original-vacio', 2, /No se comparó ninguna huella original publicada/],
  ['sin-ea', 2, /ningún partido guardado se pudo comparar/],
  ['sin-rpc', 2, /falta aplicar la migración 037/],
  ['error-tablas', 2, /Base de datos: HTTP 503 en matches/],
  ['reciente', 0, /todavía no capturado \(es de hace menos de 45 min\)/],
  ['reciente-con-crudo', 0, /falta normalizar el partido \(es de hace menos de 45 min\)/],
  ['reciente-con-tablas', 2, /falta la huella guardada del partido prueba-pendiente/],
  ['limite', 1, /EA lo muestra, pero NO está en la base/],
  ['diferencia', 1, /goles a favor = 2 en la base, 1 según EA/],
  ['diferencia-e-incompleta', 2, /goles a favor = 2 en la base, 1 según EA/],
] as const) {
  test('auditar: ' + caso, () => {
    const proceso = spawnSync(process.execPath, ['--import', ruta('fixtures/auditar-preload.mjs'), ruta('../scripts/auditar.ts')], {
      env: { ...process.env, PCS_AUDIT_CASE: caso },
      encoding: 'utf8',
      timeout: 10_000,
    });
    assert.ifError(proceso.error);
    const salida = proceso.stdout + proceso.stderr;
    assert.equal(proceso.status, codigo, salida);
    assert.match(salida, detalle);
    assert.equal(salida.includes('Auditoría satisfactoria'), codigo === 0);
    assert.equal(salida.includes('Auditoría incompleta'), codigo === 2);
    assert.equal(salida.includes('Discrepancias de integridad'), codigo === 1 || caso === 'diferencia-e-incompleta');
  });
}
