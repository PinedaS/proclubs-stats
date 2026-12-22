import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const resolvePath = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

for (const [scenario, exitCode, detail] of [
  ['completo', 0, /Auditoría satisfactoria, con las discrepancias históricas/],
  ['perfil-404', 0, /huellas-perfil-v1\.csv: HTTP 404/],
  ['contenido-404', 2, /huellas-contenido-v1\.csv \(HTTP 404\)/],
  ['contenido-503', 2, /huellas-contenido-v1\.csv \(HTTP 503\)/],
  ['contenido-vacio', 2, /No se comparó ninguna huella de contenido-v1 publicada/],
  ['contenido-parcial', 2, /prueba-pendiente: falta su línea publicada de contenido-v1/],
  ['original-vacio', 2, /No se comparó ninguna huella original publicada/],
  ['sin-ea', 2, /ningún partido guardado se pudo comparar/],
  ['sin-rpc', 2, /falta aplicar la migración 042/],
  ['pagina-503', 2, /No se pudieron leer las huellas.*HTTP 503/],
  ['error-tablas', 2, /Base de datos: HTTP 503 en matches/],
  ['reciente', 0, /todavía no capturado \(es de hace menos de 45 min\)/],
  ['reciente-con-crudo', 0, /falta normalizar el partido \(es de hace menos de 45 min\)/],
  ['reciente-con-tablas', 2, /falta la huella guardada del partido prueba-pendiente/],
  ['limite', 1, /EA lo muestra, pero NO está en la base/],
  ['transicion', 0, /transición pendiente/],
  ['v2-perdida', 2, /Falta huellas-contenido-v2.csv/],
  ['v2-sin-fila', 2, /falta su línea publicada de contenido-v2/],
  ['historial-503', 2, /HTTP 503 al consultar el historial/],
  ['nombre', 0, /nombre de usuario de un jugador/],
  ['nombre-y-marcador', 1, /el JSON guardado NO coincide.*contenido-v2/],
  ['diferencia', 1, /goles a favor = 2 en la base, 1 según EA/],
  ['diferencia-e-incompleta', 2, /goles a favor = 2 en la base, 1 según EA/],
] as const) {
  test('auditar: ' + scenario, () => {
    const child = spawnSync(process.execPath, ['--import', resolvePath('fixtures/auditar-preload.mjs'), resolvePath('../scripts/auditar.ts')], {
      env: { ...process.env, PCS_AUDIT_CASE: scenario },
      encoding: 'utf8',
      timeout: 10_000,
    });
    assert.ifError(child.error);
    const output = child.stdout + child.stderr;
    assert.equal(child.status, exitCode, output);
    assert.match(output, detail);
    assert.doesNotMatch(output, /usuario-anterior|usuario-actual/);
    assert.match(output, /212042828170461/);
    assert.match(output, /246798352190300/);
    assert.equal(output.includes('Auditoría satisfactoria'), exitCode === 0);
    assert.equal(output.includes('Auditoría incompleta'), exitCode === 2);
    assert.equal(output.includes('Discrepancias de integridad'), exitCode === 1 || scenario === 'diferencia-e-incompleta');
  });
}
