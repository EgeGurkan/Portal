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
  E.count = (ds, id) => list(ds, id).length;
  const nid = () => `EK${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const size = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  const ext = (n) => (String(n).split('.').pop() || 'DOS').slice(0, 4).toUpperCase();
  const when = (z) => new Date(z).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const base = (ds, id) => ({ ds, kayit: String(id), ekleyen: DB.ME.ad, sicil: String(DB.ME.sicil), zaman: new Date().toISOString() });

  E.panel = (ds, id, { onChange } = {}) => {
    const el = document.createElement('div'); el.className = 'card ek-card';
    const changed = () => { draw(); if (onChange) onChange(); };
    function draw() {
      const xs = list(ds, id);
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
})();
