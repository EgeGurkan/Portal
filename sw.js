/* İşleyiş Portal · Service Worker (çevrimdışı saha desteği)
   - Uygulama kabuğu (HTML, CSS, JS, Excel kütüphanesi, ikonlar) önbelleğe alınır; internet kesilse de portal açılır.
   - Veriler zaten tarayıcıda (IndexedDB) tutulduğu için çevrimdışı düzenlemeler kaybolmaz.
   - Dış servisler (deprem, hava durumu, harita, yazı tipi) önbelleğe alınmaz; bağlantı gelince yeniden denenir.
   Sürüm değişince eski önbellek silinir. */
const VERSION = 'ip-2.42.0';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'assets/css/app.css', 'assets/css/glass.css', 'assets/css/liquid.css', 'assets/css/hareket.css', 'assets/js/uyari.js', 'assets/js/oturum.js', 'assets/js/ses.js', 'assets/js/yenile.js', 'assets/js/arkaplan.js', 'assets/js/giris.js', 'assets/js/hareket.js', 'assets/js/gantt.js', 'assets/js/liquid.js',
  'assets/js/ilk.js', 'assets/js/data.js', 'assets/js/ui.js', 'assets/js/yetki.js', 'assets/js/ekler.js', 'assets/js/yangin.js', 'assets/js/tadilat.js', 'assets/js/perf.js', 'assets/js/menkul.js', 'assets/js/kilit.js', 'assets/js/pages.js', 'assets/js/afet.js', 'assets/js/rapor.js', 'assets/js/excel.js', 'assets/js/kurallar.js', 'assets/js/atolye.js', 'assets/js/asistan.js', 'assets/js/app.js', 'assets/js/excel-worker.js',
  'assets/vendor/xlsx.full.min.js', 'assets/icon.svg', 'assets/icon-192.png', 'assets/icon-512.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // dış servisler: doğrudan ağ
  // Sayfa: önce ağ (güncel sürüm), bağlantı yoksa önbellek
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { if (r && r.ok) { const cp = r.clone(); caches.open(VERSION).then((c) => c.put('index.html', cp)); } return r; }).catch(() => caches.match('index.html').then((m) => m || new Response('Çevrimdışı', { status: 503 }))));
    return;
  }
  // Statik dosyalar: çevrimiçiyken her zaman güncel dosya (ağ), bağlantı yoksa önbellek (sürüm parametresi yok sayılır)
  const key = url.origin + url.pathname; // sürüm parametresi (?v=) olmadan tek kopya
  e.respondWith(fetch(req).then((r) => { if (r && r.ok) { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(key, cp)); } return r; })
    .catch(() => caches.match(key).then((m) => m || caches.match(req, { ignoreSearch: true })).then((m) => m || new Response('', { status: 504 }))));
});
