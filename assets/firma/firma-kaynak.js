/* =========================================================
   Firma ekranının sunucu bağlantısı
   Yalnızca ayar.js içinde kaynak 'sunucu' seçiliyken çalışır; o durumda örnek (demo) kaynak kendiliğinden devre dışı kalır.
   Oturum bilgisi tarayıcıda saklanmaz: sunucunun verdiği çerezi bu sayfadaki kod okuyamaz.
   ========================================================= */
(function () {
  'use strict';
  if (!window.AYAR || AYAR.kaynak !== 'sunucu') return;
  const K = AYAR.sunucu.firmaAdres; let csrf = ''; const yol = encodeURIComponent;
  const MESAJ = { 0: 'Sunucuya ulaşılamıyor. Bağlantınızı kontrol edin.', 401: 'Oturumunuz kapandı. Yeniden giriş yapın.', 403: 'Bu işlem için yetkiniz yok.', 404: 'Kayıt bulunamadı.', 409: 'Kayıt siz çalışırken değişti. Sayfa yenilendi.', 413: 'Dosya çok büyük.', 415: 'Bu dosya türü kabul edilmiyor.', 429: 'Çok fazla deneme yapıldı. Bir süre sonra yeniden deneyin.' };
  const hata = (m, kod) => { const e = new Error(m); e.kod = kod; return e; };
  async function iste(adres, { yontem = 'GET', govde, ham, tur, blob } = {}) {
    const b = { Accept: 'application/json' }; if (yontem !== 'GET') b['X-CSRF'] = csrf; if (ham) b['Content-Type'] = tur; else if (govde !== undefined) b['Content-Type'] = 'application/json';
    let r; try { r = await fetch(K + adres, { method: yontem, headers: b, body: ham || (govde === undefined ? undefined : JSON.stringify(govde)), credentials: 'same-origin', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer' }); } catch (e) { throw hata(MESAJ[0], 0); }
    if (r.ok && blob) return r.blob(); const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
    if (!r.ok) throw hata(String(j.hata || MESAJ[r.status] || 'İşlem tamamlanamadı. Yeniden deneyin.'), r.status); if (j.csrf) csrf = String(j.csrf); return j;
  }
  const bosaIzin = (e) => { if (e.kod === 401) return null; throw e; };
  window.FIRMA_KAYNAK = {
    ad: 'sunucu', demo: false, not: () => '',
    oturum: () => iste('/oturum').catch(bosaIzin),
    giris: ({ kullanici, sifre, kod }) => iste('/oturum', { yontem: 'POST', govde: { kullanici, sifre, kod: kod || '' } }),
    sifirla: (kullanici) => iste('/sifre-sifirla', { yontem: 'POST', govde: { kullanici } }).then(() => 'Kullanıcı kayıtlıysa sıfırlama bağlantısı e-posta adresine gönderildi.'),
    parolaBelirle: (b) => iste('/parola-belirle', { yontem: 'POST', govde: b }),
    cikis: () => iste('/oturum', { yontem: 'DELETE' }).catch(() => {}),
    gorevler: () => iste('/gorevler').then((j) => j.gorevler || []),
    gorev: (no) => iste(`/gorevler/${yol(no)}`),
    kalemListesi: () => iste('/hakedis-kalemleri').then((j) => j.kalemler || []),
    hakedis: (no, b) => iste(`/gorevler/${yol(no)}/hakedis`, { yontem: 'PUT', govde: b }).then((j) => j.kalemler || []),
    mesaj: (no, metin) => iste(`/gorevler/${yol(no)}/mesaj`, { yontem: 'POST', govde: { metin } }),
    dosya: (no, d) => iste(`/gorevler/${yol(no)}/dosya?ad=${yol(d.ad)}`, { yontem: 'POST', ham: new Blob([d.buf]), tur: d.mime }),
    dosyaAc: (no, id) => iste(`/gorevler/${yol(no)}/dosya/${yol(id)}`, { blob: true }),
    gonder: (no, metin, toplam) => iste(`/gorevler/${yol(no)}/gonder`, { yontem: 'POST', govde: { metin: metin || '', ...(toplam == null ? {} : { toplam }) } }),
    // Yeni karar veya mesaj var mı: yalnızca bir damga sorulur, değiştiyse liste yenilenir
    dinle: (cb) => { let damga = null; const bak = async () => { if (document.hidden) return; try { const j = await iste('/damga'); if (j.damga !== damga) cb(); damga = j.damga; } catch (e) { if (e.kod === 401) cb(); } }; setInterval(bak, Math.max(15, AYAR.sunucu.yenileme || 30) * 1000); document.addEventListener('visibilitychange', bak); }, // sekmeye dönünce beklemeden bakılır
  };
})();