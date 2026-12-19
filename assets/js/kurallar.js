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
  const TEKNIK = ['Tadilat', 'Bakım-Onarım', 'Yeni Yer Değerlendirme'];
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
      { f: 'etapTarihi', l: 'Etaplı tadilat etap tarihi girilmemiş', d: DIS.mimar, t: (r) => r.tur === 'Tadilat' && ACTIVE.includes(r.statu) && MISS(r.etapTarihi) },
      { f: 'm2', l: 'Metrekare bilgisi girilmemiş', d: DIS.mimar, t: (r) => ['Tadilat', 'Yeni Yer Değerlendirme'].includes(r.tur) && r.statu !== 'Proje İptal' && !Number(r.m2) },
      { f: 'gecici', l: 'Geçici kabul tarihi girilmemiş', d: DIS.insaat, t: (r) => r.statu === 'Proje Tamamlandı' && MISS(r.gecici) },
    ],
  };
  K.RULES = RULES;
  const NAME = { subeler: (r) => r.ad, binalar: (r) => r.ad, projeler: (r) => r.ad };
  const TUR = { subeler: 'Şube', binalar: 'Bina', projeler: 'Proje' };
  const ROUTE = { subeler: (r) => `#/r/sube/${r.kod}`, binalar: (r) => `#/r/bina/${r.id}`, projeler: (r) => `#/r/proje/${r.kod}` };
  // Kaydın ilgili disiplindeki sorumlusu (yoksa null: o disiplinin tüm personeli görür)
  // Kaydın ilgili disiplindeki sorumlusu: her şubenin her disiplinde bir sorumlusu vardır.
  // Bina → bağlı şubenin sorumlusu; proje → projeye atanan kişi, yoksa projenin şubesinin sorumlusu.
  const SUBE_F = { [DIS.mimar]: 'sorumluMimar', [DIS.insaat]: 'sorumluInsaat', [DIS.mekanik]: 'sorumluMekanik', [DIS.elektrik]: 'sorumluElektrik' };
  const PROJE_F = { [DIS.mimar]: 'mimar', [DIS.insaat]: 'insaatMuh', [DIS.mekanik]: 'makinaMuh', [DIS.elektrik]: 'elektrikMuh' };
  const subeOf = (ds, r) => (ds === 'subeler' ? r : ds === 'binalar' ? DB.subeler.find((x) => x.binaId === r.id && x.tip === 'ŞUBE') || DB.subeler.find((x) => x.binaId === r.id) : DB.subeler.find((x) => x.kod === r.kullaniciKodu) || DB.subeler.find((x) => x.binaId === r.binaId));
  // Şubesi olmayan binalar (tesisler) için aynı ildeki şube kullanılır
  const ilSube = (il) => DB.subeler.find((x) => x.il === il && x.tip === 'ŞUBE' && !x.anaSube) || DB.subeler.find((x) => x.il === il);
  function sorumlu(ds, r, d) {
    if (ds === 'projeler' && r[PROJE_F[d]]) return r[PROJE_F[d]];
    let s = subeOf(ds, r);
    if (!s) { const b = ds === 'binalar' ? r : DB.binalar.find((x) => x.id === r.binaId); if (b) s = ilSube(b.il); }
    return (s && s[SUBE_F[d]]) || null;
  }
  function issues(ds, r) { return (RULES[ds] || []).filter((x) => (x.t ? x.t(r) : MISS(r[x.f]))).map((x) => ({ ...x, sorumlu: sorumlu(ds, r, x.d) })); }
  K.issues = issues;
  // Tüm kayıtlar; disiplin ve kişi filtresi
  function all({ disiplin, kisi, sadeceAtanan } = {}) {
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
  };

  /* ---------------- Aksiyon ekranı: eksik verilerim ---------------- */
  const C = (key, label, type, extra = {}) => ({ key, label, type, ...extra });
  K.renderPage = (root, params = {}) => {
    const dis = params.d || DB.ME.disiplin || DIS.mimar; const kapsam = params.k || 'benim';
    const not = params.n ? DB.get('notlar', params.n) : null;
    if (not && not.durum === 'Açık' && not.aliciSicil === DB.ME.sicil) DB.update('notlar', not.id, { okundu: TODAY });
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
    const m = modal({ title: 'Not / görev gönder', icon: 'send', body: `<div class="form-grid"><div class="field span-2"><label for="nt_a">Alıcı <span class="req">*</span></label><input class="input" id="nt_a" placeholder="Ad, sicil, rol veya disiplin yazın…" value="${esc(pre.alici || '')}"></div><div class="field span-2"><label for="nt_m">Not / görev <span class="req">*</span></label><textarea class="textarea" id="nt_m" placeholder="örn. Kadıköy şubesinin çalışma ruhsatı bilgisini girin">${esc(pre.metin || '')}</textarea></div><div class="field"><label for="nt_t">Son teslim tarihi <span class="req">*</span></label><input class="input" type="date" id="nt_t" min="${TODAY}" value="${DB.ahead(3)}"></div><div class="field"><span class="label">Öncelik</span><div class="seg">${['Normal', 'Yüksek', 'Acil'].map((x) => `<label><input type="radio" name="nt_o" value="${x}" ${x === 'Normal' ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></div></div>`, foot });
    const pick = UI.combo(m.el.querySelector('#nt_a'), DB.kullanicilar.filter((u) => String(u.sicil) !== String(DB.ME.sicil)).map((u) => ({ value: u.ad, label: u.ad, sub: `${u.sicil} · ${u.rol}${u.disiplin ? ' · ' + u.disiplin : ''}` })));
    foot.querySelector('[data-ok]').onclick = () => {
      const u = DB.kullanicilar.find((x) => x.ad === pick.value()); const metin = m.el.querySelector('#nt_m').value.trim(); const son = m.el.querySelector('#nt_t').value;
      if (!u || metin.length < 3 || !son) { toast('Alıcı, not ve son tarih zorunlu', { type: 'error' }); return; }
      send(u, metin, son, m.el.querySelector('[name=nt_o]:checked').value); m.close(); toast(`Not ${esc(u.ad)} kişisine gönderildi`); APP.rerender();
    };
  }
  K.sendDialog = sendDialog;
  const nextNotId = () => `NOT-${DB.notlar.reduce((mx, n) => Math.max(mx, +String(n.id).split('-')[1] || 0), 0) + 1}`;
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
      html += `<div class="card note-card ${hot ? 'hot' : ''}" id="notlar" style="margin-bottom:16px"><div class="card-head"><h3>${icon('send')} Yönetici notları ve son tarihli görevler <span class="count-pill">${ns.length}</span></h3><div class="actions">${yon ? `<button class="btn btn-sm btn-primary" data-nsend>${icon('plus', 'sm')}Not / görev gönder</button>` : ''}</div></div><div class="card-body flush">${ns.length ? `<ul class="list-plain">${ns.map((n) => { const u = urgency(n); return `<li class="note ${u}"><span class="li-ic">${icon(n.tur === 'eksik-veri' ? 'alert' : 'send', 'sm')}</span><div class="li-t"><b>${esc(n.metin)}</b><small>${esc(n.gonderen)} · ${esc(n.gonderenRol || '')} · ${fmtDate(n.olusturma)} · son tarih ${fmtDate(n.sonTarih)}${n.oncelik && n.oncelik !== 'Normal' ? ` · ${esc(n.oncelik)}` : ''}</small></div><span class="cd ${u}" data-cd="${esc(n.sonTarih)}">${kalan(n.sonTarih).txt}</span>${n.tur === 'eksik-veri' ? `<a class="btn btn-sm" href="#/eksik?n=${encodeURIComponent(n.id)}">Eksikleri aç</a>` : ''}<button class="btn btn-sm btn-ghost" data-ndone="${esc(n.id)}" title="Tamamlandı olarak işaretle">${icon('check', 'sm')}</button></li>`; }).join('')}</ul>` : '<p class="muted" style="margin:0;padding:16px 18px">Size atanmış açık not yok.</p>'}${sent.length ? `<div class="note-sent"><b>Gönderdiklerim</b>${sent.map((n) => `<span class="tag">${esc(n.alici)} · ${fmtDate(n.sonTarih)} · ${esc(n.durum)}</span>`).join('')}</div>` : ''}</div></div>`;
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
})();
