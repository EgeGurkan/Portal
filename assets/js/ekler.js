/* =========================================================
   Ekler ve Notlar: her kayda (proje, şube, bina, gayrimenkul, görev, satın alma formu, fatura, talep…)
   not ve ek doküman eklenir. Liste DB.ekler kümesinde (Excel yedeğinde "Ekler_Notlar" sekmesi),
   dosya içerikleri IndexedDB'de (DB.KV, "ek:<id>") tutulur.
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, toast, confirmBox } = UI;
  const E = window.EKLER = {};
  const MAX = 15 * 1024 * 1024;
  const list = (ds, id) => DB.ekler.filter((x) => x.ds === ds && String(x.kayit) === String(id)).sort((a, b) => (a.zaman < b.zaman ? 1 : -1));
  E.list = list;
  E.count = (ds, id) => list(ds, id).filter((x) => x.tur !== 'plan').length;
  const nid = () => `EK${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const size = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  const ext = (n) => (String(n).split('.').pop() || 'DOS').slice(0, 4).toUpperCase();
  const when = (z) => new Date(z).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const base = (ds, id) => ({ ds, kayit: String(id), ekleyen: DB.ME.ad, sicil: String(DB.ME.sicil), zaman: new Date().toISOString() });

  E.panel = (ds, id, { onChange } = {}) => {
    const el = document.createElement('div'); el.className = 'card ek-card';
    const changed = () => { draw(); if (onChange) onChange(); };
    function draw() {
      const xs = list(ds, id).filter((x) => x.tur !== 'plan'); // şube planları kendi bölümünde
      el.innerHTML = `<div class="card-head"><h3>${icon('file')} Ekler ve Notlar <span class="count-pill">${xs.length}</span></h3></div><div class="card-body">
        <div class="ek-add"><textarea class="textarea" data-ek-nt placeholder="Not yazın… (Ctrl + Enter ile ekle)"></textarea>
          <div class="row ek-add-b"><label class="btn btn-sm">${icon('upload', 'sm')}Ek Doküman Ekle<input type="file" multiple hidden data-ek-file></label><span class="grow"></span><button class="btn btn-sm btn-primary" type="button" data-ek-save>${icon('send', 'sm')}Notu Ekle</button></div></div>
        <div class="ek-drop" data-ek-drop>${icon('upload', 'sm')} Dosyaları buraya sürükleyip bırakabilirsiniz (dosya başına en fazla 15 MB)</div>
        ${xs.length ? `<ul class="ek-list">${xs.map((x) => `<li data-ek="${esc(x.id)}">${x.tur === 'dosya' ? `<span class="ek-file">${esc(ext(x.ad))}</span>` : `<span class="ek-ic">${icon('edit', 'sm')}</span>`}<div class="ek-t">${x.tur === 'dosya' ? `<b>${esc(x.ad)}</b> <small class="muted">${size(Number(x.boyut) || 0)}</small>` : `<p>${esc(x.metin)}</p>`}<small class="muted">${esc(x.ekleyen)} · ${when(x.zaman)}</small></div>${x.tur === 'dosya' ? `<button class="icon-btn sm" type="button" data-ek-dl title="İndir" aria-label="İndir">${icon('download', 'sm')}</button>` : ''}${String(x.sicil) === String(DB.ME.sicil) ? `<button class="icon-btn sm" type="button" data-ek-del title="Sil" aria-label="Sil">${icon('trash', 'sm')}</button>` : ''}</li>`).join('')}</ul>` : '<p class="muted ek-empty">Henüz not veya ek doküman yok.</p>'}
      </div>`;
    }
    const saveNote = () => {
      const ta = el.querySelector('[data-ek-nt]'); const v = ta.value.trim(); if (!v) { ta.classList.add('invalid'); return; }
      DB.add('ekler', { id: nid(), ...base(ds, id), tur: 'not', metin: v, ad: '', boyut: 0, mime: '' }); toast('Not eklendi'); changed();
    };
    async function addFiles(files) {
      let n = 0;
      for (const f of files) {
        if (f.size > MAX) { toast(`${esc(f.name)} 15 MB'tan büyük, eklenmedi`, { type: 'warn' }); continue; }
        const eid = nid(); const ok = await DB.KV.set(`ek:${eid}`, { buf: await f.arrayBuffer(), type: f.type || '' });
        if (!ok) { toast(`${esc(f.name)} tarayıcıya kaydedilemedi`, { type: 'error' }); continue; }
        DB.add('ekler', { id: eid, ...base(ds, id), tur: 'dosya', metin: '', ad: f.name, boyut: f.size, mime: f.type || '' }); n++;
      }
      if (n) { toast(`${n} doküman eklendi`); changed(); }
    }
    el.addEventListener('click', async (e) => {
      if (e.target.closest('[data-ek-save]')) { saveNote(); return; }
      const li = e.target.closest('[data-ek]'); if (!li) return; const x = DB.get('ekler', li.dataset.ek); if (!x) return;
      if (e.target.closest('[data-ek-dl]')) { const v = await DB.KV.get(`ek:${x.id}`); if (!v) { toast('Dosya bu tarayıcıda bulunamadı (başka bir bilgisayarda eklenmiş olabilir)', { type: 'warn', ms: 6000 }); return; } UI.download(x.ad, new Blob([v.buf], { type: v.type || x.mime || 'application/octet-stream' })); return; }
      if (e.target.closest('[data-ek-del]') && (await confirmBox(x.tur === 'dosya' ? 'Dokümanı Sil' : 'Notu Sil', `${x.tur === 'dosya' ? `<b>${esc(x.ad)}</b>` : 'Bu not'} silinecek.`, 'Sil', true))) { DB.remove('ekler', x.id); if (x.tur === 'dosya') DB.KV.del(`ek:${x.id}`); toast('Silindi'); changed(); }
    });
    el.addEventListener('keydown', (e) => { if (e.target.matches('[data-ek-nt]') && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); saveNote(); } });
    el.addEventListener('change', (e) => { if (e.target.matches('[data-ek-file]')) { const fs = [...e.target.files]; e.target.value = ''; addFiles(fs); } });
    el.addEventListener('dragover', (e) => { if (!e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); const z = el.querySelector('[data-ek-drop]'); z && z.classList.add('over'); });
    el.addEventListener('dragleave', (e) => { if (!el.contains(e.relatedTarget)) { const z = el.querySelector('[data-ek-drop]'); z && z.classList.remove('over'); } });
    el.addEventListener('drop', (e) => { if (!e.dataTransfer || !e.dataTransfer.files.length) return; e.preventDefault(); const z = el.querySelector('[data-ek-drop]'); z && z.classList.remove('over'); addFiles([...e.dataTransfer.files]); });
    draw();
    return el;
  };

  /* ---------------- Şube planları: kat planı, tahliye planı, erişilebilirlik planı (PDF) ---------------- */
  const PLAN = [['katPlani', 'Kat Planları', 'layers'], ['tahliye', 'Tahliye Planları', 'logout'], ['erisilebilirlik', 'Erişilebilirlik Planları', 'access']];
  E.PLAN = PLAN;
  const plans = (ds, id, k) => list(ds, id).filter((x) => x.tur === 'plan' && x.kategori === k);
  E.planCount = (ds, id) => list(ds, id).filter((x) => x.tur === 'plan').length;
  async function viewFile(x) {
    const v = await DB.KV.get(`ek:${x.id}`); if (!v) { toast('Dosya bu tarayıcıda bulunamadı (başka bir bilgisayarda yüklenmiş olabilir)', { type: 'warn', ms: 6000 }); return; }
    // Yalnızca PDF ve bilinen resim türleri portal içinde gösterilir; tür zorlanır (HTML / SVG içerik çalıştırılmaz)
    const t0 = String(v.type || x.mime || ''); const isPdf = /pdf/i.test(t0) || /\.pdf$/i.test(x.ad || ''); const img = /^image\/(png|jpe?g|webp|gif)$/i.test(t0) ? t0 : null;
    if (!isPdf && !img) { toast('Bu dosya türü portal içinde gösterilemiyor; dosyayı indirip açın', { type: 'warn' }); return; }
    const url = URL.createObjectURL(new Blob([v.buf], { type: isPdf ? 'application/pdf' : img }));
    const l = UI.modal({ title: esc(x.ad), icon: 'file', wide: true, body: `<div class="pdf-view">${isPdf ? `<iframe src="${url}" title="${esc(x.ad)}"></iframe>` : `<img src="${url}" alt="${esc(x.ad)}">`}</div>`, onClose: () => setTimeout(() => URL.revokeObjectURL(url), 1000) });
    l.el.classList.add('pdf-modal');
  }
  E.view = viewFile;
  E.planPanel = (ds, id, { readOnly = false } = {}) => {
    const el = document.createElement('div'); el.className = 'grid g-3 plan-grid';
    function draw() {
      el.innerHTML = PLAN.map(([k, l, ic]) => { const xs = plans(ds, id, k); return `<div class="card plan-card" data-plan="${k}"><div class="card-head"><h3>${icon(ic)} ${l} <span class="count-pill">${xs.length}</span></h3>${readOnly ? '' : `<div class="actions"><label class="btn btn-sm">${icon('upload', 'sm')}PDF Ekle<input type="file" accept="application/pdf,.pdf,image/*" multiple hidden data-plan-file="${k}"></label></div>`}</div><div class="card-body">${xs.length ? `<ul class="ek-list">${xs.map((x) => `<li data-ek="${esc(x.id)}"><span class="ek-file">${esc(ext(x.ad))}</span><div class="ek-t"><b>${esc(x.ad)}</b><small class="muted">${size(Number(x.boyut) || 0)} · ${esc(x.ekleyen)} · ${when(x.zaman)}</small></div><button class="icon-btn sm" type="button" data-pl="view" title="Görüntüle">${icon('eye', 'sm')}</button><button class="icon-btn sm" type="button" data-pl="dl" title="İndir">${icon('download', 'sm')}</button>${readOnly ? '' : `<button class="icon-btn sm" type="button" data-pl="del" title="Sil">${icon('trash', 'sm')}</button>`}</li>`).join('')}</ul>` : `<p class="muted" style="margin:0">${readOnly ? 'Henüz yüklenmedi.' : 'PDF yüklemek için “PDF Ekle”ye basın veya dosyayı buraya sürükleyin.'}</p>`}</div></div>`; }).join('');
    }
    async function addPlans(k, files) {
      let n = 0;
      for (const f of files) {
        if (f.size > MAX) { toast(`${esc(f.name)} 15 MB'tan büyük, eklenmedi`, { type: 'warn' }); continue; }
        if (/svg|html|xml|javascript/i.test(f.type) || /\.(svg|html?|xml|js)$/i.test(f.name) || (!/pdf|image\/(png|jpe?g|webp|gif)/i.test(f.type) && !/\.(pdf|png|jpe?g|webp|gif)$/i.test(f.name))) { toast(`${esc(f.name)} PDF değil, eklenmedi`, { type: 'warn' }); continue; }
        const eid = nid(); if (!(await DB.KV.set(`ek:${eid}`, { buf: await f.arrayBuffer(), type: f.type || 'application/pdf' }))) continue;
        DB.add('ekler', { id: eid, ...base(ds, id), tur: 'plan', kategori: k, metin: '', ad: f.name, boyut: f.size, mime: f.type || 'application/pdf' }); n++;
      }
      if (n) { toast(`${n} plan yüklendi`); draw(); }
    }
    el.addEventListener('change', (e) => { const k = e.target.dataset.planFile; if (k) { const fs = [...e.target.files]; e.target.value = ''; addPlans(k, fs); } });
    el.addEventListener('click', async (e) => {
      const t = e.target.closest('.plan-card .ek-t'); if (t) { const x = DB.get('ekler', t.closest('[data-ek]').dataset.ek); if (x) viewFile(x); return; }
      const b = e.target.closest('[data-pl]'); if (!b) return; const x = DB.get('ekler', b.closest('[data-ek]').dataset.ek); if (!x) return;
      if (b.dataset.pl === 'view') viewFile(x);
      if (b.dataset.pl === 'dl') { const v = await DB.KV.get(`ek:${x.id}`); if (v) UI.download(x.ad, new Blob([v.buf], { type: v.type || x.mime })); else toast('Dosya bu tarayıcıda bulunamadı', { type: 'warn' }); }
      if (b.dataset.pl === 'del' && (await confirmBox('Planı Sil', `<b>${esc(x.ad)}</b> silinecek.`, 'Sil', true))) { DB.remove('ekler', x.id); DB.KV.del(`ek:${x.id}`); draw(); }
    });
    if (!readOnly) {
      el.addEventListener('dragover', (e) => { if (e.target.closest('[data-plan]') && e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
      el.addEventListener('drop', (e) => { const c = e.target.closest('[data-plan]'); if (!c || !e.dataTransfer.files.length) return; e.preventDefault(); addPlans(c.dataset.plan, [...e.dataTransfer.files]); });
    }
    draw();
    return el;
  };
})();
