/* =========================================================
   Uygulama kabuğu: giriş, menü, yönlendirme, ana sayfa,
   komut paleti, bildirimler, vekalet, otomasyon, ayarlar
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, fmtDate, fmtInt, fmtMoney, badge, toast, modal, dropdown, closeDropdown, initials, norm } = UI;
  // Ayar dosyasına giren (ve içe aktarılabilen) ayar anahtarları
  const SET_KEYS = ['theme', 'collapsed', 'favs', 'auto', 'prefs', 'navGroups', 'openMods', 'rapor.plan', 'afet.tab', 'afet.big', 'slaOpenOnly', 'vekalet', 'homeLayout', 'homeTables', 'views', 'kurallar', 'autoCfg', 'ozetSecim', 'shortcuts', 'scope', 'tadilat.alicilar', 'tadilat.program', 'menkul.mail', 'rapor.varsayilanAlicilar', 'oturumSuresi', 'kilit.mod', 'kilit.rezDk', 'uyari.mail', 'hareketAz', 'blueprint', 'sesTik', 'sesYaz', 'sesGuc', 'yeniVeriDk'];
  const safeHref = (r) => esc(/^#\/[^\s"'<>]*$/.test(String(r || '')) ? r : '#/');
  const ME = DB.ME; const LS = DB.LS; const TODAY = DB.iso(DB.TODAY);
  const $ = (s, el = document) => el.querySelector(s);
  const APP = window.APP = {};
  let currentGrid = null;

  /* ---------------- Tema ---------------- */
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() { const t = LS.get('theme', 'system'); document.documentElement.dataset.theme = t === 'system' ? (mq.matches ? 'dark' : 'light') : t; const b = $('#themeBtn'); if (b) b.innerHTML = icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon'); }
  mq.addEventListener && mq.addEventListener('change', () => { if (LS.get('theme', 'system') === 'system') { applyTheme(); rerender(); } });
  function setTheme(t) { LS.set('theme', t); applyTheme(); rerender(); }
  const temaYap = (t, x, y) => (window.HAREKET ? HAREKET.tema(() => setTheme(t), x, y) : setTheme(t));
  applyTheme();

  /* ---------------- Oturum ----------------
     Oturum, son hareket zamanıyla localStorage'da tutulur: sekme kapatılıp ayarlı süre (varsayılan 60 dk) içinde açılırsa otomatik
     giriş yapılır; süre boyunca hareket olmazsa 1 dakikalık uyarı (oturum.js) çıkar, uzatılmazsa taslaklar kaydedilip oturum kapanır. Süre Ayarlar > Oturum'dan değiştirilir (0 = kapalı). Tüm sekmeler ortak çalışır. */
  const OT_KEY = 'ip.oturum';
  const otLimit = () => { const v = Number(LS.get('oturumSuresi', 60)); return Number.isFinite(v) ? v : 60; };
  const otRead = () => { try { return JSON.parse(localStorage.getItem(OT_KEY) || 'null'); } catch (e) { return null; } };
  const otTouch = () => { try { localStorage.setItem(OT_KEY, JSON.stringify({ son: Date.now() })); } catch (e) { /* yok say */ } };
  const otClear = () => { try { localStorage.removeItem(OT_KEY); localStorage.removeItem('ip.auth'); sessionStorage.removeItem('ip.auth'); } catch (e) { /* yok say */ } };
  const otExpired = (o) => { const lim = otLimit(); return !!(o && lim && Date.now() - o.son > lim * 60000); };
  // Sunucu kullanımında oturumun sahibi sunucudur; bu kayıt yalnızca hareketsizlik süresini izler
  const SUNUCU = DB.kaynak === 'sunucu'; let sunucuOturum = null;
  const authed = () => {
    if (SUNUCU && !sunucuOturum) return false;
    try {
      if (localStorage.getItem('ip.auth') === '1' || sessionStorage.getItem('ip.auth') === '1') { localStorage.removeItem('ip.auth'); sessionStorage.removeItem('ip.auth'); otTouch(); } // eski oturum biçimi
      const o = otRead(); if (!o) return false;
      if (otExpired(o)) { if (document.getElementById('app')) { if (Date.now() - o.son <= otLimit() * 60000 + OTURUM.EK) return true; otTaslak(); } otClear(); sessionStorage.setItem('ip.otMsg', String(otLimit())); return false; }
      return true;
    } catch (e) { return false; }
  };
  // Yarım kalan formlar, kart düzenlemeleri ve notlar kaydedilir; sayısı giriş ekranında yazılır
  function otTaslak() { const n = OTURUM.kaydet(); if (n) sessionStorage.setItem('ip.otTaslak', String(n)); DB.flush(); }
  async function logout() {
    if (document.getElementById('app')) otTaslak(); OTURUM.gizle(); UI.layers.slice().forEach((l) => l.close()); otClear(); history.replaceState(null, '', '#/login');
    if (SUNUCU) { try { await DB.flush(); await KIMLIK.s.cikis(); } catch (e) { /* sunucuya ulaşılamadı: oturum orada süresi dolunca kapanır */ } location.reload(); return; } // bellekteki kayıtlar da silinir
    boot();
  }
  // Sunucu oturumu kapattıysa (süre doldu, yetki kaldırıldı) giriş ekranına dönülür
  window.addEventListener('kimlik:bitti', () => { if (!sunucuOturum) return; sunucuOturum = null; if (document.getElementById('app')) OTURUM.kaydet(); otClear(); sessionStorage.setItem('ip.otMsg', String(otLimit() || 60)); location.reload(); });
  let otLast = 0;
  // Uyarı çıktıktan sonra fare hareketi süreyi uzatmaz: düğmeye basmak gerekir
  const otActivity = () => { const n = Date.now(); if (n - otLast < 20000) return; const o = otRead(); if (!o || otExpired(o)) return; otLast = n; otTouch(); };
  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'mousemove', 'scroll'].forEach((ev) => window.addEventListener(ev, otActivity, { passive: true, capture: true }));
  OTURUM.basla({
    gecen: () => { const o = otRead(); return o ? Date.now() - o.son : null; },
    sinir: () => otLimit() * 60000,
    uzat: () => { otLast = Date.now(); otTouch(); },
    kapat: (elle) => { if (!elle) sessionStorage.setItem('ip.otMsg', String(otLimit())); logout(); },
    yok: () => { otTaslak(); UI.layers.slice().forEach((l) => l.close()); UI.closeDropdown(); if (SUNUCU) location.reload(); else route(); }, // başka sekmede çıkış yapıldı
  });
  window.addEventListener('storage', (e) => { if (e.key === OT_KEY && document.getElementById('app')) OTURUM.kontrol(); });

  /* ---------------- Animasyonları azalt ---------------- */
  APP.hareketUygula = () => document.documentElement.classList.toggle('az-hareket', LS.get('hareketAz', false) === true);

  /* ---------------- Favoriler & son görüntülenenler ---------------- */
  APP.isFav = (route) => LS.get('favs', []).some((f) => f.route === route);
  APP.toggleFav = (route, title, ic) => { let f = LS.get('favs', []); if (f.some((x) => x.route === route)) { f = f.filter((x) => x.route !== route); toast('Favorilerden çıkarıldı'); } else { f.unshift({ route, title, icon: ic }); toast('Favorilere eklendi'); } LS.set('favs', f.slice(0, 20)); renderNav(); };
  APP.addRecent = (route, title, sub, ic) => { const r = LS.get('recent', []).filter((x) => x.route !== route); r.unshift({ route, title, sub, icon: ic }); LS.set('recent', r.slice(0, 10)); };
  APP.setGrid = (g) => { currentGrid = g; }; APP.grid = () => currentGrid;
  /* ---------------- Ana sayfaya eklenen tablolar ---------------- */
  APP.isPinned = (route) => LS.get('homeTables', []).some((x) => x.route === route);
  APP.togglePin = (p) => { let l = LS.get('homeTables', []); const on = !l.some((x) => x.route === p.route); l = on ? l.concat([p]) : l.filter((x) => x.route !== p.route); LS.set('homeTables', l.slice(-12)); toast(on ? `<b>${esc(p.title)}</b> Ana Sayfaya Eklendi` : 'Ana Sayfadan Kaldırıldı'); return on; };
  function pinnedCards(host) {
    const l = LS.get('homeTables', []); if (!l.length) return;
    l.forEach((p) => {
      const hit = p.mid ? PAGES.findLeaf(p.mid, p.lid) : null;
      // Tablo olmayan sayfalar (rapor, Atölye, Depo Menkulleri…) kısayol kartı olarak sabitlenir
      if (!hit || !hit.leaf.ds) { const kc = PAGES.card(`${icon(p.icon || 'file')} ${esc(p.title)}`, `<p class="muted" style="margin:0 0 12px">${esc((hit && hit.leaf.desc) || 'Menüden ana sayfaya sabitlenen sayfa.')}</p><a class="btn btn-sm btn-primary" href="${esc(p.route)}">Sayfayı Aç ${icon('arrowRight', 'sm')}</a>`, { actions: `<button class="icon-btn sm" data-unpin="${esc(p.route)}" title="Ana Sayfadan Kaldır">${icon('x', 'sm')}</button>` }); kc.dataset.wid = `pin:${p.route}`; kc.dataset.wname = p.title; host.appendChild(kc); return; }
      const { leaf } = hit; const ds = leaf.ds; const all = leaf.cols || PAGES.COLS[ds] || [];
      const keys = (p.filtre && p.filtre.cols && p.filtre.cols.length ? p.filtre.cols : all.filter((c) => !c.hidden).map((c) => c.key)).slice(0, 6);
      const cols = keys.map((k) => all.find((c) => c.key === k)).filter(Boolean);
      let base = leaf.rows ? leaf.rows() : leaf.filter ? DB[ds].filter(leaf.filter) : DB[ds];
      if (p.filtre && p.filtre.preset) { const pt = PAGES.presetTest(ds, p.filtre.preset); if (pt) base = base.filter(pt); }
      const rows = UI.filterRows(base, all, leaf.chips, p.filtre || {});
      const ft = window.RAPOR ? RAPOR.filtreTxt(`${p.mid}/${p.lid}`, p.filtre) : '';
      const card = PAGES.card(`${esc(p.title)} <span class="count-pill">${fmtInt(rows.length)}</span>`, PAGES.miniTable(cols.map((c) => ({ l: c.label, right: ['num', 'money', 'int'].includes(c.type), f: (r) => (c.render ? c.render(r) : c.type === 'badge' ? badge(r[c.key]) : esc(UI.cellText(c, r))) })), rows.slice(0, 8), { onRow: (r) => PAGES.openRecord(ds, r) }), { flush: true, actions: `${ft ? `<span class="muted" style="font-size:12px" title="${esc(ft)}">${icon('filter', 'sm')}</span>` : ''}<a class="btn btn-sm btn-ghost" href="${safeHref(p.route)}">Tümü ${icon('arrowRight', 'sm')}</a><button class="icon-btn sm" data-unpin="${esc(p.route)}" title="Ana Sayfadan Kaldır">${icon('x', 'sm')}</button>` });
      card.dataset.wid = `pin:${p.route}`; card.dataset.wname = p.title;
      host.appendChild(card);
    });
  }

  /* ---------------- Menüden ana sayfaya sürükle-bırak sabitleme ----------------
     Menüdeki bir sayfa ana sayfanın üzerine veya “Ana Sayfa” bağlantısına bırakılır. Hızlı bırakılırsa en alta eklenir;
     sürükleme 3 sn'yi geçerse ana sayfada ekleneceği yer önizleme olarak gösterilir. Dokunmatikte 0,4 sn basılı tutup sürüklenir. */
  (function navPinDrag() {
    const HOLD = 3000; let d = null; let suppressClick = false;
    const isHome = () => ['', '#', '#/'].includes(location.hash.split('?')[0]);
    const info = (a) => ({ route: a.getAttribute('href'), title: ((a.querySelector('.nl, .label') || a).textContent || '').trim(), icon: a.dataset.ic || 'file', mid: a.dataset.mid || '', lid: a.dataset.lid || '' });
    function begin() {
      d.on = true; d.t0 = Date.now(); clearTimeout(d.holdT);
      d.es = UI.edgeScroll(() => (d && d.lx != null && $('.sidebar') && d.lx < $('.sidebar').getBoundingClientRect().right ? $('#nav') : null), (x, y) => d && place(x, y));
      d.gh = document.createElement('div'); d.gh.className = 'pin-ghost'; d.gh.innerHTML = `${icon(d.p.icon, 'sm')}<b>${esc(d.p.title)}</b><small data-ght>Ana sayfaya veya menüdeki Ana Sayfa’ya sürükleyin</small>`; document.body.appendChild(d.gh);
      d.ph = document.createElement('div'); d.ph.className = 'hw hw-ph'; d.ph.style.gridColumn = 'span 6'; d.ph.innerHTML = `<div>${icon('pin', 'sm')} ${esc(d.p.title)} buraya eklenecek</div>`;
      document.body.classList.add('nav-dragging'); d.tick = setInterval(() => d && d.lx != null && place(d.lx, d.ly), 250);
    }
    function place(x, y) {
      d.lx = x; d.ly = y; d.es.move(x, y); d.gh.style.transform = `translate(${x + 14}px, ${y + 12}px)`;
      const t = document.elementFromPoint(x, y); const g = $('[data-hgrid]');
      const homeLink = t && t.closest('.sidebar a[href="#/"]');
      const inHome = g && t && (g.contains(t) || (t.closest('#content') && !t.closest('.hero')));
      if (homeLink && !isHome()) { if (!d.hoverT) d.hoverT = setTimeout(() => { location.hash = '#/'; }, 700); } else { clearTimeout(d.hoverT); d.hoverT = null; }
      document.querySelectorAll('.pin-target').forEach((e) => e.classList.remove('pin-target'));
      d.target = homeLink ? 'link' : inHome ? 'grid' : null;
      if (homeLink) homeLink.classList.add('pin-target'); if (d.target === 'grid') g.classList.add('pin-target');
      const long = Date.now() - d.t0 >= HOLD; const txt = d.gh.querySelector('[data-ght]');
      if (d.target === 'grid' && long) {
        const hw = t.closest('.hw'); if (hw && hw !== d.ph && hw.parentNode === g) { const r = hw.getBoundingClientRect(); const before = r.width > g.clientWidth * 0.7 ? y < r.top + r.height / 2 : (y < r.top + r.height / 2 || x < r.left + r.width / 3); g.insertBefore(d.ph, before ? hw : hw.nextSibling); } else if (!d.ph.parentNode) g.appendChild(d.ph);
        d.ph.style.gridRowEnd = g.classList.contains('home-dense') ? 'span 16' : '';
        txt.textContent = 'Önizleme: bıraktığınızda bu konuma eklenir';
      } else {
        if (d.ph.parentNode) d.ph.remove();
        txt.textContent = d.target === 'grid' ? `Bırakın: en alta eklenir · konum önizlemesi için ${Math.max(1, Math.ceil((HOLD - (Date.now() - d.t0)) / 1000))} sn bekleyin` : d.target === 'link' ? (isHome() ? 'Bırakın: ana sayfanın en altına eklenir' : 'Bırakın: en alta eklenir · beklerseniz ana sayfa açılır') : 'Ana sayfaya veya menüdeki Ana Sayfa’ya sürükleyin';
      }
    }
    function end(drop) {
      const x = d; d = null; clearTimeout(x.holdT); clearTimeout(x.hoverT); clearInterval(x.tick); if (x.es) x.es.stop(); document.body.classList.remove('nav-dragging'); document.querySelectorAll('.pin-target').forEach((e) => e.classList.remove('pin-target'));
      if (!x.on) return; suppressClick = true; setTimeout(() => { suppressClick = false; }, 50); if (x.gh) x.gh.remove();
      if (!drop || !x.target) { if (x.ph) x.ph.remove(); return; }
      let before = null; if (x.ph && x.ph.parentNode) { let n = x.ph.nextElementSibling; while (n && !n.dataset.w) n = n.nextElementSibling; before = n ? n.dataset.w : null; x.ph.remove(); }
      const id = `pin:${x.p.route}`; const was = APP.isPinned(x.p.route);
      if (!was) APP.togglePin(x.p); else toast(`<b>${esc(x.p.title)}</b> ana sayfadaki yeni yerine taşındı`);
      LS.set('homePinPos', { id, before });
      if (isHome()) rerender(); else toast(`<b>${esc(x.p.title)}</b> ana sayfaya sabitlendi`, { action: 'Ana Sayfaya Git', onAction: () => { location.hash = '#/'; } });
    }
    document.addEventListener('dragstart', (e) => { if (e.target.closest && e.target.closest('.sidebar a')) e.preventDefault(); });
    document.addEventListener('pointerdown', (e) => {
      const a = e.target.closest('.sidebar a.nav-leaf, .sidebar a.nav-item'); if (!a || e.button !== 0) return;
      const h = a.getAttribute('href') || ''; if (!h.startsWith('#/') || h === '#/') return;
      d = { a, p: info(a), x: e.clientX, y: e.clientY, on: false, touch: e.pointerType !== 'mouse' };
      if (d.touch) d.holdT = setTimeout(() => { if (d && !d.on) { begin(); place(d.x, d.y); if (navigator.vibrate) navigator.vibrate(15); } }, 400);
    });
    window.addEventListener('pointermove', (e) => {
      if (!d) return;
      if (!d.on) { const dist = Math.hypot(e.clientX - d.x, e.clientY - d.y); if (d.touch) { if (dist > 8) { clearTimeout(d.holdT); d = null; } return; } if (dist < 6) return; begin(); }
      e.preventDefault(); place(e.clientX, e.clientY);
    }, { passive: false });
    window.addEventListener('pointerup', () => { if (d) end(true); });
    window.addEventListener('pointercancel', () => { if (d) end(false); });
    window.addEventListener('keydown', (e) => { if (d && e.key === 'Escape') end(false); });
    document.addEventListener('touchmove', (e) => { if (d && d.on) e.preventDefault(); }, { passive: false });
    document.addEventListener('contextmenu', (e) => { if (d) e.preventDefault(); });
    document.addEventListener('click', (e) => { if (suppressClick && e.target.closest('.sidebar')) { e.preventDefault(); e.stopPropagation(); } }, true);
  })();

  /* ---------------- Ana sayfa bileşen düzeni (taşı / boyutlandır / kaldır) ---------------- */
  let homeEditing = false;
  const HW_NAME = { kural: 'Notlar ve Eksik Veriler', kpi: 'Size Ait İşler', afet: 'Şube Risk Takibi', onay: 'Onay Bekleyen Formlar', hedef: 'Hedef', aksiyon: 'Aksiyon Bekleyenler', hizli: 'Hızlı Erişim', satinalma: 'Bölümümün Satın Alma Talepleri', yaklasan: 'Yaklaşan Tarihler', favori: 'Favori Menüler', son: 'Son Görüntülenenler' };
  const hwLoad = () => Object.assign({ order: [], span: {}, h: {}, hidden: [] }, LS.get('homeLayout', {}));
  function homeLayout(root) {
    const lay = hwLoad();
    const q = (s) => root.querySelector(s);
    const items = [];
    const take = (id, el, def) => { if (el) items.push({ id, el, def, name: el.dataset.wname || HW_NAME[id] || id }); };
    take('kural', q('[data-kural]'), 12);
    // Özet kartları tek tek bileşendir: ayrı ayrı taşınır, boyutlandırılır, kaldırılır
    const kpiBox = q('[data-wid=kpi]'); if (kpiBox) [...kpiBox.children].forEach((c, i) => { c.dataset.wname = (c.querySelector('.kpi-top') || c).textContent.trim(); if (i === 0) c.dataset.tour = 'kpi'; take(`kpi${i}`, c, 3); });
    take('afet', q('[data-wid=afet]'), 12);
    const L = q('[data-left]'), R = q('[data-right]'), B = q('[data-bottom]'), CH = q('[data-charts]');
    take('onay', L.children[0], 8); take('hedef', R.children[0], 4); take('aksiyon', L.children[1], 8); take('hizli', R.children[1], 4);
    root.querySelectorAll('[data-pins] > [data-wid]').forEach((c) => take(c.dataset.wid, c, 6));
    take('satinalma', CH.children[0], 6); take('yaklasan', CH.children[1], 6); take('favori', B.children[0], 6); take('son', B.children[1], 6);
    const byId = new Map(items.map((x) => [x.id, x]));
    const order = lay.order.filter((id) => byId.has(id));
    items.forEach((x, i) => { if (order.includes(x.id)) return; let pos = 0; for (let j = i - 1; j >= 0; j--) { const k = order.indexOf(items[j].id); if (k >= 0) { pos = k + 1; break; } } order.splice(pos, 0, x.id); });
    // Menüden sürükle-bırakla sabitlenen sayfanın yeri: önizlemedeki konum veya en alt
    const pp = LS.get('homePinPos', null);
    if (pp && byId.has(pp.id)) { const i = order.indexOf(pp.id); if (i >= 0) order.splice(i, 1); const j = pp.before ? order.indexOf(pp.before) : -1; if (j >= 0) order.splice(j, 0, pp.id); else order.push(pp.id); lay.hidden = lay.hidden.filter((x) => x !== pp.id); LS.del('homePinPos'); LS.set('homeLayout', { ...hwLoad(), order: order.slice(), hidden: lay.hidden }); lay.order = order.slice(); }
    const isCustom = lay.order.length > 0 || Object.keys(lay.span).length > 0 || Object.keys(lay.h).length > 0;
    const grid = document.createElement('div'); grid.className = 'home-grid' + (homeEditing ? ' home-edit' : '') + (isCustom ? ' home-dense' : ''); grid.dataset.hgrid = ''; grid.title = '';
    const anchor = q('[data-nodata]') || q('.hero'); anchor.after(grid);
    const hidden = [];
    const pack = (w) => {
      if (!w || !w.isConnected || !grid.classList.contains('home-dense')) return;
      const h = w.classList.contains('sized') && w.style.height ? parseFloat(w.style.height) : (w.firstElementChild ? w.firstElementChild.getBoundingClientRect().height : w.getBoundingClientRect().height);
      const next = `span ${Math.max(4, Math.ceil((Math.max(40, h) + 16) / 8))}`;
      if (w.style.gridRowEnd !== next) w.style.gridRowEnd = next;
    };
    const enableDense = () => { if (!grid.classList.contains('home-dense')) { grid.classList.add('home-dense'); [...grid.children].forEach(pack); } };
    if (homeLayout._ro) { homeLayout._ro.disconnect(); homeLayout._ro = null; }
    const ro = window.ResizeObserver ? new ResizeObserver((entries) => {
      requestAnimationFrame(() => entries.forEach((en) => pack(en.target.closest('.hw'))));
    }) : null;
    homeLayout._ro = ro;
    order.forEach((id) => {
      const x = byId.get(id);
      if (lay.hidden.includes(id)) { hidden.push(x); return; }
      const w = document.createElement('div'); w.className = 'hw'; w.dataset.w = id;
      const sp = Math.min(12, Math.max(3, lay.span[id] || x.def)); w.style.gridColumn = `span ${sp}`;
      if (lay.h[id]) { w.style.height = `${lay.h[id]}px`; w.classList.add('sized'); }
      w.appendChild(x.el);
      w.insertAdjacentHTML('beforeend', `<div class="hw-tools"><span class="hw-grip" title="Sürükleyerek Taşı">${icon('grid', 'sm')}</span><b>${esc(x.name)}</b><button type="button" class="hw-x" title="Ana Sayfadan Kaldır">${icon('x', 'sm')}</button></div><span class="hw-rs" title="Sürükleyerek Boyutlandır · Çift Tıkla: Otomatik Yükseklik"></span>`);
      grid.appendChild(w);
      if (ro) ro.observe(x.el);
    });
    ['.home-main', '[data-pins]', '[data-charts]', '[data-bottom]', '[data-wid=kpi]'].forEach((s) => { const e = q(s); if (e) e.remove(); });
    requestAnimationFrame(() => [...grid.children].forEach(pack));
    const save = (fn) => { const l = hwLoad(); fn(l); l.order = [...grid.children].map((w) => w.dataset.w).concat(l.order.filter((id) => !grid.querySelector(`[data-w="${CSS.escape(id)}"]`) && !byId.has(id))).concat(hidden.map((x) => x.id)); l.order = [...new Set(l.order)]; LS.set('homeLayout', l); };
    // düzenleme çubuğu
    if (homeEditing) {
      grid.insertAdjacentHTML('beforebegin', `<div class="home-editbar" data-heditbar>${icon('sliders', 'sm')}<span class="grow">Bileşenleri sol üstteki tutamaçtan sürükleyerek taşıyın, sağ alt köşeden boyutlandırın, çarpı ile kaldırın.</span>${hidden.length ? `<select class="select" data-hadd><option value="">Bileşen Ekle (${hidden.length})</option>${hidden.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select>` : ''}<button class="btn btn-sm" data-hreset>${icon('undo', 'sm')}Varsayılana Dön</button><button class="btn btn-sm btn-primary" data-hdone>${icon('check', 'sm')}Bitti</button></div>`);
      const bar = q('[data-heditbar]');
      bar.querySelector('[data-hdone]').onclick = () => { homeEditing = false; rerender(); };
      bar.querySelector('[data-hreset]').onclick = () => { LS.del('homeLayout'); toast('Ana Sayfa Düzeni Varsayılana Döndü'); rerender(); };
      const add = bar.querySelector('[data-hadd]'); if (add) add.onchange = () => { const id = add.value; if (!id) return; const l = hwLoad(); l.hidden = l.hidden.filter((x) => x !== id); LS.set('homeLayout', l); rerender(); };
    }
    grid.addEventListener('click', (e) => {
      const un = e.target.closest('[data-unpin]'); if (un && !homeEditing) { APP.togglePin({ route: un.dataset.unpin, title: '' }); rerender(); return; }
      const x = e.target.closest('.hw-x'); if (!x) return;
      const id = x.closest('.hw').dataset.w;
      if (id.startsWith('pin:')) { APP.togglePin({ route: id.slice(4), title: '' }); } else { save((l) => { l.hidden = [...new Set(l.hidden.concat(id))]; }); toast('Bileşen Kaldırıldı · Düzenle › Bileşen Ekle ile geri getirebilirsiniz'); }
      rerender();
    });
    // taşıma
    grid.addEventListener('pointerdown', (e) => {
      const grip = e.target.closest('.hw-grip'); const rs = e.target.closest('.hw-rs');
      if (!grip && !rs) return; e.preventDefault();
      const w = (grip || rs).closest('.hw');
      if (grip) {
        enableDense();
        w.classList.add('dragging');
        const eski = w.nextSibling;
        const yerlestir = (x, y) => {
          const t = document.elementFromPoint(x, y); const tw = t && t.closest('.hw');
          if (!tw || tw === w || tw.parentNode !== grid) return;
          const r = tw.getBoundingClientRect(); const wide = r.width > grid.clientWidth * 0.7;
          const before = wide ? y < r.top + r.height / 2 : (y < r.top + r.height * 0.45 && x < r.left + r.width / 2);
          grid.insertBefore(w, before ? tw : tw.nextSibling);
        };
        const es = UI.edgeScroll(() => null, yerlestir);
        const mv = (ev) => { es.move(ev.clientX, ev.clientY); yerlestir(ev.clientX, ev.clientY); };
        const up = (ue) => { es.stop(); document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); w.classList.remove('dragging'); if (ue.type === 'pointercancel') { grid.insertBefore(w, eski); return; } save(() => {}); };
        document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
        return;
      }
      // boyutlandırma
      enableDense();
      try { rs.setPointerCapture && rs.setPointerCapture(e.pointerId); } catch (_) {}
      const gap = parseFloat(getComputedStyle(grid).columnGap) || 16; const colW = (grid.clientWidth + gap) / 12;
      const r0 = w.getBoundingClientRect(); const x0 = e.clientX, y0 = e.clientY;
      const wid = w.dataset.w || '';
      const minH = wid.startsWith('kpi') ? 110 : wid === 'afet' ? 220 : 150;
      let sp = Math.round((r0.width + gap) / colW), h = Math.max(minH, Math.round(r0.height));
      const tag = document.createElement('span'); tag.className = 'hw-size'; w.appendChild(tag); w.classList.add('resizing');
      const show = () => { tag.textContent = `${sp}/12 · ${h} px`; };
      show();
      const mv = (ev) => {
        sp = Math.min(12, Math.max(3, Math.round((r0.width + (ev.clientX - x0) + gap) / colW)));
        h = Math.max(minH, Math.round((r0.height + (ev.clientY - y0)) / 10) * 10);
        w.style.gridColumn = `span ${sp}`; w.style.height = `${h}px`; w.classList.add('sized'); pack(w); show();
      };
      const ilk = { col: w.style.gridColumn, h: w.style.height, sized: w.classList.contains('sized') };
      const up = (ue) => {
        document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
        if (ue.type === 'pointercancel') { w.style.gridColumn = ilk.col; w.style.height = ilk.h; w.classList.toggle('sized', ilk.sized); tag.remove(); w.classList.remove('resizing'); pack(w); return; }
        tag.remove(); w.classList.remove('resizing'); pack(w);
        const id = w.dataset.w; save((l) => { l.span[id] = sp; l.h[id] = h; });
      };
      document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
    });
    grid.addEventListener('dblclick', (e) => { const rs = e.target.closest('.hw-rs'); if (!rs) return; const w = rs.closest('.hw'); w.style.height = ''; w.classList.remove('sized'); w.firstElementChild.dispatchEvent(new Event('hw:auto')); requestAnimationFrame(() => pack(w)); const id = w.dataset.w; save((l) => { delete l.h[id]; }); });
  }

  /* ---------------- Sayaçlar & bildirimler ---------------- */
  const counts = () => ({ ...DB.hafiza(`sayac|${PAGES.vekilOf() || ''}|${ME.ad}`, veriSay), taslak: LS.get('drafts', []).length, rapor: window.RAPOR ? RAPOR.pendingCount() : 0, uyari: window.UYARI ? UYARI.hazirSay() : 0, not: window.KURAL ? KURAL.myNotes().length : 0, notHot: window.KURAL ? KURAL.myNotes().some((n) => n.sonTarih <= DB.ahead(2)) : false });
  // Veriden gelen sayaçlar: sayfa değişince değil, veri değişince yeniden sayılır
  const veriSay = () => ({
    onay: DB.satinAlma.filter((r) => r.phase === 'Onay' && r.onayci === ME.ad).length,
    saMine: DB.satinAlma.filter((r) => r.talepEden === ME.ad).length,
    gorev: DB.grup('gorevler', 'isEmriSahibi', ME.ad).filter((g) => ['Açık', 'Görev Onayda'].includes(g.statu)).length,
    gorevLate: DB.grup('gorevler', 'isEmriSahibi', ME.ad).filter(PAGES.LATE.gorevler).length,
    proje: DB.projeler.filter((p) => p.mimar === ME.ad && ['Devam Ediyor', 'Proje Tanımlandı', 'Beklemede'].includes(p.statu)).length,
    fatura: DB.faturalar.filter((f) => !!PAGES.faCan(f)).length,
    faturaMy: DB.faturalar.filter((f) => f.durum === PAGES.FA_S.my && PAGES.faCan(f) === 'my').length,
    dask: DB.dask.filter((d) => d.durum === 'Süresi Doluyor').length,
    atama: DB.isEmirleri.filter((e) => PAGES.canAssign(e) && PAGES.atamaBekliyor(e)).length,
    eksik: window.KURAL ? KURAL.mine().length : 0,
  });
  function notifications() {
    const list = [];
    DB.satinAlma.filter((r) => r.phase === 'Onay' && r.onayci === ME.ad).forEach((r) => list.push({ id: 'sa-' + r.talNo, tone: 'info', ic: 'cart', text: `<b>${esc(r.talNo)}</b> numaralı form onayınızı bekliyor`, sub: `${esc(r.talepEden)} · ${fmtDate(r.tarih)}`, route: `#/r/sa/${r.talNo}`, d: r.tarih }));
    DB.grup('gorevler', 'isEmriSahibi', ME.ad).filter(PAGES.LATE.gorevler).slice(0, 6).forEach((g) => list.push({ id: 'g-' + g.gorevNo, tone: 'danger', ic: 'alert', text: `<b>${esc(g.gorevNo)}</b> görevinin hedef tarihi aşıldı (${esc(PAGES.sla(g).label)})`, sub: `${esc(g.servis)} · ${esc(g.firma)}`, route: `#/r/gorev/${g.gorevNo}`, d: g.hedef }));
    DB.dask.filter((d) => d.durum === 'Süresi Doluyor').slice(0, 5).forEach((d) => list.push({ id: 'd-' + d.policeNo, tone: 'warning', ic: 'umbrella', text: `DASK poliçesi <b>${fmtDate(d.bitis)}</b> tarihinde sona eriyor`, sub: esc(d.binaAdi), route: '#/m/emlak/dask-policeler', d: d.bitis }));
    DB.faturalar.filter((f) => f.durum === 'Aksiyon Bekliyor' && PAGES.faCan(f) === 'giris').slice(0, 4).forEach((f) => list.push({ id: 'f-' + f.no + (f.iadeNot ? '-iade' : ''), tone: f.iadeNot ? 'danger' : 'warning', ic: 'receipt', text: f.iadeNot ? `<b>${esc(f.no)}</b> faturası size geri gönderildi` : `<b>${esc(f.no)}</b> faturasını kontrol edip muhasebeye gönderin`, sub: f.iadeNot ? esc(f.iadeNot.slice(0, 90)) : `${esc(f.firma)} · ${fmtMoney(f.toplam)}`, route: '#/m/insaat/aksiyon-bekleyen-faturalarim', d: f.tarih }));
    const fmuh = DB.faturalar.filter((f) => f.durum === PAGES.FA_S.muh && PAGES.faCan(f) === 'muh'); if (fmuh.length) list.push({ id: `fmuh-${fmuh.length}-${TODAY}`, tone: 'warning', ic: 'receipt', text: `<b>${fmuh.length}</b> fatura muhasebe kontrolünü bekliyor`, sub: 'Kontrol edip müdür yardımcısına iletin', route: '#/m/insaat/aksiyon-bekleyen-faturalarim', d: TODAY });
    DB.faturalar.filter((f) => f.durum === PAGES.FA_S.my && PAGES.faCan(f) === 'my').slice(0, 5).forEach((f) => list.push({ id: 'fmy-' + f.no, tone: 'warning', ic: 'receipt', text: `<b>${esc(f.no)}</b> faturası onayınızı bekliyor`, sub: `${esc(f.firma)} · ${fmtMoney(f.toplam)} · muhasebe: ${esc(f.muhasebeKontrol || '—')}`, route: '#/m/insaat/onayimdaki-faturalar', d: f.muhasebeTarihi || f.tarih }));
    const atamaN = DB.isEmirleri.filter((e) => PAGES.canAssign(e) && PAGES.atamaBekliyor(e)).length;
    if (atamaN) list.unshift({ id: `atama-${atamaN}-${TODAY}`, tone: 'warning', ic: 'send', text: `<b>${atamaN}</b> iş emri firmaya görev ataması bekliyor`, sub: 'Talep Yönetimi › İş Emirleri', route: '#/m/talep/acik-is-emirlerim?view=atama', d: TODAY });
    if (window.AFET) list.unshift(...AFET.notifications());
    if (window.KURAL) list.unshift(...KURAL.notifications());
    if (window.RAPOR) list.push(...RAPOR.notifications());
    if (window.TADILAT && !isSubeUser()) list.unshift(...TADILAT.notifications());
    if (!isSubeUser()) list.unshift(...FIRMADONUS.bildirimler());
    if (window.YETKI) list.unshift(...YETKI.notifications());
    tadilatHatirlat().forEach(({ p, d, w }) => list.unshift({ id: `tm-${p.kod}-${w}`, tone: d <= 7 ? 'danger' : 'warning', ic: 'send', text: `<b>${esc(p.ad)}</b>: hizmete başlamaya ${d === 0 ? 'bugün' : `${d} gün`} kaldı. Tadilat programı mailini ilettiniz mi?`, sub: `${w === 2 ? '2 hafta' : '1 hafta'} kala hatırlatma · Hizmete başlama ${fmtDate(p.hizmeteBaslama)}`, route: `#/r/proje/${p.kod}?tab=zaman`, d: TODAY, acts: [['evet', 'İlettim', 'btn-success'], ['hayir', 'Hayır', ''], ['mail', 'Maili Oluştur', 'btn-primary']], act: (k) => tadilatCevap(p, w, k) }));
    const read = new Set(LS.get('read', []));
    return list.map((n) => ({ ...n, unread: !read.has(n.id) }));
  }
  /* ---------------- Üst bar: eksik veri ve risk radarı ---------------- */
  const LEAF_OF = { subeler: '#/m/emlak/sube-kartlari', binalar: '#/m/emlak/bina-kartlari', projeler: '#/m/insaat/tum-projeler', gayrimenkuller: '#/m/emlak/tum-gayrimenkuller', gorevler: '#/m/talep/aksiyon-bekleyen-gorevler', vergi: '#/m/emlak/vergi-odemeleri', dask: '#/m/emlak/dask-policeler', beyanlar: '#/m/emlak/beyannameler' };
  const DS_TR = { subeler: 'Şubeler', binalar: 'Binalar', projeler: 'Projeler', gayrimenkuller: 'Gayrimenkuller', gorevler: 'Görevler', vergi: 'Emlak Vergisi' };
  // Radar kapsamı: çalışan kendi sayılarını görür; amir / yönetici Benim / Ekibim / Tümü arasında seçer
  function radarData() { const names = scopeNames(); return DB.hafiza(`radar|${names ? [...names].join('|') : 'tumu'}`, () => radarHesap(names)); }
  function radarHesap(names) {
    const mineOf = (v) => !names || names.has(v);
    const eksik = (window.KURAL ? KURAL.all() : []).map((x) => (names ? { ...x, its: x.its.filter((it) => names.has(it.sorumlu)) } : x)).filter((x) => x.its.length).map((x) => ({ ...x, n: x.its.length }));
    const by = {}; const byD = {}; let alan = 0;
    eksik.forEach((x) => { by[x.ds] = by[x.ds] || { kayit: 0, alan: 0 }; by[x.ds].kayit++; by[x.ds].alan += x.n; alan += x.n; x.its.forEach((it) => { byD[it.d] = (byD[it.d] || 0) + 1; }); });
    const g7 = DB.gorevler.filter((g) => g.hedef && g.hedef < TODAY && mineOf(g.isEmriSahibi) && PAGES.LATE.gorevler(g) && UI.daysBetween(g.hedef, TODAY) > 7);
    const lp = DB.projeler.filter((p) => PAGES.LATE.projeler(p) && (!names || [p.mimar, p.insaatMuh, p.makinaMuh, p.elektrikMuh].some((x) => names.has(x)))); const lv = names ? [] : DB.vergi.filter(PAGES.LATE.vergi);
    return { eksik, by, byD, alan, gec: { gorevler: g7.length, projeler: lp.length, vergi: lv.length }, gecN: g7.length + lp.length + lv.length };
  }
  function renderRadar() {
    const host = $('#radar'); if (!host) return;
    if (!DB.hasData() || isSubeUser()) { host.innerHTML = ''; return; }
    const d = radarData();
    host.innerHTML = `<button class="radar-pill ${d.alan ? 'warn' : 'ok'}" data-rd="eksik" title="Zorunlu alanları boş kalan kayıtlar: tıklayınca dökümü açılır">${icon('alert', 'sm')}<b class="num">${fmtInt(d.alan)}</b><span class="rl">Eksik Veri</span></button><button class="radar-pill ${d.gecN ? 'danger' : 'ok'}" data-rd="gec" title="7 günü aşan görev gecikmeleri, hedefi geçmiş projeler ve gecikmiş vergi taksitleri">${icon('clock', 'sm')}<b class="num">${fmtInt(d.gecN)}</b><span class="rl">Kritik Gecikme</span></button>`;
    host.onclick = (e) => {
      const b = e.target.closest('[data-rd]'); if (!b) return; const x = radarData(); const box = document.createElement('div');
      const scopeHtml = canScope() ? `<div class="dd-label">Kapsam</div><div style="padding:2px 8px 8px">${scopeSel()}</div><div class="dd-sep"></div>` : `<div class="dd-label">Kapsam: yalnızca sizin sorumluluğunuz</div><div class="dd-sep"></div>`;
      if (b.dataset.rd === 'eksik') box.innerHTML = scopeHtml + `<div class="dd-label">Eksik Veri · Kayıt Türüne Göre</div>${Object.entries(x.by).map(([ds, v]) => `<a class="dd-item" href="${LEAF_OF[ds]}?view=eksik">${icon('filter', 'sm')}<span class="grow">${esc(DS_TR[ds] || ds)}</span><small class="muted">${fmtInt(v.kayit)} kayıt · ${fmtInt(v.alan)} alan</small></a>`).join('') || '<div class="dd-item muted">Eksik veri yok</div>'}<div class="dd-sep"></div><div class="dd-label">Disipline Göre</div>${Object.entries(x.byD).map(([dd, n]) => `<a class="dd-item" href="#/eksik?d=${encodeURIComponent(dd)}&k=tum">${icon('user', 'sm')}<span class="grow">${esc(dd)}</span><small class="muted">${fmtInt(n)} alan</small></a>`).join('')}${ME.disiplin ? `<div class="dd-sep"></div><a class="dd-item" href="#/eksik">${icon('checkCircle', 'sm')}Sorumluluğumdaki Eksikler</a>` : ''}`;
      else box.innerHTML = scopeHtml + `<div class="dd-label">Kritik Gecikmeler</div>${[['gorevler', '7 Günü Aşan Görev Gecikmesi'], ['projeler', 'Hedef Bitişi Geçmiş Proje'], ['vergi', 'Gecikmiş Vergi Taksiti']].map(([ds, l]) => `<a class="dd-item" href="${LEAF_OF[ds]}?view=geciken">${icon('alert', 'sm')}<span class="grow">${l}</span><b class="num">${fmtInt(x.gec[ds])}</b></a>`).join('')}<div class="dd-sep"></div><a class="dd-item" href="#/takvim?view=gecmis">${icon('clock', 'sm')}Vade Takviminde Süresi Geçmişler</a>`;
      box.addEventListener('click', (ev) => { if (ev.target.closest('a')) closeDropdown(); });
      dropdown(b, box, { align: 'left' });
    };
  }
  APP.refreshRadar = renderRadar;
  /* ---------------- Üst bar: otomatik kayıt ve son yedek zamanı ---------------- */
  const ago = (iso) => { if (!iso) return null; const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? 'az önce' : m < 60 ? `${m} dk önce` : m < 1440 ? `${Math.round(m / 60)} sa önce` : `${Math.round(m / 1440)} gün önce`; };
  function renderSaveState() {
    const b = $('#saveState'); if (!b) return;
    if (!DB.hasData()) { b.innerHTML = ''; b.style.display = 'none'; return; }
    const s = DB.saveInfo(); const last = [s.lastBackup, s.lastExport].filter(Boolean).sort().pop();
    const stale = !s.lastBackup || Date.now() - new Date(s.lastBackup) > 7 * 864e5;
    b.style.display = ''; b.className = `save-state ${stale ? 'warn' : ''}`;
    b.innerHTML = `<span class="ss-1">${icon('checkCircle', 'sm')}${s.lastSave ? `Kaydedildi ${s.lastSave.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}` : SUNUCU ? 'Sunucuda Kayıtlı' : 'Tarayıcıda Kayıtlı'}</span><span class="ss-2">${s.lastBackup ? `Son Yedek: ${ago(s.lastBackup)}` : 'Yedek Alınmadı'}${s.lastExport && s.lastExport !== s.lastBackup ? ` · Son Dışa Aktarma: ${ago(s.lastExport)}` : ''}</span>`;
    b.title = `Değişiklikler her düzenlemede ${SUNUCU ? 'kurum sunucusuna' : 'bu tarayıcıya (IndexedDB)'} otomatik kaydedilir.\nSon tam yedek: ${s.lastBackup ? new Date(s.lastBackup).toLocaleString('tr-TR') : 'yok'}\nSon dışa aktarma: ${last ? new Date(last).toLocaleString('tr-TR') : 'yok'}\nTıklayın: Veri Dosyasını Yedekle`;
  }
  window.addEventListener('db:saved', renderSaveState); window.addEventListener('db:backup', renderSaveState);

  /* ---------------- Yazdırma: koyu temada da siyah yazı, beyaz kâğıt ---------------- */
  let yazTema = null;
  window.addEventListener('beforeprint', () => { const k = document.documentElement; if (k.dataset.theme === 'dark') { yazTema = 'dark'; k.classList.add('yazdiriliyor'); k.dataset.theme = 'light'; } });
  window.addEventListener('afterprint', () => { if (yazTema) { const k = document.documentElement; k.dataset.theme = yazTema; yazTema = null; requestAnimationFrame(() => k.classList.remove('yazdiriliyor')); } });

  /* ---------------- Geri al (Ctrl+Z) ---------------- */
  APP.undo = () => {
    const g = DB.undo(); if (!g) { toast('Geri alınacak değişiklik yok', { type: 'warn' }); return false; }
    toast(`${g.ops.length > 1 ? `${g.ops.length} değişiklik` : 'Son değişiklik'} geri alındı`); renderNav(); rerender(); return true;
  };
  // Bildirimdeki düğme yalnızca o bildirimin işlemini geri alır (aradan geçen başka işlemlere dokunmaz)
  const bildirilen = new WeakSet();
  APP.undoToast = (msg, after) => {
    const g = DB.sonIslem(); if (!g || bildirilen.has(g)) { toast(msg); return; } bildirilen.add(g);
    toast(msg, { action: 'Geri Al', ms: 9000, onAction: () => { if (DB.undo(g)) { toast('Değişiklik geri alındı'); after ? after() : rerender(); renderNav(); } else toast('Bu kayıt sonradan yeniden değişti; geri almak için Ctrl+Z ile sırayla ilerleyin', { type: 'warn', ms: 6000 }); } });
  };
  /* ---------------- İş özetine kayıt ekleme ---------------- */
  APP.addToOzet = (ds, rows) => {
    const cur = LS.get('ozetSecim', []); const key = DB.KEYS[ds]; let n = 0;
    rows.forEach((r) => { const id = String(r[key]); if (!cur.some((x) => x.ds === ds && String(x.id) === id)) { cur.push({ ds, id }); n++; } });
    LS.set('ozetSecim', cur.slice(-60)); renderNav();
    toast(`${n} kayıt iş özetine eklendi`, { action: 'Özeti Aç', onAction: () => { location.hash = '#/ozet'; } });
  };

  /* Tadilat programı maili: hizmete başlamaya 2 hafta ve 1 hafta kala birer kez sorulur. “İlettim” hatırlatmayı bitirir;
     “Hayır” veya cevapsız kalırsa bir sonraki haftada (1 hafta kala) yeniden sorulur. */
  function tadilatHatirlat() {
    const hayir = LS.get('tmHayir', []);
    return DB.projeler.filter((p) => p.mimar === ME.ad && p.hizmeteBaslama && !p.tadilatMail && !['Proje İptal', 'Proje Tamamlandı'].includes(p.statu)).map((p) => { const d = UI.daysBetween(TODAY, p.hizmeteBaslama); if (d < 0 || d > 14) return null; const w = d <= 7 ? 1 : 2; return hayir.includes(`${p.kod}:${w}`) ? null : { p, d, w }; }).filter(Boolean);
  }
  APP.tadilatHatirlat = tadilatHatirlat;
  function tadilatCevap(p, w, k) {
    if (k === 'evet') { DB.update('projeler', p.kod, { tadilatMail: TODAY }); toast(`<b>${esc(p.ad)}</b>: tadilat maili iletildi olarak kaydedildi, hatırlatma sonlandı`); }
    if (k === 'hayir') { LS.set('tmHayir', [...new Set(LS.get('tmHayir', []).concat(`${p.kod}:${w}`))]); toast(w === 2 ? 'Tamam; hizmete başlamaya 1 hafta kala yeniden hatırlatılacak' : 'Hatırlatma kapatıldı. Maili proje kartındaki Zaman Çizelgesi sekmesinden oluşturabilirsiniz.', { type: 'warn', ms: 6000 }); }
    if (k === 'mail') location.hash = `#/r/proje/${p.kod}?tab=zaman&mail=1`;
  }
  function updateBell() { const n = notifications().filter((x) => x.unread).length; const b = $('#notifBtn'); if (!b) return; const old = b.querySelector('.dot-badge'); old && old.remove(); if (n) b.insertAdjacentHTML('beforeend', `<span class="dot-badge">${n > 99 ? '99+' : n}</span>`); }
  function openNotifs(anchor) {
    const list = notifications();
    const box = document.createElement('div');
    box.innerHTML = `<div class="np-head"><b>Bildirimler</b><button class="btn btn-sm btn-ghost" data-all>${icon('mail', 'sm')}Tümünü okundu say</button></div><div>${list.length ? list.map((n) => `<div class="notif ${n.unread ? 'unread' : ''}" data-id="${esc(n.id)}" data-route="${esc(n.route)}" tabindex="0"><span class="n-ic ${n.tone}">${icon(n.ic, 'sm')}</span><div class="n-t">${n.text}<small>${n.sub}</small>${n.acts ? `<div class="n-acts">${n.acts.map(([k, l, c]) => `<button class="btn btn-sm ${c || ''}" data-nact="${k}">${esc(l)}</button>`).join('')}</div>` : ''}</div></div>`).join('') : `<div class="empty"><div class="ill">${icon('bell', 'lg')}</div><b>Her şey yolunda</b>Yeni bildiriminiz yok.</div>`}</div>`;
    const dd = dropdown(anchor, box, { cls: 'notif-panel' });
    dd.addEventListener('click', (e) => {
      const na = e.target.closest('[data-nact]');
      if (na) { e.stopPropagation(); const id = na.closest('.notif').dataset.id; const n = list.find((x) => x.id === id); const h0 = location.hash; LS.set('read', [...new Set(LS.get('read', []).concat(id))]); closeDropdown(); if (n && n.act) n.act(na.dataset.nact); renderNav(); updateBell(); if (location.hash === h0) rerender(); return; }
      if (e.target.closest('[data-all]')) { LS.set('read', list.map((n) => n.id)); dd.querySelectorAll('.notif').forEach((x, i) => { x.style.setProperty('--i', Math.min(i, 12)); if (x.classList.contains('unread')) x.classList.add('okundu'); x.classList.remove('unread'); }); const ab = e.target.closest('[data-all]'); ab.classList.add('ok'); ab.innerHTML = `${icon('checkCircle', 'sm')}Tümü okundu`; updateBell(); return; }
      const n = e.target.closest('.notif'); if (n) { LS.set('read', [...new Set(LS.get('read', []).concat(n.dataset.id))]); closeDropdown(); location.hash = n.dataset.route; updateBell(); }
    });
  }

  /* ---------------- Menü ---------------- */
  const openMods = new Set(LS.get('openMods', []));
  const navGroups = LS.get('navGroups', {}); // { 'modül/grup': true|false } — kullanıcının açtığı/kapattığı gruplar
  const closedMods = new Set();
  let navQuery = '';
  let lastNavRoute = '';
  const TOP_ICON = { 'bina-kartlari': 'building', 'sube-kartlari': 'store', 'tum-gayrimenkuller': 'grid', 'aday-gayrimenkuller': 'flag', yeni: 'plus' };
  // Arama eşleşmesi: eş anlamlılar ve ekli yazımlar (lojmanları → lojman) da bulunur
  const ES = { atm: ['bankamatik'], mulk: ['banka mali'], tapulu: ['mulk'], sigorta: ['dask'], sigortasiz: ['sigortasi olmayan'], beyan: ['beyanname'], satilik: ['satis listesinde'], tabela: ['reklam'], demirbas: ['sabit kiymet'] };
  const aramaUyar = (hay, t) => hay.includes(t) || (ES[t] || []).some((e) => hay.includes(e)) || (t.length > 6 && hay.includes(t.replace(/(larini|lerini|larin|lerin|lari|leri|lar|ler|nin|si|i)$/, '')));
  function currentRoute() { return location.hash || '#/'; }
  function renderNav(opts = {}) {
    const nav = $('#nav'); if (!nav) return;
    const prevScroll = nav.scrollTop;
    const c = counts(); const r = currentRoute(); const rp = r.split('?')[0];
    const routeChanged = rp !== lastNavRoute;
    lastNavRoute = rp;
    const terms = norm(navQuery.trim()).split(/\s+/).filter(Boolean); const q = terms.length > 0;
    const hl = (s) => { if (!q) return esc(s); const n = norm(s); let best = null; terms.forEach((t) => { const i = n.indexOf(t); if (i >= 0 && (!best || t.length > best[1])) best = [i, t.length]; }); if (!best) return esc(s); const [i, len] = best; return esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + len)) + '</mark>' + esc(s.slice(i + len)); };
    const leafHref = (m, l) => l.href || `#/m/${m.id}/${l.id}`;
    const LB = { 'talep/acik-is-emirlerim': [c.atama, 'warn'], 'satinalma/onayimda': [c.onay, 'danger'], 'satinalma/olusturdugum': [c.taslak, ''], 'talep/aksiyon-bekleyen-gorevlerim': [c.gorev, c.gorevLate ? 'danger' : 'warn'], 'insaat/aksiyon-bekleyen-faturalarim': [c.fatura, 'warn'], 'insaat/onayimdaki-faturalar': [c.faturaMy, 'danger'], 'insaat/aksiyon-bekleyen-projelerim': [c.proje, ''] };
    APP.navSayi = () => LB;
    const lb = (m, l) => LB[`${m.id}/${l.id}`] || [0, ''];
    const matches = (m, g, l) => { const hay = norm(`${m.label} ${g ? g.group : ''} ${l.label} ${l.kw || ''}`); return terms.every((t) => aramaUyar(hay, t)); };
    const leafHtml = (m, l, top) => { const [n, tone] = lb(m, l); return `<a class="nav-leaf ${top ? 'top' : ''} ${rp === leafHref(m, l) ? 'active' : ''}" href="${leafHref(m, l)}" data-mid="${esc(m.id)}" data-lid="${esc(l.id)}" data-ic="${esc(l.icon || m.icon || 'file')}" title="${esc(l.desc || l.label)}">${top ? icon(TOP_ICON[l.id] || 'file', 'sm') : ''}<span class="nl">${hl(l.label)}</span>${n ? `<span class="nb ${tone}">${n}</span>` : ''}</a>`; };
    const favs = LS.get('favs', []);
    let html = `<a class="nav-item ${rp === '#/' || rp === '#' ? 'active' : ''}" href="#/">${icon('home')}<span class="label">Ana Sayfa</span></a>`;
    renderNavFoot(rp);
    // Şube kullanıcısı (talep sahibi): yalnızca talep ekranları
    if (isSubeUser()) {
      const ts = subeTalepler(); const acik = ts.filter((t) => t.durum === 'Açık').length;
      html += `<div class="nav-section">Şube Talepleri</div><a class="nav-item ${rp === '#/taleplerim' && !r.includes('d=') ? 'active' : ''}" href="#/taleplerim">${icon('inbox')}<span class="label">Tüm Talepler</span><span class="nb">${ts.length}</span></a><a class="nav-item ${r.includes('#/taleplerim?d=') ? 'active' : ''}" href="#/taleplerim?d=Açık">${icon('clock')}<span class="label">Açık Talepler</span>${acik ? `<span class="nb warn">${acik}</span>` : ''}</a><a class="nav-item ${rp === '#/ozet' ? 'active' : ''}" href="#/ozet">${icon('printer')}<span class="label">İş Özeti</span></a>
        <div class="nav-section">Şube Bilgileri</div>${[['sabit', 'layers', 'Sabit Kıymetler'], ['reklam', 'flag', 'Reklam Bilgileri'], ['plan', 'file', 'Kat, Tahliye ve Erişilebilirlik Planları'], ['foto', 'image', 'Şube Fotoğrafları']].map(([t, ic, l]) => `<a class="nav-item ${r === `#/sube-bilgi?tab=${t}` || (t === 'sabit' && rp === '#/sube-bilgi' && !r.includes('tab=')) ? 'active' : ''}" href="#/sube-bilgi?tab=${t}">${icon(ic)}<span class="label">${l}</span></a>`).join('')}
        <div class="nav-section">Yeni Talep</div><button class="nav-item" data-nt="urun">${icon('cart')}<span class="label">Yeni Ürün Talebi</span></button><button class="nav-item" data-nt="ariza">${icon('wrench')}<span class="label">Bakım / Onarım / Arıza</span></button>`;
      nav.innerHTML = html; renderRadar(); renderSaveState(); updateBell(); return;
    }
    if (!q) {
      const mine = [['#/m/satinalma/onayimda', 'inbox', 'Onayımdaki formlar', c.onay, 'danger'], ['#/?not=1', 'send', 'Yönetici notlarım', c.not, c.notHot ? 'danger' : 'warn'], ['#/eksik', 'alert', 'Eksik verilerim', c.eksik, 'warn'],['#/m/talep/acik-is-emirlerim?view=atama', 'send', 'Görev ataması bekleyenler', c.atama, 'warn'], ['#/raporlar', 'download', 'Hazır raporlar', c.rapor, ''],['#/m/talep/aksiyon-bekleyen-gorevlerim', 'clipboard', 'Bekleyen görevlerim', c.gorev, c.gorevLate ? 'danger' : 'warn'], ['#/m/insaat/aksiyon-bekleyen-faturalarim', 'receipt', 'Bekleyen faturalarım', c.fatura, 'warn'], ['#/m/insaat/onayimdaki-faturalar', 'check', 'Onayımı bekleyen faturalar', c.faturaMy, 'danger'], ['#/m/insaat/aksiyon-bekleyen-projelerim', 'crane', 'Aktif projelerim', c.proje, ''], ['#/m/satinalma/olusturdugum', 'edit', 'Taslak formlarım', c.taslak, '']].filter((x) => x[3] > 0);
      const oz = LS.get('ozetSecim', []).length; mine.unshift(['#/ozet', 'printer', 'İş Özeti', oz, '']);
      if (mine.length) html += `<div class="nav-section">İşlerim</div>${mine.map(([h, ic, t, n, tone]) => `<a class="nav-item ${rp === h ? 'active' : ''}" href="${h}" title="${esc(t)}">${icon(ic)}<span class="label">${esc(t)}</span>${n ? `<span class="nb ${tone}">${n}</span>` : ''}</a>`).join('')}`;
      if (favs.length) html += `<div class="nav-section">Favoriler</div>${favs.slice(0, 6).map((f) => `<a class="nav-item ${rp === f.route ? 'active' : ''}" href="${safeHref(f.route)}" title="${esc(f.title)}">${icon('star', 'sm')}<span class="label">${esc(f.title)}</span></a>`).join('')}`;
    }
    html += `<div class="nav-section">${q ? 'Menüde bulunanlar' : 'Modüller'}</div>`;
    let found = 0;
    PAGES.MODULES.forEach((m) => {
      const active = r.startsWith(`#/m/${m.id}/`) || (m.id === 'satinalma' && (r.startsWith('#/sa/') || r.startsWith('#/r/sa/'))) || (m.id === 'emlak' && /^#\/r\/(gm|bina|sube)\//.test(r)) || (m.id === 'insaat' && r.startsWith('#/r/proje/')) || (m.id === 'talep' && r.startsWith('#/r/gorev/'));
      const open = q ? true : openMods.has(m.id) ? true : closedMods.has(m.id) ? false : active;
      let inner = '';
      m.tree.forEach((n) => {
        if (!n.group) { if (!q || matches(m, null, n)) { inner += leafHtml(m, n, true); found++; } return; }
        const items = n.items.filter((l) => (!l.yonetici || APP.isYonetici()) && (!q || matches(m, n, l))); if (!items.length) return; found += items.length;
        const gk = `${m.id}/${n.group}`; const hasActive = n.items.some((l) => rp === leafHref(m, l));
        const gOpen = q || (gk in navGroups ? navGroups[gk] : hasActive);
        const sum = n.items.reduce((s, l) => s + lb(m, l)[0], 0); const hot = n.items.some((l) => lb(m, l)[0] && lb(m, l)[1] === 'danger');
        inner += `<button class="nav-group-title ${gOpen ? 'open' : ''} ${hasActive ? 'has-active' : ''}" data-group="${esc(gk)}" aria-expanded="${gOpen}" title="${esc(n.desc || n.group)}">${icon(n.icon || 'layers', 'sm gi')}<span class="gl">${hl(n.group)}</span>${!gOpen && sum ? `<span class="nb ${hot ? 'danger' : ''}">${sum}</span>` : `<span class="gc">${n.items.length}</span>`}${icon('chevRight', 'sm chev')}</button>${gOpen ? `<div class="nav-group-items">${items.map((l) => leafHtml(m, l)).join('')}</div>` : ''}`;
      });
      if (q && !inner) return;
      const badgeN = m.id === 'satinalma' ? c.onay : m.id === 'talep' ? c.gorevLate : 0;
      html += `<button class="nav-item ${open ? 'open' : ''} ${active && !open ? 'active' : ''}" data-mod="${esc(m.id)}" aria-expanded="${open}" title="${esc(m.label)} — ${esc(m.desc || '')}">${icon(m.icon)}<span class="label">${esc(m.label)}</span>${badgeN && !open ? `<span class="cnt">${badgeN}</span>` : ''}${icon('chevRight', 'sm chev')}</button>${open ? `<div class="nav-tree">${inner}</div>` : ''}`;
    });
    if (q && !found) html += `<div class="nav-empty">“${esc(navQuery.trim())}” menüde bulunamadı.<button class="btn btn-sm" data-palette>${icon('search', 'sm')}Kayıtlarda ara</button></div>`;
    if (!q) html += `<div class="nav-section">Diğer</div><a class="nav-item ${rp === '#/atolye' ? 'active' : ''}" href="#/atolye">${icon('table')}<span class="label">Atölye</span></a><a class="nav-item ${rp === '#/raporlar' ? 'active' : ''}" href="#/raporlar" data-ic="calendar">${icon('calendar')}<span class="label">Otomatik Raporlama</span></a><a class="nav-item ${rp === '#/uyarilar' ? 'active' : ''}" href="#/uyarilar" data-ic="mail">${icon('mail')}<span class="label">E-posta Uyarıları</span>${c.uyari ? `<span class="nb">${c.uyari}</span>` : ''}</a><a class="nav-item ${rp === '#/menkuller' ? 'active' : ''}" href="#/menkuller" data-ic="box">${icon('box')}<span class="label">Depo Menkulleri</span></a><a class="nav-item ${rp === '#/takvim' ? 'active' : ''}" href="#/takvim">${icon('clock')}<span class="label">Vade Takvimi</span></a>`;
    nav.innerHTML = html;
    renderRadar(); renderSaveState();
    if (opts.preserveScroll || !routeChanged) {
      nav.scrollTop = prevScroll;
    } else {
      const al = nav.querySelector('.nav-leaf.active'); if (al && !navQuery) { const nr = nav.getBoundingClientRect(), ar = al.getBoundingClientRect(); if (ar.top < nr.top || ar.bottom > nr.bottom) al.scrollIntoView({ block: 'center' }); }
    }
    updateBell();
    document.querySelectorAll('.bottom-nav a').forEach((a) => a.classList.toggle('active', a.dataset.m ? r.includes(`/${a.dataset.m}/`) || (a.dataset.m === 'satinalma' && r.startsWith('#/sa')) : r === '#/'));
  }
  // Menü alt bölümü (Menüyü daralt'ın üstünde, çizgiyle ayrılmış): Hızlı Gezinti Turu, Kullanım Kılavuzu, Ayarlar
  function renderNavFoot(rp) {
    const f = $('#navFoot'); if (!f) return;
    const yp = window.YETKI && YETKI.isAdmin() ? YETKI.pending().length : 0;
    f.innerHTML = `${window.YETKI && YETKI.isAdmin() ? `<a class="nav-item ${rp === '#/yetkiler' ? 'active' : ''}" href="#/yetkiler" title="Kullanıcılar ve Yetkiler">${icon('key')}<span class="label">Kullanıcılar ve Yetkiler</span>${yp ? `<span class="nb warn">${yp}</span>` : ''}</a>` : ''}<button class="nav-item" data-navtour title="Hızlı Gezinti Turu">${icon('compass')}<span class="label">Hızlı Gezinti Turu</span></button><a class="nav-item ${rp === '#/kilavuz' ? 'active' : ''}" href="#/kilavuz" title="Kullanım Kılavuzu">${icon('book')}<span class="label">Kullanım Kılavuzu</span></a><a class="nav-item ${rp === '#/ayarlar' ? 'active' : ''}" href="#/ayarlar" title="Ayarlar">${icon('sliders')}<span class="label">Ayarlar</span></a><button type="button" class="nav-item collapse-btn" id="collapseBtn" title="${daraltAd()}">${icon('panel')}<span class="label">${daraltAd()}</span></button>`;
  }
  const daraltAd = () => ($('#app') && $('#app').classList.contains('collapsed') ? 'Menüyü genişlet' : 'Menüyü daralt');
  APP.refreshNav = renderNav;
  // Menü ağacının tamamını küçült: tüm modüller ve alt gruplar kapanır (menü başlığına tıklayınca veya kısayolla)
  APP.collapseTree = () => {
    openMods.clear(); PAGES.MODULES.forEach((m) => { closedMods.add(m.id); m.tree.forEach((n) => { if (n.group) navGroups[`${m.id}/${n.group}`] = false; }); });
    LS.set('openMods', []); LS.set('navGroups', navGroups);
    const f = $('#navFilter'); if (f && f.value) { f.value = ''; navQuery = ''; }
    renderNav(); const nav = $('#nav'); if (nav) nav.scrollTop = 0;
  };

  /* Proje yönetimi simgesi (kanban panosu) */
  const BRAND_ICON = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 7v7M12 7v4M16 7v10"/></svg>`;

  /* ---------------- Kabuk ---------------- */
  function shellHtml() {
    return `<div class="app ${LS.get('collapsed', false) ? 'collapsed' : ''}" id="app">
      <aside class="sidebar" id="sidebar" aria-label="Ana menü">
        <button type="button" class="brand" id="brandBtn" title="Ana sayfaya git ve menü ağacını küçült"><div class="brand-mark" aria-hidden="true">${BRAND_ICON}</div><div class="brand-text"><b>İşleyiş Portal</b><small>İnşaat & Gayrimenkul · Satın Alma</small></div></button><button type="button" class="side-ok" id="sideOk" title="Menüyü daralt / genişlet" aria-label="Menüyü daralt / genişlet">${icon('chevLeft', 'sm')}</button>
        <div class="side-mid"><div class="side-search"><div class="input-icon">${icon('search', 'sm')}<input class="input" id="navFilter" placeholder="Menüde ara…" aria-label="Menüde ara"></div></div>
        <nav class="nav" id="nav"></nav></div>
        <div class="nav-foot" id="navFoot"></div>
      </aside>
      <div class="main">
        <header class="topbar">
          <button class="icon-btn menu-toggle" id="menuBtn" aria-label="Menüyü aç">${icon('menu')}</button><a class="top-brand brand-mark" id="topBrandBtn" href="#/" aria-label="İşleyiş Portal Ana Sayfa" title="Ana sayfaya git ve menü ağacını küçült">${BRAND_ICON}</a>
          <button class="search-trigger" id="searchBtn" aria-label="Ara">${icon('search', 'sm')}<span class="grow"><span class="st-long">Bina, şube, proje, form ara…</span><span class="st-short">Ara…</span></span><span class="kbd-wrap row" style="gap:3px"><span class="kbd">Ctrl</span><span class="kbd">K</span></span></button>
          <div class="top-actions">
            <span id="radar" class="radar" data-tour="radar"></span>
            <button class="save-state" id="saveState" title="Otomatik kayıt ve son yedek / dışa aktarma zamanı"></button>
            <span id="vekaletPill"></span>
            <span class="clock" id="clock"></span>
            <button class="icon-btn" id="autoBtn" title="Otomasyonlar (OTO Çalıştır)">${icon('zap')}</button>
            <button class="icon-btn" id="themeBtn" title="Tema"></button>
            <button class="icon-btn" id="notifBtn" title="Bildirimler" aria-label="Bildirimler">${icon('bell')}</button>
            <button class="user-btn" id="userBtn" aria-label="Kullanıcı menüsü"><span class="avatar">${esc(ME.initials)}</span><span class="meta"><b>${esc(ME.ad)}</b><small>${esc(ME.unvan)} · ${esc(ME.sicil)}</small></span>${icon('chevDown', 'sm')}</button>
          </div>
        </header>
        <main class="content" id="content" tabindex="-1"></main>
      </div>
      <nav class="bottom-nav" aria-label="Hızlı gezinme"><a href="#/">${icon('home')}Ana Sayfa</a><a href="#/m/insaat/tum-projeler" data-m="insaat">${icon('crane')}İnşaat</a><a href="#/m/emlak/bina-kartlari" data-m="emlak">${icon('building')}Emlak</a><a href="#/m/talep/aksiyon-bekleyen-gorevlerim" data-m="talep">${icon('wrench')}Talep</a><a href="#/m/satinalma/olusturdugum" data-m="satinalma">${icon('cart')}Satın Alma</a></nav>
    </div>`;
  }
  function mountShell() {
    document.body.innerHTML = shellHtml();
    applyTheme();
    const app = $('#app');
    $('#nav').addEventListener('click', (e) => {
      const m = e.target.closest('[data-mod]');
      if (m) {
        const id = m.dataset.mod;
        if (app.classList.contains('collapsed')) { app.classList.remove('collapsed'); LS.set('collapsed', false); openMods.add(id); closedMods.delete(id); }
        else if (m.classList.contains('open')) { openMods.delete(id); closedMods.add(id); }
        else { openMods.add(id); closedMods.delete(id); }
        LS.set('openMods', [...openMods]); renderNav({ preserveScroll: true }); return;
      }
      const g = e.target.closest('[data-group]'); if (g) { if (navQuery.trim()) return; navGroups[g.dataset.group] = !g.classList.contains('open'); LS.set('navGroups', navGroups); renderNav({ preserveScroll: true }); return; }
      if (e.target.closest('[data-palette]')) { openPalette(navQuery.trim()); return; }
      // İşlerim / Favoriler kısayolu: menü ağacı o sayfanın modülüne ve grubuna açılır, diğer her şey kapanır
      const sc = e.target.closest('a.nav-item[href^="#/m/"]'); if (sc) { focusTree(sc.getAttribute('href')); renderNav(); }
      const nt = e.target.closest('[data-nt]'); if (nt) { newSubeTalep(nt.dataset.nt); return; }
      if (e.target.closest('a')) closeNav();
    });
    // Menüyü daralt / genişlet: alttaki düğme ve menünün sağ üstünde, üzerine gelince görünen ok
    const daralt = () => { if (window.HAREKET) HAREKET.onizlemeKapat(); app.classList.toggle('collapsed'); LS.set('collapsed', app.classList.contains('collapsed')); const b = $('#collapseBtn'); b.title = daraltAd(); b.querySelector('.label').textContent = daraltAd(); };
    $('#sideOk').onclick = daralt;
    $('#navFoot').addEventListener('click', (e) => { if (e.target.closest('#collapseBtn')) { daralt(); return; } if (e.target.closest('[data-navtour]')) startTour(); if (e.target.closest('a,button')) closeNav(); });
    // Mobilde menü sola kaydırılınca kapanır (parmakla sürüklerken menü de kayar)
    const sb = $('#sidebar'); let sx = null, sy = 0, sdx = 0, horiz = null;
    sb.addEventListener('touchstart', (e) => { if (!app.classList.contains('nav-open')) return; sx = e.touches[0].clientX; sy = e.touches[0].clientY; sdx = 0; horiz = null; }, { passive: true });
    sb.addEventListener('touchmove', (e) => { if (sx == null) return; const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy; if (horiz == null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) horiz = Math.abs(dx) > Math.abs(dy); if (!horiz) return; sdx = Math.min(0, dx); sb.style.transition = 'none'; sb.style.transform = `translateX(${sdx}px)`; }, { passive: true });
    sb.addEventListener('touchend', () => { if (sx == null) return; sb.style.transition = ''; sb.style.transform = ''; if (horiz && sdx < -60) closeNav(); sx = null; });
    $('#navFilter').addEventListener('input', (e) => { navQuery = e.target.value; renderNav(); });
    $('#navFilter').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const a = $('#nav .nav-leaf'); a && a.click(); } if (e.key === 'Escape') { e.target.value = ''; navQuery = ''; renderNav(); } });
    // Menü başlığı ve küçük ekran üst çubuk logosu: ağacı küçültür ve ana sayfaya gider
    $('#brandBtn').onclick = () => { if (!app.classList.contains('collapsed')) APP.collapseTree(); if ((location.hash || '#/') !== '#/') location.hash = '#/'; closeNav(); };
    $('#topBrandBtn').onclick = (e) => { e.preventDefault(); closeBottomPop(); APP.collapseTree(); if ((location.hash || '#/') !== '#/') location.hash = '#/'; closeNav(); };
    // Küçük ekranda alt menü modül butonları: sidebar temasında kategori popup'ı açar
    const bnav = document.querySelector('.bottom-nav');
    if (bnav) bnav.addEventListener('click', (e) => {
      const a = e.target.closest('a'); if (!a) return;
      const mid = a.dataset.m;
      if (!mid) { closeBottomPop(); return; }
      e.preventDefault();
      if (bnavPopMod === mid) { closeBottomPop(); return; }
      openBottomPop(mid);
    });
    $('#menuBtn').onclick = openNav;
    $('#searchBtn').onclick = openPalette;
    $('#themeBtn').onclick = (e) => { const r = e.currentTarget.getBoundingClientRect(); temaYap(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark', r.left + r.width / 2, r.top + r.height / 2); };
    $('#notifBtn').onclick = (e) => openNotifs(e.currentTarget);
    $('#userBtn').onclick = (e) => userMenu(e.currentTarget);
    $('#autoBtn').onclick = openAutomation;
    $('#saveState').onclick = () => { location.hash = '#/ayarlar'; setTimeout(() => { const v = $('#veri'); v && v.scrollIntoView({ behavior: 'smooth' }); }, 150); };
    clearInterval(mountShell._t1); clearInterval(mountShell._t2);
    tick(); mountShell._t1 = setInterval(tick, 30000); mountShell._t2 = setInterval(renderSaveState, 60000);
    renderVekalet();
    if (window.ASISTAN) ASISTAN.init();
  }
  function focusTree(href) {
    const [mid, lid] = String(href).split('?')[0].replace('#/m/', '').split('/'); const hit = PAGES.findLeaf(mid, lid); if (!hit) return;
    openMods.clear(); openMods.add(mid); closedMods.clear(); PAGES.MODULES.forEach((m) => { if (m.id !== mid) closedMods.add(m.id); });
    PAGES.MODULES.forEach((m) => m.tree.forEach((n) => { if (n.group) navGroups[`${m.id}/${n.group}`] = m.id === mid && n.group === hit.group; }));
    LS.set('openMods', [...openMods]); LS.set('navGroups', navGroups);
  }
  APP.focusTree = focusTree;
  let bnavPopMod = null;
  function closeBottomPop() {
    bnavPopMod = null;
    document.querySelectorAll('.bnav-pop, .bnav-scrim').forEach((n) => n.remove());
    document.querySelectorAll('.bottom-nav a.pop-open').forEach((a) => a.classList.remove('pop-open'));
  }
  function openBottomPop(mid) {
    closeBottomPop();
    const m = PAGES.MODULES.find((x) => x.id === mid); if (!m) return;
    bnavPopMod = mid;
    const rp = currentRoute().split('?')[0];
    const c = counts();
    const LB = { 'talep/acik-is-emirlerim': [c.atama, 'warn'], 'satinalma/onayimda': [c.onay, 'danger'], 'satinalma/olusturdugum': [c.taslak, ''], 'talep/aksiyon-bekleyen-gorevlerim': [c.gorev, c.gorevLate ? 'danger' : 'warn'], 'insaat/aksiyon-bekleyen-faturalarim': [c.fatura, 'warn'], 'insaat/onayimdaki-faturalar': [c.faturaMy, 'danger'], 'insaat/aksiyon-bekleyen-projelerim': [c.proje, ''] };
    const leafHref = (l) => l.href || `#/m/${m.id}/${l.id}`;
    const leafRow = (l) => {
      const [n, tone] = LB[`${m.id}/${l.id}`] || [0, ''];
      return `<a class="nav-leaf ${rp === leafHref(l) ? 'active' : ''}" href="${leafHref(l)}"><span class="nl">${esc(l.label)}</span>${n ? `<span class="nb ${tone}">${n}</span>` : ''}</a>`;
    };
    let body = '';
    m.tree.forEach((n) => {
      if (!n.group) { body += leafRow(n); return; }
      const items = n.items.filter((l) => !l.yonetici || APP.isYonetici()); if (!items.length) return;
      body += `<div class="bnav-grp"><div class="bnav-grp-t">${icon(n.icon || 'layers', 'sm')}<span>${esc(n.group)}</span></div><div class="bnav-grp-items">${items.map(leafRow).join('')}</div></div>`;
    });
    const scrim = document.createElement('div'); scrim.className = 'bnav-scrim'; scrim.onclick = closeBottomPop;
    const pop = document.createElement('div'); pop.className = 'bnav-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', m.label);
    pop.innerHTML = `<div class="bnav-pop-head"><span class="bnav-pop-ic">${icon(m.icon)}</span><b>${esc(m.label)}</b><span class="grow"></span><button type="button" class="icon-btn sm" data-bclose aria-label="Kapat">${icon('x', 'sm')}</button></div><div class="bnav-pop-body">${body}</div>`;
    pop.addEventListener('click', (e) => { if (e.target.closest('[data-bclose]') || e.target.closest('a')) closeBottomPop(); });
    document.body.appendChild(scrim); document.body.appendChild(pop);
    const btn = document.querySelector(`.bottom-nav a[data-m="${mid}"]`); if (btn) btn.classList.add('pop-open');
  }
  window.addEventListener('hashchange', closeBottomPop);
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && bnavPopMod) closeBottomPop(); });
  function removeScrim() { document.querySelectorAll('.scrim').forEach((s) => s.remove()); }
  // Mobil menü açıkken yalnızca menü kayar (sayfa kilitlenir); karartmaya dokunmak veya sola kaydırmak menüyü kapatır
  function openNav() { const app = $('#app'); if (!app) return; app.classList.add('nav-open'); document.documentElement.classList.add('nav-lock'); if (!$('.scrim')) { const s = document.createElement('div'); s.className = 'scrim'; s.onclick = closeNav; let x0 = null; s.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true }); s.addEventListener('touchend', (e) => { if (x0 != null && e.changedTouches[0].clientX - x0 < -40) closeNav(); x0 = null; }); document.body.appendChild(s); } }
  function closeNav() { const app = $('#app'); if (app) app.classList.remove('nav-open'); document.documentElement.classList.remove('nav-lock'); removeScrim(); }
  APP.closeNav = closeNav;
  function tick() { const c = $('#clock'); if (!c) return; const d = new Date(); c.textContent = d.toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' }); }

  function userMenu(anchor) {
    const t = LS.get('theme', 'system');
    const dd = dropdown(anchor, `<div class="dd-head"><span class="avatar">${esc(ME.initials)}</span><div><b>${esc(ME.ad)}</b><small>${ME.sicil ? `Sicil: ${esc(ME.sicil)} · ` : ''}${esc(ME.rol || 'Personel')}${ME.disiplin ? ' · ' + esc(ME.disiplin) : ''}<br>${[ME.birim, ME.ekip, ME.unvan].filter(Boolean).map(esc).join(' | ')}</small></div></div><div class="dd-sep"></div>
      ${window.DEMO ? DEMO.menuHtml() : ''}
      ${window.YETKI && YETKI.isAdmin() ? `<a class="dd-item" href="#/yetkiler">${icon('key', 'sm')}Kullanıcılar ve Yetkiler${YETKI.pending().length ? ` <span class="badge warning plain" style="margin-left:auto">${YETKI.pending().length}</span>` : ''}</a>` : ''}
      <button class="dd-item" data-u="vekalet">${icon('key', 'sm')}Vekalet Al/Bırak</button>
      <button class="dd-item" data-u="oto">${icon('zap', 'sm')}OTO Çalıştır (Otomasyonlar)</button>
      <button class="dd-item" data-u="tour">${icon('compass', 'sm')}Hızlı Gezinti Turu</button>
      <a class="dd-item" href="#/kilavuz">${icon('book', 'sm')}Kullanım Kılavuzu</a>
      <a class="dd-item" href="#/ayarlar">${icon('sliders', 'sm')}Ayarlar</a>
      <a class="dd-item" href="#/ayarlar" data-veri>${icon('layers', 'sm')}Veri aktarımı (yedek / içe aktar)</a>
      <div class="dd-sep"></div><div class="dd-label">Tema</div>
      <div style="padding:2px 6px 6px"><div class="seg" style="width:100%">${[['light', 'Açık'], ['dark', 'Koyu'], ['system', 'Sistem']].map(([v, l]) => `<label style="flex:1;text-align:center"><input type="radio" name="th" value="${v}" ${t === v ? 'checked' : ''}><span style="display:block">${l}</span></label>`).join('')}</div></div>
      <div class="dd-sep"></div><button class="dd-item danger" data-u="logout">${icon('logout', 'sm')}Çıkış</button>`);
    if (window.DEMO) DEMO.menuBagla(dd); dd.addEventListener('change', (e) => { if (e.target.name === 'th') setTheme(e.target.value); });
    dd.addEventListener('click', (e) => { const b = e.target.closest('[data-u]'); if (e.target.closest('[data-veri]')) setTimeout(() => { const v = $('#veri'); v && v.scrollIntoView({ behavior: 'smooth' }); }, 150); if (e.target.closest('a')) closeDropdown(); if (!b) return; closeDropdown(); ({ vekalet: openVekalet, oto: openAutomation, tour: startTour, logout })[b.dataset.u](); });
  }

  /* ---------------- Oturumdaki kullanıcı (Kullanıcılar tablosundan) ---------------- */
  const BASE_ME = { ...ME, ...(window.DEMO && !SUNUCU ? DEMO.KISI : {}) };
  // Kullanıcı listesi hiç yoksa ilk kurulum yapılıyordur: veri dosyasını yükleyebilmek için yönetici sayılır
  const KURULUM = { ad: 'Kurulum', unvan: 'İlk Kurulum', rol: 'Yönetici', initials: 'K', birim: '', ekip: '', sicil: '' };
  function applyUser() {
    const want = SUNUCU ? (sunucuOturum || {}).sicil : LS.get('meSicil', BASE_ME.sicil); const bul = (x) => (x ? DB.get('kullanicilar', x) : null);
    const u = bul(want) || (window.DEMO && !SUNUCU ? bul(BASE_ME.sicil) : null);
    Object.assign(ME, BASE_ME, { rol: 'Personel', disiplin: BASE_ME.disiplin || '', tip: '', subeKod: '', amirSicil: '' });
    if (u) Object.assign(ME, { sicil: String(u.sicil), ad: u.ad, unvan: u.unvan || u.disiplin || u.rol, birim: u.birim || BASE_ME.birim, ekip: u.ekip || '', rol: u.rol || 'Personel', disiplin: u.disiplin || '', initials: initials(u.ad), kullanici: u.kullanici || userName(u.ad), tip: u.tip || '', subeKod: u.subeKod || '', amirSicil: u.amirSicil || '' });
    else if (!window.DEMO && !SUNUCU && !DB.kullanicilar.length) Object.assign(ME, KURULUM);
    else if (!window.DEMO && loaded && document.getElementById('app')) { toast(want ? 'Kullanıcı kaydınız listede bulunamadı. Yeniden giriş yapın.' : 'Kullanıcı listesi yüklendi. Kendi hesabınızla giriş yapın.', { type: 'warn', ms: 7000 }); setTimeout(logout, 1800); }
  }
  // Kullanıcı adı: ad baş harfi + soyad, Türkçe karakterler sadeleştirilir (ör. Arda Yılmazer → ayilmazer)
  const userName = (ad) => { const p = String(ad || '').trim().split(/\s+/); const s = (p[0] || '').charAt(0) + (p[p.length - 1] || ''); return s.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9]/g, ''); };
  APP.applyUser = applyUser; APP.kullaniciAdi = userName;
  /* ---------------- Şube kullanıcıları (talep sahipleri) ve kapsam ---------------- */
  const isSubeUser = () => ME.tip === 'Şube';
  const subeOfMe = () => (ME.subeKod ? DB.get('subeler', ME.subeKod) : null);
  APP.isSubeUser = isSubeUser;
  // Bağlı personel (alt kademeler, özyinelemeli)
  function subordinates(sicil = ME.sicil) {
    const out = []; const q = [String(sicil)]; const seen = new Set(q);
    while (q.length) { const s = q.shift(); DB.kullanicilar.filter((u) => String(u.amirSicil) === s && !seen.has(String(u.sicil))).forEach((u) => { seen.add(String(u.sicil)); out.push(u); q.push(String(u.sicil)); }); }
    return out;
  }
  APP.subordinates = subordinates;
  // Kapsam: benim / ekibim (bana bağlı kişiler dahil) / tümü (şube kullanıcısında şubenin tümü)
  const SCOPE_L = { benim: 'Benim', ekip: 'Ekibim', tumu: 'Tümü' };
  const canScope = () => subordinates().length > 0 || APP.isYonetici();
  const getScope = () => (canScope() ? LS.get('scope', 'ekip') : 'benim');
  const scopeNames = () => { const sc = getScope(); if (sc === 'tumu') return null; const set = new Set([ME.ad]); if (sc === 'ekip') subordinates().forEach((u) => set.add(u.ad)); return set; };
  APP.scopeNames = scopeNames; APP.getScope = getScope; APP.canScope = canScope;
  const scopeSel = () => (canScope() ? `<div class="seg scope-seg" data-scope>${Object.entries(SCOPE_L).map(([k, l]) => `<label><input type="radio" name="scope" value="${k}" ${getScope() === k ? 'checked' : ''}><span>${l}${k === 'ekip' ? ` (${subordinates().length})` : ''}</span></label>`).join('')}</div>` : '');
  document.addEventListener('input', (e) => { if (e.target.id === 'st_sg') e.target.nextElementSibling.textContent = `%${e.target.value}`; }); // ses gücü sürüklenirken yüzde anında güncellenir
  document.addEventListener('change', (e) => { if (e.target.name === 'scope') { LS.set('scope', e.target.value); renderNav(); rerender(); } });
  APP.scopeSel = scopeSel;
  // Oturumdaki kişi değişince ekranın tamamı yeniden kurulur
  APP.kabukYenile = () => { document.body.innerHTML = ''; route(); };
  APP.isYonetici = () => DB.YONETICI_ROLLER.includes(ME.rol);

  /* ---------------- Vekalet ---------------- */
  function renderVekalet() {
    const v = LS.get('vekalet', null); const host = $('#vekaletPill'); if (!host) return;
    if (v && v.bitis >= TODAY) { host.innerHTML = `<button class="vekalet-pill" title="Vekalet aktif">${icon('key', 'sm')}<span class="label">${v.mode === 'ver' ? 'Vekaletiniz: ' : 'Vekil: '}${esc(v.kisi)}</span></button>`; host.firstChild.onclick = openVekalet; }
    else host.innerHTML = '';
  }
  function openVekalet() {
    const v = LS.get('vekalet', null);
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `${v ? '<button class="btn btn-danger" data-v="end">Vekaleti sonlandır</button><span class="grow"></span>' : ''}<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-v="save">Kaydet</button>`;
    const m = modal({ title: 'Vekalet Al / Bırak', icon: 'key', body: `
      <p class="muted" style="margin-top:0">İzinli olduğunuz dönemde onay ve aksiyonlarınızı bir çalışma arkadaşınıza devredin ya da birinin vekaletini üstlenin.</p>
      <div class="stack">
        <div class="field"><span class="label">İşlem</span><div class="seg"><label><input type="radio" name="vm" value="ver" ${!v || v.mode === 'ver' ? 'checked' : ''}><span>Vekalet ver (bırak)</span></label>${SUNUCU ? '' : `<label><input type="radio" name="vm" value="al" ${v && v.mode === 'al' ? 'checked' : ''}><span>Vekalet al</span></label>`}</div></div>
        <div class="field"><label for="vk">Kişi</label><select class="select" id="vk">${[...new Set((v ? [v.kisi] : []).concat(DB.KISI.calisanlar()))].filter((p) => p !== ME.ad).map((p) => `<option ${v && v.kisi === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></div>
        <div class="form-grid"><div class="field"><label for="vb">Başlangıç</label><input class="input" type="date" id="vb" value="${v ? v.baslangic : TODAY}"></div><div class="field"><label for="ve">Bitiş</label><input class="input" type="date" id="ve" value="${v ? v.bitis : DB.ahead(7)}"></div></div>
        <div class="field"><span class="label">Kapsam</span>${['İnşaat Yönetimi', 'Emlak Yönetimi', 'Talep Yönetimi', 'Satın Alma Onayları'].map((x) => `<label class="check"><input type="checkbox" name="vs" value="${x}" ${!v || (v.kapsam || []).includes(x) ? 'checked' : ''}> ${x}</label>`).join('')}</div>
      </div>`, foot });
    foot.onclick = (e) => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      if (b.dataset.v === 'end') { LS.del('vekalet'); toast('Vekalet sonlandırıldı'); }
      else { const bas = m.el.querySelector('#vb').value, bit = m.el.querySelector('#ve').value; if (!bas || !bit || bit < bas) { m.el.querySelector('#ve').classList.add('invalid'); toast('Bitiş tarihi başlangıçtan önce olamaz', { type: 'error' }); return; } LS.set('vekalet', { mode: m.el.querySelector('[name=vm]:checked').value, kisi: m.el.querySelector('#vk').value, baslangic: bas, bitis: bit, kapsam: [...m.el.querySelectorAll('[name=vs]:checked')].map((x) => x.value) }); toast('Vekalet kaydedildi'); }
      m.close(); renderVekalet();
    };
  }

  /* ---------------- Şube kullanıcısı (talep sahibi) ekranları ----------------
     Şube çalışanları (Yetkili, 2. Müdür, Müdür Yardımcısı, Müdür) yeni ürün veya bakım / onarım / arıza talebi açar.
     Şubenin bütün talepleri ortaktır: kim açmış olursa olsun şubedeki herkes tüm talepleri ve açık talepleri görür. */
  function subeTalepler() { return DB.talepler.filter((t) => String(t.subeKod) === String(ME.subeKod)); }
  APP.subeTalepler = subeTalepler;
  function newSubeTalep(kind) {
    const s = subeOfMe();
    if (kind === 'urun') APP.newTalep({ sube: s && s.ad, kilit: true, tur: 'Yeni Ürün', baslik: 'Yeni Ürün Talebi', katalog: DB.KATEGORI_SA });
    else APP.newTalep({ sube: s && s.ad, kilit: true, baslik: 'Bakım / Onarım / Arıza Talebi' });
  }
  APP.newSubeTalep = newSubeTalep;
  const TALEP_COLS = [{ key: 'talepNo', label: 'Talep No', type: 'link' }, { key: 'tarih', label: 'Tarih', type: 'date' }, { key: 'tur', label: 'Talep Türü' }, { key: 'kategori', label: 'Kategori' }, { key: 'konu', label: 'Konu', type: 'strong', w: 220 }, { key: 'oncelik', label: 'Öncelik', type: 'badge' }, { key: 'talepEden', label: 'Talep Eden', type: 'person' }, { key: 'durum', label: 'Durum', type: 'badge' }, { key: 'kapanis', label: 'Kapanış', type: 'date' }];
  function renderTaleplerim(root, params = {}) {
    const s = subeOfMe();
    root.innerHTML = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: params.d ? 'Açık Talepler' : 'Tüm Talepler' }])}
      <div class="page-head"><div><h1>${params.d ? 'Açık Talepler' : 'Tüm Talepler'} <span class="count-pill num" data-count>…</span></h1><div class="sub">${esc(s ? s.ad : ME.birim)} · şubedeki herkesin açtığı talepler</div></div><div class="actions"><button class="btn" data-nt="urun">${icon('cart', 'sm')}Yeni Ürün Talebi</button><button class="btn btn-primary" data-nt="ariza">${icon('wrench', 'sm')}Bakım / Onarım / Arıza</button></div></div><div data-grid></div>`;
    root.querySelectorAll('[data-nt]').forEach((b) => (b.onclick = () => newSubeTalep(b.dataset.nt)));
    const countEl = root.querySelector('[data-count]');
    const g = UI.Grid(root.querySelector('[data-grid]'), { id: 'taleplerim', title: 'Şube Talepleri', key: 'talepNo', rows: subeTalepler, columns: TALEP_COLS, chips: { key: 'durum' }, chipDefault: params.d || 'all', sort: { key: 'tarih', dir: 'desc' },
      onRow: (r) => PAGES.recordDrawer('talepler', r), onCount: (n) => { countEl.textContent = fmtInt(n); }, emptyText: 'Şubede bu durumda talep yok. Sağ üstten yeni talep açabilirsiniz.' });
    APP.setGrid(g);
  }
  // Şube kullanıcısı: kendi şubesinin sabit kıymetleri, reklam bilgileri ve planları (yalnızca görüntüleme)
  function renderSubeBilgi(root, params = {}) {
    const s = subeOfMe(); const tab = params.tab || 'sabit';
    const T = { sabit: 'Sabit Kıymetler', reklam: 'Reklam Bilgileri', plan: 'Kat, Tahliye ve Erişilebilirlik Planları', foto: 'Şube Fotoğrafları' };
    root.innerHTML = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'Şube Bilgileri' }, { label: T[tab] || T.sabit }])}<div class="page-head"><div><h1>${esc(T[tab] || T.sabit)}</h1><div class="sub">${esc(s ? `${s.kod} · ${s.ad}` : ME.birim)}</div></div></div><div class="seg" style="margin-bottom:14px">${Object.entries(T).map(([k, l]) => `<label><input type="radio" name="sbt" value="${k}" ${k === tab ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div><div data-sb></div>`;
    root.querySelector('.seg').onchange = (e) => { location.hash = `#/sube-bilgi?tab=${e.target.value}`; };
    const host = root.querySelector('[data-sb]');
    if (!s) { host.innerHTML = '<div class="empty card">Şube bilgisi bulunamadı.</div>'; return; }
    if (tab === 'reklam') host.appendChild(PAGES.reklamPanel(s));
    else if (tab === 'plan') host.appendChild(EKLER.planPanel('subeler', s.kod, { readOnly: true }));
    else if (tab === 'foto') host.appendChild(EKLER.fotoPanel('subeler', s.kod, { readOnly: true }));
    else host.appendChild(PAGES.sabitKiymetPanel(s.kod));
  }
  function renderSubeHome(root) {
    const s = subeOfMe(); const ts = subeTalepler(); const h = new Date().getHours();
    const greet = h < 6 ? 'İyi geceler' : h < 12 ? 'Günaydın' : h < 18 ? 'İyi günler' : 'İyi akşamlar';
    const acik = ts.filter((t) => t.durum === 'Açık'); const ay = ts.filter((t) => t.tarih >= DB.ago(30));
    const kapali = ts.filter((t) => t.durum !== 'Açık');
    root.innerHTML = `
      <section class="hero hero-glass"><h1><span class="brand-mark hero-mark" aria-hidden="true">${BRAND_ICON}</span>${greet}, ${esc(ME.ad.split(' ')[0])}</h1><p>${esc(s ? s.ad : ME.birim)} · ${esc(ME.unvan)} · Sicil ${esc(ME.sicil)}</p>
        <div class="hero-actions"><button class="btn btn-primary solid" data-nt="urun">${icon('cart', 'sm')}Yeni Ürün Talebi</button><button class="btn" data-nt="ariza">${icon('wrench', 'sm')}Bakım / Onarım / Arıza Talebi</button><a class="btn" href="#/taleplerim">${icon('inbox', 'sm')}Tüm Talepler</a></div></section>
      <div class="grid g-4" style="margin-bottom:16px">${PAGES.kpi('Açık Talepler', fmtInt(acik.length), { ic: 'clock', tone: acik.length ? 'warning' : 'success', href: '#/taleplerim?d=Açık' })}${PAGES.kpi('Son 30 Gün', fmtInt(ay.length), { ic: 'calendar', href: '#/taleplerim' })}${PAGES.kpi('Sonuçlanan', fmtInt(kapali.length), { ic: 'checkCircle', tone: 'success', href: '#/taleplerim' })}${PAGES.kpi('Toplam', fmtInt(ts.length), { ic: 'inbox', href: '#/taleplerim' })}</div>
      <div class="grid g-main"><div data-l></div><div data-r></div></div>`;
    root.querySelectorAll('[data-nt]').forEach((b) => (b.onclick = () => newSubeTalep(b.dataset.nt)));
    root.querySelector('[data-l]').appendChild(PAGES.card(`Şubenin Son Talepleri <span class="count-pill">${ts.length}</span>`, PAGES.miniTable([{ l: 'Talep No', f: (r) => `<span class="cell-link">${esc(r.talepNo)}</span>` }, { l: 'Tarih', f: (r) => fmtDate(r.tarih) }, { l: 'Konu', f: (r) => esc(r.konu) }, { l: 'Talep Eden', f: (r) => esc(r.talepEden) }, { l: 'Durum', f: (r) => badge(r.durum) }], ts.slice().sort((a, b) => (a.tarih < b.tarih ? 1 : -1)).slice(0, 8), { onRow: (r) => PAGES.recordDrawer('talepler', r) }), { flush: true, actions: `<a class="btn btn-sm btn-ghost" href="#/taleplerim">Tümü ${icon('arrowRight', 'sm')}</a>` }));
    const byK = PAGES.groupCount(ts, (t) => t.kategori || 'Diğer');
    root.querySelector('[data-r]').appendChild(PAGES.card('Kategoriye Göre', byK.length ? UI.hbar(byK.slice(0, 8), { fmt: fmtInt }) : '<p class="muted" style="margin:0">Henüz talep yok.</p>'));
  }
  /* ---------------- Otomasyonlar (OTO Çalıştır) ---------------- */
  const AUTO0 = [
    { id: 'teklif', t: 'Süresi dolan teklifleri hatırlat', d: 'Teklif süresi sona eren formlar için talep sahibine bildirim gönderir.' },
    { id: 'dask', t: 'DASK yenileme hatırlatıcısı', d: 'Bitişi yaklaşan poliçeler için yenileme talebi taslağı oluşturur.' },
    { id: 'sla', t: 'Süre aşımı yönetici bildirimi', d: 'Hedef tarihi geçen görevleri iş emri sahibinin yöneticisine bildirir.' },
    { id: 'vergi', t: 'Vergi vadesi uyarısı', d: 'Vadesi yaklaşan emlak vergisi taksitlerini listeler.' },
    { id: 'fatura', t: 'Fatura eşleştirme', d: 'Fatura açıklamasındaki Kibele talep / sipariş numarasıyla formu bulur, formdaki proje numarasıyla projeye bağlar; talep, sipariş ve proje numarasını faturaya yazar, borç kaydını projenin şube / bölümüne ayarlar, faturayı sorumluya yönlendirir ve sorumlunun müdür yardımcısını ekler.' },
    { id: 'isemri', t: 'İş emri otomatik yönlendirme', d: 'Yeni talebin iş emrini şubenin sorumlu mimarına atar; iş emri sahibi firmaya görev atar.' },
    { id: 'atama', t: 'Görev ataması: en boş firmaya dağıt', d: 'Üzerinizde görev ataması bekleyen iş emirlerini hakedişi girilmemiş işi en az olan firmalara dağıtır.' },
    { id: 'rapor', t: 'Zamanlanmış Excel raporları', d: 'Otomatik Raporlama sayfasında tanımlanan günlük/haftalık/aylık raporları zamanı gelince hazırlar ve e-postayla gönderir.' },
    { id: 'afet', t: 'Şube deprem ve yağış uyarıları', d: 'Son 7 gündeki M3,5+ depremleri ve 7 gün içinde kuvvetli yağış beklenen şubeleri ana sayfada ve bildirimlerde gösterir (30 dk’da bir güncellenir).' },
  ];
  const AUTO_DEF0 = { teklif: true, dask: true, sla: true, vergi: false, fatura: true, isemri: true, atama: false, afet: true, rapor: true };
  /* Yönetici düzenlemeleri: autoCfg.edit (hazır otomasyonların adı, açıklaması ve ayarı), autoCfg.custom (yeni otomasyonlar).
     Yeni otomasyon: kayıt türü + koşul (alan / işlem / değer) + eylem (yalnızca say veya kişiye not / görev gönder). */
  const AUTO_PARAM = { vergi: { l: 'Vadesine kaç gün kala uyarılsın', v: 15 }, dask: { l: 'Bitişine kaç gün kala listeye alınsın', v: 30 } };
  const AUTO_DS = { subeler: 'Şube Kartları', binalar: 'Bina Kartları', projeler: 'Projeler', gayrimenkuller: 'Gayrimenkuller', talepler: 'Talepler', isEmirleri: 'İş Emirleri', gorevler: 'Görevler', faturalar: 'Faturalar', satinAlma: 'Satın Alma Formları', dask: 'DASK Poliçeleri', vergi: 'Emlak Vergisi Taksitleri' };
  const AUTO_OPS = () => (window.KURAL ? KURAL.OPS : [['=', 'eşittir']]).concat([['gun', 'tarihine şu kadar gün veya daha az kaldı'], ['gecti', 'tarihi geçti']]);
  const autoCfg = () => Object.assign({ edit: {}, custom: [] }, LS.get('autoCfg', {}));
  const autoList = () => { const c = autoCfg(); return AUTO0.map((a) => ({ ...a, ...(c.edit[a.id] || {}), id: a.id, edited: !!c.edit[a.id] })).concat(c.custom.map((x) => ({ ...x, custom: true }))); };
  const autoDef = () => ({ ...AUTO_DEF0, ...Object.fromEntries(autoCfg().custom.map((x) => [x.id, true])) });
  const autoParam = (id) => { const e = autoCfg().edit[id]; const v = e && Number(e.p); return v > 0 ? v : AUTO_PARAM[id].v; };
  function autoMatches(x) {
    const rows = DB[x.ds] || []; if (!x.kf) return rows.slice();
    return rows.filter((r) => {
      if (x.kop === 'gun' || x.kop === 'gecti') { const v = r[x.kf]; if (!v || !/^\d{4}-\d{2}-\d{2}/.test(String(v))) return false; const d = UI.daysBetween(TODAY, String(v).slice(0, 10)); return x.kop === 'gecti' ? d < 0 : d >= 0 && d <= Number(x.kv || 0); }
      return KURAL.condOk(x, r);
    });
  }
  APP.autoMatches = autoMatches;
  function runCustom(x) {
    const n = autoMatches(x).length; const yer = AUTO_DS[x.ds] || x.ds;
    if (x.eylem !== 'not' || !x.alici) return `${n} kayıt koşulu sağlıyor (${yer})`;
    const u = DB.get('kullanicilar', x.alici); if (!u) return `${n} kayıt koşulu sağlıyor; not gönderilecek kişi bulunamadı`;
    if (!n) return `Koşulu sağlayan kayıt yok; ${u.ad} kişisine not gönderilmedi`;
    const metin = `${x.t}: ${yer} içinde ${n} kayıt koşulu sağlıyor. Lütfen kontrol edin.`;
    const ex = DB.notlar.find((k) => k.tur === 'otomasyon' && k.otoId === x.id && k.durum !== 'Tamamlandı');
    if (ex) { DB.update('notlar', ex.id, { metin, sonTarih: DB.ahead(Number(x.gun) || 3) }); return `${n} kayıt · ${u.ad} kişisindeki açık not güncellendi`; }
    KURAL.send(u, metin, DB.ahead(Number(x.gun) || 3), 'Normal', { tur: 'otomasyon', otoId: x.id });
    return `${n} kayıt · ${u.ad} kişisine not gönderildi`;
  }
  // Her kural tek başına çalışır; sonucu metin olarak döner. Sonuç ekranı AUTO_ROUTE ile açılır.
  const AUTO_ROUTE = { teklif: '#/m/satinalma/olusturdugum', dask: '#/m/emlak/dask-policeler?view=yakin', sla: '#/m/talep/acik-gorevler?view=geciken', vergi: '#/m/emlak/vergi-odemeleri?view=yakin', fatura: '#/m/insaat/tum-faturalar', isemri: '#/m/talep/acik-is-emirlerim?view=atama', atama: '#/m/talep/firmalar', afet: '#/?afet=uyari', rapor: '#/raporlar' };
  // Hazır otomasyonların koşul karşılığı (düzenleme penceresinde başlangıç değeri)
  const AUTO_EQ = { teklif: { ds: 'satinAlma', kf: 'durum', kop: '=', kv: 'Teklif Süresi Sona Erdi' }, dask: { ds: 'dask', kf: 'bitis', kop: 'gun' }, vergi: { ds: 'vergi', kf: 'vade', kop: 'gun' }, sla: { ds: 'gorevler', kf: 'hedef', kop: 'gecti' }, isemri: { ds: 'isEmirleri', kf: 'durum', kop: '=', kv: 'Açık' } };
  const autoEq = (id) => { const e = AUTO_EQ[id]; if (!e) return { ds: 'subeler', kf: '', kop: '=', kv: '' }; return { kv: '', ...e, ...(AUTO_PARAM[id] ? { kv: String(autoParam(id)) } : {}) }; };
  function runRule(id) {
    const b0 = AUTO0.find((a) => a.id === id); const e = b0 && autoCfg().edit[id];
    if (!e) return runBase(id);
    const t = e.t || b0.t;
    if (e.mod === 'kosul') return runCustom({ ...autoEq(id), eylem: 'say', ...e, id, t });
    const r = runBase(id);
    if (e.eylem !== 'not' || !e.alici) return r;
    const u = DB.get('kullanicilar', e.alici); if (!u) return `${r} (not gidecek kişi bulunamadı)`;
    const metin = `${t}: ${r}`;
    const ex = DB.notlar.find((k) => k.tur === 'otomasyon' && k.otoId === id && k.durum !== 'Tamamlandı');
    if (ex) { DB.update('notlar', ex.id, { metin, sonTarih: DB.ahead(Number(e.gun) || 3) }); return `${r} · ${u.ad} kişisindeki açık not güncellendi`; }
    KURAL.send(u, metin, DB.ahead(Number(e.gun) || 3), 'Normal', { tur: 'otomasyon', otoId: id });
    return `${r} · ${u.ad} kişisine not gönderildi`;
  }
  function runBase(id) {
    if (id === 'teklif') return `${DB.satinAlma.filter((r) => r.durum === 'Teklif Süresi Sona Erdi').length} süresi dolan teklif için hatırlatma`;
    if (id === 'dask') { const g = autoParam('dask'); return `${DB.dask.filter((d) => d.bitis && UI.daysBetween(TODAY, d.bitis) >= 0 && UI.daysBetween(TODAY, d.bitis) <= g).length} DASK poliçesi yenileme listesine alındı (bitişine ${g} gün veya daha az kalan)`; }
    if (id === 'sla') return `${DB.gorevler.filter((g) => PAGES.sla(g)?.open && PAGES.sla(g)?.late).length} geciken görev eskale edildi`;
    if (id === 'vergi') return `${DB.vergi.filter((v) => v.durum === 'Bekliyor' && UI.daysBetween(TODAY, v.vade) <= autoParam('vergi') && UI.daysBetween(TODAY, v.vade) >= 0).length} yaklaşan vergi taksiti (${autoParam('vergi')} gün içinde)`;
    if (id === 'fatura') { const r = PAGES.matchInvoices(); return r.n ? `${r.n} fatura Kibele formu ve projesiyle eşleştirildi; borç kaydı, sorumlu ve müdür yardımcısı yazıldı${r.bulunamadi ? ` (${r.bulunamadi} faturadaki numara Kibele'de bulunamadı)` : ''}` : `Eşleştirilecek yeni fatura yok${r.bulunamadi ? ` (${r.bulunamadi} faturadaki numara Kibele'de bulunamadı)` : ''}`; }
    if (id === 'isemri') return `${DB.isEmirleri.filter((e) => e.durum === 'Açık' && PAGES.atamaBekliyor(e)).length} açık iş emri firma ataması bekliyor`;
    if (id === 'atama') { const r = PAGES.autoAssign(DB.isEmirleri.filter((e) => PAGES.canAssign(e) && PAGES.atamaBekliyor(e))); return r.n ? `${r.n} görev en boş firmalara atandı (${Object.entries(r.out).map(([f, n]) => `${f}: ${n}`).join(', ')})` : 'Atanacak iş emri yok'; }
    if (id === 'afet') { if (!window.AFET) return 'Afet modülü yüklenmedi'; const q = AFET.quakeAlerts().length, y = AFET.rainAlerts().length; AFET.refresh(true); return `${q} deprem uyarısı, ${y} ilde yağış uyarısı (veriler arka planda yenileniyor)`; }
    if (id === 'rapor') { const ps = (LS.get('rapor.plan', []) || []).filter((p) => p.aktif !== false); return `${ps.length} zamanlanmış rapor etkin`; }
    const cx = autoCfg().custom.find((x) => x.id === id); if (cx) return runCustom(cx);
    return '';
  }
  APP.runRule = runRule;
  APP.autoOn = (k) => ({ ...autoDef(), ...LS.get('auto', {}) })[k] !== false;
  function openAutomation() {
    const AUTO = autoList(); const yon = APP.isYonetici();
    const st = { ...autoDef(), ...LS.get('auto', {}) };
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<span class="muted" style="margin-right:auto;font-size:12.5px" data-last>${LS.get('autoLast', '') ? 'Son çalışma: ' + esc(LS.get('autoLast', '')) : 'Henüz çalıştırılmadı'}</span><button class="btn" data-close>Kapat</button><button class="btn btn-primary" data-run>${icon('zap', 'sm')}Seçilenleri Çalıştır</button>`;
    const notTxt = (a) => (a.eylem === 'not' && a.alici ? ` · not: ${(DB.get('kullanicilar', a.alici) || {}).ad || a.alici}` : '');
    const desc = (a) => { if (!a.custom && a.mod === 'kosul') a = { ...autoEq(a.id), ...a, custom: true }; return a.custom ? `${a.d ? `${a.d} · ` : ''}${AUTO_DS[a.ds] || a.ds}${a.kf ? ` · ${autoCondTxt(a)}` : ''}${notTxt(a)}` : `${a.d}${AUTO_PARAM[a.id] ? ` (${autoParam(a.id)} gün)` : ''}${notTxt(a)}`; };
    const tools = (a) => (yon ? `<button class="icon-btn sm" data-ed="${esc(a.id)}" title="Düzenle">${icon('edit', 'sm')}</button>${a.edited ? `<button class="icon-btn sm" data-rs="${esc(a.id)}" title="Varsayılana dön">${icon('undo', 'sm')}</button>` : ''}${a.custom ? `<button class="icon-btn sm" data-del="${esc(a.id)}" title="Otomasyonu sil">${icon('trash', 'sm')}</button>` : ''}` : '');
    const m = modal({ title: 'Otomasyonlar', icon: 'zap', body: `<div class="row" style="gap:10px;align-items:flex-start;margin:-4px 0 8px"><p class="muted" style="margin:0;font-size:12.5px;flex:1">Her kuralı tek başına çalıştırabilir veya ilgili ekranı açabilirsiniz. “Seçilenleri Çalıştır” yalnızca seçili (açık) kuralları çalıştırır.${yon ? ' Yöneticiler otomasyonları düzenleyebilir ve yenisini ekleyebilir.' : ''}</p>${yon ? `<button class="btn btn-sm btn-primary" data-newauto>${icon('plus', 'sm')}Yeni Otomasyon</button>` : ''}</div><ul class="list-plain auto-list" style="margin:-4px -4px">${AUTO.map((a) => `<li style="padding:12px 4px" data-row="${esc(a.id)}"><div class="li-t"><div class="auto-title"><b>${esc(a.t)}</b>${a.custom ? ' <span class="badge violet plain">Özel</span>' : a.edited ? ' <span class="badge info plain">Düzenlendi</span>' : ''}<span class="grow"></span>${tools(a)}</div><small>${esc(desc(a))}</small><div class="auto-res" data-res="${esc(a.id)}"></div><div class="auto-acts"><label class="switch" title="Seçili kurallar “Seçilenleri Çalıştır” ile ve otomatik olarak çalışır"><input type="checkbox" data-a="${esc(a.id)}" ${st[a.id] ? 'checked' : ''}><span></span></label><span class="auto-on">${st[a.id] ? 'Seçili' : 'Kapalı'}</span><span class="grow"></span><button class="btn btn-sm" data-one="${esc(a.id)}" title="Yalnızca bu kuralı şimdi çalıştır">${icon('zap', 'sm')}Çalıştır</button>${AUTO_ROUTE[a.id] ? `<button class="btn btn-sm btn-ghost" data-open="${esc(a.id)}" title="İlgili ekranı aç">${icon('arrowRight', 'sm')}Aç</button>` : ''}</div></div></li>`).join('')}</ul><div data-out></div>${window.KURAL ? KURAL.autoHtml() : ''}`, foot });
    const reopen = () => { m.close(); renderNav(); rerender(true); setTimeout(openAutomation, 30); };
    // Seçim değişince arkadaki sayfa yenilenir (ör. afet kartı ana sayfada açılır / kapanır); pencere açık kalır
    m.el.addEventListener('change', (e) => { const k = e.target.dataset.a; if (k) { st[k] = e.target.checked; LS.set('auto', st); const lab = e.target.closest('.auto-acts').querySelector('.auto-on'); lab.textContent = st[k] ? 'Seçili' : 'Kapalı'; rerender(true); } });
    m.el.addEventListener('click', async (e) => {
      if (yon) {
        if (e.target.closest('[data-newauto]')) { autoDialog(null, reopen); return; }
        const ed = e.target.closest('[data-ed]'); if (ed) { autoDialog(AUTO.find((a) => a.id === ed.dataset.ed), reopen); return; }
        const rs = e.target.closest('[data-rs]'); if (rs) { const c = autoCfg(); delete c.edit[rs.dataset.rs]; LS.set('autoCfg', c); toast('Otomasyon varsayılan haline döndü'); reopen(); return; }
        const dl = e.target.closest('[data-del]'); if (dl) { if (!(await UI.confirmBox('Otomasyonu Sil', 'Bu özel otomasyon silinecek.', 'Sil', true))) return; const c = autoCfg(); c.custom = c.custom.filter((x) => x.id !== dl.dataset.del); LS.set('autoCfg', c); toast('Otomasyon silindi'); reopen(); return; }
      }
      const one = e.target.closest('[data-one]');
      if (one) { const id = one.dataset.one; const r = runRule(id); const box = m.el.querySelector(`[data-res="${id}"]`); box.innerHTML = `<span class="auto-done">${icon('checkCircle', 'sm')}${esc(r)}</span>${AUTO_ROUTE[id] ? ` <a href="${AUTO_ROUTE[id]}" data-go>Sonuçları aç ${icon('arrowRight', 'sm')}</a>` : ''}`; renderNav(); rerender(true); toast(`${esc(AUTO.find((a) => a.id === id).t)}: ${esc(r)}`); return; }
      const op = e.target.closest('[data-open]'); if (op) { m.close(); location.hash = AUTO_ROUTE[op.dataset.open]; return; }
      if (e.target.closest('[data-go]')) { m.close(); return; }
      if (!e.target.closest('[data-mya]')) return;
      const r = KURAL.notifyMissing();
      m.el.querySelector('[data-mya-out]').innerHTML = `<div class="notice" style="margin-top:10px">${icon('checkCircle', 'sm')}<span><b>${r.n} kişiye</b> ${esc(ME.ad)} imzalı eksik veri bildirimi gönderildi.<br><small>${esc(r.ozet.slice(0, 8).join(' · '))}${r.ozet.length > 8 ? ` · +${r.ozet.length - 8}` : ''}</small></span></div>`;
      toast(`${r.n} mimar/mühendise eksik veri bildirimi gönderildi`); renderNav();
    });
    foot.querySelector('[data-run]').onclick = () => {
      const out = m.el.querySelector('[data-out]'); const btn = foot.querySelector('[data-run]'); btn.disabled = true;
      out.innerHTML = `<div style="margin-top:14px"><div class="progress"><span style="width:0%;transition:width .9s ease" data-p></span></div><p class="muted" style="font-size:12.5px">Kurallar çalıştırılıyor…</p></div>`;
      requestAnimationFrame(() => { const p = out.querySelector('[data-p]'); if (p) p.style.width = '100%'; });
      setTimeout(() => {
        const res = AUTO.filter((a) => st[a.id]).map((a) => ({ id: a.id, t: `${a.custom ? `${a.t}: ` : ''}${runRule(a.id)}` }));
        renderNav(); rerender(true);
        const now = new Date().toLocaleString('tr-TR'); LS.set('autoLast', now); foot.querySelector('[data-last]').textContent = 'Son çalışma: ' + now;
        out.innerHTML = `<div class="card" style="margin-top:14px;padding:12px 14px"><b>Çalışma tamamlandı</b><ul class="checklist" style="margin-top:8px">${res.map((x) => `<li class="ok">${icon('checkCircle', 'sm')}<span>${esc(x.t)}</span>${AUTO_ROUTE[x.id] ? `<a class="auto-link" href="${AUTO_ROUTE[x.id]}" data-go>Aç ${icon('arrowRight', 'sm')}</a>` : ''}</li>`).join('') || '<li>Etkin kural yok</li>'}</ul></div>`;
        btn.disabled = false; toast('Seçili otomasyonlar çalıştırıldı');
      }, 1000);
    };
  }
  const autoFieldLabel = (ds, k) => { const it = window.EXCEL ? EXCEL.catalog().find((x) => x.ds === ds && x.key === k) : null; return it ? it.label : k; };
  const autoCondTxt = (a) => { const o = AUTO_OPS().find((x) => x[0] === a.kop) || AUTO_OPS()[0]; return `${autoFieldLabel(a.ds, a.kf)} ${o[0] === 'gun' ? `tarihine ${a.kv} gün veya daha az kaldı` : o[1]}${['dolu', 'boş', 'gun', 'gecti'].includes(a.kop) ? '' : ` “${a.kv}”`}`; };
  /* Otomasyon ekle / düzenle (yalnızca yöneticiler). a: null → yeni; a.custom → özel; diğer → hazır otomasyon.
     Hazır otomasyon da aynı pencereyle düzenlenir: adı, açıklaması, gün ayarı, çalışma mantığı (hazır kural / koşul), koşulu ve eylemi. */
  function autoDialog(a, onDone) {
    if (!APP.isYonetici()) { toast('Otomasyonları yalnızca yöneticiler düzenleyebilir', { type: 'error' }); return; }
    const isNew = !a; const isBase = a && !a.custom;
    const b0 = isBase ? AUTO0.find((y) => y.id === a.id) || {} : {};
    const x = isBase ? { ...autoEq(a.id), eylem: 'say', alici: '', gun: 3, mod: 'hazir', ...a } : (a || { t: '', d: '', ds: 'subeler', kf: '', kop: '=', kv: '', eylem: 'say', alici: '', gun: 3 });
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('save', 'sm')}${isNew ? 'Otomasyonu Ekle' : 'Kaydet'}</button>`;
    const pr = isBase && AUTO_PARAM[x.id];
    const userOpts = DB.kullanicilar.filter((u) => u.tip !== 'Şube' && u.aktif !== 'Pasif').map((u) => `<option value="${esc(u.sicil)}" ${String(u.sicil) === String(x.alici) ? 'selected' : ''}>${esc(u.ad)} · ${esc(u.unvan || u.rol)}</option>`).join('');
    const m = modal({ title: isNew ? 'Yeni Otomasyon' : 'Otomasyonu Düzenle', icon: 'zap', body: `<div class="form-grid">
        <div class="field span-2"><label for="ao_t">Adı <span class="req">*</span></label><input class="input" id="ao_t" value="${esc(x.t)}" placeholder="örn. Ruhsatı olmayan şubeleri bildir"></div>
        <div class="field span-2"><label for="ao_d">Açıklama</label><textarea class="textarea" id="ao_d" rows="2">${esc(x.d || '')}</textarea></div>
        ${isBase ? `<div class="field"><label for="ao_m">Çalışma mantığı</label><select class="select" id="ao_m"><option value="hazir" ${x.mod !== 'kosul' ? 'selected' : ''}>Portalın hazır kuralı</option><option value="kosul" ${x.mod === 'kosul' ? 'selected' : ''}>Aşağıdaki koşul</option></select></div>` : ''}
        ${pr ? `<div class="field" data-pbox><label for="ao_p">${esc(pr.l)}</label><input class="input" type="number" min="1" max="365" id="ao_p" value="${esc(autoParam(x.id))}"></div>` : ''}
        <div class="field"><label for="ao_ds">Kayıt türü</label><select class="select" id="ao_ds">${Object.entries(AUTO_DS).map(([k, l]) => `<option value="${k}" ${k === x.ds ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
        <div class="field"><label for="ao_op">Koşul</label><select class="select" id="ao_op">${AUTO_OPS().map(([k, l]) => `<option value="${esc(k)}" ${k === (x.kop || '=') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
        <div class="field"><label for="ao_kf">Alan</label><div data-khost></div></div>
        <div class="field" data-vbox><label for="ao_v">Değer</label><input class="input" id="ao_v" value="${esc(x.kv || '')}" placeholder="örn. Yok"></div>
        <div class="field"><label for="ao_e">Eylem</label><select class="select" id="ao_e"><option value="say" ${x.eylem !== 'not' ? 'selected' : ''}>Yalnızca say ve göster</option><option value="not" ${x.eylem === 'not' ? 'selected' : ''}>Kişiye not / görev gönder</option></select></div>
        <div class="field" data-nbox><label for="ao_u">Not gidecek kişi</label><select class="select" id="ao_u"><option value="">Seçin</option>${userOpts}</select></div>
        <div class="field" data-nbox><label for="ao_g">Notun son tarihi (gün sonra)</label><input class="input" type="number" min="1" max="90" id="ao_g" value="${esc(x.gun || 3)}"></div>
        <div class="field span-2"><small class="muted" data-cnt></small></div>
      </div><p class="muted" style="font-size:12.5px;margin:6px 0 0" data-notc>${isBase ? 'Hazır kural seçiliyken portalın kendi işlemi çalışır (ör. fatura eşleştirme, firma ataması); “Kişiye not gönder” seçilirse sonucu kişiye not olarak da iletilir. Koşul alanlarından birini değiştirdiğinizde otomasyon bu koşulla çalışır. “Varsayılana dön” ile eski haline getirebilirsiniz.' : 'Otomasyon çalışınca koşulu sağlayan kayıtları sayar. “Kişiye not gönder” seçilirse kişiye son tarihli bir not düşer; aynı otomasyonun açık notu varsa yenisi açılmaz, mevcut not güncellenir.'}</p>`, foot });
    const q = (s) => m.el.querySelector(s);
    let kpick = null;
    const mode = () => (isBase ? q('#ao_m').value : 'kosul');
    const cur = () => ({ ds: q('#ao_ds').value, kf: kpick ? kpick.value() || '' : '', kop: q('#ao_op').value, kv: q('#ao_v').value.trim() });
    const count = () => { const c = cur(); const el = q('[data-cnt]'); if (mode() === 'hazir') { el.textContent = 'Portalın hazır kuralı kullanılıyor; koşul alanları yalnızca “Aşağıdaki koşul” seçilince geçerli olur.'; return; } if (!c.kf) { el.textContent = 'Alan seçilmezse türdeki tüm kayıtlar sayılır.'; return; } try { el.textContent = `Şu an ${autoMatches(c).length} kayıt bu koşulu sağlıyor.`; } catch (_) { el.textContent = ''; } };
    const sync = () => {
      const op = q('#ao_op').value; const hz = mode() === 'hazir';
      q('[data-vbox]').style.display = ['dolu', 'boş', 'gecti'].includes(op) ? 'none' : ''; q('#ao_v').placeholder = op === 'gun' ? 'Gün sayısı, örn. 30' : 'örn. Yok';
      m.el.querySelectorAll('[data-nbox]').forEach((b) => { b.style.display = q('#ao_e').value === 'not' ? '' : 'none'; });
      const pb = q('[data-pbox]'); if (pb) pb.style.display = hz ? '' : 'none';
      ['#ao_ds', '#ao_op', '[data-khost]', '[data-vbox]'].forEach((s) => { const f = q(s).closest('.field'); f.style.opacity = hz ? '.55' : ''; });
      count();
    };
    const toKosul = () => { if (isBase && q('#ao_m').value !== 'kosul') { q('#ao_m').value = 'kosul'; sync(); } };
    const bindF = (keep) => { const kh = q('[data-khost]'); kh.innerHTML = '<input class="input" id="ao_kf" placeholder="Alan adı yazın…">'; const its = (window.EXCEL ? EXCEL.catalog().filter((i) => i.ds === q('#ao_ds').value) : []).map((i) => ({ value: i.key, label: i.label, sub: i.id })); kpick = UI.combo(kh.querySelector('input'), its, { onPick: () => { toKosul(); count(); } }); if (keep && x.kf) kpick.set(x.kf); };
    bindF(true);
    q('#ao_ds').onchange = () => { toKosul(); bindF(false); count(); };
    q('#ao_op').onchange = () => { toKosul(); sync(); };
    q('#ao_v').oninput = () => { toKosul(); count(); };
    q('#ao_e').onchange = sync; if (isBase) q('#ao_m').onchange = sync;
    sync();
    foot.querySelector('[data-ok]').onclick = () => {
      const t = q('#ao_t').value.trim(); const d = q('#ao_d').value.trim();
      if (!t) { q('#ao_t').classList.add('invalid'); toast('Otomasyona bir ad verin', { type: 'error' }); return; }
      const v = cur(); const kfIn = q('#ao_kf'); const kosul = mode() === 'kosul';
      if (kosul) {
        if (kfIn.value.trim() && !v.kf) { kfIn.classList.add('invalid'); toast('Alanı listeden seçin veya boş bırakın', { type: 'error' }); return; }
        if (v.kf && !['dolu', 'boş', 'gecti'].includes(v.kop) && !v.kv) { q('#ao_v').classList.add('invalid'); toast('Koşul değerini yazın', { type: 'error' }); return; }
        if (v.kop === 'gun' && !(Number(v.kv) >= 0)) { q('#ao_v').classList.add('invalid'); toast('Gün sayısı yazın', { type: 'error' }); return; }
      }
      const eylem = q('#ao_e').value; const alici = q('#ao_u').value;
      if (eylem === 'not' && !alici) { q('#ao_u').classList.add('invalid'); toast('Notun gideceği kişiyi seçin', { type: 'error' }); return; }
      const gun = Math.max(1, Number(q('#ao_g').value) || 3);
      const kural = { ...v, kv: ['dolu', 'boş', 'gecti'].includes(v.kop) ? '' : v.kv };
      const c = autoCfg();
      if (isBase) {
        const p = pr ? Math.max(1, Math.min(365, Number(q('#ao_p').value) || pr.v)) : undefined;
        const ed = { ...(t !== b0.t ? { t } : {}), ...(d !== b0.d ? { d } : {}), ...(pr && p !== pr.v ? { p } : {}), ...(kosul ? { mod: 'kosul', ...kural } : {}), ...(eylem === 'not' ? { eylem, alici, gun } : {}) };
        if (Object.keys(ed).length) c.edit[x.id] = ed; else delete c.edit[x.id];
      } else {
        const rec = { t, d, ...kural, eylem, alici: eylem === 'not' ? alici : '', gun };
        if (isNew) c.custom.push({ id: `AO${Date.now().toString(36)}`, ...rec }); else c.custom = c.custom.map((y) => (y.id === x.id ? { ...y, ...rec } : y));
      }
      LS.set('autoCfg', c); m.close(); toast(isNew ? 'Otomasyon eklendi' : 'Otomasyon güncellendi'); onDone && onDone();
    };
  }
  /* ---------------- Yeni talep (Hizmet binası / Bankamatik) ---------------- */
  APP.newTalep = (pre = {}) => {
    // Şube kullanıcısı nereden açarsa açsın yalnızca kendi şubesi adına talep girer
    if (isSubeUser()) { const s0 = subeOfMe(); pre = { ...pre, sube: s0 ? s0.ad : '', kilit: true }; }
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = '<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>Talebi oluştur</button>';
    const subeler = DB.subeler.filter((s) => s.aktif);
    const m = modal({ title: pre.baslik || (pre.tip === 'Bankamatik' ? 'Bankamatik talebi girişi' : 'Yeni hizmet binası talebi'), icon: pre.tur === 'Yeni Ürün' ? 'cart' : 'wrench', wide: true, body: `
      <div class="form-grid">
        <div class="field span-2"><label for="ts">Şube / Birim <span class="req">*</span></label><input class="input" id="ts" value="${esc(pre.sube || '')}" placeholder="Şube adı, kodu, il veya ilçe yazın…"><small class="muted" id="tsi" style="font-size:12px"></small></div>
        <div class="field"><label for="tt">Talep tipi</label><select class="select" id="tt">${['Hizmet Binası', 'Bankamatik'].map((x) => `<option ${x === (pre.tip || 'Hizmet Binası') ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="field"><label for="tk">Kategori <span class="req">*</span></label><select class="select" id="tk"><option value="">Seçiniz…</option>${Object.keys(pre.katalog || DB.KATEGORI).map((x) => `<option ${x === pre.kategori ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="field span-2"><label for="tkn">Konu <span class="req">*</span></label><input class="input" id="tkn" value="${esc(pre.konu || '')}" placeholder="Kısaca sorunu tanımlayın" list="tkl"><datalist id="tkl"></datalist></div>
        <div class="field"><span class="label">Öncelik</span><div class="seg">${['Düşük', 'Normal', 'Yüksek', 'Acil'].map((x) => `<label><input type="radio" name="to" value="${x}" ${(pre.oncelik || 'Normal') === x ? 'checked' : ''}><span>${x}</span></label>`).join('')}</div></div>
        <div class="field"><label for="tbas">İstenen başlangıç</label><input class="input" type="date" id="tbas" value="${TODAY}" min="${TODAY}"></div>
        <div class="field span-2"><label for="ta">Açıklama</label><textarea class="textarea" id="ta" placeholder="Arızanın yeri, ne zamandan beri devam ettiği, erişim bilgisi…"></textarea></div>
        <label class="dropzone span-2" style="padding:16px">${icon('upload')} Fotoğraf ekleyin (isteğe bağlı)<input type="file" accept="image/*" multiple hidden id="tf"></label><div class="span-2 muted" id="tfl" style="font-size:12.5px"></div>
      </div>`, foot });
    const k = m.el.querySelector('#tk'); const fillK = () => { m.el.querySelector('#tkl').innerHTML = ((pre.katalog || DB.KATEGORI)[k.value] || []).concat(pre.oneriKonu || []).map((x) => `<option value="${esc(x)}">`).join(''); }; k.onchange = fillK; fillK();
    const sInfo = (s) => { m.el.querySelector('#tsi').textContent = s ? `${s.kod} · ${s.tip} · ${DB.trTitle(s.ilce)}/${DB.trTitle(s.il)} · ${s.adres}` : ''; };
    const subePick = UI.combo(m.el.querySelector('#ts'), subeler.map((s) => ({ value: s.ad, label: s.ad, sub: `${s.kod} · ${s.tip} · ${DB.trTitle(s.ilce)}/${DB.trTitle(s.il)}` })), { top: pre.oneriSube || [], onPick: (x) => sInfo(DB.subeler.find((s) => s.ad === x.value)) });
    sInfo(DB.subeler.find((s) => s.ad === pre.sube));
    if (pre.oneriKonu && pre.oneriKonu.length) m.el.querySelector('#tkn').insertAdjacentHTML('afterend', `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">${pre.oneriKonu.map((x) => `<button type="button" class="chip" data-konu="${esc(x)}">${esc(x)}</button>`).join('')}</div>`);
    m.el.addEventListener('click', (e) => { const c = e.target.closest('[data-konu]'); if (c) { m.el.querySelector('#tkn').value = c.dataset.konu; m.el.querySelectorAll('[data-konu]').forEach((x) => x.classList.toggle('on', x === c)); } });
    if (!pre.sube) setTimeout(() => m.el.querySelector('#ts').focus(), 60);
    if (pre.kilit) { const ti = m.el.querySelector('#ts'); ti.readOnly = true; ti.title = 'Kendi şubeniz adına talep açabilirsiniz'; }
    m.el.querySelector('#tf').onchange = (e) => { m.el.querySelector('#tfl').textContent = [...e.target.files].map((f) => f.name).join(', '); };
    foot.querySelector('[data-ok]').onclick = () => {
      const subeAd = subePick.value() || m.el.querySelector('#ts').value.trim(); const s = DB.subeler.find((x) => x.ad === subeAd || x.kod === subeAd);
      const konu = m.el.querySelector('#tkn').value.trim(); let bad = false;
      if (!s) { m.el.querySelector('#ts').classList.add('invalid'); bad = true; }
      if (!k.value) { k.classList.add('invalid'); bad = true; }
      if (konu.length < 3) { m.el.querySelector('#tkn').classList.add('invalid'); bad = true; }
      if (bad) { toast('Zorunlu alanları doldurun', { type: 'error' }); return; }
      const tip = m.el.querySelector('#tt').value; const no = DB.nextTalepNo();
      DB.add('talepler', { talepNo: no, tarih: TODAY, sube: s.ad, subeKod: s.kod, il: s.il, kategori: k.value, konu, tur: tip === 'Bankamatik' ? 'Bankamatik' : 'Arıza', tip, oncelik: m.el.querySelector('[name=to]:checked').value, talepEden: ME.ad, durum: 'Açık', aciklama: m.el.querySelector('#ta').value, kapanis: '' });
      if (pre.tur) DB.update('talepler', no, { tur: pre.tur });
      m.close();
      // Otomasyon: iş emri açılır ve şubenin sorumlu mimarına (yoksa talebi açana) yönlendirilir
      if (APP.autoOn('isemri')) {
        const sahip = s.sorumluMimar || ME.ad;
        const e = { isEmriNo: DB.nextIsEmriNo(), talepNo: no, tarih: TODAY, sube: s.ad, firma: '', isEmriSahibi: sahip, yonlendiren: 'Sistem (otomasyon)', durum: 'Açık', kategori: k.value, konu };
        DB.add('isEmirleri', e);
        if (PAGES.canAssign(e) && APP.autoOn('atama')) { const r = PAGES.autoAssign([e]); toast(`<b>${no}</b> talebi açıldı · görev ${esc(Object.keys(r.out)[0] || '')} firmasına otomatik atandı`, { action: 'Görevler', onAction: () => { location.hash = '#/m/talep/aksiyon-bekleyen-gorevlerim'; } }); }
        else if (PAGES.canAssign(e)) toast(`<b>${no}</b> talebi açıldı · iş emri ${e.isEmriNo} sizde`, { action: 'Firmaya görev ata', onAction: () => PAGES.assignDialog(e.isEmriNo), ms: 9000 });
        else toast(`<b>${no}</b> talebi açıldı · iş emri <b>${esc(sahip)}</b> kişisine yönlendirildi`, { action: 'Taleplerim', onAction: () => { location.hash = '#/m/talep/acik-taleplerim'; } });
      } else toast(`<b>${no}</b> numaralı talep oluşturuldu`, { action: 'Taleplerim', onAction: () => { location.hash = '#/m/talep/acik-taleplerim'; } });
      rerender();
    };
  };

  /* ---------------- Komut paleti ---------------- */
  function openPalette(initial) {
    if ($('.palette')) return;
    if (typeof initial !== 'string') initial = '';
    const ov = document.createElement('div'); ov.className = 'overlay'; ov.style.zIndex = 105;
    const p = document.createElement('div'); p.className = 'palette'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Hızlı arama');
    p.innerHTML = `<div class="palette-input">${icon('search')}<input placeholder="Sayfa, bina, şube, proje, form, görev ara…" aria-label="Ara" autocomplete="off"><span class="kbd">Esc</span></div><div class="palette-list" role="listbox"></div><div class="palette-foot"><span><span class="kbd">↑</span> <span class="kbd">↓</span> gezin</span><span><span class="kbd">Enter</span> aç</span><span><span class="kbd">Esc</span> kapat</span></div>`;
    document.body.append(ov, p);
    const inp = p.querySelector('input'); const list = p.querySelector('.palette-list');
    let items = []; let sel = 0;
    const close = () => { ov.remove(); p.remove(); };
    ov.onclick = close;
    const actions = [
      { g: 'Hızlı işlemler', t: 'Yeni satın alma talebi', s: 'Kibele formu oluştur', ic: 'plus', run: () => (location.hash = '#/sa/yeni') },
      { g: 'Hızlı işlemler', t: 'Yeni arıza / hizmet binası talebi', s: 'Talep Yönetimi', ic: 'wrench', run: () => APP.newTalep() },
      { g: 'Hızlı işlemler', t: 'Firmaya görev ata', s: 'Açık İş Emirlerim › Görev Ataması Bekleyen', ic: 'send', run: () => (location.hash = '#/m/talep/acik-is-emirlerim?view=atama') },
      { g: 'Hızlı işlemler', t: 'Yeni zamanlanmış Excel raporu', s: 'Otomatik Raporlama', ic: 'calendar', run: () => { location.hash = '#/raporlar'; setTimeout(() => RAPOR.planDialog(null, rerender), 150); } },
      { g: 'Hızlı işlemler', t: 'Deprem ve hava durumu uyarıları', s: 'Şube risk takibi', ic: 'shield', run: () => { location.hash = '#/?afet=uyari'; } },
      { g: 'Hızlı işlemler', t: 'E-posta uyarıları', s: 'Statü değişikliği ve bekleyen onay mailleri', ic: 'mail', run: () => { location.hash = '#/uyarilar'; } },
      { g: 'Hızlı işlemler', t: 'Temayı değiştir', s: 'Açık / koyu', ic: 'moon', run: () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark') },
      { g: 'Hızlı işlemler', t: 'Vekalet Al/Bırak', s: 'Onay yetkisi devri', ic: 'key', run: openVekalet },
      { g: 'Hızlı işlemler', t: 'Otomasyonları çalıştır', s: 'OTO Çalıştır', ic: 'zap', run: openAutomation },
      { g: 'Hızlı işlemler', t: 'Hızlı Gezinti Turu', s: 'Arayüzü tanıyın', ic: 'compass', run: startTour },
      { g: 'Hızlı işlemler', t: 'Yeni fatura girişi', s: 'İnşaat Yönetimi › Faturalar', ic: 'receipt', run: () => { location.hash = '#/m/insaat/tum-faturalar'; setTimeout(() => PAGES.faturaDialog(null, rerender), 150); } },
      ...(window.YETKI && YETKI.isAdmin() ? [{ g: 'Hızlı işlemler', t: 'Kullanıcılar ve Yetkiler', s: 'Kişi ekle / çıkar, yetki talepleri', ic: 'key', run: () => { location.hash = '#/yetkiler'; } }] : []),
    ];
    const sube = isSubeUser(); const git = (h) => () => { location.hash = h; };
    const izinli = (r) => !sube || /^#\/(\?|$|taleplerim|sube-bilgi|ozet|kilavuz|ayarlar)/.test(String(r || ''));
    // Şube kullanıcısı: yalnızca kendi ekranları ve şubesinin talepleri aranır
    if (sube) actions.splice(0, actions.length, { g: 'Hızlı işlemler', t: 'Yeni ürün talebi', s: 'Şube adına', ic: 'cart', run: () => newSubeTalep('urun') }, { g: 'Hızlı işlemler', t: 'Bakım / onarım / arıza talebi', s: 'Şube adına', ic: 'wrench', run: () => newSubeTalep('ariza') }, ...actions.filter((x) => ['Temayı değiştir', 'Hızlı Gezinti Turu'].includes(x.t)));
    const SUBE_SAYFA = [['Tüm Talepler', '#/taleplerim', 'inbox'], ['Açık Talepler', '#/taleplerim?d=Açık', 'clock'], ['Sabit Kıymetler', '#/sube-bilgi?tab=sabit', 'layers'], ['Reklam Bilgileri', '#/sube-bilgi?tab=reklam', 'flag'], ['Kat, Tahliye ve Erişilebilirlik Planları', '#/sube-bilgi?tab=plan', 'file'], ['Şube Fotoğrafları', '#/sube-bilgi?tab=foto', 'image'], ['İş Özeti', '#/ozet', 'printer'], ['Kullanım Kılavuzu', '#/kilavuz', 'file'], ['Ayarlar', '#/ayarlar', 'sliders']];
    const pages = sube ? SUBE_SAYFA.map(([t, h, ic]) => ({ g: 'Sayfalar', t, s: 'Şube', ic, k: norm(t), run: git(h) })) : PAGES.LEAVES.filter((x) => !x.leaf.yonetici || APP.isYonetici()).map(({ mod, leaf, group }) => ({ g: 'Sayfalar', t: leaf.label, s: [mod.label, group].filter(Boolean).join(' › '), ic: mod.icon, k: norm(`${leaf.label} ${mod.label} ${group || ''} ${leaf.kw || ''}`), run: () => (location.hash = leaf.href || `#/m/${mod.id}/${leaf.id}`) }));
    const rec = (ds, f) => DB[ds].map(f);
    let recIndex = null;
    const buildIndex = () => recIndex || (recIndex = sube ? subeTalepler().map((r) => ({ g: 'Şube talepleri', t: `${r.talepNo} · ${r.konu}`, s: `${r.kategori || ''} · ${r.durum}`, ic: 'inbox', k: norm(`${r.talepNo} ${r.konu} ${r.kategori} ${r.durum}`), run: () => PAGES.recordDrawer('talepler', r) })) : [].concat(
      rec('binalar', (r) => ({ g: 'Binalar', t: r.ad, s: `Bina kartı ${r.id} · ${DB.trTitle(r.il)}`, ic: 'building', k: norm(`${r.ad} ${r.id} ${r.il}`), run: () => (location.hash = `#/r/bina/${r.id}`) })),
      rec('subeler', (r) => ({ g: 'Şubeler', t: `${r.kod} · ${r.ad}`, s: `${r.tip} · ${r.konsept || ''}`, ic: 'store', k: norm(`${r.kod} ${r.ad}`), run: () => (location.hash = `#/r/sube/${r.kod}`) })),
      rec('gayrimenkuller', (r) => ({ g: 'Gayrimenkuller', t: `${r.no} · ${r.binaAdi}`, s: `${r.kullanim} · ${r.mulkiyet}`, ic: 'building', k: norm(`${r.no} ${r.binaAdi} ${r.adres}`), run: () => (location.hash = `#/r/gm/${r.no}`) })),
      rec('projeler', (r) => ({ g: 'Projeler', t: r.ad, s: `${r.kod} · ${r.statu}`, ic: 'crane', k: norm(`${r.kod} ${r.ad} ${r.mimar}`), run: () => (location.hash = `#/r/proje/${r.kod}`) })),
      rec('satinAlma', (r) => ({ g: 'Satın alma formları', t: r.konu, s: `${r.talNo} · ${r.durum}`, ic: 'cart', k: norm(`${r.talNo} ${r.konu} ${r.talepEden}`), run: () => (location.hash = `#/r/sa/${r.talNo}`) })),
      rec('gorevler', (r) => ({ g: 'Görevler', t: `${r.gorevNo} · ${r.konu}`, s: `${r.servis} · ${r.statu}`, ic: 'clipboard', k: norm(`${r.gorevNo} ${r.konu} ${r.servis} ${r.firma} ${r.talepNo}`), run: () => (location.hash = `#/r/gorev/${r.gorevNo}`) })),
      rec('tedarikciler', (r) => ({ g: 'Tedarikçiler', t: r.ad, s: `${r.kategori} · ★ ${r.puan}`, ic: 'truck', k: norm(`${r.ad} ${r.kategori}`), run: () => PAGES.recordDrawer('tedarikciler', r) })),
    ));
    function compute() {
      const q = norm(inp.value.trim());
      if (!q) {
        const recent = LS.get('recent', []).filter((r) => izinli(r.route)).map((r) => ({ g: 'Son görüntülenenler', t: r.title, s: r.sub, ic: r.icon, run: () => (location.hash = r.route) }));
        const favs = LS.get('favs', []).filter((f) => izinli(f.route)).map((f) => ({ g: 'Favoriler', t: f.title, s: 'Favori', ic: 'star', run: () => (location.hash = f.route) }));
        items = recent.slice(0, 5).concat(favs.slice(0, 4), actions); return;
      }
      const terms = q.split(/\s+/);
      const match = (x) => { const hay = x.k || norm(`${x.t} ${x.s}`); return terms.every((t) => aramaUyar(hay, t)); };
      const out = []; const per = {};
      // Başlığında aranan kelimelerin hepsi geçen sayfalar önce gelir
      const puan = (x) => { const ad = norm(x.t); return (ad.startsWith(q) ? 4 : 0) + (ad.includes(q) ? 2 : 0) + (terms.every((t) => ad.includes(t)) ? 1 : 0); };
      const sayfalar = pages.filter(match).map((x, i) => [x, puan(x), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map((x) => x[0]);
      [...actions.filter(match), ...sayfalar, ...buildIndex().filter(match)].forEach((x) => { per[x.g] = (per[x.g] || 0) + 1; if (per[x.g] <= (x.g === 'Sayfalar' ? 8 : 5)) out.push(x); });
      items = out;
    }
    function draw() {
      if (!items.length) { list.innerHTML = `<div class="empty" style="padding:32px">${icon('search', 'lg')}<b>Sonuç bulunamadı</b>Farklı bir kelime veya kod deneyin.</div>`; return; }
      let g = ''; list.innerHTML = items.map((x, i) => { const head = x.g !== g ? `<div class="palette-group">${esc(x.g)}</div>` : ''; g = x.g; return `${head}<div class="palette-item ${i === sel ? 'on' : ''}" data-i="${i}" role="option" aria-selected="${i === sel}"><span class="pi-ic">${icon(x.ic || 'arrowRight', 'sm')}</span><span class="pi-t"><b>${esc(x.t)}</b><small>${esc(x.s || '')}</small></span>${i === sel ? icon('arrowRight', 'sm') : ''}</div>`; }).join('');
      const on = list.querySelector('.on'); on && on.scrollIntoView({ block: 'nearest' });
    }
    const run = (i) => { const x = items[i]; if (!x) return; close(); x.run(); };
    inp.addEventListener('input', () => { sel = 0; compute(); draw(); });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(items.length - 1, sel + 1); draw(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
      if (e.key === 'Enter') { e.preventDefault(); run(sel); }
      if (e.key === 'Escape') close();
    });
    list.addEventListener('click', (e) => { const it = e.target.closest('[data-i]'); if (it) run(+it.dataset.i); });
    list.addEventListener('mousemove', (e) => { const it = e.target.closest('[data-i]'); if (it && +it.dataset.i !== sel) { sel = +it.dataset.i; list.querySelectorAll('.palette-item').forEach((x) => x.classList.toggle('on', +x.dataset.i === sel)); } });
    inp.value = initial; compute(); draw(); inp.focus();
  }
  APP.openPalette = openPalette;

  /* ---------------- Tur ---------------- */
  let tourTimer = 0;
  function startTour() {
    if (UI.tourActive && UI.tourActive()) return;
    clearTimeout(tourTimer);
    // Tur hep aynı düzende başlar: menü ağacı küçülür, ana sayfa en üstten açılır
    closeBottomPop(); APP.collapseTree();
    if (location.hash !== '#/' && location.hash !== '') location.hash = '#/';
    window.scrollTo(0, 0);
    tourTimer = setTimeout(() => /^#?\/?$/.test(location.hash) && UI.tour([
      // Sıra ekrandaki konuma göre: sol menü → üst çubuk (soldan sağa) → ana sayfa (yukarıdan aşağıya)
      { el: '#sidebar', title: 'Tek Menüde İki Sistem', text: 'İşleyiş (İnşaat, Emlak, Talep Yönetimi) ve Kibele (Satın Alma) artık aynı menüde. Üstteki kutuyla menüde anında arama yapabilirsiniz.' },
      { el: '.nav-item[href="#/atolye"]', title: 'Atölye', text: 'Kod bilmeden platform verilerini bir çalışma sayfasına çekin, şube koduna göre eşleştirin, renklendirin, kaydedip paylaşın ve Excel\'e aktarın.' },
      { el: '.nav-item[href="#/raporlar"]', title: 'Otomatik Raporlama', text: 'Herhangi bir liste sayfasını veya Atölye çalışmasını günlük, haftalık ya da aylık Excel raporu olarak zamanlayın; raporlar indirilmeye hazırlanır veya e-postayla gönderilir.' },
      { el: '.nav-item[href="#/uyarilar"]', title: 'E-posta Uyarıları', text: 'Statüsü değişen kayıtlar ilgili kişilere, onay sırası gelen kayıtlar işlemi yapacak kişiye e-postayla bildirilir. Hazırlanan mailleri burada görür, açıp kapatır ve bekleyenlere hatırlatma gönderirsiniz.' },
      { el: '.nav-item[href="#/menkuller"]', title: 'Depo Menkulleri', text: 'TUTOM, ATOM ve Kule depolarındaki menkulleri numaralarıyla takip edin; seçtiğiniz menkulleri bir şubenin sabit kıymetler raporuna veya başka depoya gönderin, isterseniz destek hizmetlerine kayıt e-postası hazırlayın.' },
      { el: '.nav-item[href="#/takvim"]', title: 'Vade Takvimi', text: 'DASK, emlak vergisi, proje etap ve hedef tarihleri, görev hedefleri ve fatura vadeleri tek zaman çizelgesinde; 30, 60 ve 90 günlük filtrelerle.' },
      { el: '#searchBtn', title: 'Her Şeyi Arayın', text: '<span class="kbd">Ctrl</span> + <span class="kbd">K</span> ile bina, şube, proje, görev veya form numarasını yazıp doğrudan kaydı açın.' },
      { el: '[data-tour=radar]:not(:empty)', title: 'Eksik Veri ve Risk Radarı', text: 'Zorunlu alanı boş kalan kayıtlar ve kritik gecikmeler burada sayılır. Tıklayınca kayıt türüne ve disipline göre döküm açılır; seçtiğinizde liste yalnızca o satırlarla açılır.' },
      { el: '#saveState:not(:empty)', title: 'Otomatik Kayıt ve Yedek', text: 'Her değişiklik bu tarayıcıya anında kaydedilir. Son yedek ve son dışa aktarma zamanı burada görünür; 7 günden eski yedekte uyarı rengine döner. Yanlış bir düzenlemeyi Ctrl + Z ile geri alabilirsiniz.' },
      { el: '#autoBtn', title: 'Otomasyonlar', text: 'Kuralları açıp kapatın ve şimdi çalıştırın. Müdür Yardımcıları buradan eksik veri bildirimi gönderir.' },
      { el: '#notifBtn', title: 'Bildirimler', text: 'Onay bekleyen formlar, yönetici notları, eksik veri bildirimleri, süre aşımları, afet ve rapor uyarıları burada toplanır.' },
      { el: '#userBtn', title: 'Kullanıcı ve Ayarlar', text: 'Vekalet, tema, kılavuz ve veri dosyası (Excel yedek/geri yükleme) kullanıcı menüsünde.' },
      { el: '[data-tour=new]', title: 'Hızlı İşlemler', text: 'Yeni satın alma talebi adım adım sihirbazla oluşturulur ve otomatik taslak olarak kaydedilir.' },
      { el: '#notlar', title: 'Yönetici Notları', text: 'Yöneticilerin size gönderdiği son tarihli görevler burada, kalan süre sayacıyla görünür. Süresi yaklaşan veya geçen notlar kartı parlatır.' },
      { el: '[data-tour=kpi]', title: 'Size Ait İşler', text: 'Onayınızı bekleyen formlar, aksiyon bekleyen görevler ve projeleriniz tek bakışta. Kartlara tıklayarak listeye gidin.' },
      { el: '#afet', title: 'Şube Risk Takibi', text: 'Şubelerin yakınındaki depremler ve 7 günlük kuvvetli yağış uyarıları. Uyarıdan tek tıkla hasar tespit talebi açabilirsiniz.' },
      { el: '.nt-fab', title: 'Notlarım', text: 'Kendinize hızlı notlar alın. Notlarınız yalnızca bu tarayıcıda saklanır; istediğiniz zaman sağ alttan açıp düzenleyebilirsiniz.' },
      { el: '.as-fab', title: 'Portal Asistanı', text: 'Şube, bina, proje, görev, fatura ve firma kayıtlarıyla ilgili doğal Türkçe sorular sorun; sayma, listeleme ve eksikleri anında görün.' },
    ].filter((s) => document.querySelector(s.el)), () => LS.set('toured', true)), 250);
  }

  /* ---------------- Ana sayfa ---------------- */
  function gaugeHtml(p, label, foot) {
    const R = 74, C = 2 * Math.PI * R, a = (p / 100) * 2 * Math.PI - Math.PI / 2;
    const tone = p >= 85 ? 'var(--success)' : p >= 60 ? 'var(--warning)' : 'var(--danger)';
    return `<div class="gauge" style="--gc:${tone}" role="img" aria-label="${label}: %${p}">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle class="g-ticks" cx="100" cy="100" r="92" fill="none" stroke-width="5" stroke-dasharray="1.2 4.6"/>
        <circle class="g-track" cx="100" cy="100" r="${R}" fill="none" stroke-width="12"/>
        <circle class="g-bar" cx="100" cy="100" r="${R}" fill="none" stroke-width="12" stroke-linecap="round" transform="rotate(-90 100 100)" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}" data-off="${(C * (1 - p / 100)).toFixed(1)}"/>
        ${p > 0 ? `<circle class="g-knob" cx="${(100 + R * Math.cos(a)).toFixed(1)}" cy="${(100 + R * Math.sin(a)).toFixed(1)}" r="8"/>` : ''}
      </svg>
      <div class="gauge-center"><div class="gauge-val num">${p}<sup>%</sup></div><div class="gauge-lbl">${esc(label)}</div></div>
    </div><div class="gauge-foot">${foot}</div>`;
  }
  function animateGauge(scope) { const b = scope.querySelector('.g-bar'); if (b) requestAnimationFrame(() => requestAnimationFrame(() => (b.style.strokeDashoffset = b.dataset.off))); }
  function renderHome(root, params = {}) {
    const c = counts(); const h = new Date().getHours();
    const greet = h < 6 ? 'İyi geceler' : h < 12 ? 'Günaydın' : h < 18 ? 'İyi günler' : 'İyi akşamlar';
    const onay = DB.satinAlma.filter((r) => r.phase === 'Onay' && r.onayci === ME.ad);
    const aksiyon = DB.satinAlma.filter((r) => r.talepEden === ME.ad && ['Teklif Süresi Sona Erdi', 'Geri çekildi', 'Revizyon Bekleniyor', 'Taslak olarak kaydedildi'].includes(r.durum));
    const gorevMine = DB.gorevler.filter((g) => g.isEmriSahibi === ME.ad && ['Açık', 'Görev Onayda'].includes(g.statu)).sort((a, b) => (a.hedef < b.hedef ? -1 : 1));
    root.innerHTML = `
      <section class="hero hero-glass"><nav class="hero-tabs" aria-label="Modüller"><a href="#/" aria-current="page">Genel Bakış</a><a href="#/m/insaat/tum-projeler">İnşaat</a><a href="#/m/emlak/bina-kartlari">Emlak</a><a href="#/m/talep/aksiyon-bekleyen-gorevlerim">Talep</a><a href="#/m/satinalma/olusturdugum">Satın Alma</a></nav><svg class="deco" viewBox="0 0 220 150" fill="none" stroke-width="2"><path d="M10 150V70h40v80M60 150V30h50v120M120 150V55h35v95M165 150V90h45v60"/><path d="M75 45h8M90 45h8M75 60h8M90 60h8M75 75h8M90 75h8M75 90h8M90 90h8M130 70h6M142 70h6M130 85h6M142 85h6M20 85h6M32 85h6M20 100h6M32 100h6"/></svg>
        <h1><span class="brand-mark hero-mark" aria-hidden="true">${BRAND_ICON}</span>${greet}, ${esc(ME.ad.split(' ')[0])}</h1><p>${esc(ME.birim)} · ${esc(ME.ekip)} · ${esc(ME.unvan)} · Sicil ${esc(ME.sicil)}</p>
        <div class="hero-actions" data-tour="new"><a class="btn btn-primary solid" href="#/sa/yeni">${icon('plus', 'sm')}Yeni Satın Alma Talebi</a><button class="btn" data-h="talep">${icon('wrench', 'sm')}Arıza Talebi Aç</button><button class="btn" data-h="search">${icon('search', 'sm')}Bina / Şube Bul</button><button class="btn" data-h="edit" aria-pressed="${homeEditing}">${icon('sliders', 'sm')}${homeEditing ? 'Düzenlemeyi Bitir' : 'Ana Sayfayı Düzenle'}</button></div></section>
      <div class="grid g-4" data-tour="kpi" data-wid="kpi" style="margin-bottom:20px">
        ${APP.isYonetici() ? PAGES.kpi('Onayımı Bekleyen Formlar', fmtInt(c.onay), { ic: 'inbox', tone: c.onay ? 'danger' : 'success', href: '#/m/satinalma/onayimda', foot: c.onay ? 'Kibele · Satın Alma' : 'Bekleyen Onay Yok' }) : PAGES.kpi('Satın Alma Taleplerim', fmtInt(c.saMine), { ic: 'cart', href: '#/m/satinalma/olusturdugum', foot: c.taslak ? `${c.taslak} Taslak Bekliyor` : 'Kibele · Satın Alma' })}
        ${PAGES.kpi('Aksiyon Bekleyen Görevlerim', fmtInt(c.gorev), { ic: 'clipboard', tone: 'warning', href: '#/m/talep/aksiyon-bekleyen-gorevlerim', foot: c.gorevLate ? `<span style="color:var(--danger)">${c.gorevLate} Gecikme</span>` : 'Gecikme Yok' })}
        ${PAGES.kpi('Aktif Projelerim', fmtInt(c.proje), { ic: 'crane', href: '#/m/insaat/aksiyon-bekleyen-projelerim', foot: 'Mimar Olarak Atandığınız' })}
        ${PAGES.kpi('Aksiyon Bekleyen Faturalar', fmtInt(c.fatura), { ic: 'receipt', tone: 'violet', href: '#/m/insaat/aksiyon-bekleyen-faturalarim', foot: `${c.dask} DASK Poliçesi Yenilenecek` })}
      </div>
      ${APP.autoOn('afet') ? '<div data-afet data-wid="afet" style="margin-bottom:16px"></div>' : ''}
      <div class="grid g-main home-main"><div class="stack" data-left></div><div class="stack" data-right></div></div>
      <div class="grid g-2 home-pins" style="margin-top:16px" data-pins></div>
      <div class="grid g-2" style="margin-top:16px" data-charts></div>
      <div class="grid g-2 home-bottom" style="margin-top:16px" data-bottom></div>`;
    const af = root.querySelector('[data-afet]');
    if (af && window.AFET) { const tab = { deprem: 'uyari', yagis: 'uyari' }[params.afet] || params.afet; AFET.renderCard(af, tab ? { tab } : {}); if (params.afet) setTimeout(() => af.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120); }
    if (!DB.hasData()) {
      root.querySelector('.hero').insertAdjacentHTML('afterend', `<div class="card" data-nodata style="margin-bottom:16px;border:2px dashed var(--warning)"><div class="card-body row" style="gap:14px;flex-wrap:wrap"><span class="kpi-icon warning" style="width:40px;height:40px;border-radius:10px;display:grid;place-items:center;background:var(--warning-bg);color:var(--warning)">${icon('upload')}</span><div style="flex:1;min-width:240px"><b>Henüz veri yüklenmedi</b><div class="muted" style="font-size:13px">Portal boş kabuk olarak açılır. Veri dosyanızı (.xlsx) yükleyin; tüm modüller anında bu veriyle çalışır.${window.DEMO ? ' Denemek için Ayarlar ekranındaki Deneme Verisi Oluştur düğmesini kullanabilirsiniz.' : ''}</div></div><a class="btn btn-primary" href="#/ayarlar">${icon('upload', 'sm')}Veri Dosyasını Geri Yükle</a></div></div>`);
    }
    root.querySelector('[data-h=talep]').onclick = () => APP.newTalep();
    root.querySelector('[data-h=search]').onclick = openPalette;
    root.querySelector('[data-h=edit]').onclick = () => { homeEditing = !homeEditing; rerender(); };
    const L = root.querySelector('[data-left]'), R = root.querySelector('[data-right]');
    const saCols = [{ l: 'Tarih', f: (r) => fmtDate(r.tarih) }, { l: 'Form Numarası', f: (r) => `<span class="cell-link">${esc(r.talNo)}</span>` }, { l: 'Form Konusu', f: (r) => esc(r.konu) }, { l: 'Statü', f: (r) => badge(r.durum) }, { l: 'Düzenleyen', f: (r) => esc(r.talepEden) }];
    // Onay yalnızca yöneticilerde; mimar ve mühendisler kendi satın alma taleplerini görür
    if (APP.isYonetici()) L.appendChild(PAGES.card(`Onay Bekleyen Formlar <span class="count-pill">${onay.length}</span>`, PAGES.miniTable(saCols, onay.slice(0, 6), { onRow: (r) => (location.hash = `#/r/sa/${r.talNo}`) }), { flush: true, actions: `<a class="btn btn-sm btn-ghost" href="#/m/satinalma/onayimda">Tümü ${icon('arrowRight', 'sm')}</a>` }));
    else { const myForms = DB.satinAlma.filter((r) => r.talepEden === ME.ad).sort((a, b) => (a.tarih < b.tarih ? 1 : -1)); const cd = PAGES.card(`Satın Alma Taleplerim <span class="count-pill">${myForms.length}</span>`, PAGES.miniTable(saCols, myForms.slice(0, 6), { onRow: (r) => (location.hash = `#/r/sa/${r.talNo}`) }), { flush: true, actions: `<a class="btn btn-sm btn-ghost" href="#/m/satinalma/olusturdugum">Tümü ${icon('arrowRight', 'sm')}</a>` }); cd.dataset.wname = 'Satın Alma Taleplerim'; L.appendChild(cd); }
    L.appendChild(PAGES.card(`Aksiyon Bekleyenler <span class="count-pill">${aksiyon.length + gorevMine.length}</span>`, PAGES.miniTable([{ l: 'Tür', f: (r) => (r.talNo ? '<span class="tag">Form</span>' : '<span class="tag">Görev</span>') }, { l: 'No', f: (r) => `<span class="cell-link">${esc(r.talNo || r.gorevNo)}</span>` }, { l: 'Konu', f: (r) => esc(r.konu) }, { l: 'Durum', f: (r) => badge(r.durum || r.statu) }, { l: 'Tarih / Hedef', f: (r) => (r.talNo ? fmtDate(r.tarih) : `<span class="cellx"><span>${fmtDate(r.hedef)}</span>${PAGES.sla(r)?.late ? badge('Gecikti', 'danger') : ''}</span>`) }], aksiyon.slice(0, 3).concat(gorevMine.slice(0, 5)), { onRow: (r) => (location.hash = r.talNo ? `#/r/sa/${r.talNo}` : `#/r/gorev/${r.gorevNo}`) }), { flush: true, actions: `<a class="btn btn-sm btn-ghost" href="#/m/talep/aksiyon-bekleyen-gorevlerim">Görevlerim ${icon('arrowRight', 'sm')}</a>` }));
    // Hedef süre göstergesi (dairesel)
    const myTasks = DB.gorevler.filter((g) => g.isEmriSahibi === ME.ad);
    const slaStat = (openOnly) => { const xs = myTasks.map(PAGES.sla).filter((s) => s && (!openOnly || s.open)); const late = xs.filter((s) => s.late).length; return { n: xs.length, late, p: xs.length ? Math.round(((xs.length - late) / xs.length) * 100) : 100 }; };
    const gCard = PAGES.card('Hedef', '<div data-gauge></div>');
    const drawGauge = () => { const s = slaStat(true); gCard.querySelector('[data-gauge]').innerHTML = gaugeHtml(s.p, 'Zamanında Giden Görevler', `<span class="tag">${fmtInt(s.n)} Görev</span><span class="tag" style="${s.late ? 'color:var(--danger)' : ''}">${fmtInt(s.late)} Gecikme</span>`); animateGauge(gCard); };
    R.appendChild(gCard); drawGauge();
    R.appendChild(PAGES.card('Hızlı Erişim', `<div class="quick">${[['#/m/emlak/bina-kartlari', 'building', 'Bina Kartları'], ['#/m/emlak/sube-kartlari', 'store', 'Şube Kartları'], ['#/m/insaat/tum-projeler', 'crane', 'Tüm Projeler'], ['#/m/talep/aksiyon-bekleyen-gorevler', 'clipboard', 'Aksiyon Bekleyen Görevler'], ['#/m/satinalma/bolumumun', 'cart', 'Bölümümün Talepleri'], ['#/m/talep/talep-analizi', 'chart', 'Talep ve Süre Analizi']].map(([h2, ic, t]) => `<a href="${h2}"><span class="qi">${icon(ic, 'sm')}</span>${t}</a>`).join('')}</div>`));
    const favs = LS.get('favs', []); const recent = LS.get('recent', []);
    const B = root.querySelector('[data-bottom]');
    B.appendChild(PAGES.card(`Favori menüler <span class="count-pill">${favs.length}</span>`, favs.length ? `<div class="chip-row">${favs.slice(0, 12).map((f) => `<a class="chip-link" href="${safeHref(f.route)}" title="${esc(f.title)}">${icon(f.icon || 'star', 'sm')}<span>${esc(f.title)}</span></a>`).join('')}</div>` : '<p class="muted" style="margin:0">Henüz favori yok. Sayfa başlığındaki yıldıza tıklayarak ekleyin.</p>'));
    B.appendChild(PAGES.card(`Son görüntülenenler <span class="count-pill">${recent.length}</span>`, recent.length ? `<div class="chip-row">${recent.slice(0, 10).map((f) => `<a class="chip-link" href="${safeHref(f.route)}" title="${esc(f.sub || f.title)}">${icon(f.icon || 'file', 'sm')}<span>${esc(f.title)}</span></a>`).join('')}</div>` : '<p class="muted" style="margin:0">Açtığınız kartlar burada listelenir.</p>'));
    // grafikler + yaklaşan tarihler
    const ch = root.querySelector('[data-charts]'); const ms = PAGES.last12();
    const myBirim = DB.satinAlma.filter((r) => r.talepEdenBirim === ME.birim);
    ch.appendChild(PAGES.card('Bölümümün satın alma talepleri', UI.vbar(ms.map((m) => m.label), [{ name: 'Talep', values: ms.map((m) => myBirim.filter((r) => String(r.tarih || '').startsWith(m.key)).length) }]), { actions: `<a class="btn btn-sm btn-ghost" href="#/m/satinalma/satinalma-raporu">Rapor ${icon('arrowRight', 'sm')}</a>` }));
    const up = [];
    DB.projeler.filter((p) => p.mimar === ME.ad && ['Devam Ediyor', 'Proje Tanımlandı'].includes(p.statu) && p.hedefBitis >= TODAY).forEach((p) => up.push({ d: p.hedefBitis, t: p.ad, s: `Proje hedef bitişi · ${p.kod}`, ic: 'crane', r: `#/r/proje/${p.kod}` }));
    DB.dask.filter((d) => d.durum === 'Süresi Doluyor').forEach((d) => up.push({ d: d.bitis, t: d.binaAdi, s: 'DASK poliçesi bitişi', ic: 'umbrella', r: '#/m/emlak/dask-policeler' }));
    DB.vergi.filter((v) => v.durum === 'Bekliyor' && UI.daysBetween(TODAY, v.vade) <= 45).slice(0, 4).forEach((v) => up.push({ d: v.vade, t: v.binaAdi, s: `${v.tur} · ${v.taksit}`, ic: 'wallet', r: '#/m/emlak/vergi-odemeleri' }));
    gorevMine.filter((g) => g.hedef >= TODAY).slice(0, 4).forEach((g) => up.push({ d: g.hedef, t: g.konu, s: `Görev hedefi · ${g.servis}`, ic: 'clipboard', r: `#/r/gorev/${g.gorevNo}` }));
    up.sort((a, b) => (a.d < b.d ? -1 : 1));
    ch.appendChild(PAGES.card('Yaklaşan tarihler', up.length ? `<ul class="list-plain">${up.slice(0, 7).map((x) => `<li><span class="li-ic">${icon(x.ic, 'sm')}</span><div class="li-t"><a href="${x.r}">${esc(x.t)}</a><small>${esc(x.s)}</small></div><span class="tag nowrap">${UI.relDate(x.d)}</span></li>`).join('')}</ul>` : '<p class="muted" style="padding:18px;margin:0">Yaklaşan tarih yok.</p>', { flush: true }));
    pinnedCards(root.querySelector('[data-pins]'));
    if (window.KURAL) KURAL.home(root);
    homeLayout(root);
    if (params.not) setTimeout(() => { const n = root.querySelector('#notlar'); n && n.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 120);
    if (!LS.get('toured', false)) setTimeout(() => { if (LS.get('toured', false)) return; if (location.hash === '#/' || location.hash === '') toast('Yeni arayüze hoş geldiniz! Kısa bir tur ister misiniz?', { action: 'Turu başlat', onAction: startTour, ms: 9000 }); LS.set('toured', true); }, 800);
  }

  /* ---------------- Kılavuz ---------------- */
  function renderGuide(root) {
    const faq = [
      ['İşleyiş ve Kibele ekranları nerede?', 'Sol menüdeki modüller eski sistemlerin ağaç yapısını korur: İnşaat Yönetimi, Emlak Yönetimi ve Talep Yönetimi İşleyiş’ten; Satın Alma (Kibele) ise Bana Ait Formlar, Bölüm ve Kurum, Tedarikçi ve Raporlar gruplarıyla Kibele’den gelir. Size iş düşen ekranlar menünün en üstündeki “İşlerim” bölümünde sayılarıyla listelenir.'],
      ['Aradığım ekranı menüde bulamıyorum', 'Menünün üstündeki arama kutusuna yazın: ekran adlarının yanında modül, grup ve eş anlamlı kelimelerle de eşleşir (örn. “sigorta”, “Bankamatik”, “arıza”, “bütçe”). Menüde yoksa “Kayıtlarda ara” ile bina, şube, proje veya form numarasını arayabilirsiniz.'],
      ['Listelerde nasıl filtre uygularım?', 'Her listenin üstünde hızlı arama kutusu ve durum çipleri bulunur. Huni simgesi sütun filtrelerini açar; sayısal sütunlarda ">1000" veya "<500" gibi karşılaştırmalar yazabilirsiniz. Sütun başlığına tıklayarak sıralayın.'],
      ['Excel’e nasıl aktarırım?', 'Liste araç çubuğundaki indirme simgesi, o an filtrelenmiş kayıtları Excel (.xlsx) olarak indirir. Satır seçerek yalnızca seçilenleri indirebilir, düzenlediğiniz dosyayı yükleme simgesiyle geri yükleyebilirsiniz. Düzenli rapor için Raporu Zamanla’yı kullanın.'],
      ['Satın alma talebi taslağım kaybolur mu?', 'Hayır. Sihirbazdaki her değişiklik otomatik olarak taslak kaydedilir; “İşlerim › Taslak formlarım” veya “Satın Alma › Bana Ait Formlar › Oluşturduğum Talepler” listesinin en üstündeki taslaktan kaldığınız adımdan devam edebilirsiniz.'],
      ['Pano (Kanban) görünümü ne işe yarar?', 'Görevler ve projelerde kartları sütunlar arasında sürükleyerek statü güncelleyebilirsiniz. Satın alma panosu ise süreç aşamalarını salt okunur gösterir.'],
      ['Vekalet nasıl verilir?', 'Sağ üstteki kullanıcı menüsünden “Vekalet Al/Bırak” seçin; kişi, tarih aralığı ve kapsamı belirleyin. Aktif vekalet üst çubukta görünür.'],
      ['Portal neden boş açılıyor, verileri nereden yüklerim?', 'Portal kurumsal veri içermez; veriler yalnızca bu tarayıcıda tutulur. Ayarlar › Veri Dosyası bölümünden Veri Dosyasını Geri Yükle ile .xlsx dosyanızı seçin, tüm modüller anında dolar. Örnek veriyle denemek isterseniz aynı bölümdeki Deneme Verisi Oluştur düğmesine basın. Boş Şablon İndir tüm sekme ve sütun başlıklarını boş olarak verir.'],
      ['Bir tabloyu ana sayfamda nasıl görürüm?', 'Liste sayfasında filtrelerinizi uygulayın ve başlıktaki yıldızın yanındaki ev simgesine (Ana Sayfaya Ekle) tıklayın. Tablo o filtreyle ana sayfada kart olarak görünür; kartın sağ üstündeki çarpı ile kaldırabilirsiniz.'],
      ['Eksik veri uyarıları nasıl çalışır?', 'Bina, şube ve proje kartlarının üstündeki panel o karttaki eksik alanları disipliniyle (Mimar, İnşaat, Mekanik, Elektrik) listeler. Her şubenin her disiplinde bir sorumlusu vardır; eksik, o sorumluya düşer. İşlerim › Eksik Verilerim ekranında size ait tüm eksikleri görürsünüz.'],
      ['Yönetici notu nasıl gönderilir?', 'Yönetici, Müdür Yardımcısı, Birim Müdürü ve Bölüm Müdürü rolleri ana sayfadaki not kartından Not / Görev Gönder ile alıcı ve son tarih seçerek not gönderir. Alıcının ana sayfasında not, kalan süre sayacıyla görünür.'],
      ['Atölye ne işe yarar?', 'Sütun Ekle ile “çalışma ruhsatı”, “metrekare” gibi bir kavram yazın, önerilen alanı seçin. Ya tüm kayıtlar listelenir ya da soldaki sütundaki şube kodu/adına göre eşleştirilip getirilir. Hücreleri renklendirebilir, iki sütunu karşılaştırabilir, Excel’e aktarabilir veya Excel’den liste yükleyip zenginleştirebilirsiniz.'],
      ['Firmaya nasıl görev atarım?', 'Yeni talep açıldığında iş emri otomatik olarak şubenin sorumlu mimarına gider. İş emri sizdeyse “İşlerim › Görev ataması bekleyenler” bağlantısından (Talep Yönetimi › İş Emirleri › Açık İş Emirlerim, “Görev Ataması Bekleyen” görünümü) satıra tıklayıp “Firmaya görev ata” deyin. Firmalar hakedişi girilmemiş iş sayılarıyla, en boş olan en üstte listelenir: yeşil önerilen, turuncu orta, kırmızı yoğun. Görevin hakedişi girildiğinde firmanın iş sayısı düşer.'],
      ['Firma işi nasıl bildirir, biz nasıl onaylarız?', 'Firmalar kendi ekranlarından yalnızca kendilerine atanmış görevleri görür; not, fotoğraf ve PDF ekleyip “İşi Tamamladım, Onaya Gönder” der. İş emri sahibine bildirim düşer (Talep Yönetimi › Görevler › Firma Onayı Bekleyenler). Görev kartındaki Firma Dönüşleri sekmesinde yazışmayı ve dosyaları inceleyin: “Görevi Onayla” kapanış kontrol listesinden sonra görevi kapatır, “Düzeltme İste” yazdığınız açıklamayla görevi yeniden açar. Firma sonucu kendi ekranında görür. Değerlendirme, yorumlar, Ekler ve Notlar ile personel adları firmaya hiçbir zaman gösterilmez. Erişimi yönetici, firmayı düzenlerken açar; firma bu ekranı gerçek girişle kullanabilmek için kurum sunucusunun bağlanmasını bekler.'],
      ['Hakediş kalemleri nasıl girilir?', 'Firma, görevin içindeki Hakediş tablosuna yaptığı işi kalem kalem yazar; kurum aynı tabloyu görev kartındaki Hakediş sekmesinde görür ve gerekirse düzenler. Hazır Kalem Ekle ile seçilen kalemlerin birim fiyatı Birim Fiyat Listesi’nden gelir, yalnızca adet ve metraj girilir. Listede olmayan iş Elle Kalem Ekle ile bütün sütunları doldurularak yazılır; bu satırlar “Elle” etiketiyle ayrılır. Tutar = adet × metraj × birim fiyattır, metraj boşsa 1 sayılır, toplam KDV hariçtir. Excel’den kopyalanan satırlar tabloya yapıştırılabilir. Firma onaya gönderince tablo kilitlenir, düzeltme isterseniz yeniden açılır.'],
      ['Birim fiyatlar nereden yönetilir?', 'Talep Yönetimi › Tanımlar ve Raporlar › Birim Fiyat Listesi. Kalem ekleyebilir, fiyat değiştirebilir, pasifleştirebilir veya elinizdeki listeyi yükleme simgesiyle Excel’den alabilirsiniz (Kod, Kalem, Birim, Birim Fiyat sütunları yeterlidir). Bir kalemi tek bir firmaya özel tanımlarsanız fiyatını yalnızca o firma görür. Fiyat değişikliği gönderilmiş ve onaylanmış hakedişleri etkilemez.'],
      ['Yeni firma nasıl eklenir?', 'Talep Yönetimi › Tanımlar ve Raporlar › Firmalar ve İş Yükü ekranından “Yeni firma” ile ekleyin. A, B ve C firmaları varsayılan olarak tanımlıdır; pasifleştirilen firmalar atama listesinde görünmez.'],
      ['Deprem ve yağış uyarıları nereden geliyor?', 'Ana sayfadaki Şube Risk Takibi kartı depremleri Kandilli Rasathanesi, AFAD, EMSC ve USGS’den, 8 günlük hava tahminini Open-Meteo üzerinden (Otomatik, ECMWF, NOAA GFS, DWD ICON ve MET Norway modelleriyle) alır; 81 il ve şubesi olan tüm ilçeler izlenir. Şubeye yakın M3,5+ depremler ve günlük 20 mm üzeri yağış (50 mm üzeri kırmızı) uyarı olarak gösterilir.'],
      ['Otomatik Excel raporu nasıl kurulur?', 'Herhangi bir liste sayfasında “Raporu zamanla”ya ya da Diğer › Otomatik Raporlama’ya gidin; sayfayı, sıklığı (günlük/haftalık/aylık), saati ve teslim şeklini seçin. Rapor zamanı gelince .xlsx olarak hazırlanır, tarayıcıda indirilmeyi bekler veya tanımlı e-posta servisiyle gönderilir. Zamanlayıcı portal açıkken çalışır.'],
      ['Portal Asistanı ne yapar?', 'Sağ alttaki Asistan düğmesine “Ataşehir/İstanbul şubesi çalışma ruhsatı var mı?” veya “2026-0624 metrekaresi kaç?” gibi doğal Türkçe sorular yazın. Asistan soruyu kayıt ve alan kimliğiyle eşleştirir, cevabın altında Kayıt ID ve Alan ID gösterir, karta tek tıkla götürür. “peki bütçesi?” gibi takip soruları aynı kayıt üzerinden cevaplanır. İnternet veya yapay zekâ servisi kullanmaz.'],
      ['Kayıtlı görünüm nedir?', 'Liste ekranlarının üstündeki sekmeler hazır görünümlerdir: Geciken İşler, Son 30 Gün, Eksik Verisi Olan, Sorumluluğumdakiler. Kendi arama, durum ve sütun filtrelerinizi “Görünümü Kaydet” ile adlandırıp tek tıkla açabilirsiniz.'],
      ['Yanlışlıkla yaptığım değişikliği nasıl geri alırım?', 'Kayıt sonrası çıkan bildirimdeki Geri Al düğmesine basın veya Ctrl + Z kullanın. Her kartta “Geçmiş” düğmesi kim, ne zaman, eski değer → yeni değer bilgisini gösterir. Değişiklikler tarayıcıya anında kaydedilir; üst çubukta son yedek zamanı görünür.'],
['E-posta uyarıları nasıl çalışır?', 'Diğer › E-posta Uyarıları. Bir kaydın statüsü değişince ilgili kişilere, onay sırası gelince işlemi yapacak kişiye mail hazırlanır. Otomatik Raporlama sayfasında e-posta servisi tanımlıysa kendiliğinden gönderilir; değilse mailler kutuda bekler, kendi e-posta programınızla açıp gönderebilirsiniz. Kısa sürede geri alınan değişiklik için mail çıkmaz. Kayıt türlerini ve hatırlatma sıklığını aynı sayfadan seçersiniz.'],
      ['Şube fotoğrafları nasıl eklenir?', 'Şube kartındaki Şube Fotoğrafları sekmesine fotoğrafları sürükleyin veya Fotoğraf Ekle ile seçin; telefonda kamerayla çekebilirsiniz. Fotoğraflar küçültülür, konum bilgisi silinir. Yıldızlı fotoğraf kartın kapağı olur. Fotoğraflar yüklendiği tarayıcıda saklanır, Excel yedeğine yalnızca listesi girer.'],
      ['İlan ve reklam beyannameleri nerede?', 'Emlak Yönetimi › Vergi ve Beyannameler. Bu yılın ve geçmiş yılların beyannameleri ayrı listelerdedir; Beyanı Olmayan Şube / Bankamatikler listesinden seçip toplu kayıt oluşturabilirsiniz.'],
            ['Vade takvimi ve iş özeti nerede?', 'Diğer › Vade Takvimi; DASK, vergi, proje etap/hedef/geçici kabul, görev ve fatura tarihlerini 30, 60, 90 gün filtreleriyle tek listede gösterir. Diğer › İş Özeti; metrikler, kritik uyarılar ve listelerden seçip eklediğiniz kayıtlarla A4 yazdırılabilir rapor üretir.'],
      ['Yetkim olmayan bir ekranı nasıl düzenlerim?', 'Kişiye göre yetkiler uygulanır: örneğin mimarlar gayrimenkul bilgilerini düzenleyemez, bunu gayrimenkul ekibi yapar. Kilitli bir kartta “Yetki İste” düğmesine basın ve yetkiye ne kadar süre ihtiyacınız olduğunu seçin (1 gün, 1 hafta, 1 ay, belirli bir tarihe kadar veya süresiz). Talebiniz yöneticilerin bildirimlerine düşer; onaylanınca ekran hemen düzenlenebilir olur ve süre dolunca yetki kendiliğinden kapanır. Yönetici, bu sürede yaptığınız değişikliklerin onayına gelmesini seçebilir; o durumda değişiklikleriniz hemen görünür ama yönetici reddederse eski haline döner. Yetkilerinizi Ayarlar › Profil kartında görürsünüz.'],
      ['Faturalar hangi adımlardan geçer?', 'Gelen fatura önce sorumlu mimar / mühendise düşer: ilk verileri girer, kontrol eder, gönderilecek yeri (varsayılan Muhasebe Birimi) seçip Gönder der. Muhasebe son kontrolleri yapar ve müdür yardımcısına gönderir; müdür yardımcısı onaylayınca fatura ödemeler servisine gider. Her adımda gönderilecek yer değiştirilebilir, istenirse herhangi bir kişi seçilip not eklenebilir. Bekleyen faturalar herkesin Aksiyon Bekleyen Faturalarım listesinde ve bildirimlerde görünür.'],
      ['Performans ve iş yükü nasıl hesaplanır?', 'Yalnızca yöneticilere açık İnşaat Yönetimi › İnşaat Raporları › Performans ve İş Yükü ekranında her çalışanın (mimar, mühendis, tekniker) projeleri; m², proje / tadilat türü ve rolüne göre yük puanına çevrilir: Tür katsayısı × m² çarpanı × Rol katsayısı. Doluluk, kişi başı kapasiteye göre yüzde olarak gösterilir. Katsayılar “Katsayılar” düğmesinden değiştirilir. Yükler her hafta kaydedilir; tablo önceki haftaya göre artışı / azalışı, grafik son 12 haftayı gösterir.'],
      ['Menüdeki bir sayfayı ana sayfaya nasıl sabitlerim?', 'Soldaki menüden bir sayfayı tutup ana sayfanın üzerine veya menüdeki “Ana Sayfa” bağlantısına sürükleyin (dokunmatik ekranda yaklaşık yarım saniye basılı tutup sürükleyin). Hızlıca bırakırsanız en alta eklenir. 3 saniyeden uzun sürüklerseniz ana sayfada ekleneceği yer kesik çizgili önizleme olarak gösterilir ve bıraktığınız konuma yerleşir. “Ana Sayfa” bağlantısı üzerinde biraz beklerseniz ana sayfa açılır. Tablolar ilk satırlarıyla, diğer sayfalar kısayol kartı olarak eklenir.'],
      ['Başkası bir kaydı düzenlerken ne olur?', 'Bir kaydı (şube, bina, proje kartı, fatura, firma, menkul, kişi, yangın envanteri, tadilat programı) “Düzenle” ile açan kişi kaydı kilitler. Aynı anda başka biri düzenlemek isterse kimin düzenlediğini görür ve “Sıraya Gir” diyebilir; kaydı salt okunur incelemeye devam edebilir. Kayıt boşalınca sıradaki kişiye bildirim gelir ve kayıt varsayılan olarak 3 dakika boyunca onun için ayrılır (süre yöneticilerce Ayarlar’dan değiştirilebilir); açmazsa sıradakine geçer. Sağ alttaki “Sırada n kayıt” düğmesinden beklediğiniz kayıtları görür, sıradan çıkabilirsiniz. Pencere kapanınca, sayfadan çıkılınca veya oturum kapanınca kilit kendiliğinden açılır. Varsayılan olarak kilit bu bilgisayardaki sekmeler arasında geçerlidir; Ayarlar › Kayıt kilitleri ile e-posta servisi üzerinden tüm kullanıcılara açılabilir.'],
      ['Bir menkulü şubeye, başka şubeye veya depoya nasıl gönderirim?', 'Depodan: Depo Menkulleri ekranında menkulleri seçip “Seçilileri Gönder”e basın. Şubeden: şube kartının Sabit Kıymetler sekmesinde (veya Emlak Yönetimi › Sabit Kıymetler listesinde) seçip gönderin. Faturadan: faturayı açın, “İçerik Ekle” ile menkulleri girin veya satın alma formundan getirin, istediklerinizi seçip gönderin. Açılan pencerede şubeyi ya da depoyu seçer, adedi değiştirebilirsiniz; bir kısmını gönderirseniz kalanı yerinde kalır. Şubeye gönderilenler o şubenin Sabit Kıymetler raporuna maliyetiyle birlikte eklenir. Yanlış gönderimi bildirimdeki Geri Al ile geri alabilirsiniz. Bina ve Şube Kartları yetkisi gerekir.'],
      ['Eklediğim notu nasıl düzenlerim?', 'Kayıtlardaki Ekler ve Notlar bölümünde, görev yorumlarında ve yönetici notlarında notun yanındaki kalem düğmesine basın. Notu ekleyen kişi ve yöneticiler düzenleyebilir; notu silmeniz gerekmez. Yönetici notlarında son tarih ve öncelik de değiştirilebilir. Notun altında “Düzenlendi” satırı çıkar; tıklayınca kimin ne zaman düzenlediği ve önceki metin görünür. Yanlış düzenlemeyi bildirimdeki Geri Al ile geri alabilirsiniz.'],
      ['Depo menkulleri nasıl şubeye kaydettirilir?', 'Diğer › Otomatik Raporlama altındaki Depo Menkulleri ekranında TUTOM, ATOM ve Kule depolarındaki menkuller numaralarıyla listelenir; menkul eklenir, düzenlenir veya kaldırılır. Seçtiklerinizi “Seçilileri E-postaya Ekle” ile sağdaki e-posta listesine toplayın, “Mail Oluştur” deyip kaydedilecek şubeyi seçin: destek hizmetlerine menkullerin şube demirbaş kayıtlarına aktarılmasını rica eden resmi metin hazırlanır. Kopyalanabilir, e-posta uygulamasında açılabilir veya tanımlı servisle gönderilebilir.'],
      ['Oturum ne zaman kapanır?', 'Varsayılan olarak 60 dakika işlem yapılmazsa oturum kapanır; süre dolunca sesli uyarı çıkar ve sekme yanıp söner. 1 dakika içinde “Oturum Süresini Uzat”a basmazsanız taslaklarınız kaydedilir ve giriş sayfasına yönlendirilirsiniz; yarım kalan kart düzenlemeleri kartı yeniden açınca geri yüklenebilir. Sekmeyi kapatıp bu süre içinde yeniden açarsanız otomatik giriş yapılır. Süre Ayarlar › Görünüm › Hareketsizlikte otomatik çıkış alanından değiştirilir veya kapatılır.'],
      ['Tadilat programında günleri nasıl değiştiririm?', 'Proje kartı › Zaman Çizelgesi › Tadilat Programı Oluştur penceresinde her gün sütununun adı ve tarihi değiştirilebilir; “Gün Ekle” ile etaplı işler için özel tarihli gün eklenir. Her işin yanındaki seçim kutusundan başka güne taşınır (masaüstünde sürükle-bırak da olur), çöp kutusu ile kaldırılır, “+ İş ekle” ile yeni iş eklenir. Düzen proje için hatırlanır.'],
      ['Haftalık tadilat programı nasıl hazırlanır?', 'İnşaat Yönetimi › Projeler › Haftalık Tadilat Programı ekranında her hafta (varsayılan Pazartesi 12:30) proje listesinin görüntüsü alınır ve bir önceki haftayla karşılaştırılır. Etap veya hizmete başlama tarihi yeni girilenler sarı, değişenler turuncu işaretlenir; sınır tarihinden sonra hizmete başlayacak projeler de listelenir. Mail otomatik hazırlanır, yetkisi olanlar gönderir. Gün, saat, saklanacak hafta sayısı ve alıcılar “Zamanlama ve Alıcılar” ile ayarlanır; eski görüntüler otomatik silinir.'],
      ['Şube kartında yangın yönetmeliği nasıl değerlendirilir?', 'Şube kartının Yangın Yönetmeliği sekmesinde envanter (ölçüler, kaçış yolları, yangın sistemleri, EV şarj / GES) girilir; 2007 ve 2026 yönetmeliklerine göre 8 kriter grubunda Uygun / Uygun Değil, eksik sayısı, Md.141 muafiyeti ve madde dayanaklı sebepler otomatik hesaplanır. Tüm şubeler Emlak › Yangın Yönetmeliği Değerlendirmesi listesindedir; “Yangın Değerlendirme” Excel dosyası aynı başlıklarla içe aktarılabilir.'],
      ['Şube planları ve sabit kıymetler nerede?', 'Şube kartında Planlar sekmesine kat, tahliye ve erişilebilirlik planları PDF olarak yüklenir ve tarayıcıda görüntülenir. Sabit Kıymetler sekmesi şubenin demirbaş raporunu gösterir. Şube kullanıcıları da menüdeki Şube Bilgileri bölümünden sabit kıymetleri, reklam bilgilerini ve planları görür.'],
      ['Kişi ve yetki yönetimi nerede?', 'Yönetici rolündeki kullanıcılar sol menünün altındaki “Kullanıcılar ve Yetkiler” ekranından (Ayarlar’dan da açılır) kişi ekler, düzenler, çıkarır ve her kişinin alanlarını tek tıkla açıp kapatır. Bekleyen yetki talepleri aynı ekranda ve bildirimlerde görünür. İzin verirken süreyi değiştirebilir ve kişinin değişikliklerinin onayınıza gelip gelmeyeceğini seçebilirsiniz; onaya gelen değişiklikler “Değişiklik Onayları” sekmesinde tek tek veya topluca onaylanır ya da reddedilip geri alınır.'],
      ['Proje zaman çizelgesi ve tadilat maili nasıl çalışır?', 'Proje kartındaki Zaman Çizelgesi sekmesinde “şap atılacak” gibi kayıtları tarihleriyle girin. Proje numarasıyla eşleşen Kibele talepleri burada listelenir; tarihi girildiğinde çizelgede yerini alır. “Tadilat Programı Oluştur” hizmete başlama tarihine göre Cuma (mobilya, reklam, folyo, perde), Cumartesi (elektrik, mekanik, kiralık kasa), Pazar (BT, inşaat) ve Pazar akşamı (temizlik) kayıtlarını oluşturur. “Tadilat Maili Oluştur” alıcıları, iş tarihlerini ve ekip iletişim bilgilerini hazır metin olarak getirir.'],
      ['Tadilat maili hatırlatması ne zaman gelir?', 'Hizmete başlamaya 2 hafta ve 1 hafta kala birer kez “Tadilat programı mailini ilettiniz mi?” bildirimi gelir. İlettim derseniz hatırlatma biter; Hayır derseniz veya cevaplamazsanız 1 hafta kala yeniden sorulur.'],
      ['Kibele kalem listesini Excel ile nasıl aktarırım?', 'Satın alma sihirbazının Ürün / Hizmet adımında ve form kartında “Kalemleri Excel’e Aktar” ile listeyi indirin; “Excel’den Kalem Yükle” ile doldurduğunuz dosyayı yükleyin. Yükleme öncesi satır bazlı uyarılar ve önizleme gösterilir; mevcut kalemlerin yerine veya sonuna ekleyebilirsiniz.'],
      ['Otomatik raporları nasıl karşılaştırırım?', 'Otomatik Raporlama › Hazır raporlar listesinde aynı kuraldan (zamanlamadan) üretilmiş raporlar otomatik tanınır; yeni raporun yanında öncekine göre eklenen, çıkan ve değişen kayıt sayısı görünür. “Öncekiyle Karşılaştır” satır ve hücre bazında farkları açar.'],
      ['Asistana hangi komutları verebilirim?', 'Kayıt sorularının yanında: “Ayşe Demir’e şu notu ilet: etap tarihlerini güncelle” (yöneticiler), “Bu hafta yüksek yağış alacak şubeler hangileri?”, “Bana şu otomasyonu kur: ilk sütunda şube kodu, ikinci sütunda çalışma ruhsatı” (Atölye’de sütunları oluşturur). “X şubesi” derseniz şube kartı, “X binası” derseniz bina kartı kullanılır.'],
      ['Şube erişilebilirlik skoru nasıl hesaplanır?', '10 engelli erişim kriterinden bilinen değerler üzerinden uygun olanların oranıdır. Eksik kriterler için şube kartından tek tıkla iyileştirme talebi açabilirsiniz.'],
    ];
    const sc = shortcuts().filter((s) => s.keys).map((s) => [esc(s.l), s.keys.split('+')]).concat([['Pencereyi kapat', ['Esc']], ['Yorumu gönder', ['Ctrl', 'Enter']]]);
    root.innerHTML = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'Kullanım Kılavuzu' }])}<div class="page-head"><div><h1>Kullanım Kılavuzu</h1><div class="sub">İşleyiş Portal’ı verimli kullanmak için ipuçları</div></div><div class="actions"><button class="btn btn-primary" data-tour>${icon('compass', 'sm')}Hızlı Gezinti Turunu başlat</button></div></div>
      <div class="grid g-main"><div class="card"><div class="card-head"><h3>Sık sorulan sorular</h3></div><div class="card-body faq">${faq.map(([q, a], i) => `<details ${i === 0 ? 'open' : ''}><summary>${esc(q)}${icon('chevDown', 'sm')}</summary><p>${esc(a)}</p></details>`).join('')}</div></div>
      <div class="stack"><div class="card"><div class="card-head"><h3>Klavye kısayolları</h3></div><div class="card-body shortcut-list">${sc.map(([t, k]) => `<div><span>${t}</span><span class="row" style="gap:3px">${k.map((x) => `<span class="kbd">${x}</span>`).join('')}</span></div>`).join('')}</div></div>
      <div class="card"><div class="card-head"><h3>Yeni Özellikler</h3></div><div class="card-body"><ul class="checklist tc-list">${['Firma dönüşleri: firmanın notu ve dosyaları, onay veya düzeltme isteği', 'Kişiye göre yetkiler, yetki iste ve kullanıcı yönetimi', 'Proje zaman çizelgesi, tadilat programı ve tadilat maili', 'Tadilat maili hatırlatması (2 hafta / 1 hafta kala)', 'Kibele kalem listesi Excel içe / dışa aktarma', 'Otomatik raporları öncekiyle karşılaştırma', 'Asistan komutları: not ilet, yağış, otomasyon kur', 'Portal Asistanı: kayıt ve alan kimliğiyle cevap', 'Kayıtlı görünümler ve 2–4 kayıt karşılaştırma', 'Değişiklik geçmişi, geri al (Ctrl+Z) ve sekmeler arası eşitleme', 'Vade takvimi ve yazdırılabilir iş özeti', 'Bütçe → taahhüt → gerçekleşen takibi', 'Görev kapanış kontrol listesi ve kural ayarları', 'Çevrimdışı çalışma (PWA)', 'Excel veri dosyası: tam / kısmi yedek ve geri yükleme', 'Atölye: kodsuz akıllı veri tablosu', 'Yönetici notları ve son tarih sayacı', 'Disiplin bazlı eksik veri uyarıları', 'Ana sayfaya tablo ekleme', 'Firmalara görev atama ve iş yükü', 'Şube deprem ve yağış takibi', 'Zamanlanmış Excel raporları', 'Birleşik menü ve tek oturum', 'Komut paleti ile kayıt arama', 'Harita görünümü (bina, şube, gayrimenkul)', 'Kanban panoları', 'Adım adım satın alma sihirbazı + otomatik taslak', 'Şube erişilebilirlik skoru', 'Hedef süre takibi ve geciken görev vurgusu', 'Talep ve süre analizi raporu', 'Bildirim merkezi, favoriler, son görüntülenenler', 'Koyu tema ve mobil uyumlu arayüz'].map((x) => `<li class="ok">${icon('checkCircle', 'sm')}${x}</li>`).join('')}</ul></div></div></div></div>`;
    root.querySelector('[data-tour]').onclick = startTour;
  }

  /* ---------------- Ayarlar ---------------- */
  function renderSettings(root) {
    const t = LS.get('theme', 'system'); const meta = DB.metaInfo(); const total = Object.keys(DB.DS).reduce((s, k) => s + DB.DS[k].length, 0); const v = LS.get('vekalet', null);
    const isAdmin = !!(window.YETKI && YETKI.isAdmin());
    const tmDef = { yonetici: 'yoneticiler@kurum.example', bt: 'bt.birimi@kurum.example', mekanik: 'mekanik.grup@kurum.example', elektrik: 'elektrik.grup@kurum.example', insaat: 'insaat.grup@kurum.example' };
    const tmVal = { ...tmDef, ...(LS.get('tadilat.alicilar', {}) || {}) };
    const tpVal = LS.get('tadilat.program', {}) || {};
    const mkVal = { kime: 'destek.hizmetleri@kurum.example', bilgi: '', ...(LS.get('menkul.mail', {}) || {}) };
    const rpVal = LS.get('rapor.varsayilanAlicilar', '');
    const rezVal = window.KILIT && KILIT.rezDk ? KILIT.rezDk() : Number(LS.get('kilit.rezDk', 3)) || 3;
    const yoneticiCard = isAdmin ? `<div class="card" style="grid-column:1/-1" id="yonetici-ayar"><div class="card-head"><h3>${icon('shield')} Yönetici Varsayılan Ayarları</h3><div class="actions"><button class="btn btn-sm btn-ghost" data-ys="reset">${icon('undo', 'sm')}Varsayılana Dön</button><button class="btn btn-sm btn-primary" data-ys="save">${icon('save', 'sm')}Kaydet</button></div></div><div class="card-body stack" style="gap:16px">
      <p class="muted" style="margin:0;font-size:13px">Yalnızca yöneticiler tarafından düzenlenebilir. Kilit rezerv süresi ve hazır e-postaların varsayılan alıcı adresleri buradan yönetilir; ayar dosyasıyla taşınır.</p>
      <div class="form-grid">
        <div class="field"><label for="ys_rez">Kayıt kilidi rezerv süresi</label><select class="select" id="ys_rez">${[[1, '1 dakika'], [2, '2 dakika'], [3, '3 dakika (varsayılan)'], [5, '5 dakika'], [10, '10 dakika'], [15, '15 dakika']].map(([val, l]) => `<option value="${val}" ${rezVal === val ? 'selected' : ''}>${l}</option>`).join('')}</select><small class="muted">Kayıt boşaldığında sıradaki kişi için ayrılan süre.</small></div>
        <div class="field"><label for="ys_rp_alici">Otomatik raporlama varsayılan alıcıları</label><input class="input" id="ys_rp_alici" value="${esc(rpVal)}" placeholder="alici@kurum.example, ikinci@kurum.example"><small class="muted">Yeni zamanlanmış rapor oluştururken otomatik dolar.</small></div>
      </div>
      <div style="border-top:1px solid var(--border);padding-top:14px"><b style="display:block;margin-bottom:8px;font-size:13.5px">Tadilat Programı Maili (Proje Bazlı) Varsayılan Alıcı Grupları</b><div class="form-grid">
        <div class="field"><label for="ys_tm_yonetici">Yöneticiler</label><input class="input" id="ys_tm_yonetici" value="${esc(tmVal.yonetici)}"></div>
        <div class="field"><label for="ys_tm_bt">Bilgi Teknolojileri</label><input class="input" id="ys_tm_bt" value="${esc(tmVal.bt)}"></div>
        <div class="field"><label for="ys_tm_mekanik">Mekanik Grubu</label><input class="input" id="ys_tm_mekanik" value="${esc(tmVal.mekanik)}"></div>
        <div class="field"><label for="ys_tm_elektrik">Elektrik Grubu</label><input class="input" id="ys_tm_elektrik" value="${esc(tmVal.elektrik)}"></div>
        <div class="field span-2"><label for="ys_tm_insaat">İnşaat Grubu</label><input class="input" id="ys_tm_insaat" value="${esc(tmVal.insaat)}"></div>
      </div></div>
      <div style="border-top:1px solid var(--border);padding-top:14px"><b style="display:block;margin-bottom:8px;font-size:13.5px">Haftalık Tadilat Programı Maili Varsayılan Alıcıları</b><div class="form-grid">
        <div class="field"><label for="ys_tp_kime">Kime</label><input class="input" id="ys_tp_kime" value="${esc(tpVal.kime || '')}" placeholder="adres1@kurum.example; adres2@kurum.example"></div>
        <div class="field"><label for="ys_tp_bilgi">Bilgi (CC)</label><input class="input" id="ys_tp_bilgi" value="${esc(tpVal.bilgi || '')}" placeholder="isteğe bağlı"></div>
      </div></div>
      <div style="border-top:1px solid var(--border);padding-top:14px"><b style="display:block;margin-bottom:8px;font-size:13.5px">Depo Menkulleri (Destek Hizmetleri) Maili Varsayılan Alıcıları</b><div class="form-grid">
        <div class="field"><label for="ys_mk_kime">Kime</label><input class="input" id="ys_mk_kime" value="${esc(mkVal.kime || '')}" placeholder="destek.hizmetleri@kurum.example"></div>
        <div class="field"><label for="ys_mk_bilgi">Bilgi (CC)</label><input class="input" id="ys_mk_bilgi" value="${esc(mkVal.bilgi || '')}" placeholder="isteğe bağlı"></div>
      </div></div>
    </div></div>` : '';
    root.innerHTML = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'Ayarlar' }])}<div class="page-head"><div><h1>Ayarlar</h1><div class="sub">Görünüm, vekalet ve otomasyon tercihleri</div></div></div>
      <div class="grid g-2">
        <div class="card"><div class="card-head"><h3>Profil</h3></div><div class="card-body"><div class="row" style="gap:14px;margin-bottom:14px"><span class="avatar" style="width:52px;height:52px;font-size:18px">${esc(ME.initials)}</span><div><b style="font-size:16px">${esc(ME.ad)}</b><div class="muted">Sicil ${esc(ME.sicil)} · ${esc(ME.unvan)}</div></div></div><div class="kv one"><div><span>Birim</span><span>${esc(ME.birim)}</span></div><div><span>Ekip</span><span>${esc(ME.ekip)}</span></div><div><span>Kullanıcı adı</span><span>${esc(ME.kullanici)}</span></div></div>${window.YETKI ? `<div class="my-yetki"><b>Yetkilerim</b>${YETKI.AREAS.map((a) => YETKI.can(a.id) ? `<span class="badge success plain" title="${esc(a.d)}">${icon('check', 'sm')} ${esc(a.l)}</span>` : !YETKI.canRequest(a.id) ? `<span class="badge plain" title="${esc(a.d)} · Talep edilemez">${icon('lock', 'sm')} ${esc(a.l)}</span>` : `<button class="badge plain yetki-ask" data-yetki-iste="${esc(a.id)}" title="${esc(a.d)} · Yetki iste">${icon('lock', 'sm')} ${esc(a.l)}</button>`).join('')}</div>` : ''}</div></div>
        <div class="card"><div class="card-head"><h3>Görünüm</h3></div><div class="card-body stack"><div class="field"><span class="label">Tema</span><div class="seg">${[['light', 'Açık'], ['dark', 'Koyu'], ['system', 'Sistem']].map(([val, l]) => `<label><input type="radio" name="st" value="${val}" ${t === val ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div><label class="row" style="justify-content:space-between"><span>Menüyü daraltılmış başlat</span><span class="switch"><input type="checkbox" data-s="collapsed" ${LS.get('collapsed', false) ? 'checked' : ''}><span></span></span></label><label class="row" style="justify-content:space-between;gap:14px"><span>Animasyonları azalt<br><small class="muted">Sohbet ve notların açılışı, menü, düğme ve sayfa geçişleri hareketsiz olur, hareketli arka plan kalkar.</small></span><span class="switch"><input type="checkbox" data-s="hareketAz" ${LS.get('hareketAz', false) === true ? 'checked' : ''}><span></span></span></label><label class="row" style="justify-content:space-between;gap:14px"><span>Ana sayfada blueprint etkisi<br><small class="muted">Fareyi gezdirdikçe arka plan mimari çizime dönüşür; kendiliğinden küçük izler de belirir. Animasyonları azalt kapalıyken çalışır.</small></span><span class="switch"><input type="checkbox" data-s="blueprint" ${LS.get('blueprint', false) === true ? 'checked' : ''}><span></span></span></label><label class="row" style="justify-content:space-between;gap:14px"><span>Düğme ve menü sesi<br><small class="muted">Düğmelere basınca ve menüde fare veya klavyeyle gezinirken kısa, tok bir ses çıkar.</small></span><span class="switch"><input type="checkbox" data-s="sesTik" ${SES.tikAcik() ? 'checked' : ''}><span></span></span></label><label class="row" style="justify-content:space-between;gap:14px"><span>Yazma sesi<br><small class="muted">Yazı yazarken çok kısık bir tuş sesi çıkar.</small></span><span class="switch"><input type="checkbox" data-s="sesYaz" ${SES.yazAcik() ? 'checked' : ''}><span></span></span></label><div class="ses-guc"><label for="st_sg">Ses gücü</label><input type="range" id="st_sg" data-s="sesGuc" min="0" max="100" step="1" value="${SES.guc()}"><output class="num" for="st_sg">%${SES.guc()}</output></div><div class="field" style="margin:0"><label for="st_ot">Hareketsizlikte otomatik çıkış</label><select class="select" id="st_ot" data-s="oturum">${[[15, '15 dakika'], [30, '30 dakika'], [60, '60 dakika (varsayılan)'], [120, '2 saat'], [240, '4 saat'], [480, '8 saat'], [0, 'Kapalı']].map(([v, l]) => `<option value="${v}" ${otLimit() === v ? 'selected' : ''}>${l}</option>`).join('')}</select><small class="muted">Bu süre boyunca işlem yapılmazsa sesli uyarı çıkar; 1 dakika içinde uzatılmazsa taslaklar kaydedilip oturum kapanır. Sekme kapatılıp bu süre içinde yeniden açılırsa otomatik giriş yapılır.</small></div><div class="field" style="margin:0"><label for="st_yv">Yeni veri kontrolü</label><select class="select" id="st_yv" data-s="yeniVeri">${YENILE.SURELER.map((v) => `<option value="${v}" ${YENILE.dk() === v ? 'selected' : ''}>${v} dakikada bir${v === 5 ? ' (varsayılan)' : ''}</option>`).join('')}</select><small class="muted">Açık sayfanızdaki veriler bu aralıkla arka planda kontrol edilir. Yeni kayıt veya değişiklik varsa Yenile düğmeli bir uyarı çıkar; siz yenileyene kadar ekran değişmez.</small></div><div class="field" style="margin:0"><label for="st_kl">Kayıt kilitleri</label><select class="select" id="st_kl" data-s="kilit"><option value="yerel" ${LS.get('kilit.mod', 'yerel') !== 'servis' ? 'selected' : ''}>Bu bilgisayardaki sekmeler arasında</option><option value="servis" ${LS.get('kilit.mod', 'yerel') === 'servis' ? 'selected' : ''}>Tüm kullanıcılar arasında (e-posta servisi üzerinden)</option></select><small class="muted">Bir kayıt düzenlenirken başkası düzenleyemez, sıraya girer. Tüm kullanıcılar seçeneği Otomatik Raporlama’daki e-posta servisinin (güncel RaporMail.gs) tanımlı olmasını gerektirir.</small></div><div class="row" style="flex-wrap:wrap;gap:8px"><button class="btn" data-s="homereset">${icon('home', 'sm')}Ana Sayfayı Sıfırla</button><button class="btn" data-s="favreset">${icon('star', 'sm')}Favorileri Sıfırla</button></div></div></div>
        <div class="card"><div class="card-head"><h3>Vekalet</h3><div class="actions"><button class="btn btn-sm" data-s="vek">${icon('key', 'sm')}Düzenle</button></div></div><div class="card-body">${v ? `<div class="kv one"><div><span>İşlem</span><span>${v.mode === 'ver' ? 'Vekalet verildi' : 'Vekalet alındı'}</span></div><div><span>Kişi</span><span>${esc(v.kisi)}</span></div><div><span>Tarih</span><span>${fmtDate(v.baslangic)} – ${fmtDate(v.bitis)}</span></div><div><span>Kapsam</span><span>${esc((v.kapsam || []).join(', '))}</span></div></div>` : '<p class="muted" style="margin:0">Aktif vekalet yok.</p>'}</div></div>
        <div class="card"><div class="card-head"><h3>Otomasyonlar ve ayarlar</h3></div><div class="card-body stack"><button class="btn" data-s="oto">${icon('zap', 'sm')}Otomasyon kurallarını yönet</button><a class="btn" href="#/kurallar">${icon('alert', 'sm')}Eksik Veri Kural Ayarları</a>${window.YETKI && YETKI.isAdmin() ? `<a class="btn" href="#/yetkiler">${icon('key', 'sm')}Kullanıcılar ve Yetkiler${YETKI.pending().length ? ` <span class="badge warning plain">${YETKI.pending().length} talep</span>` : ''}</a>` : ''}<div class="row" style="flex-wrap:wrap"><button class="btn" data-s="setout">${icon('download', 'sm')}Ayarları dışa aktar</button><label class="btn">${icon('upload', 'sm')}Ayarları içe aktar<input type="file" accept=".json,application/json" hidden data-s="setin"></label></div><p class="muted" style="margin:0;font-size:12.5px">Ayar dosyası tema, favoriler, otomasyon ve rapor zamanlamalarını içerir; kurumsal veri içermez.</p></div></div>
        ${yoneticiCard}
        <div class="card" style="grid-column:1/-1" id="kisayollar"><div class="card-head"><h3>${icon('command')} Klavye Kısayolları</h3><div class="actions"><button class="btn btn-sm" data-sc="add">${icon('plus', 'sm')}Kısayol Ekle</button><button class="btn btn-sm btn-ghost" data-sc="reset">${icon('undo', 'sm')}Varsayılana Dön</button></div></div><div class="card-body flush"><div class="mini-wrap"><table class="mini sc-table"><thead><tr><th>İşlem</th><th>Kısayol</th><th class="right"></th></tr></thead><tbody>${shortcuts().map((s) => `<tr data-scid="${esc(s.id)}"><td>${esc(s.l)}${s.custom ? ` <span class="badge violet plain">Özel</span> <small class="muted">${esc(s.route)}</small>` : ''}</td><td><span class="row" style="gap:3px">${kbdHtml(s.keys)}</span></td><td class="right nowrap"><button class="btn btn-sm" data-sc="edit">${icon('edit', 'sm')}Değiştir</button>${s.custom ? `<button class="icon-btn sm" data-sc="del" title="Kısayolu sil">${icon('trash', 'sm')}</button>` : `<button class="icon-btn sm" data-sc="clear" title="Kısayolu kaldır">${icon('x', 'sm')}</button>`}</td></tr>`).join('')}</tbody></table></div><p class="muted" style="font-size:12.5px;margin:10px 14px">Değiştir'e basıp yeni tuş birleşimine basın (ör. Alt + P). Yazı yazarken yalnızca Ctrl veya Alt içeren kısayollar çalışır. Kısayollar ayar dosyasıyla taşınır.</p></div></div>
      </div>
      <div class="card" id="veri" style="margin-top:16px"><div class="card-head"><h3>${icon('layers')} Veri dosyası (Excel)</h3>${DB.hasData() ? '<span class="badge success plain">Veri yüklü</span>' : '<span class="badge warning plain">Veri yok</span>'}</div><div class="card-body">
        <div class="notice" style="margin-bottom:16px">${icon('shield', 'sm')}<span>${SUNUCU ? 'Veriler kurum sunucusunda tutulur; herkes kendi yetkisi kadarını görür. Geri yüklemeyi yalnızca yöneticiler yapabilir.' : 'Veriler yalnızca bu tarayıcıda (IndexedDB) tutulur, hiçbir sunucuya gönderilmez.'} ${meta ? `Son yükleme: <b>${esc(meta.kaynak || '')}</b> · ${esc(new Date(meta.yuklenme || meta.tarih).toLocaleString('tr-TR'))}` : 'Henüz veri dosyası yüklenmedi.'} · ${fmtInt(total)} kayıt</span></div>
        <div class="grid g-2">
          <div class="stack" style="gap:10px"><b>Tam Yedek</b><p class="muted" style="margin:0;font-size:13px">Tüm modüller tek .xlsx dosyasında: önce her modülün özet sekmesi, ardından tablo sekmeleri. Geri yükleme ${SUNUCU ? 'sunucudaki' : 'bu tarayıcıdaki'} tüm veriyi dosyadakiyle değiştirir.</p>
            <div class="row" style="flex-wrap:wrap"><button class="btn btn-primary" data-s="xout">${icon('download', 'sm')}Veri Dosyasını Yedekle</button><label class="btn btn-primary">${icon('upload', 'sm')}Veri Dosyasını Geri Yükle<input type="file" accept=".xlsx" hidden data-s="xin"></label><button class="btn" data-s="xtpl">${icon('table', 'sm')}Boş Şablon İndir</button></div></div>
          <div class="stack" style="gap:10px"><b>Kısmi Yedek Ve Geri Yükleme</b><p class="muted" style="margin:0;font-size:13px">Seçilen alt başlıkları ayrı .xlsx olarak indirir. Kısmi geri yüklemede yalnızca işaretlediğiniz tablolar dosyadan alınır; diğerleri olduğu gibi kalır.</p>
            <div class="xsel" id="xSel">${[{ label: 'Genel', tables: EXCEL.TOP }].concat(EXCEL.MODULES).map((m, gi) => `<div class="xg"><label class="xg-h"><input type="checkbox" data-xg="${gi}"> ${esc(m.label)}</label>${m.tables.map((t) => `<label class="xg-i"><input type="checkbox" data-xt="${esc(t.sheet)}" data-g="${gi}"> ${esc(t.label)}<small>${esc(t.sheet)} · ${fmtInt(t.ds ? DB[t.ds].length : DB[t.parent].reduce((s, p) => s + (p[t.field] || []).length, 0))}</small></label>`).join('')}</div>`).join('')}</div>
            <small class="muted" data-xcount>Hiçbir tablo seçilmedi</small>
            <div class="row" style="flex-wrap:wrap"><button class="btn" data-s="xpout">${icon('download', 'sm')}Seçilenleri yedekle</button><label class="btn">${icon('upload', 'sm')}Kısmi geri yükle<input type="file" accept=".xlsx" hidden data-s="xpin"></label></div></div>
        </div>
        <div class="row" style="margin-top:16px;justify-content:flex-end;flex-wrap:wrap">${window.DEMO ? DEMO.dugmeHtml() : ''}${SUNUCU ? '' : `<button class="btn btn-danger" data-s="reset">${icon('trash', 'sm')}Tüm veriyi ve tercihleri sil</button>`}</div></div></div>`;
    const busy = (on) => root.querySelectorAll('#veri .btn').forEach((b) => b.classList.toggle('disabled', on));
    const selSheets = () => [...root.querySelectorAll('[data-xt]:checked')].map((x) => x.dataset.xt);
    async function doRestore(f, full) {
      const only = full ? null : selSheets(); if (!full && !only.length) { toast('Önce geri yüklenecek tabloları işaretleyin', { type: 'error' }); return; }
      busy(true);
      try {
        const p = await EXCEL.preview(f, { only });
        // Fark önizlemesi: sekme başına eklenecek / silinecek / güncellenecek kayıt ve satır bazlı doğrulama uyarıları
        const iss = p.issues || []; const issBy = {}; iss.forEach((x) => { issBy[x.sheet] = (issBy[x.sheet] || 0) + 1; });
        const D = p.diff || {}; const dsum = (k) => Object.values(D).reduce((s, x) => s + x[k], 0);
        const rows = p.report.map((r) => { const d = D[r.sheet]; return `<tr><td>${esc(r.sheet)}</td><td class="right num">${fmtInt(r.n)}</td><td class="right num diff-add-t">${d ? `+${fmtInt(d.eklenen)}` : ''}</td><td class="right num diff-upd-t">${d ? `~${fmtInt(d.guncellenen)}` : ''}</td><td class="right num diff-del-t">${d ? `−${fmtInt(d.silinen)}` : ''}</td><td class="muted">${issBy[r.sheet] ? `<span class="badge danger plain">${issBy[r.sheet]} uyarı</span> ` : ''}${r.skip ? `${r.skip} satır atlandı ` : ''}${r.uyari ? esc(r.uyari) : ''}</td></tr>`; }).join('');
        const samples = Object.entries(D).flatMap(([sh, d]) => d.ornek.filter((o) => o.tur === 'guncellendi').slice(0, 4).flatMap((o) => o.alanlar.map((a, i) => `<tr><td>${i ? '' : esc(sh)}</td><td>${i ? '' : esc(o.id)}</td><td><code>${esc(a.alan)}</code></td><td class="diff-old">${esc(a.eski) || '<i>boş</i>'}</td><td class="diff-new">${esc(a.yeni) || '<i>boş</i>'}</td></tr>`))).slice(0, 30).join('');
        const ok = await UI.confirmBox(full ? 'Veri dosyasını geri yükle' : 'Kısmi geri yükle', `<b>${esc(f.name)}</b>${p.bilgi.dosya_turu ? ` · ${esc(p.bilgi.dosya_turu)}` : ''}
          <div class="diff-sum" style="margin-top:10px"><span class="badge success">${fmtInt(dsum('eklenen'))} Eklenecek</span><span class="badge warning">${fmtInt(dsum('guncellenen'))} Güncellenecek</span><span class="badge danger">${fmtInt(dsum('silinen'))} Silinecek</span><span class="badge ${iss.length ? 'danger' : 'success'} plain">${iss.length ? `${fmtInt(iss.length)} Doğrulama Uyarısı` : 'Doğrulama Hatası Yok'}</span></div>
          <div class="mini-wrap" style="margin:10px 0;max-height:240px;overflow:auto"><table class="mini"><thead><tr><th>Sekme</th><th class="right">Kayıt</th><th class="right">Eklenen</th><th class="right">Güncellenen</th><th class="right">Silinen</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
          ${iss.length ? `<details class="imp-issues" open><summary>${icon('alert', 'sm')} Satır Bazlı Uyarılar (${fmtInt(iss.length)})</summary><div class="mini-wrap" style="max-height:200px;overflow:auto"><table class="mini"><thead><tr><th>Sekme</th><th>Satır</th><th>Sütun</th><th>Sorun</th></tr></thead><tbody>${iss.slice(0, 80).map((x) => `<tr><td>${esc(x.sheet)}</td><td class="num">${x.row}</td><td><code>${esc(x.col)}</code></td><td>${esc(x.msg)}</td></tr>`).join('')}</tbody></table></div></details>` : ''}
          ${samples ? `<details class="imp-issues"><summary>${icon('edit', 'sm')} Değişecek Hücre Örnekleri (eski → yeni)</summary><div class="mini-wrap" style="max-height:220px;overflow:auto"><table class="mini"><thead><tr><th>Sekme</th><th>Kayıt</th><th>Alan</th><th>Eski</th><th>Yeni</th></tr></thead><tbody>${samples}</tbody></table></div></details>` : ''}
          ${full ? 'Bu tarayıcıdaki <b>tüm veri</b> dosyadakiyle değiştirilecek.' : 'Yalnızca yukarıdaki tablolar değiştirilecek.'} Önce mevcut veriyi yedeklemeniz önerilir.`, 'Geri yükle', true);
        if (!ok) return;
        const t0 = performance.now(); const r = await EXCEL.restore(f, { full, only });
        const n = r.report.reduce((s, x) => s + x.n, 0);
        toast(`${fmtInt(n)} kayıt yüklendi (${((performance.now() - t0) / 1000).toFixed(1)} sn) · tüm modüller güncellendi`); autoMatch(); renderNav(); rerender();
      } catch (err) { console.error(err); toast(esc(err.message), { type: 'error', ms: 7000 }); } finally { busy(false); }
    }
    root.addEventListener('change', async (e) => {
      if (e.target.name === 'st') setTheme(e.target.value);
      if (e.target.dataset.s === 'kilit') { const v = e.target.value; const c = LS.get('rapor.mail', { url: '' }); if (v === 'servis' && !c.url) { toast('Önce Otomatik Raporlama › E-posta servisi adresini tanımlayın', { type: 'error', ms: 6000 }); e.target.value = 'yerel'; return; } LS.set('kilit.mod', v); toast(v === 'servis' ? 'Kayıt kilitleri tüm kullanıcılar arasında paylaşılacak' : 'Kayıt kilitleri bu bilgisayardaki sekmeler arasında geçerli'); }
      if (e.target.dataset.s === 'oturum') { LS.set('oturumSuresi', Number(e.target.value)); otTouch(); toast(Number(e.target.value) ? `Otomatik çıkış süresi: ${e.target.selectedOptions[0].textContent}` : 'Hareketsizlikte otomatik çıkış kapatıldı'); }
      if (e.target.dataset.s === 'hareketAz') { LS.set('hareketAz', e.target.checked); APP.hareketUygula(); ARKAPLAN.yenile && ARKAPLAN.yenile(); toast(e.target.checked ? 'Animasyonlar azaltıldı' : 'Animasyonlar açıldı'); }
      if (e.target.dataset.s === 'yeniVeri') { YENILE.ayarla(Number(e.target.value)); toast(`Yeni veriler ${YENILE.dk()} dakikada bir kontrol edilecek`); }
      if (e.target.dataset.s === 'sesGuc') { LS.set('sesGuc', Number(e.target.value)); SES.cal(SES.tikAcik() || !SES.yazAcik() ? 'bas' : 'yaz'); }
      if (e.target.dataset.s === 'sesTik') { LS.set('sesTik', e.target.checked); if (e.target.checked) SES.cal('bas'); toast(e.target.checked ? 'Düğme ve menü sesi açıldı' : 'Düğme ve menü sesi kapatıldı'); }
      if (e.target.dataset.s === 'sesYaz') { LS.set('sesYaz', e.target.checked); if (e.target.checked) SES.cal('yaz'); toast(e.target.checked ? 'Yazma sesi açıldı' : 'Yazma sesi kapatıldı'); }
      if (e.target.dataset.s === 'blueprint') { LS.set('blueprint', e.target.checked); ARKAPLAN.yenile && ARKAPLAN.yenile(); toast(e.target.checked ? 'Ana sayfada blueprint etkisi açıldı' : 'Blueprint etkisi kapatıldı'); }
      if (e.target.dataset.s === 'collapsed') { LS.set('collapsed', e.target.checked); $('#app').classList.toggle('collapsed', e.target.checked); renderNavFoot('#/ayarlar'); }
      if (e.target.dataset.xg != null) root.querySelectorAll(`[data-g="${e.target.dataset.xg}"]`).forEach((x) => { x.checked = e.target.checked; });
      if (e.target.dataset.xt || e.target.dataset.xg != null) {
        root.querySelectorAll('[data-xg]').forEach((g) => { const its = [...root.querySelectorAll(`[data-g="${g.dataset.xg}"]`)]; const n = its.filter((x) => x.checked).length; g.checked = n === its.length; g.indeterminate = n > 0 && n < its.length; });
        const n = selSheets().length; root.querySelector('[data-xcount]').textContent = n ? `${n} tablo seçildi` : 'Hiçbir tablo seçilmedi';
      }
      const s = e.target.dataset.s;
      if (s === 'xin' || s === 'xpin') { const f = e.target.files[0]; e.target.value = ''; if (f) doRestore(f, s === 'xin'); }
      if (s === 'setin') { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const o = JSON.parse(await UI.readFile(f)); if (!o || o.uygulama !== 'isleyis-portal-ayarlar') throw new Error('Bu dosya bir ayar dosyası değil.'); const izin = new Set(SET_KEYS.concat('rapor.mail')); let atla = 0; Object.entries(o.ayarlar || {}).forEach(([k, v]) => { if (!izin.has(k)) { atla++; return; } if (k === 'rapor.mail') { const cur = LS.get('rapor.mail', {}) || {}; const url = v && /^https:\/\//.test(String(v.url || '')) ? String(v.url) : cur.url || ''; LS.set(k, { ...cur, url }); return; } LS.set(k, v); }); if (atla) toast(`${atla} tanınmayan ayar atlandı`, { type: 'warn' }); window.KURAL && KURAL.reloadCfg(); toast('Ayarlar içe aktarıldı'); applyTheme(); rerender(); } catch (err) { toast(err instanceof SyntaxError ? 'Dosya geçerli değil.' : esc(err.message), { type: 'error' }); } }
    });
    // Klavye kısayolları: değiştir / kaldır / özel kısayol ekle
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sc]'); if (!b) return; const act = b.dataset.sc; const id = b.closest('[data-scid]')?.dataset.scid;
      const c = scCfg(); const save = (x) => { LS.set('shortcuts', x); rerender(); setTimeout(() => { const k = $('#kisayollar'); k && k.scrollIntoView({ block: 'center' }); }, 60); };
      const taken = (keys, except) => shortcuts().find((s) => s.keys === keys && s.id !== except);
      if (act === 'reset') { LS.del('shortcuts'); toast('Kısayollar varsayılana döndü'); save(scCfg()); return; }
      if (act === 'clear') { c.keys[id] = ''; save(c); toast('Kısayol kaldırıldı'); return; }
      if (act === 'del') { c.custom = c.custom.filter((x) => x.id !== id); save(c); toast('Özel kısayol silindi'); return; }
      if (act === 'edit') { recordCombo(shortcuts().find((s) => s.id === id).l, (keys) => { const t = taken(keys, id); if (t) { toast(`${keys} zaten “${esc(t.l)}” için kullanılıyor`, { type: 'error' }); return false; } const cu = c.custom.find((x) => x.id === id); if (cu) cu.keys = keys; else c.keys[id] = keys; save(c); toast(`Kısayol ${esc(keys)} olarak ayarlandı`); return true; }); return; }
      if (act === 'add') {
        const pages = [['#/', 'Ana Sayfa'], ['#/yetkiler', 'Kullanıcılar ve Yetkiler'], ['#/ozet', 'İş Özeti'], ['#/takvim', 'Vade Takvimi'], ['#/atolye', 'Atölye'], ['#/raporlar', 'Otomatik Raporlama'], ['#/menkuller', 'Depo Menkulleri'], ['#/tadilat-programi', 'Haftalık Tadilat Programı'], ['#/eksik', 'Eksik Verilerim'], ['#/kurallar', 'Kural Ayarları'], ['#/ayarlar', 'Ayarlar'], ['#/kilavuz', 'Kullanım Kılavuzu'], ['#/sa/yeni', 'Yeni Satın Alma Talebi']].concat(PAGES.LEAVES.filter((x) => x.leaf.ds || x.leaf.report).map((x) => [`#/m/${x.mod.id}/${x.leaf.id}`, `${x.mod.label} › ${x.leaf.label}`]));
        const foot = document.createElement('div'); foot.style.display = 'contents'; foot.innerHTML = '<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok disabled>Kaydet</button>';
        const m = modal({ title: 'Kısayol Ekle', icon: 'command', body: `<div class="field"><label for="sc_p">Açılacak sayfa</label><input class="input" id="sc_p" placeholder="Sayfa adı yazın…"></div><div class="field"><span class="label">Tuş birleşimi</span><button class="btn sc-rec" data-rec type="button">${icon('command', 'sm')}Tuşlara basmak için tıklayın</button></div>`, foot });
        let keys = ''; const pick = UI.combo(m.el.querySelector('#sc_p'), pages.map(([v, l]) => ({ value: v, label: l, sub: v })), { max: 80 });
        const ok = foot.querySelector('[data-ok]'); const sync = () => { ok.disabled = !(keys && pick.value()); };
        m.el.querySelector('#sc_p').addEventListener('change', sync);
        m.el.querySelector('[data-rec]').onclick = (ev) => { const btn = ev.currentTarget; btn.setAttribute('data-sc-rec', ''); btn.innerHTML = 'Tuş birleşimine basın…'; const h = (ke) => { if (!btn.isConnected) { window.removeEventListener('keydown', h, true); return; } const k = comboOf(ke); if (!k || k === 'Escape') return; ke.preventDefault(); ke.stopPropagation(); window.removeEventListener('keydown', h, true); btn.removeAttribute('data-sc-rec'); const t = taken(k); if (t) { btn.innerHTML = `${kbdHtml(k)} <span class="muted">· “${esc(t.l)}” kullanıyor, başka seçin</span>`; keys = ''; } else { keys = k; btn.innerHTML = kbdHtml(k); } sync(); }; window.addEventListener('keydown', h, true); };
        ok.onclick = () => { const v = pick.value(); const p = pages.find((x) => x[0] === v); c.custom.push({ id: 'SC' + Date.now().toString(36), l: p ? p[1] : v, route: v, keys }); m.close(); save(c); toast(`${esc(keys)} → ${esc(p ? p[1] : v)} kısayolu eklendi`); };
      }
    });
    root.addEventListener('click', async (e) => { const b = e.target.closest('[data-s], [data-demo-yukle]'); if (!b || b.tagName === 'INPUT') return; const a = b.dataset.s;
      const wrap = async (fn, msg) => { busy(true); try { await fn(); if (msg) toast(msg); } catch (err) { console.error(err); toast(esc(err.message), { type: 'error', ms: 6000 }); } finally { busy(false); } };
      if (window.DEMO && 'demoYukle' in b.dataset && (await UI.confirmBox('Deneme Verisi Oluştur', 'Portal kurgusal örnek veriyle doldurulacak. Bu tarayıcıdaki mevcut verinin yerini alır.', 'Oluştur', true))) wrap(DEMO.yukle, 'Deneme Verisi Oluşturuldu');
      if (a === 'xout') wrap(EXCEL.backup, 'Veri dosyası indirildi');
      if (a === 'xtpl') wrap(EXCEL.template, 'Boş Şablon İndirildi');
      if (a === 'xpout') { const sel = selSheets(); if (!sel.length) { toast('En az bir tablo işaretleyin', { type: 'error' }); return; } wrap(() => EXCEL.backupPartial(sel), `${sel.length} alt başlık indirildi`); }
      if (a === 'setout') { const keys = SET_KEYS; const m = LS.get('rapor.mail', null); const ayarlar = Object.fromEntries(keys.map((k) => [k, LS.get(k, null)]).filter(([, v]) => v != null)); if (m) ayarlar['rapor.mail'] = { url: m.url, token: '' }; UI.download(`IsleyisPortal_Ayarlar_${TODAY}.json`, JSON.stringify({ uygulama: 'isleyis-portal-ayarlar', tarih: new Date().toISOString(), ayarlar }, null, 1), 'application/json'); toast('Ayarlar indirildi (güvenlik anahtarı hariç)'); }
      if (a === 'vek') openVekalet(); if (a === 'oto') openAutomation();
      if (a === 'homereset' && (await UI.confirmBox('Ana Sayfayı Sıfırla', 'Ana sayfadaki bileşenlerin yeri, boyutu ve kaldırdığınız bileşenler varsayılana döner; ana sayfaya eklediğiniz tablolar kaldırılır. Verileriniz silinmez.', 'Sıfırla', true))) { LS.del('homeLayout'); LS.del('homeTables'); toast('Ana Sayfa Varsayılana Döndü'); }
      if (a === 'favreset' && (await UI.confirmBox('Favorileri Sıfırla', `${fmtInt(LS.get('favs', []).length)} favori menü kaldırılacak. Verileriniz silinmez.`, 'Sıfırla', true))) { LS.del('favs'); renderNav(); toast('Favoriler Sıfırlandı'); }
      if (a === 'reset' && (await UI.confirmBox('Tüm veriyi sil', 'Bu tarayıcıdaki tüm veri, taslaklar ve tercihler silinecek. Önce Veri Dosyasını Yedekle ile yedek almanız önerilir. Bu işlem geri alınamaz.', 'Sil', true))) { await DB.resetAll(); location.hash = '#/'; location.reload(); } });
    // Yönetici varsayılan ayarları (kilit rezerv süresi ve varsayılan e-posta adresleri)
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-ys]'); if (!b || !isAdmin) return;
      const act = b.dataset.ys; const q = (s) => root.querySelector(s);
      if (act === 'save') {
        const rez = Math.max(1, Math.min(30, Number(q('#ys_rez').value) || 3));
        LS.set('kilit.rezDk', rez);
        LS.set('tadilat.alicilar', { yonetici: q('#ys_tm_yonetici').value.trim(), bt: q('#ys_tm_bt').value.trim(), mekanik: q('#ys_tm_mekanik').value.trim(), elektrik: q('#ys_tm_elektrik').value.trim(), insaat: q('#ys_tm_insaat').value.trim() });
        LS.set('tadilat.program', { ...(LS.get('tadilat.program', {}) || {}), kime: q('#ys_tp_kime').value.trim(), bilgi: q('#ys_tp_bilgi').value.trim() });
        LS.set('menkul.mail', { kime: q('#ys_mk_kime').value.trim(), bilgi: q('#ys_mk_bilgi').value.trim() });
        LS.set('rapor.varsayilanAlicilar', q('#ys_rp_alici').value.trim());
        toast(`Yönetici varsayılan ayarları kaydedildi (kilit rezervi: ${rez} dk)`);
      }
      if (act === 'reset' && (await UI.confirmBox('Yönetici Varsayılanlarını Sıfırla', 'Kilit rezerv süresi 3 dakikaya, tüm varsayılan e-posta adresleri başlangıç değerlerine döner.', 'Sıfırla', true))) {
        LS.del('kilit.rezDk'); LS.del('tadilat.alicilar'); LS.del('menkul.mail'); LS.del('rapor.varsayilanAlicilar');
        const tp = LS.get('tadilat.program', null); if (tp) LS.set('tadilat.program', { ...tp, kime: '', bilgi: '' });
        toast('Yönetici varsayılan ayarları sıfırlandı'); rerender();
      }
    });
  }

  /* ---------------- Giriş ---------------- */
  // Ekran giris.js'te; oturumu açma işi burada
  function renderLogin() {
    if (window.HAREKET) HAREKET.onizlemeKapat();
    GIRIS.render({ marka: BRAND_ICON, giris: (o) => {
      if (SUNUCU) sunucuOturum = o; else if (o && o.sicil !== undefined) { LS.set('meSicil', o.sicil); if (loaded) applyUser(); }
      otTouch(); history.replaceState(null, '', '#/'); boot();
    } });
  }

  /* ---------------- Yönlendirme ---------------- */
  // Kaldırılan menü sayfalarının eski bağlantıları (favoriler, ana sayfaya sabitlenenler, eski bildirimler) yenisine yönlenir
  const OLD_LEAF = { 'talep/atama-bekleyen': 'talep/acik-is-emirlerim?view=atama', 'talep/tum-gorevler': 'talep/aksiyon-bekleyen-gorevler', 'talep/aksiyon-igyb': 'talep/aksiyon-bekleyen-gorevler', 'talep/bankamatik-talepleri': 'talep/tum-acik-talepler' };
  APP.OLD_LEAF = OLD_LEAF;
  function parseHash() { const h = (location.hash || '#/').slice(1); const [path, qs] = h.split('?'); const params = Object.fromEntries(new URLSearchParams(qs || '')); return { parts: path.split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch (e) { return x; } }), params }; }
  // keepLayers: açık pencereyi kapatmadan arkadaki sayfayı yeniler (ör. Otomasyonlar penceresinden)
  function route(opts = {}) {
    if (!authed()) { renderLogin(); return; }
    if (!$('#app')) mountShell();
    UI.closeDropdown(); if (!opts.keepLayers) UI.layers.slice().forEach((l) => l.close()); currentGrid = null;
    const content = $('#content'); content.innerHTML = ''; const page = document.createElement('div'); if (opts.yerinde) page.className = 'yerinde'; content.appendChild(page); // yerinde yenileme: giriş animasyonu oynamaz, kartlar titremez
    const { parts, params } = parseHash();
    let title = 'Ana Sayfa';
    $('#app').classList.toggle('sube-mode', isSubeUser());
    try {
      // Şube kullanıcıları yalnızca talep ekranlarını, iş özetini, kılavuzu ve ayarları görür
      if (isSubeUser() && parts.length && !['taleplerim', 'sube-bilgi', 'kilavuz', 'ayarlar', 'ozet', 'login'].includes(parts[0])) { page.innerHTML = `<div class="empty" style="padding:80px 20px"><div class="ill">${icon('lock', 'lg')}</div><b>Bu Ekran Şube Kullanıcılarına Kapalı</b>Şube kullanıcıları yeni ürün veya bakım / onarım / arıza talebi açabilir ve şube taleplerini izleyebilir; Şube Bilgileri bölümünden şubesinin sabit kıymetlerini, reklam bilgilerini ve kat / tahliye / erişilebilirlik planlarını görebilir.<div style="margin-top:16px"><a class="btn" href="#/">Ana Sayfaya Dön</a></div></div>`; title = 'Erişim Yok'; }
      else if (!parts.length) (isSubeUser() ? renderSubeHome : renderHome)(page, params);
      else if (parts[0] === 'taleplerim') { renderTaleplerim(page, params); title = 'Taleplerim'; }
      else if (parts[0] === 'performans') { PERF.render(page, params); title = 'Performans ve İş Yükü'; }
      else if (parts[0] === 'sube-bilgi') { renderSubeBilgi(page, params); title = 'Şube Bilgileri'; }
      else if (parts[0] === 'tadilat-programi') { LS.set('tadilat.ozetGoruldu', (LS.get('tadilat.sonOzet', {}) || {}).tarih || ''); TADILAT.render(page); title = 'Haftalık Tadilat Programı'; }
      else if (parts[0] === 'eksik') { KURAL.renderPage(page, params); title = 'Eksik Veri Aksiyon Ekranı'; }
      else if (parts[0] === 'atolye') { ATOLYE.render(page); title = 'Atölye'; }
      else if (parts[0] === 'menkuller') { MENKUL.render(page, params); title = 'Depo Menkulleri'; }
      else if (parts[0] === 'uyarilar') { UYARI.renderPage(page); title = 'E-posta Uyarıları'; }
      else if (parts[0] === 'raporlar') { RAPOR.renderPage(page, params); title = 'Otomatik Raporlama'; }
      else if (parts[0] === 'login') { location.hash = '#/'; return; }
      else if (parts[0] === 'm' && OLD_LEAF[`${parts[1]}/${parts[2]}`]) { location.replace(`#/m/${OLD_LEAF[`${parts[1]}/${parts[2]}`]}`); return; }
      else if (parts[0] === 'm') { PAGES.renderList(page, parts[1], parts[2], params); const l = PAGES.findLeaf(parts[1], parts[2]); title = l ? l.leaf.label : title; }
      else if (parts[0] === 'r') {
        const rid = parts.slice(2).join('/');
        ({ gm: PAGES.renderGM, bina: PAGES.renderBina, sube: PAGES.renderSube, proje: PAGES.renderProje, gorev: PAGES.renderGorev, sa: PAGES.renderSA }[parts[1]] || ((p) => (p.innerHTML = PAGES.notFound())))(page, rid, params); title = parts[2] || title;
        const pds = { bina: 'binalar', sube: 'subeler', proje: 'projeler', gm: 'gayrimenkuller', gorev: 'gorevler' }[parts[1]];
        if (pds && window.KURAL) { if (pds !== 'gorevler') KURAL.panel(page, pds, rid); KURAL.cardTools(page, pds, rid); }
      }
      else if (parts[0] === 'takvim') { PAGES.renderTakvim(page, params); title = 'Vade ve Yenileme Takvimi'; }
      else if (parts[0] === 'ozet') { PAGES.renderOzet(page); title = 'İş Özeti'; }
      else if (parts[0] === 'kurallar') { KURAL.renderRules(page); title = 'Kural Ayarları'; }
      else if (parts[0] === 'sa' && parts[1] === 'yeni') { PAGES.renderWizard(page, params); title = 'Yeni Satın Alma Talebi'; }
      else if (parts[0] === 'kilavuz') { renderGuide(page); title = 'Kullanım Kılavuzu'; }
      else if (parts[0] === 'ayarlar') { renderSettings(page); title = 'Ayarlar'; }
      else if (parts[0] === 'yetkiler') { YETKI.renderPage(page, params); title = 'Kullanıcılar ve Yetkiler'; }
      else page.innerHTML = PAGES.notFound();
    } catch (err) { console.error(err); page.innerHTML = `<div class="empty"><div class="ill">${icon('alert', 'lg')}</div><b>Sayfa yüklenirken hata oluştu</b>${esc(err.message)}</div>`; }
    document.title = `${title} · İşleyiş Portal`;
    renderNav();
    closeNav();
    if (window.YENILE) YENILE.cizildi();
  }
  function rerender(keepLayers = false) { const y = window.scrollY; route({ keepLayers: keepLayers === true, yerinde: true }); window.scrollTo(0, y); }
  APP.rerender = rerender;

  /* ---------------- Genel olaylar ---------------- */
  document.addEventListener('click', (e) => { if (e.target.closest('[data-yazdir]')) window.print(); });
  document.addEventListener('click', (e) => { const f = e.target.closest('[data-fav]'); if (f) { APP.toggleFav(f.dataset.fav, f.dataset.favTitle, f.dataset.favIcon); f.classList.toggle('on', APP.isFav(f.dataset.fav)); } });
  /* ---------------- Klavye kısayolları (Ayarlar'dan düzenlenebilir, yeni kısayol eklenebilir) ---------------- */
  const SC_ACTIONS = {
    palette: { l: 'Komut paleti / hızlı arama', def: 'Ctrl+K', run: () => openPalette(), anywhere: true },
    undo: { l: 'Son değişikliği geri al', def: 'Ctrl+Z', run: () => { if (!UI.layers.length) APP.undo(); } },
    search: { l: 'Listede ara', def: '/', run: () => currentGrid && currentGrid.focusSearch() },
    newSA: { l: 'Yeni satın alma talebi', def: 'Alt+N', run: () => { location.hash = '#/sa/yeni'; } },
    newTalep: { l: 'Yeni bakım / onarım / arıza talebi', def: 'Alt+T', run: () => APP.newTalep(isSubeUser() ? { sube: subeOfMe()?.ad } : {}) },
    asistan: { l: 'Portal Asistanı aç / kapat', def: 'Alt+A', run: () => window.ASISTAN && ASISTAN.toggle(), anywhere: true },
    home: { l: 'Ana Sayfa', def: 'Alt+H', run: () => { location.hash = '#/'; } },
    agac: { l: 'Menü ağacını küçült', def: 'Alt+M', run: () => APP.collapseTree() },
    ozet: { l: 'İş Özeti', def: '', run: () => { location.hash = '#/ozet'; } },
    takvim: { l: 'Vade Takvimi', def: '', run: () => { location.hash = '#/takvim'; } },
    tour: { l: 'Hızlı Gezinti Turu', def: '', run: () => startTour() },
    help: { l: 'Kısayolları göster', def: '?', run: () => showShortcuts() },
  };
  const scCfg = () => Object.assign({ keys: {}, custom: [] }, LS.get('shortcuts', {}));
  // Etkin kısayol listesi: [{ id, l, keys, run, custom, route }]
  function shortcuts() {
    const c = scCfg();
    return Object.entries(SC_ACTIONS).map(([id, a]) => ({ id, l: a.l, keys: id in c.keys ? c.keys[id] : a.def, run: a.run, anywhere: a.anywhere }))
      .concat(c.custom.map((x) => ({ id: x.id, l: x.l, keys: x.keys, custom: true, route: x.route, run: () => { location.hash = x.route; } })));
  }
  APP.shortcuts = shortcuts;
  const comboOf = (e) => {
    const k = e.key; if (['Control', 'Alt', 'Shift', 'Meta'].includes(k)) return '';
    const base = k.length === 1 ? (/[a-zçğıöşü0-9]/i.test(k) ? k.toLocaleUpperCase('tr-TR') : k) : { ArrowUp: 'Yukarı', ArrowDown: 'Aşağı', ArrowLeft: 'Sol', ArrowRight: 'Sağ', ' ': 'Boşluk' }[k] || k;
    const mods = [(e.ctrlKey || e.metaKey) && 'Ctrl', e.altKey && 'Alt', e.shiftKey && k.length === 1 && /[a-z0-9]/i.test(k) && 'Shift'].filter(Boolean);
    return [...mods, base].join('+');
  };
  APP.comboOf = comboOf;
  const kbdHtml = (keys) => (keys ? keys.split('+').map((x) => `<span class="kbd">${esc(x)}</span>`).join('') : '<span class="muted">—</span>');
  function showShortcuts() {
    modal({ title: 'Klavye Kısayolları', icon: 'command', body: `<div class="shortcut-list">${shortcuts().filter((s) => s.keys).map((s) => `<div><span>${esc(s.l)}</span><span class="row" style="gap:3px">${kbdHtml(s.keys)}</span></div>`).join('')}<div><span>Pencereyi kapat</span><span class="row" style="gap:3px">${kbdHtml('Esc')}</span></div></div><p class="muted" style="font-size:12.5px;margin:10px 0 0">Kısayolları Ayarlar › Klavye Kısayolları bölümünden değiştirebilir, yenilerini ekleyebilirsiniz.</p>` });
  }
  // Tuş birleşimi kaydedici: bir sonraki tuş birleşimini yakalar
  function recordCombo(label, onKeys) {
    const foot = document.createElement('div'); foot.style.display = 'contents'; foot.innerHTML = '<button class="btn" data-close>Vazgeç</button>';
    const m = modal({ title: 'Kısayolu Değiştir', icon: 'command', body: `<p style="margin-top:0"><b>${esc(label)}</b> için yeni tuş birleşimine basın.</p><div class="sc-capture" data-sc-rec>${icon('command')}<span>Tuşlara basın… (Esc: vazgeç)</span></div>`, foot });
    const h = (ke) => { if (ke.key === 'Escape' || !m.el.isConnected) { window.removeEventListener('keydown', h, true); return; } const k = comboOf(ke); if (!k) return; ke.preventDefault(); ke.stopPropagation(); if (onKeys(k) !== false) { window.removeEventListener('keydown', h, true); m.close(); } else m.el.querySelector('.sc-capture span').innerHTML = `${kbdHtml(k)} kullanımda, başka bir birleşim deneyin`; };
    window.addEventListener('keydown', h, true);
  }
  // Menü (sidebar) üzerinde kaydırma: menü sonuna gelince arkadaki sayfa kaymaz (fare tekerleği ve dokunmatik)
  (function sideScrollGuard() {
    const navOf = (t) => t && t.closest && t.closest('.sidebar') ? t.closest('.sidebar').querySelector('.nav') : null;
    const blocked = (nav, t, dy) => { if (!nav) return false; if (!nav.contains(t)) return true; const max = nav.scrollHeight - nav.clientHeight; if (max <= 1) return true; return (dy < 0 && nav.scrollTop <= 0) || (dy > 0 && nav.scrollTop >= max - 1); };
    document.addEventListener('wheel', (e) => { if (e.ctrlKey) return; const nav = navOf(e.target); if (nav && blocked(nav, e.target, e.deltaY)) e.preventDefault(); }, { passive: false });
    let ty = 0;
    document.addEventListener('touchstart', (e) => { ty = e.touches[0].clientY; }, { passive: true });
    document.addEventListener('touchmove', (e) => { const nav = navOf(e.target); if (!nav || document.body.classList.contains('nav-dragging')) return; const y = e.touches[0].clientY; if (blocked(nav, e.target, ty - y)) e.preventDefault(); ty = y; }, { passive: false });
  })();
  document.addEventListener('keydown', (e) => {
    if (!authed()) return;
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if (e.key === 'Escape') { if ($('.palette')) return; if ($('.dropdown')) { closeDropdown(); return; } const top = UI.layers[UI.layers.length - 1]; if (top) { top.close(); return; } }
    if (document.querySelector('[data-sc-rec]')) return; // kısayol kaydediliyor
    const combo = comboOf(e); if (!combo) return;
    const hasMod = /^(Ctrl|Alt)\+/.test(combo);
    const s = shortcuts().find((x) => x.keys && x.keys === combo); if (!s) return;
    // Yazı yazarken yalnızca Ctrl / Alt'lı kısayollar çalışır; Ctrl+Z form alanında tarayıcının kendi geri alması olarak kalır
    if (typing && (!hasMod || !s.anywhere)) return;
    e.preventDefault(); s.run();
  });
  window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
  // Sekmeler arası eşitleme: başka sekmede kaydedilen veri bu sekmeye alınır. Menü sayaçları hemen güncellenir;
  // açık sayfa kendiliğinden değişmez, yeni veri uyarısı (yenile.js) seçilen aralıkla haber verir
  let extT = null;
  window.addEventListener('db:external', () => {
    if (!authed() || !$('#app')) return;
    clearTimeout(extT); extT = setTimeout(() => { if (authed() && $('#app')) renderNav(); }, 250);
  });
  window.addEventListener('ls:external', (e) => {
    if (!authed() || !$('#app')) return; const k = e.detail && e.detail.key;
    if (k === 'uyari.kutu') renderNav();
    if (['favs', 'ozetSecim', 'collapsed', 'openMods', 'navGroups'].includes(k)) renderNav();
    if (k === 'theme') applyTheme();
    if (k === 'hareketAz') APP.hareketUygula();
    if (['homeLayout', 'homeTables'].includes(k) && (location.hash === '#/' || location.hash === '')) rerender();
  });
  // Gelen faturaların otomatik eşleştirilmesi: açılışta ve veri yüklendikten sonra (otomasyon açıksa)
  function autoMatch() {
    if (!APP.autoOn('fatura') || !DB.hasData() || (SUNUCU && !YETKI.can('fatura'))) return; // sunucuda her işlem yapanın kendi yetkisiyle yazılır
    const r = PAGES.matchInvoices();
    if (r.n && authed()) setTimeout(() => toast(`${fmtInt(r.n)} gelen fatura Kibele formu ve projesiyle otomatik eşleştirildi; borç kaydı ve sorumlular yazıldı`, { action: 'Faturaları Aç', onAction: () => { location.hash = '#/m/insaat/tum-faturalar'; }, ms: 7000 }), 1200);
  }
  APP.autoMatch = autoMatch;
  let loaded = false, acilamadi = false;
  window.addEventListener('db:acilamadi', () => { acilamadi = true; });
  async function boot() {
    document.body.innerHTML = '';
    // Sunucu kullanımında oturum açılmadan hiçbir kayıt istenmez
    if (SUNUCU && !sunucuOturum) { try { sunucuOturum = await KIMLIK.s.acik(); } catch (e) { sunucuOturum = null; } if (!sunucuOturum) { renderLogin(); return; } if (!otRead()) otTouch(); if (!authed()) { try { await KIMLIK.s.cikis(); } catch (e) { /* yok say */ } sunucuOturum = null; renderLogin(); return; } }
    if (!loaded) { document.body.innerHTML = '<div class="map-fallback" style="height:100vh"><div><div class="skeleton" style="width:160px;margin:0 auto 10px"></div>Veriler yükleniyor…</div></div>'; await DB.load(); applyUser(); loaded = true; document.body.innerHTML = ''; autoMatch(); if (window.UYARI && authed()) setTimeout(UYARI.basla, 4000); }
    route();
    if (acilamadi) toast(SUNUCU ? 'Kayıtlar sunucudan alınamadı. Bağlantınızı kontrol edip sayfayı yenileyin.' : 'Bu tarayıcıdaki kayıtlar açılamadı. Verileriniz silinmedi; sayfayı yenileyin, sürerse tarayıcının site verilerine izin verdiğinden emin olun.', { type: 'error', kalici: true, action: 'Yenile', onAction: () => location.reload() });
    try { const tm = tadilatHatirlat(); if (tm.length && authed() && !sessionStorage.getItem('ip.tmToast')) { sessionStorage.setItem('ip.tmToast', '1'); setTimeout(() => toast(`<b>${tm.length}</b> projede hizmete başlama yaklaşıyor: tadilat programı mailini ilettiniz mi?`, { type: 'warn', action: 'Bildirimleri Aç', onAction: () => { const b = $('#notifBtn'); if (b) openNotifs(b); }, ms: 9000 }), 1800); } } catch (e) { /* yok say */ }
  }
  boot();
})();
