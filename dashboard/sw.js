// Service worker mínimo para que el dashboard se pueda instalar como app.
// A propósito NO guarda nada en caché: cada petición va a la red, así nunca se ve
// una versión vieja del dashboard ni datos viejos. Sin conexión, no carga (igual que la web).
/** @type {any} */
const sw = self; // ServiceWorkerGlobalScope (no se mezcla con los tipos del DOM del resto)
sw.addEventListener('install', () => sw.skipWaiting());
sw.addEventListener('activate', (/** @type {any} */ event) => event.waitUntil(sw.clients.claim()));
sw.addEventListener('fetch', (/** @type {any} */ event) => {
  if (event.request.method !== 'GET') return; // POST (consultas a Supabase): el navegador las hace solo
  event.respondWith(fetch(event.request));
});
