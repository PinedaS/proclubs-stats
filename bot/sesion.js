// Carpeta con la sesión de WhatsApp y los grupos autorizados. Quien la copie puede usar la cuenta:
// vive fuera del repositorio y solo la lee su dueño.
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { CLUB } from './datos.js';

const GRUPO = /^[\d-]+@g\.us$/;

export function carpetaDelBot(env = process.env) {
  return path.join(env.XDG_STATE_HOME || path.join(os.homedir(), '.local', 'state'), 'proclubs-stats', 'bot-whatsapp');
}

export function prepararCarpeta(carpeta) {
  fs.mkdirSync(carpeta, { recursive: true, mode: 0o700 });
  fs.chmodSync(carpeta, 0o700);
  return path.join(carpeta, 'sesion');
}

/**
 * Los grupos autorizados y el club de cada uno. Antes el archivo era una lista sin clubes: esos usan el club por defecto.
 * @returns {Map<string, string>}
 */
export function leerGrupos(carpeta) {
  try {
    const guardado = JSON.parse(fs.readFileSync(path.join(carpeta, 'grupos.json'), 'utf8'));
    return new Map(Array.isArray(guardado) ? guardado.map((id) => [id, CLUB]) : Object.entries(guardado));
  } catch (error) {
    if (error.code === 'ENOENT') return new Map();
    throw error;
  }
}

/** @param {string | null} club El club con el que contesta en ese grupo; null para dejar de contestar. */
export function cambiarGrupo(carpeta, id, club) {
  if (!GRUPO.test(id ?? '')) throw new Error('Ese no es el identificador de un grupo. Cópialo de la lista de "grupos": termina en @g.us.');
  const grupos = leerGrupos(carpeta);
  if (club) grupos.set(id, club);
  else grupos.delete(id);
  fs.writeFileSync(path.join(carpeta, 'grupos.json'), JSON.stringify(Object.fromEntries(grupos), null, 2), { mode: 0o600 });
  return grupos;
}

/**
 * Impide que dos procesos usen la misma sesión, porque la dañarían. El nombre vive en la memoria de
 * Linux (empieza por \0): se libera solo aunque el proceso termine mal.
 */
export async function reservarSesion(carpeta, ocupado = 'El bot ya está encendido en otra ventana. Ciérralo primero con Ctrl+C.') {
  const servidor = net.createServer();
  await new Promise((listo, fallo) => {
    servidor.once('error', (error) => fallo(error.code === 'EADDRINUSE' ? new Error(ocupado) : error));
    servidor.listen(`\0proclubs-bot:${carpeta}`, listo);
  });
  servidor.unref();
  return servidor;
}

/** Los identificadores de los mensajes ya contestados, sin textos, para no repetir una respuesta tras reiniciar. */
export function memoriaDeContestados(carpeta) {
  const archivo = path.join(carpeta, 'contestados.json');
  return {
    leer() {
      try {
        const ids = JSON.parse(fs.readFileSync(archivo, 'utf8'));
        return Array.isArray(ids) ? ids : [];
      } catch {
        // Sin el archivo, o si quedó a medias, solo se pierde el recuerdo.
        return [];
      }
    },
    guardar(ids) {
      try {
        fs.writeFileSync(archivo, JSON.stringify(ids), { mode: 0o600 });
      } catch {
        // No poder recordarlo no impide contestar.
      }
    },
  };
}
