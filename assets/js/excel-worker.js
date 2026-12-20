/* Excel okuma/yazma iş parçacığı: büyük dosyalarda arayüz donmasın diye SheetJS burada çalışır.
   Veri dosyası, liste dışa aktarımı, Atölye ve zamanlanmış raporlar tek bu katmanı kullanır. */
/* global XLSX */
importScripts('../vendor/xlsx.full.min.js');
// s: { name, aoa, widths?, filter?, types?: ['date'|'money'|'num'|'int'|'text', ...] }
function buildWs(X, s) {
  const ws = X.utils.aoa_to_sheet(s.aoa);
  if (s.widths) ws['!cols'] = s.widths.map((w) => ({ wch: w }));
  if (s.types) {
    const FMT = { money: '#,##0.00', num: '#,##0.##', int: '#,##0', date: 'dd.mm.yyyy' };
    for (let r = 1; r < s.aoa.length; r++) {
      s.types.forEach((t, c) => {
        if (!FMT[t]) return;
        const ref = X.utils.encode_cell({ r, c }); const cell = ws[ref]; if (!cell) return;
        if (t === 'date' && cell.t === 's') { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(cell.v); if (m) { cell.t = 'n'; cell.v = (Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 864e5; } }
        if (cell.t === 'n') cell.z = FMT[t];
      });
    }
  }
  if (s.filter && s.aoa.length > 1) ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: s.aoa.length - 1, c: Math.max(0, s.aoa[0].length - 1) } }) };
  return ws;
}
self.buildWs = buildWs;
self.onmessage = (e) => {
  const { id, op, data } = e.data;
  try {
    if (op === 'write') {
      const wb = XLSX.utils.book_new();
      data.sheets.forEach((s) => XLSX.utils.book_append_sheet(wb, buildWs(XLSX, s), s.name));
      if (data.title) wb.Props = { Title: data.title, Author: 'İşleyiş Portal' };
      const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx', compression: true });
      self.postMessage({ id, ok: true, result: out }, [out]);
    } else if (op === 'read') {
      const wb = XLSX.read(data.buf, { type: 'array' });
      const sheets = {};
      wb.SheetNames.forEach((n) => { sheets[n] = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }); });
      self.postMessage({ id, ok: true, result: { names: wb.SheetNames, sheets } });
    }
  } catch (err) { self.postMessage({ id, ok: false, error: String(err && err.message || err) }); }
};
