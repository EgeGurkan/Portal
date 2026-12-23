/* =========================================================
   Yerel depo: veriler bu tarayıcıdaki IndexedDB'de, 400 kayıtlık parçalar halinde tutulur
   - Bir kayıt değişince yalnızca bulunduğu parça yazılır; on binlerce kayıtta da kaydetme anında biter.
   - Yazmadan önce parça okunup birleştirilir: iki sekmede farklı kayıtlar değişirse biri diğerini ezmez.
   - Eski sürümün küme küme sakladığı veriler ilk açılışta kendiliğinden bu düzene geçer; eski kopya 30 gün durur.
   Aynı arayüzü sunan ikinci kaynak sunucudur (kaynak-sunucu.js): veri katmanı hangisinin kullanıldığını bilmez.

   oku()                → { veri: { küme: [kayıt] }, meta }
   okuKume([küme])      → { küme: [kayıt] }
   yaz(paket, meta)     paket: { küme: { hepsi: [kayıt] } } veya { küme: { kayit: [[no, kayıt | null, { yani, alan }]] } }
   temizle()            tüm yerel veriyi siler
   kv.get / set / del   dosya içerikleri ve büyük ikili veriler
   ========================================================= */
(function () {
  'use strict';
  const AD = 'isleyis-portal', KUTU = 'veri', PARCA = 400, ORTA = 50000000, SAKLA = 30 * 864e5;
  let dbP = null;
  function ac() {
    if (dbP) return dbP;
    dbP = new Promise((res, rej) => {
      const rq = indexedDB.open(AD, 1); rq.onupgradeneeded = () => rq.result.createObjectStore(KUTU);
      rq.onsuccess = () => { const db = rq.result; db.onversionchange = () => { db.close(); dbP = null; }; db.onclose = () => { dbP = null; }; res(db); };
      rq.onerror = () => { dbP = null; rej(rq.error); };
    });
    return dbP;
  }
  const tx = (mod, fn) => ac().then((db) => new Promise((res, rej) => { const t = db.transaction(KUTU, mod); const c = fn(t.objectStore(KUTU)); t.oncomplete = () => res(c && 'result' in c ? c.result : c); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('Kayıt işlemi yarıda kesildi')); }));
  const aralik = (on) => IDBKeyRange.bound(on, `${on}\uffff`);
  const anahtar = (ds, no) => `p:${ds}:${String(no).padStart(8, '0')}`;
  const cozumle = (k) => { const i = k.lastIndexOf(':'); return [k.slice(2, i), Number(k.slice(i + 1))]; };
  const kimlik = (ds) => { const a = SEMA.anahtar[ds] || 'id'; return (r) => String(r[a]); };

  /* ---------------- Dizin: hangi kayıt hangi parçada ---------------- */
  const D = {}; // küme → { yer: Map(kayıt no → parça no), sira: [parça no], adet: Map(parça no → kayıt sayısı) }
  const bosDizin = () => ({ yer: new Map(), sira: [], adet: new Map() });
  function dizinEkle(d, ds, no, rows) { const id = kimlik(ds); d.sira.push(no); d.adet.set(no, rows.length); rows.forEach((r) => d.yer.set(id(r), no)); }
  function parcala(ds, rows) { const d = (D[ds] = bosDizin()); const out = []; for (let i = 0, no = ORTA; i < rows.length; i += PARCA, no++) { const r = rows.slice(i, i + PARCA); out.push([anahtar(ds, no), { r }]); dizinEkle(d, ds, no, r); } return out; }
  function parcaBirlestir(anahtarlar, degerler) { const veri = {}; anahtarlar.forEach((k, i) => { const [ds, no] = cozumle(k); const r = (degerler[i] && degerler[i].r) || []; if (!veri[ds]) { veri[ds] = []; D[ds] = bosDizin(); } dizinEkle(D[ds], ds, no, r); r.forEach((x) => veri[ds].push(x)); }); return veri; }

  /* ---------------- Okuma ---------------- */
  async function oku() {
    const o = {}; await tx('readonly', (st) => { [['v', st.getAll(aralik('p:'))], ['k', st.getAllKeys(aralik('p:'))], ['e', st.getAllKeys(aralik('ds:'))], ['meta', st.get('meta')], ['g', st.get('gecis')]].forEach(([a, rq]) => { rq.onsuccess = () => { o[a] = rq.result; }; }); });
    Object.keys(D).forEach((ds) => delete D[ds]); let veri = parcaBirlestir(o.k, o.v);
    if (o.e.length) {
      if (!o.g && !o.k.length) veri = await eskidenGec();
      else if (o.g && Date.now() - new Date(o.g.zaman).getTime() > SAKLA) await tx('readwrite', (st) => { st.delete(aralik('ds:')); });
      else if (o.g) veri = (await eskiSekme(o.g, veri)) || veri;
    }
    return { veri, meta: o.meta || null };
  }
  let yazim = 0; // okuma sürerken yeni bir yazma başladıysa okunan kopya eskidir, yeniden okunur
  async function okuKume(kumeler) {
    let o, s, deneme = 0; do { o = {}; s = yazim; await tx('readonly', (st) => { kumeler.forEach((ds) => { const a = aralik(`p:${ds}:`); const v = st.getAll(a), k = st.getAllKeys(a); k.onsuccess = () => { o[ds] = { k: k.result, v: v.result }; }; }); }); } while (s !== yazim && ++deneme < 6);
    const out = {}; kumeler.forEach((ds) => { D[ds] = bosDizin(); out[ds] = parcaBirlestir(o[ds].k, o[ds].v)[ds] || []; }); return out;
  }

  /* ---------------- Eski düzenden geçiş ---------------- */
  const gecisDamga = () => ({ surum: 1, zaman: new Date().toISOString() });
  async function eskidenGec() {
    const o = {}; await tx('readonly', (st) => { const v = st.getAll(aralik('ds:')), k = st.getAllKeys(aralik('ds:')); v.onsuccess = () => { o.v = v.result; }; k.onsuccess = () => { o.k = k.result; }; });
    const veri = {}; o.k.forEach((k, i) => { if (Array.isArray(o.v[i])) veri[k.slice(3)] = o.v[i].filter((r) => r && typeof r === 'object'); });
    await tx('readwrite', (st) => { Object.entries(veri).forEach(([ds, rows]) => parcala(ds, rows).forEach(([k, v]) => st.put(v, k))); st.put(gecisDamga(), 'gecis'); });
    return veri;
  }
  // Güncellemeden önce açılmış bir sekme, geçişten sonra eski düzende kayıt yazmış olabilir: değişiklik geçmişinden bulunup yalnızca o değişiklikler alınır
  async function eskiSekme(g, veri) {
    const log = await tx('readonly', (st) => st.get('ds:degisiklikler')); if (!Array.isArray(log)) return null;
    const bilinen = new Set((veri.degisiklikler || []).map((h) => h.id)); const yeni = log.filter((h) => h && h.zaman > g.zaman && !bilinen.has(h.id)); if (!yeni.length) return null;
    if (yeni.some((h) => h.ds === '_veri')) return eskidenGec(); // o sekmede veri baştan yüklenmiş
    const eski = {}; const kumeler = [...new Set(yeni.map((h) => h.ds))].filter((ds) => SEMA.anahtar[ds] && ds !== 'degisiklikler');
    for (const ds of kumeler) { const l = await tx('readonly', (st) => st.get(`ds:${ds}`)); const id = kimlik(ds); eski[ds] = new Map((Array.isArray(l) ? l : []).map((r) => [id(r), r])); }
    const bizim = new Map(); (veri.degisiklikler || []).forEach((h) => { const k = `${h.ds}|${h.kayit}|${h.alan}`; if (!bizim.has(k)) bizim.set(k, h.zaman); });
    yeni.slice().reverse().forEach((h) => {
      if (!eski[h.ds]) return; const id = kimlik(h.ds); const rows = veri[h.ds] || (veri[h.ds] = []); const i = rows.findIndex((r) => id(r) === h.kayit); const r = eski[h.ds].get(h.kayit);
      if (h.alan === '(kayıt)') { if (r && i < 0) rows.unshift(r); else if (!r && i >= 0) rows.splice(i, 1); } else if (r && i >= 0 && !((bizim.get(`${h.ds}|${h.kayit}|${h.alan}`) || '') > h.zaman)) rows[i][h.alan] = r[h.alan];
    });
    veri.degisiklikler = yeni.concat(veri.degisiklikler || []).sort((a, b) => (a.zaman < b.zaman ? 1 : -1));
    await tx('readwrite', (st) => { kumeler.concat('degisiklikler').forEach((ds) => { st.delete(aralik(`p:${ds}:`)); parcala(ds, veri[ds]).forEach(([k, v]) => st.put(v, k)); }); st.put(gecisDamga(), 'gecis'); });
    return veri;
  }

  /* ---------------- Yazma ---------------- */
  // Parçadaki kayıtlara değişiklikleri uygular: değişen alanlar güncellenir, yeniler başa (veya komşusunun yanına) eklenir, silinenler çıkar
  function uygula(ds, rows, isler) {
    const id = kimlik(ds); const yer = new Map(rows.map((r, i) => [id(r), i])); const sil = new Set(); const on = [];
    isler.forEach(([no, r, x]) => {
      const i = yer.get(no); if (!r) { sil.add(no); return; } sil.delete(no);
      if (i !== undefined) { const a = x && x.alan; if (a && a.length) { const y = { ...rows[i] }; a.forEach((k) => { if (r[k] === undefined) delete y[k]; else y[k] = r[k]; }); rows[i] = y; } else rows[i] = r; return; }
      const o = on.findIndex((y) => id(y[0]) === no); if (o >= 0) on[o][0] = r; else on.push([r, x && x.yani]);
    });
    let out = sil.size ? rows.filter((r) => !sil.has(id(r))) : rows.slice();
    on.forEach(([r, yani]) => { if (sil.has(id(r))) return; const j = yani == null ? -1 : out.findIndex((y) => id(y) === String(yani)); if (j >= 0) out.splice(j + 1, 0, r); else out.unshift(r); });
    return out;
  }
  async function yaz(paket, meta) {
    const kumeler = Object.keys(paket); const eksik = kumeler.filter((ds) => !D[ds] && !paket[ds].hepsi); if (eksik.length) await okuKume(eksik);
    yazim++; const plan = []; // [küme, parça no, işler]
    kumeler.forEach((ds) => {
      const p = paket[ds]; if (p.hepsi) return; const d = D[ds]; const P = new Map(); const ekle = (no, x) => { if (!P.has(no)) P.set(no, []); P.get(no).push(x); };
      p.kayit.forEach((x) => {
        const [no, r, ek] = x; const y = d.yer.get(no); if (y !== undefined) { ekle(y, x); if (!r) { d.yer.delete(no); d.adet.set(y, Math.max(0, (d.adet.get(y) || 1) - 1)); } return; }
        if (!r) return; let h = ek && ek.yani != null ? d.yer.get(String(ek.yani)) : undefined;
        if (h === undefined) { h = d.sira[0]; if (h === undefined || (d.adet.get(h) || 0) >= PARCA) { h = h === undefined ? ORTA : h - 1; d.sira.unshift(h); d.adet.set(h, 0); } }
        d.yer.set(no, h); d.adet.set(h, (d.adet.get(h) || 0) + 1); ekle(h, x);
      });
      P.forEach((isler, no) => plan.push([ds, no, isler]));
    });
    try {
      await tx('readwrite', (st) => {
        kumeler.forEach((ds) => { if (paket[ds].hepsi) { st.delete(aralik(`p:${ds}:`)); parcala(ds, paket[ds].hepsi).forEach(([k, v]) => st.put(v, k)); } });
        plan.forEach(([ds, no, isler]) => { const k = anahtar(ds, no); const rq = st.get(k); rq.onsuccess = () => { const r = uygula(ds, (rq.result && rq.result.r) || [], isler); if (r.length) st.put({ r }, k); else st.delete(k); }; });
        if (meta) st.put(meta, 'meta');
      });
    } catch (e) { kumeler.forEach((ds) => delete D[ds]); throw e; } // dizin sonraki yazmada yeniden kurulur
  }
  async function temizle() { Object.keys(D).forEach((ds) => delete D[ds]); await tx('readwrite', (st) => { st.clear(); }); }
  // Veri baştan yüklenince eski düzendeki kopya da silinir
  const eskiyiSil = () => tx('readwrite', (st) => { st.delete(aralik('ds:')); st.put(gecisDamga(), 'gecis'); }).catch(() => {});

  const kv = {
    get: (k) => tx('readonly', (st) => st.get(`kv:${k}`)).catch(() => undefined),
    set: (k, v) => tx('readwrite', (st) => { st.put(v, `kv:${k}`); }).then(() => true).catch(() => false),
    del: (k) => tx('readwrite', (st) => { st.delete(`kv:${k}`); }).catch(() => {}),
  };
  window.DEPO = { ad: 'yerel', oku, okuKume, yaz, temizle, eskiyiSil, kv, PARCA };
})();
