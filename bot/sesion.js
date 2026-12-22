// Carpeta con la sesión de WhatsApp y los grupos autorizados. Quien la copie puede usar la cuenta:
// vive fuera del repositorio y solo la lee su dueño.
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const GRUPO = /^[\d-]+@g\.us$/;

export function carpetaDelBot(env = process.env) {
  return path.join(env.XDG_STATE_HOME || path.join(os.homedir(), '.local', 'state'), 'proclubs-stats', 'bot-whatsapp');
}

export function prepararCarpeta(carpeta) {
  fs.mkdirSync(carpeta, { recursive: true, mode: 0o700 });
  fs.chmodSync(carpeta, 0o700);
  return path.join(carpeta, 'sesion');
}

/** @returns {Set<string>} */
export function leerGrupos(carpeta) {
  try {
    return new Set(JSON.parse(fs.readFileSync(path.join(carpeta, 'grupos.json'), 'utf8')));
  } catch (error) {
    if (error.code === 'ENOENT') return new Set();
    throw error;
  }
}

export function cambiarGrupo(carpeta, id, autorizado) {
  if (!GRUPO.test(id ?? '')) throw new Error('Ese no es el identificador de un grupo. Cópialo de la lista de "grupos": termina en @g.us.');
  const grupos = leerGrupos(carpeta);
  if (autorizado) grupos.add(id);
  else grupos.delete(id);
  fs.writeFileSync(path.join(carpeta, 'grupos.json'), JSON.stringify([...grupos], null, 2), { mode: 0o600 });
  return grupos;
}

/**
 * Impide que dos procesos usen la misma sesión, porque la dañarían. El nombre vive en la memoria de
 * Linux (empieza por \0): se libera solo aunque el proceso termine mal.
 */
export async function reservarSesion(carpeta) {
  const servidor = net.createServer();
  await new Promise((listo, fallo) => {
    servidor.once('error', (error) => fallo(error.code === 'EADDRINUSE' ? new Error('El bot ya está encendido en otra ventana. Ciérralo primero con Ctrl+C.') : error));
    servidor.listen(`\0proclubs-bot:${carpeta}`, listo);
  });
  servidor.unref();
  return servidor;
}
