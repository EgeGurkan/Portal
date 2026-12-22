/* =========================================================
   Şube afet ve hava durumu takibi
   - Deprem: Kandilli (KOERI), AFAD (api.orhanaydogdu.com.tr), EMSC, USGS
     (hepsi tarayıcıdan anahtarsız ve CORS destekli erişilebilir)
   - Hava: Open-Meteo günlük tahmin (bugün + 7 gün), 81 il ve şubesi olan tüm ilçeler
     Model seçimi: Otomatik (En İyi Eşleşme), ECMWF, NOAA GFS, DWD ICON, MET Norway
   Sonuçlar tarayıcıda önbelleklenir (hava 60 dk, deprem 10 dk).
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, fmtDate, fmtInt, fmtNum, toast } = UI;
  const LS = DB.LS;
  const TODAY = DB.iso(DB.TODAY);
  const AFET = window.AFET = {};

  /* ---------------- Ayarlar (eşikler) ---------------- */
  const CFG = {
    yagisTurunc: 20,   // mm/gün: kuvvetli yağış (turuncu)
    yagisKirmizi: 50,  // mm/gün: çok kuvvetli yağış (kırmızı)
    depremMin: 3.5,    // uyarı üretilecek en küçük büyüklük
    depremGun: 7,      // geriye dönük gün
    hwTtl: 60 * 60e3, eqTtl: 10 * 60e3,
  };
  AFET.CFG = CFG;
  // Büyüklüğe göre şube etki yarıçapı (km)
  const etkiKm = (m) => (m >= 6 ? 250 : m >= 5 ? 120 : m >= 4 ? 60 : 30);

  /* ---------------- Konumlar: 81 il + şubesi olan ilçeler ---------------- */
  const key = (il, ilce) => `${il}|${ilce}`;
  let POINTS = null;
  function points() {
    if (POINTS) return POINTS;
    const map = new Map();
    DB.LOC.forEach((L0) => L0.ilceler.forEach((d, i) => { const ilce = DB.trUpper(d.ad); map.set(key(L0.il, ilce), { id: key(L0.il, ilce), il: L0.il, ilT: L0.ilT, ilce, ilceT: d.ad, merkez: i === 0, lat: d.lat, lng: d.lng, subeler: [] }); }));
    DB.subeler.filter((s) => s.aktif !== false).forEach((s) => {
      let p = map.get(key(s.il, s.ilce));
      if (!p) { const L0 = DB.LOC.find((l) => l.il === s.il); if (L0) p = map.get(key(L0.il, DB.trUpper(L0.ilceler[0].ad))); }
      if (p) p.subeler.push(s);
    });
    POINTS = [...map.values()].filter((p) => p.subeler.length || p.merkez);
    return POINTS;
  }
  AFET.points = points;
  AFET.reset = () => { POINTS = null; };

  /* ---------------- Yardımcılar ---------------- */
  const R = 6371;
  function km(a, b, c, d) { const r = Math.PI / 180; const x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
  const WMO = {
    0: ['☀️', 'Açık'], 1: ['🌤️', 'Az bulutlu'], 2: ['⛅', 'Parçalı bulutlu'], 3: ['☁️', 'Kapalı'], 45: ['🌫️', 'Sis'], 48: ['🌫️', 'Kırağılı sis'],
    51: ['🌦️', 'Hafif çisenti'], 53: ['🌦️', 'Çisenti'], 55: ['🌦️', 'Yoğun çisenti'], 56: ['🌧️', 'Donan çisenti'], 57: ['🌧️', 'Donan çisenti'],
    61: ['🌧️', 'Hafif yağmur'], 63: ['🌧️', 'Yağmur'], 65: ['🌧️', 'Kuvvetli yağmur'], 66: ['🌧️', 'Donan yağmur'], 67: ['🌧️', 'Kuvvetli donan yağmur'],
    71: ['🌨️', 'Hafif kar'], 73: ['🌨️', 'Kar'], 75: ['❄️', 'Yoğun kar'], 77: ['🌨️', 'Kar taneleri'],
    80: ['🌦️', 'Sağanak'], 81: ['🌧️', 'Kuvvetli sağanak'], 82: ['⛈️', 'Şiddetli sağanak'], 85: ['🌨️', 'Kar sağanağı'], 86: ['❄️', 'Yoğun kar sağanağı'],
    95: ['⛈️', 'Gök gürültülü fırtına'], 96: ['⛈️', 'Dolu ile fırtına'], 99: ['⛈️', 'Şiddetli dolulu fırtına'],
  };
  const wmo = (c) => WMO[c] || ['·', 'Bilinmiyor'];
  const GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const dayLbl = (iso, i) => (i === 0 ? 'Bugün' : i === 1 ? 'Yarın' : `${GUN[new Date(iso + 'T12:00').getDay()]} ${iso.slice(8, 10)}`);
  // Günlük yağış riski: 0 yok, 1 kuvvetli (turuncu), 2 çok kuvvetli (kırmızı)
  function rainRisk(sum, code, prob) {
    sum = Number(sum) || 0;
    const storm = [95, 96, 99].includes(code); const heavy = [65, 67, 81, 82].includes(code);
    if (sum >= CFG.yagisKirmizi || (storm && sum >= CFG.yagisTurunc) || (code === 82 && sum >= 30)) return 2;
    if ((sum >= CFG.yagisTurunc || (heavy && sum >= 10) || (storm && sum >= 5)) && (prob == null || prob >= 40)) return 1;
    return 0;
  }
  const RISK = [{ cls: 'success', t: 'Normal' }, { cls: 'warning', t: 'Kuvvetli yağış' }, { cls: 'danger', t: 'Çok kuvvetli yağış' }];
  const HEX = ['#1baf7a', '#eda100', '#e34948'];

  const YOGUN = 'hava durumu servisi şu anda yoğun, birkaç dakika sonra yeniden denenecek';
  async function getJSON(url, ms = 20000) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
    try { const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' }); if (r.status === 429) throw new Error(YOGUN); if (!r.ok) throw new Error(`HTTP ${r.status}`); return await r.json(); } finally { clearTimeout(t); }
  }

  /* ---------------- Hava durumu (Open-Meteo · çoklu model) ---------------- */
  const WX_MODELS = [
    ['auto', 'Otomatik', 'Open-Meteo'],
    ['ecmwf_ifs025', 'ECMWF', 'ECMWF (Avrupa)'],
    ['gfs_seamless', 'NOAA GFS', 'NOAA GFS (ABD)'],
    ['icon_seamless', 'DWD ICON', 'DWD ICON (Almanya)'],
    ['metno_seamless', 'MET Norway', 'MET Norway (Yr)'],
  ];
  const EQ_SRCS = ['Tümü', 'Kandilli', 'AFAD', 'EMSC', 'USGS'];
  const wxModelId = () => { const m = LS.get('afet.wxModel', 'auto'); return WX_MODELS.some((x) => x[0] === m) ? m : 'auto'; };
  const wxModelMeta = (id) => WX_MODELS.find((x) => x[0] === id) || WX_MODELS[0];

  let WX = LS.get('afet.wx', null);
  let WX_DUR = 0; // servis "yoğun" (429) derse 5 dakika yeniden istek atılmaz
  async function fetchWeather(force) {
    const model = wxModelId(); if (Date.now() < WX_DUR && !(WX && WX.model === model && WX.days && WX.days[0] === TODAY)) throw new Error(YOGUN); if (Date.now() < WX_DUR) return WX;
    if (!force && WX && WX.model === model && Date.now() - WX.ts < (WX.eksik > 0 ? Math.min(CFG.hwTtl, 10 * 60e3) : CFG.hwTtl) && WX.days && WX.days[0] === TODAY) return WX;
    const P = points(); const data = {}; let days = null; const errs = [];
    const chunks = []; for (let i = 0; i < P.length; i += 90) chunks.push(P.slice(i, i + 90));
    const mParam = model && model !== 'auto' ? `&models=${encodeURIComponent(model)}` : '';
    await Promise.all(chunks.map(async (ch) => {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${ch.map((p) => p.lat.toFixed(3)).join(',')}&longitude=${ch.map((p) => p.lng.toFixed(3)).join(',')}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_gusts_10m_max&current=temperature_2m,weather_code&timezone=Europe%2FIstanbul&forecast_days=8${mParam}`;
      try {
        let j = await getJSON(u); if (!Array.isArray(j)) j = [j];
        j.forEach((r, i) => {
          const p = ch[i]; if (!p || !r || !r.daily) return; days = days || r.daily.time;
          const n = (r.daily.time || []).length;
          const numArr = (a, fn) => (Array.isArray(a) ? a.map((v) => (v == null ? 0 : fn(v))) : new Array(n).fill(0));
          data[p.id] = {
            now: r.current && r.current.temperature_2m != null ? [Math.round(r.current.temperature_2m), r.current.weather_code] : null,
            c: Array.isArray(r.daily.weather_code) ? r.daily.weather_code : new Array(n).fill(0),
            mx: numArr(r.daily.temperature_2m_max, Math.round),
            mn: numArr(r.daily.temperature_2m_min, Math.round),
            p: numArr(r.daily.precipitation_sum, (v) => +(+v || 0).toFixed(1)),
            pp: Array.isArray(r.daily.precipitation_probability_max) ? r.daily.precipitation_probability_max : null,
            g: numArr(r.daily.wind_gusts_10m_max, Math.round),
          };
        });
      } catch (e) { errs.push(e.message); if (e.message === YOGUN) WX_DUR = Date.now() + 5 * 60e3; }
    }));
    if (!days) throw new Error(errs[0] || 'Hava durumu alınamadı');
    WX = { ts: Date.now(), model, days, data, eksik: P.length - Object.keys(data).length };
    if (!LS.trySet('afet.wx', WX)) LS.del('afet.wx');
    return WX;
  }

  /* ---------------- Depremler (Kandilli + AFAD + EMSC + USGS) ---------------- */
  let EQ = LS.get('afet.eq', null);
  if (EQ && Array.isArray(EQ.src) && EQ.src.some((x) => !EQ_SRCS.includes(x))) EQ = null; // kaldırılan kaynağın eski kaydı kullanılmaz
  function nearestPlace(lat, lng, fallback) {
    let near = null; points().forEach((pt) => { const d = km(lat, lng, pt.lat, pt.lng); if (!near || d < near.d) near = { pt, d }; });
    return near && near.d < 60 ? `${near.pt.ilceT === 'Merkez' ? near.pt.ilT : `${near.pt.ilceT} (${near.pt.ilT})`} çevresi${near.d < 8 ? '' : ` (${Math.round(near.d)} km)`}` : DB.trTitle(String(fallback || ''));
  }
  async function fetchQuakes(force) {
    if (!force && EQ && Array.isArray(EQ.raw) && Date.now() - EQ.ts < CFG.eqTtl) return EQ;
    const since = new Date(Date.now() - CFG.depremGun * 864e5).toISOString().slice(0, 19);
    const raw = []; const src = [];
    const [k, af, e, us] = await Promise.allSettled([
      getJSON('https://api.orhanaydogdu.com.tr/deprem/kandilli/live?limit=500'),
      getJSON('https://api.orhanaydogdu.com.tr/deprem/afad/live?limit=500'),
      getJSON(`https://www.seismicportal.eu/fdsnws/event/1/query?format=json&limit=600&minlat=35&maxlat=43&minlon=25&maxlon=45.5&minmag=2.5&orderby=time&starttime=${since}`),
      getJSON(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&limit=300&minlatitude=35&maxlatitude=43&minlongitude=25&maxlongitude=45.5&minmagnitude=2.5&orderby=time&starttime=${since}`),
    ]);
    if (k.status === 'fulfilled' && k.value && Array.isArray(k.value.result)) {
      src.push('Kandilli');
      k.value.result.forEach((q) => { const c = q.geojson && q.geojson.coordinates; if (!c) return; raw.push({ id: 'k' + q.earthquake_id, kaynak: 'Kandilli', yer: q.title, mag: +q.mag, derinlik: +q.depth, lat: +c[1], lng: +c[0], t: new Date(String(q.date_time).replace(' ', 'T') + '+03:00').getTime() }); });
    }
    if (af.status === 'fulfilled' && af.value && Array.isArray(af.value.result)) {
      src.push('AFAD');
      af.value.result.forEach((q) => { const c = q.geojson && q.geojson.coordinates; if (!c) return; raw.push({ id: 'a' + q.earthquake_id, kaynak: 'AFAD', yer: q.title, mag: +q.mag, derinlik: +q.depth, lat: +c[1], lng: +c[0], t: new Date(String(q.date_time).replace(' ', 'T') + '+03:00').getTime() }); });
    }
    if (e.status === 'fulfilled' && e.value && Array.isArray(e.value.features)) {
      src.push('EMSC');
      e.value.features.forEach((f) => {
        const p = f.properties || {};
        raw.push({ id: 'e' + (p.unid || f.id), kaynak: 'EMSC', yer: nearestPlace(+p.lat, +p.lon, p.flynn_region), mag: +p.mag, derinlik: +p.depth, lat: +p.lat, lng: +p.lon, t: new Date(p.time).getTime() });
      });
    }
    if (us.status === 'fulfilled' && us.value && Array.isArray(us.value.features)) {
      src.push('USGS');
      us.value.features.forEach((f) => {
        const p = f.properties || {}; const c = f.geometry && f.geometry.coordinates; if (!c) return;
        raw.push({ id: 'u' + f.id, kaynak: 'USGS', yer: nearestPlace(+c[1], +c[0], p.place), mag: +p.mag, derinlik: +c[2] || 0, lat: +c[1], lng: +c[0], t: Number(p.time) });
      });
    }
    if (!src.length) throw new Error('Deprem verisi alınamadı');
    const min = Date.now() - CFG.depremGun * 864e5;
    const valid = raw.filter((q) => q.t >= min && Number.isFinite(q.mag));
    // Tümü görünümü ve uyarılar için tekilleştirilmiş liste (öncelik: Kandilli > AFAD > EMSC > USGS)
    const prio = { Kandilli: 1, AFAD: 2, EMSC: 3, USGS: 4 };
    const list = [];
    valid.slice().sort((a, b) => (prio[a.kaynak] || 9) - (prio[b.kaynak] || 9) || b.t - a.t).forEach((q) => {
      if (list.some((x) => Math.abs(x.t - q.t) < 90e3 && km(x.lat, x.lng, q.lat, q.lng) < 40)) return;
      list.push(q);
    });
    list.sort((a, b) => b.t - a.t);
    valid.sort((a, b) => b.t - a.t);
    EQ = { ts: Date.now(), src, list, raw: valid };
    if (!LS.trySet('afet.eq', EQ)) { EQ = { ts: Date.now(), src, list, raw: valid.slice(0, 600) }; if (!LS.trySet('afet.eq', EQ)) LS.del('afet.eq'); }
    return EQ;
  }

  /* ---------------- Uyarı üretimi ---------------- */
  function quakeAlerts() {
    if (!EQ) return [];
    const P = points();
    return EQ.list.filter((q) => q.mag >= CFG.depremMin).map((q) => {
      const r = etkiKm(q.mag); const yakın = [];
      P.forEach((p) => { const d = km(q.lat, q.lng, p.lat, p.lng); if (d <= r) p.subeler.forEach((s) => yakın.push({ s, d })); });
      if (!yakın.length) return null;
      yakın.sort((a, b) => a.d - b.d);
      const saat = (Date.now() - q.t) / 36e5;
      const sev = q.mag >= 5 || (q.mag >= 4.5 && yakın[0].d < 30) ? 2 : 1;
      return { q, subeler: yakın, sev, yeni: saat < 24, saat };
    }).filter(Boolean);
  }
  function rainAlerts() {
    if (!WX) return [];
    const byIl = new Map();
    points().forEach((p) => {
      const w = WX.data[p.id]; if (!w || !p.subeler.length) return;
      const gunler = w.p.map((v, i) => ({ i, d: WX.days[i], mm: v, pp: w.pp ? w.pp[i] : null, c: w.c[i], r: rainRisk(v, w.c[i], w.pp ? w.pp[i] : null) })).filter((x) => x.r > 0);
      if (!gunler.length) return;
      const a = byIl.get(p.il) || { il: p.il, ilT: p.ilT, yerler: [], sev: 0, ilkGun: 99, maxMm: 0 };
      a.yerler.push({ p, gunler }); a.sev = Math.max(a.sev, ...gunler.map((g) => g.r)); a.ilkGun = Math.min(a.ilkGun, gunler[0].i); a.maxMm = Math.max(a.maxMm, ...gunler.map((g) => g.mm));
      byIl.set(p.il, a);
    });
    return [...byIl.values()].map((a) => ({ ...a, subeSayisi: a.yerler.reduce((s, y) => s + y.p.subeler.length, 0) })).sort((a, b) => b.sev - a.sev || a.ilkGun - b.ilkGun || b.maxMm - a.maxMm);
  }
  AFET.quakeAlerts = quakeAlerts; AFET.rainAlerts = rainAlerts;
  // Bildirim merkezi için (önbellekteki veriden, eşzamanlı)
  AFET.notifications = () => {
    if (LS.get('auto', {}).afet === false) return [];
    const out = [];
    quakeAlerts().filter((a) => a.yeni).slice(0, 4).forEach((a) => out.push({ id: 'eq-' + a.q.id, tone: a.sev === 2 ? 'danger' : 'warning', ic: 'alert', text: `<b>M${fmtNum(a.q.mag, 1)}</b> deprem: ${esc(a.q.yer)} · ${a.subeler.length} şube etki alanında`, sub: `En yakın: ${esc(a.subeler[0].s.ad)} (${Math.round(a.subeler[0].d)} km) · ${relTime(a.q.t)}`, route: '#/?afet=deprem', d: TODAY }));
    rainAlerts().filter((a) => a.ilkGun <= 1).slice(0, 4).forEach((a) => out.push({ id: `rn-${a.il}-${WX.days[a.ilkGun]}`, tone: a.sev === 2 ? 'danger' : 'warning', ic: 'umbrella', text: `<b>${esc(a.ilT)}</b>: ${a.ilkGun === 0 ? 'bugün' : 'yarın'} ${RISK[a.sev].t.toLocaleLowerCase('tr-TR')} bekleniyor`, sub: `${a.subeSayisi} şube · en fazla ${fmtNum(a.maxMm, 0)} mm`, route: '#/?afet=yagis', d: TODAY }));
    return out;
  };
  function relTime(t) { const m = Math.round((Date.now() - t) / 6e4); if (m < 60) return `${Math.max(1, m)} dk önce`; const h = Math.round(m / 60); if (h < 24) return `${h} saat önce`; return `${Math.round(h / 24)} gün önce`; }

  /* ---------------- Yenileme ---------------- */
  let busy = null; const subs = new Set();
  AFET.onChange = (fn) => { subs.add(fn); return () => subs.delete(fn); };
  AFET.refresh = (force) => {
    if (busy) return busy;
    busy = Promise.allSettled([fetchWeather(force), fetchQuakes(force)]).then((r) => {
      busy = null; const err = r.filter((x) => x.status === 'rejected').map((x) => x.reason && x.reason.message);
      subs.forEach((fn) => { try { fn(err); } catch (e) { console.error(e); } });
      APP.refreshNav && APP.refreshNav();
      return err;
    });
    return busy;
  };
  AFET.state = () => ({ WX, EQ });
  // Uygulama açıkken 30 dakikada bir arka planda güncelle
  setInterval(() => { if (LS.get('auto', {}).afet !== false && document.visibilityState === 'visible') AFET.refresh(); }, 30 * 60e3);

  /* ---------------- Ana sayfa kartı ---------------- */
  AFET.renderCard = (host, { tab } = {}) => {
    let cur = tab || LS.get('afet.tab', 'uyari'); let q = '';
    let eqSrc = 'Tümü';
    let big = LS.get('afet.big', false); const page = {}; const fit = {}; let lastAuto = false; let lastErrs;
    // Kart elle boyutlandırıldıysa satır sayısı kartın yüksekliğine göre belirlenir (küçük ekranda yükseklik serbesttir)
    const isAuto = () => !!host.closest('.hw.sized') && !matchMedia('(max-width: 1000px)').matches;
    host.innerHTML = `<div class="card afet-card" id="afet"><div class="card-head"><h3>${icon('shield')} Şube Risk Takibi · Afet ve Hava Durumu</h3><div class="actions"><span class="muted afet-ts" data-ts></span><button class="btn btn-sm" data-ref title="Verileri yenile">${icon('refresh', 'sm')}Yenile</button></div></div>
      <div class="card-body"><div class="afet-top" data-kpi></div>
      <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px;margin:14px 0 12px"><div class="seg" data-tabs>${[['uyari', 'Uyarılar'], ['deprem', 'Afetler'], ['hava', 'Hava Durumu'], ['harita', 'Harita']].map(([v, l]) => `<label><input type="radio" name="afetTab" value="${v}" ${cur === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div><div class="input-icon afet-q" data-qwrap>${icon('search', 'sm')}<input class="input" data-q placeholder="İl veya ilçe ara…" aria-label="İl veya ilçe ara"></div></div>
      <div class="afet-srcbar" data-srcbar style="display:none"></div>
      <div data-body><div class="skeleton" style="height:120px"></div></div>
      <p class="muted afet-src" data-srcfoot></p></div></div>`;
    const body = host.querySelector('[data-body]');
    const srcBar = host.querySelector('[data-srcbar]');
    const srcFoot = host.querySelector('[data-srcfoot]');
    const draw = (errs) => {
      if (!host.isConnected) return;
      lastErrs = errs; const auto = isAuto(); lastAuto = auto; const cb = host.querySelector('.card-body');
      const qa = quakeAlerts(); const ra = rainAlerts();
      const yagisSube = ra.reduce((s, a) => s + a.subeSayisi, 0); const depSube = new Set(qa.flatMap((a) => a.subeler.map((x) => x.s.kod))).size;
      const wm = wxModelMeta(wxModelId());
      host.querySelector('[data-ts]').textContent = WX || EQ ? `Güncelleme: ${new Date(Math.max(WX ? WX.ts : 0, EQ ? EQ.ts : 0)).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}` : '';
      host.querySelector('[data-kpi]').innerHTML = [
        ['alert', qa.length ? 'danger' : 'success', 'Deprem Uyarısı', fmtInt(qa.length), `${depSube} şube etki alanında`],
        ['umbrella', ra.some((a) => a.sev === 2) ? 'danger' : ra.length ? 'warning' : 'success', 'Yağış Uyarılı İl', fmtInt(ra.length), `${yagisSube} şube · 8 günlük tahmin`],
        ['building', '', 'İzlenen Konum', fmtInt(points().length), `81 il · ${fmtInt(points().reduce((s, p) => s + p.subeler.length, 0))} şube/birim`],
        ['pin', '', 'Son 7 Gün Afet', EQ ? fmtInt(EQ.list.length) : '—', EQ ? `${EQ.src.join(' + ')} · M2,5+` : 'veri yok'],
      ].map(([ic, tone, l, v, f]) => `<div class="afet-kpi"><span class="kpi-icon ${tone}">${icon(ic, 'sm')}</span><div><small>${l}</small><b class="num">${v}</b><small>${f}</small></div></div>`).join('');
      host.querySelector('[data-qwrap]').style.display = cur === 'hava' || cur === 'deprem' ? '' : 'none';
      const eqNames = EQ && EQ.src && EQ.src.length ? EQ.src.join(', ') : 'Kandilli, AFAD, EMSC, USGS';
      srcFoot.textContent = `Kaynak: Deprem ${eqNames}, Hava Tahmini ${wm[2]}. Yağış eşikleri: ${CFG.yagisTurunc} mm/gün kuvvetli, ${CFG.yagisKirmizi} mm/gün çok kuvvetli. Deprem uyarısı M${fmtNum(CFG.depremMin, 1)} ve üzeri, son ${CFG.depremGun} gün.`;
      // Kaynak / model seçim çubuğu
      if (cur === 'deprem') {
        srcBar.style.display = 'flex';
        srcBar.innerHTML = `<span class="afet-srclbl">Deprem Kaynağı:</span>${EQ_SRCS.map((s) => `<button type="button" class="chip ${eqSrc === s ? 'on' : ''}" data-eqsrc="${esc(s)}">${esc(s)}</button>`).join('')}`;
      } else if (cur === 'hava') {
        srcBar.style.display = 'flex';
        srcBar.innerHTML = `<span class="afet-srclbl">Hava Modeli:</span>${WX_MODELS.map(([id, l]) => `<button type="button" class="chip ${wxModelId() === id ? 'on' : ''}" data-wxm="${esc(id)}">${esc(l)}</button>`).join('')}`;
      } else {
        srcBar.style.display = 'none';
      }
      const errHtml = errs && errs.length ? `<div class="notice warning" style="margin-bottom:12px">${icon('info', 'sm')}<span>Bazı veriler alınamadı (${esc(errs.join(', '))}).${errs.includes(YOGUN) ? '' : " İnternet bağlantısını kontrol edip Yenile'ye basın."}${WX || EQ ? ' Son kaydedilen veriler gösteriliyor.' : ''}</span></div>` : '';
      if (cur !== 'harita') {
        if (cur === 'uyari' && !WX && !EQ) { body.innerHTML = errHtml + '<p class="muted" style="margin:0">Veriler yükleniyor…</p>'; return; }
        if (cur === 'deprem' && !EQ) { body.innerHTML = errHtml + '<p class="muted" style="margin:0">Deprem verisi yok.</p>'; return; }
        if (cur === 'hava' && !WX) { body.innerHTML = errHtml + '<p class="muted" style="margin:0">Hava durumu verisi yok.</p>'; return; }
        const all = cur === 'uyari' ? uyariItems(qa, ra) : cur === 'deprem' ? depremRows(q, eqSrc) : havaRows(q);
        if (cur === 'uyari' && !all.length) { body.innerHTML = errHtml + uyariEmpty(); return; }
        const contentOf = (rows) => (cur === 'uyari' ? `<ul class="list-plain afet-list">${rows.join('')}</ul>` : cur === 'deprem' ? depremTable(rows) : havaTable(rows));
        const unit = { uyari: 'uyarı', deprem: 'afet', hava: 'il' }[cur];
        let size = big ? 10 : 5;
        if (auto) {
          // İlk satırlar ölçülür: kart gövdesinde kalan boşluğa kaç satır sığıyorsa o kadar gösterilir (en az 2)
          const probe = all.slice(0, 60); body.innerHTML = errHtml + contentOf(probe) + pagerHtml(1, 9, all.length, 5, unit, true);
          const hs = [...body.querySelectorAll({ uyari: '.afet-list > li', deprem: '.mini tbody tr', hava: 'tr.wx-il' }[cur])].slice(0, probe.length).map((r) => r.getBoundingClientRect().height);
          const last = cb.lastElementChild.getBoundingClientRect().bottom - cb.getBoundingClientRect().top + cb.scrollTop + parseFloat(getComputedStyle(cb).paddingBottom);
          const room = cb.clientHeight - (last - hs.reduce((a, x) => a + x, 0));
          let n = 0, sum = 0; while (n < hs.length && sum + hs[n] <= room) sum += hs[n++];
          size = Math.max(2, n);
          if (fit[cur] && fit[cur] !== size) page[cur] = Math.floor((((page[cur] || 1) - 1) * fit[cur]) / size) + 1;
          fit[cur] = size;
        } else if (fit[cur]) { fit[cur] = 0; page[cur] = 1; }
        const pages = Math.max(1, Math.ceil(all.length / size)); page[cur] = Math.min(Math.max(1, page[cur] || 1), pages);
        const slice = all.slice((page[cur] - 1) * size, page[cur] * size);
        body.innerHTML = errHtml + contentOf(slice) + pagerHtml(page[cur], pages, all.length, size, unit, auto);
        return;
      }
      { body.innerHTML = errHtml + '<div class="map-wrap afet-map" data-map></div><div class="legend" style="margin-top:8px"><span><i style="background:#1baf7a"></i>Normal</span><span><i style="background:#eda100"></i>Kuvvetli yağış</span><span><i style="background:#e34948"></i>Çok kuvvetli yağış</span><span><i style="background:#6250d6"></i>Deprem (son 7 gün, M3,5+)</span></div>'; 
        const mp = body.querySelector('[data-map]');
        if (auto) { const last = cb.lastElementChild.getBoundingClientRect().bottom - cb.getBoundingClientRect().top + cb.scrollTop + parseFloat(getComputedStyle(cb).paddingBottom); mp.style.height = `${Math.max(180, Math.floor(mp.offsetHeight + cb.clientHeight - last))}px`; }
        drawMap(mp); }
    };
    host.querySelector('[data-tabs]').addEventListener('change', (e) => { cur = e.target.value; LS.set('afet.tab', cur); draw(); });
    host.querySelector('[data-q]').addEventListener('input', (e) => { q = e.target.value; page.deprem = 1; page.hava = 1; draw(); });
    srcBar.addEventListener('click', (e) => {
      const es = e.target.closest('[data-eqsrc]');
      if (es) { eqSrc = es.dataset.eqsrc; page.deprem = 1; draw(); return; }
      const wm = e.target.closest('[data-wxm]');
      if (wm) {
        const next = wm.dataset.wxm;
        if (next === wxModelId()) return;
        LS.set('afet.wxModel', next);
        body.innerHTML = '<div class="skeleton" style="height:120px"></div>';
        fetchWeather(true).then(() => { draw(); toast(`Hava tahmini modeli: ${wxModelMeta(next)[2]}`); }).catch((err) => draw([err.message]));
      }
    });
    host.querySelector('[data-ref]').onclick = () => { body.innerHTML = '<div class="skeleton" style="height:120px"></div>'; AFET.refresh(true).then((err) => { if (!err.length) toast('Deprem ve Hava Durumu verileri güncellendi.'); }); };
    body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-al]'); if (b) { const a = ACTS[+b.dataset.al]; if (a) openTalep(a); return; }
      const pg = e.target.closest('[data-pg]'); if (pg) { page[cur] = +pg.dataset.pg; draw(); return; }
      if (e.target.closest('[data-big]')) { big = !big; LS.set('afet.big', big); page[cur] = 1; draw(); return; }
      const t = e.target.closest('[data-il]'); if (t) { t.classList.toggle('open'); const n = t.closest('tbody').nextElementSibling; if (n && n.classList.contains('afet-sub')) n.hidden = !n.hidden; }
    });
    const off = AFET.onChange((err) => { if (!host.isConnected) { off(); return; } draw(err); });
    if (WX || EQ) draw();
    // Kart büyütülüp küçültülünce satır sayısı (haritada yükseklik) yeniden hesaplanır
    if (window.ResizeObserver) {
      let t = 0, dim = '';
      const ro = new ResizeObserver(() => {
        if (!host.isConnected) { if (dim) ro.disconnect(); return; }
        const auto = isAuto(); const d = `${host.clientWidth}x${host.clientHeight}`;
        if (auto === lastAuto && (!auto || d === dim)) { dim = d; return; }
        dim = d; if (cur === 'harita') { clearTimeout(t); t = 0; }
        if (!t) t = setTimeout(() => { t = 0; if (WX || EQ) draw(lastErrs); }, cur === 'harita' ? 220 : 40);
      });
      ro.observe(host); host.addEventListener('hw:auto', () => { if (WX || EQ) draw(lastErrs); });
    }
    AFET.refresh();
  };

  // Alt bilgi: sol tarafta kayıt aralığı ve 5/10 satır geçişi, sağ altta 1-2-3-4-5… sayfaları
  function pagerHtml(p, pages, total, size, unit, auto) {
    const s = total ? (p - 1) * size + 1 : 0; const e = Math.min(p * size, total);
    let a = Math.max(1, p - 2); let b = Math.min(pages, a + 4); a = Math.max(1, b - 4);
    const nums = []; if (a > 1) { nums.push(1); if (a > 2) nums.push('…'); }
    for (let i = a; i <= b; i++) nums.push(i);
    if (b < pages) { if (b < pages - 1) nums.push('…'); nums.push(pages); }
    return `<div class="afet-foot"><span class="num">${fmtInt(s)}–${fmtInt(e)} / ${fmtInt(total)} ${unit}</span>${auto ? '' : `<button class="btn btn-sm btn-ghost" data-big>${icon(size === 5 ? 'chevDown' : 'chevUp', 'sm')}${size === 5 ? 'Genişlet (10 Satır)' : 'Daralt (5 Satır)'}</button>`}${pages > 1 ? `<div class="pager"><button data-pg="${p - 1}" ${p === 1 ? 'disabled' : ''} aria-label="Önceki">${icon('chevLeft', 'sm')}</button>${nums.map((n) => (n === '…' ? '<span class="gap">…</span>' : `<button data-pg="${n}" class="${n === p ? 'on' : ''}">${n}</button>`)).join('')}<button data-pg="${p + 1}" ${p === pages ? 'disabled' : ''} aria-label="Sonraki">${icon('chevRight', 'sm')}</button></div>` : ''}</div>`;
  }
  function subeLinks(list, max = 6) {
    const s = list.slice(0, max).map((x) => `<a href="#/r/sube/${esc(x.s ? x.s.kod : x.kod)}">${esc(x.s ? x.s.ad : x.ad)}</a>${x.d != null ? ` <span class="muted">(${Math.round(x.d)} km)</span>` : ''}`).join(', ');
    return s + (list.length > max ? ` <span class="muted">+${list.length - max} şube</span>` : '');
  }
  // Uyarıdan açılacak hasar tespit talebi önerileri
  const ONERI = {
    deprem: ['Deprem sonrası hasar tespiti', 'Yapısal çatlak kontrolü', 'Cephe ve cam hasar kontrolü', 'Asansör ve tesisat kontrolü'],
    yagis: ['Su yalıtımı kontrolü', 'Su hasarı tespiti', 'Çatı ve yağmur oluğu kontrolü', 'Rögar ve drenaj kontrolü', 'Bodrum kat su baskını kontrolü'],
  };
  let ACTS = [];
  function talepBtn(kind, subeler, sev, konu0) {
    ACTS.push({ kind, subeler: subeler.map((x) => x.s.ad), sev, konu0 });
    return `<button class="btn btn-sm" data-al="${ACTS.length - 1}" title="Etkilenen şubeler için talep aç">${icon('wrench', 'sm')}Hasar tespit talebi</button>`;
  }
  function openTalep(a) {
    const oneriKonu = a.konu0 ? [a.konu0].concat(ONERI[a.kind].slice(1)) : ONERI[a.kind];
    APP.newTalep({ sube: a.subeler[0], oneriSube: a.subeler, kategori: 'İnşaat', konu: oneriKonu[0], oneriKonu, oncelik: a.sev === 2 ? 'Acil' : 'Yüksek' });
  }
  function uyariItems(qa, ra) {
    const items = []; ACTS = [];
    qa.forEach((a) => items.push(`<li class="afet-al ${a.sev === 2 ? 'danger' : 'warning'}"><span class="al-ic">${icon('alert', 'sm')}</span><div class="li-t"><b>M${fmtNum(a.q.mag, 1)} deprem · ${esc(a.q.yer)}</b>${a.yeni ? ' <span class="badge danger plain">Son 24 saat</span>' : ''}<small>${new Date(a.q.t).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${relTime(a.q.t)} · derinlik ${fmtNum(a.q.derinlik, 1)} km · ${esc(a.q.kaynak)}</small><div class="al-sube">${a.subeler.length} şube ${etkiKm(a.q.mag)} km içinde: ${subeLinks(a.subeler)}</div></div>${talepBtn('deprem', a.subeler, a.sev, `M${fmtNum(a.q.mag, 1)} deprem sonrası hasar tespiti`)}</li>`));
    ra.forEach((a) => {
      const gunler = [...new Map(a.yerler.flatMap((y) => y.gunler).sort((x, y) => x.i - y.i).map((g) => [g.i, g])).values()];
      const subeler = a.yerler.flatMap((y) => y.p.subeler.map((s) => ({ s })));
      items.push(`<li class="afet-al ${a.sev === 2 ? 'danger' : 'warning'}"><span class="al-ic">${icon('umbrella', 'sm')}</span><div class="li-t"><b>${esc(a.ilT)} · ${RISK[a.sev].t}</b>${a.ilkGun === 0 ? ' <span class="badge danger plain">Bugün</span>' : a.ilkGun === 1 ? ' <span class="badge warning plain">Yarın</span>' : ''}<small>${gunler.map((g) => `${dayLbl(g.d, g.i)}: ${wmo(g.c)[0]} ${fmtNum(g.mm, 0)} mm${g.pp != null ? ` (%${g.pp})` : ''}`).join(' · ')} · ilçeler: ${esc(a.yerler.map((y) => y.p.ilceT).join(', '))}</small><div class="al-sube">${a.subeSayisi} şube: ${subeLinks(subeler)}</div></div>${talepBtn('yagis', subeler, a.sev)}</li>`);
    });
    return items;
  }
  const uyariEmpty = () => `<div class="empty" style="padding:22px"><div class="ill">${icon('checkCircle', 'lg')}</div><b>Aktif uyarı yok</b>Son ${CFG.depremGun} günde şubeleri etkileyen M${fmtNum(CFG.depremMin, 1)}+ deprem yok ve önümüzdeki 7 günde kuvvetli yağış beklenmiyor.</div>`;
  function depremRows(q, srcFilter = 'Tümü') {
    const P = points(); const nq = UI.norm(q.trim());
    const base = srcFilter && srcFilter !== 'Tümü' ? (EQ.raw || EQ.list).filter((x) => x.kaynak === srcFilter) : EQ.list;
    return base.filter((x) => !nq || UI.norm(x.yer).includes(nq)).map((x) => {
      let best = null; P.forEach((p) => { if (!p.subeler.length) return; const d = km(x.lat, x.lng, p.lat, p.lng); if (!best || d < best.d) best = { p, d }; });
      const tone = x.mag >= 5 ? 'danger' : x.mag >= 4 ? 'warning' : x.mag >= CFG.depremMin ? 'info' : '';
      return `<tr><td class="nowrap">${new Date(x.t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td><td><span class="badge ${tone}">M${fmtNum(x.mag, 1)}</span></td><td>${esc(x.yer)}</td><td class="right num">${fmtNum(x.derinlik, 1)}</td><td>${best ? `${esc(best.p.ilceT)}/${esc(best.p.ilT)} <span class="muted">(${Math.round(best.d)} km)</span>` : '—'}</td><td class="muted">${esc(x.kaynak)}</td></tr>`;
    });
  }
  const depremTable = (rows) => `<div class="mini-wrap"><table class="mini eq-table"><colgroup><col style="width:12%"><col style="width:10%"><col style="width:31%"><col style="width:12%"><col style="width:25%"><col style="width:10%"></colgroup><thead><tr><th>Zaman</th><th>Büyüklük</th><th>Yer</th><th class="right">Derinlik (km)</th><th>En yakın şube konumu</th><th>Kaynak</th></tr></thead><tbody>${rows.join('') || '<tr><td colspan="6" class="muted" style="text-align:center;padding:20px">Kayıt yok</td></tr>'}</tbody></table></div>`;
  function wxCells(w, i) { const r = rainRisk(w.p[i], w.c[i], w.pp ? w.pp[i] : null); return `<td class="wx-d r${r}" title="${esc(wmo(w.c[i])[1])} · ${w.mn[i]}°/${w.mx[i]}° · ${fmtNum(w.p[i], 1)} mm${w.pp && w.pp[i] != null ? ` · %${w.pp[i]}` : ''} · rüzgâr ${w.g[i]} km/sa"><span class="wx-i">${wmo(w.c[i])[0]}</span><span class="wx-t num">${w.mx[i]}°<small>${w.mn[i]}°</small></span>${w.p[i] >= 1 ? `<span class="wx-p num">${fmtNum(w.p[i], 0)} mm</span>` : ''}</td>`; }
  const havaTable = (rows) => `<div class="mini-wrap"><table class="mini wx-table"><colgroup><col style="width:290px"><col style="width:66px"><col style="width:88px">${WX.days.map(() => '<col>').join('')}</colgroup><thead><tr><th>İl / İlçe</th><th class="right">Şube</th><th>Şimdi</th>${WX.days.map((d, i) => `<th class="wx-h">${dayLbl(d, i)}</th>`).join('')}</tr></thead>${rows.join('') || `<tbody><tr><td colspan="${WX.days.length + 3}" class="muted" style="text-align:center;padding:20px">Eşleşen il/ilçe yok</td></tr></tbody>`}</table></div>`;
  function havaRows(q) {
    const nq = UI.norm(q.trim()); const P = points();
    const iller = DB.LOC.slice().sort((a, b) => a.ilT.localeCompare(b.ilT, 'tr'));
    return iller.map((L0) => {
      const ps = P.filter((p) => p.il === L0.il);
      const merkez = ps.find((p) => p.merkez) || ps[0]; if (!merkez) return '';
      const w = WX.data[merkez.id]; const hit = !nq || UI.norm(L0.ilT).includes(nq) || ps.some((p) => UI.norm(p.ilceT).includes(nq));
      if (!hit) return '';
      const nSube = ps.reduce((s, p) => s + p.subeler.length, 0);
      const ilR = Math.max(0, ...ps.map((p) => { const x = WX.data[p.id]; return x ? Math.max(...x.p.map((v, i) => rainRisk(v, x.c[i], x.pp ? x.pp[i] : null))) : 0; }));
      const sub = ps.filter((p) => !(p.merkez && ps.length === 1)).map((p) => { const x = WX.data[p.id]; return `<tr><td class="wx-ilce">${esc(p.ilceT)}${p.merkez ? ' <span class="muted">(merkez)</span>' : ''}</td><td class="right num">${p.subeler.length}</td><td>${x && x.now ? `${wmo(x.now[1])[0]} ${x.now[0]}°` : '—'}</td>${x ? WX.days.map((_, i) => wxCells(x, i)).join('') : `<td colspan="${WX.days.length}" class="muted">veri yok</td>`}</tr>`; }).join('');
      const open = nq && !UI.norm(L0.ilT).includes(nq);
      return `<tbody><tr class="wx-il ${open ? 'open' : ''}" data-il="${esc(L0.il)}"><td><span class="row" style="gap:6px">${sub ? icon('chevRight', 'sm chev') : '<span style="width:16px"></span>'}<b>${esc(L0.ilT)}</b>${ilR ? `<span class="badge ${RISK[ilR].cls} plain">${RISK[ilR].t}</span>` : ''}</span></td><td class="right num">${nSube}</td><td>${w && w.now ? `${wmo(w.now[1])[0]} ${w.now[0]}°` : '—'}</td>${w ? WX.days.map((_, i) => wxCells(w, i)).join('') : `<td colspan="${WX.days.length}" class="muted">veri yok</td>`}</tr></tbody>${sub ? `<tbody class="afet-sub" ${open ? '' : 'hidden'}>${sub}</tbody>` : ''}`;
    }).filter(Boolean);
  }
  function drawMap(el) {
    const pts = [];
    if (WX) points().forEach((p) => {
      if (!p.subeler.length) return; const w = WX.data[p.id]; if (!w) return;
      const r = Math.max(...w.p.map((v, i) => rainRisk(v, w.c[i], w.pp ? w.pp[i] : null)));
      pts.push({ lat: p.lat, lng: p.lng, color: HEX[r], r: r ? 7 : 5, popup: `<b>${esc(p.ilceT)} / ${esc(p.ilT)}</b><br>${p.subeler.length} şube · şimdi ${w.now ? `${wmo(w.now[1])[0]} ${w.now[0]}°` : '—'}<br>${w.p.map((v, i) => `${dayLbl(WX.days[i], i)}: ${fmtNum(v, 0)} mm`).filter((_, i) => i < 4).join('<br>')}` });
    });
    if (EQ) EQ.list.filter((q) => q.mag >= CFG.depremMin).forEach((q) => pts.push({ lat: q.lat, lng: q.lng, color: '#6250d6', r: Math.round(4 + (q.mag - 3) * 4), popup: `<b>M${fmtNum(q.mag, 1)}</b> ${esc(q.yer)}<br>${new Date(q.t).toLocaleString('tr-TR')}<br>${esc(q.kaynak)}` }));
    UI.renderMap(el, pts, { center: [39, 35], zoom: 6 });
  }
})();
