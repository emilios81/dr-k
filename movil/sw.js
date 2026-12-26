// Copia de la app para que funcione sin conexión.
// Estrategia "primero la red": si hay conexión siempre se baja la versión
// actual (y se actualiza la copia); la copia guardada solo se usa offline.
// CACHE_NAME lo pone herramientas/sincronizar-movil.js con la huella de los
// archivos: cuando algo cambia, se descarta la copia vieja.
const CACHE_NAME = 'drk-25d-movil-4d545559cd';
const ASSETS = [
    './',
    './index.html',
    './manifest.json',
    './css/movil.css',
    './iconos/icono.svg',
    './iconos/icono-180.png',
    './iconos/icono-192.png',
    './iconos/icono-512.png',
    './iconos/icono-mascara-512.png',
    './assets/portada_noa.png',
    './assets/arqueologo.png',
    './assets/arqueologo_caras.png',
    './assets/ututucu.png',
    './js/Assets.js',
    './js/Input.js',
    './js/LevelManager.js',
    './js/ParticleSystem.js',
    './js/HUD.js',
    './js/Pincel.js',
    './js/PerfilRecinto.js',
    './js/PerfilKancha.js',
    './js/Sitios.js',
    './js/Excavation.js',
    './js/PixelArt.js',
    './js/Drop.js',
    './js/Ball.js',
    './js/Player.js',
    './js/Sound.js',
    './js/Game.js',
    './js/Pisos.js',
    './js/Recinto.js',
    './js/ArteRecinto.js',
    './js/Arqueologo.js',
    './js/ModoRex.js',
    './js/Ututucu.js',
    './js/GameRecinto.js',
    './js/movil/InputMovil.js',
    './js/movil/HUDMovil.js',
    './js/movil/TecladoMovil.js',
    './js/movil/GameMovil.js',
    './js/movil/main.js'
];

self.addEventListener('install', (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) =>
            cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))
        )
    );
    self.skipWaiting();
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k.startsWith('drk-25d-movil-') && k !== CACHE_NAME).map((k) => caches.delete(k)))
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (e) => {
    if (e.request.method !== 'GET') return;
    e.respondWith(
        fetch(e.request, { cache: 'no-cache' }).then((response) => {
            if (response && response.status === 200 && response.type === 'basic') {
                const copy = response.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(e.request, copy));
            }
            return response;
        }).catch(() => caches.match(e.request))
    );
});
