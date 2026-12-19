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

  /* ================= XLSX üretici (bağımlılıksız) ================= */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  async function deflate(u8) {
    if (typeof CompressionStream === 'undefined') return null;
    try { const s = new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate-raw')); return new Uint8Array(await new Response(s).arrayBuffer()); } catch (e) { return null; }
  }
  function concat(parts) { const n = parts.reduce((s, p) => s + p.length, 0); const out = new Uint8Array(n); let o = 0; parts.forEach((p) => { out.set(p, o); o += p.length; }); return out; }
  async function zip(files) {
    const enc = new TextEncoder(); const parts = []; const central = []; let offset = 0;
    const d = new Date(); const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1); const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const f of files) {
      const raw = typeof f.data === 'string' ? enc.encode(f.data) : f.data; const nm = enc.encode(f.name);
      const crc = crc32(raw); const def = await deflate(raw); const useDef = def && def.length < raw.length; const body = useDef ? def : raw; const method = useDef ? 8 : 0;
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, method, true); lh.setUint16(10, time, true); lh.setUint16(12, date, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, body.length, true); lh.setUint32(22, raw.length, true); lh.setUint16(26, nm.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), nm, body);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, method, true); ch.setUint16(12, time, true); ch.setUint16(14, date, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, body.length, true); ch.setUint32(24, raw.length, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), nm);
      offset += 30 + nm.length + body.length;
    }
    const cd = concat(central);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cd.length, true); end.setUint32(16, offset, true);
    return concat([...parts, cd, new Uint8Array(end.buffer)]);
  }
  const xml = (s) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const colName = (i) => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const serial = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? (Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 864e5 : null; };
  const sheetName = (s, used) => { let n = String(s).replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Sayfa'; let k = 2; const b = n; while (used.has(n)) n = `${b.slice(0, 28)} (${k++})`; used.add(n); return n; };
  // sheets: [{ name, cols: [{ label, type, w }], rows: [[...]] }]  type: date | money | int | num | text
  async function buildXlsx(sheets) {
    const used = new Set(); const names = sheets.map((s) => sheetName(s.name, used));
    const STY = { date: 2, money: 3, num: 3, int: 4 };
    const sheetXml = (s) => {
      const last = colName(Math.max(0, s.cols.length - 1)); const n = s.rows.length + 1;
      const cell = (v, c, ref) => {
        if (v == null || v === '') return '';
        if (c.type === 'date') { const d = serial(v); if (d != null) return `<c r="${ref}" s="2"><v>${d}</v></c>`; }
        if (['money', 'num', 'int'].includes(c.type) && typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}" s="${STY[c.type]}"><v>${v}</v></c>`;
        if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"><v>${v}</v></c>`;
        return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
      };
      const head = `<row r="1">${s.cols.map((c, i) => `<c r="${colName(i)}1" s="1" t="inlineStr"><is><t>${xml(c.label)}</t></is></c>`).join('')}</row>`;
      const body = s.rows.map((r, ri) => `<row r="${ri + 2}">${r.map((v, i) => cell(v, s.cols[i] || {}, `${colName(i)}${ri + 2}`)).join('')}</row>`).join('');
      const widths = s.cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.w || 16}" customWidth="1"/>`).join('');
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0">${s.noFreeze ? '' : '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>'}</sheetView></sheetViews><cols>${widths}</cols><sheetData>${head}${body}</sheetData>${s.noFilter || !s.rows.length ? '' : `<autoFilter ref="A1:${last}${n}"/>`}</worksheet>`;
    };
    const files = [
      { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>` },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>' },
      { name: 'docProps/core.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xml(sheets[0].name)}</dc:title><dc:creator>İşleyiş Portal</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>` },
      { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${sheets.map((s, i) => (s.noFilter || !s.rows.length ? '' : `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xml(names[i].replace(/'/g, "''"))}'!$A$1:$${colName(Math.max(0, s.cols.length - 1))}$${s.rows.length + 1}</definedName>`)).join('')}</definedNames></workbook>` },
      { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
      { name: 'xl/styles.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd.mm.yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1D3A72"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' },
      ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(s) })),
    ];
    return zip(files);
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
  function periodStart(siklik, now = new Date()) { const d = new Date(now); d.setHours(0, 0, 0, 0); if (siklik === 'gunluk') d.setDate(d.getDate() - 1); else if (siklik === 'haftalik') d.setDate(d.getDate() - 7); else d.setMonth(d.getMonth() - 1); return DB.iso(d); }
  // Ekrandaki filtrenin okunur özeti
  function filtreTxt(ref, f) {
    if (!f) return '';
    const hit = findRef(ref); const all = hit ? (hit.leaf.cols || PAGES.COLS[hit.leaf.ds] || []) : [];
    const lbl = (k) => (all.find((c) => c.key === k) || { label: k }).label;
    const out = [];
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
    const info = { name: 'Rapor Bilgisi', noFilter: true, noFreeze: true, cols: [{ label: 'Alan', w: 22 }, { label: 'Değer', w: 60 }], rows: [['Rapor', opts.ad || t.title], ['Sayfa', t.sayfa], ['Sıklık', SIKLIK[opts.siklik] || 'Tek seferlik'], ['Dönem', t.donemTxt], ['Filtre', filtreTxt(ref, opts.filtre) || 'Yok (sayfanın tüm kayıtları)'], ['Kayıt sayısı', t.rows.length], ['Oluşturulma', now.toLocaleString('tr-TR')], ['Oluşturan', DB.ME.ad], ['Kaynak', 'İşleyiş Portal (örnek veri)']] };
    const u8 = await buildXlsx([{ name: t.title, cols: t.cols, rows: t.rows }, info]);
    const stamp = `${DB.iso(now)}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
    return { u8, dosya: `${(opts.ad || t.title).replace(/[\\/:*?"<>|]/g, '-')}_${stamp}.xlsx`, kayit: t.rows.length, t };
  }
  RAPOR.downloadNow = async (ref, opts = {}) => { try { const f = await makeFile(ref, opts); UI.download(f.dosya, new Blob([f.u8], { type: XLSX_MIME })); toast(`${fmtInt(f.kayit)} kayıt Excel olarak indirildi`); } catch (e) { toast(e.message, { type: 'error' }); } };

  /* ================= Zamanlama ================= */
  const plans = () => LS.get('rapor.plan', []);
  const savePlans = (p) => LS.set('rapor.plan', p);
  const outputs = () => LS.get('rapor.cikti', []);
  function saveOutputs(list) { list = list.slice(0, 30); while (list.length && !LS.trySet('rapor.cikti', list)) { const i = list.map((x) => !!x.b64).lastIndexOf(true); if (i < 0) break; list[i] = { ...list[i], b64: '', silindi: true }; } }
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
  async function sendMail(to, subject, text, dosya, b64) {
    const c = mailCfg(); if (!c.url) throw new Error('E-posta servisi tanımlı değil');
    const payload = JSON.stringify({ token: c.token || '', to, subject, body: text, filename: dosya, b64, mime: XLSX_MIME });
    try {
      const r = await fetch(c.url, { method: 'POST', body: payload, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow' });
      const j = await r.json().catch(() => null);
      if (j && j.ok === false) throw new Error(j.error || 'Servis hatası');
      return j ? 'gönderildi' : 'gönderildi (yanıt okunamadı)';
    } catch (e) {
      if (e.message && !/fetch|network|cors|load/i.test(e.message)) throw e;
      await fetch(c.url, { method: 'POST', mode: 'no-cors', body: payload, headers: { 'Content-Type': 'text/plain;charset=utf-8' } });
      return 'gönderildi (doğrulanamadı)';
    }
  }
  RAPOR.sendMail = sendMail;
  async function runPlan(p, { manual } = {}) {
    const f = await makeFile(p.sayfa, p); const b64 = toB64(f.u8);
    const out = { id: 'R' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), planId: p.id, ad: p.ad, sayfa: p.sayfa, dosya: f.dosya, tarih: new Date().toISOString(), kayit: f.kayit, boyut: f.u8.length, b64: p.indir !== false ? b64 : '', eposta: '-', indirildi: false };
    if (p.eposta && p.alicilar) {
      try { out.eposta = await sendMail(p.alicilar, `[İşleyiş Portal] ${p.ad} · ${new Date().toLocaleDateString('tr-TR')}`, `Merhaba,\n\n"${p.ad}" raporu (${pageTitle(p.sayfa)}) ektedir.\nSıklık: ${SIKLIK[p.siklik]} · Kayıt sayısı: ${f.kayit}\n${f.t.donemTxt}\n\nBu e-posta İşleyiş Portal otomatik raporlama tarafından gönderildi.`, f.dosya, b64); }
      catch (e) { out.eposta = 'hata: ' + e.message; }
    }
    if (p.indir === false && !out.eposta.startsWith('gönderildi')) out.b64 = b64; // e-posta başarısızsa dosya kaybolmasın
    saveOutputs([out, ...outputs()]);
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
  RAPOR.download = (id) => {
    const list = outputs(); const o = list.find((x) => x.id === id); if (!o) return;
    if (!o.b64) { toast('Dosya tarayıcıda saklanmıyor; raporu yeniden oluşturun.', { type: 'warn' }); return; }
    UI.download(o.dosya, new Blob([fromB64(o.b64)], { type: XLSX_MIME })); o.indirildi = true; saveOutputs(list); APP.refreshNav && APP.refreshNav();
  };
  RAPOR.notifications = () => outputs().filter((o) => o.b64 && !o.indirildi).slice(0, 5).map((o) => ({ id: 'rp-' + o.id, tone: 'info', ic: 'download', text: `<b>${esc(o.ad)}</b> raporu indirilmeye hazır`, sub: `${fmtInt(o.kayit)} kayıt · ${new Date(o.tarih).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}`, route: '#/raporlar', d: o.tarih.slice(0, 10) }));
  RAPOR.pendingCount = () => outputs().filter((o) => o.b64 && !o.indirildi).length;

  /* ================= Plan formu ================= */
  const validEmails = (s) => String(s || '').split(/[,;\s]+/).filter(Boolean);
  const emailOk = (s) => validEmails(s).length > 0 && validEmails(s).every((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
  function planDialog(p0, onDone, preset = {}) {
    const p = p0 || { id: 'P' + Date.now().toString(36), ad: '', sayfa: '', siklik: 'haftalik', gun: 1, saat: '08:00', basla: TODAY, donem: false, indir: true, eposta: false, alicilar: '', aktif: true, ...preset };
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
      const cur = +sel.value || +p.gun || 1;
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
      <div class="card" style="margin-bottom:16px"><div class="card-head"><h3>Zamanlanmış raporlar <span class="count-pill">${ps.length}</span></h3></div><div class="card-body flush">${ps.length ? `<div class="mini-wrap"><table class="mini"><thead><tr><th>Rapor</th><th>Sayfa</th><th>Zamanlama</th><th>Teslim</th><th>Son çalışma</th><th>Sonraki</th><th></th></tr></thead><tbody>${ps.map((p) => `<tr><td><b>${esc(p.ad)}</b>${p.aktif === false ? ' <span class="badge plain">Duraklatıldı</span>' : ''}${p.hata ? `<br><small style="color:var(--danger)">${esc(p.hata)}</small>` : ''}</td><td class="muted">${esc(pageTitle(p.sayfa))}${p.donem ? '<br><small>yalnızca dönem kayıtları</small>' : ''}${p.filtre && filtreTxt(p.sayfa, p.filtre) ? `<br><small>${icon('filter', 'sm')} ${esc(filtreTxt(p.sayfa, p.filtre))}</small>` : ''}</td><td>${esc(SIKLIK[p.siklik])}<br><small class="muted">${esc(sikTxt(p))}</small></td><td>${[p.indir !== false ? `<span class="tag">${icon('download', 'sm')}Tarayıcı</span>` : '', p.eposta ? `<span class="tag" title="${esc(p.alicilar)}">${icon('send', 'sm')}${validEmails(p.alicilar).length} alıcı</span>` : ''].join(' ')}</td><td class="nowrap">${p.son ? new Date(p.son).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '<span class="muted">—</span>'}</td><td class="nowrap">${p.aktif !== false && p.sonraki ? new Date(p.sonraki).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '<span class="muted">—</span>'}</td><td class="nowrap right"><button class="btn btn-sm" data-r="run" data-id="${p.id}" title="Şimdi çalıştır">${icon('zap', 'sm')}Çalıştır</button> <button class="btn btn-sm btn-ghost" data-r="edit" data-id="${p.id}" title="Düzenle">${icon('edit', 'sm')}</button> <button class="btn btn-sm btn-ghost" data-r="toggle" data-id="${p.id}" title="${p.aktif === false ? 'Sürdür' : 'Duraklat'}">${icon(p.aktif === false ? 'refresh' : 'clock', 'sm')}</button> <button class="btn btn-sm btn-ghost" data-r="del" data-id="${p.id}" title="Sil">${icon('trash', 'sm')}</button></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty" style="padding:26px"><div class="ill">${icon('calendar', 'lg')}</div><b>Henüz zamanlanmış rapor yok</b>Bir liste sayfasını veya Atölye çalışmasını seçip günlük, haftalık ya da aylık Excel raporu oluşturun. Liste sayfalarındaki <b>Raporu zamanla</b> düğmesini de kullanabilirsiniz.</div>`}</div></div>
      <div class="grid g-main">
        <div class="card"><div class="card-head"><h3>Hazır raporlar <span class="count-pill">${os.length}</span></h3><div class="actions">${os.length ? `<button class="btn btn-sm btn-ghost" data-r="clearout">${icon('trash', 'sm')}Tümünü temizle</button>` : ''}</div></div><div class="card-body flush">${os.length ? `<ul class="list-plain">${os.map((o) => `<li><span class="li-ic">${icon('file', 'sm')}</span><div class="li-t"><b>${esc(o.dosya)}</b>${o.b64 && !o.indirildi ? ' <span class="badge info plain">Yeni</span>' : ''}<small>${new Date(o.tarih).toLocaleString('tr-TR')} · ${fmtInt(o.kayit)} kayıt · ${fmtSize(o.boyut)}${o.eposta !== '-' ? ` · e-posta: ${esc(o.eposta)}` : ''}${o.silindi ? ' · dosya yer açmak için silindi' : ''}</small></div>${o.b64 ? `<button class="btn btn-sm" data-r="dl" data-id="${o.id}">${icon('download', 'sm')}İndir</button>` : ''}<button class="btn btn-sm btn-ghost" data-r="delout" data-id="${o.id}" title="Listeden kaldır">${icon('x', 'sm')}</button></li>`).join('')}</ul>` : '<p class="muted" style="margin:0;padding:18px">Oluşturulan raporlar burada indirilmeye hazır bekler (son 30 rapor).</p>'}</div></div>
        <div class="stack">
          <div class="card"><div class="card-head"><h3>${icon('send')} E-posta servisi</h3>${mc.url ? '<span class="badge success plain">Tanımlı</span>' : '<span class="badge warning plain">Tanımlı değil</span>'}</div><div class="card-body stack">
            <p class="muted" style="margin:0;font-size:13px">Raporlar Google Apps Script Web Uygulaması üzerinden e-postayla gönderilir. Kurulum: proje klasöründeki <code>apps-script/RaporMail.gs</code> dosyasını yeni bir Apps Script projesine yapıştırın, <b>Dağıt › Web uygulaması</b> (Erişim: Herkes) olarak yayınlayın ve adresi aşağıya girin.</p>
            <div class="field"><label for="rm_u">Web uygulaması adresi</label><input class="input" id="rm_u" value="${esc(mc.url)}" placeholder="https://script.google.com/macros/s/…/exec"></div>
            <div class="field"><label for="rm_t">Güvenlik anahtarı (isteğe bağlı)</label><input class="input" id="rm_t" type="password" value="${esc(mc.token)}" placeholder="Apps Script'teki RAPOR_TOKEN ile aynı" autocomplete="off"></div>
            <div class="row" style="flex-wrap:wrap"><button class="btn btn-primary" data-r="savemail">${icon('save', 'sm')}Kaydet</button><button class="btn" data-r="testmail">${icon('send', 'sm')}Test e-postası gönder</button></div>
          </div></div>
          <div class="card"><div class="card-head"><h3>Nasıl çalışır?</h3></div><div class="card-body"><ul class="checklist">${['Zamanı gelen raporlar portal açıkken her dakika kontrol edilir.', 'Portal kapalıyken kaçırılan rapor, portal açıldığında bir kez hazırlanır.', 'Dosya gerçek Excel (.xlsx) formatındadır: başlık satırı sabit, filtreli, tarih ve tutarlar sayısal.', 'İkinci sayfada rapor bilgisi (dönem, kayıt sayısı, oluşturma zamanı) yer alır.'].map((x) => `<li class="ok">${icon('checkCircle', 'sm')}${x}</li>`).join('')}</ul></div></div>
        </div>
      </div>`;
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-r]'); if (!b) return; const a = b.dataset.r; const id = b.dataset.id;
      const rr = () => APP.rerender();
      if (a === 'new') planDialog(null, rr);
      if (a === 'edit') planDialog(plans().find((p) => p.id === id), rr);
      if (a === 'toggle') { const list = plans(); const p = list.find((x) => x.id === id); p.aktif = p.aktif === false; p.sonraki = p.aktif ? nextRun(p) : null; savePlans(list); toast(p.aktif ? 'Zamanlama sürdürülüyor' : 'Zamanlama duraklatıldı'); rr(); }
      if (a === 'del' && (await confirmBox('Zamanlanmış raporu sil', 'Bu zamanlama silinecek. Daha önce hazırlanan dosyalar listede kalır.', 'Sil', true))) { savePlans(plans().filter((p) => p.id !== id)); rr(); }
      if (a === 'run') { b.disabled = true; try { const o = await runPlan(plans().find((p) => p.id === id), { manual: true }); toast(`Rapor hazırlandı (${fmtInt(o.kayit)} kayıt)${o.eposta !== '-' ? ` · e-posta ${esc(o.eposta)}` : ''}`, o.b64 ? { action: 'İndir', onAction: () => RAPOR.download(o.id) } : {}); } catch (err) { toast(err.message, { type: 'error' }); } rr(); }
      if (a === 'dl') { RAPOR.download(id); rr(); }
      if (a === 'delout') { const li = b.closest('li'); const i = li ? [...li.parentElement.children].indexOf(li) : -1; const list = outputs(); const k = list[i] && list[i].id === id ? i : list.findIndex((o) => o.id === id); if (k >= 0) list.splice(k, 1); LS.del('rapor.cikti'); if (list.length) saveOutputs(list); toast('Rapor listeden kaldırıldı'); rr(); }
      if (a === 'clearout' && (await confirmBox('Hazır raporları temizle', 'Tarayıcıda saklanan tüm rapor dosyaları silinecek.', 'Temizle', true))) { LS.del('rapor.cikti'); rr(); }
      if (a === 'savemail') { const url = root.querySelector('#rm_u').value.trim(); if (url && !/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) { root.querySelector('#rm_u').classList.add('invalid'); toast('Adres bir Google Apps Script web uygulaması olmalı (https://script.google.com/…)', { type: 'error', ms: 6000 }); return; } LS.set('rapor.mail', { url, token: root.querySelector('#rm_t').value }); toast(url ? 'E-posta servisi kaydedildi' : 'E-posta servisi kaldırıldı'); rr(); }
      if (a === 'testmail') {
        const to = prompt('Test e-postası hangi adrese gönderilsin?'); if (!to) return; if (!emailOk(to)) { toast('Geçerli bir e-posta adresi girin', { type: 'error' }); return; }
        b.disabled = true; try { const f = await makeFile('talep/tum-acik-talepler', { ad: 'Test raporu' }); const st = await sendMail(to, '[İşleyiş Portal] Test raporu', 'Bu bir test e-postasıdır. Ekteki dosya otomatik raporlamanın örnek çıktısıdır.', f.dosya, toB64(f.u8)); toast(`Test e-postası ${esc(st)}`); } catch (err) { toast(err.message, { type: 'error', ms: 6000 }); } b.disabled = false;
      }
    });
    if (params.yeni) { const ref = params.yeni; history.replaceState(null, '', '#/raporlar'); planDialog(null, () => APP.rerender(), { sayfa: ref }); }
  };
})();
