// Pruebas locales de publicación, comparación y conciliación de huellas.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { METHOD_CONTENT, contentHash, originalHash } from '../fingerprint.mjs';
import { HEADER_CONTENT, HEADER_ORIGINAL, contentFile, profileFile, parseReconciliation, parseContentExceptions, parseCsv } from '../fingerprints-lib.mjs';
import { run, writeBatch } from '../fingerprints.mjs';

const O = 'huellas.csv';
const C = contentFile();
const P = profileFile();
const V2 = contentFile('contenido-v2');
const v2Hash = '1'.repeat(64);
const changedV2Hash = '2'.repeat(64);
const emptyRegistry = { conciliado_en: '2026-12-21', partidos: [] };
const readRegistry = (file) => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), 'utf8'));
const oldDate = '2026-12-02';
const date = '2026-12-04';
const [o1, c1, p1, o2, c2, p2] = [...'abcdef'].map((c) => c.repeat(64));
const csv = (header, ...rows) => [header, ...rows, ''].join('\n');
const line = (id, hash, day = oldDate) => `${id},7,${hash},${day}`;
const publishedFiles = {
  [O]: csv(HEADER_ORIGINAL, line('a', o1)),
  [C]: csv(HEADER_CONTENT, `${line('a', c1)},${o1}`),
  [P]: csv(HEADER_ORIGINAL, line('a', p1)),
};
const capture = (match_id = 'a', changes) => ({
  match_id,
  club_id: 7,
  sha256_original: o1,
  sha256_contenido_v1: c1,
  sha256_contenido_v2: v2Hash,
  sha256_perfil: p1,
  ...changes,
});

async function simulate({
  files = publishedFiles,
  rows = [capture()],
  httpStatus = 200,
  reconciliation,
  contentExceptions = emptyRegistry,
  bootstrapV2 = true,
  rpcError,
  server,
  readError,
  publicationDate = date,
  writeFiles,
} = {}) {
  const calls = [];
  let written = new Map();
  const r = await run({
    readFile(name) {
      if (name === readError) throw new Error('Error de lectura');
      return files[name];
    },
    writeFiles:
      writeFiles ??
      ((batch) => {
        written = batch;
      }),
    async rpc(...args) {
      calls.push(args);
      if (rpcError) throw rpcError;
      // Una sola página con las filas dadas y después una vacía, salvo que la prueba dé su propio servidor.
      if (server) return server(args[1]);
      return Response.json(args[1].p_despues === null ? rows : [], { status: httpStatus });
    },
    reconciliation,
    contentExceptions,
    bootstrapV2,
    date: publicationDate,
  });
  return { ...r, written, calls };
}

function assertFailure(r, message) {
  assert.equal(r.exitCode, 1);
  assert.match(r.failures.join('\n'), message);
  assert.equal(r.written.size, 0);
}

function assertPreserved(r, files) {
  assert.equal(r.exitCode, 0);
  assert.deepEqual(r.failures, []);
  assert.equal(r.written.size, 4);
  for (const [name, text] of Object.entries(files)) assert.ok(r.written.get(name).startsWith(text), name);
}

test('archivos versionados por método', () => {
  assert.equal(C, 'huellas-contenido-v1.csv');
  assert.equal(P, 'huellas-perfil-v1.csv');
  assert.equal(contentFile('contenido-v2'), 'huellas-contenido-v2.csv');
  assert.equal(profileFile('perfil-v2'), 'huellas-perfil-v2.csv');
});

test('registro de conciliación: 33 partidos, 1 no resuelto, huellas válidas', () => {
  const record = JSON.parse(fs.readFileSync(new URL('../fingerprints-reconciliation.json', import.meta.url), 'utf8'));
  assert.equal(record.metodo_contenido, METHOD_CONTENT);
  assert.equal(record.partidos.length, 33);
  const hex = /^[0-9a-f]{64}$/;
  for (const p of record.partidos) {
    assert.match(p.sha256_original_publicada, hex, p.match_id);
    assert.match(p.sha256_contenido_al_conciliar, hex, p.match_id);
    assert.ok(['explicada', 'no-resuelta'].includes(p.estado), p.match_id);
    assert.ok(p.causa, p.match_id);
  }
  assert.deepEqual(
    record.partidos.filter((p) => p.estado === 'no-resuelta').map((p) => p.match_id),
    ['212042828170461'],
  );
  assert.equal(parseReconciliation(record).size, 33);
  assert.equal(parseReconciliation(null).size, 0);
});

test('una RPC y cuatro archivos, con las nuevas líneas ordenadas y ancladas a la misma captura', async () => {
  const r = await simulate({ rows: [capture('c'), capture('a'), capture('b', { sha256_original: o2 })] });
  assertPreserved(r, publishedFiles);
  assert.deepEqual(r.calls, [
    ['raw_match_capture_hashes_v2_page', { p_despues: null, p_limite: 100 }],
    ['raw_match_capture_hashes_v2_page', { p_despues: 'b', p_limite: 100 }],
  ]);
  assert.deepEqual(r.notices, []);
  assert.deepEqual(r.unresolved, []);
  assert.equal(r.written.get(O), publishedFiles[O] + `${line('b', o2, date)}\n${line('c', o1, date)}\n`);
  assert.equal(r.written.get(C), publishedFiles[C] + `${line('b', c1, date)},${o2}\n${line('c', c1, date)},${o1}\n`);
  assert.equal(r.written.get(P), publishedFiles[P] + `${line('b', p1, date)}\n${line('c', p1, date)}\n`);
  assert.equal(r.written.get(V2), csv(HEADER_CONTENT, `${line('a', v2Hash, date)},${o1}`, `${line('b', v2Hash, date)},${o2}`, `${line('c', v2Hash, date)},${o1}`));
});

test('primer arranque de v2: crea los CSV ausentes y conserva el final de línea publicado', async () => {
  const files = { [O]: publishedFiles[O].trimEnd().replaceAll('\n', '\r\n'), [C]: publishedFiles[C] };
  const r = await simulate({ files, rows: [capture(), capture('b')] });
  assertPreserved(r, files);
  assert.equal(r.written.get(O), files[O] + '\n' + line('b', o1, date) + '\n');
  assert.ok(r.written.get(C).startsWith(HEADER_CONTENT + '\n'));
  assert.ok(r.written.get(P).startsWith(HEADER_ORIGINAL + '\n'));
});

test('validación de la RPC: cualquier fila inválida impide escribir los cuatro archivos', async () => {
  for (const [rows, message] of [
    [[capture(), capture()], /match_id duplicado/],
    [[capture(), capture('b', { sha256_contenido_v2: undefined })], /sha256_contenido_v2 inválido/],
    [[capture(), capture('b', { sha256_original: '' })], /sha256_original inválido/],
    [[capture(), capture('b', { sha256_contenido_v1: 'abc' })], /sha256_contenido_v1 inválido/],
    [[capture(), capture('b', { sha256_perfil: 'z'.repeat(64) })], /sha256_perfil inválido/],
    [[capture(), capture('b', { sha256_perfil: null })], /sha256_perfil inválido/],
    [[capture(), capture('b', { club_id: null })], /club_id inválido/],
    [[capture(), null], /match_id/],
    [{}, /no devolvió una lista/],
  ]) {
    assertFailure(await simulate({ rows }), message);
  }
});

test('validación de los CSV: encabezados, ancla y duplicados', async () => {
  for (const name of [O, C, P, V2]) {
    for (const text of ['', 'encabezado incorrecto\n']) {
      const r = await simulate({ files: { ...publishedFiles, [name]: text } });
      assertFailure(r, /Encabezado inesperado/);
      assert.ok(r.failures[0].startsWith(name));
    }
  }
  for (const name of [O, C]) {
    const text = publishedFiles[name];
    assertFailure(await simulate({ files: { ...publishedFiles, [name]: text + text.split('\n')[1] + '\n' } }), /match_id duplicado/);
  }
  const files = { ...publishedFiles, [C]: csv(HEADER_CONTENT, `${line('a', c1)},`) };
  assertFailure(await simulate({ files }), /sha256_original inválido/);
  assertFailure(await simulate({ files: { ...files, [O]: csv(HEADER_ORIGINAL, 'a,7') } }), /Línea de huellas inválida/);
  assertFailure(await simulate({ readError: P }), /Error de lectura/);
});

test('RPC con HTTP 404, HTTP 500 o fallo de red impide cualquier escritura', async () => {
  assertFailure(await simulate({ httpStatus: 404 }), /HTTP 404.*falta aplicar la migración 042/);
  const r = await simulate({ httpStatus: 500 });
  assertFailure(r, /HTTP 500/);
  assert.doesNotMatch(r.failures[0], /migración/);
  assertFailure(await simulate({ rpcError: new Error('Conexión interrumpida') }), /Conexión interrumpida/);
});

test('recorre todas las páginas y una página fallida o repetida impide escribir', async () => {
  const allRows = ['a', ...Array.from({ length: 249 }, (_, i) => `b${String(i).padStart(3, '0')}`)].map((id) => capture(id));
  const page = ({ p_despues, p_limite }) => allRows.filter((f) => p_despues === null || f.match_id > p_despues).slice(0, p_limite);
  const r = await simulate({ server: (p) => Response.json(page(p)) });
  assertPreserved(r, publishedFiles);
  assert.equal(r.calls.length, 4);
  assert.equal(r.written.get(V2).trimEnd().split('\n').length, 251);

  // Un servidor que entrega páginas más cortas que las pedidas no recorta el resultado.
  const shortPages = await simulate({ server: (p) => Response.json(page({ ...p, p_limite: 60 })) });
  assert.deepEqual(shortPages.written, r.written);

  assertFailure(await simulate({ server: (p) => (p.p_despues === null ? Response.json(page(p)) : new Response(null, { status: 500 })) }), /HTTP 500/);
  assertFailure(await simulate({ server: (p) => Response.json(page({ ...p, p_despues: null })) }), /match_id duplicado/);
});

test('un partido que entra detrás de una página ya leída se publica en la siguiente ejecución', async () => {
  const base = [capture('a'), capture('b099'), capture('b110')];
  const page = (rows, { p_despues }) => Response.json(rows.filter((f) => p_despues === null || f.match_id > p_despues).slice(0, 2));
  const withNew = [...base, capture('b050')].sort((x, y) => (x.match_id < y.match_id ? -1 : 1));
  const firstRun = await simulate({ server: (p) => page(p.p_despues === null ? base : withNew, p) });
  assertPreserved(firstRun, publishedFiles);
  assert.doesNotMatch(firstRun.written.get(O), /^b050,/m);

  const files = Object.fromEntries(firstRun.written);
  const secondRun = await simulate({ files, bootstrapV2: false, server: (p) => page(withNew, p) });
  assertPreserved(secondRun, files);
  assert.deepEqual(secondRun.notices, []);
  for (const name of [O, C, V2, P]) assert.match(secondRun.written.get(name), /^b050,/m);
});

test('perfil distinto de la última línea: avisa y agrega una línea sin cambiar las anteriores', async () => {
  const files = { ...publishedFiles, [P]: csv(HEADER_ORIGINAL, line('a', p2), line('a', p1, '2026-12-03')) };
  const history = parseCsv(files[P], HEADER_ORIGINAL, { history: true });
  assert.equal(history.published.get('a').sha, p1);
  const r = await simulate({ files, rows: [capture('a', { sha256_perfil: p2 })] });
  assertPreserved(r, files);
  assert.match(r.notices[0], /cambió el perfil del club: nombre, equipación o escudo/);
  assert.equal(r.written.get(O), files[O]);
  assert.equal(r.written.get(C), files[C]);
  assert.equal(r.written.get(P), files[P] + line('a', p2, date) + '\n');

  const nextRun = await simulate({ files: Object.fromEntries(r.written), rows: [capture('a', { sha256_perfil: p2 })] });
  assert.deepEqual(nextRun.notices, []);
  assert.deepEqual(nextRun.written, r.written);
});

test('original distinta con contenido anclado a esa misma original: aviso', async () => {
  const r = await simulate({ rows: [capture('a', { sha256_original: o2 })] });
  assertPreserved(r, publishedFiles);
  assert.match(r.notices[0], /desde entonces \(solo campos volátiles\)/);
});

test('una base de contenido posterior a un cambio de la original no da evidencia retroactiva', async () => {
  for (const content of [undefined, csv(HEADER_CONTENT, `${line('a', c1)},${o2}`)]) {
    const files = { ...publishedFiles, [C]: content };
    assertFailure(await simulate({ files, rows: [capture('a', { sha256_original: o2 }), capture('b')] }), content ? /sin registrar/ : /falta su línea publicada/);
  }
});

test('falla si falta el partido publicado o cambió su contenido, aunque haya líneas nuevas', async () => {
  const missing = await simulate({ rows: [capture('b')] });
  assertFailure(missing, /ya no está en la base/);
  assert.equal(missing.failures.length, 1);
  const change = await simulate({ rows: [capture('a', { sha256_original: o2, sha256_contenido_v1: c2, sha256_perfil: p2 }), capture('b')] });
  assertFailure(change, /CONTENIDO del partido a cambió/);
  assert.equal(change.failures.length, 1);
});

const explained = { match_id: 'a', sha256_original_publicada: o1, estado: 'explicada', causa: 'timeAgo', sha256_contenido_al_conciliar: c1 };
const unresolvedMatch = { ...explained, estado: 'no-resuelta', causa: 'Sin demostrar.' };
const oldFiles = { ...publishedFiles, [C]: csv(HEADER_CONTENT, `${line('a', c1)},${o2}`) };
const newOriginalCapture = capture('a', { sha256_original: o2 });
const newContentCapture = { ...newOriginalCapture, sha256_contenido_v1: c2 };

test('conciliación explicada: el aviso requiere la huella publicada y el contenido de entonces', async () => {
  const reconciliation = { partidos: [explained] };
  const r = await simulate({ files: oldFiles, rows: [newOriginalCapture], reconciliation });
  assertPreserved(r, oldFiles);
  assert.match(r.notices[0], /demostrado en la conciliación/);
  assertFailure(await simulate({ files: oldFiles, rows: [newContentCapture], reconciliation }), /CONTENIDO del partido a cambió/);
  const foreign = { partidos: [{ ...explained, sha256_original_publicada: o2 }] };
  assertFailure(await simulate({ files: oldFiles, rows: [newOriginalCapture], reconciliation: foreign }), /sin registrar/);
});

test('no resuelta: se lista aparte incluso cuando falta el partido o cambia el contenido', async () => {
  const reconciliation = { partidos: [unresolvedMatch] };
  for (const files of [oldFiles, publishedFiles]) {
    const r = await simulate({ files, rows: [newOriginalCapture], reconciliation });
    assertPreserved(r, files);
    assert.deepEqual(r.notices, []);
    assert.match(r.unresolved[0], /NO RESUELTA \(registrada, original\).*Sin demostrar\./);
  }
  for (const [files, rows, reason] of [
    [oldFiles, [newContentCapture], /CONTENIDO del partido a cambió/],
    [publishedFiles, [newContentCapture], /CONTENIDO del partido a cambió/],
    [oldFiles, [], /ya no está en la base/],
    [{ ...publishedFiles, [C]: csv(HEADER_CONTENT, `${line('a', c2)},${o2}`) }, [newContentCapture], /conciliación ya no vale/],
  ]) {
    const r = await simulate({ files, rows, reconciliation });
    assertFailure(r, reason);
    assert.match(r.unresolved[0], /NO RESUELTA/);
  }
});

test('los cuatro CSV y la salida requieren fechas de calendario con formato exacto', async () => {
  const invalidDates = [
    '2026-2-01',
    '2026-02-1',
    '2026-02-29',
    '2024-02-30',
    '2026-04-31',
    '2026-13-01',
    '2026-00-01',
    '2026-02-00',
    '0000-01-01',
    '2026-02-01T00:00:00Z',
    ' 2026-02-01',
    '2026-02-01\n',
  ];
  for (const invalidDate of invalidDates) assertFailure(await simulate({ publicationDate: invalidDate }), /Fecha de publicación inválida/);
  const files = { ...publishedFiles, [V2]: csv(HEADER_CONTENT, `${line('a', v2Hash)},${o1}`) };
  for (const [name, original] of Object.entries(files)) {
    for (const invalidDate of invalidDates) {
      const r = await simulate({ files: { ...publishedFiles, [name]: original.replace(oldDate, invalidDate) } });
      assertFailure(r, /Línea de huellas inválida/);
      assert.ok(r.failures[0].startsWith(name));
    }
    assert.equal((await simulate({ files: { ...publishedFiles, [name]: original.replace(oldDate, '2024-02-29') } })).exitCode, 0);
  }
});

test('el lote solo está disponible tras completarse y preserva la entrada si escribir o renombrar falla', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'huellas-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const target = path.join(dir, 'salida');
  for (const [name, text] of Object.entries(publishedFiles)) fs.writeFileSync(path.join(dir, name), text);

  let writeCount = 0;
  const disk = {
    ...fs,
    writeFileSync(file, text, options) {
      fs.writeFileSync(file, text, options);
      assert.equal(fs.existsSync(target), false);
      if (++writeCount === 4) throw new Error('Fallo en la cuarta escritura');
    },
  };
  const writeWith = (operations) => (batch) => writeBatch(target, batch, operations);
  for (const [operations, message] of [
    [disk, /Fallo en la cuarta escritura/],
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
    const r = await simulate({ writeFiles: writeWith(operations) });
    assertFailure(r, message);
    assert.deepEqual(r.summary, []);
    assert.deepEqual(fs.readdirSync(dir).sort(), Object.keys(publishedFiles).sort());
    for (const [name, previous] of Object.entries(publishedFiles)) assert.equal(fs.readFileSync(path.join(dir, name), 'utf8'), previous);
  }

  const rows = [capture(), capture('b')];
  const r = await simulate({ rows, writeFiles: writeWith(fs) });
  assert.equal(r.exitCode, 0);
  assert.deepEqual(fs.readdirSync(target).sort(), [...Object.keys(publishedFiles), V2].sort());
  const expectedRun = await simulate({ rows });
  for (const [name, text] of expectedRun.written) assert.equal(fs.readFileSync(path.join(target, name), 'utf8'), text);
  assertFailure(await simulate({ writeFiles: writeWith(fs) }), /carpeta de salida debe ser nueva/);
  for (const [name, text] of expectedRun.written) assert.equal(fs.readFileSync(path.join(target, name), 'utf8'), text);
});

test('nombre cambiado, quitado o agregado: aviso solo con v2 publicada', async () => {
  const payload = { clubs: { 7: { goals: 1 } }, players: { 7: { 1: { playername: 'inicial', goals: 1 } } } };
  const hashes = (p) =>
    capture('a', {
      sha256_original: originalHash(p),
      sha256_contenido_v1: contentHash(p),
      sha256_contenido_v2: contentHash(p, 'contenido-v2'),
    });
  for (const mutate of [
    (p) => {
      p.players[7][1].playername = 'cambio';
    },
    (p) => {
      delete p.players[7][1].playername;
    },
  ]) {
    const other = structuredClone(payload);
    mutate(other);
    for (const [before, today] of [
      [payload, other],
      [other, payload],
    ]) {
      const base = await simulate({ files: {}, rows: [hashes(before)] });
      const published = Object.fromEntries(base.written);
      const r = await simulate({ files: published, rows: [hashes(today)] });
      assertPreserved(r, published);
      assert.match(r.notices.join('\n'), /nombre de usuario/);
      assert.doesNotMatch(r.notices.join('\n'), /inicial|cambio;/);
      assert.deepEqual(r.written, base.written);
      const { [V2]: omitted, ...v1Only } = published;
      assert.ok(omitted);
      assertFailure(await simulate({ files: v1Only, rows: [hashes(today), capture('b')] }), /contenido-v1/);
    }
  }
  const base = await simulate({ files: {}, rows: [hashes(payload)] });
  const published = Object.fromEntries(base.written);
  const scoreChange = structuredClone(payload);
  scoreChange.players[7][1].playername = 'cambio';
  scoreChange.clubs[7].goals = 2;
  const accountChange = structuredClone(payload);
  accountChange.players[7] = { 2: accountChange.players[7][1] };
  for (const p of [scoreChange, accountChange]) {
    assertFailure(await simulate({ files: published, rows: [hashes(p)] }), /contenido-v2/);
  }
});

test('CSV v2 ausente: se exige evidencia de primer arranque antes de pedir las capturas', async () => {
  const lost = await simulate({ bootstrapV2: false });
  assertFailure(lost, /huellas-contenido-v2.csv: Falta el CSV publicado/);
  assert.equal(lost.calls.length, 0);
  const bootstrap = await simulate();
  assert.equal(bootstrap.exitCode, 0);
  assert.equal((await simulate({ files: Object.fromEntries(bootstrap.written), bootstrapV2: false })).exitCode, 0);
});

test('línea v2 borrada: falla y no se vuelve a publicar como nueva', async () => {
  const rows = [capture(), capture('b')];
  const published = Object.fromEntries((await simulate({ rows })).written);
  for (const v2 of [csv(HEADER_CONTENT), published[V2].replace(/^b,.*\n/m, '')]) {
    const r = await simulate({ files: { ...published, [V2]: v2 }, rows, bootstrapV2: false });
    assertFailure(r, /Partido b: falta su línea publicada de contenido-v2/);
  }
  // Un partido que nunca se publicó sí recibe su primera línea.
  assert.equal((await simulate({ files: published, rows: [...rows, capture('c')], bootstrapV2: false })).exitCode, 0);
});

test('v2 estable: conserva las conciliaciones y nunca cubre una diferencia de original sin evidencia', async () => {
  const v2 = csv(HEADER_CONTENT, `${line('a', v2Hash, date)},${o2}`);
  const files = { ...oldFiles, [V2]: v2 };
  const rows = [newContentCapture];
  for (const p of [explained, unresolvedMatch]) {
    const r = await simulate({ files, rows, reconciliation: { partidos: [p] } });
    assertPreserved(r, files);
    assert.match(r.notices[0], /nombre de usuario/);
    if (p === explained) assert.match(r.notices[1], /demostrado en la conciliación/);
    else assert.match(r.unresolved[0], /NO RESUELTA/);
    assertFailure(await simulate({ files, rows, reconciliation: { partidos: [{ ...p, sha256_contenido_al_conciliar: c2 }] } }), /conciliación ya no vale/);
  }
  assertFailure(await simulate({ files, rows }), /sin registrar/);

  const reconciliation = readRegistry('../fingerprints-reconciliation.json');
  const r = await simulate({ reconciliation, httpStatus: 404 });
  assert.match(r.unresolved.join('\n'), /212042828170461/);
  const nextRun = await simulate({ files, rows, reconciliation });
  assert.match(nextRun.unresolved.join('\n'), /212042828170461/);
});

test('las dos excepciones requieren la v1 publicada y la v2 de hoy, antes y después de la transición', async () => {
  const contentExceptions = readRegistry('../fingerprints-content-exceptions.json');
  for (const p of contentExceptions.partidos) {
    const id = p.match_id;
    const files = {
      [O]: csv(HEADER_ORIGINAL, line(id, o1)),
      [C]: csv(HEADER_CONTENT, `${line(id, p.sha256_contenido_v1_publicada)},${o1}`),
    };
    const h = capture(id, {
      sha256_original: o2,
      sha256_contenido_v1: p.sha256_contenido_v1_al_conciliar,
      sha256_contenido_v2: p.sha256_contenido_v2_al_conciliar,
    });
    const options = { files, rows: [h], contentExceptions };
    const r = await simulate(options);
    assertPreserved(r, files);
    if (p.estado === 'explicada') assert.match(r.notices.join('\n'), /explicada/);
    else assert.match(r.unresolved.join('\n'), new RegExp(id));
    const published = Object.fromEntries(r.written);
    const nextRun = await simulate({ ...options, files: published, rows: [{ ...h, sha256_contenido_v1: c2 }] });
    assert.equal(nextRun.exitCode, 0);
    assert.match(nextRun.notices.join('\n'), /nombre de usuario/);
    assert.match(nextRun.unresolved.join('\n'), /246798352190300/);
    for (const previousFiles of [files, published]) {
      const altered = { ...previousFiles, [C]: csv(HEADER_CONTENT, `${line(id, c1)},${o1}`) };
      assertFailure(await simulate({ ...options, files: altered }), /excepción de contenido/);
      const change = await simulate({ ...options, files: previousFiles, rows: [{ ...h, sha256_contenido_v2: changedV2Hash }] });
      assertFailure(change, /excepción de contenido/);
      if (p.estado === 'no-resuelta') assert.match(change.unresolved.join('\n'), new RegExp(id));
    }
  }
});

test('registro de excepciones inválido impide publicar', async () => {
  const record = readRegistry('../fingerprints-content-exceptions.json');
  const [p] = record.partidos;
  assert.equal(parseContentExceptions(record).size, 2);
  for (const contentExceptions of [
    null,
    { ...record, conciliado_en: '2026-02-30' },
    { ...record, partidos: null },
    { ...record, partidos: [p, p] },
    ...[null, { match_id: 'no' }, { estado: 'otra' }, { causa: 1 }, { causa: '' }, { sha256_contenido_v1_al_conciliar: '' }].map((change) => ({
      ...record,
      partidos: [change && { ...p, ...change }],
    })),
  ]) {
    assertFailure(await simulate({ contentExceptions }), /registro de excepciones de contenido/i);
  }
});
