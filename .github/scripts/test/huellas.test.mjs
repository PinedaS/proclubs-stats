// Pruebas locales de publicación, comparación y conciliación de huellas.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { METODO_CONTENIDO, METODO_PERFIL } from '../huella.mjs';
import { ENCABEZADO_CONTENIDO, ENCABEZADO_ORIGINAL, archivoContenido, archivoPerfil, leerConciliacion, leerCsv } from '../huellas-lib.mjs';
import { ejecutar, escribirLote } from '../huellas.mjs';

const O = 'huellas.csv';
const C = archivoContenido();
const P = archivoPerfil();
const fechaVieja = '2026-12-02';
const fecha = '2026-12-04';
const [o1, c1, p1, o2, c2, p2] = [...'abcdef'].map((c) => c.repeat(64));
const csv = (encabezado, ...filas) => [encabezado, ...filas, ''].join('\n');
const linea = (id, huella, dia = fechaVieja) => `${id},7,${huella},${dia}`;
const archivosPublicados = {
  [O]: csv(ENCABEZADO_ORIGINAL, linea('a', o1)),
  [C]: csv(ENCABEZADO_CONTENIDO, `${linea('a', c1)},${o1}`),
  [P]: csv(ENCABEZADO_ORIGINAL, linea('a', p1)),
};
const captura = (match_id = 'a', cambios) => ({
  match_id,
  club_id: 7,
  metodo_contenido: METODO_CONTENIDO,
  metodo_perfil: METODO_PERFIL,
  sha256_original: o1,
  sha256_contenido: c1,
  sha256_perfil: p1,
  ...cambios,
});

async function simular({ archivos = archivosPublicados, filas = [captura()], estado = 200, conciliacion, errorRpc, errorLectura, fechaPublicacion = fecha, escribirArchivos } = {}) {
  const llamadas = [];
  let escritos = new Map();
  const r = await ejecutar({
    leerArchivo(nombre) {
      if (nombre === errorLectura) throw new Error('Error de lectura');
      return archivos[nombre];
    },
    escribirArchivos:
      escribirArchivos ??
      ((lote) => {
        escritos = lote;
      }),
    async rpc(...args) {
      llamadas.push(args);
      if (errorRpc) throw errorRpc;
      return Response.json(filas, { status: estado });
    },
    conciliacion,
    fecha: fechaPublicacion,
  });
  return { ...r, escritos, llamadas };
}

function verificarFalla(r, mensaje) {
  assert.equal(r.codigo, 1);
  assert.match(r.fallas.join('\n'), mensaje);
  assert.equal(r.escritos.size, 0);
}

function verificarConservacion(r, archivos) {
  assert.equal(r.codigo, 0);
  assert.deepEqual(r.fallas, []);
  assert.equal(r.escritos.size, 3);
  for (const [nombre, texto] of Object.entries(archivos)) assert.ok(r.escritos.get(nombre).startsWith(texto), nombre);
}

test('archivos versionados por método', () => {
  assert.equal(C, 'huellas-contenido-v1.csv');
  assert.equal(P, 'huellas-perfil-v1.csv');
  assert.equal(archivoContenido('contenido-v2'), 'huellas-contenido-v2.csv');
  assert.equal(archivoPerfil('perfil-v2'), 'huellas-perfil-v2.csv');
});

test('registro de conciliación: 33 partidos, 1 no resuelto, huellas válidas', () => {
  const registro = JSON.parse(fs.readFileSync(new URL('../huellas-conciliacion.json', import.meta.url), 'utf8'));
  assert.equal(registro.metodo_contenido, METODO_CONTENIDO);
  assert.equal(registro.partidos.length, 33);
  const hex = /^[0-9a-f]{64}$/;
  for (const p of registro.partidos) {
    assert.match(p.sha256_original_publicada, hex, p.match_id);
    assert.match(p.sha256_contenido_al_conciliar, hex, p.match_id);
    assert.ok(['explicada', 'no-resuelta'].includes(p.estado), p.match_id);
    assert.ok(p.causa, p.match_id);
  }
  assert.deepEqual(
    registro.partidos.filter((p) => p.estado === 'no-resuelta').map((p) => p.match_id),
    ['212042828170461'],
  );
  assert.equal(leerConciliacion(registro).size, 33);
  assert.equal(leerConciliacion(null).size, 0);
});

test('una RPC y tres archivos, con las nuevas líneas ordenadas y ancladas a la misma captura', async () => {
  const r = await simular({ filas: [captura('c'), captura('a'), captura('b', { sha256_original: o2 })] });
  verificarConservacion(r, archivosPublicados);
  assert.deepEqual(r.llamadas, [['raw_match_capture_hashes', { p_metodo_contenido: 'contenido-v1', p_metodo_perfil: 'perfil-v1' }]]);
  assert.deepEqual(r.avisos, []);
  assert.deepEqual(r.noResueltas, []);
  assert.equal(r.escritos.get(O), archivosPublicados[O] + `${linea('b', o2, fecha)}\n${linea('c', o1, fecha)}\n`);
  assert.equal(r.escritos.get(C), archivosPublicados[C] + `${linea('b', c1, fecha)},${o2}\n${linea('c', c1, fecha)},${o1}\n`);
  assert.equal(r.escritos.get(P), archivosPublicados[P] + `${linea('b', p1, fecha)}\n${linea('c', p1, fecha)}\n`);
});

test('rama antigua: crea los CSV ausentes y conserva el final de línea publicado', async () => {
  const archivos = { [O]: archivosPublicados[O].trimEnd().replaceAll('\n', '\r\n') };
  const r = await simular({ archivos, filas: [captura(), captura('b')] });
  verificarConservacion(r, archivos);
  assert.equal(r.escritos.get(O), archivos[O] + '\n' + linea('b', o1, fecha) + '\n');
  assert.ok(r.escritos.get(C).startsWith(ENCABEZADO_CONTENIDO + '\n'));
  assert.ok(r.escritos.get(P).startsWith(ENCABEZADO_ORIGINAL + '\n'));
});

test('validación de la RPC: cualquier fila inválida impide escribir los tres archivos', async () => {
  for (const [filas, mensaje] of [
    [[captura(), captura()], /match_id duplicado/],
    [[captura(), captura('b', { metodo_contenido: 'contenido-v2' })], /Métodos inesperados.*contenido-v2/],
    [[captura(), captura('b', { metodo_perfil: undefined })], /Métodos inesperados/],
    [[captura(), captura('b', { sha256_original: '' })], /sha256_original inválido/],
    [[captura(), captura('b', { sha256_contenido: 'abc' })], /sha256_contenido inválido/],
    [[captura(), captura('b', { sha256_perfil: 'z'.repeat(64) })], /sha256_perfil inválido/],
    [[captura(), captura('b', { sha256_perfil: null })], /sha256_perfil inválido/],
    [[captura(), captura('b', { club_id: null })], /club_id inválido/],
    [[captura(), null], /match_id/],
    [{}, /no devolvió una lista/],
  ]) {
    verificarFalla(await simular({ filas }), mensaje);
  }
});

test('validación de los CSV: encabezados, ancla y duplicados', async () => {
  for (const nombre of [O, C, P]) {
    for (const texto of ['', 'encabezado incorrecto\n']) {
      const r = await simular({ archivos: { ...archivosPublicados, [nombre]: texto } });
      verificarFalla(r, /Encabezado inesperado/);
      assert.ok(r.fallas[0].startsWith(nombre));
    }
  }
  for (const nombre of [O, C]) {
    const texto = archivosPublicados[nombre];
    verificarFalla(await simular({ archivos: { ...archivosPublicados, [nombre]: texto + texto.split('\n')[1] + '\n' } }), /match_id duplicado/);
  }
  const archivos = { ...archivosPublicados, [C]: csv(ENCABEZADO_CONTENIDO, `${linea('a', c1)},`) };
  verificarFalla(await simular({ archivos }), /sha256_original inválido/);
  verificarFalla(await simular({ archivos: { ...archivos, [O]: csv(ENCABEZADO_ORIGINAL, 'a,7') } }), /Línea de huellas inválida/);
  verificarFalla(await simular({ errorLectura: P }), /Error de lectura/);
});

test('RPC con HTTP 404, HTTP 500 o fallo de red impide cualquier escritura', async () => {
  verificarFalla(await simular({ estado: 404 }), /HTTP 404.*falta aplicar la migración 037/);
  const r = await simular({ estado: 500 });
  verificarFalla(r, /HTTP 500/);
  assert.doesNotMatch(r.fallas[0], /migración/);
  verificarFalla(await simular({ errorRpc: new Error('Conexión interrumpida') }), /Conexión interrumpida/);
});

test('perfil distinto de la última línea: avisa y agrega una línea sin cambiar las anteriores', async () => {
  const archivos = { ...archivosPublicados, [P]: csv(ENCABEZADO_ORIGINAL, linea('a', p2), linea('a', p1, '2026-12-03')) };
  const historial = leerCsv(archivos[P], ENCABEZADO_ORIGINAL, { historial: true });
  assert.equal(historial.publicadas.get('a').sha, p1);
  const r = await simular({ archivos, filas: [captura('a', { sha256_perfil: p2 })] });
  verificarConservacion(r, archivos);
  assert.match(r.avisos[0], /cambió el perfil del club: nombre, equipación o escudo/);
  assert.equal(r.escritos.get(O), archivos[O]);
  assert.equal(r.escritos.get(C), archivos[C]);
  assert.equal(r.escritos.get(P), archivos[P] + linea('a', p2, fecha) + '\n');

  const siguiente = await simular({ archivos: Object.fromEntries(r.escritos), filas: [captura('a', { sha256_perfil: p2 })] });
  assert.deepEqual(siguiente.avisos, []);
  assert.deepEqual(siguiente.escritos, r.escritos);
});

test('original distinta con contenido anclado a esa misma original: aviso', async () => {
  const r = await simular({ filas: [captura('a', { sha256_original: o2 })] });
  verificarConservacion(r, archivosPublicados);
  assert.match(r.avisos[0], /desde entonces \(solo campos volátiles\)/);
});

test('una base de contenido posterior a un cambio de la original no da evidencia retroactiva', async () => {
  for (const contenido of [undefined, csv(ENCABEZADO_CONTENIDO, `${linea('a', c1)},${o2}`)]) {
    const archivos = { ...archivosPublicados, [C]: contenido };
    verificarFalla(await simular({ archivos, filas: [captura('a', { sha256_original: o2 }), captura('b')] }), /sin registrar/);
  }
});

test('falla si falta el partido publicado o cambió su contenido, aunque haya líneas nuevas', async () => {
  const falta = await simular({ filas: [captura('b')] });
  verificarFalla(falta, /ya no está en la base/);
  assert.equal(falta.fallas.length, 2);
  const cambio = await simular({ filas: [captura('a', { sha256_original: o2, sha256_contenido: c2, sha256_perfil: p2 }), captura('b')] });
  verificarFalla(cambio, /CONTENIDO del partido a cambió/);
  assert.equal(cambio.fallas.length, 1);
});

const explicada = { match_id: 'a', sha256_original_publicada: o1, estado: 'explicada', causa: 'timeAgo', sha256_contenido_al_conciliar: c1 };
const noResuelta = { ...explicada, estado: 'no-resuelta', causa: 'Sin demostrar.' };
const archivosAntiguos = { [O]: archivosPublicados[O] };
const originalNueva = captura('a', { sha256_original: o2 });
const contenidoNuevo = { ...originalNueva, sha256_contenido: c2 };

test('conciliación explicada: el aviso requiere la huella publicada y el contenido de entonces', async () => {
  const conciliacion = { partidos: [explicada] };
  const r = await simular({ archivos: archivosAntiguos, filas: [originalNueva], conciliacion });
  verificarConservacion(r, archivosAntiguos);
  assert.match(r.avisos[0], /demostrado en la conciliación/);
  verificarFalla(await simular({ archivos: archivosAntiguos, filas: [contenidoNuevo], conciliacion }), /conciliación ya no vale/);
  const ajena = { partidos: [{ ...explicada, sha256_original_publicada: o2 }] };
  verificarFalla(await simular({ archivos: archivosAntiguos, filas: [originalNueva], conciliacion: ajena }), /sin registrar/);
});

test('no resuelta: se lista aparte incluso cuando falta el partido o cambia el contenido', async () => {
  const conciliacion = { partidos: [noResuelta] };
  for (const archivos of [archivosAntiguos, archivosPublicados]) {
    const r = await simular({ archivos, filas: [originalNueva], conciliacion });
    verificarConservacion(r, archivos);
    assert.deepEqual(r.avisos, []);
    assert.match(r.noResueltas[0], /NO RESUELTA \(registrada\).*Sin demostrar\./);
  }
  for (const [archivos, filas, motivo] of [
    [archivosAntiguos, [contenidoNuevo], /conciliación ya no vale/],
    [archivosPublicados, [contenidoNuevo], /CONTENIDO del partido a cambió/],
    [archivosAntiguos, [], /ya no está en la base/],
    [{ ...archivosPublicados, [C]: csv(ENCABEZADO_CONTENIDO, `${linea('a', c2)},${o2}`) }, [contenidoNuevo], /conciliación ya no vale/],
  ]) {
    const r = await simular({ archivos, filas, conciliacion });
    verificarFalla(r, motivo);
    assert.match(r.noResueltas[0], /NO RESUELTA/);
  }
});

test('los tres CSV y la salida requieren fechas de calendario con formato exacto', async () => {
  const invalidas = ['2026-2-01', '2026-02-1', '2026-02-29', '2024-02-30', '2026-04-31', '2026-13-01', '2026-00-01', '2026-02-00', '0000-01-01', '2026-02-01T00:00:00Z', ' 2026-02-01', '2026-02-01\n'];
  for (const invalida of invalidas) verificarFalla(await simular({ fechaPublicacion: invalida }), /Fecha de publicación inválida/);
  for (const [nombre, original] of Object.entries(archivosPublicados)) {
    for (const invalida of invalidas) {
      const r = await simular({ archivos: { ...archivosPublicados, [nombre]: original.replace(fechaVieja, invalida) } });
      verificarFalla(r, /Línea de huellas inválida/);
      assert.ok(r.fallas[0].startsWith(nombre));
    }
    assert.equal((await simular({ archivos: { ...archivosPublicados, [nombre]: original.replace(fechaVieja, '2024-02-29') } })).codigo, 0);
  }
});

test('el lote solo está disponible tras completarse y preserva la entrada si escribir o renombrar falla', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'huellas-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const destino = path.join(dir, 'salida');
  for (const [nombre, texto] of Object.entries(archivosPublicados)) fs.writeFileSync(path.join(dir, nombre), texto);

  let escritas = 0;
  const disco = {
    ...fs,
    writeFileSync(archivo, texto, opciones) {
      fs.writeFileSync(archivo, texto, opciones);
      assert.equal(fs.existsSync(destino), false);
      if (++escritas === 2) throw new Error('Fallo en la segunda escritura');
    },
  };
  const escribirCon = (operaciones) => (lote) => escribirLote(destino, lote, operaciones);
  for (const [operaciones, mensaje] of [
    [disco, /Fallo en la segunda escritura/],
    [
      {
        ...fs,
        renameSync() {
          throw new Error('Fallo al hacer visible el lote');
        },
      },
      /Fallo al hacer visible el lote/,
    ],
  ]) {
    const r = await simular({ escribirArchivos: escribirCon(operaciones) });
    verificarFalla(r, mensaje);
    assert.deepEqual(r.resumen, []);
    assert.deepEqual(fs.readdirSync(dir).sort(), Object.keys(archivosPublicados).sort());
    for (const [nombre, anterior] of Object.entries(archivosPublicados)) assert.equal(fs.readFileSync(path.join(dir, nombre), 'utf8'), anterior);
  }

  const filas = [captura(), captura('b')];
  const r = await simular({ filas, escribirArchivos: escribirCon(fs) });
  assert.equal(r.codigo, 0);
  assert.deepEqual(fs.readdirSync(destino).sort(), Object.keys(archivosPublicados).sort());
  const listas = await simular({ filas });
  for (const [nombre, texto] of listas.escritos) assert.equal(fs.readFileSync(path.join(destino, nombre), 'utf8'), texto);
  verificarFalla(await simular({ escribirArchivos: escribirCon(fs) }), /carpeta de salida debe ser nueva/);
  for (const [nombre, texto] of listas.escritos) assert.equal(fs.readFileSync(path.join(destino, nombre), 'utf8'), texto);
});
