// Copia del juego para que funcione sin conexión.
// Estrategia "primero la red": si hay conexión siempre se baja la versión
// actual (y se actualiza la copia); la copia guardada solo se usa offline.
// Así un cambio en el juego se ve al recargar, sin quedar pegado a una
// versión vieja. Cambiar CACHE_NAME descarta las copias anteriores.
const CACHE_NAME = 'drk-v25';
const ASSETS = [
    './',
    './index.html',
    './manifest.json',
    './icon.svg',
    './assets/portada_noa.png',
    './assets/arqueologo.png',
    './assets/arqueologo_caras.png',
    './assets/ututucu.png',
    './css/style.css',
    './js/main.js',
    './js/Assets.js',
    './js/Game.js',
    './js/Pisos.js',
    './js/Recinto.js',
    './js/ArteRecinto.js',
    './js/Arqueologo.js',
    './js/ModoRex.js',
    './js/Ututucu.js',
    './js/GameRecinto.js',
    './js/Escritorio.js',
    './js/Input.js',
    './js/LevelManager.js',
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
    './js/ParticleSystem.js'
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
            // solo las copias viejas de este juego: las de la app móvil (drk-movil-...) son de ella
            Promise.all(keys.filter((k) => k.startsWith('drk-v') && k !== CACHE_NAME).map((k) => caches.delete(k)))
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (e) => {
    if (e.request.method !== 'GET') return;
    // no-cache: el navegador pregunta al servidor si el archivo cambió en vez
    // de usar su propia copia (el servidor de start.bat no indica vencimiento
    // y sin esto el navegador puede quedarse días con un archivo viejo)
    e.respondWith(
        fetch(e.request, { cache: 'no-cache' }).then((response) => {
            // Solo guardar respuestas exitosas del mismo sitio
            if (response && response.status === 200 && response.type === 'basic') {
                const copy = response.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(e.request, copy));
            }
            return response;
        }).catch(() => caches.match(e.request))
    );
});
