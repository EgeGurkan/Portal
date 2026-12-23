/* =========================================================
   Atölye: kodsuz akıllı veri tablosu
   - Sütun başlığına doğal dilde yazılan kavram için alan kimliği önerir
   - Seçilen alan: tüm kayıtlar için listelenir ya da soldaki sütundaki
     şube kodu / adına göre eşleştirilip getirilir (DÜŞEYARA mantığı)
   - Hücre, satır ve sütun renklendirme; sütunları sürükle-bırak; satır/sütun silme
   - Filtre, iki sütun karşılaştırma, .xlsx içe / dışa aktarma
   - Kaydet / paylaş: çalışmalar DB.atolyeler tablosunda (Excel'de Atölyeler sekmesi) tutulur;
     paylaşılanlar herkesin “Paylaşılanlar” listesinde görünür ve otomatik rapora eklenebilir
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, fmtInt, fmtDate, toast, modal, confirmBox, norm } = UI;
  const LS = DB.LS;
  const A = window.ATOLYE = {};
  const PAGE = 100;
  const COLORS = [['yesil', 'Yeşil', '#1baf7a'], ['sari', 'Sarı', '#eda100'], ['kirmizi', 'Kırmızı', '#e34948'], ['mavi', 'Mavi', '#2a78d6'], ['mor', 'Mor', '#6250d6']];
  const COLOR = Object.fromEntries(COLORS.map(([k, l, h]) => [k, { l, h }]));
  const blank = () => ({ cols: [], rows: [], f: {}, page: 1, cmp: null, onlyDiff: false, seq: 1, colColor: {}, meta: null });
  let S = load();
  function load() { const s = LS.get('atolye', null); return s && Array.isArray(s.cols) ? { ...blank(), ...s } : blank(); }
  const save = () => { if (!LS.trySet('atolye', S)) toast('Atölye tablosu tarayıcı depolamasına sığmadı; Kaydet ile saklayın veya Excel\'e aktarın.', { type: 'warn', ms: 7000 }); };
  const uid = () => `c${S.seq++}`;
  let tab = 'tablo'; // tablo | kayitli | paylasilan

  /* ---------------- Değer hesaplama ---------------- */
  const ID_FIELDS = ['kod', 'ad', 'id', 'no', 'talepNo', 'isEmriNo', 'gorevNo', 'talNo', 'sicil', 'policeNo'];
  const idx = {};
  function index(ds) {
    if (idx[ds]) return idx[ds];
    const m = new Map(); const fs = [DB.KEYS[ds], ...ID_FIELDS.filter((f) => f !== DB.KEYS[ds])];
    DB[ds].forEach((r) => fs.forEach((f) => { const v = r[f]; if (v != null && v !== '') { const k = norm(String(v)).trim(); if (!m.has(k)) m.set(k, r); } }));
    return (idx[ds] = m);
  }
  const colDef = (ds, key) => (PAGES.COLS[ds] || []).find((c) => c.key === key);
  function fmt(c, r) {
    const v = r[c.key]; if (Array.isArray(v)) return v.length;
    const d = colDef(c.ds, c.key); if (d && !d.value) return UI.cellText(d, r);
    return v == null ? '' : typeof v === 'boolean' ? (v ? 'Evet' : 'Hayır') : v;
  }
  const byId = (id) => S.cols.find((c) => c.id === id);
  // raw: sayısal alanlarda biçimlenmemiş sayı döner (sıralama, hesap ve Excel çıktısı için)
  function value(row, c, depth = 0, raw = false) {
    if (c.type !== 'field') return row.v[c.id] ?? '';
    let rec = null;
    if (c.mode === 'lookup') { const src = byId(c.src); if (!src || depth > 5) return ''; const k = norm(String(value(row, src, depth + 1))).trim(); if (!k) return ''; rec = index(c.ds).get(k) || null; if (!rec) return '#YOK'; }
    else if (c.mode === 'rel') { const base = row.ref ? DB.get(row.ref.ds, row.ref.key) : null; const fk = base && base[c.via]; rec = fk != null && fk !== '' ? DB.get(c.ds, fk) || null : null; if (!rec) return base ? '#YOK' : ''; } // bağlı kayıt (ör. şubenin binası)
    else rec = row.ref && row.ref.ds === c.ds ? DB.get(c.ds, row.ref.key) : null;
    if (!rec) return '';
    if (raw) { const rv = rec[c.key]; if (typeof rv === 'number' || (rv !== '' && rv != null && !Array.isArray(rv) && Number.isFinite(Number(rv)))) return Number(rv); }
    return fmt(c, rec);
  }
  const isNumCol = (c) => c.type === 'field' && (() => { const d = colDef(c.ds, c.key); return d && ['num', 'money', 'int'].includes(d.type); })();
  const differs = (row, a, b) => norm(String(value(row, a))).trim() !== norm(String(value(row, b))).trim();
  function rowsView() {
    let rows = S.rows.map((row, i) => ({ row, i }));
    Object.entries(S.f || {}).forEach(([id, q]) => { const c = byId(id); if (!c || !String(q).trim()) return; const n = norm(String(q).trim()); rows = rows.filter(({ row }) => norm(String(value(row, c))).includes(n)); });
    if (S.cmp && S.onlyDiff) { const [a, b] = S.cmp.map(byId); if (a && b) rows = rows.filter(({ row }) => differs(row, a, b)); }
    if (S.sort) { const c = byId(S.sort.id); if (c) { const dir = S.sort.dir === 'desc' ? -1 : 1; rows.sort((x, y) => { const a = value(x.row, c, 0, true), b = value(y.row, c, 0, true); const na = Number(a), nb = Number(b); if (a !== '' && b !== '' && Number.isFinite(na) && Number.isFinite(nb)) return (na - nb) * dir; return String(a).localeCompare(String(b), 'tr', { numeric: true }) * dir; }); } }
    return rows;
  }
  // Hücre rengi: hücre > satır > sütun
  const cellColor = (row, c) => (row.c || {})[c.id] || row.rc || (S.colColor || {})[c.id] || '';
  // Kayıtlı bir tanımı tablo verisine çevirir (otomatik rapor ve dışa aktarma için)
  A.compute = (tanim) => {
    const prev = S; S = { ...blank(), ...tanim }; Object.keys(idx).forEach((k) => delete idx[k]);
    try {
      const view = rowsView();
      return { cols: S.cols.map((c) => ({ label: c.title, type: isNumCol(c) ? 'num' : 'text' })), rows: view.map(({ row }) => S.cols.map((c) => { const v = value(row, c, 0, isNumCol(c)); const n = Number(v); return isNumCol(c) && v !== '' && Number.isFinite(n) ? n : v; })) };
    } finally { S = prev; Object.keys(idx).forEach((k) => delete idx[k]); }
  };

  /* ---------------- Asistan komutu: sütunları kavramdan kur ----------------
     "ilk sütunda şube kodu, ikinci sütunda çalışma ruhsatı" → her kavram için alan kimliği bulunur, ilk sütunun tablosu
     satırları belirler; başka tablodaki alanlar ilk sütuna göre eşleştirilir. Bulunamayan kavram serbest metin sütunu olur. */
  const CSYN = [[/\b(metrekare|metre kare|m2)\b/g, 'm²'], [/\bkodu\b/g, 'kodu'], [/\badi\b/g, 'adı']];
  // Tablolar arası bağlar: satırın kendi kaydındaki anahtar alanla diğer tablodaki kayıt bulunur
  const REL = { subeler: { binalar: 'binaId' }, gayrimenkuller: { binalar: 'binaId' }, projeler: { binalar: 'binaId', subeler: 'kullaniciKodu' }, talepler: { subeler: 'subeKod' }, faturalar: { projeler: 'projeKod' }, satinAlma: { projeler: 'projeKod' }, bolumler: { binalar: 'binaId', gayrimenkuller: 'gayrimenkulNo', subeler: 'birimKodu' }, dask: { gayrimenkuller: 'gayrimenkulNo' }, vergi: { gayrimenkuller: 'gayrimenkulNo' } };
  const BUILD_DS = ['subeler', 'binalar', 'gayrimenkuller', 'projeler', 'faturalar', 'talepler', 'isEmirleri', 'gorevler', 'satinAlma', 'dask', 'vergi', 'beyanlar', 'bolumler', 'tedarikciler', 'firmalar'];
  function findField(concept, prefer) {
    let n = norm(concept); CSYN.forEach(([re, to]) => { n = n.replace(re, norm(to)); }); n = n.replace(/[^a-z0-9²\s/]/g, ' ').replace(/\s+/g, ' ').trim(); if (!n) return null;
    const toks = n.split(' ').filter((t) => t.length > 1 || t === '²');
    let best = null;
    EXCEL.catalog().forEach((x) => {
      if (!BUILD_DS.includes(x.ds)) return; // kullanıcı, not, değişiklik gibi yardımcı tablolar sütun kaynağı olmaz
      const l = norm(x.label).replace(/\/\s*birim/g, '').replace(/[()]/g, ' ').replace(/[^a-z0-9²\s/]/g, ' ').replace(/\s+/g, ' ').trim(); const lid = String(x.id).replace(/_/g, ' ');
      let s = 0;
      if (l === n || lid === n) s = 100;
      else if (l.includes(n) || (n.includes(l) && l.length >= 4)) s = 55;
      else { const lt = l.split(/[\s/]+/).concat(lid.split(' ')); const hit = toks.filter((t) => lt.some((w) => w === t || (t.length >= 4 && w.length >= 4 && (w.startsWith(t) || t.startsWith(w))))).length; s = toks.length ? (hit / toks.length) * 42 : 0; if (hit < toks.length) s *= 0.6; }
      if (!s) return; if (prefer && x.ds === prefer) s += 30;
      if (!best || s > best.s) best = { x, s };
    });
    return best && best.s >= 20 ? best.x : null;
  }
  A.findField = findField;
  A.build = (concepts) => {
    const nt = norm(concepts.join(' '));
    let pref = /\bsube/.test(nt) ? 'subeler' : /\bbina/.test(nt) ? 'binalar' : /\bproje/.test(nt) ? 'projeler' : /gayrimenkul|tasinmaz/.test(nt) ? 'gayrimenkuller' : /\bgorev/.test(nt) ? 'gorevler' : /fatura/.test(nt) ? 'faturalar' : null;
    const found = concepts.map((c) => { const f = findField(c, pref); if (f && !pref) pref = f.ds; return { c, f }; });
    const first = found.find((x) => x.f); if (!first) return { ok: false, miss: concepts };
    const base = first.f.ds; S = blank(); sel.clear();
    S.rows = DB[base].map((r) => ({ ref: { ds: base, key: String(r[DB.KEYS[base]]) }, v: {}, c: {} }));
    let srcId = null;
    found.forEach(({ c, f }) => {
      if (!f) { S.cols.push({ id: uid(), type: 'text', title: c.charAt(0).toLocaleUpperCase('tr-TR') + c.slice(1) }); return; }
      const via = (REL[base] || {})[f.ds];
      const col = { id: uid(), type: 'field', title: f.label, ds: f.ds, key: f.key, table: f.table, mode: f.ds === base ? 'list' : via ? 'rel' : 'lookup' };
      if (col.mode === 'rel') col.via = via; else if (col.mode === 'lookup') col.src = srcId; else if (!srcId) srcId = col.id;
      S.cols.push(col);
    });
    tab = 'tablo'; save(); Object.keys(idx).forEach((k) => delete idx[k]);
    return { ok: true, ds: base, n: S.rows.length, cols: found.map(({ c, f }) => ({ kavram: c, alan: f ? f.label : null, id: f ? f.id : null, tablo: f ? f.table : null })) };
  };

  /* ---------------- Kayıtlı / paylaşılan çalışmalar ---------------- */
  const me = () => String(DB.ME.sicil);
  const mine = () => DB.atolyeler.filter((x) => String(x.olusturanSicil) === me());
  // Paylaşılanlar: herkesin paylaştığı çalışmalar (kendi paylaştıklarınız da "Siz" etiketiyle görünür)
  const shared = () => DB.atolyeler.filter((x) => x.paylasim === 'Paylaşıldı');
  const parseT = (x) => { try { return JSON.parse(x.tanim); } catch (e) { return null; } };
  A.list = () => DB.atolyeler.filter((x) => String(x.olusturanSicil) === me() || x.paylasim === 'Paylaşıldı');
  const nextId = () => DB.siradaki('atolyeler', () => `ATL-${DB.atolyeler.reduce((m, x) => Math.max(m, +String(x.id).split('-')[1] || 0), 0) + 1}`);
  function saveDialog(asNew) {
    if (!S.cols.length) { toast('Kaydetmek için önce sütun ekleyin', { type: 'warn' }); return; }
    const cur = !asNew && S.meta && DB.get('atolyeler', S.meta.id); const own = cur && String(cur.olusturanSicil) === me();
    const v = own ? cur : { ad: S.meta && S.meta.ad ? `${S.meta.ad} (kopya)` : '', aciklama: '', paylasim: 'Özel' };
    const foot = document.createElement('div'); foot.style.display = 'contents';
    // Kendi çalışmanızda iki seçenek: üzerine kaydet veya yeni kopya. Ad değiştirilirse varsayılan seçenek yeni kopyadır.
    foot.innerHTML = `<button class="btn" data-close>Vazgeç</button>${own ? `<button class="btn" data-ok="over">${icon('save', 'sm')}Üzerine Kaydet</button><button class="btn" data-ok="new">${icon('copy', 'sm')}Yeni Kopya Olarak Kaydet</button>` : `<button class="btn btn-primary" data-ok="new">${icon('save', 'sm')}Kaydet</button>`}`;
    const m = modal({ title: own ? `Kaydet · ${esc(cur.ad)}` : 'Atölye Çalışmasını Kaydet', icon: 'save', body: `<div class="form-grid"><div class="field span-2"><label for="as_a">Ad <span class="req">*</span></label><input class="input" id="as_a" value="${esc(v.ad)}" placeholder="örn. Ruhsatı Eksik Şubeler"></div><div class="field span-2"><label for="as_d">Açıklama</label><textarea class="textarea" id="as_d" placeholder="Bu tablo ne için kullanılıyor?">${esc(v.aciklama || '')}</textarea></div><label class="row span-2" style="justify-content:space-between"><span><b>Paylaş</b><br><small class="muted">Paylaşılan çalışmalar diğer kullanıcıların “Paylaşılanlar” listesinde adınızla görünür ve otomatik rapora eklenebilir.</small></span><span class="switch"><input type="checkbox" id="as_p" ${v.paylasim === 'Paylaşıldı' ? 'checked' : ''}><span></span></span></label></div>`, foot });
    const nameIn = m.el.querySelector('#as_a');
    const syncBtn = () => { if (!own) return; const ren = nameIn.value.trim() !== cur.ad; foot.querySelector('[data-ok=new]').classList.toggle('btn-primary', ren); foot.querySelector('[data-ok=over]').classList.toggle('btn-primary', !ren); };
    if (own) { nameIn.insertAdjacentHTML('afterend', '<small class="muted">Adı değiştirirseniz “Yeni Kopya Olarak Kaydet” ile eski çalışma korunur, yeni adla ayrı bir çalışma oluşur.</small>'); nameIn.addEventListener('input', syncBtn); syncBtn(); }
    foot.addEventListener('click', (ev) => {
      const okb = ev.target.closest('[data-ok]'); if (!okb) return; const asCopy = !own || okb.dataset.ok === 'new';
      const ad = nameIn.value.trim(); if (ad.length < 2) { nameIn.classList.add('invalid'); return; }
      if (asCopy && own && ad === cur.ad) { nameIn.classList.add('invalid'); toast('Yeni kopya için farklı bir ad girin', { type: 'warn' }); return; }
      const rec = { ad, aciklama: m.el.querySelector('#as_d').value.trim(), paylasim: m.el.querySelector('#as_p').checked ? 'Paylaşıldı' : 'Özel', guncelleme: DB.iso(new Date()), tanim: JSON.stringify({ ...S, meta: null, page: 1, snap: { ...tableOfT({ ...S, meta: null }), tarih: new Date().toISOString() } }) };
      let id;
      if (!asCopy) { DB.update('atolyeler', cur.id, rec); id = cur.id; }
      else { id = nextId(); DB.add('atolyeler', { id, olusturan: DB.ME.ad, olusturanSicil: me(), olusturma: DB.iso(new Date()), ...rec }); }
      S.meta = { id, ad, own: true, olusturan: DB.ME.ad }; save(); m.close(); toast(`<b>${esc(ad)}</b> ${!asCopy ? 'güncellendi' : own ? `yeni kopya olarak kaydedildi; “${esc(cur.ad)}” olduğu gibi duruyor` : 'kaydedildi'}${rec.paylasim === 'Paylaşıldı' ? ' ve paylaşıldı' : ''}`); draw();
    });
  }
  // Çalışma karşılaştırma: temel (açık tablo veya seçilen kayıtlı çalışma) ile başka bir kayıtlı / paylaşılan çalışma satır satır karşılaştırılır
  const tableOfT = (t) => { const r = A.compute(t); return RAPOR.tableOf(r.cols, r.rows); };
  // Kayıtlı çalışma: kaydedildiği andaki değerler (yoksa bugünkü veriyle hesaplanır)
  const savedTable = (x) => { const t = parseT(x); return t && t.snap && Array.isArray(t.snap.rows) ? { head: t.snap.head, rows: t.snap.rows, tarih: t.snap.tarih } : { ...(t && Array.isArray(t.cols) ? tableOfT(t) : { head: [], rows: [] }), tarih: null }; };
  const stamp = (iso) => (iso ? new Date(iso).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'bugünkü veri');
  function workCompare(baseId) {
    const base = baseId ? DB.get('atolyeler', baseId) : null;
    if (!base && !S.cols.length) { toast('Karşılaştırmak için önce bir tablo oluşturun veya kayıtlı bir çalışma açın', { type: 'warn' }); return; }
    const list = A.list().filter((x) => x.id !== baseId && parseT(x));
    const selfSaved = !baseId && S.meta && S.meta.id ? DB.get('atolyeler', S.meta.id) : null;
    if (!list.length) { toast('Karşılaştırılacak kayıtlı veya paylaşılan çalışma yok. Önce bir çalışmayı Kaydet ile saklayın.', { type: 'warn', ms: 6000 }); return; }
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('columns', 'sm')}Karşılaştır</button>`;
    const baseT = base ? savedTable(base) : null;
    const baseName = base ? `${base.ad} · ${stamp(baseT.tarih)}` : S.meta ? `${S.meta.ad} · ekrandaki güncel hali` : 'Ekrandaki tablo · güncel veri';
    const m = modal({ title: 'Çalışma Karşılaştır', icon: 'columns', body: `<p class="muted" style="margin-top:0"><b>${esc(baseName)}</b> hangi çalışmayla karşılaştırılsın? Kayıtlı çalışmalar <b>kaydedildikleri andaki verileriyle</b> karşılaştırılır; böylece “kaydettiğim günden bu yana ne değişti” görülür. Satırlar ilk sütuna göre eşleştirilir.</p><div class="pick-list">${list.sort((a, b) => (b.id === (selfSaved && selfSaved.id)) - (a.id === (selfSaved && selfSaved.id))).map((x, i) => `<label class="pick-item"><input type="radio" name="wk" value="${esc(x.id)}" ${i === 0 ? 'checked' : ''}><span><b>${esc(x.ad)}</b>${selfSaved && x.id === selfSaved.id ? ' <span class="badge info plain">Kayıtlı hali</span>' : ''}${String(x.olusturanSicil) === me() ? '' : ` <span class="badge plain">${esc(x.olusturan)}</span>`}<small>${(() => { const t = parseT(x); return t ? `${t.snap ? `Kayıt anı verisi: ${stamp(t.snap.tarih)}` : `${fmtDate(x.guncelleme || x.olusturma)} · bugünkü veriyle hesaplanır`} · ${t.cols.length} sütun · ${fmtInt(t.rows.length)} satır` : ''; })()}</small></span></label>`).join('')}</div>`, foot });
    foot.querySelector('[data-ok]').onclick = () => {
      const v = (m.el.querySelector('[name=wk]:checked') || {}).value; const other = v && DB.get('atolyeler', v); if (!other) return; m.close();
      try {
        const B = baseT || tableOfT({ ...S, meta: null }); const O = savedTable(other); const oName = `${other.ad} · ${stamp(O.tarih)}`;
        // Eskisi solda (önceki), yenisi sağda
        const bTime = baseT ? baseT.tarih || '' : '9999';
        if ((O.tarih || '9999') <= bTime) RAPOR.showDiff(O, B, { ad: `${other.ad} ↔ ${base ? base.ad : (S.meta ? S.meta.ad : 'Ekrandaki tablo')}`, onceki: oName, yeni: baseName, aciklama: 'Atölye çalışmaları' });
        else RAPOR.showDiff(B, O, { ad: `${base ? base.ad : 'Ekrandaki tablo'} ↔ ${other.ad}`, onceki: baseName, yeni: oName, aciklama: 'Atölye çalışmaları' });
      } catch (err) { toast('Karşılaştırma yapılamadı: ' + esc(err.message), { type: 'error' }); }
    };
  }
  A.workCompare = workCompare;
  function openSaved(id) {
    const x = DB.get('atolyeler', id); const t = x && parseT(x); if (!t) { toast('Çalışma açılamadı', { type: 'error' }); return; }
    const { snap, ...tt } = t; // kayıt anı verisi yalnızca karşılaştırma içindir
    S = { ...blank(), ...tt, meta: { id: x.id, ad: x.ad, own: String(x.olusturanSicil) === me(), olusturan: x.olusturan } }; sel.clear(); tab = 'tablo'; save(); draw();
    toast(`<b>${esc(x.ad)}</b> açıldı${S.meta.own ? '' : ` (${esc(x.olusturan)} tarafından paylaşıldı; değişiklikleri kopya olarak kaydedebilirsiniz)`}`);
  }

  /* ---------------- Görünüm ---------------- */
  let root = null; const sel = new Set();
  A.render = (r) => { root = r; Object.keys(idx).forEach((k) => delete idx[k]); draw(); };
  function savedCard(x) {
    const t = parseT(x); const own = String(x.olusturanSicil) === me();
    return `<div class="card atl-saved"><div class="card-body"><div class="row" style="justify-content:space-between;gap:8px;align-items:flex-start"><div style="min-width:0"><b>${esc(x.ad)}</b> ${x.paylasim === 'Paylaşıldı' ? '<span class="badge info plain">Paylaşıldı</span>' : '<span class="badge plain">Özel</span>'}${own ? ' <span class="badge violet plain">Siz</span>' : ''}<p class="muted" style="margin:4px 0 6px;font-size:13px">${esc(x.aciklama || 'Açıklama yok')}</p><small class="muted">${icon('user', 'sm')} ${esc(x.olusturan)} · ${fmtDate(x.guncelleme || x.olusturma)} · ${t ? `${t.cols.length} sütun · ${fmtInt(t.rows.length)} satır` : 'tanım okunamadı'}</small></div></div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px"><button class="btn btn-sm btn-primary" data-open="${esc(x.id)}">${icon('table', 'sm')}Aç</button><button class="btn btn-sm" data-rap="${esc(x.id)}">${icon('calendar', 'sm')}Otomatik Rapora Ekle</button><button class="btn btn-sm" data-cmpsaved="${esc(x.id)}">${icon('columns', 'sm')}Karşılaştır</button>${own ? `<button class="btn btn-sm" data-share="${esc(x.id)}">${icon('send', 'sm')}${x.paylasim === 'Paylaşıldı' ? 'Paylaşımı Kaldır' : 'Paylaş'}</button><button class="btn btn-sm btn-ghost" data-delsaved="${esc(x.id)}" title="Sil">${icon('trash', 'sm')}</button>` : ''}</div></div></div>`;
  }
  function draw() {
    if (!root || !root.isConnected) return;
    const nMine = mine().length, nShared = shared().length;
    const head = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'Atölye' }])}
      <div class="page-head"><div><h1>Atölye ${S.meta && tab === 'tablo' ? `<span class="muted" style="font-size:16px;font-weight:500">· ${esc(S.meta.ad)}</span>` : ''}</h1><div class="sub">Platform verilerini bir çalışma sayfası gibi çekin: sütun ekleyip “çalışma ruhsatı” gibi bir kavram yazın ve öneriden alanı seçin. Çalışmanızı kaydedip paylaşabilir, otomatik rapora ekleyebilirsiniz.</div></div>
      <div class="actions">${tab === 'tablo' ? `<button class="btn btn-primary" data-a="col">${icon('plus', 'sm')}Sütun Ekle</button><button class="btn" data-a="row">${icon('plus', 'sm')}Satır Ekle</button><label class="btn">${icon('upload', 'sm')}Excel'den Yükle<input type="file" accept=".xlsx" hidden data-a="imp"></label><button class="btn" data-a="exp">${icon('download', 'sm')}Excel'e Aktar</button><button class="btn" data-a="save">${icon('save', 'sm')}Kaydet</button><button class="btn" data-a="cmpwork" title="Bu tabloyu kayıtlı veya paylaşılan başka bir çalışmayla satır satır karşılaştır">${icon('columns', 'sm')}Çalışmayla Karşılaştır</button><button class="btn btn-ghost" data-a="new">${icon('file', 'sm')}Yeni</button>` : ''}</div></div>
      <div class="seg" style="margin-bottom:12px" data-tabs>${[['tablo', 'Çalışma Tablosu'], ['kayitli', `Kayıtlı Çalışmalarım (${nMine})`], ['paylasilan', `Paylaşılanlar (${nShared})`]].map(([v, l]) => `<label><input type="radio" name="atlTab" value="${v}" ${tab === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
    if (tab !== 'tablo') {
      const list = tab === 'kayitli' ? mine() : shared();
      root.innerHTML = head + (list.length ? `<div class="grid g-2">${list.map(savedCard).join('')}</div>` : `<div class="empty card"><div class="ill">${icon(tab === 'kayitli' ? 'save' : 'users', 'lg')}</div><b>${tab === 'kayitli' ? 'Kayıtlı Çalışmanız Yok' : 'Paylaşılan Çalışma Yok'}</b>${tab === 'kayitli' ? 'Çalışma tablosunda bir tablo oluşturup Kaydet’e basın.' : 'Diğer kullanıcılar bir çalışmayı paylaştığında burada görünür.'}</div>`);
      return;
    }
    const view = rowsView(); const pages = Math.max(1, Math.ceil(view.length / PAGE)); S.page = Math.min(Math.max(1, S.page || 1), pages);
    const slice = view.slice((S.page - 1) * PAGE, S.page * PAGE);
    const [ca, cb] = S.cmp ? S.cmp.map(byId) : []; const [sa, sb] = S.cmpSel || S.cmp || []; // tek sütun seçiliyken de seçim korunur
    const selRows = [...new Set([...sel].map((k) => +k.split(':')[0]))];
    root.innerHTML = head + `
      <div class="card atl-bar"><div class="row" style="gap:6px;flex-wrap:wrap"><span class="muted" style="font-size:12.5px">${sel.size ? `${sel.size} hücre seçili:` : 'Hücre seçin (Ctrl ile çoklu). Satır için # numarasına, sütun için başlık menüsüne tıklayın:'}</span>${COLORS.map(([k, l, h]) => `<button class="atl-sw" data-color="${k}" title="${l}" style="background:${h}"></button>`).join('')}<button class="btn btn-sm btn-ghost" data-color="">${icon('x', 'sm')}Renk Kaldır</button>${selRows.length ? `<button class="btn btn-sm btn-ghost" data-delrows>${icon('trash', 'sm')}${selRows.length} Satırı Sil</button>` : ''}
        <span class="grow"></span><span class="muted" style="font-size:12.5px" title="Aynı satırdaki iki sütunun değerlerini karşılaştırır; farklı hücreler vurgulanır">İki sütunu karşılaştır:</span><select class="select atl-s" data-cmp="0" title="Birinci sütun"><option value="">Sütun seçin</option>${S.cols.map((c) => `<option value="${esc(c.id)}" ${sa === c.id ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}</select><span>↔</span><select class="select atl-s" data-cmp="1" title="İkinci sütun"><option value="">Sütun seçin</option>${S.cols.map((c) => `<option value="${esc(c.id)}" ${sb === c.id ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}</select><label class="check" style="margin:0"><input type="checkbox" data-onlydiff ${S.onlyDiff ? 'checked' : ''}> Yalnızca farklı olanlar</label></div></div>
      ${S.cols.length ? `<div class="card table-card"><div class="table-wrap"><table class="dt atl"><thead><tr><th class="atl-n">#</th>${S.cols.map((c) => { const cc = (S.colColor || {})[c.id]; return `<th data-col="${esc(c.id)}" draggable="true" class="${c.type === 'field' ? 'fld' : ''}" style="${cc ? `box-shadow:inset 0 -3px ${(COLOR[cc] || {}).h}` : ''}" title="Sürükleyip bırakarak taşıyın. ${c.type === 'field' ? `Alan kimliği: ${esc(UI.fieldId(c.key))} · ${esc(c.table || c.ds)}${c.mode === 'lookup' ? ` · “${esc((byId(c.src) || {}).title || '?')}” sütununa göre eşleşir` : ' · tüm kayıtlar'}` : 'Serbest metin sütunu (çift tıklayıp düzenleyin)'}"><div class="atl-h"><span class="atl-grip">${icon('more', 'sm')}</span><span class="atl-t" data-sort="${esc(c.id)}">${esc(c.title)}${S.sort && S.sort.id === c.id ? (S.sort.dir === 'desc' ? ' ↓' : ' ↑') : ''}</span><button class="icon-btn sm" data-cmenu="${esc(c.id)}" aria-label="Sütun menüsü">${icon('chevDown', 'sm')}</button></div><small>${c.type === 'field' ? `${esc(UI.fieldId(c.key))}${c.mode === 'lookup' ? ' · eşleştirme' : c.mode === 'rel' ? ' · bağlı kayıt' : ''}` : 'metin'}</small></th>`; }).join('')}</tr>
        <tr class="filters"><th></th>${S.cols.map((c) => `<th><input class="input" data-f="${esc(c.id)}" value="${esc((S.f || {})[c.id] || '')}" placeholder="Filtrele"></th>`).join('')}</tr></thead>
        <tbody>${slice.map(({ row, i }) => `<tr data-r="${i}"><td class="atl-n" data-rowmenu="${i}" title="Satır menüsü: renklendir veya sil" style="${row.rc ? `box-shadow:inset 3px 0 ${(COLOR[row.rc] || {}).h}` : ''}">${i + 1}</td>${S.cols.map((c) => { const v = value(row, c); const col = cellColor(row, c); const df = ca && cb && (c === ca || c === cb) && differs(row, ca, cb); return `<td data-c="${esc(c.id)}" class="${c.type === 'field' ? 'ro' : 'ed'} ${sel.has(`${i}:${c.id}`) ? 'sel' : ''} ${df ? 'diff' : ''} ${v === '#YOK' ? 'miss' : ''} ${isNumCol(c) ? 'right num' : ''}" style="${col ? `background:${COLOR[col].h}2e` : ''}">${esc(v)}</td>`; }).join('')}</tr>`).join('') || `<tr><td colspan="${S.cols.length + 1}" class="muted" style="text-align:center;padding:24px">Satır yok. Bir alan sütunu ekleyip “Tüm kayıtlar için listele” seçin veya satır ekleyin.</td></tr>`}</tbody></table></div>
        <div class="table-foot"><span class="num">${fmtInt(view.length)} satır${view.length !== S.rows.length ? ` (toplam ${fmtInt(S.rows.length)})` : ''}${S.cmp && ca && cb ? ` · ${fmtInt(view.filter(({ row }) => differs(row, ca, cb)).length)} satırda fark` : ''}</span>${pages > 1 ? `<div class="pager">${Array.from({ length: pages }, (_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - S.page) <= 2).map((p, i, arr) => `${i && p - arr[i - 1] > 1 ? '<span class="gap">…</span>' : ''}<button data-pg="${p}" class="${p === S.page ? 'on' : ''}">${p}</button>`).join('')}</div>` : ''}</div></div>`
        : `<div class="empty card"><div class="ill">${icon('table', 'lg')}</div><b>Boş Çalışma Sayfası</b>Başlamak için <b>Sütun Ekle</b>’ye basıp “şube adı”, “çalışma ruhsatı”, “metrekare” gibi bir kavram yazın, Excel’den bir liste yükleyin ya da Kayıtlı veya Paylaşılan bir çalışmayı açın.${DB.hasData() ? '' : '<br><br><span class="badge warning plain">Platformda veri yok: Ayarlar › Veri dosyası bölümünden yükleyin</span>'}</div>`}`;
  }

  /* ---------------- Sütun ekleme (akıllı öneri) ---------------- */
  function addColumnDialog(after) {
    const cat = EXCEL.catalog();
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = '<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>Ekle</button>';
    const m = modal({ title: 'Sütun Ekle', icon: 'plus', wide: true, body: `
      <div class="field"><label for="ac_q">Ne görmek istiyorsunuz?</label><input class="input" id="ac_q" placeholder="örn. çalışma ruhsatı, metrekare, iskan, sorumlu mimar…"><small class="muted">Yazdığınız kavramla eşleşen veri kimlikleri önerilir. Listeden seçmeden eklerseniz serbest metin sütunu olur.</small></div>
      <div data-mode style="margin-top:14px"></div>`, foot });
    const q = m.el.querySelector('#ac_q'); let picked = null;
    const items = cat.map((x) => ({ value: `${x.ds}.${x.key}`, label: x.label, sub: `${x.id} · ${x.table}` }));
    UI.combo(q, items, { max: 40, onPick: (it) => { picked = cat.find((x) => `${x.ds}.${x.key}` === it.value); q.value = picked.label; drawMode(); } });
    q.addEventListener('input', () => { picked = null; drawMode(); });
    function drawMode() {
      const box = m.el.querySelector('[data-mode]');
      if (!picked) { box.innerHTML = q.value.trim() ? `<div class="notice">${icon('info', 'sm')}<span>Öneri seçilmedi: “${esc(q.value.trim())}” serbest metin sütunu olarak eklenecek.</span></div>` : ''; return; }
      const left = S.cols.filter((c) => S.rows.some((r) => String(value(r, c)).trim() !== ''));
      const sameRef = S.rows.length && S.rows.every((r) => r.ref && r.ref.ds === picked.ds);
      const def = left.length && !sameRef ? 'lookup' : 'list';
      const guess = left.slice().reverse().find((c) => (c.type === 'field' ? ['kod', 'ad', 'subeAdi', 'subeKod', 'sube'].includes(c.key) : /şube|sube|kod|ad|bina/i.test(c.title))) || left[left.length - 1];
      box.innerHTML = `<div class="kv one" style="margin-bottom:10px"><div><span>Alan</span><span><b>${esc(picked.label)}</b> · <code>${esc(picked.id)}</code></span></div><div><span>Kaynak tablo</span><span>${esc(picked.table)} (${fmtInt(DB[picked.ds].length)} kayıt)</span></div></div>
        <label class="check"><input type="radio" name="ac_m" value="list" ${def === 'list' ? 'checked' : ''}> <b>Tüm kayıtlar için yukarıdan aşağıya listele</b>${S.rows.length && !sameRef ? ' <small class="muted">(mevcut satırların yerine kayıt listesi gelir)</small>' : ''}</label>
        <label class="check" style="${left.length ? '' : 'opacity:.5'}"><input type="radio" name="ac_m" value="lookup" ${def === 'lookup' ? 'checked' : ''} ${left.length ? '' : 'disabled'}> <b>Soldaki sütundaki kod / ada göre eşleştirerek getir</b></label>
        ${left.length ? `<div class="field" style="margin:6px 0 0 26px"><label for="ac_src">Eşleştirilecek sütun</label><select class="select" id="ac_src">${left.map((c) => `<option value="${esc(c.id)}" ${guess && guess.id === c.id ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}</select><small class="muted">Kayıt anahtarı, kod veya ad ile eşleşir; bulunamayanlarda #YOK yazar.</small></div>` : '<small class="muted" style="margin-left:26px">Eşleştirme için önce şube kodu veya adı içeren bir sütun ekleyin.</small>'}`;
    }
    setTimeout(() => q.focus(), 50);
    foot.querySelector('[data-ok]').onclick = () => {
      const title = q.value.trim(); if (!title && !picked) { q.classList.add('invalid'); return; }
      let c;
      if (picked) {
        const mode = (m.el.querySelector('[name=ac_m]:checked') || {}).value || 'list';
        c = { id: uid(), type: 'field', title: picked.label, ds: picked.ds, key: picked.key, table: picked.table, mode };
        if (mode === 'lookup') c.src = m.el.querySelector('#ac_src').value;
        else if (!(S.rows.length && S.rows.every((r) => r.ref && r.ref.ds === picked.ds))) {
          S.cols = S.cols.filter((x) => !(x.type === 'field' && x.mode === 'list' && x.ds !== picked.ds));
          S.rows = DB[picked.ds].map((r) => ({ ref: { ds: picked.ds, key: String(r[DB.KEYS[picked.ds]]) }, v: {}, c: {} }));
        }
      } else c = { id: uid(), type: 'text', title };
      const at = after ? S.cols.findIndex((x) => x.id === after) + 1 : S.cols.length; S.cols.splice(at, 0, c);
      save(); m.close(); draw(); toast(`“${esc(c.title)}” sütunu eklendi${c.mode === 'lookup' ? ' (eşleştirme)' : ''}`);
    };
  }

  /* ---------------- Excel ---------------- */
  async function exportXlsx() {
    if (!S.cols.length) { toast('Tablo boş', { type: 'warn' }); return; }
    // Ekranda ne görünüyorsa: aynı sütunlar, aynı sıra, aynı filtre ve sıralama; tek sayfa, ek sütun yok
    const view = rowsView();
    const head = S.cols.map((c) => c.title);
    const aoa = [head].concat(view.map(({ row }) => S.cols.map((c) => { const v = value(row, c, 0, isNumCol(c)); const n = Number(v); return isNumCol(c) && v !== '' && Number.isFinite(n) ? n : v; })));
    const sheet = ((S.meta && S.meta.ad) || 'Atölye').replace(/[\\/?*[\]:]/g, ' ').slice(0, 31).trim() || 'Atölye';
    const buf = await EXCEL.run('write', { sheets: [{ name: sheet, filter: true, widths: head.map((h, i) => Math.min(40, Math.max(12, String(h).length + 4, ...aoa.slice(1, 200).map((r) => String(r[i] ?? '').length + 2)))), aoa }] });
    UI.download(`${S.meta ? S.meta.ad.replace(/[\\/:*?"<>|]/g, '-') : 'Atölye'}_${DB.iso(new Date())}.xlsx`, new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    toast(`${fmtInt(view.length)} satır Excel'e aktarıldı`);
  }
  async function importXlsx(file) {
    const wb = await EXCEL.run('read', { buf: await file.arrayBuffer() });
    const rows = (wb.sheets[wb.names[0]] || []).filter((r) => r.some((c) => String(c).trim() !== ''));
    if (rows.length < 1) throw new Error('Dosyanın ilk sayfası boş');
    if (S.cols.length && !(await confirmBox('Excel\'den Yükle', 'Mevcut Atölye tablosu dosyadaki tabloyla değiştirilecek. Sonra platform alanlarını eşleştirme sütunu olarak ekleyebilirsiniz.', 'Yükle', true))) return;
    const head = rows[0].map((h, i) => String(h).trim() || `Sütun ${i + 1}`);
    S = blank(); S.cols = head.map((h) => ({ id: uid(), type: 'text', title: h }));
    S.rows = rows.slice(1).map((r) => ({ ref: null, v: Object.fromEntries(S.cols.map((c, i) => [c.id, r[i] == null ? '' : String(r[i])])), c: {} }));
    save(); draw(); toast(`${fmtInt(S.rows.length)} satır yüklendi. Şimdi “Sütun Ekle” ile platform verisini eşleştirin.`);
  }

  /* ---------------- Menüler ---------------- */
  const swatches = (attr) => `<div class="row" style="gap:6px;padding:6px 10px">${COLORS.map(([k, l, h]) => `<button class="atl-sw" ${attr}="${k}" title="${l}" style="background:${h}"></button>`).join('')}<button class="btn btn-sm btn-ghost" ${attr}="">${icon('x', 'sm')}</button></div>`;
  function colMenu(anchor, id) {
    const c = byId(id);
    const dd = UI.dropdown(anchor, `<div class="dd-label">Sütun Rengi</div>${swatches('data-ccol')}<div class="dd-sep"></div><button class="dd-item" data-m="right">${icon('plus', 'sm')}Sağına Sütun Ekle</button><button class="dd-item" data-m="ren">${icon('edit', 'sm')}Yeniden Adlandır</button>${c.type === 'field' ? `<button class="dd-item" data-m="mode">${icon('refresh', 'sm')}${c.mode === 'lookup' ? 'Tüm Kayıtlar İçin Listele' : 'Soldaki Sütuna Göre Eşleştir'}</button>` : ''}<div class="dd-sep"></div><button class="dd-item danger" data-m="del">${icon('trash', 'sm')}Sütunu Sil</button>`);
    dd.addEventListener('click', (e) => {
      const sw = e.target.closest('[data-ccol]'); if (sw) { S.colColor = S.colColor || {}; if (sw.dataset.ccol) S.colColor[id] = sw.dataset.ccol; else delete S.colColor[id]; UI.closeDropdown(); save(); draw(); return; }
      const b = e.target.closest('[data-m]'); if (!b) return; UI.closeDropdown(); const i = S.cols.indexOf(c);
      if (b.dataset.m === 'right') { addColumnDialog(id); return; }
      if (b.dataset.m === 'ren') { const t = prompt('Sütun adı', c.title); if (t && t.trim()) c.title = t.trim(); }
      if (b.dataset.m === 'del') { S.cols.splice(i, 1); S.cols.forEach((x) => { if (x.src === id) { x.mode = 'list'; delete x.src; } }); if (S.f) delete S.f[id]; if (S.colColor) delete S.colColor[id]; if (S.cmp && S.cmp.includes(id)) S.cmp = null; S.rows.forEach((r) => { delete r.v[id]; if (r.c) delete r.c[id]; }); toast(`“${esc(c.title)}” sütunu silindi`); }
      if (b.dataset.m === 'mode') { if (c.mode === 'lookup') { c.mode = 'list'; delete c.src; if (!S.rows.every((r) => r.ref && r.ref.ds === c.ds)) S.rows = DB[c.ds].map((r) => ({ ref: { ds: c.ds, key: String(r[DB.KEYS[c.ds]]) }, v: {}, c: {} })); } else { const left = S.cols.slice(0, i).filter((x) => x !== c); if (!left.length) { toast('Solunda eşleştirilecek sütun yok', { type: 'warn' }); return; } c.mode = 'lookup'; c.src = left[left.length - 1].id; } }
      save(); draw();
    });
  }
  function rowMenu(anchor, i) {
    const dd = UI.dropdown(anchor, `<div class="dd-label">Satır ${i + 1} Rengi</div>${swatches('data-rcol')}<div class="dd-sep"></div><button class="dd-item" data-rm="sel">${icon('checkCircle', 'sm')}Satırı Seç</button><button class="dd-item" data-rm="above">${icon('plus', 'sm')}Üstüne Satır Ekle</button><div class="dd-sep"></div><button class="dd-item danger" data-rm="del">${icon('trash', 'sm')}Satırı Sil</button>`);
    dd.addEventListener('click', (e) => {
      const row = S.rows[i];
      const sw = e.target.closest('[data-rcol]'); if (sw) { if (sw.dataset.rcol) row.rc = sw.dataset.rcol; else delete row.rc; UI.closeDropdown(); save(); draw(); return; }
      const b = e.target.closest('[data-rm]'); if (!b) return; UI.closeDropdown();
      if (b.dataset.rm === 'sel') S.cols.forEach((c) => sel.add(`${i}:${c.id}`));
      if (b.dataset.rm === 'above') S.rows.splice(i, 0, { ref: null, v: {}, c: {} });
      if (b.dataset.rm === 'del') { S.rows.splice(i, 1); sel.clear(); toast(`Satır ${i + 1} silindi`); }
      save(); draw();
    });
  }

  /* ---------------- Olaylar ---------------- */
  document.addEventListener('click', async (e) => {
    if (!root || !root.contains(e.target)) return;
    const a = e.target.closest('[data-a]'); if (a && a.tagName !== 'INPUT' && a.tagName !== 'LABEL') {
      const x = a.dataset.a;
      if (x === 'col') addColumnDialog();
      if (x === 'row') { S.rows.push({ ref: null, v: {}, c: {} }); S.page = Math.ceil(S.rows.length / PAGE); save(); draw(); }
      if (x === 'exp') exportXlsx().catch((err) => toast(esc(err.message), { type: 'error' }));
      if (x === 'save') saveDialog(false);
      if (x === 'cmpwork') workCompare(null);
      if (x === 'new' && (!S.cols.length || (await confirmBox('Yeni Çalışma', 'Açık tablo kapatılacak. Kaydedilmemiş değişiklikler kaybolur.', 'Yeni Çalışma', true)))) { S = blank(); sel.clear(); save(); draw(); }
      return;
    }
    const op = e.target.closest('[data-open]'); if (op) { openSaved(op.dataset.open); return; }
    const cs = e.target.closest('[data-cmpsaved]'); if (cs) { workCompare(cs.dataset.cmpsaved); return; }
    const rp = e.target.closest('[data-rap]'); if (rp) { const x = DB.get('atolyeler', rp.dataset.rap); RAPOR.planDialog(null, null, { sayfa: `atolye/${x.id}`, ad: x.ad }); return; }
    const sh = e.target.closest('[data-share]'); if (sh) { const x = DB.get('atolyeler', sh.dataset.share); DB.update('atolyeler', x.id, { paylasim: x.paylasim === 'Paylaşıldı' ? 'Özel' : 'Paylaşıldı' }); toast(x.paylasim === 'Paylaşıldı' ? `${esc(x.ad)} paylaşıldı` : `${esc(x.ad)} artık yalnızca size görünüyor`); draw(); return; }
    const ds = e.target.closest('[data-delsaved]'); if (ds) { const x = DB.get('atolyeler', ds.dataset.delsaved); if (await confirmBox('Çalışmayı Sil', `<b>${esc(x.ad)}</b> silinecek${x.paylasim === 'Paylaşıldı' ? ' ve paylaşımdan kalkacak' : ''}.`, 'Sil', true)) { DB.remove('atolyeler', x.id); if (S.meta && S.meta.id === x.id) S.meta = null; save(); toast('Çalışma silindi'); draw(); } return; }
    const pg = e.target.closest('[data-pg]'); if (pg) { S.page = +pg.dataset.pg; save(); draw(); return; }
    if (e.target.closest('[data-delrows]')) { const rows = [...new Set([...sel].map((k) => +k.split(':')[0]))].sort((x, y) => y - x); rows.forEach((i) => S.rows.splice(i, 1)); sel.clear(); save(); draw(); toast(`${rows.length} satır silindi`); return; }
    const sw = e.target.closest('[data-color]'); if (sw) { if (!sel.size) { toast('Önce hücre seçin', { type: 'warn' }); return; } sel.forEach((k) => { const [i, cid] = k.split(':'); const row = S.rows[+i]; if (!row) return; row.c = row.c || {}; if (sw.dataset.color) row.c[cid] = sw.dataset.color; else delete row.c[cid]; }); save(); draw(); return; }
    const st = e.target.closest('[data-sort]'); if (st) { const id = st.dataset.sort; S.sort = !S.sort || S.sort.id !== id ? { id, dir: 'asc' } : S.sort.dir === 'asc' ? { id, dir: 'desc' } : null; save(); draw(); return; }
    const cm = e.target.closest('[data-cmenu]'); if (cm) { colMenu(cm, cm.dataset.cmenu); return; }
    const rm = e.target.closest('[data-rowmenu]'); if (rm) { rowMenu(rm, +rm.dataset.rowmenu); return; }
    const td = e.target.closest('td[data-c]'); if (td) {
      const i = +td.closest('tr').dataset.r; const k = `${i}:${td.dataset.c}`;
      if (e.shiftKey) S.cols.forEach((c) => sel.add(`${i}:${c.id}`));
      else if (e.ctrlKey || e.metaKey) { sel.has(k) ? sel.delete(k) : sel.add(k); }
      else { sel.clear(); sel.add(k); }
      draw();
    }
  });
  // Sütunları sürükle-bırak ile sırala
  let dragId = null;
  document.addEventListener('dragstart', (e) => { const th = root && root.contains(e.target) && e.target.closest('th[data-col]'); if (!th) return; dragId = th.dataset.col; th.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
  document.addEventListener('dragover', (e) => { const th = dragId && e.target.closest && e.target.closest('th[data-col]'); if (!th) return; e.preventDefault(); root.querySelectorAll('th.drop-l,th.drop-r').forEach((x) => x.classList.remove('drop-l', 'drop-r')); const r = th.getBoundingClientRect(); th.classList.add(e.clientX < r.left + r.width / 2 ? 'drop-l' : 'drop-r'); });
  document.addEventListener('drop', (e) => {
    const th = dragId && e.target.closest && e.target.closest('th[data-col]'); if (!th) return; e.preventDefault();
    const to = th.dataset.col; const before = th.classList.contains('drop-l');
    if (to !== dragId) { const c = byId(dragId); S.cols.splice(S.cols.indexOf(c), 1); const j = S.cols.findIndex((x) => x.id === to); S.cols.splice(before ? j : j + 1, 0, c); save(); }
    dragId = null; draw();
  });
  document.addEventListener('dragend', () => { if (!dragId) return; dragId = null; root && root.querySelectorAll('th.dragging,th.drop-l,th.drop-r').forEach((x) => x.classList.remove('dragging', 'drop-l', 'drop-r')); });
  A.moveCol = (id, toIndex) => { const c = byId(id); S.cols.splice(S.cols.indexOf(c), 1); S.cols.splice(toIndex, 0, c); save(); draw(); };
  document.addEventListener('dblclick', (e) => {
    if (!root || !root.contains(e.target)) return;
    const td = e.target.closest('td.ed'); if (!td) return;
    const i = +td.closest('tr').dataset.r; const cid = td.dataset.c; const row = S.rows[i];
    const inp = document.createElement('input'); inp.className = 'input atl-in'; inp.value = row.v[cid] ?? ''; td.textContent = ''; td.appendChild(inp); inp.focus(); inp.select();
    let done = false; const fin = (ok) => { if (done) return; done = true; if (ok) { row.v[cid] = inp.value; save(); } draw(); };
    inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') fin(true); if (ev.key === 'Escape') fin(false); });
    inp.addEventListener('blur', () => fin(true));
  });
  document.addEventListener('input', (e) => {
    if (!root || !root.contains(e.target)) return;
    const f = e.target.closest('[data-f]'); if (!f) return;
    clearTimeout(A._t); A._t = setTimeout(() => { S.f = S.f || {}; S.f[f.dataset.f] = f.value; S.page = 1; save(); const pos = f.selectionStart; const id = f.dataset.f; draw(); const n = root.querySelector(`[data-f="${id}"]`); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 250);
  });
  document.addEventListener('change', (e) => {
    if (!root || !root.contains(e.target)) return;
    if (e.target.name === 'atlTab') { tab = e.target.value; draw(); return; }
    if (e.target.matches('[data-a=imp]')) { const f = e.target.files[0]; e.target.value = ''; if (f) importXlsx(f).catch((err) => toast(esc(err.message), { type: 'error' })); }
    if (e.target.matches('[data-cmp]')) { const a = root.querySelector('[data-cmp="0"]').value, b = root.querySelector('[data-cmp="1"]').value; S.cmpSel = [a, b]; S.cmp = a && b && a !== b ? [a, b] : null; if (a && b && a === b) toast('İki farklı sütun seçin', { type: 'warn' }); save(); draw(); }
    if (e.target.matches('[data-onlydiff]')) { S.onlyDiff = e.target.checked; S.page = 1; save(); draw(); }
  });
  A.state = () => S;
})();
