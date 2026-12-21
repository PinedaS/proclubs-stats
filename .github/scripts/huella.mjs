// Implementación de referencia de las huellas de partido (docs/huellas.md), sin dependencias.
// Calcula las mismas huellas que `raw_match_capture_hashes_v2_page` en Postgres. Así cualquiera puede calcular la huella de
// un partido descargado de EA y compararla con la publicada, sin acceso a la base.
import crypto from 'node:crypto';

export const METODO_ORIGINAL = 'original-v1';
export const METODO_CONTENIDO = 'contenido-v1';
export const METODO_CONTENIDO_V2 = 'contenido-v2';
export const METODO_PERFIL = 'perfil-v1';

/** Orden de claves de jsonb en Postgres: por longitud en bytes UTF-8 y luego byte a byte. */
function compararClaves(a, b) {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  return ba.length - bb.length || Buffer.compare(ba, bb);
}

/**
 * Número como lo escribe Postgres (numeric) al leer el texto que genera JSON.stringify.
 * JS usa notación exponencial desde 1e21 y por debajo de 1e-6 ("1e+21", "1.5e-7"); Postgres
 * escribe todas las cifras ("1000000000000000000000", "0.00000015"). Lo demás coincide.
 */
export function numeroPostgres(n) {
  const s = JSON.stringify(n); // "null" para NaN/Infinity, como lo guardaría supabase-js
  const m = /^(-?)(\d)(?:\.(\d+))?e([+-]\d+)$/.exec(s);
  if (!m) return s;
  const [, signo, entero, fraccion = '', exp] = m;
  const cifras = entero + fraccion;
  const punto = 1 + Number(exp); // posición del punto decimal dentro de `cifras`
  if (punto >= cifras.length) return signo + cifras + '0'.repeat(punto - cifras.length);
  if (punto <= 0) return `${signo}0.${'0'.repeat(-punto)}${cifras}`;
  return `${signo}${cifras.slice(0, punto)}.${cifras.slice(punto)}`;
}

/**
 * Texto de un valor JSON igual al de `valor::jsonb::text` en Postgres, para valores que
 * llegaron a la base serializados con JSON.stringify (como los guarda el colector).
 * Límites (docs/huellas.md): un número escrito en el JSON de origen con ceros finales ("7.40")
 * o con más de ~17 cifras pierde esa forma al pasar por JavaScript, igual que al guardarse;
 * un texto con \u0000 no se puede guardar en jsonb.
 */
export function jsonbText(v) {
  if (typeof v === 'number') return numeroPostgres(v);
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(jsonbText).join(', ')}]`;
  const keys = Object.keys(v)
    .filter((k) => v[k] !== undefined)
    .sort(compararClaves);
  return `{${keys.map((k) => `${JSON.stringify(k)}: ${jsonbText(v[k])}`).join(', ')}}`;
}

const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Método contenido-v1: el partido sin `timeAgo` (raíz) ni `clubs.<id>.details`.
 * No modifica la entrada y no agrega `clubs` si no existe (igual que match_payload_content_v1).
 * NO cambiar: un método nuevo va en otra función y otra entrada de METODOS_CONTENIDO.
 */
function contenidoV1(payload) {
  if (!esObjeto(payload)) return payload;
  const resto = { ...payload };
  delete resto.timeAgo; // "hace N días": cambia con la hora de la consulta
  if (!esObjeto(resto.clubs)) return resto;
  const clubs = Object.fromEntries(
    Object.entries(resto.clubs).map(([id, club]) => {
      if (!esObjeto(club)) return [id, club];
      const datos = { ...club };
      delete datos.details; // perfil ACTUAL del club (nombre, equipación, escudo), no el del partido
      return [id, datos];
    }),
  );
  return { ...resto, clubs };
}

/** Método contenido-v2: contenido-v1 sin el nombre de usuario de cada jugador. */
function contenidoV2(payload) {
  const contenido = contenidoV1(payload);
  if (!esObjeto(contenido) || !esObjeto(contenido.players)) return contenido;
  const players = Object.fromEntries(
    Object.entries(contenido.players).map(([id, club]) => {
      if (!esObjeto(club)) return [id, club];
      const jugadores = Object.fromEntries(
        Object.entries(club).map(([cuenta, jugador]) => {
          if (!esObjeto(jugador)) return [cuenta, jugador];
          const datos = { ...jugador };
          delete datos.playername;
          return [cuenta, datos];
        }),
      );
      return [id, jugadores];
    }),
  );
  return { ...contenido, players };
}

/** Métodos de contenido conocidos (los mismos que match_payload_content en SQL). */
export const METODOS_CONTENIDO = Object.freeze({ [METODO_CONTENIDO]: contenidoV1, [METODO_CONTENIDO_V2]: contenidoV2 });

/** El partido sin sus campos volátiles, según el método. Un método desconocido es un error. */
export function contenidoDe(payload, metodo = METODO_CONTENIDO) {
  const quitar = METODOS_CONTENIDO[metodo];
  if (!Object.hasOwn(METODOS_CONTENIDO, metodo)) throw new Error(`Método de huella desconocido: ${metodo}`);
  return quitar(payload);
}

/** Método perfil-v1: el `details` de cada club que lo incluya, conservando su ID. */
function perfilV1(payload) {
  if (!esObjeto(payload) || !esObjeto(payload.clubs)) return {};
  return Object.fromEntries(
    Object.entries(payload.clubs)
      .filter(([, club]) => esObjeto(club) && Object.hasOwn(club, 'details'))
      .map(([id, club]) => [id, club.details]),
  );
}

export const METODOS_PERFIL = Object.freeze({ [METODO_PERFIL]: perfilV1 });

export function perfilDe(payload, metodo = METODO_PERFIL) {
  if (!Object.hasOwn(METODOS_PERFIL, metodo)) throw new Error(`Método de huella desconocido: ${metodo}`);
  return METODOS_PERFIL[metodo](payload);
}

const sha256 = (texto) => crypto.createHash('sha256').update(texto, 'utf8').digest('hex');

/** Huella `original-v1`: el JSON completo. */
export const huellaOriginal = (payload) => sha256(jsonbText(payload));

/** Huella de contenido (por defecto `contenido-v1`): el JSON sin campos volátiles. */
export const huellaContenido = (payload, metodo = METODO_CONTENIDO) => sha256(jsonbText(contenidoDe(payload, metodo)));

/** Huella de perfil (por defecto `perfil-v1`), solo informativa. */
export const huellaPerfil = (payload, metodo = METODO_PERFIL) => sha256(jsonbText(perfilDe(payload, metodo)));
