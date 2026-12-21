// Pruebas locales de publicación, comparación y conciliación de huellas.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { METODO_CONTENIDO, huellaContenido, huellaOriginal } from '../huella.mjs';
import { ENCABEZADO_CONTENIDO, ENCABEZADO_ORIGINAL, archivoContenido, archivoPerfil, leerConciliacion, leerExcepcionesContenido, leerCsv } from '../huellas-lib.mjs';
import { ejecutar, escribirLote } from '../huellas.mjs';

const O = 'huellas.csv';
const C = archivoContenido();
const P = archivoPerfil();
const V2 = archivoContenido('contenido-v2');
const v1DeV2 = '1'.repeat(64);
const v2Cambiada = '2'.repeat(64);
const registroVacio = { conciliado_en: '2026-12-21', partidos: [] };
const leerRegistro = (archivo) => JSON.parse(fs.readFileSync(new URL(archivo, import.meta.url), 'utf8'));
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
  sha256_original: o1,
  sha256_contenido_v1: c1,
  sha256_contenido_v2: v1DeV2,
  sha256_perfil: p1,
  ...cambios,
});

async function simular({
  archivos = archivosPublicados,
  filas = [captura()],
  estado = 200,
  conciliacion,
  excepcionesContenido = registroVacio,
  arranqueV2 = true,
  errorRpc,
  servidor,
  errorLectura,
  fechaPublicacion = fecha,
  escribirArchivos,
} = {}) {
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
      // Una sola página con las filas dadas y después una vacía, salvo que la prueba dé su propio servidor.
      if (servidor) return servidor(args[1]);
      return Response.json(args[1].p_despues === null ? filas : [], { status: estado });
    },
    conciliacion,
    excepcionesContenido,
    arranqueV2,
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
  assert.equal(r.escritos.size, 4);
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

test('una RPC y cuatro archivos, con las nuevas líneas ordenadas y ancladas a la misma captura', async () => {
  const r = await simular({ filas: [captura('c'), captura('a'), captura('b', { sha256_original: o2 })] });
  verificarConservacion(r, archivosPublicados);
  assert.deepEqual(r.llamadas, [
    ['raw_match_capture_hashes_v2_page', { p_despues: null, p_limite: 100 }],
    ['raw_match_capture_hashes_v2_page', { p_despues: 'b', p_limite: 100 }],
  ]);
  assert.deepEqual(r.avisos, []);
  assert.deepEqual(r.noResueltas, []);
  assert.equal(r.escritos.get(O), archivosPublicados[O] + `${linea('b', o2, fecha)}\n${linea('c', o1, fecha)}\n`);
  assert.equal(r.escritos.get(C), archivosPublicados[C] + `${linea('b', c1, fecha)},${o2}\n${linea('c', c1, fecha)},${o1}\n`);
  assert.equal(r.escritos.get(P), archivosPublicados[P] + `${linea('b', p1, fecha)}\n${linea('c', p1, fecha)}\n`);
  assert.equal(r.escritos.get(V2), csv(ENCABEZADO_CONTENIDO, `${linea('a', v1DeV2, fecha)},${o1}`, `${linea('b', v1DeV2, fecha)},${o2}`, `${linea('c', v1DeV2, fecha)},${o1}`));
});

test('primer arranque de v2: crea los CSV ausentes y conserva el final de línea publicado', async () => {
  const archivos = { [O]: archivosPublicados[O].trimEnd().replaceAll('\n', '\r\n'), [C]: archivosPublicados[C] };
  const r = await simular({ archivos, filas: [captura(), captura('b')] });
  verificarConservacion(r, archivos);
  assert.equal(r.escritos.get(O), archivos[O] + '\n' + linea('b', o1, fecha) + '\n');
  assert.ok(r.escritos.get(C).startsWith(ENCABEZADO_CONTENIDO + '\n'));
  assert.ok(r.escritos.get(P).startsWith(ENCABEZADO_ORIGINAL + '\n'));
});

test('validación de la RPC: cualquier fila inválida impide escribir los cuatro archivos', async () => {
  for (const [filas, mensaje] of [
    [[captura(), captura()], /match_id duplicado/],
    [[captura(), captura('b', { sha256_contenido_v2: undefined })], /sha256_contenido_v2 inválido/],
    [[captura(), captura('b', { sha256_original: '' })], /sha256_original inválido/],
    [[captura(), captura('b', { sha256_contenido_v1: 'abc' })], /sha256_contenido_v1 inválido/],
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
  for (const nombre of [O, C, P, V2]) {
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
  verificarFalla(await simular({ estado: 404 }), /HTTP 404.*falta aplicar la migración 042/);
  const r = await simular({ estado: 500 });
  verificarFalla(r, /HTTP 500/);
  assert.doesNotMatch(r.fallas[0], /migración/);
  verificarFalla(await simular({ errorRpc: new Error('Conexión interrumpida') }), /Conexión interrumpida/);
});

test('recorre todas las páginas y una página fallida o repetida impide escribir', async () => {
  const todas = ['a', ...Array.from({ length: 249 }, (_, i) => `b${String(i).padStart(3, '0')}`)].map((id) => captura(id));
  const pagina = ({ p_despues, p_limite }) => todas.filter((f) => p_despues === null || f.match_id > p_despues).slice(0, p_limite);
  const r = await simular({ servidor: (p) => Response.json(pagina(p)) });
  verificarConservacion(r, archivosPublicados);
  assert.equal(r.llamadas.length, 4);
  assert.equal(r.escritos.get(V2).trimEnd().split('\n').length, 251);

  // Un servidor que entrega páginas más cortas que las pedidas no recorta el resultado.
  const cortas = await simular({ servidor: (p) => Response.json(pagina({ ...p, p_limite: 60 })) });
  assert.deepEqual(cortas.escritos, r.escritos);

  verificarFalla(await simular({ servidor: (p) => (p.p_despues === null ? Response.json(pagina(p)) : new Response(null, { status: 500 })) }), /HTTP 500/);
  verificarFalla(await simular({ servidor: (p) => Response.json(pagina({ ...p, p_despues: null })) }), /match_id duplicado/);
});

test('un partido que entra detrás de una página ya leída se publica en la siguiente ejecución', async () => {
  const base = [captura('a'), captura('b099'), captura('b110')];
  const pagina = (filas, { p_despues }) => Response.json(filas.filter((f) => p_despues === null || f.match_id > p_despues).slice(0, 2));
  const conNuevo = [...base, captura('b050')].sort((x, y) => (x.match_id < y.match_id ? -1 : 1));
  const primera = await simular({ servidor: (p) => pagina(p.p_despues === null ? base : conNuevo, p) });
  verificarConservacion(primera, archivosPublicados);
  assert.doesNotMatch(primera.escritos.get(O), /^b050,/m);

  const archivos = Object.fromEntries(primera.escritos);
  const segunda = await simular({ archivos, arranqueV2: false, servidor: (p) => pagina(conNuevo, p) });
  verificarConservacion(segunda, archivos);
  assert.deepEqual(segunda.avisos, []);
  for (const nombre of [O, C, V2, P]) assert.match(segunda.escritos.get(nombre), /^b050,/m);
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
    verificarFalla(await simular({ archivos, filas: [captura('a', { sha256_original: o2 }), captura('b')] }), contenido ? /sin registrar/ : /falta su línea publicada/);
  }
});

test('falla si falta el partido publicado o cambió su contenido, aunque haya líneas nuevas', async () => {
  const falta = await simular({ filas: [captura('b')] });
  verificarFalla(falta, /ya no está en la base/);
  assert.equal(falta.fallas.length, 1);
  const cambio = await simular({ filas: [captura('a', { sha256_original: o2, sha256_contenido_v1: c2, sha256_perfil: p2 }), captura('b')] });
  verificarFalla(cambio, /CONTENIDO del partido a cambió/);
  assert.equal(cambio.fallas.length, 1);
});

const explicada = { match_id: 'a', sha256_original_publicada: o1, estado: 'explicada', causa: 'timeAgo', sha256_contenido_al_conciliar: c1 };
const noResuelta = { ...explicada, estado: 'no-resuelta', causa: 'Sin demostrar.' };
const archivosAntiguos = { ...archivosPublicados, [C]: csv(ENCABEZADO_CONTENIDO, `${linea('a', c1)},${o2}`) };
const originalNueva = captura('a', { sha256_original: o2 });
const contenidoNuevo = { ...originalNueva, sha256_contenido_v1: c2 };

test('conciliación explicada: el aviso requiere la huella publicada y el contenido de entonces', async () => {
  const conciliacion = { partidos: [explicada] };
  const r = await simular({ archivos: archivosAntiguos, filas: [originalNueva], conciliacion });
  verificarConservacion(r, archivosAntiguos);
  assert.match(r.avisos[0], /demostrado en la conciliación/);
  verificarFalla(await simular({ archivos: archivosAntiguos, filas: [contenidoNuevo], conciliacion }), /CONTENIDO del partido a cambió/);
  const ajena = { partidos: [{ ...explicada, sha256_original_publicada: o2 }] };
  verificarFalla(await simular({ archivos: archivosAntiguos, filas: [originalNueva], conciliacion: ajena }), /sin registrar/);
});

test('no resuelta: se lista aparte incluso cuando falta el partido o cambia el contenido', async () => {
  const conciliacion = { partidos: [noResuelta] };
  for (const archivos of [archivosAntiguos, archivosPublicados]) {
    const r = await simular({ archivos, filas: [originalNueva], conciliacion });
    verificarConservacion(r, archivos);
    assert.deepEqual(r.avisos, []);
    assert.match(r.noResueltas[0], /NO RESUELTA \(registrada, original\).*Sin demostrar\./);
  }
  for (const [archivos, filas, motivo] of [
    [archivosAntiguos, [contenidoNuevo], /CONTENIDO del partido a cambió/],
    [archivosPublicados, [contenidoNuevo], /CONTENIDO del partido a cambió/],
    [archivosAntiguos, [], /ya no está en la base/],
    [{ ...archivosPublicados, [C]: csv(ENCABEZADO_CONTENIDO, `${linea('a', c2)},${o2}`) }, [contenidoNuevo], /conciliación ya no vale/],
  ]) {
    const r = await simular({ archivos, filas, conciliacion });
    verificarFalla(r, motivo);
    assert.match(r.noResueltas[0], /NO RESUELTA/);
  }
});

test('los cuatro CSV y la salida requieren fechas de calendario con formato exacto', async () => {
  const invalidas = ['2026-2-01', '2026-02-1', '2026-02-29', '2024-02-30', '2026-04-31', '2026-13-01', '2026-00-01', '2026-02-00', '0000-01-01', '2026-02-01T00:00:00Z', ' 2026-02-01', '2026-02-01\n'];
  for (const invalida of invalidas) verificarFalla(await simular({ fechaPublicacion: invalida }), /Fecha de publicación inválida/);
  const archivos = { ...archivosPublicados, [V2]: csv(ENCABEZADO_CONTENIDO, `${linea('a', v1DeV2)},${o1}`) };
  for (const [nombre, original] of Object.entries(archivos)) {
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
      if (++escritas === 4) throw new Error('Fallo en la cuarta escritura');
    },
  };
  const escribirCon = (operaciones) => (lote) => escribirLote(destino, lote, operaciones);
  for (const [operaciones, mensaje] of [
    [disco, /Fallo en la cuarta escritura/],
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
  assert.deepEqual(fs.readdirSync(destino).sort(), [...Object.keys(archivosPublicados), V2].sort());
  const listas = await simular({ filas });
  for (const [nombre, texto] of listas.escritos) assert.equal(fs.readFileSync(path.join(destino, nombre), 'utf8'), texto);
  verificarFalla(await simular({ escribirArchivos: escribirCon(fs) }), /carpeta de salida debe ser nueva/);
  for (const [nombre, texto] of listas.escritos) assert.equal(fs.readFileSync(path.join(destino, nombre), 'utf8'), texto);
});

test('nombre cambiado, quitado o agregado: aviso solo con v2 publicada', async () => {
  const payload = { clubs: { 7: { goals: 1 } }, players: { 7: { 1: { playername: 'inicial', goals: 1 } } } };
  const hashes = (p) =>
    captura('a', {
      sha256_original: huellaOriginal(p),
      sha256_contenido_v1: huellaContenido(p),
      sha256_contenido_v2: huellaContenido(p, 'contenido-v2'),
    });
  for (const cambiar of [
    (p) => {
      p.players[7][1].playername = 'cambio';
    },
    (p) => {
      delete p.players[7][1].playername;
    },
  ]) {
    const otro = structuredClone(payload);
    cambiar(otro);
    for (const [antes, hoy] of [
      [payload, otro],
      [otro, payload],
    ]) {
      const base = await simular({ archivos: {}, filas: [hashes(antes)] });
      const publicadas = Object.fromEntries(base.escritos);
      const r = await simular({ archivos: publicadas, filas: [hashes(hoy)] });
      verificarConservacion(r, publicadas);
      assert.match(r.avisos.join('\n'), /nombre de usuario/);
      assert.doesNotMatch(r.avisos.join('\n'), /inicial|cambio;/);
      assert.deepEqual(r.escritos, base.escritos);
      const { [V2]: omitido, ...soloV1 } = publicadas;
      assert.ok(omitido);
      verificarFalla(await simular({ archivos: soloV1, filas: [hashes(hoy), captura('b')] }), /contenido-v1/);
    }
  }
  const base = await simular({ archivos: {}, filas: [hashes(payload)] });
  const publicadas = Object.fromEntries(base.escritos);
  const marcador = structuredClone(payload);
  marcador.players[7][1].playername = 'cambio';
  marcador.clubs[7].goals = 2;
  const cuenta = structuredClone(payload);
  cuenta.players[7] = { 2: cuenta.players[7][1] };
  for (const p of [marcador, cuenta]) {
    verificarFalla(await simular({ archivos: publicadas, filas: [hashes(p)] }), /contenido-v2/);
  }
});

test('CSV v2 ausente: se exige evidencia de primer arranque antes de pedir las capturas', async () => {
  const perdido = await simular({ arranqueV2: false });
  verificarFalla(perdido, /huellas-contenido-v2.csv: Falta el CSV publicado/);
  assert.equal(perdido.llamadas.length, 0);
  const arranque = await simular();
  assert.equal(arranque.codigo, 0);
  assert.equal((await simular({ archivos: Object.fromEntries(arranque.escritos), arranqueV2: false })).codigo, 0);
});

test('línea v2 borrada: falla y no se vuelve a publicar como nueva', async () => {
  const filas = [captura(), captura('b')];
  const publicadas = Object.fromEntries((await simular({ filas })).escritos);
  for (const v2 of [csv(ENCABEZADO_CONTENIDO), publicadas[V2].replace(/^b,.*\n/m, '')]) {
    const r = await simular({ archivos: { ...publicadas, [V2]: v2 }, filas, arranqueV2: false });
    verificarFalla(r, /Partido b: falta su línea publicada de contenido-v2/);
  }
  // Un partido que nunca se publicó sí recibe su primera línea.
  assert.equal((await simular({ archivos: publicadas, filas: [...filas, captura('c')], arranqueV2: false })).codigo, 0);
});

test('v2 estable: conserva las conciliaciones y nunca cubre una diferencia de original sin evidencia', async () => {
  const v2 = csv(ENCABEZADO_CONTENIDO, `${linea('a', v1DeV2, fecha)},${o2}`);
  const archivos = { ...archivosAntiguos, [V2]: v2 };
  const filas = [contenidoNuevo];
  for (const p of [explicada, noResuelta]) {
    const r = await simular({ archivos, filas, conciliacion: { partidos: [p] } });
    verificarConservacion(r, archivos);
    assert.match(r.avisos[0], /nombre de usuario/);
    if (p === explicada) assert.match(r.avisos[1], /demostrado en la conciliación/);
    else assert.match(r.noResueltas[0], /NO RESUELTA/);
    verificarFalla(await simular({ archivos, filas, conciliacion: { partidos: [{ ...p, sha256_contenido_al_conciliar: c2 }] } }), /conciliación ya no vale/);
  }
  verificarFalla(await simular({ archivos, filas }), /sin registrar/);

  const conciliacion = leerRegistro('../huellas-conciliacion.json');
  const r = await simular({ conciliacion, estado: 404 });
  assert.match(r.noResueltas.join('\n'), /212042828170461/);
  const siguiente = await simular({ archivos, filas, conciliacion });
  assert.match(siguiente.noResueltas.join('\n'), /212042828170461/);
});

test('las dos excepciones requieren la v1 publicada y la v2 de hoy, antes y después de la transición', async () => {
  const excepcionesContenido = leerRegistro('../huellas-excepciones-contenido.json');
  for (const p of excepcionesContenido.partidos) {
    const id = p.match_id;
    const archivos = {
      [O]: csv(ENCABEZADO_ORIGINAL, linea(id, o1)),
      [C]: csv(ENCABEZADO_CONTENIDO, `${linea(id, p.sha256_contenido_v1_publicada)},${o1}`),
    };
    const h = captura(id, {
      sha256_original: o2,
      sha256_contenido_v1: p.sha256_contenido_v1_al_conciliar,
      sha256_contenido_v2: p.sha256_contenido_v2_al_conciliar,
    });
    const opciones = { archivos, filas: [h], excepcionesContenido };
    const r = await simular(opciones);
    verificarConservacion(r, archivos);
    if (p.estado === 'explicada') assert.match(r.avisos.join('\n'), /explicada/);
    else assert.match(r.noResueltas.join('\n'), new RegExp(id));
    const publicadas = Object.fromEntries(r.escritos);
    const siguiente = await simular({ ...opciones, archivos: publicadas, filas: [{ ...h, sha256_contenido_v1: c2 }] });
    assert.equal(siguiente.codigo, 0);
    assert.match(siguiente.avisos.join('\n'), /nombre de usuario/);
    assert.match(siguiente.noResueltas.join('\n'), /246798352190300/);
    for (const previas of [archivos, publicadas]) {
      const alteradas = { ...previas, [C]: csv(ENCABEZADO_CONTENIDO, `${linea(id, c1)},${o1}`) };
      verificarFalla(await simular({ ...opciones, archivos: alteradas }), /excepción de contenido/);
      const cambio = await simular({ ...opciones, archivos: previas, filas: [{ ...h, sha256_contenido_v2: v2Cambiada }] });
      verificarFalla(cambio, /excepción de contenido/);
      if (p.estado === 'no-resuelta') assert.match(cambio.noResueltas.join('\n'), new RegExp(id));
    }
  }
});

test('registro de excepciones inválido impide publicar', async () => {
  const registro = leerRegistro('../huellas-excepciones-contenido.json');
  const [p] = registro.partidos;
  assert.equal(leerExcepcionesContenido(registro).size, 2);
  for (const excepcionesContenido of [
    null,
    { ...registro, conciliado_en: '2026-02-30' },
    { ...registro, partidos: null },
    { ...registro, partidos: [p, p] },
    ...[null, { match_id: 'no' }, { estado: 'otra' }, { causa: 1 }, { causa: '' }, { sha256_contenido_v1_al_conciliar: '' }].map((cambio) => ({
      ...registro,
      partidos: [cambio && { ...p, ...cambio }],
    })),
  ]) {
    verificarFalla(await simular({ excepcionesContenido }), /registro de excepciones de contenido/i);
  }
});
