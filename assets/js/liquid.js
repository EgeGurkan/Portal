/* =========================================================
   Sıvı cam seçim merceği (Liquid Glass): yan yana (sekme, görünüm, çip) ve alt alta (menü)
   seçimlerde vurgu, eski seçimden yenisine yaylı bir hareketle kayar; hareket ederken hıza göre
   esner, berrak cama dönüşüp altındaki yazıları büker, durunca düz bir hap olarak oturur.
   Seçim değişince DOM yeniden çizilse bile mercek kaldığı yerden yeni seçime gider.
   ========================================================= */
(function () {
  const RM = window.AZ_HAREKET;
  // [kap seçici, seçili öğe seçici, ton, sayfaya bağlı mı (anahtar rotayı içerir)]
  const G = [
    ['#nav', '.nav-leaf.active, .nav-item.active', 'nav', false],
    ['#navFoot', '.nav-item.active', 'nav', false],
    ['.btn-group', 'button.on', 'glass', true],
    ['.seg', 'label:has(> input:checked)', 'glass', true],
    ['.tabs', 'button.on', 'glass', true],
    // Görünüm sekmeleri ve durum çiplerinde kenarlıklı öğeler var: mercek yerine yumuşak geçiş (liquid.css)
    ['.gt-who', '.gt-pp.on', 'ink', true],
    ['.scope-seg', 'label:has(> input:checked)', 'glass', true],
  ];
  const ALL = G.map((g) => g[0]).join(',');
  const FADE = [['.view-tabs', '.vtab.on'], ['.chips', '.chip.on']];
  const F = new Map();
  const S = new Map(); // anahtar → { lens, cur, vel, tgt, raf, host }
  const K0 = 430; // yay: sertlik ve sönüm (hafif taşma)
  const path = () => (location.hash || '#/').split('?')[0];
  if (/Chrome\//.test(navigator.userAgent) && !/Edg\/|OPR\//.test(navigator.userAgent) || /Edg\//.test(navigator.userAgent)) document.documentElement.classList.add('lg-refract');

  // Kırılma filtresi (yalnızca Chromium'da backdrop-filter ile kullanılır)
  function svg() {
    if (document.getElementById('lg-svg')) return;
    const d = document.createElement('div'); d.id = 'lg-svg'; d.setAttribute('aria-hidden', 'true');
    d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    d.innerHTML = '<svg width="0" height="0"><filter id="lg-refract" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.018" numOctaves="1" seed="4" result="n"/><feGaussianBlur in="n" stdDeviation="1.6" result="nb"/><feDisplacementMap in="SourceGraphic" in2="nb" scale="14" xChannelSelector="R" yChannelSelector="G"/></filter></svg>';
    document.body.appendChild(d);
  }

  function rectIn(host, el) {
    const c = host.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - c.left - host.clientLeft + host.scrollLeft, y: r.top - c.top - host.clientTop + host.scrollTop, w: r.width, h: r.height };
  }
  function paint(s) {
    const { x, y, w, h } = s.cur; const v = s.vel;
    const sp = Math.hypot(v.x, v.y); const horiz = Math.abs(v.x) >= Math.abs(v.y);
    const st = Math.min(0.22, sp / 5200); // hıza göre esneme
    const sx = horiz ? 1 + st : 1 - st * 0.45, sy = horiz ? 1 - st * 0.45 : 1 + st;
    s.lens.style.width = `${Math.max(0, w)}px`; s.lens.style.height = `${Math.max(0, h)}px`;
    s.lens.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
  }
  function animate(s) {
    const hizli = s.lens.classList.contains('lg-nav'); const K = hizli ? 1500 : K0, D = 2 * Math.sqrt(K) * (hizli ? 0.86 : 0.66); // menüde seçim beklemeden yerine oturur
    cancelAnimationFrame(s.raf); let t0 = performance.now();
    s.lens.classList.add('lg-moving'); if (s.host) s.host.setAttribute('data-glass-moving', '');
    const step = (t) => {
      // gerçek geçen süre küçük adımlarla işlenir: yavaş karelerde de hareket aynı sürede biter
      let left = Math.min(0.12, Math.max(0.001, (t - t0) / 1000)); t0 = t; let busy = false;
      while (left > 0) {
        const dt = Math.min(0.008, left); left -= dt;
        ['x', 'y', 'w', 'h'].forEach((k) => {
          const vk = k === 'w' ? 'vw' : k === 'h' ? 'vh' : k;
          const a = -K * (s.cur[k] - s.tgt[k]) - D * (s.vel[vk] || 0);
          s.vel[vk] = (s.vel[vk] || 0) + a * dt; s.cur[k] += s.vel[vk] * dt;
        });
      }
      ['x', 'y', 'w', 'h'].forEach((k) => { const vk = k === 'w' ? 'vw' : k === 'h' ? 'vh' : k; if (Math.abs(s.cur[k] - s.tgt[k]) > 0.3 || Math.abs(s.vel[vk]) > 6) busy = true; });
      if (!busy) { s.cur = { ...s.tgt }; s.vel = { x: 0, y: 0, vw: 0, vh: 0 }; paint(s); s.lens.classList.remove('lg-moving'); if (s.host) s.host.removeAttribute('data-glass-moving'); return; }
      paint(s); s.raf = requestAnimationFrame(step);
    };
    s.raf = requestAnimationFrame(step);
  }

  function syncGroup(host, on, tone, key) {
    let lens = host.querySelector(':scope > .lg-lens');
    const act = [...host.querySelectorAll(on)].find((el) => el.parentElement.closest(ALL) === host);
    host.querySelectorAll('.lg-sel').forEach((x) => { if (x !== act) x.classList.remove('lg-sel'); });
    const vis = act && act.offsetParent !== null && act.getClientRects().length;
    let s = S.get(key);
    if (!vis) { if (lens) lens.style.opacity = '0'; return; }
    if (!lens) {
      lens = document.createElement('span'); lens.className = `lg-lens lg-${tone}`; lens.setAttribute('aria-hidden', 'true');
      host.insertBefore(lens, host.firstChild);
    }
    lens.style.opacity = '';
    if (!host.classList.contains('lg-host')) host.classList.add('lg-host');
    if (!act.classList.contains('lg-sel')) act.classList.add('lg-sel');
    const tgt = rectIn(host, act);
    if (!s) { s = { cur: { ...tgt }, vel: { x: 0, y: 0, vw: 0, vh: 0 }, tgt, lens, host }; S.set(key, s); paint(s); return; }
    const moved = Math.abs(s.tgt.x - tgt.x) > 0.5 || Math.abs(s.tgt.y - tgt.y) > 0.5 || Math.abs(s.tgt.w - tgt.w) > 0.5 || Math.abs(s.tgt.h - tgt.h) > 0.5;
    const boyut = Math.abs(s.tgt.x - tgt.x) <= 0.5 && Math.abs(s.tgt.y - tgt.y) <= 0.5; const kayiyor = s.lens.classList.contains('lg-moving');
    const fresh = s.lens !== lens; s.lens = lens; s.host = host; s.tgt = tgt;
    if (RM.matches) { s.cur = { ...tgt }; paint(s); return; }
    if (fresh && !moved) { paint(s); return; }
    // Menü genişler veya daralırken seçim düğmenin boyutunu aynı anda izler (yarım kalmaz)
    const en = host.clientWidth; const enDegisti = s.en !== undefined && Math.abs(s.en - en) > 0.5; s.en = en;
    if (tone === 'nav' && (enDegisti || (moved && boyut && !kayiyor))) { cancelAnimationFrame(s.raf); lens.classList.remove('lg-moving'); host.removeAttribute('data-glass-moving'); s.cur = { ...tgt }; s.vel = { x: 0, y: 0, vw: 0, vh: 0 }; paint(s); return; }
    // yalnızca boyut değiştiyse (ör. pencere genişliği) atlamadan yerleş
    if (!moved) { if (!s.raf || s.lens.classList.contains('lg-moving') === false) paint(s); return; }
    // çok uzak sıçramalarda (ör. menü baştan çizildi) sınırla: en fazla 600 px'ten gelir
    const dist = Math.hypot(s.cur.x - tgt.x, s.cur.y - tgt.y); const enCok = tone === 'nav' ? 220 : 600; if (dist > enCok) { const f = enCok / dist; s.cur.x = tgt.x + (s.cur.x - tgt.x) * f; s.cur.y = tgt.y + (s.cur.y - tgt.y) * f; }
    animate(s);
  }

  let queued = false;
  function sync() {
    queued = false;
    const seen = new Set();
    G.forEach(([sel, on, tone, paged]) => {
      document.querySelectorAll(sel).forEach((host, i) => {
        if (host.closest('.lg-off')) return;
        const key = `${paged ? path() : ''}|${sel}|${host.id || i}`; seen.add(key);
        try { syncGroup(host, on, tone, key); } catch (_) { /* tek grup hatası diğerlerini durdurmaz */ }
      });
    });
    // Kenarlıklı seçimler (görünüm sekmeleri, durum çipleri): eski seçim yerinde söner, yenisi belirir
    FADE.forEach(([sel, on]) => {
      document.querySelectorAll(sel).forEach((host, i) => {
        const key = `${path()}|${sel}|${i}`; const act = host.querySelector(on); const prev = F.get(key);
        const id = act ? `${Object.entries(act.dataset).join(';')}|${act.textContent.replace(/\d+/g, '').trim()}` : '';
        const r = act ? rectIn(host, act) : null;
        if (prev && prev.id !== id && !RM.matches) {
          if (act) { act.classList.remove('lg-fadein'); void act.offsetWidth; act.classList.add('lg-fadein'); setTimeout(() => act.classList.remove('lg-fadein'), 420); }
          if (prev.r) { const g = document.createElement('span'); g.className = `lg-ghost ${sel === '.chips' ? 'solid' : ''}`; g.setAttribute('aria-hidden', 'true'); Object.assign(g.style, { left: `${prev.r.x}px`, top: `${prev.r.y}px`, width: `${prev.r.w}px`, height: `${prev.r.h}px` }); if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; host.appendChild(g); setTimeout(() => g.remove(), 420); }
        }
        F.set(key, { id, r });
      });
    });
    // sayfadan kalkan grupların kaydı silinir (menü dışındakiler)

    S.forEach((s, k) => { if (!seen.has(k) && !s.host?.isConnected && k.startsWith('#')) S.delete(k); });
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(sync); } };
  function start() {
    svg(); sync();
    new MutationObserver((ms) => { if (ms.some((m) => !(m.target.classList && (m.target.classList.contains('lg-lens') || m.target.classList.contains('lg-ghost') || m.target.classList.contains('lg-fadein'))))) queue(); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-selected'] });
    document.addEventListener('change', queue, true);
    document.addEventListener('click', () => setTimeout(queue, 0), true);
    window.addEventListener('resize', queue);
    // Menü genişliği animasyonla değişir: her adımda seçim ve vurgu yeniden ölçülür
    if (window.ResizeObserver) { const ro = new ResizeObserver((es) => { sync(); es.forEach((x) => window.HAREKET && HAREKET.vurguYenile && HAREKET.vurguYenile(x.target)); }); const izle = new WeakSet(); const bak = () => ['nav', 'navFoot'].forEach((id) => { const n = document.getElementById(id); if (n && !izle.has(n)) { izle.add(n); ro.observe(n); } }); bak(); const olc = () => { sync(); if (window.HAREKET && HAREKET.vurguYenile) ['nav', 'navFoot'].forEach((id) => { const n = document.getElementById(id); if (n) HAREKET.vurguYenile(n); }); }; document.addEventListener('transitionend', (e) => { if (e.target.id === 'app') olc(); }); document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.sidebar')) [90, 180, 300, 480].forEach((ms) => setTimeout(olc, ms)); }, true); new MutationObserver(bak).observe(document.body, { childList: true }); }
    // basılı tutunca cam büyür ve berraklaşır
    document.addEventListener('pointerdown', (e) => { const h = e.target.closest('.lg-host'); const l = h && h.querySelector(':scope > .lg-lens'); if (!l) return; l.classList.add('lg-press'); const off = () => { l.classList.remove('lg-press'); document.removeEventListener('pointerup', off, true); document.removeEventListener('pointercancel', off, true); }; document.addEventListener('pointerup', off, true); document.addEventListener('pointercancel', off, true); }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.LIQUID = { sync: queue };
})();
