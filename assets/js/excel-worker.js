/* Excel okuma/yazma iş parçacığı: büyük dosyalarda arayüz donmasın diye SheetJS burada çalışır. */
/* global XLSX */
importScripts('../vendor/xlsx.full.min.js');
self.onmessage = (e) => {
  const { id, op, data } = e.data;
  try {
    if (op === 'write') {
      const wb = XLSX.utils.book_new();
      data.sheets.forEach((s) => {
        const ws = XLSX.utils.aoa_to_sheet(s.aoa);
        if (s.widths) ws['!cols'] = s.widths.map((w) => ({ wch: w }));
        if (s.filter && s.aoa.length > 1) ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: s.aoa.length - 1, c: Math.max(0, s.aoa[0].length - 1) } }) };
        XLSX.utils.book_append_sheet(wb, ws, s.name);
      });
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
