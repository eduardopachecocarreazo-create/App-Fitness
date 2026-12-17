const CACHE_NAME = 'app-fitness-2026-12-17-9fe6121f';

// Solo se borran las cachés viejas de ESTA app (prefijo 'app-fitness-'). Mis Finanzas
// vive en el mismo dominio de GitHub Pages con sus propias cachés: no hay que tocarlas.
const CACHE_PREFIX = 'app-fitness-';
// Las fuentes de Google van aparte y sobreviven a las actualizaciones (no cambian con la app).
const FONT_CACHE = 'app-fitness-fonts-v1';
// Dibujos de los ejercicios: también aparte, y solo cambian cuando cambian los dibujos
// (build.js escribe estas dos líneas). Así una actualización de la app no los vuelve a bajar.
const DEMO_CACHE = 'app-fitness-demos-c42a01c4';
const DEMO_FILES = ["./demos/aperturas_contractor.json","./demos/crunch.json","./demos/crunch_polea.json","./demos/curl_biceps.json","./demos/curl_femoral.json","./demos/curl_martillo.json","./demos/curl_polea_baja.json","./demos/elevacion_piernas.json","./demos/elevaciones_laterales.json","./demos/extension_cuadriceps.json","./demos/flexiones.json","./demos/fondos_silla.json","./demos/hip_thrust.json","./demos/jalon_estrecho.json","./demos/jalon_pecho.json","./demos/pajaros.json","./demos/peso_muerto_rumano.json","./demos/plancha_lateral.json","./demos/press_hombros.json","./demos/press_pecho_maquina.json","./demos/puente_gluteo.json","./demos/puente_gluteo_una.json","./demos/remo_mancuerna.json","./demos/remo_polea_baja.json","./demos/sentadilla_bulgara.json","./demos/sentadilla_goblet.json","./demos/sentadillas.json","./demos/superman.json","./demos/triceps_polea_alta.json","./demos/triceps_sobre_cabeza.json","./demos/zancada_lateral.json","./demos/zancadas.json"];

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
  event.waitUntil(Promise.all([
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .catch(() => {}),
    // Los dibujos que falten se bajan una vez, para verlos sin internet.
    caches.open(DEMO_CACHE)
      .then((cache) => Promise.all(DEMO_FILES.map((url) =>
        cache.match(url).then((hit) => hit || cache.add(url).catch(() => {})))))
      .catch(() => {}),
  ]));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names
        .filter((n) => n.startsWith(CACHE_PREFIX) && n !== CACHE_NAME && n !== FONT_CACHE && n !== DEMO_CACHE)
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
    // Un dibujo solo se guarda si llegó bien (un error no debe quedarse guardado).
    const demo = url.pathname.includes('/demos/');
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        if (!demo || res.ok) {
          const clone = res.clone();
          caches.open(demo ? DEMO_CACHE : CACHE_NAME).then((cache) => cache.put(req, clone));
        }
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
