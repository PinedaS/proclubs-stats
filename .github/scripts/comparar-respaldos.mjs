// Dice qué cambió en un partido cuya huella de contenido ya no coincide con la publicada
// (docs/huellas.md), comparando su JSON en dos respaldos cifrados de la rama `backups`.
//
// Se corre en la PC del dueño, en una terminal: gpg pide la contraseña directamente y este script
// nunca la recibe. Lo descifrado queda solo en memoria. No usa la red ni escribe en ninguna parte.
//
// Uso: node .github/scripts/comparar-respaldos.mjs [opciones] <antes.gpg> <después.gpg> <match_id>...
//   --mostrar-nombres  muestra los nombres y los ID de cuenta (no pegar esa salida en una issue pública)
// Antes: git fetch origin backups huellas
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { contenidoDe, huellaContenido, jsonbText } from './huella.mjs';
import { ENCABEZADO_CONTENIDO, archivoContenido, leerCsv } from './huellas-lib.mjs';

const esObjeto = (v) => v !== null && typeof v === 'object';
const CONTADORES = /^\d+:-?\d+(,\d+:-?\d+)*$/;

/** "12:3,40:1" -> Map { 12 => '3', 40 => '1' }, en su orden; null si no es una lista de contadores o repite códigos. */
function leerContadores(v) {
  if (typeof v !== 'string' || !CONTADORES.test(v)) return null;
  const pares = v.split(',').map((p) => p.split(':'));
  const contadores = new Map(pares);
  return contadores.size === pares.length ? contadores : null;
}

/** Diferencias por código. Si los códigos comunes cambiaron de orden, agrega los textos completos. */
function diferenciasDeContadores(antes, despues, ruta) {
  const a = leerContadores(antes);
  const b = leerContadores(despues);
  if (!a || !b) return [{ ruta, antes, despues }];
  const comunes = (x, y) => [...x.keys()].filter((k) => y.has(k)).join();
  const porCodigo = diferencias(Object.fromEntries(a), Object.fromEntries(b), ruta);
  // Sin diferencias por código (p. ej. "1:0" y "1:00" sí la tienen), solo pudo cambiar el orden.
  return comunes(a, b) === comunes(b, a) && porCodigo.length ? porCodigo : [...porCodigo, { ruta, antes, despues }];
}

/** Diferencias entre dos valores JSON: [{ ruta, antes, despues }]. `undefined` = no existe. */
export function diferencias(antes, despues, ruta = []) {
  if (esObjeto(antes) && esObjeto(despues) && Array.isArray(antes) === Array.isArray(despues)) {
    const claves = [...new Set([...Object.keys(antes), ...Object.keys(despues)])];
    const valor = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);
    return claves.flatMap((k) => diferencias(valor(antes, k), valor(despues, k), [...ruta, k]));
  }
  if (antes === undefined || despues === undefined) return antes === despues ? [] : [{ ruta, antes, despues }];
  if (jsonbText(antes) === jsonbText(despues)) return [];
  // Solo estos campos traen contadores: un nombre de usuario podría tener el mismo formato.
  if (/^match_event_aggregate_/.test(ruta.at(-1) ?? '')) return diferenciasDeContadores(antes, despues, ruta);
  return [{ ruta, antes, despues }];
}

/** El nombre de usuario de un jugador: players.<club>.<jugador>.playername. */
const esNombre = (ruta) => ruta.length === 4 && ruta[0] === 'players' && ruta[3] === 'playername';

/** Estado de un partido según la huella publicada y sus dos versiones guardadas. */
export function comparar({ antes, despues, publicada }) {
  if (!publicada) return { estado: 'sin-huella', cambios: [] };
  if (!antes || !despues) return { estado: 'falta', cambios: [] };
  const huellaAntes = huellaContenido(antes);
  const huellaDespues = huellaContenido(despues);
  const base = { huellaAntes, huellaDespues, cambios: diferencias(contenidoDe(antes), contenidoDe(despues)) };
  if (huellaDespues === publicada) return { ...base, estado: 'sin-cambio' };
  // Solo se sabe qué cambió si la versión de antes es, exactamente, la que se publicó.
  if (huellaAntes !== publicada) return { ...base, estado: huellaAntes === huellaDespues ? 'ya-cambiado' : 'intermedia' };
  return { ...base, estado: base.cambios.every((c) => esNombre(c.ruta)) ? 'solo-nombres' : 'otros-datos' };
}

const CONCLUSION = {
  'sin-huella': 'No hay una huella de contenido publicada para este partido.',
  falta: 'El partido no está en uno de los dos respaldos: no se puede comparar.',
  'sin-cambio': 'El segundo respaldo coincide con la huella publicada.',
  'ya-cambiado': 'NO CONCLUYENTE: el primer respaldo ya tenía la versión cambiada. No sirve para saber qué cambió.',
  intermedia: 'NO CONCLUYENTE: el primer respaldo tiene otra versión, que tampoco es la publicada. Los cambios de abajo son parciales.',
  'solo-nombres': 'DEMOSTRADO: solo cambiaron nombres de usuario. Ningún dato del partido es distinto.',
  'otros-datos': 'DEMOSTRADO: cambiaron datos que no son nombres de usuario. Revisar la lista antes de decidir.',
};

/** Texto del resultado. Sin `mostrarNombres`, oculta los nombres y los ID de cuenta. */
export function informe(matchId, clubId, r, { mostrarNombres = false } = {}) {
  const lineas = [`Partido ${matchId}`, `  ${CONCLUSION[r.estado]}`];
  if (r.huellaAntes) lineas.push(`  Huella en el primer respaldo:  ${r.huellaAntes}`, `  Huella en el segundo respaldo: ${r.huellaDespues}`);
  if (!r.cambios.length) return lineas.join('\n');
  const cuentas = [];
  const etiqueta = (ruta) =>
    ruta
      .map((parte, i) => {
        if (i === 1 && ['players', 'clubs', 'aggregate'].includes(ruta[0])) return parte === String(clubId) ? 'nuestro-club' : 'rival';
        if (i !== 2 || ruta[0] !== 'players' || mostrarNombres) return parte;
        if (!cuentas.includes(parte)) cuentas.push(parte);
        return `jugador-${cuentas.indexOf(parte) + 1}`;
      })
      .join('.');
  const texto = (v, ruta) => {
    if (v === undefined) return '(no existe)';
    if (mostrarNombres) return JSON.stringify(v);
    // Un objeto entero (p. ej. un jugador que aparece) puede traer nombres o ID adentro.
    if (esObjeto(v)) return '(objeto)';
    return /name|id$/i.test(ruta.at(-1)) ? '(oculto)' : JSON.stringify(v);
  };
  lineas.push(`  Diferencias entre los respaldos (${r.cambios.length}):`);
  for (const { ruta, antes, despues } of r.cambios) lineas.push(`    ${etiqueta(ruta)}: ${texto(antes, ruta)} -> ${texto(despues, ruta)}`);
  return lineas.join('\n');
}

/** Los JSON de los partidos pedidos, desde el texto de match_raw.jsonl. */
export function leerPartidos(jsonl, ids) {
  const partidos = new Map();
  for (const linea of jsonl.split('\n')) {
    if (!linea) continue;
    const fila = JSON.parse(linea);
    if (ids.includes(String(fila.match_id))) partidos.set(String(fila.match_id), fila.payload);
  }
  return partidos;
}

function correr(comando, args, input) {
  // Sin `input`, gpg conserva la terminal para pedir la contraseña.
  const r = spawnSync(comando, args, { input, stdio: [input ? 'pipe' : 'inherit', 'pipe', 'inherit'], maxBuffer: 2 ** 30 });
  if (r.error) throw new Error(`No se pudo ejecutar ${comando}: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${comando} terminó con un error (código ${r.status}).`);
  return r.stdout;
}

function leerRespaldo(archivo, ids) {
  console.error(`\nDescifrando ${path.basename(archivo)} (gpg pide la contraseña)...`);
  const tar = correr('gpg', ['--quiet', '--no-symkey-cache', '--pinentry-mode', 'loopback', '--decrypt', '--', archivo]);
  return leerPartidos(correr('tar', ['-xzO', '-f', '-', './match_raw.jsonl'], tar).toString('utf8'), ids);
}

function main(argumentos) {
  const mostrarNombres = argumentos.includes('--mostrar-nombres');
  const [antes, despues, ...ids] = argumentos.filter((a) => a !== '--mostrar-nombres');
  if (!ids.length || ids.some((id) => !/^\d+$/.test(id))) {
    throw new Error('Uso: node .github/scripts/comparar-respaldos.mjs [--mostrar-nombres] <antes.gpg> <después.gpg> <match_id>...');
  }
  const csv = correr('git', ['show', `origin/huellas:${archivoContenido()}`]).toString('utf8');
  const { publicadas } = leerCsv(csv, ENCABEZADO_CONTENIDO);
  const viejos = leerRespaldo(antes, ids);
  const nuevos = leerRespaldo(despues, ids);
  console.log('');
  for (const id of ids) {
    const p = publicadas.get(id);
    const r = comparar({ antes: viejos.get(id), despues: nuevos.get(id), publicada: p?.sha });
    console.log(`${informe(id, p?.club, r, { mostrarNombres })}\n`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
