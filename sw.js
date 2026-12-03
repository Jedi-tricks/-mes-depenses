/* =====================================================================
   sw.js — le « service worker » : un petit assistant qui garde une copie
   de l'app dans le téléphone, pour qu'elle s'ouvre SANS INTERNET.
   À chaque nouvelle version de l'app, augmenter le numéro ci-dessous :
   le téléphone téléchargera alors les nouveaux fichiers.
   ===================================================================== */
const VERSION = 'mes-depenses-v6';
const FICHIERS = [
  './', 'index.html', 'style.css', 'app.js', 'detection.js', 'stockage.js', 'manifest.webmanifest',
  'icons/icone-192.png', 'icons/icone-512.png', 'icons/raccourci-micro-192.png',
  'fonts/dm-sans-latin-400-normal.woff2', 'fonts/dm-sans-latin-600-normal.woff2',
  'fonts/dm-sans-latin-700-normal.woff2', 'fonts/dm-serif-display-latin-400-normal.woff2'
];

// Installation : on met tous les fichiers de l'app de côté
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

// Activation : on jette les copies des anciennes versions
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((cles) => Promise.all(cles.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// À chaque ouverture : on sert la copie gardée (rapide, marche hors ligne)
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request)));
});
