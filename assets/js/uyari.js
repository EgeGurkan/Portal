/* =========================================================
   E-posta uyarıları: statüsü değişen kayıtlar ve bekleyen onaylar
   - Her veri değişikliğinden sonra (db:change) kaydın eski ve yeni statüsü karşılaştırılır.
   - Onay sırası bir kişiye geçtiyse o kişiye "onayınızı bekliyor", ilgili diğer kişilere "statü değişti" maili hazırlanır.
   - Kısa bir bekleme süresi vardır: bu sürede geri alınan değişiklik için mail çıkmaz, aynı kişiye tek mail gider.
   - Gönderim Otomatik Raporlama'daki e-posta servisiyle yapılır; servis tanımlı değilse mailler kutuda hazır bekler.
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, fmtDate, fmtInt, badge, toast, modal, norm } = UI;
  const LS = DB.LS; const UY = window.UYARI = {};
  const TODAY = () => DB.iso(DB.TODAY); const ME = DB.ME;

  /* ---------------- Ayarlar ---------------- */
  const DEF = { acik: true, onay: true, durum: true, kendim: false, gecikme: 30, hatirlat: 3, ds: {} };
  const cfg = () => { const c = LS.get('uyari.mail', {}) || {}; return { ...DEF, ...c, ds: { ...(c.ds || {}) } }; };
  UY.cfg = cfg;
  const svcVar = () => !!(LS.get('rapor.mail', {}) || {}).url;
  // Örnek alan adları (.example) gerçek kutu değildir; bu adreslere servisle gönderim denenmez
  const mailOk = (a) => /^[^@\s,;<>"]+@[^@\s,;<>"]+\.[^@\s,;<>"]{2,}$/.test(String(a || '')) && !/\.example$/i.test(a);

  /* ---------------- Hangi kayıt, kimi ilgilendirir ---------------- */
  const kisi = (ad) => DB.grup('kullanicilar', 'ad', ad).find((u) => u.aktif !== 'Pasif') || null;
  const kisiler = (adlar) => [...new Set(adlar.filter(Boolean))].map(kisi).filter(Boolean);
  const amir = (u) => (u && u.amirSicil ? DB.get('kullanicilar', u.amirSicil) : null);
  const muhasebe = () => DB.kullanicilar.filter((u) => u.aktif !== 'Pasif' && u.tip !== 'Şube' && /muhasebe|finans/.test(norm(`${u.ekip || ''} ${u.unvan || ''}`)));
  const SPEC = {
    projeler: { ad: 'Proje', cok: 'Projeler', ic: 'crane', f: 'statu', no: (r) => r.kod, t: (r) => r.ad, route: (r) => `#/r/proje/${r.kod}`, ilgili: (r) => kisiler([r.mimar, r.insaatMuh, r.makinaMuh, r.elektrikMuh, r.tekniker]) },
    satinAlma: { ad: 'Satın alma formu', cok: 'Satın Alma Formları', ic: 'cart', f: 'durum', no: (r) => r.talNo, t: (r) => r.konu, route: (r) => `#/r/sa/${r.talNo}`, ilgili: (r) => kisiler([r.talepEden]), onay: (r) => (r.phase === 'Onay' ? kisiler([r.onayci]) : []), sahibi: (r) => r.talepEden },
    faturalar: { ad: 'Fatura', cok: 'Faturalar', ic: 'receipt', f: 'durum', no: (r) => r.no, t: (r) => `${r.firma} · ${UI.fmtMoney(r.toplam)}`, route: () => '#/m/insaat/aksiyon-bekleyen-faturalarim', ilgili: (r) => kisiler([r.sorumlu]), sahibi: (r) => r.sorumlu,
      onay: (r) => { const s = PAGES.faStep(r); if (s === 0) return r.durum === 'Aksiyon Bekliyor' ? kisiler([r.sorumlu]) : []; if (s === 1) return r.atanan ? kisiler([r.atanan]) : muhasebe(); return s === 2 ? kisiler([PAGES.faMY(r)]) : []; } },
    gorevler: { ad: 'Görev', cok: 'Görevler', ic: 'clipboard', f: 'statu', no: (r) => r.gorevNo, t: (r) => [r.konu, r.servis].filter(Boolean).join(' · '), route: (r) => `#/r/gorev/${r.gorevNo}`, ilgili: (r) => kisiler([r.isEmriSahibi, r.talepEden]), onay: (r) => (r.statu === 'Görev Onayda' ? kisiler([r.isEmriSahibi]) : []), sahibi: (r) => r.isEmriSahibi },
    isEmirleri: { ad: 'İş emri', cok: 'İş Emirleri', ic: 'send', f: 'durum', yeni: true, no: (r) => r.isEmriNo, t: (r) => [r.konu, r.sube].filter(Boolean).join(' · '), route: () => '#/m/talep/acik-is-emirlerim', ilgili: (r) => kisiler([r.isEmriSahibi]) },
    talepler: { ad: 'Talep', cok: 'Talepler', ic: 'inbox', f: 'durum', no: (r) => r.talepNo, t: (r) => [r.konu, r.sube].filter(Boolean).join(' · '), route: () => '#/taleplerim', ilgili: (r) => kisiler([r.talepEden]) },
    yetkiTalepleri: { ad: 'Yetki talebi', cok: 'Yetki Talepleri', ic: 'key', f: 'durum', no: (r) => r.id, t: (r) => `${r.ad} · ${((window.YETKI && YETKI.AREA[r.alan]) || { l: r.alan }).l}`, route: () => '#/yetkiler', ilgili: (r) => [DB.get('kullanicilar', r.sicil)].filter(Boolean), sahibi: (r) => r.ad,
      onay: (r) => { if (r.durum !== 'Bekliyor') return []; let a = amir(DB.get('kullanicilar', r.sicil)); const gor = new Set(); while (a && !DB.YONETICI_ROLLER.includes(a.rol)) { if (gor.has(a.sicil)) { a = null; break; } gor.add(a.sicil); a = amir(a); } return a ? [a] : DB.kullanicilar.filter((u) => u.rol === 'Müdür Yardımcısı' && u.aktif !== 'Pasif'); } },
  };
  UY.SPEC = SPEC;
  const dsAcik = (c, ds) => c.ds[ds] !== false;

  /* ---------------- Değişiklikleri topla ---------------- */
  const TAB = Math.random().toString(36).slice(2); const BK = 'uyari.bekle';
  let bekle = []; let timer = null, kayT = 0;
  const kaydet = () => { const diger = LS.get(BK, []).filter((x) => x.tab !== TAB); const l = diger.concat(bekle); if (l.length) LS.set(BK, l); else LS.del(BK); };
  UY.bekleyen = () => bekle.slice();
  window.addEventListener('db:change', (e) => {
    const { ds, id, tur, prev, kaynak } = e.detail || {}; const s = SPEC[ds]; if (!s) return;
    const c = cfg(); if (!c.acik || !dsAcik(c, ds) || kaynak === 'Excel' || kaynak === 'Otomasyon') return;
    const r = DB.get(ds, id); if (!r) { bekle = bekle.filter((x) => !(x.ds === ds && x.id === id)); kaydet(); return; }
    const yeniKayit = tur === 'a'; if (yeniKayit && ((!s.onay && !s.yeni) || kaynak === 'Geri Al')) return;
    // Statü aynı kalsa da onay sırası başka kişiye geçmiş olabilir (fatura, satın alma)
    if (!yeniKayit && !(s.f in prev) && !['onayci', 'atanan', 'sorumlu', 'sorumluMudurYrd', 'isEmriSahibi', 'phase'].some((k) => k in prev)) return;
    if (!bekle.some((x) => x.ds === ds && x.id === id)) {
      const eski = yeniKayit ? null : { ...r, ...prev }; let onayEski = []; try { onayEski = eski && s.onay ? s.onay(eski).map((u) => String(u.sicil)) : []; } catch (x) { onayEski = []; }
      let sahipEski = ''; try { sahipEski = eski ? s.ilgili(eski).map((u) => String(u.sicil)).join() : ''; } catch (x) { sahipEski = ''; }
      bekle.push({ tab: TAB, ds, id, yeni: yeniKayit, eski: eski ? String(eski[s.f] || '') : '', onayEski, sahipEski, kim: ME.ad, sicil: String(ME.sicil), zaman: Date.now() });
    }
    const simdi = Date.now(); bekle.forEach((x) => { x.canli = simdi; }); // bu sekme hâlâ bekletiyor
    clearTimeout(kayT); kayT = setTimeout(kaydet, 200); clearTimeout(timer); timer = setTimeout(() => UY.isle(), Math.max(5, Number(c.gecikme) || 30) * 1000);
  });

  // Bekleyen değişikliklerden kişi başına tek mail üretir
  function hazirla(list) {
    const c = cfg(); const kutu = new Map();
    const ekle = (u, x) => { if (!u || u.mailUyari === 'Kapalı') return; const k = String(u.sicil); if (!kutu.has(k)) kutu.set(k, { u, l: [] }); kutu.get(k).l.push(x); };
    list.forEach((x) => {
      const s = SPEC[x.ds]; const r = s && DB.get(x.ds, x.id); if (!r) return; const durum = String(r[s.f] || '');
      const on = s.onay ? s.onay(r) : []; const onK = new Set();
      if (c.onay) on.forEach((u) => { if (x.onayEski.includes(String(u.sicil)) && durum === x.eski) return; if (!c.kendim && String(u.sicil) === x.sicil) return; onK.add(String(u.sicil)); ekle(u, { tip: 'onay', ds: x.ds, r, durum, eski: x.eski, kim: x.kim }); });
      if (!c.durum) return;
      const il = s.ilgili(r); const degisti = durum !== x.eski || (s.yeni && il.map((u) => String(u.sicil)).join() !== x.sahipEski);
      if (x.yeni ? !s.yeni : !degisti) return;
      il.forEach((u) => { const k = String(u.sicil); if (onK.has(k) || (!c.kendim && k === x.sicil)) return; ekle(u, { tip: s.yeni && (x.yeni || durum === x.eski) ? 'atama' : 'durum', ds: x.ds, r, durum, eski: x.eski, kim: x.kim }); });
    });
    return [...kutu.values()].map(({ u, l }) => mailYap(u, l));
  }
  const url = (ds, r) => (/^https?:/.test(location.protocol) ? `${location.origin}${location.pathname}${SPEC[ds].route(r)}` : '');
  const cumle = (x) => { const s = SPEC[x.ds]; return x.tip === 'onay' ? `${s.ad} ${s.no(x.r)} işleminizi bekliyor` : x.tip === 'atama' ? `${s.ad} ${s.no(x.r)} size atandı` : `${s.ad} ${s.no(x.r)}: ${x.durum}`; };
  function mailYap(u, l, hatirlat) {
    const on = l.filter((x) => x.tip === 'onay').length; const kalan = l.length - on;
    const konu = `[İşleyiş Portal] ${hatirlat ? 'Hatırlatma: ' : ''}${l.length === 1 ? cumle(l[0]) : [on && `${on} kayıt işleminizi bekliyor`, kalan && `${kalan} kayıtta değişiklik var`].filter(Boolean).join(', ')}`;
    const ad = String(u.ad).split(' ')[0]; const giris = hatirlat ? 'Aşağıdaki kayıtlar bir süredir işleminizi bekliyor.' : on && kalan ? 'Bekleyen onaylarınız ve ilgili olduğunuz kayıtlardaki değişiklikler aşağıda.' : on ? 'Aşağıdaki kayıtlar sizin işleminizi bekliyor.' : 'İlgili olduğunuz kayıtlarda değişiklik oldu.';
    const sat = (x) => { const s = SPEC[x.ds]; return { s, no: s.no(x.r), t: s.t(x.r), d: x.eski && x.eski !== x.durum ? `${x.eski} → ${x.durum}` : x.durum, a: url(x.ds, x.r) }; };
    const metin = `Merhaba ${ad},\n\n${giris}\n\n${l.map((x) => { const v = sat(x); return `• ${v.s.ad} ${v.no} · ${v.t}\n  Durum: ${v.d}${x.kim ? `\n  İşlemi yapan: ${x.kim}` : ''}${v.a ? `\n  ${v.a}` : ''}`; }).join('\n\n')}\n\nBu mail İşleyiş Portal tarafından otomatik hazırlandı. Uyarıları portaldaki E-posta Uyarıları sayfasından kapatabilirsiniz.`;
    const R = { onay: ['#b45309', '#fff4e0', 'İşleminizi bekliyor'], atama: ['#1d4ed8', '#e8f0ff', 'Size atandı'], durum: ['#0f766e', '#e3f6f3', 'Statü değişti'] };
    const html = `<div style="margin:0;padding:24px 12px;background:#eef1f6;font-family:Segoe UI,Arial,sans-serif;color:#1b2333"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:16px;border-collapse:separate;overflow:hidden"><tr><td style="background:#1d3a72;padding:20px 24px;color:#ffffff;font-size:17px;font-weight:700">İşleyiş Portal</td></tr><tr><td style="padding:22px 24px 6px;font-size:15px;line-height:1.55">Merhaba ${esc(ad)},<br>${esc(giris)}</td></tr>${l.map((x) => { const v = sat(x); const [c1, c2, e] = R[x.tip]; return `<tr><td style="padding:8px 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e1e6ef;border-radius:12px;border-collapse:separate"><tr><td style="padding:14px 16px;font-size:14px;line-height:1.5"><span style="display:inline-block;padding:2px 10px;border-radius:99px;background:${c2};color:${c1};font-size:12px;font-weight:700">${e}</span><br><b style="font-size:15px">${esc(v.s.ad)} ${esc(v.no)}</b><br>${esc(v.t)}<br><span style="color:#5b6577">Durum: <b style="color:#1b2333">${esc(v.d)}</b>${x.kim ? ` · İşlemi yapan: ${esc(x.kim)}` : ''}</span>${v.a ? `<br><a href="${esc(v.a)}" style="display:inline-block;margin-top:10px;padding:8px 16px;border-radius:99px;background:#1d3a72;color:#ffffff;text-decoration:none;font-weight:600;font-size:13px">Kaydı Aç</a>` : ''}</td></tr></table></td></tr>`; }).join('')}<tr><td style="padding:14px 24px 22px;font-size:12px;color:#7a8396;line-height:1.5">Bu mail otomatik hazırlandı. Uyarıları portaldaki E-posta Uyarıları sayfasından kapatabilirsiniz.</td></tr></table></div>`;
    return { id: `M${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, sicil: String(u.sicil), ad: u.ad, kime: u.eposta || '', konu: konu.slice(0, 200), metin, html, n: l.length, tip: on ? 'onay' : 'durum', zaman: new Date().toISOString(), durum: 'Hazır' };
  }
  UY.hazirla = hazirla;

  /* ---------------- Kutu ve gönderim ---------------- */
  const KUTU = 'uyari.kutu'; const kutu = () => LS.get(KUTU, []);
  const kutuYaz = (l) => { let x = l.slice(0, 80); while (x.length && !LS.trySet(KUTU, x)) x = x.slice(0, Math.floor(x.length / 2)); if (!x.length) LS.del(KUTU); APP.refreshNav && APP.refreshNav(); };
  UY.kutu = kutu; UY.hazirSay = () => kutu().filter((x) => x.durum !== 'Gönderildi').length;
  const guncelle = (id, p) => kutuYaz(kutu().map((x) => (x.id === id ? { ...x, ...p } : x)));
  async function yolla(m) {
    if (!mailOk(m.kime)) { guncelle(m.id, { durum: 'Hazır', not: m.kime ? 'Örnek adres: servisle gönderilmez' : 'Kişinin e-posta adresi yok' }); return false; }
    try { const s = await RAPOR.sendMail(m.kime, m.konu, m.metin, undefined, undefined, m.html); guncelle(m.id, { durum: 'Gönderildi', not: /doğrulanamadı|okunamadı/.test(s) ? 'Yanıt doğrulanamadı' : '', gitti: new Date().toISOString() }); return true; } catch (e) { guncelle(m.id, { durum: 'Hata', not: String(e.message || e).slice(0, 160) }); return false; }
  }
  async function dagit(ms, sessiz) {
    if (!ms.length) return { n: 0, ok: 0 };
    kutuYaz(ms.concat(kutu())); let ok = 0;
    if (svcVar()) for (const m of ms) if (await yolla(m)) ok++;
    if (sessiz) return { n: ms.length, ok };
    if (ok) toast(`${ok} kişiye e-posta uyarısı gönderildi`, { action: 'Göster', onAction: () => { location.hash = '#/uyarilar'; } });
    else if (!sessionStorage.getItem('ip.uyToast')) { sessionStorage.setItem('ip.uyToast', '1'); toast(`${ms.length} kişi için e-posta uyarısı hazırlandı`, { action: 'Göster', onAction: () => { location.hash = '#/uyarilar'; } }); }
    if (location.hash.startsWith('#/uyarilar') && !UI.layers.length) APP.rerender();
    return { n: ms.length, ok };
  }
  UY.isle = async () => { clearTimeout(timer); const l = bekle; bekle = []; kaydet(); return cfg().acik ? dagit(hazirla(l)) : { n: 0, ok: 0 }; };

  /* ---------------- Bekleyen onaylar ve hatırlatma ---------------- */
  const beri = (ds, r) => { const f = SPEC[ds].f; const h = DB.degisiklikler.find((d) => d.ds === ds && d.kayit === String(r[DB.KEYS[ds]]) && (d.alan === f || d.alan === '(kayıt)')); return h ? h.zaman.slice(0, 10) : String(r.tarih || TODAY()).slice(0, 10); };
  // Oturumdaki kişinin sahibi olduğu (yöneticide tümü) ve başkasının işlemini bekleyen kayıtlar
  function onaylar(hepsi) {
    const m = new Map();
    Object.entries(SPEC).filter(([, s]) => s.onay).forEach(([ds, s]) => (DB[ds] || []).forEach((r) => {
      if (!hepsi && s.sahibi && s.sahibi(r) !== ME.ad) return; let on = []; try { on = s.onay(r); } catch (e) { on = []; } if (!on.length || on.length > 6) return;
      on.forEach((u) => { if (String(u.sicil) === String(ME.sicil)) return; if (!m.has(u.sicil)) m.set(u.sicil, { u, l: [] }); m.get(u.sicil).l.push({ tip: 'onay', ds, r, durum: String(r[s.f]), eski: '', kim: '', gun: Math.max(0, UI.daysBetween(beri(ds, r), TODAY())) }); });
    }));
    return [...m.values()].map((x) => ({ ...x, l: x.l.sort((a, b) => b.gun - a.gun) })).sort((a, b) => b.l.length - a.l.length);
  }
  UY.onaylar = onaylar;
  UY.hatirlat = (sicil, hepsi) => { const x = onaylar(hepsi).find((y) => String(y.u.sicil) === String(sicil)); return x ? dagit([mailYap(x.u, x.l.slice(0, 20), true)], true) : Promise.resolve({ n: 0, ok: 0 }); };
  // Günlük otomatik hatırlatma: yalnızca servis tanımlıyken, kendi kayıtları için, seçilen gün sayısını aşanlara
  function gunluk() {
    const c = cfg(); if (!c.acik || !c.onay || !(c.hatirlat > 0) || !svcVar() || APP.isSubeUser() || LS.get('uyari.hatGun', '') === TODAY()) return; LS.set('uyari.hatGun', TODAY());
    const son = LS.get('uyari.hat', {}); const ms = [];
    onaylar(false).forEach((x) => { if (x.u.mailUyari === 'Kapalı' || !mailOk(x.u.eposta)) return; const l = x.l.filter((y) => { const k = `${y.ds}:${SPEC[y.ds].no(y.r)}`; return y.gun >= c.hatirlat && (!son[k] || UI.daysBetween(son[k], TODAY()) >= c.hatirlat); }).slice(0, 20); if (!l.length) return; l.forEach((y) => { son[`${y.ds}:${SPEC[y.ds].no(y.r)}`] = TODAY(); }); ms.push(mailYap(x.u, l, true)); });
    LS.set('uyari.hat', Object.fromEntries(Object.entries(son).slice(-400))); if (ms.length) dagit(ms);
  }
  // Açılışta: kapanan sekmeden kalan bekleyenler işlenir
  UY.basla = () => { const omur = Math.max(120000, (Number(cfg().gecikme) || 30) * 1000 + 60000); const eski = LS.get(BK, []).filter((x) => x.tab !== TAB && Date.now() - (x.canli || x.zaman) > omur); if (eski.length) { LS.set(BK, LS.get(BK, []).filter((x) => !eski.some((y) => y.tab === x.tab && y.ds === x.ds && y.id === x.id))); if (cfg().acik) dagit(hazirla(eski)); } gunluk(); };

  /* ---------------- Sayfa ---------------- */
  UY.renderPage = (root) => {
    const c = cfg(); const ks = kutu(); const yon = APP.isYonetici(); const on = onaylar(yon); const u = DB.get('kullanicilar', ME.sicil); const svc = svcVar();
    const say = (d) => ks.filter((x) => x.durum === d).length; const T = { Gönderildi: 'success', Hazır: 'warning', Hata: 'danger' };
    const sw = (k, on0, t, d, attr = '') => `<label class="uy-sw"><span><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span><span class="switch"><input type="checkbox" data-uy="${k}" ${attr} ${on0 ? 'checked' : ''}><span></span></span></label>`;
    root.innerHTML = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'E-posta Uyarıları' }])}
      <div class="page-head"><div><h1>E-posta Uyarıları <span class="badge violet plain">Yeni</span></h1><div class="sub">Statüsü değişen kayıtlar ilgili kişilere, onay bekleyen kayıtlar işlemi yapacak kişiye e-postayla bildirilir.</div></div></div>
      ${!c.acik ? `<div class="notice warning" style="margin-bottom:14px">${icon('info', 'sm')}<span>E-posta uyarıları kapalı. Sağdaki ayarlardan açabilirsiniz.</span></div>` : svc ? '' : `<div class="notice warning" style="margin-bottom:14px">${icon('info', 'sm')}<span>E-posta servisi tanımlı değil. Uyarılar aşağıda hazırlanır; kendi e-posta programınızla açıp gönderebilir veya <a href="#/raporlar">Otomatik Raporlama</a> sayfasından servisi tanımlayıp otomatik göndertebilirsiniz.</span></div>`}
      <div class="grid g-4" style="margin-bottom:16px">${PAGES.kpi('Gönderilen', fmtInt(say('Gönderildi')), { ic: 'send', tone: 'success' })}${PAGES.kpi('Gönderilmeyi bekleyen', fmtInt(say('Hazır')), { ic: 'mail', tone: 'warning' })}${PAGES.kpi('Gönderilemeyen', fmtInt(say('Hata')), { ic: 'alert', tone: say('Hata') ? 'danger' : '' })}${PAGES.kpi(yon ? 'İşlem bekleyen kayıt' : 'Kayıtlarımdan işlem bekleyen', fmtInt(on.reduce((s, x) => s + x.l.length, 0)), { ic: 'clock', foot: `${fmtInt(on.length)} kişide` })}</div>
      <div class="grid g-main"><div class="stack">
        <div class="card"><div class="card-head"><h3>${icon('mail')} Uyarı kutusu <span class="count-pill">${ks.length}</span></h3><div class="actions">${svc && ks.some((x) => x.durum !== 'Gönderildi' && mailOk(x.kime)) ? `<button class="btn btn-sm btn-primary" data-a="hepsi">${icon('send', 'sm')}Tümünü Gönder</button>` : ''}${ks.length ? `<button class="btn btn-sm btn-ghost" data-a="temizle">${icon('trash', 'sm')}Temizle</button>` : ''}</div></div><div class="card-body flush">${ks.length ? `<ul class="list-plain uy-list">${ks.map((m) => `<li data-id="${esc(m.id)}"><span class="li-ic">${icon(m.tip === 'onay' ? 'checkCircle' : 'refresh', 'sm')}</span><div class="li-t"><button type="button" class="uy-konu" data-a="gor">${esc(m.konu.replace('[İşleyiş Portal] ', ''))}</button> <span class="badge ${T[m.durum] || ''} plain">${esc(m.durum)}</span><small>${esc(m.ad)}${m.kime ? ` · ${esc(m.kime)}` : ''} · ${new Date(m.zaman).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${m.not ? ` · ${esc(m.not)}` : ''}</small></div><div class="uy-act">${m.durum !== 'Gönderildi' ? (svc && mailOk(m.kime) ? `<button class="btn btn-sm" data-a="yolla">${icon('send', 'sm')}Gönder</button>` : `<button class="btn btn-sm" data-a="mailto">${icon('mail', 'sm')}E-postada Aç</button>`) : ''}<button class="icon-btn sm" data-a="sil" title="Listeden kaldır" aria-label="Listeden kaldır">${icon('x', 'sm')}</button></div></li>`).join('')}</ul>` : `<div class="empty"><div class="ill">${icon('mail', 'lg')}</div><b>Henüz uyarı yok</b>Bir kaydın statüsü değiştiğinde veya onay sırası birine geçtiğinde mail burada görünür.</div>`}</div></div>
        <div class="card"><div class="card-head"><h3>${icon('clock')} İşlem bekleyen kayıtlar</h3></div><div class="card-body flush">${on.length ? `<ul class="list-plain uy-list">${on.slice(0, 30).map((x) => `<li data-sicil="${esc(x.u.sicil)}"><span class="avatar sm">${esc(UI.initials(x.u.ad))}</span><div class="li-t"><b>${esc(x.u.ad)}</b> <span class="badge warning plain">${fmtInt(x.l.length)} kayıt</span><small>En eskisi ${fmtInt(x.l[0].gun)} gündür bekliyor: ${esc(SPEC[x.l[0].ds].ad)} ${esc(SPEC[x.l[0].ds].no(x.l[0].r))}</small></div><div class="uy-act"><button class="btn btn-sm" data-a="hat">${icon('bell', 'sm')}Hatırlat</button></div></li>`).join('')}</ul>` : `<div class="empty"><b>Bekleyen işlem yok</b></div>`}</div></div>
      </div><div class="stack">
        <div class="card"><div class="card-head"><h3>${icon('sliders')} Uyarı ayarları</h3></div><div class="card-body uy-ayar">
          ${sw('acik', c.acik, 'E-posta uyarıları', 'Bu tarayıcıda yaptığınız değişiklikler için')}
          ${sw('onay', c.onay, 'Bekleyen onay', 'Sırası gelen kişiye bildirilir')}
          ${sw('durum', c.durum, 'Statü değişikliği', 'Kaydın sorumlularına bildirilir')}
          ${sw('kendim', c.kendim, 'Kendi işlemlerim bana da gelsin', '')}
          <div class="uy-bas">Kayıt türleri</div>${Object.entries(SPEC).map(([ds, s]) => sw('ds', dsAcik(c, ds), s.cok, '', `data-ds="${ds}"`)).join('')}
          <div class="uy-bas">Zamanlama</div>
          <div class="field"><label for="uy_g">Gönderim beklemesi</label><select class="select" id="uy_g" data-uy="gecikme">${[[10, '10 saniye'], [30, '30 saniye'], [120, '2 dakika'], [600, '10 dakika']].map(([v, l]) => `<option value="${v}" ${v === Number(c.gecikme) ? 'selected' : ''}>${l}</option>`).join('')}</select><small class="muted">Bu sürede geri alınan değişiklik için mail çıkmaz; aynı kişiye tek mail gider.</small></div>
          <div class="field"><label for="uy_h">Bekleyen onay hatırlatması</label><select class="select" id="uy_h" data-uy="hatirlat">${[[0, 'Kapalı'], [1, 'Her gün'], [3, '3 günde bir'], [7, 'Haftada bir']].map(([v, l]) => `<option value="${v}" ${v === Number(c.hatirlat) ? 'selected' : ''}>${l}</option>`).join('')}</select><small class="muted">Servis tanımlıysa kendi kayıtlarınız için otomatik gönderilir.</small></div>
          ${u ? `<div class="uy-bas">Bana gelen uyarılar</div>${sw('ben', u.mailUyari !== 'Kapalı', 'Bana e-posta gelsin', u.eposta ? esc(u.eposta) : 'E-posta adresiniz tanımlı değil')}` : ''}
        </div></div>
        <div class="card"><div class="card-head"><h3>Kime ne gider?</h3></div><div class="card-body"><ul class="checklist">${['Satın alma formu: onaycıya onay, talep edene statü bilgisi.', 'Fatura: sırasıyla sorumlu, muhasebe ve müdür yardımcısı.', 'Görev: onaya gelince iş emri sahibi.', 'Proje: mimar, mühendisler ve tekniker.', 'Talep ve yetki talebi: talebi açan kişi; yetki onayı yöneticiye.', 'Excel ile toplu yükleme ve otomasyonlar mail üretmez.'].map((x) => `<li class="ok">${icon('checkCircle', 'sm')}${x}</li>`).join('')}</ul></div></div>
      </div></div>`;
    root.addEventListener('change', (e) => {
      const i = e.target.closest('[data-uy]'); if (!i) return; const k = i.dataset.uy; const v = i.type === 'checkbox' ? i.checked : Number(i.value);
      if (k === 'ben') { DB.update('kullanicilar', ME.sicil, { mailUyari: v ? 'Açık' : 'Kapalı' }); toast(v ? 'E-posta uyarıları size de gönderilecek' : 'Size e-posta uyarısı gönderilmeyecek'); return; }
      const n = cfg(); if (k === 'ds') n.ds[i.dataset.ds] = v; else n[k] = v; LS.set('uyari.mail', n); toast('Uyarı ayarı kaydedildi'); if (k === 'acik') APP.rerender();
    });
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; const li = b.closest('li'); const m = li && li.dataset.id ? kutu().find((x) => x.id === li.dataset.id) : null;
      if (a === 'gor' && m) onizle(m);
      if (a === 'mailto' && m) mailto(m);
      if (a === 'yolla' && m) { b.disabled = true; const ok = await yolla(m); toast(ok ? 'E-posta gönderildi' : 'E-posta gönderilemedi', { type: ok ? '' : 'error' }); APP.rerender(); }
      if (a === 'sil' && m) { kutuYaz(kutu().filter((x) => x.id !== m.id)); APP.rerender(); }
      if (a === 'hepsi') { b.disabled = true; let n = 0; for (const x of kutu().filter((y) => y.durum !== 'Gönderildi' && mailOk(y.kime))) if (await yolla(x)) n++; toast(`${n} e-posta gönderildi`); APP.rerender(); }
      if (a === 'temizle' && (await UI.confirmBox('Uyarı Kutusunu Temizle', 'Listedeki tüm uyarılar kaldırılacak. Gönderilmiş mailler etkilenmez.', 'Temizle', true))) { kutuYaz([]); APP.rerender(); }
      if (a === 'hat') { b.disabled = true; const r = await UY.hatirlat(li.dataset.sicil, yon); toast(r.ok ? 'Hatırlatma gönderildi' : r.n ? 'Hatırlatma hazırlandı, uyarı kutusunda' : 'Bekleyen kayıt kalmamış', { type: r.n ? '' : 'warn' }); APP.rerender(); }
    });
  };
  const mailto = (m) => UI.mailAc({ to: m.kime, konu: m.konu, govde: m.metin });
  function onizle(m) {
    const foot = document.createElement('div'); foot.style.display = 'contents'; foot.innerHTML = `<button class="btn" data-close>Kapat</button><button class="btn" data-k>${icon('copy', 'sm')}Metni Kopyala</button>${m.durum !== 'Gönderildi' ? `<button class="btn btn-primary" data-m>${icon('mail', 'sm')}E-postada Aç</button>` : ''}`;
    const l = modal({ title: 'Mail Önizleme', icon: 'mail', wide: true, body: `<div class="kv one" style="margin-bottom:12px"><div><span>Alıcı</span><span>${esc(m.ad)}${m.kime ? ` · ${esc(m.kime)}` : ''}</span></div><div><span>Konu</span><span>${esc(m.konu)}</span></div></div><div class="uy-onizle">${m.html}</div>`, foot });
    foot.querySelector('[data-k]').onclick = () => UI.copyText(m.metin, 'Mail metni kopyalandı'); const x = foot.querySelector('[data-m]'); if (x) x.onclick = () => { mailto(m); l.close(); };
    l.el.querySelector('.uy-onizle').addEventListener('click', (e) => { if (e.target.closest('a')) { e.preventDefault(); const h = e.target.closest('a').getAttribute('href').split('#')[1]; l.close(); if (h) location.hash = `#${h}`; } });
  }
})();
