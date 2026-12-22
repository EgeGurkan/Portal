/* =========================================================
   UI bileşenleri: ikonlar, biçimlendirme, toast, modal, drawer,
   açılır menü, grafikler, veri tablosu (grid), komut paleti, tur
   ========================================================= */
(function () {
  'use strict';
  const P = {
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    grid: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
    crane: '<path d="M2 20h20M6 20V4l12 4M6 8h12M18 8v5M16 13h4v3h-4zM6 4 3 8h3"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
    truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
    chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    image: '<rect width="18" height="18" x="3" y="3" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z"/><circle cx="12" cy="13" r="3"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="3"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-14.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    chevDown: '<path d="m6 9 6 6 6-6"/>', chevRight: '<path d="m9 18 6-6-6-6"/>', chevLeft: '<path d="m15 18-6-6 6-6"/>', chevUp: '<path d="m18 15-6-6-6 6"/>',
    chevsLeft: '<path d="m11 17-5-5 5-5M18 17l-5-5 5-5"/>', chevsRight: '<path d="m6 17 5-5-5-5M13 17l5-5-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>', plus: '<path d="M5 12h14M12 5v14"/>', mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>', box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>', grip: '<circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/><circle cx="9" cy="12" r="1.3"/><circle cx="15" cy="12" r="1.3"/><circle cx="9" cy="18" r="1.3"/><circle cx="15" cy="18" r="1.3"/>', minus: '<path d="M5 12h14"/>',
    filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
    columns: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18M15 3v18"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    xCircle: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>',
    minusCircle: '<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    map: '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><path d="M9 3v15M15 6v15"/>',
    table: '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18M3 15h18"/>',
    kanban: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7v7M12 7v4M16 7v9"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5"/>',
    file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8"/>',
    trash: '<path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61M2 2l20 20"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"/>',
    key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01"/>',
    book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    arrowRight: '<path d="M5 12h14M12 5l7 7-7 7"/>', arrowLeft: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    printer: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    panel: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    archive: '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/>',
    access: '<circle cx="16" cy="4" r="1"/><path d="m18 19 1-7-6 1M5 8l3-3 5.5 3-2.36 3.5M4.24 14.5a5 5 0 0 0 6.88 6M13.76 17.5a5 5 0 0 0-6.88-6"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 17.5v-11"/>',
    clipboard: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M12 11h4M12 16h4M8 11h.01M8 16h.01"/>',
    history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5M12 7v5l4 2"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>',
    umbrella: '<path d="M22 12a10.06 10.06 1 0 0-20 0Z"/><path d="M12 12v8a2 2 0 0 0 4 0M12 2v1"/>',
    wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4M2 7h20"/>',
    headset: '<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',
    command: '<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
    dot: '<circle cx="12" cy="12" r="3"/>',
  };
  const icon = (n, cls = '') => `<svg class="i i-${n} ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || P.dot}</svg>`;

  /* ---------- biçimlendirme ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = (v) => { if (!v) return ''; const s = String(v); const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s); return m ? `${m[3].padStart(2, '0')}.${m[2].padStart(2, '0')}.${m[1]}` : esc(s); };
  // Biçimleyiciler bir kez kurulur: binlerce hücrede her seferinde yeniden kurmak listeleri yavaşlatır
  const SAYI = {}; const sayiB = (dec) => SAYI[dec] || (SAYI[dec] = new Intl.NumberFormat('tr-TR', dec === 't' ? {} : { minimumFractionDigits: dec, maximumFractionDigits: dec }));
  const fmtNum = (v, dec = 2) => (v == null || v === '' ? '' : sayiB(dec).format(Number(v)));
  const fmtInt = (v) => (v == null || v === '' ? '' : sayiB('t').format(Number(v)));
  const fmtMoney = (v) => (v == null || v === '' ? '' : `${fmtNum(v, 2)} ₺`);
  const fmtCompact = (v) => { const a = Math.abs(v); if (a >= 1e9) return `${+(v / 1e9).toFixed(1)} Mr`; if (a >= 1e6) return `${+(v / 1e6).toFixed(1)} Mn`; if (a >= 1e3) return `${+(v / 1e3).toFixed(a >= 1e5 ? 0 : 1)} B`; return String(Math.round(v)); };
  const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
  const relDate = (v) => { if (!v) return ''; const d = daysBetween(v, DB.iso(DB.TODAY)); if (d === 0) return 'Bugün'; if (d === 1) return 'Dün'; if (d > 0 && d < 30) return `${d} gün önce`; if (d < 0 && d > -30) return `${-d} gün sonra`; return fmtDate(v); };
  const norm = (s) => String(s == null ? '' : s).toLocaleLowerCase('tr-TR').replace(/[ıi̇]/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const initials = (n) => String(n || '?').split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toLocaleUpperCase('tr-TR');

  function tone(v) {
    const s = String(v || '');
    if (/uygun değil|iptal|reddedildi|gecikmiş|sona erdi|askıda|geri çekildi|tahliye|gecikti|kapalı\/iptal|^yok$|acil/i.test(s)) return 'danger';
    if (/bekl|onayda|onayında|kontrolünde|taslak|doluyor|tadilat|değerlendirmede|aksiyon|yüksek|aday|ihtiyaç/i.test(s)) return 'warning';
    if (/tamamlan|ödendi|onaylandı|faturalandı|onaylı|^uygun|kullanımda|^aktif$|^evet$|^var$|değerlendirildi|^kapalı$/i.test(s)) return 'success';
    if (/açık|devam|tanımlandı|teklif|atandı|servisinde|kiraya|kiralık|sipariş|^normal$/i.test(s)) return 'info';
    return '';
  }
  /* E-posta uygulamasında taslak açar. Adres ayraçları korunur; uzun metinler bazı uygulamalarda kesildiği için panoya kopyalanır. */
  async function mailAc({ to = '', cc = '', konu = '', govde = '' }) {
    const adr = (x) => String(x).split(/[;,\s]+/).filter(Boolean).map((a) => encodeURIComponent(a).replace(/%40/g, '@')).join(',');
    const enc = (x) => encodeURIComponent(String(x).replace(/\r?\n/g, '\r\n')); const kur = (g) => `mailto:${adr(to)}?${cc ? `cc=${adr(cc)}&` : ''}subject=${enc(konu)}&body=${enc(g)}`;
    let href = kur(govde); const uzun = href.length > 1900;
    if (uzun) { await copyText(govde, 'Mail metni uzun olduğu için panoya kopyalandı. Açılan pencerede metin alanına yapıştırın.'); href = kur('(Mail metni panoya kopyalandı; buraya yapıştırın.)'); }
    const a = document.createElement('a'); a.href = href; a.click(); return { uzun, href };
  }
  const badge = (v, t) => (v === '' || v == null ? '' : `<span class="badge ${t || tone(v)}">${esc(v)}</span>`);

  /* ---------- toast ----------
     Süre çubuğu görünür; fare üzerindeyken, odaktayken veya sekme arkadayken süre durur (okunmadan kaybolmaz).
     Aynı bildirim yeniden gelirse üst üste yığılmaz, sayısı artar. Yana kaydırınca veya çarpıyla kapanır. */
  function toast(msg, opts = {}) {
    let host = document.querySelector('.toasts');
    if (!host) { host = document.createElement('div'); host.className = 'toasts'; host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
    const key = `${opts.type || ''}|${msg}|${opts.action || ''}`; const ex = [...host.children].find((x) => x._key === key && !x._git);
    if (ex) { ex._n = (ex._n || 1) + 1; const n = ex.querySelector('.t-n'); n.textContent = `×${ex._n}`; n.hidden = false; n.classList.remove('zip'); void n.offsetWidth; n.classList.add('zip'); ex._opts = opts; ex._bas(); return; }
    const el = document.createElement('div'); el._key = key; el._opts = opts; const ms = opts.ms || (opts.action ? 6500 : 3800);
    el.className = `toast ${opts.type || ''}${opts.kalici ? ' kalici' : ''}`; el.style.setProperty('--ms', `${ms}ms`);
    el.innerHTML = `<span class="t-ic">${icon(opts.type === 'error' ? 'xCircle' : opts.type === 'warn' ? 'alert' : 'checkCircle')}</span><span class="t-m">${msg}</span><span class="t-n num" hidden></span>${opts.action ? `<button type="button" class="t-a">${esc(opts.action)}</button>` : ''}<button type="button" class="t-x" aria-label="Bildirimi kapat">${icon('x', 'sm')}</button><span class="t-s" aria-hidden="true"></span>`;
    let t = 0, kalan = ms, t0 = 0; const dur = new Set(); if (document.hidden) dur.add('sekme'); if (opts.kalici) dur.add('kalici'); // kalıcı bildirim yalnızca düğmesiyle kapanır
    const kapat = () => { if (el._git) return; el._git = true; clearTimeout(t); document.removeEventListener('visibilitychange', gor); el.classList.add('git'); setTimeout(() => el.remove(), 240); };
    el._kapat = kapat; const isle = () => { clearTimeout(t); if (el._git) return; if (dur.size) { if (t0) { kalan -= Date.now() - t0; t0 = 0; } el.classList.add('durdu'); return; } el.classList.remove('durdu'); t0 = Date.now(); t = setTimeout(kapat, Math.max(400, kalan)); };
    const durdur = (k, v) => { if (v) dur.add(k); else dur.delete(k); isle(); }; const gor = () => { if (!el.isConnected) { document.removeEventListener('visibilitychange', gor); return; } durdur('sekme', document.hidden); };
    el._bas = () => { kalan = ms; t0 = 0; const s = el.querySelector('.t-s'); s.style.animation = 'none'; void s.offsetWidth; s.style.animation = ''; isle(); };
    if (opts.action) el.querySelector('.t-a').onclick = () => { const o = el._opts; kapat(); o.onAction && o.onAction(); };
    el.querySelector('.t-x').onclick = kapat;
    el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') durdur('fare', true); }); el.addEventListener('pointerleave', () => durdur('fare', false));
    el.addEventListener('focusin', () => durdur('odak', true)); el.addEventListener('focusout', () => durdur('odak', false));
    let x0 = null; el.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) { x0 = e.clientX; durdur('cek', true); } });
    const birak = (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 70) { el.style.setProperty('--gx', `${dx > 0 ? 120 : -120}%`); kapat(); } else { el.style.transform = ''; durdur('cek', false); } };
    el.addEventListener('pointermove', (e) => { if (x0 == null) return; el.style.transform = `translateX(${e.clientX - x0}px)`; }); el.addEventListener('pointerup', birak); el.addEventListener('pointercancel', birak); el.addEventListener('pointerleave', birak);
    document.addEventListener('visibilitychange', gor); host.appendChild(el); while (host.children.length > 5) ([...host.children].find((x) => !x.classList.contains('kalici')) || host.firstChild).remove(); isle(); return el;
  }

  // Tamamı büyük harfli kod değerlerini okunur yapar: "ŞUBE" → "Şube", "GM BİRİMİ" → "GM Birimi" (değerin kendisi değişmez)
  const ACRO = new Set(['GM', 'ATM', 'DASK', 'KDV', 'UPS', 'İGYB']);
  const capsLabel = (v) => { const s = String(v == null ? '' : v); return s.length > 2 && /^[A-ZÇĞİÖŞÜ0-9\s./&-]+$/.test(s) && /[A-ZÇĞİÖŞÜ]{3}/.test(s) ? s.split(' ').map((w) => (ACRO.has(w) ? w : w.charAt(0) + w.slice(1).toLocaleLowerCase('tr-TR'))).join(' ') : s; };
  /* ---------- panoya kopyalama ---------- */
  async function copyText(text, msg = 'Panoya kopyalandı') {
    try { await navigator.clipboard.writeText(text); }
    catch (e) { const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0;left:-9999px'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e2) { toast('Kopyalanamadı: tarayıcı panoya erişime izin vermedi', { type: 'error' }); ta.remove(); return false; } ta.remove(); }
    toast(msg); return true;
  }
  /* ---------- son tarih geri sayımı ---------- */
  // Açık işler için görsel etiket: gecikti / bugün / son N gün / N gün
  function countdown(iso, open = true) {
    if (!iso || !open) return '';
    const d = Math.round((new Date(String(iso).slice(0, 10)) - new Date(DB.iso(DB.TODAY))) / 864e5);
    if (d < 0) return `<span class="badge danger cd">${-d} Gün Gecikti</span>`;
    if (d === 0) return '<span class="badge danger cd">Bugün Son Gün</span>';
    if (d <= 3) return `<span class="badge warning cd">Son ${d} Gün</span>`;
    if (d <= 7) return `<span class="badge info plain cd">${d} Gün</span>`;
    return '';
  }

  /* ---------- modal & drawer ---------- */
  const stack = [];
  function openLayer({ title, body, foot, wide, drawer, onClose, icon: ic }) {
    const ov = document.createElement('div'); ov.className = 'overlay'; const ust = stack.length;
    const box = document.createElement('div'); if (ust) { ov.style.zIndex = String(100 + ust); box.style.zIndex = String(100 + ust); } // üst üste açılan pencerede alttaki de kararır ve tıklanamaz
    box.className = drawer ? 'drawer' : `modal modal-in ${wide ? 'wide' : ''}`;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    box.innerHTML = `<div class="modal-head">${ic ? `<span class="kpi-icon" style="width:32px;height:32px;border-radius:8px;display:grid;place-items:center;background:var(--primary-50);color:var(--primary)">${icon(ic)}</span>` : ''}<h3>${title}</h3><button class="icon-btn" data-close aria-label="Kapat">${icon('x')}</button></div><div class="modal-body"></div>${foot ? '<div class="modal-foot"></div>' : ''}`;
    const bodyEl = box.querySelector('.modal-body');
    if (typeof body === 'string') bodyEl.innerHTML = body; else if (body) bodyEl.appendChild(body);
    if (foot) { const f = box.querySelector('.modal-foot'); if (typeof foot === 'string') f.innerHTML = foot; else f.appendChild(foot); }
    document.body.append(ov, box);
    const prev = document.activeElement;
    const close = () => { ov.remove(); box.remove(); setTimeout(cleanCombos, 0); const i = stack.indexOf(layer); if (i >= 0) stack.splice(i, 1); if (!stack.length) document.documentElement.classList.remove('layer-lock'); onClose && onClose(); prev && prev.focus && prev.focus(); };
    const layer = { el: box, close };
    stack.push(layer); document.documentElement.classList.add('layer-lock'); // pencere açıkken yalnızca pencere kayar
    ov.onclick = close; box.querySelectorAll('[data-close]').forEach((b) => (b.onclick = close));
    setTimeout(() => { const f = box.querySelector('input:not([type=hidden]):not([disabled]),select,textarea,.btn-primary'); (f || box.querySelector('[data-close]')).focus(); }, 30);
    return layer;
  }
  const modal = (o) => openLayer(o);
  const drawer = (o) => openLayer({ ...o, drawer: true });
  function confirmBox(title, text, okLabel = 'Onayla', danger = false) {
    return new Promise((res) => {
      const foot = document.createElement('div'); foot.style.display = 'contents';
      foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${esc(okLabel)}</button>`;
      let ok = false;
      const l = modal({ title, wide: String(text).length > 1200, body: `<div style="margin:0;color:var(--text-2)">${text}</div>`, foot, onClose: () => res(ok) });
      const b = foot.querySelector('[data-ok]'); const tamam = () => { if (ok) return; ok = true; l.close(); };
      // Silme gibi geri dönüşü zor işlemler basılı tutularak onaylanır (klavyeyle Enter yeterli)
      if (danger && window.HAREKET) { HAREKET.basiliTut(b, tamam); b.insertAdjacentHTML('beforebegin', '<small class="tut-ipucu muted">Onaylamak için basılı tutun</small>'); } else b.onclick = tamam;
    });
  }

  /* ---------- açılır menü ---------- */
  let openDD = null;
  function dropdown(anchor, content, { align = 'right', cls = '' } = {}) {
    // Aynı düğmeye ikinci kez basılırsa açık menü kapanır (bildirimler, kullanıcı menüsü, sayaçlar…)
    if (openDD && openDD.anchor === anchor) { closeDropdown(); return document.createElement('div'); }
    closeDropdown();
    const dd = document.createElement('div'); dd.className = `dropdown ${cls}`;
    if (typeof content === 'string') dd.innerHTML = content; else dd.appendChild(content);
    document.body.appendChild(dd);
    const r = anchor.getBoundingClientRect();
    const w = dd.offsetWidth; const h = dd.offsetHeight;
    let left = align === 'right' ? r.right - w : r.left;
    left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
    let top = r.bottom + 6; if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
    dd.style.left = left + 'px'; dd.style.top = Math.max(8, top) + 'px';
    openDD = { dd, anchor };
    setTimeout(() => document.addEventListener('mousedown', outside), 0);
    return dd;
  }
  function outside(e) { if (openDD && !openDD.dd.contains(e.target) && !openDD.anchor.contains(e.target)) closeDropdown(); }
  function closeDropdown() { if (openDD) { openDD.dd.remove(); openDD = null; document.removeEventListener('mousedown', outside); } }

  /* ---------- grafikler (SVG) ---------- */
  const SER = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)'];
  const niceScale = (v) => { if (v <= 0) return { max: 4, n: 4 }; const x = v / 4; const e = 10 ** Math.floor(Math.log10(x)); const step = [1, 2, 5, 10].find((m) => m * e >= x) * e; const n = Math.max(2, Math.ceil(v / step)); return { max: step * n, n }; };
  // grafiği kabın gerçek genişliğinde çizer; genişlik değişince yeniden çizer
  function responsive(build) {
    const host = document.createElement('div'); host.className = 'chart-host'; let W = 0;
    const draw = (w) => { W = w; host.innerHTML = ''; host.appendChild(build(Math.max(280, Math.round(w)))); };
    draw(640);
    if (window.ResizeObserver) { const ro = new ResizeObserver((en) => { const w = en[0].contentRect.width; if (w && Math.abs(w - W) > 6) draw(w); if (!host.isConnected && W) ro.disconnect(); }); ro.observe(host); }
    return host;
  }
  const roundTop = (x, y, w, h, r) => { r = Math.min(r, w / 2, h); return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; };
  const roundRight = (x, y, w, h, r) => { r = Math.min(r, h / 2, w); return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`; };
  function wireTips(root) {
    const tip = document.createElement('div'); tip.className = 'chart-tip hide'; root.appendChild(tip);
    root.addEventListener('mousemove', (e) => {
      const t = e.target.closest('[data-tip]');
      root.querySelectorAll('.mark').forEach((m) => m.classList.toggle('dim', !!t && m.dataset.g !== t.dataset.g));
      if (!t) { tip.classList.add('hide'); return; }
      const rr = root.getBoundingClientRect();
      tip.innerHTML = t.dataset.tip; tip.classList.remove('hide');
      let x = e.clientX - rr.left; const half = tip.offsetWidth / 2;
      x = Math.max(half, Math.min(x, rr.width - half));
      tip.style.left = x + 'px'; tip.style.top = (e.clientY - rr.top) + 'px';
    });
    root.addEventListener('mouseleave', () => { tip.classList.add('hide'); root.querySelectorAll('.mark').forEach((m) => m.classList.remove('dim')); });
  }
  const tipHtml = (title, rows) => `<b>${esc(title)}</b>${rows.map((r) => `<div class="tv">${r.c ? `<i style="background:${r.c}"></i>` : ''}<span>${esc(r.l)}</span>&nbsp;<strong>${esc(r.v)}</strong></div>`).join('')}`;
  const legendHtml = (series) => `<div class="legend" style="margin-bottom:10px">${series.map((s, i) => `<span><i style="background:${s.color || SER[i]}"></i>${esc(s.name)}</span>`).join('')}</div>`;

  // dikey çubuk (tek ya da gruplu seri)
  function vbarAt(W, labels, series, { h = 240, fmt = fmtInt, axisFmt = fmtCompact, onClick } = {}) {
    const padL = 46, padB = 26, padT = 14, H = h;
    const { max, n: nt } = niceScale(Math.max(1, ...series.flatMap((s) => s.values)));
    const iw = W - padL - 8, ih = H - padB - padT;
    const gw = iw / labels.length; const n = series.length;
    const bw = Math.max(4, Math.min(34, (gw * 0.7) / n - 2));
    let g = '';
    for (let k = 0; k <= nt; k++) { const y = padT + ih - (ih * k) / nt; g += `<line class="${k ? 'gridline' : 'baseline'}" x1="${padL}" x2="${W - 8}" y1="${y}" y2="${y}"/><text x="${padL - 8}" y="${y + 4}" text-anchor="end">${axisFmt((max * k) / nt)}</text>`; }
    const step = Math.ceil(labels.length / Math.max(3, Math.floor(iw / 64)));
    labels.forEach((lb, i) => {
      const cx = padL + gw * i + gw / 2; const total = n * bw + (n - 1) * 2; let x0 = cx - total / 2;
      series.forEach((s, j) => {
        const v = s.values[i] || 0; const bh = (v / max) * ih; const x = x0 + j * (bw + 2);
        if (bh > 0) g += `<path class="mark" data-g="${i}" d="${roundTop(x, padT + ih - bh, bw, bh, 4)}" fill="${s.color || SER[j]}"/>`;
      });
      const tipRows = series.map((s, j) => ({ c: s.color || SER[j], l: s.name, v: fmt(s.values[i] || 0) }));
      g += `<rect class="hit" data-g="${i}" data-i="${i}" x="${padL + gw * i}" y="${padT}" width="${gw}" height="${ih}" data-tip="${esc(tipHtml(lb, tipRows))}"/>`;
      if (i % step === 0) g += `<text class="lbl" x="${cx}" y="${H - 8}" text-anchor="middle">${esc(lb)}</text>`;
    });
    const el = document.createElement('div'); el.className = 'chart';
    el.innerHTML = (n > 1 ? legendHtml(series) : '') + `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Çubuk grafik">${g}</svg>`;
    wireTips(el);
    if (onClick) el.addEventListener('click', (e) => { const t = e.target.closest('[data-i]'); if (t) onClick(+t.dataset.i); });
    return el;
  }
  // yatay çubuk (kategori listesi)
  function hbarAt(W, items, { fmt = fmtInt, color = 'var(--s1)', onClick, max: mx } = {}) {
    const rowH = 30, labelW = Math.min(190, Math.round(W * 0.36)), valW = 84; const H = items.length * rowH + 4;
    const maxChars = Math.max(10, Math.floor(labelW / 6.6));
    const max = mx || Math.max(1, ...items.map((d) => d.value));
    let g = '';
    items.forEach((d, i) => {
      const y = i * rowH + 4; const w = Math.max(2, (d.value / max) * (W - labelW - valW));
      const lbl = d.label.length > maxChars ? d.label.slice(0, maxChars - 1) + '…' : d.label;
      g += `<text class="lbl" x="${labelW - 10}" y="${y + rowH / 2}" text-anchor="end" dominant-baseline="middle">${esc(lbl)}</text>`;
      g += `<path class="mark" data-g="${i}" d="${roundRight(labelW, y + 7, w, rowH - 14, 4)}" fill="${d.color || color}"/>`;
      g += `<text class="val" x="${labelW + w + 8}" y="${y + rowH / 2}" dominant-baseline="middle">${esc(fmt(d.value))}</text>`;
      g += `<rect class="hit" data-g="${i}" data-i="${i}" x="0" y="${y}" width="${W}" height="${rowH}" data-tip="${esc(tipHtml(d.label, [{ l: d.metric || 'Değer', v: fmt(d.value) }]))}"/>`;
    });
    const el = document.createElement('div'); el.className = 'chart';
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Yatay çubuk grafik">${g}</svg>`;
    wireTips(el);
    if (onClick) el.addEventListener('click', (e) => { const t = e.target.closest('[data-i]'); if (t) onClick(items[+t.dataset.i]); });
    return el;
  }
  // halka grafik
  function donut(items, { fmt = fmtInt, center, onClick } = {}) {
    const total = items.reduce((s, d) => s + d.value, 0) || 1;
    const R = 80, r = 54, C = 100; let a0 = -Math.PI / 2; let g = '';
    const gap = items.filter((d) => d.value > 0).length > 1 ? 0.012 : 0;
    items.forEach((d, i) => {
      if (!d.value) return;
      const a1 = a0 + (d.value / total) * Math.PI * 2;
      const s = a0 + gap, e = Math.max(s + 0.001, a1 - gap); const large = e - s > Math.PI ? 1 : 0;
      const p = (rad, rr) => `${C + rr * Math.cos(rad)},${C + rr * Math.sin(rad)}`;
      const col = d.color || SER[i % 8];
      const path = items.filter((x) => x.value).length === 1
        ? `M${C},${C - R}A${R},${R} 0 1 1 ${C - 0.01},${C - R}L${C - 0.01},${C - r}A${r},${r} 0 1 0 ${C},${C - r}Z`
        : `M${p(s, R)}A${R},${R} 0 ${large} 1 ${p(e, R)}L${p(e, r)}A${r},${r} 0 ${large} 0 ${p(s, r)}Z`;
      g += `<path class="mark" data-g="${i}" data-i="${i}" d="${path}" fill="${col}" data-tip="${esc(tipHtml(d.label, [{ c: col, l: 'Değer', v: fmt(d.value) }, { l: 'Oran', v: '%' + ((d.value / total) * 100).toFixed(1) }]))}" style="cursor:${onClick ? 'pointer' : 'default'}"/>`;
      a0 = a1;
    });
    g += `<text x="${C}" y="${C - 4}" text-anchor="middle" style="font-size:22px;font-weight:700;fill:var(--text)">${esc(center != null ? center : fmtInt(total))}</text><text x="${C}" y="${C + 16}" text-anchor="middle">toplam</text>`;
    const wrap = document.createElement('div'); wrap.className = 'donut-wrap';
    const el = document.createElement('div'); el.className = 'chart';
    el.innerHTML = `<svg viewBox="0 0 200 200" role="img" aria-label="Halka grafik">${g}</svg>`;
    wireTips(el);
    const lg = document.createElement('div'); lg.className = 'donut-legend';
    lg.innerHTML = items.map((d, i) => `<div><i style="background:${d.color || SER[i % 8]}"></i><span>${esc(d.label)}</span><span class="v">${esc(fmt(d.value))}</span><span class="p">%${((d.value / total) * 100).toFixed(0)}</span></div>`).join('');
    wrap.append(el, lg);
    if (onClick) el.addEventListener('click', (e) => { const t = e.target.closest('[data-i]'); if (t) onClick(items[+t.dataset.i]); });
    return wrap;
  }
  // çizgi grafik (artı imleç + ipucu)
  function lineAt(W, labels, series, { h = 230, fmt = fmtInt, axisFmt = fmtCompact } = {}) {
    const padL = 46, padB = 26, padT = 14, H = h;
    const { max, n: nt } = niceScale(Math.max(1, ...series.flatMap((s) => s.values)));
    const iw = W - padL - 12, ih = H - padB - padT;
    const X = (i) => padL + (labels.length === 1 ? iw / 2 : (iw * i) / (labels.length - 1));
    const Yv = (v) => padT + ih - (v / max) * ih;
    let g = '';
    for (let k = 0; k <= nt; k++) { const y = padT + ih - (ih * k) / nt; g += `<line class="${k ? 'gridline' : 'baseline'}" x1="${padL}" x2="${W - 12}" y1="${y}" y2="${y}"/><text x="${padL - 8}" y="${y + 4}" text-anchor="end">${axisFmt((max * k) / nt)}</text>`; }
    const step = Math.ceil(labels.length / Math.max(3, Math.floor(iw / 64)));
    labels.forEach((lb, i) => { if (i % step === 0) g += `<text class="lbl" x="${X(i)}" y="${H - 8}" text-anchor="middle">${esc(lb)}</text>`; });
    series.forEach((s, j) => {
      const col = s.color || SER[j];
      const d = s.values.map((v, i) => `${i ? 'L' : 'M'}${X(i)},${Yv(v)}`).join('');
      if (series.length === 1) g += `<path d="${d}L${X(s.values.length - 1)},${padT + ih}L${X(0)},${padT + ih}Z" fill="${col}" opacity=".08"/>`;
      g += `<path d="${d}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
      const li = s.values.length - 1;
      g += `<circle cx="${X(li)}" cy="${Yv(s.values[li])}" r="4" fill="${col}" stroke="var(--chart-surface)" stroke-width="2"/>`;
    });
    g += `<line class="xh" x1="0" x2="0" y1="${padT}" y2="${padT + ih}" stroke="var(--axis)" stroke-dasharray="3 3" style="display:none"/>`;
    series.forEach((s, j) => { g += `<circle class="xd" data-j="${j}" r="4.5" fill="${s.color || SER[j]}" stroke="var(--chart-surface)" stroke-width="2" style="display:none"/>`; });
    labels.forEach((lb, i) => {
      const x0 = i === 0 ? padL : (X(i - 1) + X(i)) / 2; const x1 = i === labels.length - 1 ? W - 12 : (X(i) + X(i + 1)) / 2;
      g += `<rect class="hit" data-i="${i}" x="${x0}" y="${padT}" width="${x1 - x0}" height="${ih}" data-tip="${esc(tipHtml(lb, series.map((s, j) => ({ c: s.color || SER[j], l: s.name, v: fmt(s.values[i]) }))))}"/>`;
    });
    const el = document.createElement('div'); el.className = 'chart';
    el.innerHTML = (series.length > 1 ? legendHtml(series) : '') + `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Çizgi grafik">${g}</svg>`;
    wireTips(el);
    const svg = el.querySelector('svg'); const xh = svg.querySelector('.xh');
    svg.addEventListener('mousemove', (e) => { const t = e.target.closest('[data-i]'); if (!t) return; const i = +t.dataset.i; xh.setAttribute('x1', X(i)); xh.setAttribute('x2', X(i)); xh.style.display = ''; svg.querySelectorAll('.xd').forEach((c) => { const s = series[+c.dataset.j]; c.setAttribute('cx', X(i)); c.setAttribute('cy', Yv(s.values[i])); c.style.display = ''; }); });
    svg.addEventListener('mouseleave', () => { xh.style.display = 'none'; svg.querySelectorAll('.xd').forEach((c) => (c.style.display = 'none')); });
    return el;
  }

  const vbar = (...a) => responsive((w) => vbarAt(w, ...a));
  const hbar = (...a) => responsive((w) => hbarAt(w, ...a));
  const line = (...a) => responsive((w) => lineAt(w, ...a));

  /* ---------- Leaflet (isteğe bağlı, tembel yükleme) ---------- */
  let leafletP = null;
  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (leafletP) return leafletP;
    leafletP = new Promise((res, rej) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; css.integrity = 'sha512-h9FcoyWjHcOcmEVkxOfTLnmZFWIH0iZhZT1H2TbOq55xssQGEJHEaIm+PgoUaZbRvQTNTluNOEfb1ZRy6D3BOw=='; css.crossOrigin = 'anonymous'; document.head.appendChild(css);
      const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; s.integrity = 'sha512-puJW3E/qXDqYp9IfhAI54BJEaWIfloJ7JWs7OeD5i6ruC9JZL1gERT1wjtwXFlh7CjE7ZJ+/vcRZRkIYIb6p4g=='; s.crossOrigin = 'anonymous';
      s.onload = () => res(window.L); s.onerror = () => { leafletP = null; rej(new Error('Harita kütüphanesi yüklenemedi')); };
      document.head.appendChild(s);
      setTimeout(() => { if (!window.L) { leafletP = null; rej(new Error('zaman aşımı')); } }, 9000);
    });
    return leafletP;
  }
  function renderMap(el, points, { zoom, center } = {}) {
    el.innerHTML = '<div class="map-fallback"><div><div class="skeleton" style="width:160px;margin:0 auto 10px"></div>Harita yükleniyor…</div></div>';
    loadLeaflet().then((L) => {
      el.innerHTML = '';
      const m = L.map(el, { scrollWheelZoom: true, zoomControl: true });
      // Esri karoları API anahtarı ve Referer istemez (OSM karo sunucusu file:// ve bazı ağlarda 403 verir).
      const SOURCES = [
        ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', 'Harita &copy; Esri, HERE, Garmin, &copy; OpenStreetMap katkıcıları'],
        ['https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png', '&copy; OpenStreetMap katkıcıları, HOT'],
      ];
      let si = 0; let errs = 0; let layer;
      const addLayer = () => { layer = L.tileLayer(SOURCES[si][0], { attribution: SOURCES[si][1], maxZoom: 19, subdomains: 'abc' }).addTo(m); layer.on('tileerror', () => { if (++errs >= 4 && si < SOURCES.length - 1) { errs = 0; m.removeLayer(layer); si++; addLayer(); } }); };
      addLayer();
      const bounds = [];
      points.forEach((p) => {
        if (p.lat == null) return;
        const mk = L.circleMarker([p.lat, p.lng], { radius: p.r || 7, color: '#fff', weight: 2, fillColor: p.color || '#2a78d6', fillOpacity: 0.9 }).addTo(m);
        if (p.popup) mk.bindPopup(p.popup);
        bounds.push([p.lat, p.lng]);
      });
      // Ülke geneline yayılan listeler (banka malı, kiralık, şube, bölge, GM birimi…) aynı Türkiye görünümüyle açılır;
      // yalnızca dar bir bölgeye süzülmüş listelerde (ör. tek il) noktalara yakınlaşılır.
      const TR = [[35.9, 25.9], [42.1, 44.8]];
      const span = bounds.length ? Math.max(Math.max(...bounds.map((b) => b[0])) - Math.min(...bounds.map((b) => b[0])), Math.max(...bounds.map((b) => b[1])) - Math.min(...bounds.map((b) => b[1]))) : 0;
      if (center) m.setView(center, zoom || 14);
      else if (!bounds.length || span > 3) m.fitBounds(TR, { padding: [10, 10] });
      else m.fitBounds(bounds, { padding: [30, 30], maxZoom: 13 });
      setTimeout(() => m.invalidateSize(), 50);
      el._map = m;
    }).catch(() => {
      el.innerHTML = `<div class="map-fallback"><div>${icon('map', 'lg')}<p><b>Harita yüklenemedi</b><br>Harita için internet bağlantısı gerekir. ${points.length} konum listede mevcut.</p></div></div>`;
    });
  }

  /* ---------- CSV dışa aktarım ---------- */
  const safeName = (n) => String(n).replace(/[\\/:*?"<>|]/g, '-');
  function download(name, content, type = 'application/octet-stream') {
    const blob = content instanceof Blob ? content : new Blob([content], { type });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = safeName(name);
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }
  function toCSV(cols, rows) {
    const q = (v) => { const s = String(v == null ? '' : v); return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    return '﻿' + [cols.map((c) => q(c.label)).join(';')].concat(rows.map((r) => cols.map((c) => q(cellText(c, r))).join(';'))).join('\r\n');
  }
  // Liste dışa aktarımı: gerçek Excel (.xlsx); tutar/sayılar sayısal, diğerleri ekrandaki metin
  const fieldId = (k) => String(k).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
  async function exportCSV(name, cols, rows, { silent } = {}) {
    if (!window.EXCEL) { download(`${name}.csv`, toCSV(cols, rows), 'text/csv;charset=utf-8'); if (!silent) toast(`${rows.length} kayıt CSV olarak indirildi`); return; }
    const isNum = (c) => ['num', 'money', 'int'].includes(c.type);
    const aoa = [cols.map((c) => c.label)].concat(rows.map((r) => cols.map((c) => { if (isNum(c)) { const v = rawVal(c, r); const n = Number(v); return v === '' || v == null || !Number.isFinite(n) ? '' : n; } return cellText(c, r); })));
    try {
      const buf = await EXCEL.run('write', { sheets: [{ name: String(name).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Liste', filter: true, widths: cols.map((c) => Math.min(40, Math.max(10, String(c.label).length + 4))), aoa }] });
      download(`${name}.xlsx`, new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      if (!silent) { toast(`${rows.length} kayıt Excel olarak indirildi`); DB.LS.set('lastExport', new Date().toISOString()); window.dispatchEvent(new Event('db:backup')); }
    } catch (e) { toast('Excel oluşturulamadı: ' + esc(e.message), { type: 'error' }); }
  }
  // .xlsx ilk sayfasını metin satırlarına çevirir (içe aktarma ekranı CSV ile aynı ayrıştırmayı kullanır)
  async function readXlsxRows(file) {
    const wb = await EXCEL.run('read', { buf: await file.arrayBuffer() });
    const rows = wb.sheets[wb.names[0]] || [];
    return rows.map((r) => r.map((v) => (typeof v === 'number' ? String(v).replace('.', ',') : v == null ? '' : String(v)))).filter((r) => r.some((c) => String(c).trim() !== ''));
  }
  // Excel'in ; ile kaydettiği CSV dahil: ayırıcıyı otomatik bulur, tırnaklı alanları ve satır içi yeni satırları destekler
  function parseCSV(text) {
    text = String(text).replace(/^﻿/, '');
    const head = text.slice(0, text.search(/\r?\n/) === -1 ? text.length : text.search(/\r?\n/));
    const delim = [';', '\t', ','].map((d) => [d, head.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; continue; }
      if (ch === '"' && cur === '') q = true;
      else if (ch === delim) { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
  }
  const readFile = (file) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(new Error('Dosya okunamadı')); fr.readAsText(file, 'utf-8'); });

  /* ---------- Veri tablosu ---------- */
  const rawVal = (c, r) => (c.value ? c.value(r) : r[c.key]);
  function cellText(c, r) {
    const v = rawVal(c, r);
    if (c.type === 'date') return fmtDate(v);
    if (c.type === 'money') return v ? fmtNum(v) : '';
    if (c.type === 'num') return v === '' || v == null ? '' : fmtNum(v, c.dec ?? 2);
    if (c.type === 'int') return fmtInt(v);
    if (c.type === 'bool') return v ? 'Evet' : 'Hayır';
    if (c.type === 'progress') return `%${v}`;
    return v == null ? '' : String(v);
  }
  function cellHtml(c, r) {
    if (c.render) return c.render(r);
    const v = rawVal(c, r);
    switch (c.type) {
      case 'badge': return badge(v);
      case 'bool': return v ? `<span class="ok-ic">${icon('check', 'sm')}</span>` : '<span class="muted">—</span>';
      case 'progress': return `<div class="progress-cell"><div class="progress" style="width:80px"><span style="width:${Math.max(0, Math.min(100, Number(v) || 0))}%"></span></div><span class="num">%${esc(v == null || v === '' ? 0 : v)}</span></div>`;
      case 'link': return `<span class="cell-link">${esc(v)}</span>`;
      case 'strong': return `<span class="cell-strong">${esc(v)}</span>`;
      case 'person': return v ? `<span class="row" style="gap:6px"><span class="avatar sm" style="width:22px;height:22px;font-size:9px">${esc(initials(v))}</span>${esc(v)}</span>` : '';
      default: return esc(cellText(c, r));
    }
  }
  // "1.250,5" ve "1.250" binlik nokta, "0.4" ondalık nokta olarak okunur
  const sayiOku = (t) => parseFloat(t.includes(',') || /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t);
  function matchFilter(c, r, f) {
    const fv = f.trim(); if (!fv) return true;
    const v = rawVal(c, r);
    if (['num', 'money', 'int'].includes(c.type)) {
      const m = fv.match(/^([<>]=?|=)\s*(-?[\d.,]+)$/);
      if (m) { const n = sayiOku(m[2]); const x = Number(v) || 0; return m[1] === '>' ? x > n : m[1] === '>=' ? x >= n : m[1] === '<' ? x < n : m[1] === '<=' ? x <= n : x === n; }
    }
    return norm(cellText(c, r)).includes(norm(fv));
  }

  // Liste filtreleme: hızlı durum çipi, arama, sütun filtreleri ve sıralama (ekran ve raporlar aynı mantığı kullanır)
  const SIRA = new Intl.Collator('tr', { numeric: true });
  function filterRows(rows, cs, chips, s = {}, bellek) {
    if (chips && s.chip && s.chip !== 'all') rows = rows.filter((r) => (chips.test ? chips.test(r, s.chip) : String(r[chips.key]) === s.chip));
    if (s.q) { const terms = norm(s.q).split(/\s+/).filter(Boolean); const metin = (r) => norm(cs.map((c) => cellText(c, r)).join(' ')); rows = rows.filter((r) => { let hay = bellek ? bellek.get(r) : undefined; if (hay === undefined) { hay = metin(r); if (bellek) bellek.set(r, hay); } return terms.every((t) => hay.includes(t) || (t === 'atm' && hay.includes('bankamatik'))); }); }
    Object.keys(s.f || {}).forEach((k) => { const c = cs.find((x) => x.key === k); if (c && s.f[k]) rows = rows.filter((r) => matchFilter(c, r, s.f[k])); });
    if (s.sort) {
      const c = cs.find((x) => x.key === s.sort.key); const dir = s.sort.dir === 'desc' ? -1 : 1;
      // Sıralama değeri kayıt başına bir kez hesaplanır
      if (c) { const sayi = ['num', 'money', 'int', 'progress'].includes(c.type); const tarih = c.type === 'date'; const x = rows.map((r) => { const v = rawVal(c, r); return [sayi ? Number(v) || 0 : v == null ? '' : String(v), r]; }); x.sort(sayi ? (a, b) => (a[0] - b[0]) * dir : tarih ? (a, b) => (a[0] < b[0] ? -dir : a[0] > b[0] ? dir : 0) : (a, b) => SIRA.compare(a[0], b[0]) * dir); rows = x.map((y) => y[1]); }
    }
    return rows;
  }

  /* ---------- Aranabilir seçim kutusu (combobox) ----------
     items: [{ value, label, sub, group }] — yalnızca listeden seçilen değer kabul edilir. */
  const COMBOS = new Set();
  function cleanCombos() { COMBOS.forEach((x) => { if (!x.input.isConnected) { x.list.remove(); if (x.kaldir) x.kaldir(); COMBOS.delete(x); } }); }
  let sonTab = -1e9; document.addEventListener('keydown', (e) => { if (e.key === 'Tab') sonTab = performance.now(); }, true);
  function combo(input, items, { max = 60, onPick, top = [] } = {}) {
    const wrap = document.createElement('div'); wrap.className = 'combo';
    input.parentNode.insertBefore(wrap, input); wrap.appendChild(input);
    input.setAttribute('autocomplete', 'off'); input.setAttribute('role', 'combobox'); input.setAttribute('aria-expanded', 'false');
    // Liste body'ye eklenir ve alana göre konumlanır: modal/kart taşma kırpmasından etkilenmez, alttaki alanlarla çakışmaz
    const list = document.createElement('div'); list.className = 'combo-list combo-float hide'; list.setAttribute('role', 'listbox'); document.body.appendChild(list);
    const kayit = { input, list, kaldir: null }; COMBOS.add(kayit); const kapali = () => input.readOnly || input.disabled;
    const place = () => { const r = input.getBoundingClientRect(); const below = innerHeight - r.bottom - 12; const h = Math.min(320, Math.max(160, below > 200 ? below : r.top - 12)); list.style.left = `${Math.round(r.left)}px`; list.style.width = `${Math.round(r.width)}px`; list.style.maxHeight = `${h}px`; if (below > 200 || below >= r.top) { list.style.top = `${Math.round(r.bottom + 4)}px`; list.style.bottom = ''; } else { list.style.top = ''; list.style.bottom = `${Math.round(innerHeight - r.top + 4)}px`; } };
    const caret = document.createElement('button'); caret.type = 'button'; caret.className = 'combo-caret'; caret.tabIndex = -1; caret.setAttribute('aria-label', 'Listeyi aç'); caret.innerHTML = icon('chevDown', 'sm'); wrap.appendChild(caret);
    let shown = []; let act = 0; let picked = items.find((x) => x.value === input.value) || null;
    const topSet = new Set(top);
    function draw() {
      const terms = norm(input.value.trim()).split(/\s+/).filter(Boolean);
      const showAll = picked && picked.value === input.value;
      const m = (x) => { if (showAll) return true; const hay = norm(`${x.label} ${x.sub || ''} ${x.value}`); return terms.every((t) => hay.includes(t) || (t === 'atm' && hay.includes('bankamatik'))); };
      const pri = items.filter((x) => topSet.has(x.value) && m(x)); const rest = items.filter((x) => !topSet.has(x.value) && m(x));
      shown = pri.concat(rest).slice(0, max); const total = pri.length + rest.length;
      act = Math.max(0, shown.findIndex((x) => picked && x.value === picked.value));
      let g = null;
      list.innerHTML = shown.length ? shown.map((x, i) => { const grp = topSet.has(x.value) ? 'Önerilen' : (pri.length ? 'Tümü' : null); const head = grp && grp !== g ? `<div class="combo-grp">${esc(grp)}</div>` : ''; g = grp; return `${head}<div class="combo-opt ${i === act ? 'on' : ''} ${picked && picked.value === x.value ? 'sel' : ''}" data-i="${i}" role="option"><b>${esc(x.label)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</div>`; }).join('') + (total > shown.length ? `<div class="combo-more">${total - shown.length} sonuç daha — aramayı daraltın</div>` : '') : '<div class="combo-more">Eşleşen kayıt yok</div>';
    }
    const open = () => { cleanCombos(); if (!input.isConnected || kapali()) return; draw(); place(); list.classList.remove('hide'); const loop = () => { if (list.classList.contains('hide') || !input.isConnected) return; place(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); input.setAttribute('aria-expanded', 'true'); const on = list.querySelector('.on'); on && on.scrollIntoView({ block: 'nearest' }); };
    const close = () => { list.classList.add('hide'); input.setAttribute('aria-expanded', 'false'); if (!input.isConnected) list.remove(); };
    const onMove = () => { if (!list.classList.contains('hide')) { if (!input.isConnected) close(); else place(); } };
    window.addEventListener('scroll', onMove, true); window.addEventListener('resize', onMove); kayit.kaldir = () => { window.removeEventListener('scroll', onMove, true); window.removeEventListener('resize', onMove); };
    const pick = (x) => { picked = x; input.value = x.value; input.classList.remove('invalid'); close(); onPick && onPick(x); input.dispatchEvent(new Event('change', { bubbles: true })); };
    // Pencere açılınca gelen otomatik odakta liste açılmaz (alttaki alanları kapatmasın); tıklayınca, yazınca veya Tab ile gelince açılır
    input.addEventListener('focus', () => { if (!picked && performance.now() - sonTab < 200) open(); });
    input.addEventListener('mousedown', () => { if (list.classList.contains('hide')) setTimeout(open, 0); });
    input.addEventListener('input', () => { picked = null; open(); });
    input.addEventListener('keydown', (e) => {
      if (kapali()) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.classList.contains('hide')) open(); act = Math.max(0, Math.min(shown.length - 1, act + (e.key === 'ArrowDown' ? 1 : -1))); list.querySelectorAll('.combo-opt').forEach((o, i) => o.classList.toggle('on', i === act)); const on = list.querySelector('.on'); on && on.scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'Enter') { if (!list.classList.contains('hide') && shown[act]) { e.preventDefault(); pick(shown[act]); } }
      else if (e.key === 'Escape') { if (!list.classList.contains('hide')) { e.stopPropagation(); close(); } }
      else if (e.key === 'Tab') close();
    });
    list.addEventListener('mousedown', (e) => { e.preventDefault(); const o = e.target.closest('[data-i]'); if (o) pick(shown[+o.dataset.i]); });
    caret.addEventListener('mousedown', (e) => { e.preventDefault(); if (kapali()) return; if (list.classList.contains('hide')) { input.focus(); open(); } else close(); });
    input.addEventListener('blur', () => { setTimeout(close, 120); if (!picked) { const ex = items.find((x) => norm(x.value) === norm(input.value.trim()) || norm(x.label) === norm(input.value.trim())); if (ex) pick(ex); } });
    return { value: () => (picked ? picked.value : null), item: () => picked, set: (v) => { const x = items.find((i) => i.value === v); if (x) { picked = x; input.value = x.value; } } };
  }

  function Grid(root, o) {
    const prefsAll = DB.LS.get('prefs', {}); const pr = prefsAll[o.id] || {};
    const st = {
      q: '', f: {}, sort: o.sort || null, page: 1, size: pr.size || 25, density: pr.density || (pr.dense ? 'kompakt' : 'normal'),
      hidden: new Set(pr.hidden || o.columns.filter((c) => c.hidden).map((c) => c.key)),
      chip: o.chipDefault || 'all', mode: pr.mode && (o.modes || ['table']).includes(pr.mode) ? pr.mode : (o.modes || ['table'])[0], sel: new Set(), showF: !!pr.showF,
      preset: null, view: null,
    };
    const savePrefs = () => { const all = DB.LS.get('prefs', {}); all[o.id] = { size: st.size, density: st.density, hidden: [...st.hidden], mode: st.mode, showF: st.showF }; DB.LS.set('prefs', all); };
    // Kayıtlı görünümler: hazır (preset) + kullanıcının kaydettiği filtre kombinasyonları, tek tıkla açılan sekmeler
    const presets = o.presets || [];
    const userViews = () => (DB.LS.get('views', {})[o.id] || []);
    const saveViews = (l) => { const all = DB.LS.get('views', {}); all[o.id] = l; DB.LS.set('views', all); };
    const DENS = [['rahat', 'Rahat'], ['normal', 'Normal'], ['kompakt', 'Kompakt']];
    const densCls = () => (st.density === 'kompakt' ? 'dense' : st.density === 'rahat' ? 'comfy' : '');
    const keyOf = (r) => String(r[o.key]);
    const cols = () => o.columns.filter((c) => !st.hidden.has(c.key));
    // dışa aktarımda kayıt anahtarı her zaman bulunur (içe aktarırken eşleştirme için)
    const exportCols = () => { const cs = cols(); if (o.key && !cs.some((c) => c.key === o.key)) cs.unshift({ key: o.key, label: o.keyLabel || 'Kayıt No' }); return cs; };
    const modes = o.modes || ['table'];
    const modeIcon = { table: 'table', board: 'kanban', map: 'map', gantt: 'calendar' }; const modeLabel = { table: 'Tablo', board: 'Pano', map: 'Harita', gantt: 'Zaman' };

    root.innerHTML = `
      <div class="toolbar">
        <div class="search input-icon">${icon('search', 'sm')}<input class="input" type="search" placeholder="Bu listede ara…" aria-label="Listede ara" data-grid-search></div>
        <div class="spacer"></div>
        <div class="tb-tools">
        ${modes.length > 1 ? `<div class="btn-group" role="tablist">${modes.map((m) => `<button data-mode="${m}" class="${m === st.mode ? 'on' : ''}" title="${modeLabel[m]} görünümü">${icon(modeIcon[m], 'sm')}<span>${modeLabel[m]}</span></button>`).join('')}</div>` : ''}
        <button class="icon-btn ${st.showF ? 'active' : ''}" data-act="filters" title="Sütun filtreleri">${icon('filter', 'sm')}</button>
        <button class="icon-btn" data-act="cols" title="Sütunları seç">${icon('columns', 'sm')}</button>
        <button class="icon-btn ${st.density !== 'normal' ? 'active' : ''}" data-act="dense" title="Satır yoğunluğu: Rahat / Normal / Kompakt">${icon('list', 'sm')}</button>
        <button class="icon-btn" data-act="copy" title="Özet metni kopyala (e-posta / mesaj için)">${icon('copy', 'sm')}</button>
        <button class="icon-btn" data-act="export" title="Excel'e gönder (.xlsx indir)">${icon('download', 'sm')}</button>
        ${o.onImport ? `<button class="icon-btn" data-act="import" title="Excel'den içe aktar (.xlsx)">${icon('upload', 'sm')}</button>` : ''}
        <button class="icon-btn" data-act="print" title="Yazdır">${icon('printer', 'sm')}</button>
        </div>
        <div class="chips" data-chips></div>
      </div>
      <div class="view-tabs" data-views></div>
      <div class="bulkbar hide" data-bulk></div>
      <div data-host></div>`;
    const host = root.querySelector('[data-host]');
    const search = root.querySelector('[data-grid-search]');
    let ara = new WeakMap(), araV = null; // arama metinleri: her tuşta yeniden kurulmaz, veri değişince yenilenir
    let deb; search.addEventListener('input', () => { clearTimeout(deb); deb = setTimeout(() => { st.q = search.value; st.page = 1; refresh(); }, 120); });

    function filtered() {
      let rows = o.rows();
      const p = st.preset && presets.find((x) => x.id === st.preset); if (p) rows = rows.filter(p.test);
      if (araV !== DB.hafiza('grid', () => ({}))) { araV = DB.hafiza('grid', () => ({})); ara = new WeakMap(); }
      rows = filterRows(rows, o.columns, o.chips, st, ara);
      // Geciken işler, kullanıcı başka bir sıralama seçmediyse en üstte
      if (o.lateFirst && !st.sort) { const late = [], rest = []; rows.forEach((r) => (o.lateFirst(r) ? late : rest).push(r)); rows = late.concat(rest); }
      return rows;
    }
    function renderViews() {
      const el = root.querySelector('[data-views]'); if (!el) return;
      const uv = userViews(); const base = o.rows();
      const cnt = (p) => { try { return fmtInt(base.filter(p.test).length); } catch (e) { return ''; } };
      el.innerHTML = `<button class="vtab ${!st.preset && !st.view ? 'on' : ''}" data-v="">${icon('list', 'sm')}Tüm Görünüm</button>${presets.map((p) => `<button class="vtab ${st.preset === p.id && !st.view ? 'on' : ''}" data-p="${esc(p.id)}" title="${esc(p.desc || '')}">${icon(p.icon || 'filter', 'sm')}${esc(p.label)} <span class="count">${cnt(p)}</span></button>`).join('')}${uv.map((v) => `<span class="vtab user ${st.view === v.id ? 'on' : ''}" data-u="${esc(v.id)}" role="button" tabindex="0">${icon('star', 'sm')}${esc(v.ad)}<button class="vx" data-del="${esc(v.id)}" title="Görünümü sil" aria-label="Görünümü sil">${icon('x', 'sm')}</button></span>`).join('')}<button class="vtab add" data-save title="Ekrandaki arama, durum, sütun filtreleri, sıralama ve sütunları ad vererek kaydet">${icon('plus', 'sm')}Görünümü Kaydet</button>`;
      el.onclick = async (e) => {
        const del = e.target.closest('[data-del]'); if (del) { e.stopPropagation(); saveViews(userViews().filter((v) => v.id !== del.dataset.del)); if (st.view === del.dataset.del) st.view = null; renderViews(); toast('Görünüm silindi'); return; }
        if (e.target.closest('[data-save]')) { saveViewDialog(); return; }
        const p = e.target.closest('[data-p]'); if (p) { applyState({ preset: p.dataset.p }); return; }
        const u = e.target.closest('[data-u]'); if (u) { const v = userViews().find((x) => x.id === u.dataset.u); if (v) { applyState(v.st); st.view = v.id; renderViews(); } return; }
        if (e.target.closest('[data-v]')) applyState({});
      };
    }
    function applyState(s = {}) {
      st.q = s.q || ''; st.f = { ...(s.f || {}) }; st.chip = s.chip || o.chipDefault || 'all'; st.sort = s.sort ? { ...s.sort } : o.sort || null; st.preset = s.preset || null; st.view = null; st.page = 1;
      if (Array.isArray(s.cols) && s.cols.length) st.hidden = new Set(o.columns.filter((c) => !s.cols.includes(c.key)).map((c) => c.key));
      if (Object.keys(st.f).length) st.showF = true;
      search.value = st.q; renderChips(); renderViews(); if (st.mode === 'table') buildHead(); refresh();
    }
    function saveViewDialog() {
      const foot = document.createElement('div'); foot.style.display = 'contents'; foot.innerHTML = '<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>Kaydet</button>';
      const m = modal({ title: 'Görünümü Kaydet', icon: 'star', body: `<div class="field"><label for="vw_ad">Görünüm adı</label><input class="input" id="vw_ad" maxlength="40" placeholder="örn. İstanbul'daki geciken işler"></div><p class="muted" style="font-size:12.5px;margin:6px 0 0">Kaydedilenler: ${esc([st.preset ? `hazır görünüm “${(presets.find((p) => p.id === st.preset) || {}).label}”` : '', st.q ? `arama “${st.q}”` : '', st.chip !== 'all' ? `durum “${st.chip}”` : '', Object.values(st.f).filter(Boolean).length ? `${Object.values(st.f).filter(Boolean).length} sütun filtresi` : '', st.sort ? 'sıralama' : '', `${cols().length} sütun`].filter(Boolean).join(', '))}. Görünüm bu tarayıcıda saklanır ve ayar dosyasıyla taşınır.</p>`, foot });
      const inp = m.el.querySelector('#vw_ad'); setTimeout(() => inp.focus(), 40);
      const ok = () => { const ad = inp.value.trim(); if (!ad) { inp.classList.add('invalid'); return; } const v = { id: 'V' + Date.now().toString(36), ad, st: snapshot() }; saveViews(userViews().concat([v])); st.view = v.id; m.close(); renderViews(); toast(`“${esc(ad)}” görünümü kaydedildi`); };
      foot.querySelector('[data-ok]').onclick = ok; inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
    }
    // Özet metni: e-posta / Teams mesajına yapıştırmaya hazır
    function summaryText() {
      const rows = filtered(); const cs = exportCols().slice(0, 5); const p = st.preset && presets.find((x) => x.id === st.preset);
      const parts = [`${o.title || 'Liste'} · ${fmtInt(rows.length)} kayıt (${new Date().toLocaleDateString('tr-TR')})`];
      const ft = [p ? `Görünüm: ${p.label}` : '', st.q ? `Arama: ${st.q}` : '', st.chip !== 'all' ? `Durum: ${st.chip}` : '', ...Object.entries(st.f).filter(([, v]) => v).map(([k, v]) => `${(o.columns.find((c) => c.key === k) || { label: k }).label}: ${v}`)].filter(Boolean);
      if (ft.length) parts.push(`Filtre: ${ft.join(' · ')}`);
      if (o.lateFirst) { const n = rows.filter(o.lateFirst).length; if (n) parts.push(`⚠ ${fmtInt(n)} kayıt gecikmede (listenin başında)`); }
      parts.push('');
      rows.slice(0, 20).forEach((r, i) => parts.push(`${i + 1}. ${cs.map((c) => cellText(c, r)).filter(Boolean).join(' · ')}${o.lateFirst && o.lateFirst(r) ? ' [GECİKTİ]' : ''}`));
      if (rows.length > 20) parts.push(`… ve ${fmtInt(rows.length - 20)} kayıt daha`);
      parts.push('', 'İşleyiş Portal');
      return parts.join('\n');
    }
    // 2–4 kaydı yan yana karşılaştırma
    function compareDialog(sel) {
      const cmp = o.compare || {}; const extra = cmp.extra || [];
      const fields = cols().map((c) => ({ l: c.label, num: ['num', 'money', 'int', 'progress'].includes(c.type), v: (r) => rawVal(c, r), t: (r) => cellText(c, r), better: c.better })).concat(extra.map((x) => ({ l: x.l, num: x.num !== false, v: x.f, t: (r) => { const v = x.f(r); return v == null || v === '' ? '—' : x.fmt ? x.fmt(v) : typeof v === 'number' ? fmtNum(v, x.dec ?? 0) : String(v); }, better: x.better, extra: true })));
      const head = sel.map((r) => `<th>${esc(cmp.title ? cmp.title(r) : keyOf(r))}</th>`).join('');
      const body = fields.map((f) => {
        const vals = sel.map((r) => f.v(r)); const nums = vals.map((v) => (v === '' || v == null ? null : Number(v))); const ok = f.num && nums.filter((n) => Number.isFinite(n)).length > 1;
        const mx = ok ? Math.max(...nums.filter(Number.isFinite)) : null; const mn = ok ? Math.min(...nums.filter(Number.isFinite)) : null;
        const same = new Set(sel.map((r) => f.t(r))).size === 1;
        return `<tr class="${same ? 'same' : 'differs'} ${f.extra ? 'xtra' : ''}"><th>${esc(f.l)}</th>${sel.map((r, i) => { let cls = ''; if (ok && mx !== mn && f.better) { if (nums[i] === mx) cls = f.better === 'high' ? 'best' : 'worst'; if (nums[i] === mn) cls = f.better === 'low' ? 'best' : 'worst'; } return `<td class="${cls} ${f.num ? 'right num' : ''}">${esc(f.t(r)) || '<span class="muted">—</span>'}</td>`; }).join('')}</tr>`;
      }).join('');
      const foot = document.createElement('div'); foot.style.display = 'contents'; foot.innerHTML = `<label class="check" style="margin-right:auto"><input type="checkbox" data-onlydiff> Yalnızca farklı olanlar</label><button class="btn" data-copy>${icon('copy', 'sm')}Metin Olarak Kopyala</button><button class="btn btn-primary" data-close>Kapat</button>`;
      const m = modal({ title: `Karşılaştır · ${sel.length} kayıt`, icon: 'columns', wide: true, body: `<div class="mini-wrap cmp-wrap"><table class="mini cmp"><thead><tr><th></th>${head}</tr></thead><tbody>${body}</tbody></table></div><p class="muted" style="font-size:12px;margin:8px 0 0"><span class="cmp-key best"></span> en iyi değer <span class="cmp-key worst"></span> en zayıf değer · farklı satırlar vurgulanır</p>`, foot });
      foot.querySelector('[data-onlydiff]').onchange = (e) => m.el.querySelector('table.cmp').classList.toggle('only-diff', e.target.checked);
      foot.querySelector('[data-copy]').onclick = () => copyText([`Karşılaştırma · ${o.title || ''}`, ['Alan', ...sel.map((r) => (cmp.title ? cmp.title(r) : keyOf(r)))].join(' | '), ...fields.map((f) => [f.l, ...sel.map((r) => f.t(r) || '—')].join(' | '))].join('\n'));
    }
    function exportMenu(anchor) {
      const all = o.rows(); const fr = filtered(); const box = document.createElement('div');
      box.innerHTML = `<div class="dd-label">Excel'e Aktar</div><button class="dd-item" data-x="view">${icon('filter', 'sm')}<span><b>Mevcut Filtrelenmiş Görünüm</b><small class="muted" style="display:block">${fmtInt(fr.length)} kayıt · ${cols().length} görünen sütun</small></span></button><button class="dd-item" data-x="all">${icon('table', 'sm')}<span><b>Tüm Veri</b><small class="muted" style="display:block">${fmtInt(all.length)} kayıt · tüm ${o.columns.length} sütun, filtresiz</small></span></button>`;
      box.onclick = (e) => { const b = e.target.closest('[data-x]'); if (!b) return; closeDropdown(); if (b.dataset.x === 'view') exportCSV(o.title || 'liste', exportCols(), fr); else { const cs = o.columns.slice(); if (o.key && !cs.some((c) => c.key === o.key)) cs.unshift({ key: o.key, label: o.keyLabel || 'Kayıt No' }); exportCSV(`${o.title || 'liste'} - tüm veri`, cs, all); } };
      dropdown(anchor, box);
    }
    function renderChips() {
      const el = root.querySelector('[data-chips]'); if (!el) return; if (!o.chips) { el.remove(); return; }
      const all = o.rows(); const opts = o.chips.options || [...new Set(all.map((r) => r[o.chips.key]))].filter(Boolean).map((v) => ({ value: v, label: capsLabel(v) }));
      const say = new Map(); if (!o.chips.test) all.forEach((r) => { const k = String(r[o.chips.key]); say.set(k, (say.get(k) || 0) + 1); });
      const count = (v) => (o.chips.test ? all.filter((r) => o.chips.test(r, v)).length : say.get(v) || 0);
      el.innerHTML = `<button class="chip ${st.chip === 'all' ? 'on' : ''}" data-chip="all">Tümü <span class="count">${fmtInt(all.length)}</span></button>` + opts.map((x) => `<button class="chip ${st.chip === x.value ? 'on' : ''}" data-chip="${esc(x.value)}">${esc(x.label)} <span class="count">${fmtInt(count(x.value))}</span></button>`).join('');
      el.onclick = (e) => { const b = e.target.closest('[data-chip]'); if (!b) return; st.chip = b.dataset.chip; st.page = 1; el.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b)); refresh(); };
    }

    /* --- tablo --- */
    function buildTable() {
      host.innerHTML = `<div class="card table-card ${densCls()}"><div class="table-wrap cards"><table class="dt"><thead></thead><tbody></tbody><tfoot></tfoot></table></div><div class="table-foot"></div></div>`;
      buildHead();
      const tb = host.querySelector('tbody');
      tb.addEventListener('click', (e) => {
        const cb = e.target.closest('input[type=checkbox]');
        const tr = e.target.closest('tr[data-id]'); if (!tr) return;
        if (cb) { e.stopPropagation(); cb.checked ? st.sel.add(tr.dataset.id) : st.sel.delete(tr.dataset.id); tr.classList.toggle('selected', cb.checked); renderBulk(); syncAll(); return; }
        if (e.target.closest('td.cb') || e.target.closest('a[href]')) return; // hücredeki bağlantı kendi sayfasına gider
        const r = o.rows().find((x) => keyOf(x) === tr.dataset.id); if (r && o.onRow) o.onRow(r);
      });
      tb.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('tr[data-id]')) e.target.click(); });
    }
    function buildHead() {
      const th = host.querySelector('thead'); if (!th) return;
      const cs = cols();
      th.innerHTML = `<tr><th class="cb"><input type="checkbox" aria-label="Tümünü seç" data-all></th>${cs.map((c) => `<th class="${c.sortable === false ? '' : 'sortable'} ${['num', 'money', 'int'].includes(c.type) ? 'right' : ''} ${st.sort && st.sort.key === c.key ? 'sorted ' + st.sort.dir : ''}" data-k="${c.key}" title="Alan kimliği: ${esc(fieldId(c.key))}" style="${c.w ? `min-width:${c.w}px` : ''}"><span class="th">${esc(c.label)}<span class="sort-ind">${icon('chevUp', 'sm')}</span></span></th>`).join('')}</tr>` +
        (st.showF ? `<tr class="filters"><th class="cb"></th>${cs.map((c) => `<th><input class="input" data-f="${c.key}" value="${esc(st.f[c.key] || '')}" placeholder="${['num', 'money', 'int'].includes(c.type) ? '>1000' : 'Filtrele'}" aria-label="${esc(c.label)} filtresi"></th>`).join('')}</tr>` : '');
      th.querySelectorAll('th.sortable').forEach((h) => h.addEventListener('click', () => {
        const k = h.dataset.k; if (!st.sort || st.sort.key !== k) st.sort = { key: k, dir: 'asc' }; else if (st.sort.dir === 'asc') st.sort.dir = 'desc'; else st.sort = null;
        th.querySelectorAll('th.sortable').forEach((x) => { x.classList.remove('sorted', 'asc', 'desc'); if (st.sort && x.dataset.k === st.sort.key) x.classList.add('sorted', st.sort.dir); });
        renderBody();
      }));
      th.querySelectorAll('[data-f]').forEach((inp) => { let d; inp.addEventListener('input', () => { clearTimeout(d); d = setTimeout(() => { st.f[inp.dataset.f] = inp.value; st.page = 1; renderBody(); }, 150); }); });
      const all = th.querySelector('[data-all]');
      all.addEventListener('change', () => { const pageRows = currentPage(); pageRows.forEach((r) => (all.checked ? st.sel.add(keyOf(r)) : st.sel.delete(keyOf(r)))); renderBody(); renderBulk(); });
    }
    let lastRows = [];
    function currentPage() { const s = (st.page - 1) * st.size; return lastRows.slice(s, s + st.size); }
    /* Alt toplam satırı: kayıt seçiliyse seçilenlerin, değilse ekrandaki filtreye uyan tüm kayıtların toplamı.
       o.summary(rows) varsa (ör. projeler) yalnızca seçili kayıtların tür / statü dağılımı ve m² özeti yanında gösterilir. */
    function renderTotals() {
      const tf = host.querySelector('tfoot'); if (!tf) return;
      const cs = cols(); const sums = cs.filter((c) => c.sum);
      const selRows = st.sel.size ? lastRows.filter((r) => st.sel.has(keyOf(r))) : [];
      const rows = selRows.length ? selRows : lastRows;
      let extra = ''; try { extra = o.summary && selRows.length ? o.summary(selRows) : ''; } catch (e) { extra = ''; }
      if (!rows.length || (!sums.length && !extra)) { tf.innerHTML = ''; return; }
      const fi = cs.findIndex((c) => c.sum); const lead = fi < 0 ? cs.length : Math.max(1, fi);
      const tot = (c) => rows.reduce((s0, r) => s0 + (Number(rawVal(c, r)) || 0), 0);
      const topYaz = (c) => (c.type === 'int' ? fmtInt(tot(c)) : fmtNum(tot(c), c.type === 'money' ? 2 : c.dec ?? 2));
      tf.innerHTML = `<tr><td class="cb"></td><td class="tot-l" colspan="${lead}" title="${selRows.length ? 'Seçili kayıtların toplamı' : 'Ekrandaki filtreye uyan tüm kayıtların toplamı (yalnızca bu sayfa değil)'}"><div class="tot-row"><span class="tot-n">${selRows.length ? 'Seçili' : 'Toplam'} · ${fmtInt(rows.length)} Kayıt</span>${fi === 0 ? `<b class="num">${topYaz(cs[0])}</b>` : ''}${extra}</div></td>${cs.slice(lead).map((c) => (c.sum ? `<td class="right num">${topYaz(c)}</td>` : '<td></td>')).join('')}</tr>`;
    }
    function syncAll() { renderTotals(); const all = host.querySelector('[data-all]'); if (!all) return; const pr = currentPage(); all.checked = pr.length > 0 && pr.every((r) => st.sel.has(keyOf(r))); all.indeterminate = !all.checked && pr.some((r) => st.sel.has(keyOf(r))); }
    function renderBody() {
      const tb = host.querySelector('tbody'); if (!tb) return;
      lastRows = filtered();
      const pages = Math.max(1, Math.ceil(lastRows.length / st.size)); if (st.page > pages) st.page = pages;
      const cs = cols(); const pr = currentPage();
      if (!pr.length) tb.innerHTML = `<tr class="empty-row"><td colspan="${cs.length + 1}" style="height:auto;max-width:none"><div class="empty"><div class="ill">${icon('inbox', 'lg')}</div><b>Kayıt bulunamadı</b>${st.q || Object.values(st.f).some(Boolean) ? 'Arama veya filtreleri temizlemeyi deneyin.' : (o.emptyText || 'Bu görünümde henüz kayıt yok.')}</div></td></tr>`;
      else tb.innerHTML = pr.map((r) => { const id = keyOf(r); const rc = o.rowClass ? o.rowClass(r) : ''; return `<tr data-id="${esc(id)}" tabindex="0" class="${st.sel.has(id) ? 'selected' : ''} ${rc}"><td class="cb"><input type="checkbox" ${st.sel.has(id) ? 'checked' : ''} aria-label="Seç"></td>${cs.map((c) => `<td data-label="${esc(c.label)}" class="${['num', 'money', 'int'].includes(c.type) ? 'right num' : ''}" title="${esc(cellText(c, r))}">${cellHtml(c, r)}</td>`).join('')}</tr>`; }).join('');
      // toplamlar
      renderTotals();
      renderFoot(pages); syncAll();
      if (o.onCount) o.onCount(lastRows.length);
    }
    function renderFoot(pages) {
      const f = host.querySelector('.table-foot'); if (!f) return;
      const s = lastRows.length ? (st.page - 1) * st.size + 1 : 0; const e = Math.min(st.page * st.size, lastRows.length);
      const nums = []; const p = st.page;
      for (let i = 1; i <= pages; i++) { if (i === 1 || i === pages || Math.abs(i - p) <= 1) nums.push(i); else if (nums[nums.length - 1] !== '…') nums.push('…'); }
      f.innerHTML = `<span>Sayfa başına</span><select class="select size-select" aria-label="Sayfa başına kayıt">${[10, 25, 50, 100].map((n) => `<option ${n === st.size ? 'selected' : ''}>${n}</option>`).join('')}</select><span class="num">${fmtInt(s)}–${fmtInt(e)} / ${fmtInt(lastRows.length)}</span>
        <div class="pager"><button data-p="1" ${p === 1 ? 'disabled' : ''} aria-label="İlk">${icon('chevsLeft', 'sm')}</button><button data-p="${p - 1}" ${p === 1 ? 'disabled' : ''} aria-label="Önceki">${icon('chevLeft', 'sm')}</button>${nums.map((n) => (n === '…' ? '<span class="gap">…</span>' : `<button data-p="${n}" class="${n === p ? 'on' : ''}">${n}</button>`)).join('')}<button data-p="${p + 1}" ${p === pages ? 'disabled' : ''} aria-label="Sonraki">${icon('chevRight', 'sm')}</button><button data-p="${pages}" ${p === pages ? 'disabled' : ''} aria-label="Son">${icon('chevsRight', 'sm')}</button></div>`;
      f.querySelector('select').onchange = (e) => { st.size = +e.target.value; st.page = 1; savePrefs(); renderBody(); };
      f.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { st.page = +b.dataset.p; renderBody(); host.querySelector('.table-wrap').scrollTop = 0; }));
    }
    function renderBulk() {
      const b = root.querySelector('[data-bulk]');
      if (!st.sel.size) { b.classList.add('hide'); return; }
      b.classList.remove('hide'); const gor = new Set(lastRows.map(keyOf)); const gizli = [...st.sel].filter((k) => !gor.has(k)).length; // işlem, filtre dışında kalan seçimleri de kapsar
      b.innerHTML = `${icon('checkCircle', 'sm')}<span>${st.sel.size} kayıt seçildi${gizli ? ` <small class="muted">(${gizli} tanesi filtre dışında)</small>` : ''}</span><span class="grow"></span><button class="btn btn-sm" data-b="export">${icon('download', 'sm')}Seçilenleri indir</button><button class="btn btn-sm" data-b="cmp" ${st.sel.size < 2 || st.sel.size > 4 ? 'disabled title="Karşılaştırmak için 2–4 kayıt seçin"' : 'title="Seçilen kayıtları yan yana karşılaştır"'}>${icon('columns', 'sm')}Karşılaştır (2–4 Kayıt)</button>${(o.bulk || []).map((x, i) => `<button class="btn btn-sm" data-b="${i}">${icon(x.icon || 'check', 'sm')}${esc(x.label)}</button>`).join('')}<button class="btn btn-sm btn-ghost" data-b="clear">Seçimi temizle</button>`;
      b.onclick = (e) => {
        const t = e.target.closest('[data-b]'); if (!t) return; const sel = o.rows().filter((r) => st.sel.has(keyOf(r)));
        if (t.dataset.b === 'export') exportCSV(o.title || 'liste', exportCols(), sel);
        else if (t.dataset.b === 'cmp') { if (sel.length >= 2 && sel.length <= 4) compareDialog(sel); }
        else if (t.dataset.b === 'clear') { st.sel.clear(); renderBulk(); renderBody(); }
        else { o.bulk[+t.dataset.b].fn(sel, () => { st.sel.clear(); renderBulk(); refresh(); }); }
      };
    }

    /* --- pano (kanban) --- */
    function renderBoard() {
      const b = o.board; const rows = filtered();
      host.innerHTML = `<div class="board">${b.lanes.map((l) => { const lr = rows.filter((r) => b.laneOf(r) === l.key); return `<div class="lane" data-lane="${esc(l.key)}"><div class="lane-head"><span class="lane-dot" style="background:${l.color}"></span>${esc(l.label)}<span class="count-pill">${lr.length}</span></div>${lr.slice(0, 30).map((r) => `<div class="kcard" draggable="${b.onMove ? 'true' : 'false'}" data-id="${esc(keyOf(r))}" tabindex="0">${b.card(r)}</div>`).join('')}${lr.length > 30 ? `<div class="more">+${lr.length - 30} kayıt daha — tablo görünümünde inceleyin</div>` : ''}${!lr.length ? '<div class="more">Kayıt yok</div>' : ''}</div>`; }).join('')}</div>`;
      if (o.onCount) o.onCount(rows.length);
      host.querySelectorAll('.kcard').forEach((c) => {
        c.addEventListener('click', () => { const r = o.rows().find((x) => keyOf(x) === c.dataset.id); r && o.onRow && o.onRow(r); });
        c.addEventListener('keydown', (e) => { if (e.key === 'Enter') c.click(); });
        c.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', c.dataset.id); c.classList.add('dragging'); });
        c.addEventListener('dragend', () => c.classList.remove('dragging'));
      });
      host.querySelectorAll('.lane').forEach((l) => {
        l.addEventListener('dragover', (e) => { e.preventDefault(); l.classList.add('drag-over'); });
        l.addEventListener('dragleave', () => l.classList.remove('drag-over'));
        l.addEventListener('drop', (e) => { e.preventDefault(); l.classList.remove('drag-over'); const id = e.dataTransfer.getData('text/plain'); const r = o.rows().find((x) => keyOf(x) === id); if (r && b.laneOf(r) !== l.dataset.lane) { b.onMove(r, l.dataset.lane); renderBoard(); } });
      });
    }
    /* --- harita --- */
    function renderMapMode() {
      const rows = filtered(); if (o.onCount) o.onCount(rows.length);
      host.innerHTML = `<div class="card" style="padding:12px"><div class="row" style="margin-bottom:10px;flex-wrap:wrap">${o.map.legend ? `<div class="legend">${o.map.legend.map((x) => `<span><i style="background:${x.color}"></i>${esc(x.label)}</span>`).join('')}</div>` : ''}<span class="muted" style="margin-left:auto;font-size:12.5px">${fmtInt(rows.length)} konum</span></div><div class="map"></div></div>`;
      renderMap(host.querySelector('.map'), rows.map((r) => ({ lat: o.map.lat(r), lng: o.map.lng(r), color: o.map.color(r), popup: o.map.popup(r) })));
      host.querySelector('.map').addEventListener('click', (e) => { const a = e.target.closest('[data-open]'); if (a) { e.preventDefault(); const r = o.rows().find((x) => keyOf(x) === a.dataset.open); r && o.onRow && o.onRow(r); } });
    }

    function refresh() {
      if (st.mode === 'table') { if (!host.querySelector('table.dt')) buildTable(); renderBody(); }
      else if (st.mode === 'board') renderBoard();
      else if (st.mode === 'gantt') { const rows = filtered(); if (o.onCount) o.onCount(rows.length); o.gantt(host, rows, { onRow: o.onRow }); }
      else renderMapMode();
      root.querySelectorAll('[data-act=filters],[data-act=cols],[data-act=dense],[data-act=print]').forEach((b) => (b.style.display = st.mode === 'table' ? '' : 'none'));
    }

    root.querySelector('.toolbar').addEventListener('click', (e) => {
      const m = e.target.closest('[data-mode]');
      if (m) { st.mode = m.dataset.mode; root.querySelectorAll('[data-mode]').forEach((x) => x.classList.toggle('on', x === m)); host.innerHTML = ''; savePrefs(); refresh(); return; }
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'filters') { st.showF = !st.showF; a.classList.toggle('active', st.showF); if (!st.showF) { st.f = {}; } savePrefs(); buildHead(); renderBody(); if (st.showF) { const f = host.querySelector('[data-f]'); f && f.focus(); } }
      if (a.dataset.act === 'dense') {
        const box = document.createElement('div');
        box.innerHTML = `<div class="dd-label">Satır Yoğunluğu</div>${DENS.map(([v, l]) => `<button class="dd-item ${st.density === v ? 'on' : ''}" data-d="${v}">${st.density === v ? icon('check', 'sm') : '<span style="width:16px;display:inline-block"></span>'} ${l}</button>`).join('')}`;
        box.onclick = (ev) => { const b = ev.target.closest('[data-d]'); if (!b) return; st.density = b.dataset.d; a.classList.toggle('active', st.density !== 'normal'); const tc = host.querySelector('.table-card'); if (tc) { tc.classList.remove('dense', 'comfy'); if (densCls()) tc.classList.add(densCls()); } savePrefs(); closeDropdown(); };
        dropdown(a, box);
      }
      if (a.dataset.act === 'copy') copyText(summaryText(), 'Özet metni panoya kopyalandı');
      if (a.dataset.act === 'export') exportMenu(a);
      if (a.dataset.act === 'import') o.onImport();
      if (a.dataset.act === 'print') window.print();
      if (a.dataset.act === 'cols') {
        const box = document.createElement('div');
        box.innerHTML = `<div class="dd-label">Görünen sütunlar</div>${o.columns.map((c) => `<label class="dd-item"><input type="checkbox" data-c="${c.key}" ${st.hidden.has(c.key) ? '' : 'checked'} style="accent-color:var(--primary)"> ${esc(c.label)}</label>`).join('')}<div class="dd-sep"></div><button class="dd-item" data-reset>${icon('undo', 'sm')} Varsayılana dön</button>`;
        box.addEventListener('change', (ev) => { const k = ev.target.dataset.c; if (!k) return; ev.target.checked ? st.hidden.delete(k) : st.hidden.add(k); savePrefs(); buildHead(); renderBody(); });
        box.querySelector('[data-reset]').onclick = () => { st.hidden = new Set(o.columns.filter((c) => c.hidden).map((c) => c.key)); savePrefs(); closeDropdown(); buildHead(); renderBody(); };
        dropdown(a, box);
      }
    });

    // Raporlama ve kayıtlı görünümler için ekrandaki filtre durumunun kopyası
    const snapshot = () => ({ q: st.q || '', f: Object.fromEntries(Object.entries(st.f).filter(([, v]) => v && v.trim())), chip: st.chip, sort: st.sort ? { ...st.sort } : null, cols: cols().map((c) => c.key), preset: st.preset || null });
    if (o.initialPreset && presets.some((p) => p.id === o.initialPreset)) st.preset = o.initialPreset;
    renderChips();
    renderViews();
    refresh();
    return { refresh: () => { renderChips(); renderViews(); if (st.mode === 'table') { buildHead(); } refresh(); }, focusSearch: () => search.focus(), state: st, snapshot, kimlikler: () => o.rows().map(keyOf), apply: applyState, rows: filtered, summaryText, count: () => filtered().length };
  }

  /* ---------- sürüklerken kenarda kaydırma ----------
     İmleç / parmak kabın (box yoksa sayfanın) kenarına yaklaşınca kap kayar; dokunmatikte ekran dışındaki hedefe ulaşılır. */
  function edgeScroll(getBox, after) {
    let x = 0, y = 0, t = null;
    const hiz = (p, a, b) => (p < a ? -Math.min(24, (a - p) / 3 + 5) : p > b ? Math.min(24, (p - b) / 3 + 5) : 0);
    const tick = () => {
      const box = getBox(); const r = box ? box.getBoundingClientRect() : { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth };
      const dy = hiz(y, Math.max(r.top, 0) + (box ? 48 : 90), Math.min(r.bottom, window.innerHeight) - (box ? 48 : 100));
      const dx = box && box.scrollWidth > box.clientWidth + 1 ? hiz(x, Math.max(r.left, 0) + 40, Math.min(r.right, window.innerWidth) - 40) : 0;
      if (!dx && !dy) return;
      const el = box || document.scrollingElement; const t0 = el.scrollTop, l0 = el.scrollLeft;
      (box || window).scrollBy({ left: dx, top: dy, behavior: 'instant' });
      if (after && (el.scrollTop !== t0 || el.scrollLeft !== l0)) after(x, y);
    };
    return { move(a, b) { x = a; y = b; if (!t) t = setInterval(tick, 30); }, stop() { clearInterval(t); t = null; } };
  }

  /* ---------- Tur (Hızlı Gezinti Turu) ---------- */
  // Aynı anda tek tur: tur açıkken düğmeye tekrar basılırsa hiçbir şey olmaz, mevcut tur etkilenmez
  let activeTour = null;
  function tour(steps, onDone) {
    if (activeTour) return;
    let i = 0; const spot = document.createElement('div'); spot.className = 'tour-spot'; const card = document.createElement('div'); card.className = 'tour-card';
    document.body.append(spot, card);
    const end = (silent) => { spot.remove(); card.remove(); document.removeEventListener('keydown', key); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); window.removeEventListener('hashchange', sayfaDegisti); clearInterval(timer); if (activeTour === end) activeTour = null; if (silent !== true) onDone && onDone(); };
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
    const sayfaDegisti = () => { if (!/^#?\/?$/.test(location.hash)) end(true); }; window.addEventListener('hashchange', sayfaDegisti); // tur ana sayfayı anlatır; başka sayfaya geçilince kapanır
    const timer = setInterval(place, 300); // kartlar sonradan yüklenip kayarsa vurgu yerinde kalır
    activeTour = end;
    const key = (e) => { if (e.key === 'Escape') end(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
    document.addEventListener('keydown', key);
    function go(d) { i += d; if (i < 0) i = 0; if (i >= steps.length) { end(); return; } show(); }
    function show() {
      const s = steps[i];
      card.innerHTML = `<div class="muted" style="font-size:12px;margin-bottom:4px">Adım ${i + 1} / ${steps.length}</div><h4>${esc(s.title)}</h4><p>${s.text}</p><div class="row"><button class="btn btn-ghost btn-sm" data-t="skip">Turu atla</button><div class="row">${i ? '<button class="btn btn-sm" data-t="prev">Geri</button>' : ''}<button class="btn btn-primary btn-sm" data-t="next">${i === steps.length - 1 ? 'Bitir' : 'İleri'}</button></div></div>`;
      card.querySelector('[data-t=next]').onclick = () => go(1);
      card.querySelector('[data-t=skip]').onclick = end;
      const pv = card.querySelector('[data-t=prev]'); if (pv) pv.onclick = () => go(-1);
      // Anlatılan öğe menüde veya sayfada kaydırma dışında kaldıysa önce görünür yere getirilir
      const el = document.querySelector(s.el);
      if (el && el.id !== 'sidebar' && !el.closest('.topbar') && getComputedStyle(el).position !== 'fixed') el.scrollIntoView({ block: el.closest('#nav') ? 'nearest' : 'center', behavior: 'instant' });
      place();
      card.querySelector('[data-t=next]').focus({ preventScroll: true });
    }
    function place() {
      const s = steps[i]; if (!s) return; let el = document.querySelector(s.el);
      if (el) { const b = el.getBoundingClientRect(); if (!b.width || !b.height || b.right <= 0 || b.left >= window.innerWidth || b.bottom <= 0 || b.top >= window.innerHeight) el = null; }
      const r = el ? el.getBoundingClientRect() : { left: window.innerWidth / 2 - 1, top: window.innerHeight / 2 - 1, width: 2, height: 2, right: window.innerWidth / 2, bottom: window.innerHeight / 2 };
      Object.assign(spot.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
      const cw = 320; let left = r.right + 16; let top = r.top;
      if (left + cw > window.innerWidth - 12) { left = Math.max(12, Math.min(r.left, window.innerWidth - cw - 12)); top = r.bottom + 16; }
      const ch = card.offsetHeight || 190;
      if (top + ch > window.innerHeight - 12) top = Math.max(12, Math.min(r.top - ch - 16, window.innerHeight - ch - 12));
      Object.assign(card.style, { left: left + 'px', top: top + 'px' });
    }
    show();
  }

  /* ---------- Başlık düzeni (Türkçe) ----------
     Arayüz etiketlerinde (düğme, başlık, rozet, menü, sütun adı…) her kelimenin ilk harfi büyük yazılır.
     CSS text-transform Türkçe "i → İ" dönüşümünü yapmadığı için metin düğümleri tr-TR kuralıyla düzenlenir.
     Veri hücreleri, açıklamalar ve kullanıcı metni değişmez. */
  const TC_SEL = '.btn, .badge, .tag, .chip, .chip-link span, .seg span, .tabs button, .card-head h3, .kpi .kpi-top, .kpi .foot, .nav-item .label, .nav-leaf .nl, .nav-group-title .gl, .dd-item, .dd-label, .field > label, .field > .label, table th, .mini th, .page-head h1, .crumbs, .hero-tabs a, .quick a, .modal-head h3, .legend span, .stepper .st, .empty > b, .afet-kpi small, .afet-foot .btn, .gauge-lbl, .wp-head b, .palette-group, .np-head b, .section > summary, .kv > div > span:first-child, .tour-card h4, .faq summary, .user-btn .meta small, .combo-grp, .tc-list li, .checklist li, .auto-list .li-t > b';
  // Birimler küçük harf kalır: m², (g), (km), (mm), (m)
  const tcWord = (s) => s.replace(/(^|[\s(/·–—-])([a-zçğıöşüâîû])/g, (m, a, b) => a + b.toLocaleUpperCase('tr-TR')).replace(/M²/g, 'm²').replace(/\((G|Km|Mm|M|Kg|Sn|Dk|Sa)\)/g, (m) => m.toLocaleLowerCase('tr-TR'));
  function titleCaseIn(root) {
    const els = root.matches && root.matches(TC_SEL) ? [root] : [];
    root.querySelectorAll && els.push(...root.querySelectorAll(TC_SEL));
    els.forEach((el) => { if (el.closest('[data-notc], input, textarea, [contenteditable]')) return; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (n.parentElement && n.parentElement.closest('kbd, .kbd, code, a[href^="mailto"]')) continue; const v = n.nodeValue; if (!/[a-zçğıöşü]/.test(v)) continue; const t = tcWord(v); if (t !== v) n.nodeValue = t; } });
  }
  let tcQ = new Set(); let tcT = 0;
  const tcObs = new MutationObserver((ms) => { ms.forEach((m) => { if (m.type === 'characterData') tcQ.add(m.target.parentElement); else m.addedNodes.forEach((x) => tcQ.add(x.nodeType === 1 ? x : x.parentElement)); }); if (!tcT) tcT = requestAnimationFrame(() => { tcT = 0; const q = [...tcQ]; tcQ = new Set(); q.forEach((el) => { if (!el || !el.isConnected) return; const host = el.closest ? el.closest(TC_SEL) : null; titleCaseIn(host || el); }); if (q.some((el) => el && el.isConnected && (el.closest('.page-head') || el.querySelector('.page-head')))) fitHeads(); }); });
  // Sayfa başlığı: son kelime + sayı birbirine bağlanır; tek satıra sığmıyorsa yazı 15 piksele kadar küçülür, yine sığmazsa kelimeden bölünür
  function fitHeads() {
    document.querySelectorAll('.page-head h1').forEach((h) => {
      const pill = h.querySelector(':scope > .count-pill, :scope > .badge');
      if (pill && !h.querySelector('.h1-tail')) {
        const t = pill.previousSibling; const m = t && t.nodeType === 3 && t.nodeValue.match(/^([\s\S]*?)(\S+\s*)$/);
        if (m) { const tail = document.createElement('span'); tail.className = 'h1-tail'; t.nodeValue = m[1]; h.insertBefore(tail, t.nextSibling); tail.append(m[2]); while (tail.nextSibling) tail.append(tail.nextSibling); }
      }
      const box = h.parentElement; const over = () => h.scrollWidth > h.clientWidth;
      const shrink = () => { h.style.fontSize = ''; let fs = parseFloat(getComputedStyle(h).fontSize); while (over() && fs > 15) { fs = Math.max(15, fs - 0.5); h.style.fontSize = `${fs}px`; } };
      box.style.flexBasis = ''; h.style.whiteSpace = 'nowrap'; shrink();
      if (over()) { box.style.flexBasis = '100%'; shrink(); } // düğmeler alt satıra iner, başlık tüm genişliği alır
      if (over()) { h.style.fontSize = ''; h.style.whiteSpace = ''; }
    });
  }
  window.addEventListener('resize', () => requestAnimationFrame(fitHeads));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitHeads);
  const startTc = () => { titleCaseIn(document.body); tcObs.observe(document.body, { childList: true, subtree: true, characterData: true }); };
  if (document.body) startTc(); else document.addEventListener('DOMContentLoaded', startTc);

  /* ---------- Türkçe tarih seçici ----------
     Tarayıcının tarih kutusu işletim sistemi diline göre (mm/dd/yyyy, İngilizce ay adları) görünür. Tüm input[type=date]
     alanları GG.AA.YYYY metin kutusu + Türkçe takvimle değiştirilir; asıl alan gizli kalır ve değeri YYYY-AA-GG olarak tutar,
     bu yüzden mevcut kodun .value okuma / yazma ve input / change olayları aynen çalışır. */
  const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const GUNK = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  const VAL = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const isoOk = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(`${s}T12:00`));
  const toTr = (s) => (isoOk(s) ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : '');
  const pad2 = (n) => String(n).padStart(2, '0');
  const isoOf = (y, m, d) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
  function parseTr(t) {
    const m = String(t).trim().match(/^(\d{1,2})[./\-\s](\d{1,2})[./\-\s](\d{2}|\d{4})$/); if (!m) return null;
    const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]; const dt = new Date(y, +m[2] - 1, +m[1]);
    return dt.getFullYear() === y && dt.getMonth() === +m[2] - 1 && dt.getDate() === +m[1] ? isoOf(y, +m[2] - 1, +m[1]) : null;
  }
  let dpOpen = null;
  function closeDp() { if (dpOpen) { dpOpen.el.remove(); document.removeEventListener('mousedown', dpOut, true); dpOpen = null; } }
  function dpOut(e) { if (dpOpen && !dpOpen.el.contains(e.target) && !dpOpen.box.contains(e.target)) closeDp(); }
  function openDp(box, src, txt) {
    if (dpOpen && dpOpen.src === src) { closeDp(); return; }
    closeDp(); if (src.disabled || src.readOnly) return;
    const cur = VAL.get.call(src); const base = isoOk(cur) ? new Date(`${cur}T12:00`) : new Date(DB && DB.TODAY ? DB.TODAY : Date.now());
    // Seçilebilir yıllar: mevcut yılın 25 yıl öncesinden 5 yıl sonrasına (her yıl kendiliğinden kayar)
    const Y0 = (DB && DB.TODAY ? new Date(DB.TODAY) : new Date()).getFullYear(); const yMin = Y0 - 75, yMax = Y0 + 15;
    let y = Math.min(yMax, Math.max(yMin, base.getFullYear())), mo = base.getMonth();
    const el = document.createElement('div'); el.className = 'trdp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Tarih seç');
    const min = src.min || '', max = src.max || ''; const today = DB && DB.iso ? DB.iso(DB.TODAY) : isoOf(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
    const draw = () => {
      const first = new Date(y, mo, 1); const off = (first.getDay() + 6) % 7; const days = new Date(y, mo + 1, 0).getDate(); const sel = VAL.get.call(src);
      let cells = ''; for (let i = 0; i < off; i++) cells += '<span></span>';
      for (let d = 1; d <= days; d++) { const iso = isoOf(y, mo, d); const dis = (min && iso < min) || (max && iso > max); const wk = (off + d - 1) % 7 >= 5; cells += `<button type="button" data-d="${iso}" class="${iso === sel ? 'on' : ''} ${iso === today ? 'today' : ''} ${wk ? 'wk' : ''}" ${dis ? 'disabled' : ''}>${d}</button>`; }
      el.innerHTML = `<div class="trdp-h"><button type="button" class="icon-btn sm" data-n="-1" aria-label="Önceki ay">${icon('chevRight', 'sm')}</button><select data-m aria-label="Ay">${AYLAR.map((a, i) => `<option value="${i}" ${i === mo ? 'selected' : ''}>${a}</option>`).join('')}</select><select data-y aria-label="Yıl">${Array.from({ length: yMax - yMin + 1 }, (_, i) => yMax - i).map((v) => `<option ${v === y ? 'selected' : ''}>${v}</option>`).join('')}</select><button type="button" class="icon-btn sm" data-n="1" aria-label="Sonraki ay">${icon('chevRight', 'sm')}</button></div><div class="trdp-g">${GUNK.map((g, i) => `<b class="${i >= 5 ? 'wk' : ''}">${g}</b>`).join('')}${cells}</div><div class="trdp-f"><button type="button" class="btn btn-sm btn-ghost" data-today>Bugün</button><button type="button" class="btn btn-sm btn-ghost" data-clear>Temizle</button></div>`;
    };
    draw();
    el.addEventListener('mousedown', (e) => { if (!e.target.closest('select')) e.preventDefault(); });
    el.addEventListener('click', (e) => {
      const n = e.target.closest('[data-n]'); if (n) { mo += +n.dataset.n; if (mo < 0) { mo = 11; y--; } if (mo > 11) { mo = 0; y++; } if (y < yMin) { y = yMin; mo = 0; } if (y > yMax) { y = yMax; mo = 11; } draw(); return; }
      const b = e.target.closest('[data-d]'); if (b && !b.disabled) { setV(src, txt, b.dataset.d); closeDp(); txt.focus(); return; }
      if (e.target.closest('[data-today]')) { setV(src, txt, today); closeDp(); return; }
      if (e.target.closest('[data-clear]')) { setV(src, txt, ''); closeDp(); }
    });
    el.addEventListener('change', (e) => { if (e.target.matches('[data-m]')) mo = +e.target.value; if (e.target.matches('[data-y]')) y = +e.target.value; draw(); });
    document.body.appendChild(el);
    const r = txt.getBoundingClientRect(); const h = el.offsetHeight, w = el.offsetWidth;
    let top = r.bottom + 4; if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 4);
    el.style.top = `${top}px`; el.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`;
    dpOpen = { el, src, box }; setTimeout(() => document.addEventListener('mousedown', dpOut, true), 0);
  }
  function setV(src, txt, iso) {
    if (VAL.get.call(src) === iso) { txt.value = toTr(iso); return; }
    VAL.set.call(src, iso); txt.value = toTr(iso); txt.classList.remove('invalid'); src.classList.remove('invalid');
    src.dispatchEvent(new Event('input', { bubbles: true })); src.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function enhanceDate(src) {
    if (src.dataset.trd || !src.parentNode) return; src.dataset.trd = '1';
    const box = document.createElement('span'); box.className = 'trd';
    src.parentNode.insertBefore(box, src); box.appendChild(src);
    const txt = document.createElement('input'); txt.type = 'text'; txt.className = `${String(src.className).replace(/\binvalid\b/, '')} trd-txt`; txt.placeholder = 'GG.AA.YYYY'; txt.inputMode = 'numeric'; txt.autocomplete = 'off'; txt.maxLength = 10;
    txt.disabled = src.disabled; txt.readOnly = src.readOnly; txt.value = toTr(VAL.get.call(src)); if (src.getAttribute('aria-label')) txt.setAttribute('aria-label', src.getAttribute('aria-label'));
    if (src.style.cssText) txt.style.cssText = src.style.cssText;
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'trd-btn'; btn.tabIndex = -1; btn.setAttribute('aria-label', 'Takvimi aç'); btn.innerHTML = icon('calendar', 'sm'); btn.disabled = src.disabled;
    src.classList.add('trd-src'); src.tabIndex = -1; src.setAttribute('aria-hidden', 'true');
    box.append(txt, btn);
    // Kod alanın değerini değiştirirse (ör. program tarihleri) görünen metin de güncellenir
    Object.defineProperty(src, 'value', { configurable: true, get() { return VAL.get.call(this); }, set(v) { VAL.set.call(this, v); txt.value = toTr(VAL.get.call(this)); } });
    new MutationObserver(() => { txt.classList.toggle('invalid', src.classList.contains('invalid')); txt.disabled = btn.disabled = src.disabled; txt.readOnly = src.readOnly; }).observe(src, { attributes: true, attributeFilter: ['class', 'disabled', 'readonly'] });
    src.addEventListener('focus', () => txt.focus()); // etiket tıklaması gizli alana gider
    btn.addEventListener('click', () => openDp(box, src, txt));
    txt.addEventListener('click', () => { if (!dpOpen) openDp(box, src, txt); });
    txt.addEventListener('input', (e) => {
      e.stopPropagation();
      let v = txt.value.replace(/[^\d.]/g, '');
      if (/^\d{3}$/.test(v)) v = `${v.slice(0, 2)}.${v.slice(2)}`; else if (/^\d{2}\.\d{3}$/.test(v)) v = `${v.slice(0, 5)}.${v.slice(5)}`; else if (/^\d{8}$/.test(v)) v = `${v.slice(0, 2)}.${v.slice(2, 4)}.${v.slice(4)}`;
      if (v !== txt.value) txt.value = v;
      const iso = /[./\-\s]\d{4}$/.test(v) ? parseTr(v) : null; if (iso) { if ((src.min && iso < src.min) || (src.max && iso > src.max)) { txt.classList.add('invalid'); return; } setV(src, txt, iso); } else if (!v) setV(src, txt, '');
    });
    txt.addEventListener('change', (e) => e.stopPropagation());
    txt.addEventListener('blur', () => { const iso = parseTr(txt.value); if (txt.value && !iso) txt.classList.add('invalid'); else if (iso) { if ((src.min && iso < src.min) || (src.max && iso > src.max)) { txt.classList.add('invalid'); return; } setV(src, txt, iso); } });
    txt.addEventListener('keydown', (e) => { if (e.key === 'Escape' && dpOpen) { e.stopPropagation(); closeDp(); } if (e.key === 'ArrowDown' && e.altKey) { e.preventDefault(); openDp(box, src, txt); } });
  }
  const dateScan = (root) => { if (root && root.querySelectorAll) root.querySelectorAll('input[type=date]:not([data-trd])').forEach(enhanceDate); };
  const dateObs = new MutationObserver((ms) => { ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType !== 1) return; if (n.matches && n.matches('input[type=date]')) enhanceDate(n); else dateScan(n); })); if (dpOpen && !dpOpen.src.isConnected) closeDp(); });
  const startDate = () => { dateScan(document.body); dateObs.observe(document.body, { childList: true, subtree: true }); };
  if (document.body) startDate(); else document.addEventListener('DOMContentLoaded', startDate);
  window.addEventListener('resize', () => closeDp()); document.addEventListener('scroll', (e) => { if (dpOpen && !dpOpen.el.contains(e.target)) closeDp(); }, true);

  window.UI = { icon, esc, copyText, countdown, capsLabel, fmtDate, fmtNum, fmtInt, fmtMoney, fmtCompact, relDate, daysBetween, norm, initials, tone, badge, toast, modal, drawer, confirmBox, dropdown, closeDropdown, vbar, hbar, donut, line, renderMap, exportCSV, exportXLSX: exportCSV, readXlsxRows, fieldId, toCSV, download, parseCSV, readFile, cellText, Grid, filterRows, combo, mailAc, edgeScroll, tour, tourActive: () => !!activeTour, SER, layers: stack, toTrDate: toTr, parseTrDate: parseTr };
})();
