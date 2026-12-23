/* =========================================================
   Disiplin bazlı eksik veri kuralları, kart uyarı panelleri,
   yönetici notları (son tarih + sayaç) ve Müdür Yardımcısı eksik veri bildirimi
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, fmtDate, fmtInt, toast, modal, Grid } = UI;
  const K = window.KURAL = {};
  const TODAY = DB.iso(DB.TODAY);
  const LS = DB.LS;

  /* ---------------- Kurallar ---------------- */
  const DIS = { mimar: 'Mimar', insaat: 'İnşaat Mühendisi', mekanik: 'Makine/Mekanik Mühendisi', elektrik: 'Elektrik Mühendisi' };
  const KISA = { Mimar: 'Mimar', 'İnşaat Mühendisi': 'İnşaat', 'Makine/Mekanik Mühendisi': 'Mekanik', 'Elektrik Mühendisi': 'Elektrik' };
  K.KISA = KISA;
  const MISS = (v) => v == null || v === '' || v === 'Veri Yok';
  const ACTIVE = ['Devam Ediyor', 'Proje Tanımlandı', 'Beklemede'];
  const TEKNIK = ['Kapsamlı Tadilat', 'Kısmi Tadilat', 'Revizyon', 'Bakım-Onarım', 'Yeni Yer İnceleme / Değerlendirme'];
  const RULES = {
    subeler: [
      { f: 'reklamlar', l: 'Reklam alanı verisi eksik', d: DIS.mimar, t: (r) => r.tip === 'ŞUBE' && !(r.reklamlar || []).length },
      { f: 'hissedilebilirYuzey', l: 'Hissedilebilir yüzey bilgisi işaretlenmemiş', d: DIS.mimar },
      { f: 'gormeEngelliErisimi', l: 'Görme engelli erişimi bilgisi girilmemiş', d: DIS.mimar },
      { f: 'ortopedikEngelliErisimi', l: 'Ortopedik engelli erişimi bilgisi girilmemiş', d: DIS.mimar },
      { f: 'konsept', l: 'Konsept tipi girilmemiş', d: DIS.mimar, t: (r) => r.tip === 'ŞUBE' && MISS(r.konsept) },
      { f: 'calismaRuhsati', l: 'Çalışma ruhsatı durumu girilmemiş', d: DIS.insaat },
      { f: 'bankamatikOrtopedik', l: 'Bankamatik ortopedik erişim bilgisi girilmemiş', d: DIS.elektrik },
    ],
    binalar: [
      { f: 'katlar', l: 'Kat alanları (m²) girilmemiş', d: DIS.mimar, t: (r) => !(r.katlar || []).length },
      { f: 'onayliProjeyeAykiri', l: 'Onaylı projeye aykırılık bilgisi girilmemiş', d: DIS.mimar },
      { f: 'iskanBelgesi', l: 'İskan belgesi durumu girilmemiş', d: DIS.insaat },
      { f: 'iskanTarihi', l: 'İskan tarihi girilmemiş', d: DIS.insaat, t: (r) => r.iskanBelgesi === 'Evet' && MISS(r.iskanTarihi) },
      { f: 'depremIvme', l: 'Deprem ivme değeri girilmemiş', d: DIS.insaat },
      { f: 'yanginMerdiveni', l: 'Yangın merdiveni bilgisi girilmemiş', d: DIS.mekanik },
    ],
    projeler: [
      { f: 'hizmeteBaslama', l: 'Hizmete başlangıç tarihi girilmemiş', d: DIS.mimar, t: (r) => r.statu === 'Proje Tamamlandı' && MISS(r.hizmeteBaslama) },
      { f: 'etapTarihi', l: 'Etaplı tadilat etap tarihi girilmemiş', d: DIS.mimar, t: (r) => DB.isTadilat(r.tur) && ACTIVE.includes(r.statu) && MISS(r.etapTarihi) },
      { f: 'm2', l: 'Metrekare bilgisi girilmemiş', d: DIS.mimar, t: (r) => (DB.isTadilat(r.tur) || r.tur === 'Yeni Yer İnceleme / Değerlendirme') && r.statu !== 'Proje İptal' && !Number(r.m2) },
      { f: 'gecici', l: 'Geçici kabul tarihi girilmemiş', d: DIS.insaat, t: (r) => r.statu === 'Proje Tamamlandı' && MISS(r.gecici) },
    ],
  };
  RULES.gayrimenkuller = [];
  K.RULES = RULES;
  /* Kural ayarları: yöneticiler kodda tanımlı kuralları geçici olarak pasife alabilir, yeni zorunlu alan kuralı ekleyebilir.
     Ayarlar bu tarayıcıda saklanır ve Ayarlar › Ayarları Dışa Aktar ile diğer kullanıcılara taşınır. */
  const ruleKey = (ds, x) => `${ds}.${x.f}`;
  let CFG = null; const RCACHE = {};
  // cfg.edit: kodda tanımlı kuralların yönetici düzenlemeleri { "ds.alan": { l, d, kf, kop, kv } }
  const cfg = () => CFG || (CFG = Object.assign({ off: [], custom: [], edit: {} }, LS.get('kurallar', {})));
  const saveCfg = (c) => { LS.set('kurallar', c); CFG = null; DB.tazele(); Object.keys(RCACHE).forEach((k) => delete RCACHE[k]); };
  window.addEventListener('ls:external', (e) => { if (e.detail && e.detail.key === 'kurallar') { CFG = null; DB.tazele(); Object.keys(RCACHE).forEach((k) => delete RCACHE[k]); } });
  /* Ek koşul: kural yalnızca kayıttaki başka bir alan belirli bir durumdaysa çalışır (ör. Tip = ŞUBE) */
  const OPS = [['=', 'eşittir'], ['≠', 'eşit değildir'], ['içerir', 'içerir'], ['dolu', 'dolu ise'], ['boş', 'boş ise']];
  K.OPS = OPS;
  const condOk = (x, r) => {
    if (!x || !x.kf) return true; const v = r[x.kf]; const a = UI.norm(String(v == null ? '' : v)); const b = UI.norm(String(x.kv == null ? '' : x.kv));
    if (x.kop === '≠') return a !== b; if (x.kop === 'içerir') return a.includes(b); if (x.kop === 'dolu') return !MISS(v); if (x.kop === 'boş') return MISS(v); return a === b;
  };
  K.condOk = condOk;
  const baseRule = (ds, x) => { const e = cfg().edit[ruleKey(ds, x)]; if (!e) return x; const m = { ...x, l: e.l || x.l, d: e.d || x.d, kf: e.kf || '', kop: e.kop || '=', kv: e.kv == null ? '' : e.kv, edited: true }; m.t = (r) => (x.t ? x.t(r) : MISS(r[x.f])) && condOk(m, r); m.kodKosul = !!x.t; return m; };
  const customRule = (x) => { const m = { f: x.f, l: x.l, d: x.d, kf: x.kf || '', kop: x.kop || '=', kv: x.kv == null ? '' : x.kv, custom: true }; if (m.kf) m.t = (r) => MISS(r[m.f]) && condOk(m, r); return m; };
  function rulesOf(ds) {
    if (RCACHE[ds]) return RCACHE[ds];
    const c = cfg(); const off = new Set(c.off);
    return (RCACHE[ds] = (RULES[ds] || []).filter((x) => !off.has(ruleKey(ds, x))).map((x) => baseRule(ds, x)).concat(c.custom.filter((x) => x.ds === ds && x.aktif !== false).map(customRule)));
  }
  K.rulesOf = rulesOf;
  const NAME = { subeler: (r) => r.ad, binalar: (r) => r.ad, projeler: (r) => r.ad, gayrimenkuller: (r) => r.binaAdi };
  const TUR = { subeler: 'Şube', binalar: 'Bina', projeler: 'Proje', gayrimenkuller: 'Gayrimenkul' };
  const ROUTE = { subeler: (r) => `#/r/sube/${r.kod}`, binalar: (r) => `#/r/bina/${r.id}`, projeler: (r) => `#/r/proje/${r.kod}`, gayrimenkuller: (r) => `#/r/gm/${r.no}` };
  // Kaydın ilgili disiplindeki sorumlusu (yoksa null: o disiplinin tüm personeli görür)
  // Kaydın ilgili disiplindeki sorumlusu: her şubenin her disiplinde bir sorumlusu vardır.
  // Bina → bağlı şubenin sorumlusu; proje → projeye atanan kişi, yoksa projenin şubesinin sorumlusu.
  const SUBE_F = { [DIS.mimar]: 'sorumluMimar', [DIS.insaat]: 'sorumluInsaat', [DIS.mekanik]: 'sorumluMekanik', [DIS.elektrik]: 'sorumluElektrik' };
  const PROJE_F = { [DIS.mimar]: 'mimar', [DIS.insaat]: 'insaatMuh', [DIS.mekanik]: 'makinaMuh', [DIS.elektrik]: 'elektrikMuh' };
  const binaSube = (id, once) => { const l = DB.grup('subeler', 'binaId', id); return (once && l.find((x) => x.tip === 'ŞUBE')) || l[0]; };
  const subeOf = (ds, r) => (ds === 'subeler' ? r : ds === 'binalar' ? binaSube(r.id, true) : DB.get('subeler', r.kullaniciKodu) || binaSube(r.binaId));
  // Şubesi olmayan binalar (tesisler) için aynı ildeki şube kullanılır
  const ilSube = (il) => { const l = DB.grup('subeler', 'il', il); return l.find((x) => x.tip === 'ŞUBE' && !x.anaSube) || l[0]; };
  function sorumlu(ds, r, d) {
    if (ds === 'projeler' && r[PROJE_F[d]]) return r[PROJE_F[d]];
    if (ds === 'gayrimenkuller') { const b = DB.get('binalar', r.binaId); return b ? sorumlu('binalar', b, d) : null; }
    let s = subeOf(ds, r);
    if (!s) { const b = ds === 'binalar' ? r : DB.get('binalar', r.binaId); if (b) s = ilSube(b.il); }
    return (s && s[SUBE_F[d]]) || null;
  }
  function issues(ds, r) { return rulesOf(ds).filter((x) => (x.t ? x.t(r) : MISS(r[x.f]))).map((x) => ({ ...x, sorumlu: sorumlu(ds, r, x.d) })); }
  K.issues = issues;
  // Tüm kayıtlar; disiplin ve kişi filtresi
  function all(f = {}) { return DB.hafiza(`kural|${f.disiplin || ''}|${f.kisi || ''}`, () => hepsi(f)).slice(); }
  function hepsi({ disiplin, kisi }) {
    const out = [];
    Object.keys(RULES).forEach((ds) => DB[ds].forEach((r) => {
      let its = issues(ds, r);
      if (disiplin) its = its.filter((x) => x.d === disiplin);
      if (kisi) its = its.filter((x) => x.sorumlu === kisi);
      if (its.length) out.push({ id: `${ds}:${r[DB.KEYS[ds]]}`, ds, rec: r, tur: TUR[ds], kayit: NAME[ds](r), kod: r[DB.KEYS[ds]], its, n: its.length, alanlar: its.map((x) => x.l).join('; '), sorumlu: [...new Set(its.map((x) => x.sorumlu).filter(Boolean))].join(', '), route: ROUTE[ds](r) });
    }));
    return out;
  }
  K.all = all;
  const mine = () => (DB.ME.disiplin ? all({ disiplin: DB.ME.disiplin, kisi: DB.ME.ad }) : []);
  K.mine = mine;

  /* ---------------- Kart uyarı paneli ---------------- */
  K.panel = (page, ds, id) => {
    const r = DB.get(ds, id); if (!r) return;
    const its = issues(ds, r); const head = page.querySelector('.detail-head'); if (!head) return;
    const my = DB.ME.disiplin;
    const html = its.length
      ? `<div class="warn-panel"><div class="wp-head">${icon('alert', 'sm')}<b>Uyarılar ve Dikkat Çekilmesi Gereken Noktalar</b><span class="badge warning plain">${its.length} eksik</span></div><p class="wp-sum"><b>${esc(NAME[ds](r))}</b> — ${its.map((x) => `${esc(x.l)} (${esc(KISA[x.d])})`).join(', ')}.</p><div class="wp-list">${its.map((x) => `<span class="wp-item ${x.d === my ? 'mine' : ''}" title="Alan kimliği: ${esc(UI.fieldId(x.f))}${x.sorumlu ? ' · Sorumlu: ' + esc(x.sorumlu) : ''}"><i>${esc(KISA[x.d])}</i>${esc(x.l)}${x.sorumlu ? ` · <small>${esc(x.sorumlu)}</small>` : ''}</span>`).join('')}</div></div>`
      : `<div class="warn-panel ok"><div class="wp-head">${icon('checkCircle', 'sm')}<b>Uyarılar ve Dikkat Çekilmesi Gereken Noktalar</b><span class="badge success plain">Eksik veri yok</span></div></div>`;
    head.insertAdjacentHTML('afterend', html);
    // Kaydırırken sabit kalan uyarı kutusunun yüksekliği: kart sekmeleri kutunun altına yerleşir, arkasında kalmaz
    const wp = head.nextElementSibling; if (its.length && wp && window.ResizeObserver) { const ro = new ResizeObserver(() => { if (!wp.isConnected) { ro.disconnect(); return; } page.style.setProperty('--uy-h', `${wp.offsetHeight + 8}px`); }); ro.observe(wp); }
  };

  /* ---------------- Aksiyon ekranı: eksik verilerim ---------------- */
  const C = (key, label, type, extra = {}) => ({ key, label, type, ...extra });
  K.renderPage = (root, params = {}) => {
    const dis = params.d || DB.ME.disiplin || DIS.mimar; const kapsam = params.k || 'benim';
    const not = params.n ? DB.get('notlar', params.n) : null;
    if (not && not.durum === 'Açık' && String(not.aliciSicil) === String(DB.ME.sicil)) DB.update('notlar', not.id, { okundu: TODAY });
    const rows = () => (kapsam === 'benim' && dis === DB.ME.disiplin ? all({ disiplin: dis, kisi: DB.ME.ad }) : all({ disiplin: dis }));
    root.innerHTML = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'Eksik Veri Aksiyon Ekranı' }])}
      ${not ? `<div class="notice warning" style="margin-bottom:14px">${icon('send', 'sm')}<span><b>${esc(not.gonderen)}</b> (${esc(not.gonderenRol)}) imzalı bildirim · ${fmtDate(not.olusturma)}<br>${esc(not.metin)}</span></div>` : ''}
      <div class="page-head"><div><h1>Eksik Veri Aksiyon Ekranı <span class="count-pill num" data-count>…</span></h1><div class="sub">Uzmanlık alanınızı ilgilendiren eksik şube, bina ve proje verileri. Satıra tıklayıp kartta eksik alanı tamamlayın.</div></div>
      <div class="actions"><select class="select" data-d style="width:auto">${Object.values(DIS).map((d) => `<option ${d === dis ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select><div class="seg"><label><input type="radio" name="kap" value="benim" ${kapsam === 'benim' ? 'checked' : ''}><span>Benim sorumluluğum</span></label><label><input type="radio" name="kap" value="tum" ${kapsam === 'tum' ? 'checked' : ''}><span>Tüm kayıtlar</span></label></div></div></div>
      <div data-grid></div>`;
    const go = (d, k) => { location.hash = `#/eksik?d=${encodeURIComponent(d)}&k=${k}${params.n ? '&n=' + encodeURIComponent(params.n) : ''}`; };
    root.querySelector('[data-d]').onchange = (e) => go(e.target.value, kapsam);
    root.querySelectorAll('[name=kap]').forEach((x) => (x.onchange = () => go(dis, x.value)));
    const countEl = root.querySelector('[data-count]');
    const g = Grid(root.querySelector('[data-grid]'), { id: 'eksik', title: `Eksik veriler - ${dis}`, key: 'id', rows, chips: { key: 'tur' }, sort: { key: 'n', dir: 'desc' },
      columns: [C('tur', 'Tür', 'badge'), C('kod', 'Kod'), C('kayit', 'Kayıt', 'strong', { w: 220 }), C('n', 'Eksik', 'int'), C('alanlar', 'Eksik alanlar', null, { w: 420 }), C('sorumlu', 'Sorumlu', 'person')],
      onRow: (r) => { location.hash = r.route; }, onCount: (n) => { countEl.textContent = fmtInt(n); }, emptyText: 'Bu disiplinde eksik veri yok.' });
    APP.setGrid(g);
  };

  /* ---------------- Yönetici notları ---------------- */
  const endOf = (d) => new Date(`${d}T23:59:59`).getTime();
  function kalan(d) {
    if (!Number.isFinite(endOf(d))) return { neg: false, ms: Infinity, txt: 'son tarih yok' };
    const ms = endOf(d) - Date.now(); const neg = ms < 0; let s = Math.abs(Math.floor(ms / 1000));
    const g = Math.floor(s / 86400); s %= 86400; const sa = Math.floor(s / 3600); s %= 3600; const dk = Math.floor(s / 60); const sn = s % 60;
    const txt = `${g ? g + ' g ' : ''}${String(sa).padStart(2, '0')}:${String(dk).padStart(2, '0')}:${String(sn).padStart(2, '0')}`;
    return { neg, ms, txt: neg ? `${txt} gecikti` : `${txt} kaldı` };
  }
  const urgency = (n) => { const ms = endOf(n.sonTarih) - Date.now(); return ms < 0 ? 'late' : ms < 3 * 864e5 ? 'soon' : 'ok'; };
  const myNotes = () => DB.notlar.filter((n) => String(n.aliciSicil) === String(DB.ME.sicil) && n.durum !== 'Tamamlandı').sort((a, b) => (a.sonTarih < b.sonTarih ? -1 : 1));
  K.myNotes = myNotes;
  setInterval(() => document.querySelectorAll('[data-cd]').forEach((el) => { const k = kalan(el.dataset.cd); el.textContent = k.txt; }), 1000);

  function sendDialog(pre = {}) {
    if (!APP.isYonetici()) { toast('Not göndermek için Yönetici, Müdür Yardımcısı, Birim Müdürü veya Bölüm Müdürü rolü gerekir.', { type: 'warn', ms: 6000 }); return; }
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('send', 'sm')}Gönder</button>`;
    const bagli = pre.kayitDs ? DB.get(pre.kayitDs, pre.kayitId) : null;
    const m = modal({ title: 'Not / görev gönder', icon: 'send', body: `${bagli ? `<div class="notice" style="margin-bottom:12px">${icon('pin', 'sm')}<span>Bu not <b>${esc(TUR[pre.kayitDs] || '')} · ${esc((NAME[pre.kayitDs] || ((r) => r[DB.KEYS[pre.kayitDs]]))(bagli))}</b> kartına bağlanır ve kartta en üstte sabit görünür.</span></div>` : ''}<div class="form-grid"><div class="field span-2"><label for="nt_a">Alıcı <span class="req">*</span></label><input class="input" id="nt_a" placeholder="Ad, sicil, rol veya disiplin yazın…" value="${esc(pre.alici || '')}"></div><div class="field span-2"><label for="nt_m">Not / görev <span class="req">*</span></label><textarea class="textarea" id="nt_m" placeholder="örn. Kadıköy şubesinin çalışma ruhsatı bilgisini girin">${esc(pre.metin || '')}</textarea></div><div class="field"><label for="nt_t">Son teslim tarihi <span class="req">*</span></label><input class="input" type="date" id="nt_t" min="${TODAY}" value="${DB.ahead(3)}"></div><div class="field"><span class="label">Öncelik</span><div class="seg">${['Normal', 'Yüksek', 'Acil'].map((x) => `<label><input type="radio" name="nt_o" value="${x}" ${x === 'Normal' ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></div></div>`, foot });
    const pick = UI.combo(m.el.querySelector('#nt_a'), DB.kullanicilar.filter((u) => String(u.sicil) !== String(DB.ME.sicil)).map((u) => ({ value: u.ad, label: u.ad, sub: `${u.sicil} · ${u.rol}${u.disiplin ? ' · ' + u.disiplin : ''}` })));
    foot.querySelector('[data-ok]').onclick = () => {
      const u = DB.kullanicilar.find((x) => x.ad === pick.value()); const metin = m.el.querySelector('#nt_m').value.trim(); const son = m.el.querySelector('#nt_t').value;
      if (!u || metin.length < 3 || !son) { toast('Alıcı, not ve son tarih zorunlu', { type: 'error' }); return; }
      send(u, metin, son, m.el.querySelector('[name=nt_o]:checked').value, bagli ? { kayitDs: pre.kayitDs, kayitId: String(pre.kayitId) } : {}); m.close(); toast(`Not ${esc(u.ad)} kişisine gönderildi`); APP.rerender();
    };
  }
  K.sendDialog = sendDialog;
  // Gönderilmiş notu gönderen kişi veya yönetici düzenler; metin, son tarih ve öncelik değişebilir
  const notIzin = (n) => EKLER.duzen.izin(n.gonderenSicil);
  const notDugme = (n) => (notIzin(n) ? EKLER.duzen.dugme(`data-ndz="${esc(n.id)}"`) : '');
  function notDuzenle(id) {
    const n = DB.get('notlar', id); if (!n || !notIzin(n)) return; const onc = n.oncelik || 'Normal';
    EKLER.duzen.pencere({ baslik: 'Yönetici Notunu Düzenle', metin: n.metin, enAz: 3,
      ek: `<div class="form-grid" style="margin-top:12px"><div class="field"><label for="nd_t">Son teslim tarihi <span class="req">*</span></label><input class="input" type="date" id="nd_t" value="${esc(n.sonTarih || '')}"></div><div class="field"><span class="label">Öncelik</span><div class="seg">${['Normal', 'Yüksek', 'Acil'].map((x) => `<label><input type="radio" name="nd_o" value="${x}" ${x === onc ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></div></div>`,
      kaydet: (v, m) => {
        const g = DB.get('notlar', id); if (!g) { toast('Bu not silinmiş', { type: 'warn' }); return true; }
        const son = m.el.querySelector('#nd_t').value, o = (m.el.querySelector('[name=nd_o]:checked') || {}).value || onc; if (!son) { m.el.querySelector('#nd_t').classList.add('invalid'); toast('Son tarih zorunlu', { type: 'error' }); return false; }
        const d = []; if (son !== g.sonTarih) d.push(`Son tarih: ${fmtDate(g.sonTarih) || 'yok'} → ${fmtDate(son)}`); if (o !== (g.oncelik || 'Normal')) d.push(`Öncelik: ${g.oncelik || 'Normal'} → ${o}`); if (v === g.metin && !d.length) return true;
        if (!DB.update('notlar', id, { metin: v, sonTarih: son, oncelik: o, duzen: EKLER.duzen.ekle(g, v === g.metin ? null : g.metin, d.join(' · ')) })) return false;
        m.close(); APP.undoToast('Not güncellendi', () => APP.rerender()); APP.rerender(); return true;
      } });
  }
  K.notDuzenle = notDuzenle;
  K.send = (...a) => send(...a); // asistan komutu: "X'e şu notu ilet"
  const nextNotId = () => DB.siradaki('notlar', () => `NOT-${DB.notlar.reduce((mx, n) => Math.max(mx, +String(n.id).split('-')[1] || 0), 0) + 1}`);
  function send(u, metin, sonTarih, oncelik = 'Normal', extra = {}) {
    return DB.add('notlar', { id: nextNotId(), gonderenSicil: DB.ME.sicil, gonderen: DB.ME.ad, gonderenRol: DB.ME.rol, aliciSicil: String(u.sicil), alici: u.ad, metin, olusturma: TODAY, sonTarih, oncelik, durum: 'Açık', ...extra });
  }
  K.notifications = () => myNotes().map((n) => ({ id: `not-${n.id}`, tone: urgency(n) === 'ok' ? 'info' : 'danger', ic: n.tur === 'eksik-veri' ? 'alert' : 'send', text: `<b>${esc(n.gonderen)}</b>: ${esc(n.metin.slice(0, 90))}`, sub: `Son tarih ${fmtDate(n.sonTarih)} · ${kalan(n.sonTarih).txt}`, route: n.tur === 'eksik-veri' ? `#/eksik?n=${encodeURIComponent(n.id)}` : '#/?not=1', d: n.sonTarih }));

  /* ---------------- Ana sayfa kartları ---------------- */
  K.home = (root) => {
    const hero = root.querySelector('.hero'); if (!hero) return;
    const ns = myNotes(); const yon = APP.isYonetici();
    const sent = yon ? DB.notlar.filter((n) => String(n.gonderenSicil) === String(DB.ME.sicil)).slice(0, 5) : [];
    let html = '';
    if (ns.length || yon) {
      const hot = ns.some((n) => urgency(n) !== 'ok');
      html += `<div class="card note-card ${hot ? 'hot' : ''}" id="notlar" style="margin-bottom:16px"><div class="card-head"><h3>${icon('send')} Yönetici notları ve son tarihli görevler <span class="count-pill">${ns.length}</span></h3><div class="actions">${yon ? `<button class="btn btn-sm btn-primary" data-nsend>${icon('plus', 'sm')}Not / görev gönder</button>` : ''}</div></div><div class="card-body flush">${ns.length ? `<ul class="list-plain">${ns.map((n) => { const u = urgency(n); return `<li class="note ${u}"><span class="li-ic">${icon(n.tur === 'eksik-veri' ? 'alert' : 'send', 'sm')}</span><div class="li-t"><b>${esc(n.metin)}</b><small>${esc(n.gonderen)} · ${esc(n.gonderenRol || '')} · ${fmtDate(n.olusturma)} · son tarih ${fmtDate(n.sonTarih)}${n.oncelik && n.oncelik !== 'Normal' ? ` · ${esc(n.oncelik)}` : ''}</small>${EKLER.duzen.html(n)}</div><span class="cd ${u}" data-cd="${esc(n.sonTarih)}">${kalan(n.sonTarih).txt}</span>${n.tur === 'eksik-veri' ? `<a class="btn btn-sm" href="#/eksik?n=${encodeURIComponent(n.id)}">Eksikleri aç</a>` : ''}${notDugme(n)}<button class="btn btn-sm btn-ghost" data-ndone="${esc(n.id)}" title="Tamamlandı olarak işaretle">${icon('check', 'sm')}</button></li>`; }).join('')}</ul>` : '<p class="muted" style="margin:0;padding:16px 18px">Size atanmış açık not yok.</p>'}${sent.length ? `<div class="note-sent"><b>Gönderdiklerim</b>${sent.map((n) => `<button type="button" class="tag" data-ndz="${esc(n.id)}" title="${esc(n.metin)}">${esc(n.alici)} · ${fmtDate(n.sonTarih)} · ${esc(n.durum)} ${icon('edit', 'sm')}</button>`).join('')}</div>` : ''}</div></div>`;
    }
    const my = mine();
    if (DB.ME.disiplin && DB.hasData()) {
      const alan = my.reduce((s, x) => s + x.n, 0);
      html += `<a class="card eksik-card" href="#/eksik" style="margin-bottom:16px"><span class="kpi-icon ${my.length ? 'warning' : 'success'}">${icon(my.length ? 'alert' : 'checkCircle')}</span><div><b>${my.length ? `Sorumlu Olduğunuz ${fmtInt(my.length)} Kayıtta ${fmtInt(alan)} Eksik ${esc(KISA[DB.ME.disiplin] || DB.ME.disiplin)} Verisi Var` : 'Disiplininizde Eksik Veri Yok'}</b><small>${my.slice(0, 3).map((x) => `${esc(x.kayit)} — ${esc(x.its[0].l)}`).join(' · ')}</small></div><span class="btn btn-sm">Aksiyon ekranı ${icon('arrowRight', 'sm')}</span></a>`;
    }
    if (!html) return;
    hero.insertAdjacentHTML('afterend', `<div data-kural>${html}</div>`);
    const box = root.querySelector('[data-kural]');
    box.addEventListener('click', (e) => {
      if (e.target.closest('[data-nsend]')) { sendDialog(); return; }
      const dz = e.target.closest('[data-ndz]'); if (dz) { notDuzenle(dz.dataset.ndz); return; }
      const d = e.target.closest('[data-ndone]'); if (d) { DB.update('notlar', d.dataset.ndone, { durum: 'Tamamlandı', tamamlanma: TODAY }); toast('Not tamamlandı olarak işaretlendi'); APP.rerender(); }
    });
  };

  /* ---------------- Müdür Yardımcısı: eksik veri bildirimi ---------------- */
  K.autoHtml = () => (DB.ME.rol === 'Müdür Yardımcısı' ? `<div class="card" style="margin-top:14px;padding:14px;border:1px solid var(--warning)"><div class="row" style="justify-content:space-between;gap:12px;flex-wrap:wrap"><div class="li-t"><b>${icon('send', 'sm')} İlgili Mimar/Mühendislere Eksik Veri Bildirimi Gönder</b><small>Müdür Yardımcısı yetkisi · eksik verisi bulunan tüm sorumlu mimar ve mühendislere sizin imzanızla bildirim gider.</small></div><button class="btn btn-primary" data-mya>${icon('send', 'sm')}Bildirim gönder</button></div><div data-mya-out></div></div>` : '');
  K.notifyMissing = (sonTarih = DB.ahead(7)) => {
    const per = new Map();
    const addFor = (u, x) => { const k = String(u.sicil); if (!per.has(k)) per.set(k, { u, kayit: new Set(), alan: 0 }); const p = per.get(k); p.kayit.add(x.id); p.alan += x.n; };
    Object.values(DIS).forEach((d) => {
      const team = DB.kullanicilar.filter((u) => u.disiplin === d && u.aktif !== 'Pasif');
      all({ disiplin: d }).forEach((x) => x.its.forEach((it) => {
        const targets = it.sorumlu ? team.filter((u) => u.ad === it.sorumlu) : [];
        targets.forEach((u) => addFor(u, { ...x, n: 1 }));
      }));
    });
    let n = 0; const ozet = [];
    per.forEach(({ u, kayit, alan }) => {
      // aynı kişiye açık eksik veri bildirimi varsa güncelle
      const ex = DB.notlar.find((x) => x.tur === 'eksik-veri' && String(x.aliciSicil) === String(u.sicil) && x.durum === 'Açık');
      const metin = `Sorumlu olduğunuz ${kayit.size} kayıtta ${alan} eksik ${KISA[u.disiplin]} verisi bulunuyor. Lütfen ${fmtDate(sonTarih)} tarihine kadar tamamlayın.`;
      if (ex) DB.update('notlar', ex.id, { metin, sonTarih, gonderen: DB.ME.ad, gonderenSicil: DB.ME.sicil, olusturma: TODAY });
      else send(u, metin, sonTarih, 'Yüksek', { tur: 'eksik-veri' });
      n++; ozet.push(`${u.ad} (${KISA[u.disiplin]}): ${kayit.size} kayıt`);
    });
    return { n, ozet };
  };

  /* ---------------- Kart araçları: sabit yönetici notu, brifing kopyalama, değişiklik geçmişi ---------------- */
  const KEYF = { subeler: 'kod', binalar: 'id', projeler: 'kod', gayrimenkuller: 'no', gorevler: 'gorevNo' };
  const fieldLabel = (ds, k) => { if (k === '(kayıt)') return 'Kayıt'; const c = (PAGES.COLS[ds] || []).find((x) => x.key === k); if (c) return c.label; for (const cs of Object.values(PAGES.COLS)) { const x = cs.find((y) => y.key === k); if (x) return x.label; } return k; };
  const recNotes = (ds, id) => DB.notlar.filter((n) => n.kayitDs === ds && String(n.kayitId) === String(id)).sort((a, b) => (String(a.olusturma) < String(b.olusturma) ? 1 : -1));
  K.recNotes = recNotes;
  const defaultAlici = (ds, r) => (ds === 'subeler' ? r.sorumluMimar : ds === 'projeler' ? r.mimar || r.insaatMuh : ds === 'binalar' || ds === 'gayrimenkuller' ? sorumlu(ds, r, DIS.mimar) : ds === 'gorevler' ? r.isEmriSahibi : '') || '';
  const noteLi = (n) => { const u = urgency(n); return `<li class="${n.durum === 'Tamamlandı' ? 'done' : u}"><div class="li-t"><b>${esc(n.metin)}</b><small>${esc(n.gonderen)} (${esc(n.gonderenRol || '')}) → ${esc(n.alici)} · ${fmtDate(n.olusturma)} · son tarih ${fmtDate(n.sonTarih)}${n.durum === 'Tamamlandı' ? ` · tamamlandı ${fmtDate(n.tamamlanma)}` : ''}</small>${EKLER.duzen.html(n)}</div>${n.durum === 'Tamamlandı' ? UI.badge('Tamamlandı', 'success') : `<span class="badge ${u === 'ok' ? 'info' : 'danger'} plain" data-notc data-cd="${esc(n.sonTarih)}">${kalan(n.sonTarih).txt}</span>`}${notDugme(n)}</li>`; };
  function notesPanel(page, ds, id, r) {
    const head = page.querySelector('.detail-head'); if (!head) return;
    const ns = recNotes(ds, id); const yon = APP.isYonetici();
    if (!ns.length && !yon) return;
    const [top, ...rest] = ns;
    const html = `<div class="card pin-note" data-pinnote><div class="pn-head">${icon('pin', 'sm')}<b>Yönetici Notları</b>${ns.length ? `<span class="count-pill">${ns.length}</span>` : ''}<span class="grow"></span>${yon ? `<button class="btn btn-sm" data-pn-add>${icon('send', 'sm')}Bu Kayda Not Ekle</button>` : ''}</div>
      ${top ? `<ul class="pn-list pinned">${noteLi(top)}</ul>` : '<p class="muted" style="margin:6px 0 0;font-size:13px">Bu kayda bağlı not yok. Eklediğiniz not kartın en üstünde sabit görünür.</p>'}
      ${rest.length ? `<details class="pn-arch"><summary>${icon('history', 'sm')} Önceki Notlar (${rest.length}) · kronolojik arşiv</summary><ul class="pn-list">${rest.map(noteLi).join('')}</ul></details>` : ''}</div>`;
    const wp = page.querySelector('.warn-panel'); (wp || head).insertAdjacentHTML('afterend', html);
    const box = page.querySelector('[data-pinnote]'); const add = box.querySelector('[data-pn-add]');
    box.addEventListener('click', (e) => { const dz = e.target.closest('[data-ndz]'); if (dz) notDuzenle(dz.dataset.ndz); });
    if (add) add.onclick = () => sendDialog({ kayitDs: ds, kayitId: id, alici: defaultAlici(ds, r) });
  }
  // Yönetici brifingi: kaydın özeti, eksikler, açık işler ve son not; e-posta / Teams mesajına yapıştırmaya hazır metin
  function briefing(ds, r) {
    const L = []; const line = (k, v) => { if (v !== '' && v != null) L.push(`${k}: ${v}`); };
    const its = issues(ds, r); const ns = recNotes(ds, r[KEYF[ds]]).filter((n) => n.durum !== 'Tamamlandı');
    if (ds === 'subeler') {
      L.push(`ŞUBE BRİFİNGİ · ${r.kod} ${r.ad}`, `${r.ilce}/${r.il} · ${r.tip} · ${r.aktif ? 'Aktif' : 'Kapalı'}`, '');
      line('Sorumlu Mimar', r.sorumluMimar); line('Sorumlu İnşaat Mühendisi', r.sorumluInsaat); line('Sorumlu Mekanik Mühendisi', r.sorumluMekanik); line('Sorumlu Elektrik Mühendisi', r.sorumluElektrik);
      const sc = PAGES.accScore(r); line('Erişilebilirlik Skoru', sc == null ? 'veri yok' : `%${sc}`); line('Çalışma Ruhsatı', r.calismaRuhsati);
      const tal = DB.talepler.filter((t) => t.subeKod === r.kod && t.durum === 'Açık'); const gor = DB.gorevler.filter((g) => g.servis === r.ad && PAGES.sla(g)?.open);
      L.push('', `Açık Talepler (${tal.length}):`, ...tal.slice(0, 5).map((t) => `  - ${t.talepNo} · ${t.konu} · ${t.oncelik}`));
      L.push('', `Açık Görevler (${gor.length}):`, ...gor.slice(0, 5).map((g) => `  - ${g.gorevNo} · ${g.konu} · ${g.firma} · ${PAGES.sla(g).label}`));
    } else if (ds === 'binalar') {
      L.push(`BİNA BRİFİNGİ · ${r.ad}`, `${r.ilce}/${r.il} · ${r.mulkiyet}`, '');
      line('Toplam Alan', `${fmtInt(r.toplamAlan)} m²`); line('Kat Sayısı', (r.katlar || []).length); line('İskan Belgesi', r.iskanBelgesi); line('Yangın Merdiveni', r.yanginMerdiveni); line('Yapım Yılı', r.yapimYili);
      const pr = DB.projeler.filter((p) => p.binaId === r.id && ['Devam Ediyor', 'Proje Tanımlandı', 'Beklemede'].includes(p.statu));
      L.push('', `Aktif Projeler (${pr.length}):`, ...pr.slice(0, 5).map((p) => `  - ${p.kod} · ${p.ad} · %${p.ilerleme}`));
    } else if (ds === 'projeler') {
      L.push(`PROJE BRİFİNGİ · ${r.kod} ${r.ad}`, `${r.tur} · ${r.statu} · İlerleme %${r.ilerleme}`, '');
      line('Bina', r.binaAdi); line('Mimar', r.mimar); line('İnşaat Mühendisi', r.insaatMuh); line('Hedef Bitiş', fmtDate(r.hedefBitis));
      const t = PAGES.commitOf(r.kod); line('Bütçe', UI.fmtMoney(r.butce)); line('Taahhüt (Onaylı Satın Alma)', UI.fmtMoney(t)); line('Gerçekleşen', UI.fmtMoney(r.gerceklesen));
      if (Number(r.butce) && (Number(r.gerceklesen) > r.butce || t > r.butce)) L.push('⚠ Bütçe aşımı riski var');
    } else if (ds === 'gayrimenkuller') {
      L.push(`GAYRİMENKUL BRİFİNGİ · ${r.no} ${r.binaAdi}`, `${r.ilce}/${r.il} · ${r.kullanim} · ${r.mulkiyet}`, '');
      line('Alan', `${UI.fmtNum(r.alan)} m²`); line('Aylık Kira', r.kiraBedeli ? UI.fmtMoney(r.kiraBedeli) : ''); line('Deprem İvmesi', r.depremIvme ? `${r.depremIvme} g` : ''); line('Sorumlu Şube', r.sorumluSube);
    } else if (ds === 'gorevler') {
      const s = PAGES.sla(r); L.push(`GÖREV BRİFİNGİ · ${r.gorevNo}`, `${r.konu} · ${r.statu}`, '');
      line('Servis Verilecek', r.servis); line('Firma', r.firma); line('İş Emri Sahibi', r.isEmriSahibi); line('Hedef', `${fmtDate(r.hedef)}${s ? ` (${s.label})` : ''}`); line('Hakediş', r.hakedis ? UI.fmtMoney(r.hakedis) : 'girilmedi');
    }
    if (RULES[ds]) L.push('', `Eksik Veriler (${its.length}):`, ...(its.length ? its.map((x) => `  - ${x.l} · ${KISA[x.d] || ''}${x.sorumlu ? ` · ${x.sorumlu}` : ''}`) : ['  - Yok']));
    if (ns.length) L.push('', 'Açık Yönetici Notları:', ...ns.map((n) => `  - ${n.metin} (son tarih ${fmtDate(n.sonTarih)}, ${n.gonderen})`));
    L.push('', `Kart: ${location.origin}${location.pathname}${location.hash}`, `İşleyiş Portal · ${new Date().toLocaleString('tr-TR')}`);
    return L.join('\n');
  }
  K.briefing = briefing;
  function historyDrawer(ds, id) {
    const hs = DB.history(ds, id);
    UI.drawer({ title: 'Değişiklik Geçmişi', icon: 'history', body: hs.length ? `<p class="muted" style="margin-top:0;font-size:13px">Kim, ne zaman, eski değer → yeni değer. Son ${fmtInt(hs.length)} değişiklik.</p><ul class="timeline audit">${hs.map((h) => `<li><span class="t-dot ${h.yeni === 'Silindi' ? 'bad' : 'done'}">${icon(h.alan === '(kayıt)' ? 'file' : 'edit', 'sm')}</span><div class="t-title">${esc(fieldLabel(ds, h.alan))} <span class="tag">${esc(h.kaynak)}</span></div><div class="t-meta">${esc(h.kim)} · ${new Date(h.zaman).toLocaleString('tr-TR')}</div><div class="t-note diff-line"><span class="diff-old">${esc(h.eski) || '<i>boş</i>'}</span> → <span class="diff-new">${esc(h.yeni) || '<i>boş</i>'}</span></div></li>`).join('')}</ul>` : `<div class="empty"><div class="ill">${icon('history', 'lg')}</div><b>Henüz Değişiklik Yok</b>Bu kayıtta yapılan düzenlemeler burada “kim, ne zaman, eski → yeni” olarak listelenir.</div>` });
  }
  K.historyDrawer = historyDrawer;
  K.cardTools = (page, ds, id) => {
    const r = DB.get(ds, id); const acts = page.querySelector('.detail-head .actions'); if (!r || !acts) return;
    const n = DB.history(ds, id).length;
    acts.insertAdjacentHTML('afterbegin', `<button class="btn" data-ct="brief" title="Kaydın özetini, eksik verileri ve açık işleri e-posta / mesaj formatında panoya kopyala">${icon('copy', 'sm')}Brifingi Kopyala</button><button class="btn" data-ct="hist" title="Kim, ne zaman, eski → yeni">${icon('history', 'sm')}Geçmiş${n ? ` <span class="count-pill">${n}</span>` : ''}</button>`);
    acts.addEventListener('click', (e) => { const b = e.target.closest('[data-ct]'); if (!b) return; if (b.dataset.ct === 'brief') UI.copyText(briefing(ds, DB.get(ds, id)), 'Yönetici brifingi panoya kopyalandı'); else historyDrawer(ds, id); });
    if (['subeler', 'binalar', 'projeler', 'gayrimenkuller', 'gorevler'].includes(ds)) notesPanel(page, ds, id, r);
  };

  /* ---------------- Kural Ayarları ekranı ---------------- */
  const DS_TR = { subeler: 'Şube Kartları', binalar: 'Bina Kartları', projeler: 'Projeler', gayrimenkuller: 'Gayrimenkuller' };
  K.renderRules = (root) => {
    const yon = APP.isYonetici(); const c = cfg(); const off = new Set(c.off);
    const fl = (ds, k) => fieldLabel(ds, k);
    const condTxt = (ds, x, kod) => `${kod ? '<span class="muted">Koşullu (kodda)</span>' : 'Alan boşsa'}${x.kf ? `<br><small class="muted">ve ${esc(fl(ds, x.kf))} ${esc((OPS.find((o) => o[0] === x.kop) || OPS[0])[1])}${['dolu', 'boş'].includes(x.kop) ? '' : ` “${esc(x.kv)}”`}</small>` : ''}`;
    const row = (ds, x0, custom) => {
      const key = custom ? x0.id : ruleKey(ds, x0); const x = custom ? customRule(x0) : baseRule(ds, x0); const on = custom ? x0.aktif !== false : !off.has(key);
      const cnt = DB[ds].filter((r) => (x.t ? x.t(r) : MISS(r[x.f]))).length;
      return `<tr class="${on ? '' : 'off'}"><td><b>${esc(x.l)}</b>${custom ? ' <span class="badge violet plain">Özel</span>' : x.edited ? ' <span class="badge info plain">Düzenlendi</span>' : ''}</td><td><code>${esc(UI.fieldId(x.f))}</code></td><td>${esc(KISA[x.d] || x.d)}</td><td>${condTxt(ds, x, !custom && !!x0.t)}</td><td class="right num">${fmtInt(cnt)}</td><td><label class="switch" title="${yon ? 'Aç / kapat' : 'Yalnızca yönetici rolleri değiştirebilir'}"><input type="checkbox" data-tg="${esc(key)}" data-cu="${custom ? 1 : 0}" ${on ? 'checked' : ''} ${yon ? '' : 'disabled'}><span></span></label></td><td class="right nowrap">${yon ? `<button class="icon-btn sm" data-ed="${esc(key)}" data-ds="${esc(ds)}" data-cu="${custom ? 1 : 0}" title="Kuralı düzenle">${icon('edit', 'sm')}</button>${!custom && x.edited ? `<button class="icon-btn sm" data-rs="${esc(key)}" title="Varsayılana dön">${icon('undo', 'sm')}</button>` : ''}${custom ? `<button class="icon-btn sm" data-del="${esc(x0.id)}" title="Kuralı sil">${icon('trash', 'sm')}</button>` : ''}` : ''}</td></tr>`;
    };
    root.innerHTML = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'Ayarlar', href: '#/ayarlar' }, { label: 'Kural Ayarları' }])}
      <div class="page-head"><div><h1>Eksik Veri Kural Ayarları</h1><div class="sub">Kartlardaki uyarı panelleri, “Eksik Verilerim” ekranı, üst bardaki sayaç ve Müdür Yardımcısı bildirimleri bu kurallara göre çalışır. Yöneticiler kuralları düzenleyebilir, pasife alabilir ve yeni kural ekleyebilir.</div></div><div class="actions">${yon ? `<button class="btn btn-primary" data-new>${icon('plus', 'sm')}Yeni Kural</button>` : ''}</div></div>
      ${yon ? '' : `<div class="notice warning" style="margin-bottom:14px">${icon('lock', 'sm')}<span>Kuralları yalnızca Yönetici, Müdür Yardımcısı, Birim Müdürü ve Bölüm Müdürü rolleri değiştirebilir.</span></div>`}
      ${Object.keys(DS_TR).map((ds) => { const base = RULES[ds] || []; const cu = c.custom.filter((x) => x.ds === ds); return `<div class="card" style="margin-bottom:14px"><div class="card-head"><h3>${esc(DS_TR[ds])}</h3><span class="count-pill">${base.length + cu.length}</span>${yon ? `<span class="grow"></span><button class="btn btn-sm" data-new="${ds}">${icon('plus', 'sm')}Kural Ekle</button>` : ''}</div>${base.length + cu.length ? `<div class="mini-wrap"><table class="mini rules"><thead><tr><th>Kural</th><th>Alan Kimliği</th><th>Disiplin</th><th>Koşul</th><th class="right">Eksik Kayıt</th><th>Aktif</th><th></th></tr></thead><tbody>${base.map((x) => row(ds, x, false)).join('')}${cu.map((x) => row(ds, x, true)).join('')}</tbody></table></div>` : '<p class="muted" style="margin:0;padding:14px 16px">Bu kayıt türü için henüz kural yok.</p>'}</div>`; }).join('')}
      <p class="muted" style="font-size:12.5px">Kural ayarları bu tarayıcıda saklanır; Ayarlar › Ayarları Dışa Aktar dosyasıyla diğer kullanıcılara taşınabilir.</p>`;
    const after = () => { APP.refreshNav(); APP.rerender(); };
    root.addEventListener('change', (e) => {
      const t = e.target.closest('[data-tg]'); if (!t) return; const cc = cfg(); const k = t.dataset.tg;
      if (t.dataset.cu === '1') cc.custom = cc.custom.map((x) => (x.id === k ? { ...x, aktif: t.checked } : x));
      else cc.off = t.checked ? cc.off.filter((x) => x !== k) : [...new Set(cc.off.concat(k))];
      saveCfg({ ...cc }); toast(t.checked ? 'Kural etkinleştirildi' : 'Kural pasife alındı'); after();
    });
    root.addEventListener('click', async (e) => {
      if (!APP.isYonetici()) return;
      const d = e.target.closest('[data-del]'); if (d) { if (!(await UI.confirmBox('Kuralı Sil', 'Bu özel kural silinecek.', 'Sil', true))) return; const cc = cfg(); saveCfg({ ...cc, custom: cc.custom.filter((x) => x.id !== d.dataset.del) }); toast('Kural silindi'); after(); return; }
      const rs = e.target.closest('[data-rs]'); if (rs) { const cc = cfg(); const ed = { ...cc.edit }; delete ed[rs.dataset.rs]; saveCfg({ ...cc, edit: ed }); toast('Kural varsayılan haline döndü'); after(); return; }
      const ed = e.target.closest('[data-ed]');
      if (ed) { const ds = ed.dataset.ds; const k = ed.dataset.ed; if (ed.dataset.cu === '1') ruleDialog({ mode: 'custom', rec: cfg().custom.find((x) => x.id === k) }, after); else { const b = (RULES[ds] || []).find((x) => ruleKey(ds, x) === k); ruleDialog({ mode: 'base', ds, base: b, rec: baseRule(ds, b) }, after); } return; }
      const nw = e.target.closest('[data-new]'); if (nw) ruleDialog({ mode: 'new', ds: nw.dataset.new || 'subeler' }, after);
    });
  };
  /* Kural ekle / düzenle penceresi. mode: new | custom (özel kural) | base (kodda tanımlı kural: alan ve kayıt türü sabit) */
  function ruleDialog({ mode, ds: ds0, base, rec }, onDone) {
    const r0 = rec || {}; const ds1 = mode === 'custom' ? r0.ds : ds0; const isBase = mode === 'base';
    const foot = document.createElement('div'); foot.style.display = 'contents'; foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('save', 'sm')}${mode === 'new' ? 'Kuralı Ekle' : 'Kaydet'}</button>`;
    const opsel = (v) => OPS.map(([k, l]) => `<option value="${esc(k)}" ${k === (v || '=') ? 'selected' : ''}>${esc(l)}</option>`).join('');
    const m = modal({ title: mode === 'new' ? 'Yeni Eksik Veri Kuralı' : 'Kuralı Düzenle', icon: 'alert', body: `<div class="form-grid">
        <div class="field"><label for="kr_ds">Kayıt türü</label><select class="select" id="kr_ds" ${isBase || mode === 'custom' ? 'disabled' : ''}>${Object.entries(DS_TR).map(([k, l]) => `<option value="${k}" ${k === ds1 ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
        <div class="field"><label for="kr_d">Sorumlu disiplin</label><select class="select" id="kr_d">${Object.values(DIS).map((d) => `<option ${d === r0.d ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></div>
        <div class="field span-2"><label for="kr_f">Zorunlu alan</label><div data-fhost></div></div>
        <div class="field span-2"><label for="kr_l">Uyarı metni</label><input class="input" id="kr_l" value="${esc(r0.l || '')}" placeholder="örn. Kasa odası bilgisi girilmemiş"></div>
        <div class="field span-2"><label>Ek koşul <small class="muted">(isteğe bağlı: kural yalnızca bu koşul sağlanırsa çalışır)</small></label><div class="kr-cond"><div data-khost></div><select class="select" id="kr_op">${opsel(r0.kop)}</select><input class="input" id="kr_v" value="${esc(r0.kv || '')}" placeholder="Değer, örn. ŞUBE"></div></div>
      </div>${isBase && base && base.t ? `<p class="muted" style="font-size:12.5px;margin:6px 0 0">${icon('info', 'sm')} Bu kuralın kodda tanımlı bir koşulu var; eklediğiniz koşul onunla birlikte uygulanır.</p>` : `<p class="muted" style="font-size:12.5px;margin:6px 0 0">Kural, seçilen alan boş veya “Veri Yok” olduğunda kayıtta uyarı üretir ve ilgili disiplinin sorumlusuna düşer.</p>`}`, foot });
    const q = (s) => m.el.querySelector(s); const dsSel = q('#kr_ds');
    let pick = null; let kpick = null;
    const items = () => (window.EXCEL ? EXCEL.catalog().filter((x) => x.ds === dsSel.value) : []).map((x) => ({ value: x.key, label: x.label, sub: x.id }));
    const bind = () => {
      const fh = q('[data-fhost]'); fh.innerHTML = `<input class="input" id="kr_f" placeholder="Alan adı yazın…" ${isBase ? 'disabled' : ''}>`;
      const kh = q('[data-khost]'); kh.innerHTML = '<input class="input" id="kr_kf" placeholder="Koşul alanı (boş: koşul yok)">';
      const its = items();
      if (isBase) { fh.querySelector('input').value = fieldLabel(ds1, base.f); pick = { value: () => base.f }; }
      else pick = UI.combo(fh.querySelector('input'), its, { onPick: (it) => { const l = q('#kr_l'); if (!l.value.trim()) l.value = `${it.label} girilmemiş`; } });
      kpick = UI.combo(kh.querySelector('input'), its, {});
      // Mevcut değer listede yoksa (katalog dışı alan) yazılı haliyle korunur
      const pre = (p, inp, k) => { if (!k) return; p.set(k); if (!p.value()) { inp.value = k; p.preset = k; } };
      if (!isBase && dsSel.value === ds1) pre(pick, fh.querySelector('input'), r0.f);
      if (dsSel.value === ds1) pre(kpick, kh.querySelector('input'), r0.kf);
    };
    const valOf = (p, inp) => { const v = p && p.value && p.value(); if (v) return v; if (p && p.preset && inp.value.trim() === p.preset) return p.preset; return ''; };
    bind(); dsSel.onchange = bind;
    const opSync = () => { q('#kr_v').style.display = ['dolu', 'boş'].includes(q('#kr_op').value) ? 'none' : ''; }; q('#kr_op').onchange = opSync; opSync();
    foot.querySelector('[data-ok]').onclick = () => {
      const f = isBase ? base.f : valOf(pick, q('#kr_f')); const l = q('#kr_l').value.trim(); const kfIn = q('#kr_kf');
      const kf = kfIn.value.trim() ? valOf(kpick, kfIn) : ''; const kop = q('#kr_op').value; const kv = q('#kr_v').value.trim();
      if (!f) { q('#kr_f').classList.add('invalid'); toast('Listeden bir alan seçin', { type: 'error' }); return; }
      if (!l) { q('#kr_l').classList.add('invalid'); toast('Uyarı metni yazın', { type: 'error' }); return; }
      if (kfIn.value.trim() && !kf) { kfIn.classList.add('invalid'); toast('Koşul alanını listeden seçin veya boş bırakın', { type: 'error' }); return; }
      if (kf && !['dolu', 'boş'].includes(kop) && !kv) { q('#kr_v').classList.add('invalid'); toast('Koşul değerini yazın', { type: 'error' }); return; }
      const d = q('#kr_d').value; const cond = { kf, kop: kf ? kop : '', kv: kf && !['dolu', 'boş'].includes(kop) ? kv : '' };
      const cc = cfg();
      if (mode === 'new') saveCfg({ ...cc, custom: cc.custom.concat([{ id: 'KR' + Date.now().toString(36), ds: dsSel.value, f, l, d, ...cond, aktif: true }]) });
      else if (mode === 'custom') saveCfg({ ...cc, custom: cc.custom.map((x) => (x.id === r0.id ? { ...x, f, l, d, ...cond } : x)) });
      else saveCfg({ ...cc, edit: { ...cc.edit, [ruleKey(ds1, base)]: { l, d, ...cond } } });
      m.close(); toast(mode === 'new' ? 'Kural eklendi' : 'Kural güncellendi'); onDone && onDone();
    };
  }
  K.ruleDialog = ruleDialog;  K.reloadCfg = () => { CFG = null; Object.keys(RCACHE).forEach((k) => delete RCACHE[k]); };
})();
