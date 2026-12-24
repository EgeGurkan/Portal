/* =========================================================
   Sunucu kaynağı: portal kurum sunucusuna bağlıyken kayıtları oradan okur ve oraya yazar
   Yalnızca ayar.js içinde kaynak 'sunucu' seçiliyken çalışır; yerel kullanımda bu dosya hiçbir şey yapmaz.
   - Açılışta kişinin görmeye yetkili olduğu kayıtlar alınır, sonra yalnızca değişenler istenir.
   - Değişiklikler alan alan gönderilir: aynı kaydın farklı alanlarını iki kişi aynı anda değiştirebilir.
   - Yetki, kapsam ve çakışma sunucuda denetlenir; reddedilen değişiklik ekranda da geri alınır.
   - Kayıtlar tarayıcıda saklanmaz, çıkışta bellekten silinir.
   ========================================================= */
(function () {
  'use strict';
  if (!window.AYAR || AYAR.kaynak !== 'sunucu') return;
  const K = AYAR.sunucu.adres; const yol = encodeURIComponent; let csrf = '', surum = 0, acik = false, meta = null;
  const MESAJ = { 0: 'Sunucuya ulaşılamıyor. Bağlantınızı kontrol edin.', 401: 'Oturumunuz kapandı. Yeniden giriş yapın.', 403: 'Bu işlem için yetkiniz yok.', 404: 'Kayıt bulunamadı.', 413: 'Gönderilen veri çok büyük.', 429: 'Çok fazla istek gönderildi. Bir süre sonra yeniden deneyin.' };
  const hata = (m, kod) => { const e = new Error(m); e.kod = kod; return e; };
  async function iste(adres, { yontem = 'GET', govde, bayt, tur, basliklar } = {}) {
    const b = { ...basliklar }; if (yontem !== 'GET') b['X-CSRF'] = csrf; if (bayt) b['Content-Type'] = tur || 'application/octet-stream'; else if (govde !== undefined) b['Content-Type'] = 'application/json';
    const g = bayt || (govde === undefined ? undefined : JSON.stringify(govde)); let r;
    // keepalive: sayfa kapanırken gönderilen küçük değişiklikler yarıda kalmaz
    try { r = await fetch(K + adres, { method: yontem, headers: b, body: g, credentials: 'same-origin', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', keepalive: yontem !== 'GET' && typeof g === 'string' && g.length < 60000 }); } catch (e) { throw hata(MESAJ[0], 0); }
    if (r.ok) return r; const j = await r.json().catch(() => ({})); if (r.status === 401 && acik) { acik = false; window.dispatchEvent(new Event('kimlik:bitti')); }
    throw hata(String(j.hata || MESAJ[r.status] || 'İşlem tamamlanamadı. Yeniden deneyin.'), r.status);
  }
  const json = async (adres, o) => { const r = await iste(adres, o); const j = r.status === 204 ? {} : await r.json(); if (j.csrf) csrf = String(j.csrf); return j; };
  // Okuma ve yazma sıraya girer: gönderilmekte olan bir değişikliğin üzerine eski değer gelmez
  let kuyruk = Promise.resolve(); const sirala = (fn) => { const p = kuyruk.then(fn, fn); kuyruk = p.catch(() => {}); return p; };
  const KK = window.KAYNAK = { ad: 'sunucu' };

  /* ---------------- Okuma ---------------- */
  const kume = (ds) => json(`/veri?kume=${yol(ds)}`).then((j) => j.kayitlar);
  KK.oku = () => sirala(async () => { const b = await json('/veri'); const veri = {}; await Promise.all(b.kumeler.map(async (ds) => { veri[ds] = await kume(ds); })); surum = b.surum; meta = b.meta; ['gorevler', 'talepler', 'isEmirleri', 'satinAlma'].forEach(doldur); return { veri, meta }; });
  KK.okuKume = (l) => sirala(async () => { const o = {}; await Promise.all(l.map(async (ds) => { o[ds] = await kume(ds); })); return o; });
  // Son bakıştan bu yana değişenler
  KK.yenile = async () => { if (!acik) return 0; await DB.flush(); return sirala(async () => { const j = await json(`/degisen?sonra=${surum}`); surum = j.surum; return DB.disUygula(j); }); };
  setInterval(() => { if (acik && !document.hidden) KK.yenile().catch(() => {}); }, Math.max(10, AYAR.sunucu.yenileme || 30) * 1000);
  document.addEventListener('visibilitychange', () => { if (acik && !document.hidden) KK.yenile().catch(() => {}); });

  /* ---------------- Yazma ---------------- */
  const sec = (r, alan) => { const o = {}; alan.forEach((a) => { if (r[a] !== undefined) o[a] = r[a]; }); return o; };
  KK.yaz = (paket, bilgi) => sirala(async () => {
    const hepsi = {}, islemler = [], gecmis = new Map(); const g = paket.degisiklikler;
    // Geçmişi sunucu yazar; buradaki numaralar gönderilir ki aynı değişiklik listede iki kez görünmesin
    if (g && g.kayit) g.kayit.forEach(([id, r, x]) => { if (!r) return; if (x && x.alan) { islemler.push({ kume: 'degisiklikler', no: id, tur: 'yaz', alan: x.alan, kayit: sec(r, x.alan) }); return; } const k = `${r.ds}|${r.kayit}`; const o = gecmis.get(k) || { ids: {}, kaynak: r.kaynak }; o.ids[r.alan] = id; gecmis.set(k, o); });
    Object.entries(paket).forEach(([ds, p]) => {
      if (p.hepsi) { if (ds !== 'degisiklikler') hepsi[ds] = p.hepsi; return; } if (ds === 'degisiklikler') return;
      p.kayit.forEach(([no, r, x]) => { const o = gecmis.get(`${ds}|${no}`) || { ids: {} }; const ek = { gecmis: o.ids, kaynak: o.kaynak }; if (!r) { islemler.push({ kume: ds, no, tur: 'sil', ...ek }); return; } const alan = x && x.alan ? x.alan : null; islemler.push({ kume: ds, no, tur: 'yaz', alan, kayit: alan ? sec(r, alan) : r, ...(x && x.yani != null ? { yani: x.yani } : {}), ...ek }); });
    });
    if (Object.keys(hepsi).length) surum = (await json('/veri', { yontem: 'PUT', govde: { kumeler: hepsi, meta: bilgi } })).surum;
    const red = []; for (let i = 0; i < islemler.length; i += 1000) { const l = islemler.slice(i, i + 1000); (await json('/kayit', { yontem: 'POST', govde: { taban: surum, islemler: l } })).reddedilen.forEach((x) => red.push({ ...x, op: l.find((o) => o.kume === x.kume && String(o.no) === x.no) })); }
    if (!red.length) return; const kayitlar = {}, silinen = { degisiklikler: [] }; const ekle = (o, k, v) => { (o[k] = o[k] || []).push(v); };
    red.forEach((x) => { if (x.kayit) ekle(kayitlar, x.kume, x.kayit); else ekle(silinen, x.kume, x.no); if (x.op && x.op.gecmis) Object.values(x.op.gecmis).forEach((id) => silinen.degisiklikler.push(id)); });
    DB.disUygula({ kayitlar, silinen }); if (window.APP && APP.rerender) APP.rerender(); const n = [...new Set(red.map((x) => x.neden))]; UI.toast(`Değişiklik kaydedilmedi: ${UI.esc(n[0])}${n.length > 1 ? ` (+${n.length - 1} neden daha)` : ''}`, { type: 'error', ms: 9000 });
  });
  KK.temizle = () => Promise.reject(new Error('Sunucudaki kayıtlar buradan silinemez.'));

  /* ---------------- Kayıt numaraları ----------------
     Sıradaki numaralar sunucudan önceden ayrılır; iki kişi aynı anda kayıt açsa da numaralar çakışmaz. */
  const havuz = {}, istenen = {}; const NUMARALI = new Set(['satinAlma', 'talepler', 'isEmirleri', 'gorevler', 'firmalar', 'birimFiyatlar', 'notlar', 'atolyeler', 'yetkiTalepleri']);
  function doldur(ds) { if (istenen[ds]) return; istenen[ds] = true; json('/numara', { yontem: 'POST', govde: { kume: ds, adet: 5 } }).then((j) => { havuz[ds] = (havuz[ds] || []).concat(j.numaralar); }).catch(() => {}).finally(() => { istenen[ds] = false; }); }
  KK.numara = (ds) => { if (!NUMARALI.has(ds)) return ''; const h = havuz[ds] = havuz[ds] || []; while (h.length && DB.get(ds, h[0])) h.shift(); const n = h.shift() || ''; /* toplu eklemede yerelden verilmiş numara atlanır */ if (h.length < 3) doldur(ds); return n; };

  /* ---------------- Dosya içerikleri ---------------- */
  KK.kv = {
    get: async (k) => { try { const r = await iste(`/dosya/${yol(k)}`); const b = r.headers.get('X-Bicim'); if (b === 'json') return JSON.parse(await r.text()); const v = await r.arrayBuffer(); return b === 'bayt' ? new Uint8Array(v) : { buf: v, type: r.headers.get('X-Tur') || '' }; } catch (e) { return undefined; } },
    set: async (k, v) => { try { const nesne = v && v.buf, bayt = v instanceof ArrayBuffer || ArrayBuffer.isView(v); await iste(`/dosya/${yol(k)}`, { yontem: 'PUT', bayt: new Blob([nesne ? v.buf : bayt ? v : JSON.stringify(v)]), tur: nesne ? v.type || 'application/octet-stream' : bayt ? 'application/octet-stream' : 'application/json', basliklar: { 'X-Bicim': nesne ? 'nesne' : bayt ? 'bayt' : 'json' } }); return true; } catch (e) { if (e.kod === 413 || e.kod === 415) UI.toast(UI.esc(e.message), { type: 'error', ms: 7000 }); return false; } },
    del: async (k) => { try { await iste(`/dosya/${yol(k)}`, { yontem: 'DELETE' }); } catch (e) { /* kayıt silinince dosyayı sunucu da siler */ } },
  };

  /* ---------------- Kayıt kilidi, firma kullanıcıları, kimlik ---------------- */
  KK.kilit = (islem, a) => json('/kilit', { yontem: 'POST', govde: { islem, a } });
  KK.firmaKullanici = { liste: (firma) => json(`/firma-kullanici?firma=${yol(firma)}`).then((j) => j.kullanicilar), islem: (govde) => json('/firma-kullanici', { yontem: 'POST', govde }) };
  const ac = (o) => { acik = !o.kodGerekli; return o; };
  KK.kimlik = {
    ad: 'sunucu', not: () => 'Girişiniz kurum sunucusunda doğrulanır ve kayıt altına alınır.',
    giris: (b) => json('/oturum', { yontem: 'POST', govde: b }).then(ac),
    acik: () => json('/oturum').then(ac).catch((e) => { if (e.kod === 401) return null; throw e; }),
    cikis: async () => { acik = false; await iste('/oturum', { yontem: 'DELETE' }); },
    sifirla: (kullanici) => json('/sifre-sifirla', { yontem: 'POST', govde: { kullanici } }).then(() => 'Kullanıcı kayıtlıysa sıfırlama bağlantısı e-posta adresine gönderildi'),
    parolaBelirle: (b) => json('/parola-belirle', { yontem: 'POST', govde: b }),
    parolaDegistir: (b) => json('/parola', { yontem: 'POST', govde: b }),
  };
})();
