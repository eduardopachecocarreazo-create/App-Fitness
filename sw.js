const CACHE_NAME = 'app-fitness-2026-12-15-cb2b6d7e';

// Solo se borran las cachés viejas de ESTA app (prefijo 'app-fitness-'). Mis Finanzas
// vive en el mismo dominio de GitHub Pages con sus propias cachés: no hay que tocarlas.
const CACHE_PREFIX = 'app-fitness-';
// Las fuentes de Google van aparte y sobreviven a las actualizaciones (no cambian con la app).
const FONT_CACHE = 'app-fitness-fonts-v1';

// Archivos propios de la app (app shell)
const APP_SHELL = [
  './',
  './index.html',
  './bundle.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  // cache: 'reload' pide cada archivo a la red, saltándose la caché HTTP del navegador
  // (GitHub Pages la guarda hasta 10 min), para no mezclar versiones.
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names
        .filter((n) => n.startsWith(CACHE_PREFIX) && n !== CACHE_NAME && n !== FONT_CACHE)
        .map((n) => caches.delete(n)))
    )
  );
  self.clients.claim();
});

// Estrategia:
// - Archivos propios (mismo origen): cache-first, para que abra al instante y sin internet.
// - Fuentes de Google: primero la copia guardada. La hoja de estilos de las fuentes frena
//   el arranque hasta que llega, así que nunca se espera a la red si ya está guardada
//   (con señal débil la app se quedaba en "Cargando…"). Esa hoja se renueva de fondo para
//   la próxima vez; los archivos de letra no cambian nunca y no se vuelven a pedir.
const keepable = (res) => res && (res.ok || res.type === 'opaque');
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;

  // sw.js siempre de la red: el botón "Buscar actualización" lo lee para saber
  // qué versión está publicada.
  if (sameOrigin && url.pathname.endsWith('/sw.js')) return;

  if (sameOrigin) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        return res;
      }))
    );
  } else {
    event.respondWith(
      caches.open(FONT_CACHE).then((cache) => cache.match(req).then((cached) => {
        const fresh = fetch(req).then((res) => {
          if (keepable(res)) cache.put(req, res.clone());
          return res;
        });
        if (!cached) return fresh.catch(() => caches.match(req));
        if (url.hostname === 'fonts.googleapis.com') event.waitUntil(fresh.catch(() => {}));
        return cached;
      }))
    );
  }
});
