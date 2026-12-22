/* =========================================================
   Proje zaman çizelgesi (Gantt): projeler ve iş aşamaları ortak bir gün ekseninde.
   Her proje bir grup: proje çubuğu (başlangıç → hedef bitiş), hizmete başlama elmas işareti,
   altında zaman çizelgesi kayıtları (tarih → bitiş). Çubuklar sürükle-bırak ile gün gün kaydırılır,
   kenarlarından tutulunca uzatılıp kısaltılır; klavyede ← → bir gün taşır, Shift ile bitişi değiştirir.
   ========================================================= */
(function () {
  const { esc, icon, toast, fmtDate } = UI;
  const LS = DB.LS;
  const DAY = 864e5;
  // Geçersiz tarih (ör. Excel'den gelen 2026-13-45) yok sayılır; NaN döngüleri kilitlemesin
  const dn = (s) => { if (!s || !/^\d{4}-\d{2}-\d{2}/.test(String(s))) return null; const n = Math.round(new Date(`${String(s).slice(0, 10)}T12:00`).getTime() / DAY); return Number.isFinite(n) ? n : null; };
  const ds = (n) => DB.iso(new Date(n * DAY + 12 * 36e5));
  const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  const GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const short = (n) => { const d = new Date(n * DAY + 12 * 36e5); return `${d.getDate()} ${AY[d.getMonth()]}`; };
  const shortG = (n) => { const d = new Date(n * DAY + 12 * 36e5); return `${d.getDate()} ${AY[d.getMonth()]} ${GUN[d.getDay()]}`; };
  const ini = (s) => String(s || '').replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toLocaleUpperCase('tr-TR')).join('') || '·';
  const TUR = { 'Kibele Sipariş': '#2a78d6', Reklam: '#eb6834', Mobilya: '#1baf7a', Folyo: '#c98500', Perde: '#e87ba4', 'Kiralık Kasa': '#6250d6', Elektrik: '#d99a00', Mekanik: '#199e70', BT: '#3987e5', Bankamatik: '#2a9d8f', DHB: '#8e5bd6', İnşaat: '#9a6b2f', Şap: '#7a7f8c', Temizlik: '#0e9f9f', Diğer: '#5b7fc7' };
  const STATU = { 'Devam Ediyor': '#1baf7a', 'Proje Tanımlandı': '#3987e5', Beklemede: '#d99a00', 'Proje Tamamlandı': '#7a7f8c', 'Proje İptal': '#e5484d' };
  const AVC = ['#f2c4b5', '#c8d6f5', '#cde8d6', '#f5e3a8', '#e9c8e6', '#d5d0f2', '#c4e6ea', '#f0d0c0'];
  const avc = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return AVC[h % AVC.length]; };
  const today = () => dn(DB.TODAY ? DB.iso(DB.TODAY) : DB.iso(new Date()));
  const mondayOf = (n) => { let m = n; if (!Number.isFinite(m)) return today(); while (new Date(m * DAY + 12 * 36e5).getDay() !== 1) m--; return m; };
  const items = (p) => (Array.isArray(p.zaman) ? p.zaman : []).filter((z) => dn(z.tarih) != null && z.durum !== 'İptal');
  const endOf = (z) => Math.max(dn(z.tarih), dn(z.bitis) || dn(z.tarih));
  const pEnd = (p) => Math.max(dn(p.hedefBitis) || dn(p.baslangic) || 0, ...items(p).map(endOf));
  const pStart = (p) => Math.min(dn(p.baslangic) || Infinity, ...items(p).map((z) => dn(z.tarih)));
  const can = () => !window.YETKI || YETKI.can('insaat');

  /* host: kap; rows: projeler; ctx: { onRow(p), single } */
  function projects(host, rows, ctx = {}) {
    const w0 = Number(LS.get('gantt.weeks', 0)); const st = { start: null, weeks: [0, 4, 8, 16].includes(w0) ? w0 : 0, who: 'all', limit: 25 }; // 0: tümünü sığdır
    const T = today();
    if (ctx.single && rows[0]) { const p = rows[0]; const a = pStart(p), b = pEnd(p); if (Number.isFinite(a) && b) { st.start = mondayOf(Math.min(a, T) - 3); st.weeks = Math.min(26, Math.max(4, Math.ceil((Math.max(b, T) - st.start + 6) / 7))); } }
    if (st.start == null) st.start = mondayOf(T - 7);
    const people = () => { const m = new Map(); rows.forEach((p) => { if (p.mimar) m.set(p.mimar, (m.get(p.mimar) || 0) + 1); }); return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7).map((x) => x[0]); };
    let scrollKeep = 0;
    // Önce bugün süren, sonra başlayacak, en son bitmiş projeler

    function draw() {
      rows = rows.map((r) => DB.get('projeler', r.kod) || r); // güncellenen kayıtlar
      // Başlangıç ve bitiş proje başına bir kez hesaplanır
      const BB = new Map(rows.map((p) => { const a = pStart(p), b = pEnd(p); return [p, { a, b, g: a <= T && b >= T ? 0 : a > T ? 1 : 2 }]; })); const bas = (p) => BB.get(p).a, bit = (p) => BB.get(p).b;
      const list0 = rows.filter((p) => (st.who === 'all' || p.mimar === st.who) && Number.isFinite(bas(p)) && bit(p)).sort((a, b) => BB.get(a).g - BB.get(b).g || bas(a) - bas(b));
      // "Tümü": listelenen projelerin ilk gününden son gününe kadar tek ekranda (her çubuk kendi başlangıç ve bitişinde)
      let S, days;
      if (!st.weeks && list0.length) { const sub = list0.slice(0, st.limit); const a = Math.min(...sub.map(bas), T), b = Math.max(...sub.map(bit), T); S = mondayOf(a - 2); days = Math.ceil((b - S + 4) / 7) * 7; }
      else { S = st.start; days = (st.weeks || 8) * 7; }
      const E = S + days - 1;
      const vis = list0.filter((p) => bas(p) <= E && bit(p) >= S);
      const list = vis.slice(0, st.limit);
      const ppl = ctx.single ? [] : people();
      const avail = Math.max(320, (host.clientWidth || 900) - (ctx.single ? 200 : 250) - 34);
      const dw = st.weeks || ctx.single ? Math.max(ctx.single ? 22 : 16, Math.floor(avail / days)) : Math.max(2, avail / days);
      const W = days * dw;
      const x = (n) => (n - S) * dw;
      const clip = (a, b) => [Math.max(a, S), Math.min(b, E)];
      const bar = (a, b) => { const [c, d] = clip(a, b); return d < c ? null : { l: x(c), w: (d - c + 1) * dw, cutL: a < S, cutR: b > E }; };
      // Ölçek: her Pazartesi bir etiket
      const stepW = Math.max(1, Math.ceil(64 / (7 * dw))); // etiketler üst üste binmesin
      let scale = ''; for (let n = S, k = 0; n <= E; n += 7, k++) if (k % stepW === 0 && !(T >= S && T <= E && Math.abs(x(n) - x(T)) < 34)) scale += `<span style="left:${x(n)}px">${short(n)}</span>`;
      const tIn = T >= S && T <= E;
      const rowsHtml = list.map((p) => {
        const its = items(p).slice().sort((a, b) => dn(a.tarih) - dn(b.tarih));
        const done = its.filter((z) => z.durum === 'Tamamlandı').length;
        const a = dn(p.baslangic) ?? pStart(p), b = dn(p.hedefBitis) ?? pEnd(p);
        const pb = bar(a, Math.max(a, b)); const col = STATU[p.statu] || '#5b7fc7';
        const hb = dn(p.hizmeteBaslama) ?? b; const late = p.statu === 'Devam Ediyor' && b < T;
        const head = `<div class="gt-row gt-grp" data-p="${esc(p.kod)}"><div class="gt-lab"><span class="gt-dot" style="background:${col}"></span><span class="gt-tt"><a href="#/r/proje/${esc(p.kod)}" data-open="${esc(p.kod)}" title="${esc(p.ad)}">${esc(p.ad)}</a><small>${esc(p.kod)} · ${esc(p.kullanici || p.binaAdi || '')}</small></span></div>
          <div class="gt-trk">${pb ? `<div class="gt-bar gt-pbar ${late ? 'late' : ''} ${pb.cutL ? 'cutl' : ''} ${pb.cutR ? 'cutr' : ''}" style="--c:${col};left:${pb.l}px;width:${pb.w}px" data-drag="p" data-p="${esc(p.kod)}" tabindex="0" role="slider" aria-label="${esc(p.ad)}: ${fmtDate(ds(a))} – ${fmtDate(ds(b))}" title="${esc(p.ad)}\n${fmtDate(ds(a))} – ${fmtDate(ds(b))} · sürükleyin"><i class="gt-h l"></i><span>${its.length ? `${done}/${its.length} tamamlandı · ` : ''}${b - a + 1} gün</span><i class="gt-h r"></i></div>` : ''}${hb >= S && hb <= E ? `<span class="gt-dia" style="left:${x(hb) + dw / 2}px;--c:${col}" title="${p.hizmeteBaslama ? 'Hizmete başlama' : 'Hedef bitiş'}: ${fmtDate(ds(hb))}"></span>` : ''}</div></div>`;
        const sub = its.map((z) => {
          const za = dn(z.tarih), zb = endOf(z); const g = bar(za, zb); const c = TUR[z.tur] || TUR.Diğer;
          const zl = z.durum !== 'Tamamlandı' && z.durum !== 'Ertelendi' && zb < T ? T - zb : 0;
          const who = z.firma || z.sorumlu || p.mimar || z.tur;
          return `<div class="gt-row gt-it"><div class="gt-lab"><span class="gt-tt"><span title="${esc(z.baslik)}">${esc(z.baslik)}</span></span></div><div class="gt-trk">${g ? `<div class="gt-bar gt-ibar ${g.cutL ? 'cutl' : ''} ${g.cutR ? 'cutr' : ''} ${z.durum === 'Tamamlandı' ? 'done' : ''} ${z.durum === 'Ertelendi' ? 'hold' : ''} ${zl ? 'late' : ''}" style="--c:${c};left:${g.l}px;width:${g.w}px" data-drag="z" data-p="${esc(p.kod)}" data-z="${esc(z.id)}" tabindex="0" role="slider" aria-label="${esc(z.baslik)}: ${fmtDate(z.tarih)}${z.bitis ? ` – ${fmtDate(z.bitis)}` : ''}" title="${esc(z.baslik)} · ${esc(z.tur)}\n${fmtDate(z.tarih)}${z.bitis ? ` – ${fmtDate(z.bitis)}` : ''} · ${esc(z.durum)}${z.firma ? `\n${esc(z.firma)}` : ''}"><i class="gt-h l"></i><span class="gt-av" style="background:${avc(who)}">${esc(ini(who))}</span><span class="gt-bt">${esc(z.baslik)}</span><i class="gt-h r"></i></div>${zl ? `<span class="gt-late" style="left:${g.l + g.w + 6}px">${zl} gün gecikti</span>` : ''}` : ''}</div></div>`;
        }).join('');
        return head + sub;
      }).join('');
      const rangeTxt = `${short(S)} – ${short(E)} · ${Math.round(days / 7)} hafta`;
      host.innerHTML = `<div class="card gt ${ctx.single ? 'single' : ''} ${dw < 8 ? 'compact' : ''}" style="--dw:${dw}px;--lw:${ctx.single ? 200 : 250}px">
        <div class="gt-top"><div class="gt-ttl"><b>Zaman Çizelgesi</b><small>${rangeTxt}${ctx.single ? '' : ` · ${vis.length} proje`}</small></div>
          ${ppl.length ? `<div class="gt-who" role="radiogroup" aria-label="Mimara göre">${[['all', 'Herkes']].concat(ppl.map((n) => [n, n.split(' ')[0]])).map(([v, l]) => `<button class="gt-pp ${st.who === v ? 'on' : ''}" data-who="${esc(v)}" role="radio" aria-checked="${st.who === v}" title="${esc(v === 'all' ? 'Tüm projeler' : v)}">${v === 'all' ? '' : `<span class="gt-av" style="background:${avc(v)}">${esc(ini(v))}</span>`}${esc(l)}</button>`).join('')}</div>` : ''}
          <span class="grow"></span>
          <div class="gt-nav"><button class="icon-btn sm" data-nav="-1" title="Önceki hafta" aria-label="Önceki hafta">${icon('chevLeft', 'sm')}</button><button class="btn btn-sm" data-nav="0">Bugün</button><button class="icon-btn sm" data-nav="1" title="Sonraki hafta" aria-label="Sonraki hafta">${icon('chevRight', 'sm')}</button></div>
          <div class="btn-group gt-zoom" role="tablist" aria-label="Aralık">${(ctx.single ? [4, 8, 16] : [0, 4, 8, 16]).map((w) => `<button data-wk="${w}" class="${st.weeks === w ? 'on' : ''}" title="${w ? `${w} haftalık görünüm` : 'Tüm projeleri baştan sona sığdır'}">${w ? `${w} hf` : 'Tümü'}</button>`).join('')}</div></div>
        <div class="gt-scroll"><div class="gt-body" style="width:calc(var(--lw) + ${W}px)">
          <div class="gt-row gt-scale"><div class="gt-lab"><small class="muted">Proje</small></div><div class="gt-trk">${scale}${tIn ? `<b class="gt-tday" style="left:${x(T) + dw / 2}px">${new Date(T * DAY + 12 * 36e5).getDate()}</b>` : ''}</div></div>
          <div class="gt-rows" style="--W:${W}px">${rowsHtml || `<div class="gt-empty">${icon('calendar', 'lg')}<b>Bu aralıkta proje yok</b><small>Haftalar arasında gezinin veya aralığı büyütün.</small></div>`}${tIn ? `<i class="gt-tline" style="left:calc(var(--lw) + ${x(T) + dw / 2}px)"></i>` : ''}</div>
        </div></div>
        ${vis.length > list.length ? `<div class="gt-more"><button class="btn btn-sm" data-more>${vis.length - list.length} proje daha göster</button></div>` : ''}
        ${can() ? '' : '<div class="gt-ro muted">Zaman çizelgesini değiştirme yetkiniz yok; yalnızca görüntüleyebilirsiniz.</div>'}
      </div>`;
      const sc = host.querySelector('.gt-scroll'); sc.scrollLeft = scrollKeep;
      sc.addEventListener('scroll', () => { scrollKeep = sc.scrollLeft; }, { passive: true });
      bind(dw);
    }

    function commit(p, patch, msg) {
      if (!DB.update('projeler', p.kod, patch)) { draw(); return; } // kaydı başkası düzenliyor: bildirim gösterildi, çubuk yerine döner
      if (APP.undoToast) APP.undoToast(msg, () => APP.rerender()); else toast(msg);
      if (ctx.onChange) ctx.onChange(); else draw();
    }
    function apply(el, dd, mode) {
      const p = DB.get('projeler', el.dataset.p); if (!p || !dd) return;
      if (el.dataset.drag === 'p') {
        const a = dn(p.baslangic) ?? pStart(p), b = dn(p.hedefBitis) ?? pEnd(p); if (!Number.isFinite(a) || !Number.isFinite(b)) return;
        if (mode === 'move') {
          const z = (Array.isArray(p.zaman) ? p.zaman : []).map((x) => ({ ...x, tarih: dn(x.tarih) != null ? ds(dn(x.tarih) + dd) : x.tarih, bitis: dn(x.bitis) != null ? ds(dn(x.bitis) + dd) : x.bitis }));
          commit(p, { baslangic: ds(a + dd), hedefBitis: ds(b + dd), zaman: z }, `<b>${esc(p.ad)}</b> ve işleri ${Math.abs(dd)} gün ${dd > 0 ? 'ileri' : 'geri'} alındı`);
        } else if (mode === 'l') { const na = Math.min(b, a + dd); commit(p, { baslangic: ds(na) }, `Proje başlangıcı ${fmtDate(ds(na))} oldu`); }
        else { const nb = Math.max(a, b + dd); commit(p, { hedefBitis: ds(nb) }, `Hedef bitiş ${fmtDate(ds(nb))} oldu`); }
        return;
      }
      const list = (Array.isArray(p.zaman) ? p.zaman : []).slice(); const i = list.findIndex((x) => x.id === el.dataset.z); if (i < 0) return;
      const z = { ...list[i] }; const a = dn(z.tarih), b = endOf(z);
      if (mode === 'move') { z.tarih = ds(a + dd); if (z.bitis) z.bitis = ds(b + dd); }
      else if (mode === 'l') { const na = Math.min(b, a + dd); z.tarih = ds(na); z.bitis = b > na ? ds(b) : ''; }
      else { const nb = Math.max(a, b + dd); z.bitis = nb > a ? ds(nb) : ''; }
      list[i] = z;
      commit(p, { zaman: list }, `<b>${esc(z.baslik)}</b>: ${fmtDate(z.tarih)}${z.bitis ? ` – ${fmtDate(z.bitis)}` : ''}`);
    }

    function bind(dw) {
      const root = host.querySelector('.gt');
      root.onclick = (e) => {
        const w = e.target.closest('[data-who]'); if (w) { st.who = w.dataset.who; draw(); return; }
        const nv = e.target.closest('[data-nav]'); if (nv) { const k = Number(nv.dataset.nav); if (!st.weeks) { st.weeks = 8; if (k !== 0) st.start = mondayOf(T - 7); } st.start = k === 0 ? mondayOf(T - 7) : st.start + k * 7 * Math.max(1, Math.round(st.weeks / 4)); draw(); return; }
        const wk = e.target.closest('[data-wk]'); if (wk) { st.weeks = Number(wk.dataset.wk); LS.set('gantt.weeks', st.weeks); draw(); return; }
        if (e.target.closest('[data-more]')) { st.limit += 25; draw(); return; }
        const op = e.target.closest('[data-open]'); if (op && ctx.onRow) { e.preventDefault(); const p = DB.get('projeler', op.dataset.open); p && ctx.onRow(p); }
      };
      // Sürükle-bırak: gövde taşır, kenarlar uzatır / kısaltır; gün gün yapışır
      root.querySelectorAll('.gt-bar[data-drag]').forEach((el) => {
        el.addEventListener('pointerdown', (e) => {
          if (e.button !== 0) return;
          const mode = e.target.closest('.gt-h') ? (e.target.closest('.gt-h').classList.contains('l') ? 'l' : 'r') : 'move';
          const x0 = e.clientX; const l0 = el.offsetLeft, w0 = el.offsetWidth; let dd = 0, moved = false;
          const p = DB.get('projeler', el.dataset.p); const z = el.dataset.z ? items(p).find((y) => y.id === el.dataset.z) : null;
          if (!p || (el.dataset.z && !z)) { draw(); return; } const a = z ? dn(z.tarih) : dn(p.baslangic) ?? pStart(p); const b = z ? endOf(z) : (dn(p.hedefBitis) ?? pEnd(p));
          const tip = document.createElement('div'); tip.className = 'gt-tip';
          const kids = el.dataset.drag === 'p' && mode === 'move' ? [...root.querySelectorAll(`.gt-ibar[data-p="${CSS.escape(el.dataset.p)}"]`)].map((k) => [k, k.offsetLeft]) : [];
          const move = (ev) => {
            const dx = ev.clientX - x0; if (!moved && Math.abs(dx) < 4) return;
            if (!moved) { if (!can()) { up({ type: 'pointercancel' }); YETKI.deny('insaat'); return; } moved = true; try { el.setPointerCapture(e.pointerId); } catch (_) { /* yapay olaylarda yakalama yok */ } el.classList.add('dragging'); root.classList.add('gt-dragging'); el.parentNode.appendChild(tip); }
            dd = Math.round(dx / dw);
            if (mode === 'move') { el.style.left = `${l0 + dd * dw}px`; kids.forEach(([k, kl]) => { k.style.left = `${kl + dd * dw}px`; }); }
            else if (mode === 'l') { const d2 = Math.min(dd, b - a); dd = d2; el.style.left = `${l0 + d2 * dw}px`; el.style.width = `${w0 - d2 * dw}px`; }
            else { const d2 = Math.max(dd, a - b); dd = d2; el.style.width = `${w0 + d2 * dw}px`; }
            const na = mode === 'r' ? a : a + dd, nb = mode === 'l' ? b : b + dd;
            tip.textContent = `${shortG(na)}${nb > na ? ` → ${shortG(nb)}` : ''}${dd ? `  (${dd > 0 ? '+' : ''}${dd} gün)` : ''}`;
            tip.style.left = `${el.offsetLeft}px`;
          };
          const up = (ue) => {
            document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
            tip.remove(); el.classList.remove('dragging'); root.classList.remove('gt-dragging');
            if (ue && ue.type === 'pointercancel') { draw(); return; } // sistem sürüklemeyi iptal etti: kaydetme
            if (!moved) { // tıklama: kaydı aç
              if (z && window.PAGES && PAGES.zamanDialog) PAGES.zamanDialog(p, z, {}, () => (ctx.onChange ? ctx.onChange() : draw())); else if (!z && ctx.onRow) ctx.onRow(p);
              return;
            }
            if (dd) apply(el, dd, mode); else draw();
          };
          document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
        });
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { const p = DB.get('projeler', el.dataset.p); if (!p) return; const z = el.dataset.z ? items(p).find((y) => y.id === el.dataset.z) : null; if (z && window.PAGES && PAGES.zamanDialog) PAGES.zamanDialog(p, z, {}, () => (ctx.onChange ? ctx.onChange() : draw())); else if (!z && ctx.onRow) ctx.onRow(p); return; }
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault();
          if (!can()) { YETKI.deny('insaat'); return; }
          const id = el.dataset.z || el.dataset.p; const kind = el.dataset.drag;
          apply(el, e.key === 'ArrowRight' ? 1 : -1, e.shiftKey ? 'r' : 'move');
          const n = host.querySelector(kind === 'z' ? `.gt-bar[data-z="${CSS.escape(id)}"]` : `.gt-pbar[data-p="${CSS.escape(id)}"]`); n && n.focus();
        });
      });
    }
    draw();
    // Kap genişliği değişince gün genişliği yeniden hesaplanır
    if (host.__gtRO) { host.__gtRO.disconnect(); host.__gtRO = null; }
    if (window.ResizeObserver) { let w0 = host.clientWidth; const ro = host.__gtRO = new ResizeObserver(() => { if (!host.isConnected || !host.querySelector(':scope > .gt')) { ro.disconnect(); return; } if (Math.abs(host.clientWidth - w0) > 40) { w0 = host.clientWidth; draw(); } }); ro.observe(host); }
  }
  window.GANTT = { projects };
})();
