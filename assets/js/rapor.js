/* =========================================================
   Otomatik raporlama
   - Seçilen liste sayfası günlük / haftalık / aylık olarak Excel (.xlsx) dosyasına dönüştürülür
   - Hazır raporlar tarayıcıda indirilmeye hazır tutulur ve/veya e-posta ile gönderilir
   - E-posta: Google Apps Script Web Uygulaması (apps-script/RaporMail.gs) üzerinden
   Not: Statik bir web uygulaması olduğundan zamanlayıcı portal bir tarayıcıda açıkken çalışır;
   kapalıyken kaçırılan çalıştırmalar portal ilk açıldığında bir kez telafi edilir.
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, fmtDate, fmtInt, toast, modal, confirmBox } = UI;
  const LS = DB.LS; const TODAY = DB.iso(DB.TODAY);
  const RAPOR = window.RAPOR = {};
  const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

  /* ================= XLSX üretimi: tek Excel katmanı (EXCEL Worker / SheetJS) =================
     Rapor dosyaları da veri dosyası ve liste dışa aktarımı ile aynı Worker'da üretilir; büyük raporlar arayüzü dondurmaz. */
  const sheetName = (s, used) => { let n = String(s).replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Sayfa'; let k = 2; const b = n; while (used.has(n)) n = `${b.slice(0, 28)} (${k++})`; used.add(n); return n; };
  // sheets: [{ name, cols: [{ label, type, w }], rows: [[...]], noFilter }]  type: date | money | int | num | text
  async function buildXlsx(sheets) {
    const used = new Set();
    const out = sheets.map((s) => ({ name: sheetName(s.name, used), filter: !s.noFilter, widths: s.cols.map((c) => c.w || 16), types: s.cols.map((c) => c.type || 'text'), aoa: [s.cols.map((c) => c.label), ...s.rows] }));
    const buf = await EXCEL.run('write', { sheets: out, title: sheets[0] && sheets[0].name });
    return new Uint8Array(buf);
  }
  RAPOR.buildXlsx = buildXlsx;
  const toB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const fromB64 = (b) => { const s = atob(b); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };

  /* ================= Sayfa → tablo ================= */
  const SIKLIK = { gunluk: 'Günlük', haftalik: 'Haftalık', aylik: 'Aylık' };
  const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const leaves = () => PAGES.LEAVES.filter((x) => x.leaf.ds && !x.leaf.href && !x.leaf.report);
  const leafRef = (x) => `${x.mod.id}/${x.leaf.id}`;
  // Atölye çalışmaları da rapor kaynağı olabilir: 'atolye/<id>'
  const findRef = (ref) => { const [m, l] = String(ref || '').split('/'); if (m === 'atolye') { const x = DB.get('atolyeler', l); return x ? { mod: { id: 'atolye', label: 'Atölye' }, leaf: { id: x.id, label: x.ad, atolye: x } } : null; } return PAGES.findLeaf(m, l); };
  const pageTitle = (ref) => { const h = findRef(ref); return h ? `${h.mod.label} › ${h.leaf.label}` : ref; };
  function periodStart(siklik, now = new Date()) { const d = new Date(now); d.setHours(0, 0, 0, 0); if (siklik === 'gunluk') d.setDate(d.getDate() - 1); else if (siklik === 'haftalik') d.setDate(d.getDate() - 7); else { const g = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() - 1); d.setDate(Math.min(g, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); } return DB.iso(d); }
  // Ekrandaki filtrenin okunur özeti
  function filtreTxt(ref, f) {
    if (!f) return '';
    const hit = findRef(ref); const all = hit ? (hit.leaf.cols || PAGES.COLS[hit.leaf.ds] || []) : [];
    const lbl = (k) => (all.find((c) => c.key === k) || { label: k }).label;
    const out = [];
    if (f.preset && hit && hit.leaf.ds) { const p = PAGES.presetsFor(hit.leaf.ds).find((x) => x.id === f.preset); if (p) out.push(`Görünüm: ${p.label}`); }
    if (f.chip && f.chip !== 'all') out.push(`${hit && hit.leaf.chips ? lbl(hit.leaf.chips.key) : 'Durum'}: ${f.chip}`);
    if (f.q) out.push(`Arama: “${f.q}”`);
    Object.entries(f.f || {}).forEach(([k, v]) => out.push(`${lbl(k)}: ${v}`));
    if (f.sort) out.push(`Sıralama: ${lbl(f.sort.key)} ${f.sort.dir === 'desc' ? '↓' : '↑'}`);
    if (f.cols && hit && f.cols.length !== all.filter((c) => !c.hidden).length) out.push(`${f.cols.length} sütun`);
    return out.join(' · ');
  }
  RAPOR.filtreTxt = filtreTxt;
  function collect(ref, { donem, siklik, filtre } = {}) {
    const hit = findRef(ref); if (!hit) throw new Error('Rapor sayfası bulunamadı: ' + ref);
    if (hit.leaf.atolye) { let t; try { t = JSON.parse(hit.leaf.atolye.tanim); } catch (e) { throw new Error('Atölye çalışması okunamadı'); } const r = ATOLYE.compute(t); return { title: hit.leaf.label, sayfa: `Atölye › ${hit.leaf.label} (${hit.leaf.atolye.olusturan})`, cols: r.cols.map((c) => ({ ...c, w: 18 })), rows: r.rows, donemTxt: 'Atölye tablosu (kayıtlı filtreleriyle)' }; }
    const { leaf } = hit; const ds = leaf.ds;
    const allCols = (leaf.cols || PAGES.COLS[ds] || []).slice();
    let cols = filtre && Array.isArray(filtre.cols) && filtre.cols.length ? filtre.cols.map((k) => allCols.find((c) => c.key === k)).filter(Boolean) : allCols.slice();
    const key = leaf.key || DB.KEYS[ds];
    if (key && !cols.some((c) => c.key === key)) cols.unshift(allCols.find((c) => c.key === key) || { key, label: PAGES.KEY_LABEL[ds] || 'Kayıt No' });
    let rows = leaf.rows ? leaf.rows() : leaf.filter ? DB[ds].filter(leaf.filter) : DB[ds].slice();
    if (filtre && filtre.preset) { const pt = PAGES.presetTest(ds, filtre.preset); if (pt) rows = rows.filter(pt); }
    if (filtre) rows = UI.filterRows(rows, allCols, leaf.chips, { ...filtre, sort: null });
    let donemTxt = 'Tüm kayıtlar';
    const dc = cols.find((c) => c.type === 'date');
    if (donem && dc) { const s = periodStart(siklik); rows = rows.filter((r) => { const v = c0(dc, r); return v && String(v).slice(0, 10) >= s; }); donemTxt = `${fmtDate(s)} – ${fmtDate(TODAY)} (${dc.label})`; }
    const srt = (filtre && filtre.sort) || leaf.sort;
    if (srt) rows = UI.filterRows(rows, allCols, null, { sort: srt });
    const xcols = cols.map((c) => ({ label: c.label, type: c.type === 'date' ? 'date' : c.type === 'money' ? 'money' : ['int'].includes(c.type) ? 'int' : ['num', 'progress'].includes(c.type) ? 'num' : 'text', w: Math.min(48, Math.max(10, Math.round((c.w || 120) / 7))) }));
    const data = rows.map((r) => cols.map((c, i) => { const v = c0(c, r); if (xcols[i].type === 'text') return UI.cellText(c, r); if (xcols[i].type === 'date') return v || ''; const n = Number(v); return v === '' || v == null || !Number.isFinite(n) ? '' : n; }));
    return { title: leaf.label, sayfa: pageTitle(ref), cols: xcols, rows: data, donemTxt };
  }
  const c0 = (c, r) => (c.value ? c.value(r) : r[c.key]);
  async function makeFile(ref, opts = {}) {
    const t = collect(ref, opts); const now = new Date();
    const info = { name: 'Rapor Bilgisi', noFilter: true, noFreeze: true, cols: [{ label: 'Alan', w: 22 }, { label: 'Değer', w: 60 }], rows: [['Rapor', opts.ad || t.title], ['Sayfa', t.sayfa], ['Sıklık', SIKLIK[opts.siklik] || 'Tek seferlik'], ['Dönem', t.donemTxt], ['Filtre', filtreTxt(ref, opts.filtre) || 'Yok (sayfanın tüm kayıtları)'], ['Kayıt sayısı', t.rows.length], ['Oluşturulma', now.toLocaleString('tr-TR')], ['Oluşturan', DB.ME.ad], ['Kaynak', 'İşleyiş Portal']] };
    // Atölye raporları ekranda görünen tablonun aynısıdır: tek sayfa, ek bilgi sayfası yok
    const main = { name: t.title, cols: t.cols, rows: t.rows };
    const u8 = await buildXlsx(String(ref).startsWith('atolye/') ? [main] : [main, info]);
    const stamp = `${DB.iso(now)}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
    return { u8, dosya: `${(opts.ad || t.title).replace(/[\\/:*?"<>|]/g, '-')}_${stamp}.xlsx`, kayit: t.rows.length, t };
  }
  RAPOR.downloadNow = async (ref, opts = {}) => { try { const f = await makeFile(ref, opts); UI.download(f.dosya, new Blob([f.u8], { type: XLSX_MIME })); toast(`${fmtInt(f.kayit)} kayıt Excel olarak indirildi`); } catch (e) { toast(esc(e.message), { type: 'error' }); } };

  /* ================= Zamanlama ================= */
  const plans = () => LS.get('rapor.plan', []);
  const savePlans = (p) => LS.set('rapor.plan', p);
  const outputs = () => LS.get('rapor.cikti', []);
  // Hazır rapor listesi (küçük özet) localStorage'da; .xlsx baytları IndexedDB'de (DB.KV) tutulur, ~5 MB sınırına takılmaz
  function saveOutputs(list) { list.slice(30).forEach((o) => DB.KV.del('rapor:' + o.id)); list = list.slice(0, 30); while (list.length && !LS.trySet('rapor.cikti', list)) { const i = list.map((x) => !!x.b64 && x.b64 !== 'idb').lastIndexOf(true); if (i < 0) break; list[i] = { ...list[i], b64: '', silindi: true }; } }
  function nextRun(p, from = new Date()) {
    const [hh, mm] = String(p.saat || '08:00').split(':').map(Number);
    const base = p.basla ? new Date(p.basla + 'T00:00') : new Date(from); base.setHours(0, 0, 0, 0);
    let d = new Date(Math.max(base.getTime(), new Date(from).setHours(0, 0, 0, 0))); d.setHours(hh, mm, 0, 0);
    for (let i = 0; i < 400; i++) {
      const ok = p.siklik === 'gunluk' || (p.siklik === 'haftalik' && d.getDay() === +p.gun) || (p.siklik === 'aylik' && d.getDate() === Math.min(+p.gun || 1, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
      if (ok && d > from) return d.getTime();
      d.setDate(d.getDate() + 1); d.setHours(hh, mm, 0, 0);
    }
    return null;
  }
  RAPOR.nextRun = nextRun;
  const mailCfg = () => LS.get('rapor.mail', { url: '', token: '' });
  async function sendMail(to, subject, text, dosya, b64, html) {
    const c = mailCfg(); if (!c.url) throw new Error('E-posta servisi tanımlı değil');
    const payload = JSON.stringify({ token: c.token || '', to, subject, body: text, html: html || '', filename: dosya, b64, mime: XLSX_MIME });
    // Servis 60 sn içinde yanıt vermezse beklenmez; sıradaki raporlar takılmaz
    const kes = new AbortController(); const sure = setTimeout(() => kes.abort(), 60000);
    try {
      const r = await fetch(c.url, { signal: kes.signal, method: 'POST', body: payload, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow' });
      if (!r.ok) throw new Error(`E-posta servisi yanıt vermedi (HTTP ${r.status})`);
      const j = await r.json().catch(() => null);
      if (j && j.ok === false) throw new Error(j.error || 'Servis hatası');
      return j ? 'gönderildi' : 'gönderildi (yanıt okunamadı)';
    } catch (e) {
      if (kes.signal.aborted) throw new Error('E-posta servisi 60 saniyede yanıt vermedi; mail yine de gitmiş olabilir, gelen kutusunu kontrol edin');
      if (e.message && !/fetch|network|cors|load/i.test(e.message)) throw e;
      await fetch(c.url, { method: 'POST', mode: 'no-cors', body: payload, headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
      return 'gönderildi (doğrulanamadı)';
    } finally { clearTimeout(sure); }
  }
  RAPOR.sendMail = sendMail;
  async function runPlan(p, { manual } = {}) {
    const f = await makeFile(p.sayfa, p);
    const out = { id: 'R' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), planId: p.id, ad: p.ad, sayfa: p.sayfa, dosya: f.dosya, tarih: new Date().toISOString(), kayit: f.kayit, boyut: f.u8.length, b64: p.indir !== false ? 'idb' : '', eposta: '-', indirildi: false };
    if (p.eposta && p.alicilar) {
      try { out.eposta = await sendMail(p.alicilar, `[İşleyiş Portal] ${p.ad} · ${new Date().toLocaleDateString('tr-TR')}`, `Merhaba,\n\n"${p.ad}" raporu (${pageTitle(p.sayfa)}) ektedir.\nSıklık: ${SIKLIK[p.siklik]} · Kayıt sayısı: ${f.kayit}\n${f.t.donemTxt}\n\nBu e-posta İşleyiş Portal otomatik raporlama tarafından gönderildi.`, f.dosya, toB64(f.u8)); }
      catch (e) { out.eposta = 'hata: ' + e.message; }
    }
    if (p.indir === false && out.eposta !== 'gönderildi') out.b64 = 'idb'; // e-posta başarısız veya doğrulanamadıysa dosya kaybolmasın
    if (out.b64) await DB.KV.set('rapor:' + out.id, f.u8); // dosya baytları IndexedDB'de, listede yalnızca özet bilgisi
    saveOutputs([out, ...outputs()]);
    computeFark(out).catch(() => {}); // aynı kuraldan önceki raporla fark özeti
    const ps = plans(); const i = ps.findIndex((x) => x.id === p.id); if (i >= 0 && !manual) { ps[i] = { ...ps[i], son: out.tarih, sonraki: nextRun(ps[i], new Date()) }; savePlans(ps); } else if (i >= 0) { ps[i] = { ...ps[i], son: out.tarih }; savePlans(ps); }
    return out;
  }
  RAPOR.runPlan = runPlan;
  let ticking = false;
  async function tick() {
    if (ticking || LS.get('auto', {}).rapor === false) return; ticking = true;
    try {
      const now = Date.now(); const due = plans().filter((p) => p.aktif !== false && p.sonraki && p.sonraki <= now);
      for (const p of due) {
        try {
          const o = await runPlan(p);
          toast(`<b>${esc(p.ad)}</b> raporu hazırlandı (${fmtInt(o.kayit)} kayıt)${o.eposta !== '-' ? ` · e-posta ${esc(o.eposta)}` : ''}`, o.b64 ? { action: 'İndir', onAction: () => RAPOR.download(o.id), ms: 9000 } : { ms: 7000 });
        } catch (e) { console.error(e); const ps = plans(); const i = ps.findIndex((x) => x.id === p.id); if (i >= 0) { ps[i].sonraki = nextRun(ps[i], new Date()); ps[i].hata = e.message; savePlans(ps); } }
      }
      if (due.length) { APP.refreshNav && APP.refreshNav(); if (location.hash.startsWith('#/raporlar')) APP.rerender(); }
    } finally { ticking = false; }
  }
  setTimeout(tick, 2500); setInterval(tick, 60e3);
  RAPOR.download = async (id) => {
    const list = outputs(); const o = list.find((x) => x.id === id); if (!o) return;
    if (!o.b64) { toast('Dosya tarayıcıda saklanmıyor; raporu yeniden oluşturun.', { type: 'warn' }); return; }
    const bytes = o.b64 === 'idb' ? await DB.KV.get('rapor:' + o.id) : fromB64(o.b64);
    if (!bytes) { toast('Rapor dosyası bulunamadı; raporu yeniden oluşturun.', { type: 'warn' }); return; }
    UI.download(o.dosya, new Blob([bytes], { type: XLSX_MIME })); o.indirildi = true; saveOutputs(list); APP.refreshNav && APP.refreshNav();
  };
  /* ================= Aynı kuraldan üretilen raporları karşılaştırma =================
     Sistem, aynı zamanlamadan (planId) üretilmiş bir önceki raporu otomatik bulur. İlk sütun (kayıt anahtarı) ile
     satırlar eşleştirilir: eklenen, çıkan ve hücresi değişen kayıtlar listelenir. */
  const sameRule = (a, b) => a.id !== b.id && (a.planId || b.planId ? a.planId === b.planId : a.sayfa === b.sayfa);
  function prevOf(o, list = outputs()) { const i = list.findIndex((x) => x.id === o.id); return i < 0 ? null : list.slice(i + 1).find((x) => sameRule(o, x) && x.b64) || null; }
  RAPOR.prevOf = prevOf;
  async function readOut(o) {
    const bytes = o.b64 === 'idb' ? await DB.KV.get('rapor:' + o.id) : o.b64 ? fromB64(o.b64) : null; if (!bytes) return null;
    const wb = await EXCEL.run('read', { buf: bytes }); const rows = wb.sheets[wb.names[0]] || [];
    const cell = (v) => (v == null ? '' : String(v).trim());
    const head = (rows[0] || []).map(cell); const isD = head.map((h) => !/bütçe|tutar|bedel|m²|m2|adet|oran|puan|gün|sayı|maliyet|hakediş|prim/i.test(h) && /tarih|vade|bitiş|başlangıç|hedef|tamamlanma|kapanış|açılış|kabul|son statü/i.test(h));
    // Tarih sütunları Excel seri sayısı olarak okunur: GG.AA.YYYY metnine çevrilir
    const val = (v, j) => { if (isD[j] && typeof v === 'number' && Number.isInteger(v) && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 864e5)); return `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${d.getUTCFullYear()}`; } return cell(v); };
    return { head, rows: rows.slice(1).filter((r) => r.some((c) => cell(c) !== '')).map((r) => head.map((_, j) => val(r[j], j))) };
  }
  function diffTables(A, B) {
    // Aynı anahtar birden çok kez geçerse sırasıyla eşleşir (anahtar#2, anahtar#3 …)
    const keyed = (T) => { const seen = new Map(); return T.rows.map((r) => { const k = r[0] || '(boş)'; const n = (seen.get(k) || 0) + 1; seen.set(k, n); return [n > 1 ? `${k}#${n}` : k, r]; }); };
    const ka = keyed(A), kb = keyed(B); const ia = new Map(ka), ib = new Map(kb); const colA = new Map(A.head.map((h, i) => [h, i]));
    const eklenen = [], silinen = [], degisen = [];
    kb.forEach(([k, r]) => { const o = ia.get(k); if (!o) { eklenen.push(r); return; } const ch = []; B.head.forEach((h, j) => { const ja = colA.get(h); if (ja == null || j === 0) return; if ((o[ja] || '') !== (r[j] || '')) ch.push({ h, x: o[ja] || '', y: r[j] || '' }); }); if (ch.length) degisen.push({ k, r, ch }); });
    ka.forEach(([k, r]) => { if (!ib.has(k)) silinen.push(r); });
    return { head: B.head, headA: A.head, eklenen, silinen, degisen, yeniSut: B.head.filter((h) => !colA.has(h)), kalkanSut: A.head.filter((h) => !B.head.includes(h)), nA: A.rows.length, nB: B.rows.length };
  }
  async function computeFark(o) {
    const list0 = outputs(); const p = prevOf(o, list0); if (!p) return null;
    const [A, B] = await Promise.all([readOut(p), readOut(o)]); if (!A || !B) return null;
    const d = diffTables(A, B); const fark = { onceki: p.id, e: d.eklenen.length, s: d.silinen.length, d: d.degisen.length };
    const list = outputs(); const x = list.find((y) => y.id === o.id); if (x) { x.fark = fark; saveOutputs(list); }
    return fark;
  }
  RAPOR.computeFark = computeFark;
  const farkHtml = (o) => (o.fark ? (o.fark.e + o.fark.s + o.fark.d ? `<span class="rp-fark-b" title="Aynı kuraldan üretilen önceki rapora göre"><span class="diff-add-t">+${fmtInt(o.fark.e)}</span> <span class="diff-del-t">−${fmtInt(o.fark.s)}</span> <span class="diff-upd-t">~${fmtInt(o.fark.d)}</span> önceki rapora göre</span>` : '<span class="rp-fark-b">Önceki raporla aynı</span>') : '');
  const when = (x) => new Date(x.tarih).toLocaleString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  // İki tabloyu ({ head, rows }) karşılaştırır: raporlar ve Atölye çalışmaları aynı pencereyi kullanır. A: önceki / temel, B: yeni
  function showDiff(A, B, { ad = 'Karşılaştırma', onceki = 'Önceki', yeni = 'Yeni', aciklama = '' } = {}) {
    const d = diffTables(A, B);
    const LIM = 200; const hs = d.head.slice(0, 7);
    const tbl = (rows, cls, head = hs) => `<div class="mini-wrap" style="max-height:260px;overflow:auto"><table class="mini"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, LIM).map((r) => `<tr class="${cls}">${head.map((h, j) => `<td>${esc(r[j] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${rows.length > LIM ? `<small class="muted">İlk ${LIM} satır gösteriliyor; tamamı için Farkları Excel'e Aktar.</small>` : ''}`;
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-x>${icon('download', 'sm')}Farkları Excel'e Aktar</button><span class="grow"></span><button class="btn btn-primary" data-close>Kapat</button>`;
    modal({ title: `Karşılaştırma · ${esc(ad)}`, icon: 'columns', wide: true, body: `<p class="muted" style="margin-top:0">${aciklama ? `${esc(aciklama)}: ` : ''}<b>${esc(onceki)}</b> (${fmtInt(d.nA)} kayıt) → <b>${esc(yeni)}</b> (${fmtInt(d.nB)} kayıt). Satırlar ilk sütuna (<b>${esc(d.head[0] || 'anahtar')}</b>) göre eşleştirildi.</p>
      <div class="diff-sum"><span class="badge success">${fmtInt(d.eklenen.length)} Eklenen Kayıt</span><span class="badge danger">${fmtInt(d.silinen.length)} Çıkan Kayıt</span><span class="badge warning">${fmtInt(d.degisen.length)} Değişen Kayıt</span>${d.yeniSut.length ? `<span class="badge info plain">Yeni sütun: ${esc(d.yeniSut.join(', '))}</span>` : ''}${d.kalkanSut.length ? `<span class="badge plain">Kalkan sütun: ${esc(d.kalkanSut.join(', '))}</span>` : ''}</div>
      ${!d.eklenen.length && !d.silinen.length && !d.degisen.length ? `<div class="empty" style="padding:26px"><div class="ill">${icon('checkCircle', 'lg')}</div><b>Fark Yok</b>İki tablo aynı kayıtları ve değerleri içeriyor.</div>` : ''}
      ${d.degisen.length ? `<details class="imp-issues" open><summary>${icon('edit', 'sm')} Değişen Kayıtlar (${fmtInt(d.degisen.length)})</summary><div class="mini-wrap" style="max-height:280px;overflow:auto"><table class="mini"><thead><tr><th>${esc(d.head[0] || 'Kayıt')}</th><th>Alan</th><th>${esc(onceki)}</th><th>${esc(yeni)}</th></tr></thead><tbody>${d.degisen.slice(0, LIM).flatMap((x) => x.ch.map((c, i) => `<tr><td>${i ? '' : esc(x.r[0])}</td><td>${esc(c.h)}</td><td class="diff-old">${esc(c.x) || '<i>boş</i>'}</td><td class="diff-new">${esc(c.y) || '<i>boş</i>'}</td></tr>`)).join('')}</tbody></table></div></details>` : ''}
      ${d.eklenen.length ? `<details class="imp-issues" ${d.eklenen.length < 40 ? 'open' : ''}><summary>${icon('plus', 'sm')} Yalnızca “${esc(yeni)}” İçinde Olanlar (${fmtInt(d.eklenen.length)})</summary>${tbl(d.eklenen, 'diff-add')}</details>` : ''}
      ${d.silinen.length ? `<details class="imp-issues" ${d.silinen.length < 40 ? 'open' : ''}><summary>${icon('x', 'sm')} Yalnızca “${esc(onceki)}” İçinde Olanlar (${fmtInt(d.silinen.length)})</summary>${tbl(d.silinen, 'diff-del', d.headA.slice(0, 7))}</details>` : ''}`, foot });
    foot.querySelector('[data-x]').onclick = async () => {
      const col = (l) => ({ label: l, w: 18 });
      const sheets = [{ name: 'Özet', noFilter: true, cols: [col('Bilgi'), { label: 'Değer', w: 50 }], rows: [['Karşılaştırma', ad], ['Önceki / temel', onceki], ['Yeni', yeni], ['Eklenen kayıt', d.eklenen.length], ['Çıkan kayıt', d.silinen.length], ['Değişen kayıt', d.degisen.length]] },
        { name: 'Eklenen', cols: d.head.map(col), rows: d.eklenen }, { name: 'Çıkan', cols: d.headA.map(col), rows: d.silinen },
        { name: 'Değişen', cols: [col(d.head[0] || 'Kayıt'), col('Alan'), col('Önceki'), col('Yeni')], rows: d.degisen.flatMap((x) => x.ch.map((c) => [x.r[0], c.h, c.x, c.y])) }];
      try { const u8 = await buildXlsx(sheets); UI.download(`${String(ad).replace(/[\\/:*?"<>|]/g, '-')}_karsilastirma.xlsx`, new Blob([u8], { type: XLSX_MIME })); toast('Fark raporu indirildi'); } catch (e) { toast(esc(e.message), { type: 'error' }); }
    };
  }
  RAPOR.showDiff = showDiff;
  RAPOR.tableOf = (cols, rows) => ({ head: cols.map((c) => String(c && c.label != null ? c.label : c)), rows: rows.map((r) => r.map((v) => (v == null ? '' : String(v).trim()))) });
  // Karşılaştırılacak raporu seçme: aynı kuraldan olanlar en üstte, sonra diğer hazır raporlar
  function pickDialog(o) {
    const list = outputs().filter((x) => x.id !== o.id && x.b64).sort((x, y) => (sameRule(o, y) - sameRule(o, x)) || (y.tarih > x.tarih ? 1 : -1));
    if (!list.length) {
      const p = plans().find((x) => x.id === o.planId);
      toast('Karşılaştırılacak başka hazır rapor yok. Aynı raporu bir kez daha çalıştırınca ikisi karşılaştırılabilir.', p ? { type: 'warn', action: 'Şimdi Çalıştır ve Karşılaştır', ms: 9000, onAction: () => comparePlan(p.id) } : { type: 'warn', ms: 7000 });
      return;
    }
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('columns', 'sm')}Karşılaştır</button>`;
    const m = modal({ title: 'Hangi Raporla Karşılaştırılsın?', icon: 'columns', body: `<p class="muted" style="margin-top:0"><b>${esc(o.ad)}</b> · ${esc(when(o))} raporu seçtiğiniz raporla karşılaştırılır.</p><div class="pick-list">${list.slice(0, 30).map((x, i) => `<label class="pick-item"><input type="radio" name="rpk" value="${esc(x.id)}" ${i === 0 ? 'checked' : ''}><span><b>${esc(x.ad)}</b>${sameRule(o, x) ? ' <span class="badge success plain">Aynı kural</span>' : ''}<small>${esc(when(x))} · ${fmtInt(x.kayit)} kayıt · ${esc(pageTitle(x.sayfa))}</small></span></label>`).join('')}</div>`, foot });
    foot.querySelector('[data-ok]').onclick = () => { const v = (m.el.querySelector('[name=rpk]:checked') || {}).value; m.close(); if (v) compareDialog(o.id, v); };
  }
  async function compareDialog(id, otherId) {
    const list = outputs(); const o = list.find((x) => x.id === id); if (!o) return;
    const p = otherId ? list.find((x) => x.id === otherId) : prevOf(o, list);
    if (!p) { pickDialog(o); return; }
    const [old, neu] = p.tarih <= o.tarih ? [p, o] : [o, p];
    let A, B; try { [A, B] = await Promise.all([readOut(old), readOut(neu)]); } catch (e) { toast('Rapor dosyası okunamadı: ' + esc(e.message), { type: 'error' }); return; }
    if (!A || !B) { toast('Rapor dosyalarından biri tarayıcıda bulunamadı (yer açmak için silinmiş olabilir)', { type: 'warn' }); return; }
    const same = sameRule(o, p);
    showDiff(A, B, { ad: same ? o.ad : `${old.ad} ↔ ${neu.ad}`, onceki: same ? `Önceki · ${when(old)}` : `${old.ad} · ${when(old)}`, yeni: same ? `Yeni · ${when(neu)}` : `${neu.ad} · ${when(neu)}`, aciklama: same ? 'Aynı kuraldan üretilen iki rapor' : 'Farklı kurallardan iki rapor' });
  }
  // Zamanlanmış rapor satırından: son iki çıktıyı karşılaştırır; tek çıktı varsa raporu şimdi bir kez daha hazırlar
  async function comparePlan(planId) {
    const p = plans().find((x) => x.id === planId); if (!p) return;
    let outs = outputs().filter((x) => x.planId === planId && x.b64);
    if (outs.length < 2) {
      toast(outs.length ? 'Karşılaştırma için rapor şimdi bir kez daha hazırlanıyor…' : 'İlk rapor hazırlanıyor…');
      try { await runPlan(p, { manual: true }); } catch (e) { toast(esc(e.message), { type: 'error' }); return; }
      if (location.hash.startsWith('#/raporlar')) APP.rerender();
      outs = outputs().filter((x) => x.planId === planId && x.b64);
    }
    if (outs.length < 2) { toast('İlk rapor hazırlandı. Rapor bir sonraki çalıştığında (veya tekrar Karşılaştır’a bastığınızda) iki rapor karşılaştırılabilir.', { type: 'warn', ms: 8000 }); return; }
    compareDialog(outs[0].id, outs[1].id);
  }
  RAPOR.comparePlan = comparePlan;
  RAPOR.compare = compareDialog;
  RAPOR.notifications = () => outputs().filter((o) => o.b64 && !o.indirildi).slice(0, 5).map((o) => ({ id: 'rp-' + o.id, tone: 'info', ic: 'download', text: `<b>${esc(o.ad)}</b> raporu indirilmeye hazır`, sub: `${fmtInt(o.kayit)} kayıt · ${new Date(o.tarih).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}`, route: '#/raporlar', d: o.tarih.slice(0, 10) }));
  RAPOR.pendingCount = () => outputs().filter((o) => o.b64 && !o.indirildi).length;

  /* ================= Plan formu ================= */
  const validEmails = (s) => String(s || '').split(/[,;\s]+/).filter(Boolean);
  const emailOk = (s) => validEmails(s).length > 0 && validEmails(s).every((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
  function planDialog(p0, onDone, preset = {}) {
    const p = p0 || { id: 'P' + Date.now().toString(36), ad: '', sayfa: '', siklik: 'haftalik', gun: 1, saat: '08:00', basla: TODAY, donem: false, indir: true, eposta: false, alicilar: LS.get('rapor.varsayilanAlicilar', ''), aktif: true, ...preset };
    const filtre0 = p.filtre || null; const filtreSayfa = p.sayfa;
    const groups = new Map(); leaves().forEach((x) => { const g = x.mod.label; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(x); });
    const atl = window.ATOLYE ? ATOLYE.list() : [];
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-now>${icon('download', 'sm')}Şimdi bir kez indir</button><span class="grow"></span><button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('save', 'sm')}Kaydet</button>`;
    const m = modal({ title: p0 ? 'Zamanlanmış raporu düzenle' : 'Yeni zamanlanmış rapor', icon: 'calendar', wide: true, body: `
      <div class="form-grid">
        <div class="field span-2"><label for="rp_s">Rapor sayfası <span class="req">*</span></label><select class="select" id="rp_s"><option value="">Seçiniz…</option>${atl.length ? `<optgroup label="Atölye Çalışmaları">${atl.map((x) => `<option value="atolye/${esc(x.id)}" ${'atolye/' + x.id === p.sayfa ? 'selected' : ''}>${esc(x.ad)} · ${esc(x.olusturan)}${x.paylasim === 'Paylaşıldı' ? ' (paylaşılan)' : ''}</option>`).join('')}</optgroup>` : ''}${[...groups.entries()].map(([g, xs]) => `<optgroup label="${esc(g)}">${xs.map((x) => `<option value="${leafRef(x)}" ${leafRef(x) === p.sayfa ? 'selected' : ''}>${esc((x.group ? x.group + ' › ' : '') + x.leaf.label)}</option>`).join('')}</optgroup>`).join('')}</select></div>
        <div class="span-2" data-filtre></div>
        <div class="field span-2"><label for="rp_a">Rapor adı</label><input class="input" id="rp_a" value="${esc(p.ad)}" placeholder="Boş bırakılırsa sayfa adı kullanılır"></div>
        <div class="field"><span class="label">Sıklık</span><div class="seg">${Object.entries(SIKLIK).map(([v, l]) => `<label><input type="radio" name="rp_f" value="${v}" ${p.siklik === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>
        <div class="field" data-gun><label for="rp_g">Gün</label><select class="select" id="rp_g"></select></div>
        <div class="field"><label for="rp_t">Saat</label><input class="input" type="time" id="rp_t" value="${esc(p.saat)}"></div>
        <div class="field"><label for="rp_b">Başlangıç tarihi</label><input class="input" type="date" id="rp_b" value="${esc(p.basla || TODAY)}"></div>
        <label class="check span-2"><input type="checkbox" id="rp_d" ${p.donem ? 'checked' : ''}> Yalnızca dönem içindeki kayıtlar (günlük: son 1 gün, haftalık: son 7 gün, aylık: son 1 ay; sayfanın ilk tarih sütununa göre)</label>
        <div class="field span-2"><span class="label">Teslim</span>
          <label class="check"><input type="checkbox" id="rp_i" ${p.indir !== false ? 'checked' : ''}> Tarayıcıda indirilmeye hazırla (Otomatik Raporlama › Hazır raporlar)</label>
          <label class="check"><input type="checkbox" id="rp_e" ${p.eposta ? 'checked' : ''}> E-posta ile gönder</label>
          <input class="input" id="rp_m" value="${esc(p.alicilar)}" placeholder="alici@ornek.com, ikinci@ornek.com" style="margin-top:6px">
          ${mailCfg().url ? '' : `<div class="notice warning" style="margin-top:8px">${icon('info', 'sm')}<span>E-posta servisi henüz tanımlı değil. Otomatik Raporlama sayfasındaki <b>E-posta servisi</b> kartından ayarlayın; tanımlanana kadar dosya tarayıcıda hazırlanır.</span></div>`}</div>
        <label class="row span-2" style="justify-content:space-between"><span>Zamanlama Etkin</span><span class="switch"><input type="checkbox" id="rp_on" ${p.aktif !== false ? 'checked' : ''}><span></span></span></label>
        <div class="span-2 muted" data-next style="font-size:12.5px"></div>
      </div>`, foot });
    const $m = (s) => m.el.querySelector(s);
    const useF = () => !!filtre0 && $m('#rp_s').value === filtreSayfa && (!$m('#rp_fx') || $m('#rp_fx').checked);
    const drawFiltre = () => {
      const box = $m('[data-filtre]'); const ref = $m('#rp_s').value;
      if (!filtre0 || ref !== filtreSayfa) { box.innerHTML = ref ? `<div class="muted" style="font-size:12.5px">${icon('filter', 'sm')} Sayfanın tüm kayıtları raporlanır. Filtreli rapor için liste ekranında filtreleyip <b>Raporu zamanla</b>’ya basın.</div>` : ''; return; }
      const txt = filtreTxt(ref, filtre0); let n = '?'; try { n = fmtInt(collect(ref, { filtre: filtre0 }).rows.length); } catch (e) { /* yok say */ }
      const on = !$m('#rp_fx') || $m('#rp_fx').checked;
      box.innerHTML = `<div class="notice ${txt ? '' : 'warning'}">${icon('filter', 'sm')}<div class="filtre-box"><label class="check"><input type="checkbox" id="rp_fx" ${on ? 'checked' : ''}> Ekrandaki Filtreyi Uygula</label><span>${txt ? `${esc(txt)} · şu an <b>${n}</b> kayıt` : 'Ekranda filtre yok; sayfanın tüm kayıtları raporlanır.'}</span><small>Filtre her çalıştırmada güncel veriye yeniden uygulanır.</small></div></div>`;
    };
    drawFiltre();
    const read = () => ({ ...p, filtre: useF() ? filtre0 : null, sayfa: $m('#rp_s').value, ad: $m('#rp_a').value.trim(), siklik: $m('[name=rp_f]:checked').value, gun: +$m('#rp_g').value, saat: $m('#rp_t').value || '08:00', basla: $m('#rp_b').value || TODAY, donem: $m('#rp_d').checked, indir: $m('#rp_i').checked, eposta: $m('#rp_e').checked, alicilar: $m('#rp_m').value.trim(), aktif: $m('#rp_on').checked });
    const fillGun = () => {
      const f = $m('[name=rp_f]:checked').value; const sel = $m('#rp_g'); const w = $m('[data-gun]');
      w.style.visibility = f === 'gunluk' ? 'hidden' : '';
      const cur = sel.value !== '' ? +sel.value : p.gun !== '' && p.gun != null ? +p.gun : 1;
      sel.innerHTML = f === 'haftalik' ? [1, 2, 3, 4, 5, 6, 0].map((d) => `<option value="${d}" ${d === cur ? 'selected' : ''}>${GUNLER[d]}</option>`).join('') : Array.from({ length: 31 }, (_, i) => i + 1).map((d) => `<option value="${d}" ${d === Math.min(cur, 31) ? 'selected' : ''}>Ayın ${d}. günü${d > 28 ? ' (kısa aylarda son gün)' : ''}</option>`).join('');
    };
    const showNext = () => { const r = read(); const n = r.sayfa ? nextRun(r) : null; $m('[data-next]').innerHTML = n ? `${icon('clock', 'sm')} İlk çalışma: <b>${new Date(n).toLocaleString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</b>` : ''; };
    fillGun(); showNext();
    m.el.addEventListener('change', (e) => { if (e.target.name === 'rp_f') fillGun(); if (e.target.id === 'rp_s') { drawFiltre(); if (!$m('#rp_a').value.trim()) { const h = findRef(e.target.value); if (h) $m('#rp_a').placeholder = h.leaf.label; } } showNext(); });
    foot.querySelector('[data-now]').onclick = () => { const r = read(); if (!r.sayfa) { $m('#rp_s').classList.add('invalid'); toast('Rapor sayfasını seçin', { type: 'error' }); return; } RAPOR.downloadNow(r.sayfa, { ...r, ad: r.ad || findRef(r.sayfa).leaf.label }); };
    foot.querySelector('[data-ok]').onclick = () => {
      const r = read(); let bad = false;
      if (!r.sayfa) { $m('#rp_s').classList.add('invalid'); bad = true; }
      if (!r.indir && !r.eposta) { toast('En az bir teslim yöntemi seçin', { type: 'error' }); return; }
      if (r.eposta && !emailOk(r.alicilar)) { $m('#rp_m').classList.add('invalid'); bad = true; }
      if (bad) { toast('Zorunlu alanları kontrol edin', { type: 'error' }); return; }
      r.ad = r.ad || findRef(r.sayfa).leaf.label; r.sonraki = r.aktif ? nextRun(r) : null; delete r.hata;
      const ps = plans(); const i = ps.findIndex((x) => x.id === r.id); if (i >= 0) ps[i] = r; else ps.unshift(r); savePlans(ps);
      m.close(); toast(`<b>${esc(r.ad)}</b> zamanlandı${r.sonraki ? ` · ilk çalışma ${new Date(r.sonraki).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}`); onDone && onDone();
    };
  }
  RAPOR.planDialog = planDialog;

  /* ================= Sayfa ================= */
  const fmtSize = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  const sikTxt = (p) => (p.siklik === 'gunluk' ? `Her gün ${p.saat}` : p.siklik === 'haftalik' ? `Her ${GUNLER[+p.gun]} ${p.saat}` : `Her ayın ${p.gun}. günü ${p.saat}`);
  RAPOR.renderPage = (root, params = {}) => {
    const ps = plans(); const os = outputs(); const mc = mailCfg();
    root.innerHTML = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'Otomatik Raporlama' }])}
      <div class="page-head"><div><h1>Otomatik Raporlama <span class="badge violet plain">Yeni</span></h1><div class="sub">Seçtiğiniz liste sayfası veya Atölye çalışması günlük, haftalık ya da aylık olarak Excel (.xlsx) dosyasına dönüştürülür; tarayıcıda indirilmeye hazırlanır veya e-postayla gönderilir.</div></div><div class="actions"><button class="btn btn-primary" data-r="new">${icon('plus', 'sm')}Yeni zamanlanmış rapor</button></div></div>
      ${LS.get('auto', {}).rapor === false ? `<div class="notice warning" style="margin-bottom:14px">${icon('info', 'sm')}<span>Zamanlanmış raporlar otomasyonu kapalı. Üst çubuktaki ⚡ Otomasyonlar penceresinden açabilirsiniz.</span></div>` : ''}
      <div class="card" style="margin-bottom:16px"><div class="card-head"><h3>Zamanlanmış raporlar <span class="count-pill">${ps.length}</span></h3></div><div class="card-body flush">${ps.length ? `<div class="mini-wrap"><table class="mini"><thead><tr><th>Rapor</th><th>Sayfa</th><th>Zamanlama</th><th>Teslim</th><th>Son çalışma</th><th>Sonraki</th><th></th></tr></thead><tbody>${ps.map((p) => `<tr><td><b>${esc(p.ad)}</b>${p.aktif === false ? ' <span class="badge plain">Duraklatıldı</span>' : ''}${p.hata ? `<br><small style="color:var(--danger)">${esc(p.hata)}</small>` : ''}</td><td class="muted">${esc(pageTitle(p.sayfa))}${p.donem ? '<br><small>yalnızca dönem kayıtları</small>' : ''}${p.filtre && filtreTxt(p.sayfa, p.filtre) ? `<br><small>${icon('filter', 'sm')} ${esc(filtreTxt(p.sayfa, p.filtre))}</small>` : ''}</td><td>${esc(SIKLIK[p.siklik])}<br><small class="muted">${esc(sikTxt(p))}</small></td><td>${[p.indir !== false ? `<span class="tag">${icon('download', 'sm')}Tarayıcı</span>` : '', p.eposta ? `<span class="tag" title="${esc(p.alicilar)}">${icon('send', 'sm')}${validEmails(p.alicilar).length} alıcı</span>` : ''].join(' ')}</td><td class="nowrap">${p.son ? new Date(p.son).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '<span class="muted">—</span>'}</td><td class="nowrap">${p.aktif !== false && p.sonraki ? new Date(p.sonraki).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '<span class="muted">—</span>'}</td><td class="nowrap right"><button class="btn btn-sm" data-r="run" data-id="${esc(p.id)}" title="Şimdi çalıştır">${icon('zap', 'sm')}Çalıştır</button> <button class="btn btn-sm" data-r="cmpplan" data-id="${esc(p.id)}" title="Bu zamanlamanın son iki raporunu karşılaştır (tek rapor varsa şimdi bir kez daha hazırlar)">${icon('columns', 'sm')}Karşılaştır</button> <button class="btn btn-sm btn-ghost" data-r="edit" data-id="${esc(p.id)}" title="Düzenle">${icon('edit', 'sm')}</button> <button class="btn btn-sm btn-ghost" data-r="toggle" data-id="${esc(p.id)}" title="${p.aktif === false ? 'Sürdür' : 'Duraklat'}">${icon(p.aktif === false ? 'refresh' : 'clock', 'sm')}</button> <button class="btn btn-sm btn-ghost" data-r="del" data-id="${esc(p.id)}" title="Sil">${icon('trash', 'sm')}</button></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty" style="padding:26px"><div class="ill">${icon('calendar', 'lg')}</div><b>Henüz zamanlanmış rapor yok</b>Bir liste sayfasını veya Atölye çalışmasını seçip günlük, haftalık ya da aylık Excel raporu oluşturun. Liste sayfalarındaki <b>Raporu zamanla</b> düğmesini de kullanabilirsiniz.</div>`}</div></div>
      <div class="grid g-main">
        <div class="card"><div class="card-head"><h3>Hazır raporlar <span class="count-pill">${os.length}</span></h3><div class="actions">${os.length ? `<button class="btn btn-sm btn-ghost" data-r="clearout">${icon('trash', 'sm')}Tümünü temizle</button>` : ''}</div></div><div class="card-body flush">${os.length ? `<ul class="list-plain">${os.map((o) => `<li><span class="li-ic">${icon('file', 'sm')}</span><div class="li-t"><b>${esc(o.dosya)}</b>${o.b64 && !o.indirildi ? ' <span class="badge info plain">Yeni</span>' : ''}<small>${new Date(o.tarih).toLocaleString('tr-TR')} · ${fmtInt(o.kayit)} kayıt · ${fmtSize(o.boyut)}${o.eposta !== '-' ? ` · e-posta: ${esc(o.eposta)}` : ''}${o.silindi ? ' · dosya yer açmak için silindi' : ''}</small><span class="rp-fark" data-fark="${esc(o.id)}">${farkHtml(o)}</span></div>${o.b64 ? `<button class="btn btn-sm btn-ghost" data-r="cmp" data-id="${esc(o.id)}" title="${prevOf(o, os) ? 'Aynı kuraldan üretilen bir önceki raporla karşılaştır' : 'Başka bir hazır raporla karşılaştır'}">${icon('columns', 'sm')}${prevOf(o, os) ? 'Öncekiyle Karşılaştır' : 'Karşılaştır'}</button>` : ''}${o.b64 ? `<button class="btn btn-sm" data-r="dl" data-id="${esc(o.id)}">${icon('download', 'sm')}İndir</button>` : ''}<button class="btn btn-sm btn-ghost" data-r="delout" data-id="${esc(o.id)}" title="Listeden kaldır">${icon('x', 'sm')}</button></li>`).join('')}</ul>` : '<p class="muted" style="margin:0;padding:18px">Oluşturulan raporlar burada indirilmeye hazır bekler (son 30 rapor).</p>'}</div></div>
        <div class="stack">
          <div class="card"><div class="card-head"><h3>${icon('send')} E-posta servisi</h3>${mc.url ? '<span class="badge success plain">Tanımlı</span>' : '<span class="badge warning plain">Tanımlı değil</span>'}</div><div class="card-body stack">
            <p class="muted" style="margin:0;font-size:13px">Raporlar Google Apps Script Web Uygulaması üzerinden e-postayla gönderilir. Kurulum: proje klasöründeki <code>apps-script/RaporMail.gs</code> dosyasını yeni bir Apps Script projesine yapıştırın, <b>Dağıt › Web uygulaması</b> (Erişim: Herkes) olarak yayınlayın ve adresi aşağıya girin.</p>
            <div class="field"><label for="rm_u">Web uygulaması adresi</label><input class="input" id="rm_u" value="${esc(mc.url)}" placeholder="https://script.google.com/macros/s/…/exec"></div>
            <div class="field"><label for="rm_t">Güvenlik anahtarı <small class="muted">(Apps Script'teki RAPOR_TOKEN ile aynı olmalı)</small></label><input class="input" id="rm_t" type="password" value="${esc(mc.token)}" placeholder="Apps Script'teki RAPOR_TOKEN ile aynı" autocomplete="off"></div>
            <div class="row" style="flex-wrap:wrap"><button class="btn btn-primary" data-r="savemail">${icon('save', 'sm')}Kaydet</button><button class="btn" data-r="testmail">${icon('send', 'sm')}Test e-postası gönder</button></div>
          </div></div>
          <div class="card"><div class="card-head"><h3>Nasıl çalışır?</h3></div><div class="card-body"><ul class="checklist">${['Zamanı gelen raporlar portal açıkken her dakika kontrol edilir.', 'Portal kapalıyken kaçırılan rapor, portal açıldığında bir kez hazırlanır.', 'Dosya gerçek Excel (.xlsx) formatındadır: başlık satırı sabit, filtreli, tarih ve tutarlar sayısal.', 'İkinci sayfada rapor bilgisi (dönem, kayıt sayısı, oluşturma zamanı) yer alır.', 'Aynı kuraldan üretilen raporlar otomatik tanınır; eklenen, çıkan ve değişen kayıtlar “Öncekiyle Karşılaştır” ile görülür.'].map((x) => `<li class="ok">${icon('checkCircle', 'sm')}${x}</li>`).join('')}</ul></div></div>
        </div>
      </div>`;
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-r]'); if (!b) return; const a = b.dataset.r; const id = b.dataset.id;
      const rr = () => APP.rerender();
      if (a === 'new') planDialog(null, rr);
      if (a === 'edit') planDialog(plans().find((p) => p.id === id), rr);
      if (a === 'toggle') { const list = plans(); const p = list.find((x) => x.id === id); if (!p) { rr(); return; } p.aktif = p.aktif === false; p.sonraki = p.aktif ? nextRun(p) : null; savePlans(list); toast(p.aktif ? 'Zamanlama sürdürülüyor' : 'Zamanlama duraklatıldı'); rr(); }
      if (a === 'del' && (await confirmBox('Zamanlanmış raporu sil', 'Bu zamanlama silinecek. Daha önce hazırlanan dosyalar listede kalır.', 'Sil', true))) { savePlans(plans().filter((p) => p.id !== id)); rr(); }
      if (a === 'run') { b.disabled = true; try { const o = await runPlan(plans().find((p) => p.id === id), { manual: true }); toast(`Rapor hazırlandı (${fmtInt(o.kayit)} kayıt)${o.eposta !== '-' ? ` · e-posta ${esc(o.eposta)}` : ''}`, o.b64 ? { action: 'İndir', onAction: () => RAPOR.download(o.id) } : {}); } catch (err) { toast(esc(err.message), { type: 'error' }); } rr(); }
      if (a === 'dl') { await RAPOR.download(id); rr(); }
      if (a === 'cmp') compareDialog(id);
      if (a === 'cmpplan') { b.disabled = true; await comparePlan(id); b.disabled = false; }
      if (a === 'delout') { const li = b.closest('li'); const i = li ? [...li.parentElement.children].indexOf(li) : -1; const list = outputs(); const k = list[i] && list[i].id === id ? i : list.findIndex((o) => o.id === id); if (k >= 0) { DB.KV.del('rapor:' + list[k].id); list.splice(k, 1); } LS.del('rapor.cikti'); if (list.length) saveOutputs(list); toast('Rapor listeden kaldırıldı'); rr(); }
      if (a === 'clearout' && (await confirmBox('Hazır raporları temizle', 'Tarayıcıda saklanan tüm rapor dosyaları silinecek.', 'Temizle', true))) { outputs().forEach((o) => DB.KV.del('rapor:' + o.id)); LS.del('rapor.cikti'); rr(); }
      if (a === 'savemail') { const url = root.querySelector('#rm_u').value.trim(); if (url && !/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) { root.querySelector('#rm_u').classList.add('invalid'); toast('Adres bir Google Apps Script web uygulaması olmalı (https://script.google.com/…)', { type: 'error', ms: 6000 }); return; } LS.set('rapor.mail', { url, token: root.querySelector('#rm_t').value }); toast(url ? 'E-posta servisi kaydedildi' : 'E-posta servisi kaldırıldı'); rr(); }
      if (a === 'testmail') {
        const to = prompt('Test e-postası hangi adrese gönderilsin?'); if (!to) return; if (!emailOk(to)) { toast('Geçerli bir e-posta adresi girin', { type: 'error' }); return; }
        b.disabled = true; try { const f = await makeFile('talep/tum-acik-talepler', { ad: 'Test raporu' }); const st = await sendMail(to, '[İşleyiş Portal] Test raporu', 'Bu bir test e-postasıdır. Ekteki dosya otomatik raporlamanın örnek çıktısıdır.', f.dosya, toB64(f.u8)); toast(`Test e-postası ${esc(st)}`); } catch (err) { toast(esc(err.message), { type: 'error', ms: 6000 }); } b.disabled = false;
      }
    });
    os.filter((o) => !o.fark && o.b64 && prevOf(o, os)).slice(0, 8).forEach((o) => computeFark(o).then((f) => { const x = root.querySelector(`[data-fark="${esc(o.id)}"]`); if (x && f) x.innerHTML = farkHtml({ ...o, fark: f }); }).catch(() => {}));
    if (params.yeni) { const ref = params.yeni; history.replaceState(null, '', '#/raporlar'); planDialog(null, () => APP.rerender(), { sayfa: ref }); }
  };
})();
