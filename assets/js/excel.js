/* =========================================================
   Veri dosyası (çok sekmeli .xlsx): tam yedek, geri yükleme, kısmi aktarım, deneme dosyası
   Düzen: _Bilgi › Kullanıcı/ayar sekmeleri › her modül için önce özet sekmesi, ardından tablo sekmeleri.
   Sütun başlıkları teknik alan kimlikleridir (snake_case); alt tablolar ana kayda anahtarıyla bağlanır.
   ========================================================= */
(function () {
  'use strict';
  const { esc, toast, fmtInt } = UI;
  const EX = window.EXCEL = {};
  const SCHEMA_VER = 1;

  /* ---------------- Sekme düzeni ---------------- */
  // tablo: { sheet, ds } veya alt tablo: { sheet, parent, field, fk }
  const MODULES = [
    { sheet: 'İnşaatYönetimi', label: 'İnşaat Yönetimi', tables: [
      { sheet: 'İnşaat_Projeler', ds: 'projeler', label: 'Projeler' },
      { sheet: 'İnşaat_ZamanÇizelgesi', parent: 'projeler', field: 'zaman', fk: 'proje_kodu', label: 'Proje zaman çizelgesi (tadilat programı)' },
      { sheet: 'İnşaat_Faturalar', ds: 'faturalar', label: 'Faturalar' },
      { sheet: 'İnşaat_Faturaİçeriği', parent: 'faturalar', field: 'icerik', fk: 'fatura_no', label: 'Fatura içeriğindeki menkuller' },
    ] },
    { sheet: 'EmlakYönetimi', label: 'Emlak Yönetimi', tables: [
      { sheet: 'Emlak_Binalar', ds: 'binalar', label: 'Bina kartları' },
      { sheet: 'Emlak_BinaKatları', parent: 'binalar', field: 'katlar', fk: 'bina_id', label: 'Bina kat alanları' },
      { sheet: 'Emlak_Şubeler', ds: 'subeler', label: 'Şube kartları' },
      { sheet: 'Emlak_ŞubeReklamları', parent: 'subeler', field: 'reklamlar', fk: 'sube_kodu', label: 'Şube reklam ve tabelaları' },
      { sheet: 'Emlak_Gayrimenkuller', ds: 'gayrimenkuller', label: 'Gayrimenkuller' },
      { sheet: 'Emlak_GmMalikleri', parent: 'gayrimenkuller', field: 'malikler', fk: 'gayrimenkul_no', label: 'Gayrimenkul malikleri' },
      { sheet: 'Emlak_GmBölümleri', ds: 'bolumler', label: 'Kat / bölüm kullanımları' },
      { sheet: 'Emlak_DASK', ds: 'dask', label: 'DASK poliçeleri' },
      { sheet: 'Emlak_Vergi', ds: 'vergi', label: 'Emlak vergisi ödemeleri' },
      { sheet: 'Emlak_Beyannameler', ds: 'beyanlar', label: 'İlan ve reklam beyannameleri' },
      { sheet: 'Emlak_Taşınmaz', ds: 'tasinmaz', label: 'Taşınmaz işlemleri' },
      { sheet: 'Emlak_SabitKıymetler', ds: 'sabitKiymet', label: 'Sabit kıymetler (demirbaşlar)' },
      { sheet: 'Emlak_YangınEnvanteri', ds: 'yangin', label: 'Yangın yönetmeliği envanteri' },
      { sheet: 'Depo_Menkuller', ds: 'menkuller', label: 'Depo menkulleri (TUTOM, ATOM, Kule)' },
    ] },
    { sheet: 'TalepYönetimi', label: 'Talep Yönetimi', tables: [
      { sheet: 'Talep_Talepler', ds: 'talepler', label: 'Talepler' },
      { sheet: 'Talep_İşEmirleri', ds: 'isEmirleri', label: 'İş emirleri' },
      { sheet: 'Talep_Görevler', ds: 'gorevler', label: 'Görevler' },
      { sheet: 'Talep_GörevYorumları', parent: 'gorevler', field: 'yorumlar', fk: 'gorev_no', label: 'Görev yorumları' },
      { sheet: 'Talep_Firmalar', ds: 'firmalar', label: 'Görev atanan firmalar' },
    ] },
    { sheet: 'Kibele', label: 'Satın Alma (Kibele)', tables: [
      { sheet: 'Kibele_Formlar', ds: 'satinAlma', label: 'Satın alma formları' },
      { sheet: 'Kibele_Kalemler', parent: 'satinAlma', field: 'kalemler', fk: 'tal_no', label: 'Form kalemleri' },
      { sheet: 'Kibele_Tarihçe', parent: 'satinAlma', field: 'tarihce', fk: 'tal_no', label: 'Onay ve işlem tarihçesi' },
      { sheet: 'Kibele_Tedarikçiler', ds: 'tedarikciler', label: 'Tedarikçiler' },
    ] },
  ];
  // Modüllerden önce gelen genel sekmeler (özet sekmesi yok)
  const TOP = [{ sheet: 'Kullanıcılar', ds: 'kullanicilar', label: 'Kullanıcılar, roller ve yetkiler' }, { sheet: 'Yetki_Talepleri', ds: 'yetkiTalepleri', label: 'Yetki talepleri ve kararları' }, { sheet: 'Ekler_Notlar', ds: 'ekler', label: 'Kayıtlara eklenen notlar ve doküman listesi (dosya içerikleri hariç)' }, { sheet: 'Notlar', ds: 'notlar', label: 'Yönetici notları ve son tarihler' }, { sheet: 'Atölyeler', ds: 'atolyeler', label: 'Atölye çalışmaları (kayıtlı ve paylaşılan)' }, { sheet: 'Değişiklikler', ds: 'degisiklikler', label: 'Değişiklik geçmişi (kim, ne zaman, eski → yeni)' }];
  const TABLES = TOP.concat(MODULES.flatMap((m) => m.tables.map((t) => ({ ...t, mod: m }))));
  EX.TOP = TOP;
  const DERIVED = ['reklam', 'lokasyon']; // şubelerden yeniden üretilir
  EX.MODULES = MODULES; EX.TABLES = TABLES;

  /* ---------------- Alan kimlikleri ---------------- */
  const snake = (k) => String(k).replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/([A-Z])([A-Z][a-z])/g, '$1_$2').toLowerCase();
  const ARR = { subeler: ['reklamlar'], binalar: ['katlar'], gayrimenkuller: ['malikler'], satinAlma: ['kalemler', 'tarihce'], gorevler: ['yorumlar'], projeler: ['zaman'], faturalar: ['icerik'] };
  const isoRe = /^\d{4}-\d{2}-\d{2}$/;
  // Sütunlar: şablon (deneme) verisindeki tüm alanlar + mevcut veride ek alanlar; boş tablolarda da başlık hazır gelir
  function fieldsOf(rows, skip = []) { const seen = new Set(); const out = []; rows.forEach((r) => Object.keys(r || {}).forEach((k) => { if (!seen.has(k) && !skip.includes(k) && !(Array.isArray(r[k]) && (r[k].length === 0 || typeof r[k][0] === 'object'))) { seen.add(k); out.push(k); } })); return out; }
  const keyOfParent = (t) => DB.KEYS[t.parent];
  // Deneme verisinde örneği olmayan tablolar için sabit sütunlar (boş şablonda da başlık gelsin)
  const FIXED = { degisiklikler: ['id', 'zaman', 'ds', 'kayit', 'alan', 'eski', 'yeni', 'kim', 'sicil', 'kaynak', 'onay', 'ytId', 'ham', 'onayVeren', 'onayTarihi'], yetkiTalepleri: ['id', 'sicil', 'ad', 'alan', 'gerekce', 'tarih', 'durum', 'karar', 'kararVeren', 'kararTarihi', 'sureGun', 'bitisIstek', 'bitis', 'denetim'], ekler: ['id', 'ds', 'kayit', 'tur', 'kategori', 'metin', 'ad', 'boyut', 'mime', 'kapak', 'ekleyen', 'sicil', 'zaman', 'duzen'] };
  function tableFields(t, src) {
    if (t.ds) return fieldsOf([...(FIXED[t.ds] ? [Object.fromEntries(FIXED[t.ds].map((k) => [k, '']))] : []), ...DB.DEMO[t.ds].slice(0, 200), ...src[t.ds]], ARR[t.ds] || []);
    const kids = (s) => s[t.parent].flatMap((p) => p[t.field] || []); // seyrek dolu alanlar da yedeğe girsin diye bütün satırlara bakılır
    return fieldsOf([...(t.field === 'yorumlar' ? [{ by: '', text: '', tarih: '', saat: '' }] : []), ...kids(DB.DEMO), ...kids(src)]);
  }
  // Alan etiketi: önce o tablonun sütun adı, sonra diğer tablolardaki aynı alan, sonra sözlük, en son okunur hale getirilmiş kimlik
  const LBL = { id: 'Kayıt No', icerik: 'Fatura İçeriği', duzen: 'Düzenleme Tarihçesi', birimFiyat: 'Birim Fiyat', gonderilen: 'Gönderilen Adet', yer: 'Gönderildiği Yer', faturaNo: 'Fatura No', binaId: 'Bina No', binaAdi: 'Bina Adı', il: 'İl', ilce: 'İlçe', adres: 'Adres', lat: 'Enlem', lng: 'Boylam', tip: 'Tip', kod: 'Kod', ad: 'Ad', aktif: 'Aktif', aciklama: 'Açıklama', tarih: 'Tarih', durum: 'Durum', sube: 'Şube', subeKod: 'Şube Kodu', subeAdi: 'Şube Adı', anaSube: 'Bağlı Olduğu Şube', kapanis: 'Kapanış Tarihi', acilis: 'Açılış Tarihi', sonTadilat: 'Son Tadilat Tarihi', kasaOdasi: 'Kasa Odası', kiralikKasa: 'Kiralık Kasa', kepenk: 'Kepenk', kursunGecirmezCam: 'Kurşun Geçirmez Cam', acilKacisKapisi: 'Acil Kaçış Kapısı', acilKacisPenceresi: 'Acil Kaçış Penceresi', sorumluInsaat: 'Sorumlu İnşaat Mühendisi', sorumluMekanik: 'Sorumlu Mekanik Mühendisi', sorumluElektrik: 'Sorumlu Elektrik Mühendisi', depremIvme: 'Deprem İvmesi', yapimYili: 'Yapım Yılı', ortakAlan: 'Ortak Alan (m²)', hedefBitis: 'Hedef Bitiş', oncelik: 'Öncelik', puan: 'Puan', sicil: 'Sicil', rol: 'Rol', disiplin: 'Disiplin', birim: 'Birim', ekip: 'Ekip', unvan: 'Unvan', eposta: 'E-posta', telefon: 'Telefon', metin: 'Not', sonTarih: 'Son Tarih', gonderen: 'Gönderen', alici: 'Alıcı' };
  const titleTr = (s) => s.split(' ').map((w) => (w ? w[0].toLocaleUpperCase('tr-TR') + w.slice(1) : w)).join(' ');
  const labelOf = (ds, k) => {
    const c = (PAGES.COLS[ds] || []).find((x) => x.key === k); if (c) return c.label;
    if (LBL[k]) return LBL[k];
    for (const cs of Object.values(PAGES.COLS)) { const x = cs.find((y) => y.key === k); if (x) return x.label; }
    return titleTr(snake(k).replace(/_/g, ' '));
  };
  EX.fieldId = (k) => snake(k);
  // Alan kataloğu: Atölye önerileri ve alan kimliği ipuçları için
  let CAT = null;
  EX.catalog = () => CAT || (CAT = TABLES.filter((t) => t.ds && DB.DS[t.ds]).flatMap((t) => tableFields(t, DB.DS).map((k) => ({ id: snake(k), key: k, ds: t.ds, sheet: t.sheet, table: t.label, label: labelOf(t.ds, k) || snake(k).replace(/_/g, ' ') }))));
  EX.resetCatalog = () => { CAT = null; };

  /* ---------------- Hücre dönüşümleri ---------------- */
  const out = (v) => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : v);
  const serialToIso = (n) => { const d = new Date(Math.round((n - 25569) * 864e5)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`; };
  // Türkçe biçimli sayı: binlik nokta, ondalık virgül. Biçim tanınmazsa NaN
  function trNum(v) {
    if (typeof v === 'number') return v; const s = String(v).trim().replace(/\s/g, '');
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'));
    if (/^-?\d+,\d+$/.test(s)) return Number(s.replace(',', '.'));
    return s === '' ? NaN : Number(s);
  }
  function inp(v, sample) {
    if (v === '' || v == null) return typeof sample === 'number' || sample === null ? null : '';
    if (typeof sample === 'string' && isoRe.test(sample) && typeof v === 'number') return serialToIso(v);
    if (typeof sample === 'boolean') return v === true || /^(true|evet|1|e)$/i.test(String(v));
    if (typeof sample === 'number' && typeof v === 'string') { const n = trNum(v); return Number.isFinite(n) ? n : v; }
    if (typeof sample === 'string' && typeof v === 'number') return String(v);
    if (typeof v === 'string' && /^[[{]/.test(v) && Array.isArray(sample)) { try { return JSON.parse(v); } catch (e) { return v; } }
    return v;
  }
  const sampleOf = (rows, k) => { for (const r of rows) { if (r && r[k] !== '' && r[k] != null) return r[k]; } return undefined; };

  /* ---------------- Worker köprüsü ---------------- */
  let W = null; let seq = 0; const wait = new Map();
  function worker() {
    if (W === false) return null;
    if (W) return W;
    try { W = new Worker('assets/js/excel-worker.js'); W.onmessage = (e) => { const p = wait.get(e.data.id); if (!p) return; wait.delete(e.data.id); e.data.ok ? p.res(e.data.result) : p.rej(new Error(e.data.error)); }; W.onerror = () => { W = false; wait.forEach((p) => p.retry()); wait.clear(); }; return W; } catch (e) { W = false; return null; }
  }
  // Worker açılamazsa (ör. dosyadan çift tıklayarak açıldığında) aynı sayfa kurucusu ana iş parçacığında çalışır
  function buildWs(X, s) {
    const ws = X.utils.aoa_to_sheet(s.aoa);
    if (s.widths) ws['!cols'] = s.widths.map((w) => ({ wch: w }));
    if (s.types) {
      const FMT = { money: '#,##0.00', num: '#,##0.##', int: '#,##0', date: 'dd.mm.yyyy' };
      for (let r = 1; r < s.aoa.length; r++) s.types.forEach((t, c) => { if (!FMT[t]) return; const cell = ws[X.utils.encode_cell({ r, c })]; if (!cell) return; if (t === 'date' && cell.t === 's') { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(cell.v); if (m) { cell.t = 'n'; cell.v = (Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 864e5; } } if (cell.t === 'n') cell.z = FMT[t]; });
    }
    if (s.filter && s.aoa.length > 1) ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: s.aoa.length - 1, c: Math.max(0, s.aoa[0].length - 1) } }) };
    return ws;
  }
  let libP = null;
  const lib = () => window.XLSX ? Promise.resolve(window.XLSX) : (libP = libP || new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'assets/vendor/xlsx.full.min.js'; s.onload = () => res(window.XLSX); s.onerror = () => rej(new Error('Excel kütüphanesi yüklenemedi')); document.head.appendChild(s); }));
  async function direct(op, data) {
    const X = await lib();
    if (op === 'write') { const wb = X.utils.book_new(); data.sheets.forEach((s) => X.utils.book_append_sheet(wb, buildWs(X, s), s.name)); return X.write(wb, { type: 'array', bookType: 'xlsx', compression: true }); }
    const wb = X.read(data.buf, { type: 'array' }); const sheets = {}; wb.SheetNames.forEach((n) => { sheets[n] = X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }); }); return { names: wb.SheetNames, sheets };
  }
  function run(op, data) {
    const w = worker(); if (!w) return direct(op, data);
    return new Promise((res, rej) => { const id = ++seq; wait.set(id, { res, rej, retry: () => direct(op, data).then(res, rej) }); w.postMessage({ id, op, data }); });
  }

  /* ---------------- Dışa aktarma ---------------- */
  function buildSheets(src, { only, demo } = {}) {
    const pick = (t) => !only || only.includes(t.sheet);
    const now = new Date();
    const sheets = [];
    const count = (t) => (t.ds ? src[t.ds].length : src[t.parent].reduce((s, p) => s + (p[t.field] || []).length, 0));
    sheets.push({ name: '_Bilgi', widths: [24, 60], aoa: [['alan', 'değer'], ['uygulama', 'işleyiş-portal'], ['şema_sürümü', SCHEMA_VER], ['dosya_türü', demo ? 'Deneme verisi (kurgusal)' : only ? 'Kısmi yedek' : 'Tam yedek'], ['oluşturma', now.toISOString()], ['oluşturan', DB.ME.ad], ['sekmeler', TABLES.filter(pick).map((t) => t.sheet).join(', ')], ['not', 'Sütun başlıkları alan kimlikleridir; değiştirmeyin. Satır ekleyip silebilir, hücreleri düzenleyebilirsiniz.']] });
    TOP.filter(pick).forEach((t) => { const fs = tableFields(t, src); const head = fs.map(snake); sheets.push({ name: t.sheet, filter: true, widths: head.map((h) => Math.min(40, Math.max(12, h.length + 4))), aoa: [head, ...src[t.ds].map((r) => fs.map((k) => out(r[k])))] }); });

    MODULES.forEach((m) => {
      const ts = m.tables.filter(pick); if (!ts.length) return;
      const ov = [['tablo_sekmesi', 'açıklama', 'kayıt_sayısı', 'alan_kimliği', 'alan_etiketi', 'bağlantı']];
      ts.forEach((t) => { const fs = tableFields(t, src); fs.forEach((k, i) => ov.push([i ? '' : t.sheet, i ? '' : t.label, i ? '' : count(t), snake(k), labelOf(t.ds || t.parent, k), i ? '' : t.parent ? `${t.fk} → ${MODULES.flatMap((x) => x.tables).find((x) => x.ds === t.parent).sheet}` : `anahtar: ${snake(DB.KEYS[t.ds])}`])); if (t.parent) ov.push(['', '', '', t.fk, 'Ana kaydın anahtarı', '']); });
      sheets.push({ name: m.sheet, widths: [24, 28, 12, 28, 30, 36], aoa: ov });
      ts.forEach((t) => {
        const fs = tableFields(t, src);
        let head, rows;
        if (t.ds) { head = fs.map(snake); rows = src[t.ds].map((r) => fs.map((k) => out(r[k]))); }
        else { const pk = keyOfParent(t); head = [t.fk, 'sıra', ...fs.map(snake)]; rows = []; src[t.parent].forEach((p) => (p[t.field] || []).forEach((c, i) => rows.push([p[pk], i + 1, ...fs.map((k) => out(c[k]))]))); }
        sheets.push({ name: t.sheet, filter: true, widths: head.map((h) => Math.min(40, Math.max(10, h.length + 2))), aoa: [head, ...rows] });
      });
    });
    return sheets;
  }
  const stamp = () => { const d = new Date(); return `${DB.iso(d)}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`; };
  async function save(name, sheets) { const buf = await run('write', { sheets }); UI.download(name, new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); return buf.byteLength; }
  EX.backup = async () => { const sh = buildSheets(DB.DS); await save(`İşleyişPortal_Veri_${stamp()}.xlsx`, sh); DB.LS.set('lastBackup', new Date().toISOString()); window.dispatchEvent(new Event('db:backup')); return sh; };
  EX.backupPartial = async (sheetNames) => { await save(`İşleyişPortal_Kısmi_${sheetNames.length === 1 ? sheetNames[0] : 'Seçim'}_${stamp()}.xlsx`, buildSheets(DB.DS, { only: sheetNames })); DB.LS.set('lastExport', new Date().toISOString()); window.dispatchEvent(new Event('db:backup')); };
  EX.demo = async () => { await save('İşleyişPortal_Deneme_Verisi.xlsx', buildSheets(DB.DEMO, { demo: true })); };
  EX.template = async () => { const empty = Object.fromEntries(Object.keys(DB.DS).map((k) => [k, []])); await save('İşleyişPortal_Boş_Şablon.xlsx', buildSheets(empty)); };
  EX.buildSheets = buildSheets; EX.run = run;

  /* ---------------- İçe aktarma ---------------- */
  // Sekme adı eşleştirme: Türkçe karakterli yeni adlar ve eski ASCII adlar (ör. Emlak_Subeler, Kullanicilar) birlikte tanınır
  const fold = (s) => String(s).toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s_]/g, '');
  const LEGACY = { 'emlak_gmmalikleri': 'emlakgmmalikler', 'emlak_gmbolumleri': 'emlakgmbolumler', 'emlak_subereklamlari': 'emlaksubereklamlar' };
  const sheetOf = (wb, t) => { if (wb.sheets[t.sheet]) return wb.sheets[t.sheet]; const want = fold(t.sheet); const alt = LEGACY[t.sheet.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '')]; const n = wb.names.find((x) => fold(x) === want || (alt && fold(x) === alt)); return n ? wb.sheets[n] : null; };
  function parse(wb) {
    const known = TABLES.filter((t) => sheetOf(wb, t));
    if (!known.length) throw new Error('Dosyada tanınan bir tablo sekmesi yok. Örnek düzen için Boş Şablon İndir ile şablonu inceleyin.');
    const data = {}; const report = []; const issues = [];
    const MAXI = 600; const issue = (sheet, row, col, msg) => { if (issues.length < MAXI) issues.push({ sheet, row, col, msg }); };
    const camelOf = (ds, sampleRows) => { const m = {}; fieldsOf(sampleRows).forEach((k) => { m[snake(k)] = k; }); return (h) => m[h] || String(h).replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase()); };
    // Hücre doğrulama: tarih ve sayı alanlarında bozuk değerleri satır bazlı raporla
    const trDate = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/;
    const check = (sheet, rowNo, col, v, sample) => {
      if (v === '' || v == null) return v;
      if (typeof sample === 'string' && isoRe.test(sample)) {
        if (typeof v === 'number') return v;
        const s = String(v).trim();
        const real = (y, mo, d) => { const dt = new Date(Date.UTC(+y, +mo - 1, +d)); return dt.getUTCFullYear() === +y && dt.getUTCMonth() === +mo - 1 && dt.getUTCDate() === +d; };
        if (isoRe.test(s.slice(0, 10)) && real(s.slice(0, 4), s.slice(5, 7), s.slice(8, 10))) return s.slice(0, 10);
        const m = trDate.exec(s); if (m && real(m[3], m[2], m[1])) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
        issue(sheet, rowNo, col, `Tarih biçimi bozuk: “${s}” (GG.AA.YYYY veya YYYY-AA-GG olmalı)`); return v;
      }
      if (typeof sample === 'number' && typeof v === 'string' && v.trim() !== '' && !Number.isFinite(trNum(v))) issue(sheet, rowNo, col, `Sayı bekleniyordu: “${v}”`);
      return v;
    };
    known.filter((t) => t.ds).forEach((t) => {
      const [head = [], ...rows] = sheetOf(wb, t); const demoRows = DB.DEMO[t.ds];
      const fs = new Set(tableFields(t, DB.DS).map(snake));
      const cam = camelOf(t.ds, demoRows.slice(0, 200)); const keys = head.map((h) => cam(String(h).trim()));
      const unknown = head.map((h) => String(h).trim()).filter((h) => h && fs.size && !fs.has(h));
      if (unknown.length) issue(t.sheet, 1, unknown.join(', '), `Tanınmayan sütun: yeni alan olarak eklenecek (yazım hatası olabilir)`);
      const samples = Object.fromEntries(keys.map((k) => [k, sampleOf(demoRows, k)]));
      const key = DB.KEYS[t.ds]; let skip = 0; const seen = new Set();
      if (!keys.includes(key)) issue(t.sheet, 1, snake(key), 'Zorunlu anahtar sütunu yok: satırlar alınamaz');
      data[t.ds] = rows.map((r, ri) => ({ r, rowNo: ri + 2 })).filter(({ r }) => r.some((c) => c !== '')).map(({ r, rowNo }) => { const o = {}; keys.forEach((k, i) => { if (k) o[k] = inp(check(t.sheet, rowNo, head[i], r[i], samples[k]), samples[k]); }); return { o, rowNo }; })
        .filter(({ o, rowNo }) => {
          const ok = o[key] !== '' && o[key] != null; if (!ok) { skip++; issue(t.sheet, rowNo, snake(key), 'Anahtar boş: satır atlandı'); return false; }
          o[key] = String(o[key]); if (seen.has(o[key])) { issue(t.sheet, rowNo, snake(key), `Yinelenen anahtar “${o[key]}”: son satır geçerli olur`); } seen.add(o[key]); return true;
        }).map(({ o }) => o);
      data[t.ds] = [...new Map(data[t.ds].map((o) => [o[key], o])).values()];
      // Alt tablo sekmesi dosyada yoksa (kısmi yedek) mevcut kat / reklam / kalem kayıtları korunur
      (ARR[t.ds] || []).forEach((f) => { const has = known.some((x) => x.parent === t.ds && x.field === f); data[t.ds].forEach((o) => { const ex = !has && DB.get(t.ds, o[key]); o[f] = ex && Array.isArray(ex[f]) ? JSON.parse(JSON.stringify(ex[f])) : []; }); });
      report.push({ sheet: t.sheet, n: data[t.ds].length, skip, ds: t.ds });
    });
    known.filter((t) => t.parent).forEach((t) => {
      const parents = data[t.parent]; if (!parents) { report.push({ sheet: t.sheet, n: 0, skip: 0, uyari: 'ana tablo dosyada yok, atlandı' }); return; }
      const [head = [], ...rows] = sheetOf(wb, t); const demoKids = DB.DEMO[t.parent].slice(0, 300).flatMap((p) => p[t.field] || []);
      const cam = camelOf(null, demoKids); for (let i = 0; i < head.length; i++) head[i] = String(head[i] == null ? '' : head[i]).trim(); const fki = head.indexOf(t.fk); const si = head.indexOf('sıra') >= 0 ? head.indexOf('sıra') : head.indexOf('sira');
      const idx = new Map(parents.map((p) => [String(p[keyOfParent(t)]), p])); let n = 0, skip = 0;
      const recs = rows.map((r, i) => ({ r, no: i + 2 })).filter(({ r }) => r.some((c) => c !== '')).map(({ r, no }) => ({ r, no, s: Number(r[si]) || 0 })).sort((a, b) => a.s - b.s);
      const ornek = {}; recs.forEach(({ r, no }) => { const p = idx.get(String(r[fki])); if (!p) { skip++; issue(t.sheet, no, t.fk, `Ana kayıt bulunamadı: “${r[fki]}”`); return; } const o = {}; head.forEach((h, i) => { if (i === fki || i === si || !h) return; const k = cam(String(h)); if (!(k in ornek)) ornek[k] = sampleOf(demoKids, k); o[k] = inp(check(t.sheet, no, h, r[i], ornek[k]), ornek[k]); }); p[t.field].push(o); n++; });
      report.push({ sheet: t.sheet, n, skip });
    });
    // türetilen kümeler
    if (data.subeler) {
      data.reklam = []; data.subeler.forEach((s) => s.reklamlar.forEach((r, i) => data.reklam.push({ id: `${s.kod}-${i}`, subeKod: s.kod, subeAdi: s.ad, ...r })));
      data.lokasyon = data.subeler.map((s) => ({ kod: s.kod, ad: s.ad, tip: s.tip, il: s.il, acilis: s.acilis, kapanis: s.kapanis, durum: s.aktif === false || s.kapanis ? 'Kapalı' : 'Açık' }));
    }
    const bilgi0 = Object.fromEntries((wb.sheets._Bilgi || []).slice(1).map((r) => [fold(r[0]), r[1]]));
    const bilgi = { olusturma: bilgi0.olusturma || '', dosya_turu: bilgi0.dosyaturu || bilgi0.dosya_turu || '' };
    return { data, report, bilgi, issues };
  }
  // Mevcut veriyle fark: eklenen / silinen / güncellenen kayıtlar ve değişen hücre örnekleri
  const flat = (v) => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));
  function diff(p) {
    const out = {};
    p.report.filter((r) => r.ds && p.data[r.ds]).forEach((r) => {
      const ds = r.ds; const key = DB.KEYS[ds]; const cur = new Map(DB.DS[ds].map((x) => [String(x[key]), x])); const inFile = new Set();
      const d = { eklenen: 0, silinen: 0, guncellenen: 0, ornek: [] };
      p.data[ds].forEach((o) => {
        const id = String(o[key]); inFile.add(id); const ex = cur.get(id);
        if (!ex) { d.eklenen++; if (d.ornek.length < 40) d.ornek.push({ tur: 'eklendi', id }); return; }
        const ch = Object.keys(o).filter((k) => !Array.isArray(o[k]) && k !== key && flat(o[k]) !== flat(ex[k]) && !(o[k] === '' && ex[k] == null));
        if (ch.length) { d.guncellenen++; if (d.ornek.length < 40) d.ornek.push({ tur: 'guncellendi', id, alanlar: ch.slice(0, 6).map((k) => ({ alan: snake(k), eski: flat(ex[k]).slice(0, 60), yeni: flat(o[k]).slice(0, 60) })) }); }
      });
      cur.forEach((_, id) => { if (!inFile.has(id)) { d.silinen++; if (d.ornek.length < 40) d.ornek.push({ tur: 'silindi', id }); } });
      out[r.sheet] = d;
    });
    return out;
  }
  async function readFile(file) { const buf = await file.arrayBuffer(); return run('read', { buf }); }
  // full: tüm veri silinir, dosyadaki veriyle değiştirilir; kısmi: yalnızca dosyadaki tablolar değiştirilir
  // Kısmi geri yükleme: yalnızca seçilen tablolar (alt tablo seçilirse bağlı olduğu ana tablo da) dosyadan alınır
  function limit(p, only) {
    if (!only || !only.length) return p;
    const sel = TABLES.filter((t) => only.includes(t.sheet)); const dss = new Set(sel.map((t) => t.ds || t.parent));
    const missing = sel.filter((t) => !p.report.some((r) => r.sheet === t.sheet)).map((t) => t.sheet);
    if (missing.length === sel.length) throw new Error(`Seçilen tablolar dosyada yok: ${missing.join(', ')}`);
    const data = {}; Object.keys(p.data).forEach((k) => { if (dss.has(k) || (EX.DERIVED.includes(k) && dss.has('subeler'))) data[k] = p.data[k]; });
    const keepSheets = new Set(TABLES.filter((t) => dss.has(t.ds || t.parent)).map((t) => t.sheet));
    const report = p.report.filter((r) => keepSheets.has(r.sheet)).map((r) => (only.includes(r.sheet) ? r : { ...r, uyari: TABLES.find((t) => t.sheet === r.sheet && t.parent) ? 'seçilen tabloya bağlı alt tablo, birlikte alınır' : 'seçilen alt tablonun ana tablosu, birlikte alınır' }));
    missing.forEach((s) => report.push({ sheet: s, n: 0, skip: 0, uyari: 'dosyada bu sekme yok, atlandı' }));
    return { ...p, data, report };
  }
  EX.restore = async (file, { full = true, only = null } = {}) => {
    const wb = await readFile(file); const p = limit(parse(wb), full ? null : only);
    await DB.replaceData(p.data, { kaynak: file.name, tarih: p.bilgi.olusturma || '', tur: full ? 'Tam' : 'Kısmi' }, { full });
    window.AFET && AFET.reset && AFET.reset(); window.APP && APP.applyUser && APP.applyUser(); EX.resetCatalog();
    return p;
  };
  EX.preview = async (file, { only = null } = {}) => { const p = limit(parse(await readFile(file)), only); p.issues = (p.issues || []).filter((i) => p.report.some((r) => r.sheet === i.sheet)); p.diff = diff(p); return p; };
  EX.DERIVED = DERIVED;
})();
