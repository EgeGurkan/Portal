/* Sayfa çizilmeden önce çalışır: tema (açık / koyu) ve çevrimdışı destek kaydı.
   Satır içi betik yerine ayrı dosyadadır; böylece index.html'deki güvenlik kuralı (CSP) sayfaya sızan betikleri engeller. */
(function () { try { var t = JSON.parse(localStorage.getItem('ip.theme') || '"system"'); var d = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.dataset.theme = d ? 'dark' : 'light'; } catch (e) { document.documentElement.dataset.theme = 'light'; } })();
// PWA: yalnızca http(s) üzerinden açıldığında etkinleşir
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
