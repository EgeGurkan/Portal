/* =========================================================
   DEMO BÖLÜMÜ · Firma ekranının sunum kaynağı
   Sunucu bağlanana kadar firma ekranını bu tarayıcıdaki örnek kayıtlarla çalıştırır. Gerçek kullanımda firma-kaynak.js
   sunucuya bağlanır ve bu dosya hiç yüklenmez.
   Sunucudaki kuralın aynısı uygulanır: yalnızca oturumdaki firmaya atanmış görevler ve yalnızca izin verilen alanlar döner.
   ========================================================= */
(function () {
  'use strict';
  if (window.FIRMA_KAYNAK || !window.DEPO) return;
  const ANAHTAR = 'ip.firmaDemo'; const BC = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('isleyis-portal') : null; const IZ = `firma${Math.random().toString(36).slice(2)}`;
  const simdi = () => new Date().toISOString(); const nid = () => `FM${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`; const gun = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const oturumOku = () => { try { return JSON.parse(sessionStorage.getItem(ANAHTAR) || 'null'); } catch (e) { return null; } };
  const erisim = (f) => !!f && f.disErisim === 'Açık' && f.aktif !== 'Pasif';
  const benim = (g, f) => (g.firmaId ? String(g.firmaId) === String(f.id) : g.firma === f.ad);
  const DUR = (g) => (g.statu === 'İptal' ? 'iptal' : ['Kapalı', 'Faturalandı'].includes(g.statu) ? 'onaylandi' : g.statu === 'Görev Onayda' ? 'incelemede' : g.firmaDurum === 'Düzeltme İstendi' ? 'duzeltme' : 'yapilacak');
  const eskiMi = (g) => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return ['onaylandi', 'iptal'].includes(DUR(g)) && String(g.tamamlanma || g.hedef || g.tarih) < gun(d); };
  async function ben(okunan) { const o = oturumOku(); if (!o) return null; const v = okunan || (await DEPO.okuKume(['firmalar'])); const f = v.firmalar.find((x) => String(x.id) === String(o.id)); return erisim(f) ? f : null; }
  // Aynı firmanın iki sekmesi aynı anda yazarsa sıraya girer (sunucuda bunu veritabanı işlemi sağlar)
  const sirayla = (fn) => (navigator.locks ? navigator.locks.request('ip.firma.yaz', fn) : fn());
  const bitti = () => { const e = new Error('Oturumunuz kapandı. Yeniden giriş yapın.'); e.kod = 401; return e; };
  const kapali = () => { const e = new Error('Görev onaya gönderildiği veya kapandığı için hakediş değiştirilemez.'); e.kod = 409; return e; };
  const yok = () => { const e = new Error('Görev bulunamadı.'); e.kod = 404; return e; };

  // İzin verilen alanlar: buraya yazılmayan hiçbir bilgi firma ekranına geçmez
  function ozet(g, S, M) {
    const s = S.get(g.servis) || {}; const m = M.get(String(g.gorevNo)) || []; const son = m.reduce((a, x) => (x.zaman > a ? x.zaman : a), '');
    return { no: String(g.gorevNo), tarih: g.tarih || '', tur: g.tur || '', konu: g.konu || '', kategori: g.kategori || '', oncelik: g.oncelik || 'Normal', yer: { ad: g.servis || '', adres: s.adres || '', il: s.il || '', ilce: s.ilce || '' }, istenen: g.istenenBaslangic || '', hedef: g.hedef || '', tamamlanma: g.tamamlanma || '', durum: DUR(g), gonderim: g.firmaGonderim || '', karar: g.firmaKarar || '', son, yeni: m.filter((x) => x.yon === 'kurum' && !x.okundu).length };
  }
  const mesaj = (m) => ({ id: m.id, yon: m.yon, tur: m.tur, karar: m.karar || '', metin: m.metin || '', ad: m.ad || '', boyut: Number(m.boyut) || 0, mime: m.mime || '', gonderen: m.yon === 'firma' ? m.gonderen || 'Firma' : 'Kurum Yetkilisi', zaman: m.zaman });
  async function veri(ek = []) { const v = await DEPO.okuKume(['gorevler', 'firmalar', 'firmaMesaj', 'subeler', ...ek]); const f = await ben(v); if (!f) throw bitti(); const M = new Map(); v.firmaMesaj.forEach((m) => { if (String(m.firmaId) !== String(f.id)) return; const k = String(m.gorevNo); if (!M.has(k)) M.set(k, []); M.get(k).push(m); }); return { v, f, M, S: new Map(v.subeler.map((s) => [s.ad, s])) }; }
  const bul = (x, no) => { const g = x.v.gorevler.find((y) => String(y.gorevNo) === String(no) && benim(y, x.f)); if (!g || eskiMi(g)) throw yok(); return g; };
  const iz = (a, v) => (a === 'hakedisKalem' ? HAKEDIS.ozet(v) : String(v == null ? '' : v).slice(0, 500));
  async function yaz(f, paket) {
    // Değişiklik geçmişi: portaldaki "yeni veri" uyarısı ve kayıt geçmişi bunu kullanır
    const log = []; Object.entries(paket).forEach(([ds, l]) => l.forEach(([no, r, ek]) => { (ek && ek.alan ? ek.alan : ['(kayıt)']).forEach((a, i) => log.push([`D${Date.now().toString(36)}${IZ.slice(5, 9)}${log.length + i}`, { ds, kayit: String(no), alan: a, eski: ek && ek.eski ? iz(a, ek.eski[a]) : '', yeni: a === '(kayıt)' ? 'Eklendi' : iz(a, r[a]), kim: f.ad, sicil: '', kaynak: 'Firma', zaman: simdi() }])); }));
    const p = {}; Object.entries(paket).forEach(([ds, l]) => { p[ds] = { kayit: l.map(([no, r, ek]) => [String(no), r, ek && ek.alan ? { alan: ek.alan } : {}]) }; }); p.degisiklikler = { kayit: log.map(([id, r]) => [id, { id, ...r }, {}]) };
    await DEPO.yaz(p, null); if (BC) BC.postMessage({ from: IZ, type: 'ds', keys: Object.keys(p) });
  }
  // Hakediş: firma yalnızca kendi görevinin kalemlerini ve kendisine açık hazır kalemleri görür
  const kalem = (k) => ({ id: String(k.id), kalemId: String(k.kalemId || ''), kod: k.kod || '', ad: k.ad || '', birim: k.birim || '', adet: k.adet, metraj: k.metraj, birimFiyat: k.birimFiyat, tutar: k.tutar }); const kalemler = (g) => (g.hakedisKalem || []).map(kalem);
  const hazirlar = (x) => HAKEDIS.gecerli(x.v.birimFiyatlar, x.f.id);
  const yeniMesaj = (g, f, x) => ({ id: nid(), gorevNo: String(g.gorevNo), firmaId: String(f.id), yon: 'firma', tur: 'not', karar: '', metin: '', ad: '', boyut: 0, mime: '', gonderen: f.ad, sicil: '', zaman: simdi(), okundu: '', ...x });
  const yazilabilir = (g) => { if (!['yapilacak', 'duzeltme', 'incelemede'].includes(DUR(g))) throw new Error('Bu görev kapandığı için yeni kayıt eklenemez.'); };

  window.FIRMA_KAYNAK = {
    ad: 'demo', demo: true,
    not: () => 'Sunum sürümü: herhangi bir kullanıcı adı ve şifreyle örnek firmaya girilir. Kayıtlar bu tarayıcıdaki örnek verilerdir.',
    oturum: async () => { const f = await ben(); return f ? { firma: f.ad, kisi: 'Firma Yetkilisi' } : null; },
    giris: async ({ kullanici }) => {
      const v = await DEPO.okuKume(['firmalar', 'gorevler']); const l = v.firmalar.filter(erisim); if (!l.length) throw new Error('Örnek veri yok. Portalda Ayarlar › Deneme Verisi Oluştur düğmesini kullanın.');
      const k = String(kullanici).trim().toLocaleLowerCase('tr-TR'); const say = (f) => v.gorevler.filter((g) => benim(g, f) && g.statu === 'Açık').length; const f = l.find((x) => x.ad.toLocaleLowerCase('tr-TR') === k || String(x.id).toLocaleLowerCase('tr-TR') === k) || l.slice().sort((a, b) => say(b) - say(a))[0];
      sessionStorage.setItem(ANAHTAR, JSON.stringify({ id: String(f.id), zaman: Date.now() })); return { firma: f.ad, kisi: 'Firma Yetkilisi' };
    },
    sifirla: async () => 'Sıfırlama bağlantısı gönderildi (sunum)', cikis: async () => { sessionStorage.removeItem(ANAHTAR); },
    gorevler: async () => { const x = await veri(); return x.v.gorevler.filter((g) => benim(g, x.f) && !eskiMi(g)).map((g) => ozet(g, x.S, x.M)); },
    gorev: async (no) => {
      const x = await veri(); const g = bul(x, no); const l = (x.M.get(String(g.gorevNo)) || []).slice().sort((a, b) => (a.zaman < b.zaman ? -1 : 1)); const oku = l.filter((m) => m.yon === 'kurum' && !m.okundu);
      if (oku.length) { const z = simdi(); oku.forEach((m) => { m.okundu = z; }); await DEPO.yaz({ firmaMesaj: { kayit: oku.map((m) => [m.id, m, { alan: ['okundu'] }]) } }, null); if (BC) BC.postMessage({ from: IZ, type: 'ds', keys: ['firmaMesaj'] }); }
      return { ...ozet(g, x.S, x.M), yeni: 0, mesajlar: l.map(mesaj), kalemler: kalemler(g) };
    },
    kalemListesi: async () => { await DEMO_KALEM.tamamla(); return hazirlar(await veri(['birimFiyatlar'])).map((k) => ({ id: String(k.id), kod: k.kod || '', ad: k.ad || '', kategori: k.kategori || '', birim: k.birim || '', birimFiyat: Number(k.birimFiyat) || 0 })); },
    // Taslak kaydı: her tuşta geçmişe yazılmaz, yalnızca onaya gönderilince iz bırakır
    hakedis: (no, { kalemler: l, bilinen, degisen }) => sirayla(async () => {
      const x = await veri(['birimFiyatlar']); const g = bul(x, no); if (!['yapilacak', 'duzeltme'].includes(DUR(g))) throw kapali(); const yeni = HAKEDIS.duzenle(HAKEDIS.birlestir(l, bilinen, g.hakedisKalem, degisen), hazirlar(x), g.hakedisKalem);
      if (!HAKEDIS.ayni(yeni, g.hakedisKalem)) { await DEPO.yaz({ gorevler: { kayit: [[String(g.gorevNo), { ...g, hakedisKalem: yeni }, { alan: ['hakedisKalem'] }]] } }, null); if (BC) BC.postMessage({ from: IZ, type: 'ds', keys: ['gorevler'] }); } return yeni.map(kalem);
    }),
    mesaj: async (no, metin) => { const x = await veri(); const g = bul(x, no); yazilabilir(g); const m = yeniMesaj(g, x.f, { metin: String(metin).trim().slice(0, DOSYA.METIN) }); if (!m.metin) throw new Error('Not boş bırakılamaz.'); await yaz(x.f, { firmaMesaj: [[m.id, m]] }); },
    dosya: async (no, d) => {
      const x = await veri(); const g = bul(x, no); yazilabilir(g); if ((x.M.get(String(g.gorevNo)) || []).filter((m) => m.tur === 'dosya' && m.yon === 'firma').length >= DOSYA.ADET) throw new Error(`Bir göreve en fazla ${DOSYA.ADET} dosya eklenebilir.`);
      const m = yeniMesaj(g, x.f, { tur: 'dosya', ad: d.ad, boyut: d.boyut, mime: d.mime }); if (!(await DEPO.kv.set(`fd:${m.id}`, { buf: d.buf, kucuk: d.kucuk, type: d.mime }))) throw new Error('Dosya kaydedilemedi. Depolama alanı dolu olabilir.'); await yaz(x.f, { firmaMesaj: [[m.id, m]] });
    },
    dosyaAc: async (no, id, kucuk) => { const x = await veri(); const g = bul(x, no); const m = (x.M.get(String(g.gorevNo)) || []).find((y) => y.id === id && y.tur === 'dosya'); const v = m && (await DEPO.kv.get(`fd:${id}`)); if (!v) throw new Error('Dosya bulunamadı.'); const buf = kucuk && v.kucuk ? v.kucuk : v.buf; const t = DOSYA.tur(buf); if (!t) throw new Error('Dosya açılamadı.'); return new Blob([buf], { type: t }); },
    gonder: (no, metin, toplam) => sirayla(async () => {
      const x = await veri(['birimFiyatlar']); const g = bul(x, no); if (g.statu !== 'Açık') throw new Error('Bu görev şu anda onaya gönderilemez.'); const l = x.M.get(String(g.gorevNo)) || []; const sonKarar = l.filter((m) => m.karar === 'duzeltme').reduce((a, m) => (m.zaman > a ? m.zaman : a), ''); const not = String(metin || '').trim().slice(0, DOSYA.METIN);
      if (!not && !l.some((m) => m.yon === 'firma' && m.tur !== 'karar' && m.zaman > sonKarar)) throw new Error('Göndermeden önce yaptığınız işi anlatan bir not yazın veya fotoğraf ekleyin.');
      // Hakediş: fiyatlar listeden yeniden alınır, eksik satır varsa gönderilmez
      const hk = HAKEDIS.duzenle(g.hakedisKalem, hazirlar(x), g.hakedisKalem); const eksik = HAKEDIS.eksikler(hk); if (eksik.length) throw new Error(`Hakediş tablosunda ${eksik[0].m}.`); const tl = HAKEDIS.toplam(hk);
      if (toplam != null && Math.abs(toplam - tl) > 0.004) { const e = new Error('Hakediş toplamı değişti (birim fiyat listesi güncellenmiş olabilir). Tabloyu kontrol edip yeniden gönderin.'); e.kod = 409; throw e; }
      const z = simdi(); const alan = { ...(hk.length ? { hakedisKalem: hk, hakedis: tl } : {}), statu: 'Görev Onayda', tamamlanma: gun(new Date()), firmaDurum: 'Onay Bekliyor', firmaGonderim: z, firmaId: String(x.f.id), ...(g.baslangic ? {} : { baslangic: gun(new Date()) }) }; const m = yeniMesaj(g, x.f, { tur: 'karar', karar: 'gonderildi', metin: not, zaman: z });
      await yaz(x.f, { gorevler: [[g.gorevNo, { ...g, ...alan }, { alan: Object.keys(alan), eski: g }]], firmaMesaj: [[m.id, m]] });
    }),
    dinle: (cb) => { if (BC) BC.addEventListener('message', (e) => { const d = e.data || {}; if (d.from !== IZ && (d.type === 'reload' || (d.keys || []).some((k) => ['gorevler', 'firmaMesaj', 'firmalar', 'birimFiyatlar'].includes(k)))) cb(); }); },
  };
})();