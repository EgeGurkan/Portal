/* =========================================================
   Açık sayfada yeni veri uyarısı
   - Ayarlar'da seçilen aralıkla (5, 15, 30 veya 60 dakika) arka planda yeni veri aranır; ekrandaki sayfa kendiliğinden değişmez.
   - Yalnızca açık sayfayı ilgilendiren kayıtlar sayılır. Yeni veri varsa "Yenile" düğmeli, kendiliğinden kapanmayan bir bildirim çıkar.
   - Yenilerken arama, filtre, sıralama, sayfa numarası ve kaydırma yeri korunur.
   ========================================================= */
(function () {
  'use strict';
  const { fmtInt } = UI; const LS = DB.LS; const YN = window.YENILE = {};
  YN.SURELER = [5, 15, 30, 60];
  YN.dk = () => { const v = Number(LS.get('yeniVeriDk', 5)); return YN.SURELER.includes(v) ? v : 5; };

  /* ---------------- Sayfa hangi verileri gösteriyor? ---------------- */
  const IS = ['projeler', 'faturalar', 'gorevler', 'isEmirleri', 'talepler', 'satinAlma', 'gayrimenkuller', 'binalar', 'subeler', 'bolumler', 'firmalar', 'tedarikciler', 'dask', 'vergi', 'beyanlar', 'sabitKiymet', 'yangin', 'menkuller', 'reklam', 'lokasyon', 'tasinmaz', 'notlar', 'firmaMesaj', 'birimFiyatlar'];
  const SAYFA = { performans: ['projeler', 'gorevler', 'kullanicilar'], 'tadilat-programi': ['projeler'], eksik: ['projeler', 'binalar', 'subeler', 'gayrimenkuller', 'gorevler', 'yangin'], menkuller: ['menkuller'], takvim: ['dask', 'vergi', 'projeler', 'gorevler', 'faturalar', 'notlar', 'beyanlar'], yetkiler: ['kullanicilar', 'yetkiTalepleri'], ozet: IS, atolye: IS };
  // Veri göstermeyen veya form doldurulan ekranlarda uyarı çıkmaz
  const HARIC = new Set(['ayarlar', 'kilavuz', 'kurallar', 'raporlar', 'uyarilar', 'sa', 'login']);
  const KART = { gm: 'gayrimenkuller', bina: 'binalar', sube: 'subeler', proje: 'projeler', gorev: 'gorevler', sa: 'satinAlma' };
  const parca = () => (location.hash || '#/').slice(2).split('?')[0].split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch (e) { return x; } });
  const listeMi = (p) => p[0] === 'm' || p[0] === 'taleplerim';
  // Kaydın alanlarından biri verilen değerlerden birine eşitse o kayıtla bağlantılıdır (ör. şubenin talebi)
  const bagli = (e, degerler) => { const r = DB.get(e.ds, e.kayit); return !!r && Object.values(r).some((v) => typeof v !== 'object' && degerler.has(String(v))); };

  /* ---------------- Bekleyen yeni veriler ---------------- */
  const bekleyen = new Set(); let once = null, gorulen = 0, bildirim = null, sonKontrol = Date.now(), aciklik = 0;
  const kimlikler = () => { const g = listeMi(parca()) && APP.grid && APP.grid(); return g && g.kimlikler ? new Set(g.kimlikler()) : null; };
  window.addEventListener('db:disOncesi', () => { once = kimlikler(); });
  window.addEventListener('db:dis', (ev) => {
    const { kayitlar, hepsi } = ev.detail; const p = parca(); const eski = once; once = null;
    if (!document.getElementById('app') || HARIC.has(p[0])) return;
    if (hepsi) { bekleyen.add('*'); return; }
    const ekle = (e) => bekleyen.add(`${e.ds}|${e.kayit}`);
    if (listeMi(p) && eski) {
      const yeni = kimlikler() || new Set(); const hit = p[0] === 'm' ? PAGES.findLeaf(p[1], p[2]) : null; const ds = hit ? hit.leaf.ds : 'talepler';
      kayitlar.forEach((e) => { if (e.ds === ds && (eski.has(e.kayit) || yeni.has(e.kayit))) ekle(e); });
      // Başka bir tablodaki değişiklik de listeye kayıt sokabilir veya çıkarabilir (ör. yeni poliçe, "DASK'ı olmayanlar" listesi)
      yeni.forEach((k) => { if (!eski.has(k)) bekleyen.add(`${ds}|${k}`); }); eski.forEach((k) => { if (!yeni.has(k)) bekleyen.add(`${ds}|${k}`); });
      return;
    }
    if (p[0] === 'r') {
      const ds = KART[p[1]], id = p.slice(2).join('/'); const r = ds && DB.get(ds, id); const d = new Set([id]); if (r && r.ad) d.add(String(r.ad));
      kayitlar.forEach((e) => { if ((e.ds === ds && e.kayit === id) || bagli(e, d)) ekle(e); }); return;
    }
    const kume = new Set(SAYFA[p[0]] || IS); const sube = document.querySelector('.sube-mode') ? new Set([String(DB.ME.birim)]) : null;
    kayitlar.forEach((e) => { if (kume.has(e.ds) && (!sube || bagli(e, sube))) ekle(e); });
  });

  /* ---------------- Uyarı ve yenileme ---------------- */
  const kapat = () => { if (bildirim && bildirim.isConnected) bildirim._kapat(); bildirim = null; };
  function goster() {
    if (!bekleyen.size || !document.getElementById('app')) return; const acik = bildirim && bildirim.isConnected && !bildirim._git;
    if (bekleyen.size === gorulen) return; // aynı veri için ikinci kez uyarmaz (kapatıldıysa da)
    if (acik) kapat(); gorulen = bekleyen.size; const n = bekleyen.has('*') ? 0 : bekleyen.size;
    bildirim = UI.toast(`Çalıştığınız sayfada yeni veriler var${n ? ` (${fmtInt(n)} kayıt)` : ''}, sayfayı <button type="button" class="t-l">yenileyin</button>.`, { type: 'warn', kalici: true, action: 'Yenile', onAction: YN.yenile });
    bildirim.classList.add('yeni-veri'); bildirim.querySelector('.t-l').onclick = () => { kapat(); YN.yenile(); };
  }
  // Doldurulan pencere veya düzenlenen kart varsa yenilemeden önce sorulur
  const yarim = () => UI.layers.some((l) => l.el && l.el.querySelector('input:not([disabled]), textarea:not([disabled]), select:not([disabled])')) || !!document.querySelector('.editbar .btn-primary');
  YN.yenile = async () => {
    if (yarim() && !(await UI.confirmBox('Sayfayı Yenile', 'Kaydetmediğiniz bir düzenleme açık. Yenilerseniz bu düzenleme kaybolur.', 'Yenile', true))) { gorulen = 0; return; }
    try { await DB.disKontrol(); } catch (e) { console.error(e); }
    const g = APP.grid && APP.grid(); const s = g && g.snapshot ? { d: g.snapshot(), sayfa: g.state.page, gor: g.state.view, sec: [...g.state.sel] } : null;
    const y = window.scrollY; APP.rerender(); const g2 = APP.grid && APP.grid();
    if (s && g2 && g2.apply) { g2.apply(s.d); g2.state.page = s.sayfa; g2.state.view = s.gor; const var0 = new Set(g2.kimlikler()); s.sec.forEach((k) => { if (var0.has(k)) g2.state.sel.add(k); }); g2.refresh(); window.scrollTo(0, y); }
    UI.toast('Sayfa güncellendi');
  };
  // Sayfa baştan çizildiğinde zaten günceldir
  YN.cizildi = () => { bekleyen.clear(); gorulen = 0; kapat(); };
  YN.bekleyen = () => bekleyen.size;
  YN.kontrol = async () => { sonKontrol = Date.now(); if (!document.getElementById('app')) return 0; try { await DB.disKontrol(); } catch (e) { console.error(e); } goster(); return bekleyen.size; };
  YN.ayarla = (dk) => { LS.set('yeniVeriDk', dk); sonKontrol = Date.now(); };
  setInterval(() => { if (Date.now() - sonKontrol >= YN.dk() * 60000) YN.kontrol(); }, 10000);
  // Başka sekmeden dönünce beklemeden haber verilir
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - aciklik > 1000) { aciklik = Date.now(); if (bekleyen.size) goster(); } });
})();
