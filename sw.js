/* İşleyiş Portal · Service Worker (çevrimdışı saha desteği)
   - Uygulama kabuğu (HTML, CSS, JS, Excel kütüphanesi, ikonlar) önbelleğe alınır; internet kesilse de portal açılır.
   - Veriler zaten tarayıcıda (IndexedDB) tutulduğu için çevrimdışı düzenlemeler kaybolmaz.
   - Dış servisler (deprem, hava durumu, harita karoları) önbelleğe alınmaz; bağlantı gelince yeniden denenir.
   Sürüm değişince eski önbellek silinir. */
const VERSION = 'ip-2.45.0';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'assets/css/yazi.css', 'assets/css/app.css', 'assets/css/glass.css', 'assets/css/liquid.css', 'assets/css/hareket.css', 'assets/css/hakedis.css',
  'assets/js/ilk.js', 'assets/js/ayar.js', 'assets/js/sema.js', 'assets/js/depo.js', 'assets/js/kaynak-sunucu.js', 'assets/js/data.js', 'assets/js/ui.js', 'assets/js/ses.js', 'assets/js/oturum.js', 'assets/js/yetki.js', 'assets/js/kilit.js', 'assets/js/ekler.js', 'assets/js/yangin.js', 'assets/js/gantt.js', 'assets/js/dosya.js', 'assets/js/hakedis.js', 'assets/js/firma-donus.js', 'assets/js/hakedis-kurum.js', 'assets/js/pages.js', 'assets/js/afet.js', 'assets/js/rapor.js', 'assets/js/tadilat.js', 'assets/js/perf.js', 'assets/js/menkul.js', 'assets/js/excel.js', 'assets/js/excel-worker.js', 'assets/js/kurallar.js', 'assets/js/atolye.js', 'assets/js/asistan.js', 'assets/js/uyari.js', 'assets/js/yenile.js', 'assets/js/kimlik.js', 'assets/js/giris.js', 'assets/js/app.js', 'assets/js/hareket.js', 'assets/js/liquid.js', 'assets/js/arkaplan.js',
  /* DEMO */ 'assets/demo/demo-kalem.js', 'assets/demo/demo-veri.js', 'assets/demo/demo-gorunum.js', /* /DEMO */
  'assets/fonts/inter-latin.woff2', 'assets/fonts/inter-latin-ext.woff2', 'assets/fonts/lexend-latin.woff2', 'assets/fonts/lexend-latin-ext.woff2',
  'assets/vendor/xlsx.full.min.js', 'assets/vendor/leaflet.min.js', 'assets/vendor/leaflet.min.css', 'assets/icon.svg', 'assets/icon-192.png', 'assets/icon-512.png',
];
// Önbelleğe hiç girmeyenler: sunucu yanıtları (kişiye özel veri) ve dış firma ekranı
const DISARIDA = /(^|\/)(api\/|firma\.html$|assets\/firma\/|assets\/demo\/demo-firma)/;
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || DISARIDA.test(url.pathname)) return; // dış servisler, sunucu verisi ve firma ekranı: doğrudan ağ
  // Sayfa: önce ağ (güncel sürüm), bağlantı yoksa önbellek
  if (req.mode === 'navigate') {
    if (!/\/(index\.html)?$/.test(url.pathname)) return; // başka bir sayfa portalın kopyasının yerine geçmez
    e.respondWith(fetch(req).then((r) => { if (r && r.ok && !r.redirected) { const cp = r.clone(); caches.open(VERSION).then((c) => c.put('index.html', cp)); } return r; }).catch(() => caches.match('index.html').then((m) => m || new Response('Çevrimdışı', { status: 503 }))));
    return;
  }
  // Statik dosyalar: çevrimiçiyken her zaman güncel dosya (ağ), bağlantı yoksa önbellek (sürüm parametresi yok sayılır)
  const key = url.origin + url.pathname; // sürüm parametresi (?v=) olmadan tek kopya
  e.respondWith(fetch(req).then((r) => { if (r && r.ok) { const cp = r.clone(); caches.open(VERSION).then((c) => c.put(key, cp)); } return r; })
    .catch(() => caches.match(key).then((m) => m || caches.match(req, { ignoreSearch: true })).then((m) => m || new Response('', { status: 504 }))));
});
