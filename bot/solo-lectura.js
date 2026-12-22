// El bot solo consulta. La base ya rechaza cualquier cambio con la clave pública; esto lo impide antes de
// salir y cubre también las fotos, que esa clave sí puede cambiar.
import { SUPABASE_URL } from '../dashboard/config.js';

/** Funciones de la base que usa el bot. Las tres solo leen. */
const CONSULTAS = ['person_stats', 'person_records', 'relative_stats'].map((nombre) => `/rest/v1/rpc/${nombre}`);

/** Envuelve fetch: al proyecto de Supabase solo le deja pasar lecturas; a los demás sitios no los toca. */
export function soloLectura(pedir, base = SUPABASE_URL) {
  const { host } = new URL(base);
  return async (recurso, opciones) => {
    const url = new URL(recurso instanceof Request ? recurso.url : recurso);
    if (url.host === host) {
      const metodo = (opciones?.method ?? (recurso instanceof Request ? recurso.method : 'GET')).toUpperCase();
      const ruta = url.pathname;
      const lee = ruta.startsWith('/rest/v1/rpc/') ? CONSULTAS.includes(ruta) && (metodo === 'GET' || metodo === 'POST') : ruta.startsWith('/rest/v1/') && metodo === 'GET';
      if (!lee) throw new Error(`El bot solo puede leer: se bloqueó ${metodo} ${url.pathname.split('/').slice(1, 3).join('/')}`);
    }
    return pedir(recurso, opciones);
  };
}
