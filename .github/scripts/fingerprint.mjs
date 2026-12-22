// Implementación de referencia de las huellas de partido (docs/fingerprints.md), sin dependencias.
// Calcula las mismas huellas que `raw_match_capture_hashes_v2_page` en Postgres. Así cualquiera puede calcular la huella de
// un partido descargado de EA y compararla con la publicada, sin acceso a la base.
import crypto from 'node:crypto';

export const METHOD_ORIGINAL = 'original-v1';
export const METHOD_CONTENT = 'contenido-v1';
export const METHOD_CONTENT_V2 = 'contenido-v2';
export const METHOD_PROFILE = 'perfil-v1';

/** Orden de claves de jsonb en Postgres: por longitud en bytes UTF-8 y luego byte a byte. */
function compareKeys(a, b) {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  return ba.length - bb.length || Buffer.compare(ba, bb);
}

/**
 * Número como lo escribe Postgres (numeric) al leer el texto que genera JSON.stringify.
 * JS usa notación exponencial desde 1e21 y por debajo de 1e-6 ("1e+21", "1.5e-7"); Postgres
 * escribe todas las cifras ("1000000000000000000000", "0.00000015"). Lo demás coincide.
 */
export function postgresNumber(n) {
  const s = JSON.stringify(n); // "null" para NaN/Infinity, como lo guardaría supabase-js
  const m = /^(-?)(\d)(?:\.(\d+))?e([+-]\d+)$/.exec(s);
  if (!m) return s;
  const [, sign, integer, fraction = '', exp] = m;
  const digits = integer + fraction;
  const pointIndex = 1 + Number(exp); // posición del punto decimal dentro de `digits`
  if (pointIndex >= digits.length) return sign + digits + '0'.repeat(pointIndex - digits.length);
  if (pointIndex <= 0) return `${sign}0.${'0'.repeat(-pointIndex)}${digits}`;
  return `${sign}${digits.slice(0, pointIndex)}.${digits.slice(pointIndex)}`;
}

/**
 * Texto de un valor JSON igual al de `valor::jsonb::text` en Postgres, para valores que
 * llegaron a la base serializados con JSON.stringify (como los guarda el colector).
 * Límites (docs/fingerprints.md): un número escrito en el JSON de origen con ceros finales ("7.40")
 * o con más de ~17 cifras pierde esa forma al pasar por JavaScript, igual que al guardarse;
 * un texto con \u0000 no se puede guardar en jsonb.
 */
export function jsonbText(v) {
  if (typeof v === 'number') return postgresNumber(v);
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(jsonbText).join(', ')}]`;
  const keys = Object.keys(v)
    .filter((k) => v[k] !== undefined)
    .sort(compareKeys);
  return `{${keys.map((k) => `${JSON.stringify(k)}: ${jsonbText(v[k])}`).join(', ')}}`;
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Método contenido-v1: el partido sin `timeAgo` (raíz) ni `clubs.<id>.details`.
 * No modifica la entrada y no agrega `clubs` si no existe (igual que match_payload_content_v1).
 * NO cambiar: un método nuevo va en otra función y otra entrada de CONTENT_METHODS.
 */
function contentV1(payload) {
  if (!isObject(payload)) return payload;
  const rest = { ...payload };
  delete rest.timeAgo; // "hace N días": cambia con la hora de la consulta
  if (!isObject(rest.clubs)) return rest;
  const clubs = Object.fromEntries(
    Object.entries(rest.clubs).map(([id, club]) => {
      if (!isObject(club)) return [id, club];
      const data = { ...club };
      delete data.details; // perfil ACTUAL del club (nombre, equipación, escudo), no el del partido
      return [id, data];
    }),
  );
  return { ...rest, clubs };
}

/** Método contenido-v2: contenido-v1 sin el nombre de usuario de cada jugador. */
function contentV2(payload) {
  const content = contentV1(payload);
  if (!isObject(content) || !isObject(content.players)) return content;
  const players = Object.fromEntries(
    Object.entries(content.players).map(([id, club]) => {
      if (!isObject(club)) return [id, club];
      const clubPlayers = Object.fromEntries(
        Object.entries(club).map(([accountId, player]) => {
          if (!isObject(player)) return [accountId, player];
          const data = { ...player };
          delete data.playername;
          return [accountId, data];
        }),
      );
      return [id, clubPlayers];
    }),
  );
  return { ...content, players };
}

/** Métodos de contenido conocidos (los mismos que match_payload_content en SQL). */
export const CONTENT_METHODS = Object.freeze({ [METHOD_CONTENT]: contentV1, [METHOD_CONTENT_V2]: contentV2 });

/** El partido sin sus campos volátiles, según el método. Un método desconocido es un error. */
export function contentOf(payload, method = METHOD_CONTENT) {
  const stripVolatile = CONTENT_METHODS[method];
  if (!Object.hasOwn(CONTENT_METHODS, method)) throw new Error(`Método de huella desconocido: ${method}`);
  return stripVolatile(payload);
}

/** Método perfil-v1: el `details` de cada club que lo incluya, conservando su ID. */
function profileV1(payload) {
  if (!isObject(payload) || !isObject(payload.clubs)) return {};
  return Object.fromEntries(
    Object.entries(payload.clubs)
      .filter(([, club]) => isObject(club) && Object.hasOwn(club, 'details'))
      .map(([id, club]) => [id, club.details]),
  );
}

export const PROFILE_METHODS = Object.freeze({ [METHOD_PROFILE]: profileV1 });

export function profileOf(payload, method = METHOD_PROFILE) {
  if (!Object.hasOwn(PROFILE_METHODS, method)) throw new Error(`Método de huella desconocido: ${method}`);
  return PROFILE_METHODS[method](payload);
}

const sha256 = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex');

/** Huella `original-v1`: el JSON completo. */
export const originalHash = (payload) => sha256(jsonbText(payload));

/** Huella de contenido (por defecto `contenido-v1`): el JSON sin campos volátiles. */
export const contentHash = (payload, method = METHOD_CONTENT) => sha256(jsonbText(contentOf(payload, method)));

/** Huella de perfil (por defecto `perfil-v1`), solo informativa. */
export const profileHash = (payload, method = METHOD_PROFILE) => sha256(jsonbText(profileOf(payload, method)));
