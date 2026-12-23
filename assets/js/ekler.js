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
  const list = (ds, id) => DB.grup('ekler', 'kayit', id).filter((x) => x.ds === ds).sort((a, b) => (a.zaman < b.zaman ? 1 : -1));
  E.list = list;
  const ayri = (x) => x.tur === 'plan' || x.tur === 'foto'; // planlar ve fotoğraflar kendi bölümünde
  E.count = (ds, id) => list(ds, id).filter((x) => !ayri(x)).length;
  /* Dosya silme: kayıt silinir, dosyanın kendisi bir gün saklanır; "Geri Al" ile kayıt dönerse dosya da yerinde olur.
     Süresi dolan ve kaydı dönmeyen dosyalar açılışta temizlenir. Kaydı başkası düzenliyorsa hiçbir şey silinmez. */
  const COP = 'ekCop';
  function kaldir(x) { if (!DB.remove('ekler', x.id)) return false; if (x.tur !== 'not') { const c = DB.LS.get(COP, {}) || {}; c[x.id] = Date.now(); DB.LS.set(COP, c); } return true; }
  setTimeout(async () => { if (!DB.hasData()) return; const c = DB.LS.get(COP, {}) || {}; let n = 0; for (const [id, z] of Object.entries(c)) { if (DB.get('ekler', id)) { delete c[id]; n++; } else if (Date.now() - z > 864e5) { await DB.KV.del(`ek:${id}`); delete c[id]; n++; } } if (n) DB.LS.set(COP, c); }, 9000);
  const nid = () => `EK${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const size = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  const ext = (n) => (String(n).split('.').pop() || 'DOS').slice(0, 4).toUpperCase();
  const when = (z) => new Date(z).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const base = (ds, id) => ({ ds, kayit: String(id), ekleyen: DB.ME.ad, sicil: String(DB.ME.sicil), zaman: new Date().toISOString() });

  /* ---------------- Not düzenleme ve düzenleme tarihçesi ----------------
     Notu ekleyen kişi ve yönetici rolleri notu silmeden düzenler. Her düzenlemede kim, ne zaman ve önceki metin notun
     "duzen" alanına yazılır (metin olarak tutulur ki Excel yedeğine de girsin). */
  const D = E.duzen = {};
  const KISALT = 1000, EN_COK = 20;
  D.liste = (x) => { try { const l = JSON.parse((x && x.duzen) || '[]'); return Array.isArray(l) ? l.filter((e) => e && e.zaman) : []; } catch (e) { return []; } };
  D.ekle = (x, eski, not) => { let l = D.liste(x).concat([{ kim: DB.ME.ad, sicil: String(DB.ME.sicil), zaman: new Date().toISOString(), ...(eski == null ? {} : { eski: String(eski).slice(0, KISALT) }), ...(not ? { not } : {}) }]).slice(-EN_COK); while (l.length > 1 && JSON.stringify(l).length > 30000) l = l.slice(1); return JSON.stringify(l); };
  D.izin = (sicil) => String(sicil) === String(DB.ME.sicil) || APP.isYonetici();
  D.html = (x) => { const l = D.liste(x); if (!l.length) return ''; const s = l[l.length - 1]; return `<details class="nd-gec"><summary>${icon('history', 'sm')}<span>Düzenlendi: ${when(s.zaman)} · ${esc(s.kim)}${l.length > 1 ? ` · ${l.length} kez` : ''}</span></summary><div class="nd-l">${l.slice().reverse().map((e) => `<div><small>${when(e.zaman)} · ${esc(e.kim)}</small>${e.not ? `<p>${esc(e.not)}</p>` : ''}${e.eski != null ? `<p><i>Önceki metin:</i> ${esc(e.eski)}</p>` : ''}</div>`).join('')}</div></details>`; };
  D.dugme = (ek = '') => `<button class="icon-btn sm" type="button" ${ek} title="Notu düzenle" aria-label="Notu düzenle">${icon('edit', 'sm')}</button>`;
  // kaydet(metin, pencere) → false dönerse pencere açık kalır
  D.pencere = ({ baslik = 'Notu Düzenle', metin, ek = '', enAz = 1, kaydet }) => {
    const foot = document.createElement('div'); foot.style.display = 'contents'; foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('save', 'sm')}Kaydet</button>`;
    const m = UI.modal({ title: esc(baslik), icon: 'edit', foot, body: `<div class="field"><label for="nd_m">Not <span class="req">*</span></label><textarea class="textarea" id="nd_m" style="min-height:120px">${esc(metin)}</textarea></div>${ek}<p class="muted" style="font-size:12.5px;margin:10px 0 0">Düzenleme tarihi, düzenleyen kişi ve önceki metin notun altındaki tarihçeye yazılır.</p>` });
    const ta = m.el.querySelector('#nd_m'); const tamam = () => { const v = ta.value.trim(); if (v.length < enAz) { ta.classList.add('invalid'); ta.focus(); toast('Not boş bırakılamaz', { type: 'error' }); return; } if (kaydet(v, m) !== false) m.close(); };
    foot.querySelector('[data-ok]').onclick = tamam; ta.addEventListener('input', () => ta.classList.remove('invalid')); ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); tamam(); } });
    return m;
  };

  E.panel = (ds, id, { onChange } = {}) => {
    const el = document.createElement('div'); el.className = 'card ek-card';
    const changed = () => { draw(); if (onChange) onChange(); };
    function draw() {
      const xs = list(ds, id).filter((x) => !ayri(x));
      el.innerHTML = `<div class="card-head"><h3>${icon('file')} Ekler ve Notlar <span class="count-pill">${xs.length}</span></h3></div><div class="card-body">${ds === 'gorevler' && FIRMADONUS.acik(DB.get(ds, id)) ? `<p class="muted ic-not">${icon('lock', 'sm')}Bu bölüm yalnızca kurum içinde görünür. Firmayla paylaşmak için Firma Dönüşleri sekmesini kullanın.</p>` : ''}
        <div class="ek-add"><textarea class="textarea" data-ek-nt placeholder="Not yazın… (Ctrl + Enter ile ekle)"></textarea>
          <div class="row ek-add-b"><label class="btn btn-sm">${icon('upload', 'sm')}Ek Doküman Ekle<input type="file" multiple hidden data-ek-file></label><span class="grow"></span><button class="btn btn-sm btn-primary" type="button" data-ek-save>${icon('send', 'sm')}Notu Ekle</button></div></div>
        <div class="ek-drop" data-ek-drop>${icon('upload', 'sm')} Dosyaları buraya sürükleyip bırakabilirsiniz (dosya başına en fazla 15 MB)</div>
        ${xs.length ? `<ul class="ek-list">${xs.map((x) => `<li data-ek="${esc(x.id)}">${x.tur === 'dosya' ? `<span class="ek-file">${esc(ext(x.ad))}</span>` : `<span class="ek-ic">${icon('edit', 'sm')}</span>`}<div class="ek-t">${x.tur === 'dosya' ? `<b>${esc(x.ad)}</b> <small class="muted">${size(Number(x.boyut) || 0)}</small>` : `<p>${esc(x.metin)}</p>`}<small class="muted">${esc(x.ekleyen)} · ${when(x.zaman)}</small>${x.tur === 'not' ? D.html(x) : ''}</div>${x.tur === 'not' && D.izin(x.sicil) ? D.dugme('data-ek-duz') : ''}${x.tur === 'dosya' ? `<button class="icon-btn sm" type="button" data-ek-dl title="İndir" aria-label="İndir">${icon('download', 'sm')}</button>` : ''}${String(x.sicil) === String(DB.ME.sicil) ? `<button class="icon-btn sm" type="button" data-ek-del title="Sil" aria-label="Sil">${icon('trash', 'sm')}</button>` : ''}</li>`).join('')}</ul>` : '<p class="muted ek-empty">Henüz not veya ek doküman yok.</p>'}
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
      if (e.target.closest('[data-ek-duz]') && D.izin(x.sicil)) {
        D.pencere({ metin: x.metin, kaydet: (v) => {
          const g = DB.get('ekler', x.id); if (!g) { toast('Bu not silinmiş', { type: 'warn' }); return true; } if (v === g.metin) return true;
          if (!DB.update('ekler', g.id, { metin: v, duzen: D.ekle(g, g.metin) })) return false;
          APP.undoToast('Not güncellendi', () => { if (el.isConnected) changed(); else APP.rerender(); }); changed(); return true;
        } }); return;
      }
      if (e.target.closest('[data-ek-dl]')) { const v = await DB.KV.get(`ek:${x.id}`); if (!v) { toast('Dosya bu tarayıcıda bulunamadı (başka bir bilgisayarda eklenmiş olabilir)', { type: 'warn', ms: 6000 }); return; } UI.download(x.ad, new Blob([v.buf], { type: v.type || x.mime || 'application/octet-stream' })); return; }
      if (e.target.closest('[data-ek-del]') && (await confirmBox(x.tur === 'dosya' ? 'Dokümanı Sil' : 'Notu Sil', `${x.tur === 'dosya' ? `<b>${esc(x.ad)}</b>` : 'Bu not'} silinecek.`, 'Sil', true))) { if (!kaldir(x)) return; APP.undoToast('Silindi', () => { if (el.isConnected) changed(); else APP.rerender(); }); changed(); }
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
      if (b.dataset.pl === 'del' && (await confirmBox('Planı Sil', `<b>${esc(x.ad)}</b> silinecek.`, 'Sil', true))) { if (!kaldir(x)) return; APP.undoToast('Plan silindi', () => { if (el.isConnected) draw(); else APP.rerender(); }); draw(); }
    });
    if (!readOnly) {
      el.addEventListener('dragover', (e) => { if (e.target.closest('[data-plan]') && e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
      el.addEventListener('drop', (e) => { const c = e.target.closest('[data-plan]'); if (!c || !e.dataTransfer.files.length) return; e.preventDefault(); addPlans(c.dataset.plan, [...e.dataTransfer.files]); });
    }
    draw();
    return el;
  };

  /* ---------------- Şube fotoğrafları ----------------
     Fotoğraf yüklenirken küçültülür (en fazla 1920 px) ve yeniden kodlanır; konum gibi gizli dosya bilgileri silinir.
     Liste DB.ekler'de (tur: 'foto'), görüntü ve küçük önizleme tarayıcıda (DB.KV) tutulur. */
  const FOTO_K = ['Dış Cephe', 'Giriş', 'Gişe ve Banko', 'İç Mekan', 'Bankamatik', 'Kasa ve Arşiv', 'Tadilat Öncesi', 'Tadilat Sonrası', 'Diğer'];
  E.FOTO_K = FOTO_K;
  const fotos = (ds, id) => list(ds, id).filter((x) => x.tur === 'foto').sort((a, b) => (b.kapak ? 1 : 0) - (a.kapak ? 1 : 0));
  E.fotoCount = (ds, id) => fotos(ds, id).length;
  const toBlob = (c, q) => new Promise((r) => c.toBlob(r, 'image/jpeg', q));
  async function kucult(file) {
    const bm = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null); if (!bm) return null;
    const ciz = (max) => { const o = Math.min(1, max / Math.max(bm.width, bm.height)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bm.width * o)); c.height = Math.max(1, Math.round(bm.height * o)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(bm, 0, 0, c.width, c.height); return c; };
    const b = ciz(1920); const big = await toBlob(b, 0.85); const kc = await toBlob(ciz(520), 0.8); const w = b.width, h = b.height; bm.close && bm.close();
    if (!big || !kc) return null; return { buf: await big.arrayBuffer(), kucuk: await kc.arrayBuffer(), type: 'image/jpeg', w, h };
  }
  // Görüntü adresleri: sayfa değişince bırakılır
  const adres = (buf) => URL.createObjectURL(new Blob([buf], { type: 'image/jpeg' }));
  E.kapakUrl = async (ds, id) => { const f = fotos(ds, id)[0]; if (!f) return null; const v = await DB.KV.get(`ek:${f.id}`); return v && (v.kucuk || v.buf) ? adres(v.kucuk || v.buf) : null; };
  E.fotoPanel = (ds, id, { readOnly = false, onChange } = {}) => {
    const el = document.createElement('div'); el.className = 'card foto-card'; let kat = ''; let cizim = 0;
    const degisti = () => { draw(); if (onChange) onChange(); };
    function draw() {
      const tum = fotos(ds, id); const ks = FOTO_K.filter((k) => tum.some((x) => (x.kategori || 'Diğer') === k)); if (kat && !ks.includes(kat)) kat = '';
      const xs = kat ? tum.filter((x) => (x.kategori || 'Diğer') === kat) : tum;
      const ekle = (cls, t) => `<label class="btn ${cls}">${icon('camera', 'sm')}${t}<input type="file" accept="image/*" multiple hidden data-foto-file></label>`;
      el.innerHTML = `<div class="card-head"><h3>${icon('image')} Şube Fotoğrafları <span class="count-pill">${tum.length}</span></h3>${readOnly || !tum.length ? '' : `<div class="actions">${ekle('btn-sm btn-primary', 'Fotoğraf Ekle')}</div>`}</div><div class="card-body">
        ${ks.length > 1 ? `<div class="foto-kat">${[['', 'Tümü', tum.length], ...ks.map((k) => [k, k, tum.filter((x) => (x.kategori || 'Diğer') === k).length])].map(([v, l, n]) => `<button type="button" class="chip ${kat === v ? 'on' : ''}" data-foto-k="${esc(v)}">${esc(l)} <span class="n">${n}</span></button>`).join('')}</div>` : ''}
        ${xs.length ? `<div class="foto-grid">${xs.map((x, i) => `<figure class="foto" style="--i:${Math.min(i, 12)}"><button type="button" class="foto-img" data-foto="${esc(x.id)}" aria-label="${esc(x.metin || x.kategori || 'Fotoğraf')} · büyüt"><span class="skeleton"></span></button>${x.kapak ? `<span class="foto-kapak">${icon('star', 'sm')}Kapak</span>` : ''}<figcaption><b>${esc(x.metin || x.kategori || 'Fotoğraf')}</b><small>${esc(x.metin ? `${x.kategori || 'Diğer'} · ` : '')}${esc(x.ekleyen)} · ${UI.fmtDate(String(x.zaman).slice(0, 10))}</small></figcaption>${readOnly ? '' : `<div class="foto-acts"><button type="button" class="icon-btn sm" data-foto-a="kapak" data-id="${esc(x.id)}" title="${x.kapak ? 'Kapaktan çıkar' : 'Kapak yap'}" aria-label="${x.kapak ? 'Kapaktan çıkar' : 'Kapak yap'}">${icon('star', 'sm')}</button><button type="button" class="icon-btn sm" data-foto-a="duz" data-id="${esc(x.id)}" title="Düzenle" aria-label="Düzenle">${icon('edit', 'sm')}</button><button type="button" class="icon-btn sm" data-foto-a="sil" data-id="${esc(x.id)}" title="Sil" aria-label="Sil">${icon('trash', 'sm')}</button></div>`}</figure>`).join('')}</div>`
          : readOnly ? '<div class="empty"><b>Henüz fotoğraf yüklenmedi</b></div>' : `<div class="foto-bos">${icon('image', 'lg')}<b>Bu şubenin fotoğrafı henüz yok</b><span class="muted">Cephe, giriş, gişe ve tadilat fotoğraflarını buraya sürükleyin veya seçin. Telefonda doğrudan kamerayla çekebilirsiniz.</span>${ekle('btn-primary', 'Fotoğraf Ekle')}</div>`}
        ${readOnly || !tum.length ? '' : '<p class="muted foto-ipucu">Fotoğrafları bu alana sürükleyip bırakabilirsiniz. Yıldızlı fotoğraf şube kartının kapağı olur.</p>'}</div>`;
      const no = ++cizim; // hızlı kategori değişiminde eski çizimin görüntüleri yok sayılır; görüntü yüklenince adresi bellekten bırakılır
      xs.forEach(async (x) => { const v = await DB.KV.get(`ek:${x.id}`); if (no !== cizim) return; const b = el.querySelector(`[data-foto="${CSS.escape(x.id)}"]`); if (!b) return; if (!v) { b.innerHTML = `<span class="foto-yok">${icon('image')}<small>Bu tarayıcıda yok</small></span>`; return; } const u = adres(v.kucuk || v.buf); const im = new Image(); im.alt = x.metin || x.kategori || ''; im.onload = () => { b.innerHTML = ''; b.appendChild(im); URL.revokeObjectURL(u); }; im.onerror = () => URL.revokeObjectURL(u); im.src = u; });
    }
    async function ekleDosya(files) {
      const fs = files.filter((f) => /^image\//i.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name)); if (!fs.length) { toast('Yalnızca fotoğraf dosyaları eklenebilir', { type: 'warn' }); return; }
      let n = 0; el.classList.add('yukleniyor'); const ilk = !fotos(ds, id).length;
      for (const f of fs) {
        if (/svg/i.test(f.type) || f.size > 40 * 1024 * 1024) { toast(`${esc(f.name)} eklenmedi (desteklenmeyen tür veya 40 MB üstü)`, { type: 'warn' }); continue; }
        const v = await kucult(f); if (!v) { toast(`${esc(f.name)} açılamadı; JPG, PNG veya WebP olarak kaydedip yeniden deneyin`, { type: 'warn', ms: 6000 }); continue; }
        const eid = nid(); if (!(await DB.KV.set(`ek:${eid}`, v))) { toast('Tarayıcının depolama alanı dolu, fotoğraf kaydedilemedi', { type: 'error', ms: 6000 }); break; }
        DB.add('ekler', { id: eid, ...base(ds, id), tur: 'foto', kategori: kat || 'Diğer', metin: '', ad: f.name, boyut: v.buf.byteLength, mime: v.type, kapak: ilk && !n }); n++;
      }
      el.classList.remove('yukleniyor'); if (n) { toast(`${n} fotoğraf eklendi`); degisti(); }
    }
    function duzenle(x) {
      const foot = document.createElement('div'); foot.style.display = 'contents'; foot.innerHTML = '<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>Kaydet</button>';
      const m = UI.modal({ title: 'Fotoğraf Bilgisi', icon: 'image', body: `<div class="field"><label for="ft_m">Başlık</label><input class="input" id="ft_m" maxlength="120" value="${esc(x.metin || '')}" placeholder="Örn. Yeni cephe tabelası"></div><div class="field" style="margin-top:12px"><label for="ft_k">Bölüm</label><select class="select" id="ft_k">${FOTO_K.map((k) => `<option ${k === (x.kategori || 'Diğer') ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></div>`, foot });
      foot.querySelector('[data-ok]').onclick = () => { DB.update('ekler', x.id, { metin: m.el.querySelector('#ft_m').value.trim(), kategori: m.el.querySelector('#ft_k').value }); m.close(); degisti(); };
    }
    async function sil(x) {
      if (!kaldir(x)) return; APP.undoToast('Fotoğraf silindi', () => { if (el.isConnected) degisti(); else APP.rerender(); }); degisti();
    }
    // Büyük görünüm: oklar, klavye ve parmakla kaydırma
    function buyut(fid) {
      const tum = fotos(ds, id).filter((x) => !kat || (x.kategori || 'Diğer') === kat); if (!tum.length) return; let i = Math.max(0, tum.findIndex((x) => x.id === fid)); let url = ''; let sira = 0;
      const l = UI.modal({ title: 'Fotoğraf', icon: 'image', wide: true, body: `<div class="foto-big"><button type="button" class="icon-btn" data-g="-1" aria-label="Önceki">${icon('chevRight')}</button><div class="foto-sahne"></div><button type="button" class="icon-btn" data-g="1" aria-label="Sonraki">${icon('chevRight')}</button></div><div class="foto-alt"><span data-say class="muted num"></span><span class="grow"></span><button type="button" class="btn btn-sm" data-g="in">${icon('download', 'sm')}İndir</button></div>`, onClose: () => { document.removeEventListener('keydown', tus, true); setTimeout(() => URL.revokeObjectURL(url), 500); } });
      l.el.classList.add('pdf-modal'); const sahne = l.el.querySelector('.foto-sahne');
      const git = async (d) => {
        i = (i + d + tum.length) % tum.length; const x = tum[i]; l.el.querySelector('h3').textContent = x.metin || x.kategori || 'Fotoğraf'; l.el.querySelector('[data-say]').textContent = `${i + 1} / ${tum.length} · ${x.kategori || 'Diğer'} · ${x.ekleyen} · ${UI.fmtDate(String(x.zaman).slice(0, 10))}`;
        l.el.querySelectorAll('[data-g="-1"],[data-g="1"]').forEach((b) => { b.style.visibility = tum.length > 1 ? '' : 'hidden'; });
        const no = ++sira; const v = await DB.KV.get(`ek:${x.id}`); if (no !== sira) return; if (!v) { sahne.innerHTML = '<p class="muted">Fotoğraf bu tarayıcıda bulunamadı.</p>'; return; }
        const eski = url; url = adres(v.buf); const im = new Image(); im.alt = x.metin || x.kategori || ''; im.className = d < 0 ? 'geri' : d > 0 ? 'ileri' : ''; im.onload = () => { sahne.innerHTML = ''; sahne.appendChild(im); if (eski) URL.revokeObjectURL(eski); }; im.src = url;
      };
      const tus = (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); git(e.key === 'ArrowLeft' ? -1 : 1); } }; document.addEventListener('keydown', tus, true);
      l.el.addEventListener('click', async (e) => { const b = e.target.closest('[data-g]'); if (!b) return; if (b.dataset.g === 'in') { const v = await DB.KV.get(`ek:${tum[i].id}`); if (v) UI.download(`${id}-${(tum[i].metin || tum[i].kategori || 'foto').replace(/[\\/:*?"<>|]/g, ' ')}.jpg`, new Blob([v.buf], { type: 'image/jpeg' })); return; } git(+b.dataset.g); });
      let x0 = null; sahne.addEventListener('pointerdown', (e) => { x0 = e.clientX; }); sahne.addEventListener('pointerup', (e) => { if (x0 != null && Math.abs(e.clientX - x0) > 40 && tum.length > 1) git(e.clientX < x0 ? 1 : -1); x0 = null; });
      git(0);
    }
    el.addEventListener('change', (e) => { if (e.target.matches('[data-foto-file]')) { const fs = [...e.target.files]; e.target.value = ''; ekleDosya(fs); } });
    el.addEventListener('click', (e) => {
      const k = e.target.closest('[data-foto-k]'); if (k) { kat = k.dataset.fotoK; draw(); return; }
      const a = e.target.closest('[data-foto-a]'); if (a) { const x = DB.get('ekler', a.dataset.id); if (!x) return; if (a.dataset.fotoA === 'sil') sil(x); if (a.dataset.fotoA === 'duz') duzenle(x); if (a.dataset.fotoA === 'kapak') { const ac = !x.kapak; fotos(ds, id).forEach((y) => { if (y.kapak && y !== x) DB.update('ekler', y.id, { kapak: false }); }); DB.update('ekler', x.id, { kapak: ac }); toast(ac ? 'Kapak fotoğrafı seçildi' : 'Kapak kaldırıldı'); degisti(); } return; }
      const f = e.target.closest('[data-foto]'); if (f) buyut(f.dataset.foto);
    });
    if (!readOnly) {
      el.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); el.classList.add('over'); } });
      el.addEventListener('dragleave', (e) => { if (!el.contains(e.relatedTarget)) el.classList.remove('over'); });
      el.addEventListener('drop', (e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); el.classList.remove('over'); ekleDosya([...e.dataTransfer.files]); });
    }
    draw(); return el;
  };
})();
