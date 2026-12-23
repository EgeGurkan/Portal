/* İşleyiş Portal · Kayıt kilidi ve düzenleme sırası
   Bir kayıt düzenlenirken başkası aynı kaydı düzenleyemez; isterse sıraya girer.
   Kayıt boşalınca sıradaki kişiye varsayılan 3 dakikalığına (yönetici ayarından değiştirilebilir) ayrılır ve kendisine haber verilir.
   - "yerel": aynı tarayıcıdaki sekme ve pencereler arasında (localStorage + Web Locks)
   - "servis": e-posta servisi (Google Apps Script) üzerinden tüm kullanıcılar arasında
   Durum modeli iki tarafta da aynıdır (apps-script/RaporMail.gs › kilitAdim_). */
(function () {
  'use strict';
  const LS = DB.LS; const { esc, toast, icon } = UI;
  const K = {};
  const TAB = Math.random().toString(36).slice(2, 10);
  const BAYAT = 150000; // kalp atışı gelmeyen kilit/sıra kaydı düşer (arka plan sekmeleri dakikada bir uyanabilir)
  const DEF_REZ_DK = 3; // sıradaki kişiye ayrılan varsayılan süre (dakika)
  const rezDk = () => { const n = Number(LS.get('kilit.rezDk', DEF_REZ_DK)); return Number.isFinite(n) && n >= 1 && n <= 30 ? Math.round(n) : DEF_REZ_DK; };
  const rezMs = () => rezDk() * 60000;
  const SKEY = 'ip.kilit';
  const me = () => ({ tab: TAB, sicil: String(DB.ME.sicil || ''), ad: DB.ME.ad || 'Bir kullanıcı' });
  const key = (ds, id) => `${ds}:${id}`;
  const SUNUCU = window.KAYNAK && KAYNAK.kilit; // sunucu bağlıyken kilitler orada tutulur
  const mod = () => (SUNUCU || (LS.get('kilit.mod', 'yerel') === 'servis' && servisCfg().url) ? 'servis' : 'yerel');
  const servisCfg = () => LS.get('rapor.mail', { url: '', token: '' });

  /* ---------- Saf durum adımı (sunucudaki kopyasıyla aynı) ---------- */
  function adim(S, op, a, now) {
    S = S && S.l ? S : { l: {}, q: {} };
    const rez = Math.max(60000, Math.min(1800000, Number(a && a.rezMs) || DEF_REZ_DK * 60000));
    const promote = (k) => { const q = S.q[k] || []; delete S.l[k]; const nx = q.shift(); if (!q.length) delete S.q[k]; if (nx) S.l[k] = { tab: nx.tab, sicil: nx.sicil, ad: nx.ad, et: nx.et || '', since: now, ts: now, rez: true, until: now + rez }; };
    Object.keys(S.q).forEach((k) => { S.q[k] = S.q[k].filter((x) => now - x.ts < BAYAT); if (!S.q[k].length) delete S.q[k]; });
    Object.keys(S.l).forEach((k) => { const c = S.l[k]; if (c.rez ? c.until < now : now - c.ts > BAYAT) promote(k); });
    Object.keys(S.q).forEach((k) => { if (!S.l[k]) promote(k); });
    const m = a.me || {}; const k = a.key; let sonuc = { ok: true };
    const qOut = (kk) => { if (S.q[kk]) { S.q[kk] = S.q[kk].filter((x) => x.tab !== m.tab); if (!S.q[kk].length) delete S.q[kk]; } };
    if (op === 'al') {
      const c = S.l[k];
      if (!c || c.tab === m.tab) { S.l[k] = { tab: m.tab, sicil: m.sicil, ad: m.ad, et: a.et || '', since: c && c.tab === m.tab && !c.rez ? c.since : now, ts: now, rez: false }; qOut(k); }
      else sonuc = { ok: false };
    } else if (op === 'sira') {
      const q = S.q[k] || (S.q[k] = []); if (!q.some((x) => x.tab === m.tab)) q.push({ tab: m.tab, sicil: m.sicil, ad: m.ad, et: a.et || '', ts: now, at: now });
      if (!S.l[k]) promote(k);
    } else if (op === 'cik') { qOut(k); if (S.l[k] && S.l[k].rez && S.l[k].tab === m.tab) promote(k); }
    else if (op === 'birak') { if (S.l[k] && S.l[k].tab === m.tab) promote(k); }
    else if (op === 'hepsi') { Object.keys(S.q).forEach(qOut); Object.keys(S.l).forEach((kk) => { if (S.l[kk] && S.l[kk].tab === m.tab) promote(kk); }); }
    else if (op === 'nabiz') { Object.values(S.l).forEach((c) => { if (c.tab === m.tab && !c.rez) c.ts = now; }); Object.values(S.q).forEach((q) => q.forEach((x) => { if (x.tab === m.tab) x.ts = now; })); }
    return { S, sonuc };
  }
  K._adim = adim;

  /* ---------- Taşıma katmanı ---------- */
  let S = { l: {}, q: {} };
  const okuLS = () => { try { return JSON.parse(localStorage.getItem(SKEY) || 'null') || { l: {}, q: {} }; } catch (e) { return { l: {}, q: {} }; } };
  const kilitle = (fn) => (navigator.locks && navigator.locks.request ? navigator.locks.request('ip-kilit', fn) : Promise.resolve().then(fn));
  let servisHata = 0;
  async function servis(op, a) {
    if (SUNUCU) return KAYNAK.kilit(op, a);
    const c = servisCfg();
    const r = await fetch(c.url, { method: 'POST', body: JSON.stringify({ token: c.token || '', action: 'kilit', op, a }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', cache: 'no-store' });
    const j = await r.json(); if (!j || !j.ok) throw new Error((j && j.error) || 'Kilit servisi yanıt vermedi');
    return j;
  }
  async function calistir(op, a = {}) {
    a = { ...a, me: me(), rezMs: rezMs() };
    if (mod() === 'servis') {
      try { const j = await servis(op, a); servisHata = 0; S = j.S || { l: {}, q: {} }; isle(); return j.sonuc || { ok: true }; } catch (e) {
        if (!servisHata++) toast('Kilit servisine ulaşılamadı; kilitler şimdilik yalnızca bu bilgisayarda geçerli', { type: 'warn', ms: 6000 });
      }
    }
    return kilitle(() => { const r = adim(okuLS(), op, a, Date.now()); localStorage.setItem(SKEY, JSON.stringify(r.S)); S = r.S; isle(); return r.sonuc; });
  }

  /* ---------- Bu sekmenin tuttuğu kilitler, beklediği kayıtlar ---------- */
  const tutulan = new Map(); // key -> { el, ad }
  const bekleyen = new Map(); // key -> { ad, route, reopen, haber }
  const aktifEl = (h) => !h.el || h.el.isConnected;
  const kimde = (k) => { const c = S.l[k]; return c && c.tab !== TAB && (c.rez ? c.until >= Date.now() : Date.now() - c.ts < BAYAT) ? c : null; };
  const sira = (k) => (S.q[k] || []);
  const ben = (c) => c.sicil === String(DB.ME.sicil);
  const kimYazi = (c) => (ben(c) ? 'başka bir sekmeniz' : c.ad);
  const taraf = (c) => (ben(c) ? 'başka bir sekmede sizin tarafınızdan' : `<b>${esc(c.ad)}</b> tarafından`);
  const saat = (t) => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

  // Aynı sekmede aynı kayıt için birden çok tutamaç olabilir (kart düzenlenirken pencere açılması); sonuncusu bırakınca kilit açılır
  function handle(k, ad, el) {
    const set = tutulan.get(k) || new Set(); tutulan.set(k, set);
    const h = { key: k, el, ad, bind(e) { h.el = e; return h; }, birak() { const s = tutulan.get(k); if (!s || !s.delete(h)) return; if (!s.size) { tutulan.delete(k); calistir('birak', { key: k }); } } };
    set.add(h);
    return h;
  }

  // Kaydı düzenlemek için kilit al. Başkasındaysa bilgi verip sıraya girmeyi önerir; null döner.
  K.al = async (ds, id, { ad, el, reopen } = {}) => {
    const k = key(ds, id);
    const r = await calistir('al', { key: k, et: ad || String(id) });
    if (r.ok) { bekleyen.delete(k); ciz(); return handle(k, ad || String(id), el); }
    const c = S.l[k]; const q = sira(k); const benim = q.findIndex((x) => x.tab === TAB);
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-close>Salt Okunur Devam Et</button>${benim >= 0 ? `<button class="btn" data-cik>Sıradan Çık</button>` : `<button class="btn btn-primary" data-sira>${icon('clock', 'sm')}Sıraya Gir</button>`}`;
    const dk = rezDk();
    const m = UI.modal({ title: 'Kayıt Şu Anda Düzenleniyor', icon: 'lock', body: `<p style="margin-top:0"><b>${esc(ad || id)}</b> kaydı ${c && c.rez ? `sıradaki kişiye ayrıldı: <b>${esc(kimYazi(c))}</b> (en geç ${saat(c.until)})` : `${c ? taraf(c) : 'başka bir kullanıcı tarafından'} düzenleniyor${c ? ` (${saat(c.since)} itibarıyla)` : ''}`}.</p><p class="muted">Aynı anda iki kişinin düzenlemesi değişikliklerin birbirinin üzerine yazılmasına yol açar. Sıraya girerseniz kayıt boşaldığında size haber verilir ve kayıt ${dk} dakika boyunca sizin için ayrılır.</p>${q.length ? `<div class="kl-q"><b>Sırada bekleyenler</b><ol>${q.map((x) => `<li>${esc(x.tab === TAB ? 'Siz' : x.ad)}</li>`).join('')}</ol></div>` : ''}`, foot });
    const sb = foot.querySelector('[data-sira]');
    if (sb) sb.onclick = async () => {
      bekleyen.set(k, { ad: ad || String(id), route: location.hash, reopen, haber: false });
      try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* yok say */ }
      await calistir('sira', { key: k, et: ad || String(id) }); m.close();
      const n = sira(k).findIndex((x) => x.tab === TAB) + 1;
      if (!(S.l[k] && S.l[k].tab === TAB)) toast(`Sıraya girdiniz${n ? ` (${n}. sıradasınız)` : ''}. <b>${esc(ad || id)}</b> boşalınca size haber verilecek.`);
    };
    const cb = foot.querySelector('[data-cik]'); if (cb) cb.onclick = () => { K.cik(k); m.close(); };
    return null;
  };
  K.cik = (k) => { bekleyen.delete(k); calistir('cik', { key: k }); toast('Sıradan çıktınız'); ciz(); };

  // Pencere ile düzenlenen kayıtlar: kilidi al, pencereyi aç, pencere kapanınca kilidi bırak
  K.sar = async (ds, id, ad, ac) => {
    if (id == null || id === '') return ac();
    const once = new Set(document.querySelectorAll('.modal, .drawer'));
    const h = await K.al(ds, id, { ad, reopen: () => K.sar(ds, id, ad, ac) });
    if (!h) return null;
    const out = ac();
    const yeni = [...document.querySelectorAll('.modal, .drawer')].filter((x) => !once.has(x)).pop();
    if (yeni) h.bind(yeni); else h.birak();
    return out;
  };

  // Başkasının tuttuğu kayda doğrudan yazma girişimi (hızlı işlemler, toplu işlemler)
  let sonUyari = 0;
  K.engel = (ds, id) => {
    const c = kimde(key(ds, id)); if (!c) return false;
    if (Date.now() - sonUyari > 4000) { sonUyari = Date.now(); toast(`<b>${esc(c.et || id)}</b> şu anda ${taraf(c)} ${c.rez ? 'düzenlenmek üzere ayrıldı' : 'düzenleniyor'}; değişiklik uygulanmadı`, { type: 'warn', ms: 6000 }); }
    return true;
  };
  K.kimde = (ds, id) => kimde(key(ds, id));
  K.ciz = () => ciz();
  K.durum = () => JSON.parse(JSON.stringify(S));
  K.rezDk = rezDk;
  K.TAB = TAB;

  /* ---------- Durum değişince: haber ver, göstergeleri güncelle ---------- */
  const baslik0 = { t: null, iv: null };
  function baslikUyar(on) {
    if (on && !baslik0.iv) { baslik0.t = document.title; let f = false; baslik0.iv = setInterval(() => { f = !f; document.title = f ? '🔔 Kayıt müsait' : baslik0.t; }, 1200); }
    if (!on && baslik0.iv) { clearInterval(baslik0.iv); baslik0.iv = null; document.title = baslik0.t; }
  }
  function isle() {
    bekleyen.forEach((b, k) => {
      const c = S.l[k];
      if (c && c.tab === TAB && c.rez && !b.haber) {
        b.haber = true; baslikUyar(true);
        const kalanMs = Math.max(15000, (c.until || Date.now() + rezMs()) - Date.now());
        const dk = Math.max(1, Math.round(kalanMs / 60000));
        const ac = () => { baslikUyar(false); const git = b.route && location.hash !== b.route; if (git) location.hash = b.route; setTimeout(() => { if (b.reopen) b.reopen(); }, git ? 500 : 0); };
        toast(`${icon('bell', 'sm')} <b>${esc(b.ad)}</b> artık müsait. ${dk} dakika boyunca sizin için ayrıldı.`, { ms: kalanMs, action: 'Düzenlemeyi Aç', onAction: ac });
        try { if (window.Notification && Notification.permission === 'granted' && document.visibilityState !== 'visible') { const n = new Notification('İşleyiş Portal · Kayıt müsait', { body: `${b.ad} artık düzenlenebilir (${dk} dakika sizin için ayrıldı).`, tag: 'kilit-' + k }); n.onclick = () => { window.focus(); ac(); n.close(); }; } } catch (e) { /* yok say */ }
      }
      // ayrılan süre doldu ya da sıradan çıkarıldı: artık beklemiyoruz
      if (!(c && c.tab === TAB) && !sira(k).some((x) => x.tab === TAB)) { if (b.haber) toast(`<b>${esc(b.ad)}</b> için ayrılan süre doldu, kayıt sıradakine geçti`, { type: 'warn', ms: 6000 }); bekleyen.delete(k); }
    });
    if (![...bekleyen.keys()].some((k) => S.l[k] && S.l[k].tab === TAB && S.l[k].rez)) baslikUyar(false);
    ciz();
  }
  function ciz() {
    document.querySelectorAll('[data-kl-info]').forEach((e) => {
      const k = e.dataset.klInfo; const c = S.l[k]; const q = sira(k).filter((x) => x.tab !== TAB);
      let h = '';
      if (c && c.tab === TAB && !c.rez && tutulan.has(k)) h = q.length ? `${icon('lock', 'sm')} Kayıt sizde kilitli · sırada ${q.length} kişi bekliyor` : `${icon('lock', 'sm')} Kayıt sizde kilitli`;
      else if (kimde(k)) { const x = kimde(k); h = `${icon('lock', 'sm')} ${ben(x) ? (x.rez ? 'Başka bir sekmenize ayrıldı' : 'Başka bir sekmede siz düzenliyorsunuz') : `${esc(x.ad)} ${x.rez ? 'için ayrıldı' : 'düzenliyor'}`}${sira(k).some((y) => y.tab === TAB) ? ' · siz sıradasınız' : ''}`; }
      e.innerHTML = h; e.classList.toggle('on', !!h); e.classList.toggle('warn', !!h && !(c && c.tab === TAB));
    });
    let pill = document.querySelector('.kl-pill');
    const bek = [...bekleyen.entries()];
    if (!bek.length) { if (pill) pill.remove(); return; }
    if (!pill) { pill = document.createElement('button'); pill.className = 'kl-pill'; document.body.appendChild(pill); pill.onclick = siraPenceresi; }
    pill.innerHTML = `${icon('clock', 'sm')} Sırada ${bek.length} kayıt`;
  }
  function siraPenceresi() {
    const bek = [...bekleyen.entries()];
    const body = `<div class="kl-list">${bek.map(([k, b]) => { const c = S.l[k]; const n = sira(k).findIndex((x) => x.tab === TAB) + 1; return `<div class="kl-row"><div><b>${esc(b.ad)}</b><small class="muted">${c && c.tab === TAB && c.rez ? 'Size ayrıldı, şimdi açabilirsiniz' : `${n ? `${n}. sıradasınız` : 'Sırada'}${c ? ` · ${ben(c) ? 'başka bir sekmeniz' : esc(c.ad)} düzenliyor` : ''}`}</small></div><span class="row" style="gap:6px">${c && c.tab === TAB && c.rez ? `<button class="btn btn-sm btn-primary" data-kac="${esc(k)}">Aç</button>` : ''}<button class="btn btn-sm" data-kcik="${esc(k)}">Sıradan Çık</button></span></div>`; }).join('') || '<p class="muted">Sırada beklediğiniz kayıt yok.</p>'}</div>`;
    const m = UI.modal({ title: 'Düzenleme Sırası', icon: 'clock', body });
    m.el.addEventListener('click', (e) => {
      const c = e.target.closest('[data-kcik]'); if (c) { K.cik(c.dataset.kcik); m.close(); return; }
      const a = e.target.closest('[data-kac]'); if (a) { const b = bekleyen.get(a.dataset.kac); m.close(); if (b) { baslikUyar(false); if (b.route && location.hash !== b.route) { location.hash = b.route; setTimeout(() => b.reopen && b.reopen(), 500); } else if (b.reopen) b.reopen(); } }
    });
  }

  /* ---------- Döngüler ---------- */
  setInterval(() => { tutulan.forEach((s) => [...s].forEach((h) => { if (!aktifEl(h)) h.birak(); })); }, 1000);
  // Kilit tutan veya sırada bekleyen sekme 10 sn'de bir haber verir; boştaki sekme servisi yalnızca görünürken ve dakikada bir yoklar
  let bosTur = 0; setInterval(() => { if (tutulan.size || bekleyen.size) { bosTur = 0; calistir('nabiz'); } else if (mod() === 'servis' && document.visibilityState === 'visible' && ++bosTur >= 6) { bosTur = 0; calistir('nabiz'); } }, 10000);
  window.addEventListener('storage', (e) => { if (e.key === SKEY && mod() === 'yerel') { S = okuLS(); isle(); } });
  window.addEventListener('pagehide', () => {
    if (!tutulan.size && !bekleyen.size) return;
    const a = { me: me(), rezMs: rezMs() };
    try { const r = adim(okuLS(), 'hepsi', a, Date.now()); localStorage.setItem(SKEY, JSON.stringify(r.S)); } catch (e) { /* yok say */ }
    if (mod() === 'servis' && navigator.sendBeacon) { const c = servisCfg(); try { navigator.sendBeacon(c.url, new Blob([JSON.stringify({ token: c.token || '', action: 'kilit', op: 'hepsi', a })], { type: 'text/plain;charset=utf-8' })); } catch (e) { /* yok say */ } }
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (tutulan.size || bekleyen.size || mod() === 'servis')) calistir('nabiz'); });
  S = okuLS();
  window.KILIT = K;
})();
