/* =========================================================
   Hareket katmanı: menü üzerinde kayan vurgu, dar menüde başlık önizlemesi, düğme mikro hareketleri,
   Asistan ve Notlar pencerelerinin damla gibi açılıp kapanması.
   İşlevlere dokunmaz; "hareketi azalt" ayarı açıksa yalnızca önizleme çalışır.
   ========================================================= */
(function () {
  'use strict';
  const RM = window.AZ_HAREKET;
  const HOVER = window.matchMedia ? matchMedia('(hover: hover) and (pointer: fine)') : { matches: true };
  const { icon, esc } = UI; const H = window.HAREKET = {};
  const dar = () => { const a = document.getElementById('app'); return !!a && a.classList.contains('collapsed') && innerWidth > 900; };

  /* ---------------- Menüde kayan vurgu ---------------- */
  const OGE = '.nav-item, .nav-leaf, .nav-group-title';
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch' || !e.target.closest) return; const it = e.target.closest(OGE); const host = it && it.closest('#nav, #navFoot'); if (!host) return;
    let v = host.querySelector(':scope > .nav-hv'); const yeni = !v;
    if (yeni) { v = document.createElement('span'); v.className = 'nav-hv'; v.setAttribute('aria-hidden', 'true'); host.insertBefore(v, host.firstChild); }
    const c = host.getBoundingClientRect(), r = it.getBoundingClientRect(); if (yeni || !v.classList.contains('on')) v.style.transition = 'opacity .18s';
    v.style.transform = `translate3d(${r.left - c.left - host.clientLeft + host.scrollLeft}px, ${r.top - c.top - host.clientTop + host.scrollTop}px, 0)`; v.style.width = `${r.width}px`; v.style.height = `${r.height}px`;
    if (v.style.transition) { void v.offsetWidth; v.style.transition = ''; } v.classList.add('on'); v._it = it;
  });
  // Menü genişleyip daralırken vurgu, üzerinde durduğu düğmeyle birlikte boyut değiştirir
  H.vurguYenile = (host) => { const v = host.querySelector(':scope > .nav-hv'); if (!v || !v._it) return; if (!v._it.isConnected) { v.classList.remove('on'); return; } const c = host.getBoundingClientRect(), r = v._it.getBoundingClientRect(); v.style.transition = 'none'; v.style.transform = `translate3d(${r.left - c.left - host.clientLeft + host.scrollLeft}px, ${r.top - c.top - host.clientTop + host.scrollTop}px, 0)`; v.style.width = `${r.width}px`; v.style.height = `${r.height}px`; void v.offsetWidth; v.style.transition = ''; };
  document.addEventListener('pointerout', (e) => { const host = e.target.closest && e.target.closest('#nav, #navFoot'); if (!host || (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(OGE) && host.contains(e.relatedTarget))) return; const v = host.querySelector(':scope > .nav-hv'); if (v) v.classList.remove('on'); });

  /* ---------------- Dar menü: başlık önizlemesi ---------------- */
  let on = null, onEl = null, ac = 0, kap = 0;
  const kapat = () => { clearTimeout(ac); clearTimeout(kap); if (!on) return; const x = on; on = null; if (onEl) { onEl.removeAttribute('data-onizle'); onEl = null; } x.classList.add('git'); setTimeout(() => x.remove(), RM.matches ? 0 : 150); };
  H.onizlemeKapat = kapat;
  function goster(it) {
    if (onEl === it && on) return; const tasi = !!on; if (on) { on.remove(); on = null; if (onEl) onEl.removeAttribute('data-onizle'); }
    const p = document.createElement('div'); p.className = `rail-pop${tasi ? ' tasi' : ''}`; const m = it.dataset.mod && PAGES.MODULES.find((x) => x.id === it.dataset.mod);
    const etiket = (it.querySelector('.label') || {}).textContent || ''; const nb = it.querySelector('.nb, .cnt');
    if (m) {
      const rp = (location.hash || '#/').split('?')[0]; const href = (l) => l.href || `#/m/${m.id}/${l.id}`; const sayi = APP.navSayi ? APP.navSayi() : {};
      const yaprak = (l) => { const n = sayi[`${m.id}/${l.id}`]; return `<a class="nav-leaf ${rp === href(l) ? 'active' : ''}" href="${href(l)}"><span class="nl">${esc(l.label)}</span>${n && n[0] ? `<span class="nb ${n[1]}">${n[0]}</span>` : ''}</a>`; };
      const gor = (l) => !l.yonetici || APP.isYonetici(); const ust = m.tree.filter((n) => !n.group && gor(n)); const gr = m.tree.filter((n) => n.group && n.items.some(gor));
      p.classList.add('buyuk'); if (gr.length > 5) p.classList.add('cift');
      p.innerHTML = `<header>${icon(m.icon)}<div><b>${esc(m.label)}</b><small>${esc(m.desc || '')}</small></div></header><div class="rail-ic">${ust.length ? `<div class="rail-gr">${ust.map(yaprak).join('')}</div>` : ''}${gr.map((n) => `<div class="rail-gr"><div class="rail-gb">${icon(n.icon || 'layers', 'sm')}${esc(n.group)}</div>${n.items.filter(gor).map(yaprak).join('')}</div>`).join('')}</div>`;
    } else p.innerHTML = `<span>${esc(etiket.trim() || it.title || '')}</span>${nb ? `<span class="nb ${nb.classList.contains('danger') || nb.classList.contains('cnt') ? 'danger' : nb.classList.contains('warn') ? 'warn' : ''}">${esc(nb.textContent)}</span>` : ''}`;
    p.setAttribute('role', m ? 'menu' : 'tooltip'); document.body.appendChild(p); on = p; onEl = it; it.setAttribute('data-onizle', ''); if (it.title) { it.dataset.t = it.title; it.removeAttribute('title'); }
    const r = it.getBoundingClientRect(); const sb = document.getElementById('sidebar').getBoundingClientRect(); p.style.left = `${sb.left + 82}px`; // dar menü genişliği (72) + boşluk
    const h = p.offsetHeight; const y = m ? Math.max(12, Math.min(r.top - 14, innerHeight - h - 12)) : r.top + r.height / 2 - h / 2; p.style.top = `${y}px`; p.style.setProperty('--ok', `${r.top + r.height / 2 - y}px`);
    p.addEventListener('pointerenter', () => clearTimeout(kap)); p.addEventListener('pointerleave', birazdan); p.addEventListener('click', (e) => { if (e.target.closest('a')) kapat(); });
    p.addEventListener('wheel', (e) => { const b = p.querySelector('.rail-ic'); if (!b || b.scrollHeight <= b.clientHeight) e.preventDefault(); }, { passive: false });
  }
  const birazdan = () => { clearTimeout(ac); clearTimeout(kap); kap = setTimeout(kapat, 160); };
  document.addEventListener('pointerover', (e) => { if (e.pointerType === 'touch' || !dar() || !e.target.closest || document.querySelector('.overlay')) return; const it = e.target.closest('.sidebar .nav-item'); if (!it) return; clearTimeout(kap); clearTimeout(ac); if (onEl === it) return; ac = setTimeout(() => it.isConnected && dar() && goster(it), on ? 0 : 45); });
  document.addEventListener('pointerout', (e) => { if (!e.target.closest || !e.target.closest('.sidebar .nav-item')) return; const t = e.relatedTarget; if (t && t.closest && t.closest('.rail-pop')) { clearTimeout(ac); clearTimeout(kap); return; } if (!(t && t.closest && t.closest('.sidebar .nav-item'))) birazdan(); });
  document.addEventListener('focusin', (e) => { if (!dar()) return; const it = e.target.closest && e.target.closest('.sidebar .nav-item'); if (it && it.matches(':focus-visible')) goster(it); else if (on && !(e.target.closest && e.target.closest('.rail-pop'))) kapat(); });
  document.addEventListener('keydown', (e) => { if (!on) return; if (e.key === 'Escape') { kapat(); return; } if (e.key === 'ArrowRight' && document.activeElement === onEl) { const a = on.querySelector('a'); if (a) { e.preventDefault(); a.focus(); } } if (e.key === 'ArrowLeft' && on.contains(document.activeElement)) { e.preventDefault(); onEl.focus(); } if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && on.contains(document.activeElement)) { e.preventDefault(); const l = [...on.querySelectorAll('a')]; l[(l.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus(); } });
  document.addEventListener('click', (e) => { if (on && !(e.target.closest && e.target.closest('.rail-pop'))) kapat(); }, true);
  window.addEventListener('hashchange', kapat); window.addEventListener('resize', kapat);

  /* ---------------- Menüde ok tuşlarıyla gezinme ----------------
     Menüde bir başlık seçiliyken yukarı / aşağı, Home / End; arama kutusunda aşağı ok ilk başlığa iner. */
  const menuKim = (it) => it.getAttribute('href') || it.dataset.mod || it.id || it.textContent.replace(/\d+/g, '').trim();
  document.addEventListener('keydown', (e) => {
    const a = document.activeElement; const sb = a && a.closest && a.closest('.sidebar'); if (!sb || e.ctrlKey || e.altKey || e.metaKey) return; const ara = a.matches('input'); if (!ara && !a.matches(OGE)) return;
    if (!ara && (e.key === 'Enter' || e.key === ' ')) { const k = menuKim(a); setTimeout(() => { if (document.activeElement !== document.body) return; const y = [...document.querySelectorAll('.sidebar .nav-item, .sidebar .nav-leaf, .sidebar .nav-group-title')].find((x) => menuKim(x) === k); if (y) y.focus({ preventScroll: true }); }, 80); return; } // menü yeniden çizilince seçim kaybolmasın
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) || (ara && e.key !== 'ArrowDown')) return;
    const l = [...sb.querySelectorAll('.nav-item, .nav-leaf, .nav-group-title')].filter((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden'); if (!l.length) return; e.preventDefault();
    const i = l.indexOf(a); const y = l[ara || e.key === 'Home' ? 0 : e.key === 'End' ? l.length - 1 : Math.max(0, Math.min(l.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]; y.focus(); y.scrollIntoView({ block: 'nearest' });
  });

  /* ---------------- Cam üzerinde ışık: imleci izleyen parıltı ---------------- */
  if (HOVER.matches) {
    let raf = 0, son = null;
    document.addEventListener('pointermove', (e) => { son = e; if (raf) return; raf = requestAnimationFrame(() => { raf = 0; const t = son.target.closest && son.target.closest('.card.kpi, .btn, .quick a, .rail-pop, .nav-hv, .foto, .gr-btn'); if (!t) return; const r = t.getBoundingClientRect(); t.style.setProperty('--mx', `${(son.clientX - r.left).toFixed(0)}px`); t.style.setProperty('--my', `${(son.clientY - r.top).toFixed(0)}px`); }); }, { passive: true });
  }

  /* ---------------- Düğme mikro hareketleri ---------------- */
  const oynat = (el, kf, o) => { if (!RM.matches && el && el.animate) return el.animate(kf, o); return null; };
  const YAY = 'cubic-bezier(.34, 1.56, .64, 1)';
  document.addEventListener('click', (e) => {
    if (RM.matches || !e.target.closest) return; const b = e.target.closest('.btn, .icon-btn, .nt-star, .as-fab'); if (!b) return; const s = b.querySelector('svg'); if (!s) return; const c = s.classList;
    // Gönder: kâğıt uçak uçup gider, yenisi gelir
    if (c.contains('i-send')) oynat(s, [{ transform: 'none', opacity: 1 }, { transform: 'translate(4px, -4px) rotate(8deg)', opacity: 1, offset: 0.18 }, { transform: 'translate(30px, -26px) rotate(18deg) scale(.6)', opacity: 0, offset: 0.5 }, { transform: 'translate(-20px, 16px) scale(.6)', opacity: 0, offset: 0.52 }, { transform: 'none', opacity: 1 }], { duration: 820, easing: 'cubic-bezier(.4, 0, .2, 1)' });
    // İndir: ok iner, halka dolar, onay işareti çizilir
    else if (c.contains('i-download') && !b.dataset.ind) {
      b.dataset.ind = '1'; const once = s.innerHTML; s.innerHTML = '<circle class="bt-halka" cx="12" cy="12" r="9" pathLength="100"/>'; setTimeout(() => { if (s.isConnected) s.innerHTML = '<circle cx="12" cy="12" r="9" opacity=".35"/><path class="bt-tik" pathLength="100" d="m8 12.500 2.700 2.700L16 9.500"/>'; }, 620); setTimeout(() => { if (s.isConnected) { s.innerHTML = once; oynat(s, [{ transform: 'translateY(-5px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: YAY }); } delete b.dataset.ind; }, 1700);
    }
    // Yıldız: seçilince dönerek büyür, çevresine kıvılcım saçar
    else if (c.contains('i-star')) { const ac0 = b.classList.contains('on') || b.getAttribute('aria-pressed') === 'true'; requestAnimationFrame(() => { const sec = !ac0 && b.isConnected; oynat(s, [{ transform: 'scale(.5) rotate(-50deg)' }, { transform: 'none' }], { duration: 480, easing: YAY }); if (sec) kivilcim(b); }); }
    else if (c.contains('i-refresh')) oynat(s, [{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 700, easing: 'cubic-bezier(.3, .8, .3, 1)' });
    else if (c.contains('i-check') || c.contains('i-save')) oynat(s, [{ transform: 'scale(.4)' }, { transform: 'none' }], { duration: 420, easing: YAY });
    else if (c.contains('i-copy')) oynat(s, [{ transform: 'none' }, { transform: 'translate(-2px, -2px) scale(1.15)' }, { transform: 'none' }], { duration: 340, easing: YAY });
  }, true);
  function kivilcim(b) {
    const r = b.getBoundingClientRect(); if (!r.width) return; const k = document.createElement('div'); k.className = 'kivilcim'; k.setAttribute('aria-hidden', 'true'); k.style.left = `${r.left + r.width / 2}px`; k.style.top = `${r.top + r.height / 2}px`; document.body.appendChild(k);
    for (let i = 0; i < 7; i++) { const d = document.createElement('i'); k.appendChild(d); const a = (i / 7) * Math.PI * 2 - 0.4; oynat(d, [{ transform: 'translate(-50%, -50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * 24}px), calc(-50% + ${Math.sin(a) * 24}px)) scale(0)`, opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.1, .8, .3, 1)', fill: 'forwards' }); }
    setTimeout(() => k.remove(), 560);
  }
  // Sayaç rozetleri: değer değişince yeni sayı aşağıdan yuvarlanır
  const say = new Map(); let sayT = 0;
  const rozetler = () => { sayT = 0; document.querySelectorAll('#nav .nav-item[href] .nb, #nav .nav-leaf .nb, #notifBtn .dot-badge').forEach((n) => { const a = n.closest('a, button'); const k = a.id || a.getAttribute('href'); const v = n.textContent; const o = say.get(k); say.set(k, v); if (o !== undefined && o !== v) oynat(n, [{ transform: `translateY(${Number(v) > Number(o) ? 9 : -9}px) scale(.7)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: YAY }); }); };
  new MutationObserver(() => { if (!sayT) sayT = setTimeout(rozetler, 60); }).observe(document.documentElement, { childList: true, subtree: true });

  /* ---------------- Basılı tutarak onay (silme pencereleri) ----------------
     Fare veya parmakla basılı tutulunca düğmenin içi aşağıdan yukarı sıvı gibi dolar; dolunca damlalara ayrılıp işlem yapılır.
     Erken bırakılırsa sıvı çalkalanarak geri iner. Klavye (Enter / Boşluk) hemen onaylar. Animasyonlar azaltıldıysa düz dolum gösterilir. */
  H.basiliTut = (b, tamam) => {
    const SURE = 650; let t = 0, bas = 0, tutuyor = false, bitti = false, raf = 0, son = 0, faz = 0, dolu = 0, hiz = 0, es = 0, eh = 0;
    b.classList.add('tut'); b.innerHTML = `<span class="tut-y">${b.innerHTML}</span>`; const cv = document.createElement('canvas'); cv.className = 'tut-s'; cv.setAttribute('aria-hidden', 'true'); b.prepend(cv); const g = cv.getContext('2d');
    const ipucu = () => { const x = b.previousElementSibling; return x && x.classList.contains('tut-ipucu') ? x : null; }; let it = 0;
    const ipucuYaz = (m, ms, sars) => { const x = ipucu(); if (!x) return; if (!x.dataset.ilk) x.dataset.ilk = x.textContent; clearTimeout(it); x.textContent = m || x.dataset.ilk; if (sars) oynat(x, [{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-2px)' }, { transform: 'none' }], { duration: 360, easing: 'ease-out' }); if (ms) it = setTimeout(() => { if (x.isConnected) x.textContent = x.dataset.ilk; }, ms); };
    const kap = (x, w, h) => { x.beginPath(); if (x.roundRect) x.roundRect(0, 0, w, h, h / 2); else { x.arc(h / 2, h / 2, h / 2, Math.PI / 2, Math.PI * 1.5); x.arc(w - h / 2, h / 2, h / 2, -Math.PI / 2, Math.PI / 2); x.closePath(); } };
    function ciz() {
      const w = b.offsetWidth, h = b.offsetHeight, o = Math.min(3, window.devicePixelRatio || 1); const W = Math.round(w * o), Hh = Math.round(h * o); if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; }
      g.setTransform(o, 0, 0, o, 0, 0); g.clearRect(0, 0, w, h); if (dolu < 0.004) return;
      g.save(); kap(g, w, h); g.clip(); const duz = RM.matches; const A = duz ? 0 : 1.4 + 3 * (1 - Math.abs(dolu * 2 - 1)) + Math.min(3, Math.abs(hiz) * 0.5); const k = (Math.PI * 2) / Math.max(44, w * 0.62); const y0 = h + A - Math.min(1, dolu) * (h + A * 2.6);
      const yuzey = (f, dy) => { g.beginPath(); g.moveTo(-1, h + 1); for (let x = -1; x <= w + 2; x += 2) g.lineTo(x, y0 + dy + Math.sin(x * k + f) * A + Math.sin(x * k * 2.3 - f * 0.8) * A * 0.32); };
      const boya = (f, dy, r) => { yuzey(f, dy); g.lineTo(w + 1, h + 1); g.closePath(); g.fillStyle = r; g.fill(); };
      const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#8f1220'); d.addColorStop(1, '#5a0711');
      if (!duz) boya(-faz * 0.75 + 2.1, -2.6, 'rgba(98, 6, 18, .42)'); boya(faz, 0, d);
      if (!duz) {
        yuzey(faz, 0.4); g.strokeStyle = 'rgba(255, 255, 255, .42)'; g.lineWidth = 1.1; g.stroke(); // yüzey ışığı
        for (let i = 0; i < 6; i++) { const u = (faz * 0.11 * (1 + (i % 3) * 0.35) + i * 0.37) % 1; const yy = h - u * (h - y0) * 0.95; if (yy < y0 + 3) continue; g.beginPath(); g.arc(w * (0.1 + 0.16 * i) + Math.sin(faz * 0.6 + i * 2) * 2.4, yy, 1 + (i % 3) * 0.55, 0, 7); g.fillStyle = `rgba(255, 255, 255, ${(0.34 * (1 - u * 0.5)).toFixed(2)})`; g.fill(); }
      }
      g.restore();
    }
    const kare = (z) => {
      raf = 0; if (!b.isConnected) return; const dt = Math.min(0.045, Math.max(0.001, (z - son) / 1000)); son = z; faz += dt * (tutuyor ? 11 : 8);
      if (tutuyor) { const u = Math.min(1, (performance.now() - bas) / SURE); const y = u * u * (3 - 2 * u) * 0.35 + u * 0.65; hiz = (y - dolu) / dt; dolu = y; } else { hiz += (-120 * dolu - 12 * hiz) * dt; dolu += hiz * dt; if (dolu < 0) { dolu = 0; hiz *= -0.35; } }
      const hedef = tutuyor ? 0.05 * dolu + 0.012 * Math.sin(faz * 1.9) * dolu : 0; for (let i = 0; i < 4; i++) { eh += (-420 * (es - hedef) - 20 * eh) * (dt / 4); es += eh * (dt / 4); }
      if (!RM.matches) b.style.transform = `scale(${(1 + es).toFixed(4)}, ${(1 - es * 0.62).toFixed(4)})`; ciz();
      if (tutuyor || dolu > 0.004 || Math.abs(hiz) > 0.06 || Math.abs(es) > 0.0008 || Math.abs(eh) > 0.02) raf = requestAnimationFrame(kare); else { dolu = 0; hiz = 0; es = 0; eh = 0; b.style.transform = ''; ciz(); }
    };
    const calis = () => { if (!raf) { son = performance.now(); raf = requestAnimationFrame(kare); } };
    const birak = (erken) => { if (!tutuyor) return; tutuyor = false; clearTimeout(t); t = 0; b.classList.remove('doluyor'); calis(); if (bitti) return; if (erken) ipucuYaz('Biraz daha basılı tutun', 1800, true); else ipucuYaz(''); };
    b.addEventListener('pointerdown', (e) => {
      if (e.button || bitti || b.disabled) return; bas = performance.now() - dolu * SURE * 0.9; tutuyor = true; eh -= 1.5; b.classList.add('doluyor'); ipucuYaz('Bırakmayın…'); calis(); clearTimeout(t);
      t = setTimeout(() => { t = 0; if (!tutuyor || !b.isConnected) return; bitti = true; dolu = 1; b.classList.add('oldu'); birak(false); if (RM.matches) { tamam(); return; } damlalar(b); setTimeout(tamam, 90); }, Math.max(60, SURE - (performance.now() - bas)));
    });
    b.addEventListener('pointerup', () => birak(true)); b.addEventListener('pointerleave', () => birak(false)); b.addEventListener('pointercancel', () => birak(false));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('click', (e) => { if (e.detail === 0 && !bitti) { bitti = true; tamam(); } });
  };
  // Dolan düğme damlalara ayrılır: pencere kapansa da damlalar ekranda düşüp kaybolur
  function damlalar(b) {
    const r = b.getBoundingClientRect(); if (!r.width) return; const P = 96, o = Math.min(2, window.devicePixelRatio || 1), W = r.width + P * 2, Y = r.height + P * 2; const c = document.createElement('canvas'); c.className = 'tut-damla'; c.setAttribute('aria-hidden', 'true'); c.width = W * o; c.height = Y * o; Object.assign(c.style, { left: `${r.left - P}px`, top: `${r.top - P}px`, width: `${W}px`, height: `${Y}px` }); document.body.appendChild(c);
    const g = c.getContext('2d'); g.scale(o, o); const cx = W / 2, cy = Y / 2; const D = Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2 + (i % 2) * 0.17; const v = 90 + ((i * 53) % 90); return { x: cx + Math.cos(a) * r.width * 0.46, y: cy + Math.sin(a) * r.height * 0.42, vx: Math.cos(a) * v * 1.25, vy: Math.sin(a) * v - 70, r: 2.2 + ((i * 7) % 10) * 0.42, om: 0.44 + ((i * 3) % 7) * 0.05, c: i % 3 ? '#b4232a' : '#8f1220' }; });
    const t0 = performance.now(); let son = t0; const adim = (z) => {
      const t = (z - t0) / 1000, dt = Math.min(0.04, (z - son) / 1000); son = z; g.clearRect(0, 0, W, Y); let canli = false;
      if (t < 0.34) { const u = t / 0.34, s = 1 + u * 0.34; g.save(); g.translate(cx, cy); g.scale(s, s + u * 0.12); g.beginPath(); if (g.roundRect) g.roundRect(-r.width / 2, -r.height / 2, r.width, r.height, r.height / 2); g.strokeStyle = `rgba(180, 35, 42, ${(0.55 * (1 - u)).toFixed(3)})`; g.lineWidth = 3 * (1 - u) + 0.4; g.stroke(); g.restore(); canli = true; }
      D.forEach((d) => { if (t >= d.om) return; canli = true; d.vy += 560 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= 1 - 1.6 * dt; const u = 1 - t / d.om, h = Math.hypot(d.vx, d.vy), uz = 1 + Math.min(0.7, h / 480); g.save(); g.translate(d.x, d.y); g.rotate(Math.atan2(d.vy, d.vx)); g.scale(uz, 1 / Math.sqrt(uz)); g.beginPath(); g.arc(0, 0, Math.max(0.1, d.r * Math.sqrt(u)), 0, 7); g.fillStyle = d.c; g.fill(); g.beginPath(); g.arc(-d.r * 0.25, -d.r * 0.3, Math.max(0.05, d.r * 0.26 * u), 0, 7); g.fillStyle = 'rgba(255, 255, 255, .55)'; g.fill(); g.restore(); });
      if (canli) requestAnimationFrame(adim); else c.remove();
    };
    requestAnimationFrame(adim); setTimeout(() => c.remove(), 1600); // yavaşlatılmış sekmede de kalıntı kalmaz
  }

  /* ---------------- Tema değişimi: düğmeden yayılan daire ---------------- */
  H.tema = (degistir, x, y) => {
    if (RM.matches || !document.startViewTransition || document.hidden) { degistir(); return; }
    const kok = document.documentElement; kok.classList.add('tema-gecis'); const vt = document.startViewTransition(() => degistir()); const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    vt.ready.then(() => kok.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] }, { duration: 620, easing: 'cubic-bezier(.5, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
    vt.finished.catch(() => {}).then(() => kok.classList.remove('tema-gecis'));
  };

  /* ---------------- Asistan ve Notlar: damla gibi açılıp kapanma ----------------
     Düğme bir damla olur, panel boyutuna akıp taşar ve oturur; kapanırken aynı yoldan düğmeye geri çekilir. */
  const damla = (panel, fab) => { const p = panel.getBoundingClientRect(), f = fab.getBoundingClientRect(); const x = Math.max(24, Math.min(p.width - 24, f.left + f.width / 2 - p.left)), y = Math.max(24, Math.min(p.height - 24, f.top + f.height / 2 - p.top)); const gw = Math.min(f.width, 120) / 2, gh = f.height / 2; return { p, x, y, ins: (k, r) => { const t = y - gh, b = p.height - y - gh, l = x - gw, s = p.width - x - gw; const c = (v) => `${(v * (1 - k)).toFixed(1)}px`; return `inset(${c(t)} ${c(s)} ${c(b)} ${c(l)} round ${r}px)`; } }; };
  // Alttan taşan yay eğrisi: 0 → 1, hafif aşar
  const yay = (n, sn, sert) => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) ** 1.35; return 1 - Math.exp(-sn * t) * Math.cos(sert * t); });
  const sur = new WeakMap();
  H.panel = (panel, fab, acik) => {
    const eski = sur.get(panel); if (eski) { eski.forEach((a) => a.cancel()); sur.delete(panel); } panel.classList.remove('kapaniyor');
    if (RM.matches || !panel.animate || document.hidden) return;
    const d = damla(panel, fab); if (!d.p.width) return; const an = []; const ek = (a) => { if (a) an.push(a); return a; }; const ko = `${d.x.toFixed(0)}px ${d.y.toFixed(0)}px`; panel.style.transformOrigin = ko;
    // Kırpma sürerken gölge kapalıdır: açıkken kırpılan gölge panelin yanında düz kenarlı gri bir şerit olarak görünüyordu
    const golge = getComputedStyle(panel).boxShadow, TAM = 'inset(-140px round 22px)';
    if (acik) {
      const e = yay(24, 6.2, 7.2); let acildi = false, ilk = 1; const kf = e.map((v, i) => { const k = Math.min(1, Math.max(0, v)); const tas = v - k; if (!acildi && (tas > 0.004 || i === 24)) { acildi = true; ilk = i / 24; } return { offset: i / 24, clipPath: acildi ? TAM : d.ins(k, Math.round(48 - 26 * k)), transform: `scale(${(0.9 + 0.1 * v).toFixed(4)}, ${(0.86 + 0.14 * v + tas * 0.35).toFixed(4)}) rotate(${((1 - k) * -3).toFixed(2)}deg)`, opacity: i ? 1 : 0.4 }; });
      ek(panel.animate(kf, { duration: 900, easing: 'linear' })); ek(panel.animate([{ boxShadow: 'none', offset: 0 }, { boxShadow: 'none', offset: Math.min(ilk, 0.6) }, { boxShadow: golge, offset: 1 }], { duration: 900, easing: 'linear' }));
      ek(panel.animate([{ filter: 'blur(10px) saturate(1.8)' }, { filter: 'blur(0) saturate(1)' }], { duration: 460, easing: 'ease-out' }));
      const ic = [...panel.querySelectorAll('.as-head > *, .as-msgs > *, .as-form > *, .nt-item, .nt-edit > *')].slice(0, 16);
      ic.forEach((x, i) => ek(x.animate([{ opacity: 0, transform: 'translateY(22px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 460, delay: 190 + i * 38, easing: YAY, fill: 'backwards' })));
      const lg = panel.querySelector('.as-logo svg'); if (lg) ek(lg.animate([{ transform: 'rotate(-220deg) scale(.3)' }, { transform: 'none' }], { duration: 900, delay: 120, easing: YAY, fill: 'backwards' }));
      damlacik(d, true);
    } else {
      panel.classList.add('kapaniyor'); const n = 14; const kf = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; const g = t < 0.16 ? -0.03 * Math.sin((t / 0.16) * Math.PI) : ((t - 0.16) / 0.84) ** 2.1; const k = 1 - Math.max(0, g); return { offset: t, clipPath: t < 0.16 ? TAM : d.ins(k, Math.round(22 + 26 * (1 - k))), transform: `scale(${(1 - g * 0.1).toFixed(4)}, ${(1 - g * 0.16).toFixed(4)}) rotate(${(g * 2.5).toFixed(2)}deg)`, opacity: t > 0.9 ? 0 : 1 }; });
      const a = ek(panel.animate(kf, { duration: 400, easing: 'linear', fill: 'forwards' })); ek(panel.animate([{ boxShadow: golge }, { boxShadow: 'none', offset: 0.14 }, { boxShadow: 'none' }], { duration: 400, fill: 'forwards' })); ek(panel.animate([{ filter: 'blur(0)' }, { filter: 'blur(0)', offset: 0.5 }, { filter: 'blur(8px)' }], { duration: 400, fill: 'forwards' }));
      const son = () => { if (sur.get(panel) !== an) return; panel.classList.remove('kapaniyor'); an.forEach((x) => x.cancel()); sur.delete(panel); [...fab.parentElement.querySelectorAll(':scope > button')].forEach((b, i) => b.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.18, .86)', opacity: 1, offset: 0.45 }, { transform: 'scale(.94, 1.08)', offset: 0.7 }, { transform: 'none' }], { duration: 560, delay: b === fab ? 0 : 70, easing: 'ease-out', fill: 'backwards' })); damlacik(d, false); };
      a.finished.then(son).catch(() => {}); setTimeout(son, 650); // yavaşlatılmış sekmede de panel kapanır
    }
    sur.set(panel, an);
  };
  function damlacik(d, acik) {
    const k = document.createElement('div'); k.className = 'damlaciklar'; k.setAttribute('aria-hidden', 'true'); k.style.left = `${d.p.left + d.x}px`; k.style.top = `${d.p.top + d.y}px`; document.body.appendChild(k); const n = acik ? 9 : 6;
    for (let i = 0; i < n; i++) { const c = document.createElement('i'); const b = 7 + (i * 5) % 11; c.style.width = c.style.height = `${b}px`; k.appendChild(c); const a = Math.PI * (acik ? 0.92 + (i / n) * 0.72 : 1 + (i / n) * 0.9); const u = (acik ? 70 : 34) + (i % 3) * (acik ? 34 : 12); oynat(c, [{ transform: 'translate(-50%, -50%) scale(1.300)', opacity: 0.95 }, { transform: `translate(calc(-50% + ${(Math.cos(a) * u).toFixed(0)}px), calc(-50% + ${(Math.sin(a) * u).toFixed(0)}px)) scale(.9)`, opacity: 0.9, offset: 0.55 }, { transform: `translate(calc(-50% + ${(Math.cos(a) * u * 1.15).toFixed(0)}px), calc(-50% + ${(Math.sin(a) * u * 0.8).toFixed(0)}px)) scale(0)`, opacity: 0 }], { duration: 640 + (i % 4) * 70, easing: 'cubic-bezier(.15, .75, .3, 1)', fill: 'forwards' }); }
    const h = document.createElement('b'); k.appendChild(h); oynat(h, [{ transform: 'translate(-50%, -50%) scale(.4)', opacity: 0.55 }, { transform: 'translate(-50%, -50%) scale(3.200)', opacity: 0 }], { duration: 620, easing: 'ease-out', fill: 'forwards' });
    setTimeout(() => k.remove(), 950);
  }
})();
