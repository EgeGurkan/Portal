/* Sayfa çizilmeden önce çalışır: tema (açık / koyu) ve çevrimdışı destek kaydı.
   Satır içi betik yerine ayrı dosyadadır; böylece index.html'deki güvenlik kuralı (CSP) sayfaya sızan betikleri engeller. */
// Başka bir sitenin çerçevesi içinde açılmaz: kullanıcı görmeden düğmelere bastırılamaz
(function () { try { if (window.top !== window.self && window.top.location.origin !== window.location.origin) throw 0; } catch (e) { document.documentElement.style.display = 'none'; window.stop(); } })();
(function () { try { var t = JSON.parse(localStorage.getItem('ip.theme') || '"system"'); var d = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.dataset.theme = d ? 'dark' : 'light'; } catch (e) { document.documentElement.dataset.theme = 'light'; } })();
// Animasyonları azalt (Ayarlar › Görünüm) veya işletim sisteminin aynı ayarı
try { if (localStorage.getItem('ip.hareketAz') === 'true') document.documentElement.classList.add('az-hareket'); } catch (e) { /* yok say */ }
window.AZ_HAREKET = (function () { var m = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false }; return { get matches() { return m.matches || document.documentElement.classList.contains('az-hareket'); } }; })();
// PWA: yalnızca http(s) üzerinden açıldığında etkinleşir
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
