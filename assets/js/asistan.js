/* =========================================================
   Portal Asistanı: sağ alttaki akıllı veri asistanı (sohbet)
   - Harici servis / yapay zekâ kullanmaz; tamamen tarayıcıda çalışan kural + puanlama motoru
   - Doğal Türkçe soruyu Kayıt ID'si (şube, bina, gayrimenkul, proje, görev, satın alma, firma)
     ve Alan ID'si (PAGES.COLS anahtarı / UI.fieldId) ile eşleştirir, net cevap ve kart bağlantısı üretir
   - Son kaydı hatırlar: "peki bütçesi?" gibi takip soruları aynı kayıt üzerinden cevaplanır
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, fmtDate, fmtNum, fmtInt, fmtMoney } = UI;
  const AS = window.ASISTAN = {};
  const norm = (s) => UI.norm(s);

  /* ---------------- Veri kümeleri ve kayıt alanları ---------------- */
  const DSETS = {
    subeler: { tur: 'Şube', idLbl: 'Şube ID', key: 'kod', fields: ['kod', 'ad', 'il', 'ilce'], hint: ['sube', 'birim', 'subesi'], route: (r) => `#/r/sube/${r.kod}`, title: (r) => `${r.kod} · ${r.ad}`, link: 'Şube kartını aç' },
    binalar: { tur: 'Bina', idLbl: 'Bina ID', key: 'id', fields: ['id', 'ad', 'il', 'ilce'], hint: ['bina', 'binasi', 'binanin'], route: (r) => `#/r/bina/${r.id}`, title: (r) => r.ad, link: 'Bina kartını aç' },
    gayrimenkuller: { tur: 'Gayrimenkul', idLbl: 'Gayrimenkul ID', key: 'no', fields: ['no', 'binaAdi', 'sorumluSube', 'il', 'ilce'], hint: ['gayrimenkul', 'tasinmaz', 'mulk'], route: (r) => `#/r/gm/${r.no}`, title: (r) => `${r.no} · ${r.binaAdi}`, link: 'Gayrimenkul kartını aç' },
    projeler: { tur: 'Proje', idLbl: 'Proje ID', key: 'kod', fields: ['kod', 'ad', 'binaAdi', 'kullanici'], hint: ['proje', 'projesi', 'tadilat', 'bakim', 'insaat'], route: (r) => `#/r/proje/${r.kod}`, title: (r) => `${r.kod} · ${r.ad}`, link: 'Proje kartını aç' },
    gorevler: { tur: 'Görev', idLbl: 'Görev ID', key: 'gorevNo', fields: ['gorevNo', 'konu', 'servis', 'firma'], hint: ['gorev', 'gorevi', 'ariza'], route: (r) => `#/r/gorev/${r.gorevNo}`, title: (r) => `${r.gorevNo} · ${r.konu}`, link: 'Görev kartını aç' },
    satinAlma: { tur: 'Satın Alma Formu', idLbl: 'Form ID', key: 'talNo', fields: ['talNo', 'konu'], hint: ['form', 'satin', 'satinalma', 'siparis'], route: (r) => `#/r/sa/${r.talNo}`, title: (r) => `${r.talNo} · ${r.konu}`, link: 'Formu aç' },
    firmalar: { tur: 'Firma', idLbl: 'Firma ID', key: 'id', fields: ['id', 'ad'], hint: ['firma', 'firmasi', 'firmanin'], route: () => '#/m/talep/firmalar', title: (r) => r.ad, link: 'Firmalar ekranını aç' },
    talepler: { tur: 'Talep', idLbl: 'Talep ID', key: 'talepNo', fields: ['talepNo', 'konu'], hint: ['talep', 'talebi', 'talebim'], route: () => (APP.isSubeUser && APP.isSubeUser() ? '#/taleplerim' : '#/m/talep/tum-acik-talepler'), title: (r) => `${r.talepNo} · ${r.konu}`, link: 'Talepler ekranını aç' },
  };

  /* ---------------- Alan eş anlamlıları (sözlük) ---------------- */
  // value: hesaplanan alanlar için fonksiyon; type: gösterim biçimi; unit: birim
  const SYN = {
    subeler: {
      calismaRuhsati: ['çalışma ruhsatı', 'ruhsat'], konsept: ['konsept'], sorumluMimar: ['sorumlu mimar', 'mimar'], sorumluInsaat: ['inşaat mühendisi', 'sorumlu inşaat'],
      sorumluMekanik: ['mekanik mühendisi', 'makine mühendisi', 'makina mühendisi'], sorumluElektrik: ['elektrik mühendisi'], erisim: ['erişilebilirlik', 'engelli erişim skoru', 'erişim skoru', 'engelli skoru'],
      girisKapisi: ['giriş kapısı'], kasaOdasi: ['kasa odası', 'kasa'], acilis: ['açılış tarihi', 'açılış', 'ne zaman açıldı'], kullanimAlani: ['metrekare', 'm2', 'm²', 'kullanım alanı', 'alan'],
      tip: ['şube tipi', 'birim tipi'], adres: ['adres', 'adresi', 'nerede'], acikTalep: ['açık talep', 'talep sayısı', 'kaç talep'],
      bankamatikOrtopedik: ['bankamatik ortopedik', 'atm ortopedik', 'bankamatik erişim', 'atm erişim'], bankamatikGorme: ['bankamatik görme', 'atm görme'],
    },
    binalar: {
      iskanBelgesi: ['iskan belgesi', 'iskan'], iskanTarihi: ['iskan tarihi'], toplamAlan: ['toplam alan', 'metrekare', 'm2', 'm²', 'alan'], yanginMerdiveni: ['yangın merdiveni'],
      mulkiyet: ['mülkiyet', 'kiralık mı', 'kiralik mi', 'banka malı mı'], yapimYili: ['yapım yılı', 'bina yaşı', 'kaç yaşında', 'ne zaman yapıldı'], depremIvme: ['deprem ivmesi', 'deprem', 'ivme'], katSayisi: ['kat sayısı', 'kaç kat'],
    },
    projeler: {
      m2: ['metrekare', 'm2', 'm²', 'alan'], statu: ['statü', 'durum'], ilerleme: ['ilerleme', 'yüzde kaç', 'tamamlanma oranı'], butce: ['bütçe'], gerceklesen: ['gerçekleşen', 'harcama', 'harcanan'],
      taahhut: ['taahhüt', 'onaylı satın alma'], mimar: ['mimar'], gecici: ['geçici kabul'], hedefBitis: ['hedef bitiş', 'bitiş tarihi', 'ne zaman bitecek'], etapTarihi: ['etap tarihi', 'etap'], insaatMuh: ['inşaat mühendisi'],
    },
    gayrimenkuller: { alan: ['metrekare', 'm2', 'm²', 'alan'], kiraBedeli: ['aylık kira', 'kira bedeli', 'kira'], depremIvme: ['deprem ivmesi', 'deprem', 'ivme'], kullanim: ['kullanım durumu'], tapuNo: ['tapu'], mulkiyet: ['mülkiyet', 'kiralık mı'], atmLokasyonNo: ['bankamatik lokasyon', 'atm lokasyon', 'bankamatik no', 'atm no'] },
    gorevler: { statu: ['statü', 'durum'], hedef: ['hedef tarih', 'son tarih', 'hedef', 'ne zaman'], firma: ['hangi firma', 'firma'], hakedis: ['hakediş'], isEmriSahibi: ['iş emri sahibi'], sla: ['gecikme', 'gecikti mi', 'kaç gün'] },
    satinAlma: { durum: ['durum', 'statü'], toplam: ['tutar', 'bütçe', 'toplam'], talepEden: ['talep eden', 'kim istedi'], uzman: ['uzman', 'satın alma uzmanı'], onayci: ['onaycı', 'kim onaylayacak'] },
    firmalar: { yuk: ['iş yükü', 'kaç iş', 'yük'], yetkili: ['yetkili'], telefon: ['telefon'], kategori: ['kategori'] },
    talepler: { durum: ['ne durumda', 'durumu', 'durum', 'statü'], oncelik: ['öncelik'], kategori: ['kategori'], talepEden: ['kim açtı', 'talep eden'], tarih: ['ne zaman açıldı', 'tarih'], sube: ['hangi şube'] },
  };
  const COMPUTED = {
    subeler: {
      erisim: { l: 'Erişilebilirlik Skoru', f: (r) => PAGES.accScore(r), fmt: (v) => (v == null ? '' : `%${v}`) },
      kullanimAlani: { l: 'Kullanım Alanı', f: (r) => { const n = PAGES.sumBy(DB.bolumler.filter((x) => x.birimKodu === r.kod), (x) => x.kullanim); return n || ''; }, unit: 'm²' },
      acikTalep: { l: 'Açık Talep Sayısı', f: (r) => DB.talepler.filter((t) => t.subeKod === r.kod && t.durum === 'Açık').length, fmt: (v) => `${fmtInt(v)} açık talep` },
    },
    binalar: { katSayisi: { l: 'Kat Sayısı', f: (r) => (r.katlar || []).length, fmt: (v) => `${fmtInt(v)} kat` } },
    projeler: { taahhut: { l: 'Taahhüt (Onaylı Satın Alma)', f: (r) => PAGES.commitOf(r.kod), fmt: (v) => fmtMoney(v) } },
    firmalar: { yuk: { l: 'Hakedişi Girilmemiş İş', f: (r) => PAGES.firmLoad(r.ad), fmt: (v) => `${fmtInt(v)} iş` } },
    gorevler: { sla: { l: 'Hedef Süre Durumu', f: (r) => { const s = PAGES.sla(r); return s ? s.label : ''; } } },
  };
  const UNIT = { m2: 'm²', alan: 'm²', toplamAlan: 'm²', depremIvme: 'g' };
  const STOP = new Set(['var', 'mi', 'mu', 'mı', 'mü', 'kac', 'kaç', 'nedir', 'kim', 'kimdir', 'ne', 'kadar', 'nasil', 'hangi', 'hangisi', 'peki', 'bu', 'su', 'o', 'icin', 'ile', 've', 'ya', 'da', 'de', 'bana', 'goster', 'soyle', 'acaba', 'bilgisi', 'nin', 'nun', 'in', 'un', 'yok', 'bir', 'olan', 'en', 'tum', 'hepsi', 'lutfen', 'merhaba', 'bunun', 'onun', 'ayni', 'kaydin', 'kayit', 'neler', 'nerede', 'zaman', 'veri', 'verileri', 'verilerim', 'eksik', 'eksikleri', 'eksikler', 'uyari', 'uyarilar']);

  /* ---------------- Metin işleme ---------------- */
  // Kesme işaretinden sonrası (ek) atılır: "m2'si" → "m2", "Kadıköy'deki" → "kadıköy"
  const clean = (q) => String(q).replace(/['’`´]\p{L}*/gu, ' ').replace(/\batm\b/gi, 'bankamatik');
  const qnorm = (q) => ` ${norm(clean(q)).replace(/[^a-z0-9/²\s-]/g, ' ').replace(/\s+/g, ' ').trim()} `;
  const toks = (s) => norm(clean(s)).split(/[^a-z0-9-]+/).map((t) => t.replace(/^-+|-+$/g, '')).filter(Boolean);
  const SUFFIX = ['larindaki', 'lerindeki', 'sindaki', 'sindeki', 'larinin', 'lerinin', 'larini', 'lerini', 'sinin', 'sunun', 'daki', 'deki', 'taki', 'teki', 'nin', 'nun', 'lari', 'leri', 'si', 'su', 'da', 'de', 'ta', 'te', 'in', 'un', 'i', 'u'];
  const stem = (t) => { if (t.length < 5 || /\d/.test(t)) return t; for (const s of SUFFIX) if (t.endsWith(s) && t.length - s.length >= 3) return t.slice(0, -s.length); return t; };
  const hasPhrase = (qn, p) => { const pn = ` ${norm(p).replace(/[^a-z0-9/²\s-]/g, ' ').trim()}`; return qn.includes(pn); };

  /* ---------------- Kayıt dizini (TF-IDF benzeri puanlama) ---------------- */
  // Şube kullanıcısı yalnızca kendi şubesini ve şubesinin taleplerini sorabilir
  const subeMi = () => !!(APP.isSubeUser && APP.isSubeUser());
  const kayitlar = (ds) => (!subeMi() ? DB[ds] || [] : ds === 'talepler' ? APP.subeTalepler() : ds === 'subeler' ? DB.subeler.filter((s) => String(s.kod) === String(DB.ME.subeKod)) : []);
  const index = () => DB.hafiza('asistan-dizin', dizinKur); // veri değişince yeniden kurulur
  function dizinKur() {
    const IDX = {}; const keys = new Map();
    Object.entries(DSETS).forEach(([ds, d]) => {
      const df = new Map(); const recs = kayitlar(ds).map((r) => { const ts = new Set(d.fields.flatMap((f) => toks(r[f] == null ? '' : r[f]))); ts.forEach((t) => df.set(t, (df.get(t) || 0) + 1)); const k = norm(r[d.key]); if (k) { if (!keys.has(k)) keys.set(k, []); keys.get(k).push({ ds, r }); } return { r, ts, full: norm(clean(r[d.fields[1]] || '')).replace(/[^a-z0-9/²\s-]/g, ' ').replace(/\s+/g, ' ').trim(), ad: norm(clean(r[d.fields[1]] || '')).replace(/\b(subesi|sube|binasi|bina|projesi)\b/g, '').replace(/\s+/g, ' ').trim() }; });
      IDX[ds] = { recs, df, n: Math.max(1, recs.length) };
    });
    IDX._keys = keys;
    return IDX;
  }

  /* ---------------- Alan eşleştirme ---------------- */
  function fieldIndex(ds) {
    const out = [];
    Object.entries(SYN[ds] || {}).forEach(([k, ps]) => ps.forEach((p) => out.push({ k, p, w: norm(p).length + 4 })));
    (PAGES.COLS[ds] || []).forEach((c) => { out.push({ k: c.key, p: c.label.replace(/\(.*?\)/g, '').trim(), w: norm(c.label).length }); out.push({ k: c.key, p: UI.fieldId(c.key).replace(/_/g, ' '), w: c.key.length }); });
    return out.filter((x) => norm(x.p).length >= 2);
  }
  const FIDX = {};
  function matchField(ds, qn) {
    const fi = FIDX[ds] || (FIDX[ds] = fieldIndex(ds));
    let best = null; fi.forEach((x) => { if (hasPhrase(qn, x.p) && (!best || x.w > best.w)) best = x; });
    return best;
  }
  const fieldWords = (qn) => { const s = new Set(); Object.keys(SYN).forEach((ds) => { const f = matchField(ds, qn); if (f) toks(f.p).forEach((t) => s.add(t)); }); return s; };

  /* ---------------- Kayıt eşleştirme ---------------- */
  function findEntities(q, qn) {
    const ix = index(); const fw = fieldWords(qn);
    // Tek harfli kelimeler (ör. "A Firması") yalnızca birebir eşleşmede sayılır
    const qt = toks(q).filter((t) => !STOP.has(t) && !fw.has(t) && !fw.has(stem(t)) && (t.length >= 2 || /^[a-z]$/.test(t)));
    const hits = [];
    // 1) Tam anahtar eşleşmesi (proje kodu, şube kodu, görev / form numarası)
    qt.forEach((t) => (ix._keys.get(t) || []).forEach((x) => hits.push({ ds: x.ds, r: x.r, s: 100 })));
    if (hits.length) return { list: dedupe(hits), qt };
    // 2) Puanlama: nadir kelimeler daha değerli (ör. "ataşehir" > "istanbul")
    const fieldDs = new Set(Object.keys(SYN).filter((ds) => matchField(ds, qn)));
    // Kullanıcı "şube", "bina", "proje" gibi bir tür belirttiyse o tür öne çıkar, diğerleri geri düşer
    // Tür ipucu tüm kelimelerden okunur ("şubesi" alan sözlüğünde de geçse ipucu kaybolmaz)
    const allT = toks(q);
    const hinted = new Set(Object.keys(DSETS).filter((ds) => DSETS[ds].hint.some((h) => allT.some((t) => t === h || stem(t) === h || (t.startsWith(h) && t.length <= h.length + 4)))));
    Object.entries(DSETS).forEach(([ds, d]) => {
      const { recs, df, n } = ix[ds]; const hint = hinted.has(ds);
      const qs = qt.filter((t) => !(d.hint.includes(t) || d.hint.includes(stem(t))) || d.fields.length > 0);
      if (!qs.length) return;
      // Her soru kelimesinin puanı önce sözlükteki kelimeler için bir kez hesaplanır, sonra kayıtlara dağıtılır
      const puan = qs.map((t) => { const st = stem(t); const w = new Map(); const yil = /^(19|20)\d\d$/.test(t); df.forEach((c, rt) => { const idf = Math.log(1 + n / (c || 1)); if (rt === t || rt === st) w.set(rt, idf); else if (!yil && ((t.length >= 4 && rt.startsWith(t)) || (rt.length >= 4 && (t.startsWith(rt) || st.startsWith(rt))))) w.set(rt, idf * 0.7); }); return w; });
      if (!puan.some((w) => w.size)) return;
      recs.forEach((x) => {
        let s = 0; let matched = 0;
        puan.forEach((w) => {
          let best = 0; if (w.size) x.ts.forEach((rt) => { const v = w.get(rt); if (v > best) best = v; });
          if (best) { s += best; matched++; }
        });
        if (!matched) return;
        if (x.full.length >= 5 && qn.includes(` ${x.full}`)) s += 5; // adın tamamı soruda geçiyor
        else if (x.ad.length >= 5 && qn.includes(` ${x.ad}`)) s += 3;
        s += fieldDs.has(ds) ? 1.2 : 0;
        s *= hint ? 1.3 : hinted.size ? 0.6 : 1;
        hits.push({ ds, r: x.r, s: s * (0.6 + 0.4 * (matched / qs.length)) });
      });
    });
    // Tür belirtildiyse ("X şubesi", "X binası") yalnızca o türdeki kayıtlar aday olur; şube / bina arasında tekrar sorulmaz
    const typed = hinted.size ? hits.filter((h) => hinted.has(h.ds)) : hits;
    return { list: dedupe(typed.length ? typed : hits).sort((a, b) => b.s - a.s), qt };
  }
  const dedupe = (hs) => { const m = new Map(); hs.forEach((h) => { const k = `${h.ds}:${h.r[DSETS[h.ds].key]}`; if (!m.has(k) || m.get(k).s < h.s) m.set(k, h); }); return [...m.values()]; };

  /* ---------------- Cevap üretimi ---------------- */
  let ctx = null; // son konuşulan kayıt { ds, id }
  const recOf = (c) => { const r = c ? DB.get(c.ds, c.id) : null; return r && subeMi() && !kayitlar(c.ds).includes(r) ? null : r; };
  const ID = (ds, r) => String(r[DSETS[ds].key]);
  const colOf = (ds, k) => (PAGES.COLS[ds] || []).find((c) => c.key === k);
  function valueOf(ds, r, k) {
    const comp = (COMPUTED[ds] || {})[k];
    if (comp) { const v = comp.f(r); return { raw: v, label: comp.l, txt: v === '' || v == null ? '' : comp.fmt ? comp.fmt(v) : comp.unit ? `${fmtNum(v)} ${comp.unit}` : String(v) }; }
    const c = colOf(ds, k); const v = c && c.value ? c.value(r) : r[k]; const label = c ? c.label : ({ il: 'İl', ilce: 'İlçe', tip: 'Tip', adres: 'Adres', aktif: 'Durum', iskanTarihi: 'İskan Tarihi', depremIvme: 'Deprem İvmesi', hedefBitis: 'Hedef Bitiş', insaatMuh: 'İnşaat Mühendisi', onayci: 'Onaycı', kategori: 'Kategori', yetkili: 'Yetkili', telefon: 'Telefon' }[k] || k);
    let txt = '';
    if (v === '' || v == null) txt = '';
    else if (typeof v === 'boolean') txt = v ? 'Evet' : 'Hayır';
    else if (c && c.type === 'date' || /^\d{4}-\d{2}-\d{2}$/.test(String(v))) txt = fmtDate(v);
    else if (c && c.type === 'money' || ['butce', 'gerceklesen', 'kiraBedeli', 'hakedis', 'toplam', 'tutar'].includes(k)) txt = fmtMoney(v);
    else if (c && c.type === 'progress' || k === 'ilerleme') txt = `%${v}`;
    else if (typeof v === 'number') txt = `${fmtNum(v, k === 'depremIvme' ? 3 : Number.isInteger(v) ? 0 : 2)}${UNIT[k] ? ` ${UNIT[k]}` : ''}`;
    else txt = String(v);
    return { raw: v, label: label || k, txt };
  }
  const YES = /^(evet|var|true|aktif|mevcut)$/i, NO = /^(hayir|hayır|yok|false|pasif)$/i;
  function valueHtml(v) {
    if (v.txt === '' || /^veri yok$/i.test(String(v.raw))) return `<div class="as-val"><span class="badge warning">Veri Yok</span></div><p class="as-note">${icon('alert', 'sm')} Kayıtta bu alan henüz girilmemiş. Kartı açıp tamamlayabilirsiniz.</p>`;
    const s = String(v.raw === true ? 'Evet' : v.raw === false ? 'Hayır' : v.raw);
    if (YES.test(s)) return `<div class="as-val"><span class="badge success big">${esc(v.txt)}</span></div>`;
    if (NO.test(s)) return `<div class="as-val"><span class="badge danger big">${esc(v.txt)}</span></div>`;
    return `<div class="as-val"><b>${esc(v.txt)}</b></div>`;
  }
  const idTags = (ds, r, k) => `<div class="as-ids" data-notc><span class="tag" title="Kayıt kimliği">${esc(DSETS[ds].idLbl)}: ${esc(ID(ds, r))}</span>${k ? `<span class="tag" title="Alan kimliği: ${esc(UI.fieldId(k))}">Alan: ${esc(k)}</span>` : ''}</div>`;
  const linkBtn = (ds, r) => `<a class="btn btn-sm as-link" href="${esc(subeMi() && ds !== 'talepler' ? '#/sube-bilgi' : DSETS[ds].route(r))}">${esc(DSETS[ds].link)} ${icon('arrowRight', 'sm')}</a>`;
  function summary(ds, r) {
    const pick = { subeler: ['tip', 'il', 'ilce', 'sorumluMimar', 'calismaRuhsati', 'erisim'], binalar: ['il', 'ilce', 'mulkiyet', 'toplamAlan', 'iskanBelgesi'], gayrimenkuller: ['kullanim', 'mulkiyet', 'il', 'ilce', 'alan'], projeler: ['statu', 'ilerleme', 'binaAdi', 'mimar', 'butce', 'hedefBitis'], gorevler: ['statu', 'servis', 'firma', 'hedef', 'sla'], satinAlma: ['durum', 'talepEden', 'toplam', 'tarih'], firmalar: ['yuk', 'yetkili', 'telefon', 'aktif'], talepler: ['durum', 'tarih', 'sube', 'kategori', 'oncelik', 'talepEden'] }[ds] || [];
    return `<div class="kv one as-kv">${pick.map((k) => { const v = valueOf(ds, r, k); return `<div><span>${esc(v.label)}</span><span>${esc(v.txt) || '<span class="muted">—</span>'}</span></div>`; }).join('')}</div>`;
  }
  function answerField(ds, r, k) {
    ctx = { ds, id: ID(ds, r) };
    const v = valueOf(ds, r, k);
    return `<div class="as-q-title">${esc(DSETS[ds].title(r))} · <span class="muted">${esc(v.label)}</span></div>${valueHtml(v)}${idTags(ds, r, k)}${linkBtn(ds, r)}`;
  }
  function answerSummary(ds, r, note) {
    ctx = { ds, id: ID(ds, r) };
    return `${note ? `<p class="as-note">${icon('info', 'sm')} ${note}</p>` : ''}<div class="as-q-title">${esc(DSETS[ds].tur)} · ${esc(DSETS[ds].title(r))}</div>${summary(ds, r)}${idTags(ds, r)}${linkBtn(ds, r)}`;
  }
  function answerIssues(ds, r) {
    ctx = { ds, id: ID(ds, r) };
    if (!['subeler', 'binalar', 'projeler', 'gayrimenkuller'].includes(ds)) return `${esc(DSETS[ds].tur)} kayıtları için eksik veri kuralı tanımlı değil.${idTags(ds, r)}${linkBtn(ds, r)}`;
    const its = KURAL.issues(ds, r);
    return `<div class="as-q-title">${esc(DSETS[ds].title(r))} · <span class="muted">Eksik Veriler</span></div>${its.length ? `<ul class="as-list">${its.map((x) => `<li>${icon('alert', 'sm')}<span>${esc(x.l)} <small class="muted">· ${esc((KURAL.KISA || {})[x.d] || x.d)}${x.sorumlu ? ` · ${esc(x.sorumlu)}` : ''} · <code>${esc(x.f)}</code></small></span></li>`).join('')}</ul>` : `<div class="as-val"><span class="badge success big">Eksik Veri Yok</span></div>`}${idTags(ds, r)}${linkBtn(ds, r)}`;
  }
  function answerMine() {
    const my = KURAL.mine();
    if (!DB.ME.disiplin) { const all = KURAL.all(); return `Disiplininiz tanımlı olmadığı için kişisel liste yok. Portal genelinde <b>${fmtInt(all.length)}</b> kayıtta eksik veri var.<div class="as-ids"><a class="btn btn-sm as-link" href="#/eksik?k=tum">Eksik Veri Ekranı ${icon('arrowRight', 'sm')}</a></div>`; }
    if (!my.length) return `<div class="as-val"><span class="badge success big">Eksik Veriniz Yok</span></div><p class="as-note">${esc(DB.ME.disiplin)} disiplininde sorumluluğunuzdaki tüm kayıtlar tamam.</p>`;
    const alan = my.reduce((s, x) => s + x.n, 0);
    return `<div class="as-q-title">Eksik Verileriniz · <span class="muted">${esc(DB.ME.disiplin)}</span></div><div class="as-val"><b>${fmtInt(my.length)} kayıtta ${fmtInt(alan)} eksik alan</b></div><ul class="as-list">${my.slice(0, 6).map((x) => `<li>${icon('alert', 'sm')}<span><a href="${esc(x.route)}">${esc(x.kayit)}</a> <small class="muted">· ${esc(x.its.map((i) => i.l).join(', '))}</small></span></li>`).join('')}</ul>${my.length > 6 ? `<p class="as-note">… ve ${fmtInt(my.length - 6)} kayıt daha</p>` : ''}<a class="btn btn-sm as-link" href="#/eksik">Eksik Verilerim ekranını aç ${icon('arrowRight', 'sm')}</a>`;
  }
  function answerFirms() {
    const t = PAGES.firmTiers(DB.firmalar.filter((f) => f.aktif !== 'Pasif'));
    if (!t.length) return 'Tanımlı aktif firma yok. Talep Yönetimi › Firmalar ve İş Yükü ekranından firma ekleyin.';
    const cls = ['success', 'warning', 'danger'];
    return `<div class="as-q-title">Firma İş Yükü · <span class="muted">hakedişi girilmemiş işler</span></div><div class="as-val"><b>En boş firma: ${esc(t[0].ad)}</b> <span class="badge success">${fmtInt(t[0].load)} iş</span></div><ul class="as-list">${t.slice(0, 6).map((f) => `<li><span class="badge ${cls[f.tier] || ''} plain">${fmtInt(f.load)} iş</span><span>${esc(f.ad)} <small class="muted">· Firma ID: ${esc(f.id)}</small></span></li>`).join('')}</ul><a class="btn btn-sm as-link" href="#/m/talep/firmalar">Firmalar ve İş Yükü ${icon('arrowRight', 'sm')}</a>`;
  }
  const HELP = `Kayıtlar hakkında doğal Türkçe sorular sorabilirsiniz. Örnekler:<ul class="as-list"><li>${icon('store', 'sm')}<span>“Kadıköy/İstanbul şubesi çalışma ruhsatı var mı?”</span></li><li>${icon('crane', 'sm')}<span>“<i>Proje kodu</i> metrekaresi kaç?”, ardından “peki bütçesi?”</span></li><li>${icon('alert', 'sm')}<span>“Eksik verilerim neler?” veya bir kayıttan sonra “eksik verileri neler?”</span></li><li>${icon('users', 'sm')}<span>“En boş firma hangisi?”</span></li><li>${icon('umbrella', 'sm')}<span>“Bu hafta yüksek yağış alacak şubeler hangileri?”</span></li><li>${icon('table', 'sm')}<span>“Bana şu otomasyonu kur: ilk sütunda şube kodu, ikinci sütunda çalışma ruhsatı”</span></li><li>${icon('send', 'sm')}<span>Yöneticiler: “<i>Ad Soyad</i>’a şu notu ilet: etap tarihlerini girin”</span></li></ul>Cevapta eşleşen <b>Kayıt ID</b> ve <b>Alan ID</b> gösterilir; karta tek tıkla gidebilirsiniz.`;

  // Kullanıcının (kapsamındaki) talepleri: şube kullanıcıları için kapsam seçimine göre, diğerleri için kendi açtıkları
  function answerTalepler(qn) {
    const ts = (APP.isSubeUser && APP.isSubeUser() ? APP.subeTalepler() : DB.talepler.filter((t) => t.talepEden === DB.ME.ad)).slice().sort((a, b) => (a.tarih < b.tarih ? 1 : -1));
    if (!ts.length) return 'Kapsamınızda talep bulunmuyor. Sol menüden yeni ürün veya bakım / onarım / arıza talebi açabilirsiniz.';
    if (/son talebim/.test(qn)) { const t = ts.find((x) => x.talepEden === DB.ME.ad) || ts[0]; ctx = { ds: 'talepler', id: t.talepNo }; return answerField('talepler', t, 'durum'); }
    const acik = ts.filter((t) => t.durum === 'Açık'); const list = /acik/.test(qn) ? acik : ts;
    return `<div class="as-q-title">${APP.isSubeUser && APP.isSubeUser() ? (/acik/.test(qn) ? 'Şubenin Açık Talepleri' : 'Şubenin Talepleri') : /acik/.test(qn) ? 'Açık Talepleriniz' : 'Talepleriniz'} · <span class="muted">${fmtInt(list.length)} kayıt</span></div><ul class="as-list">${list.slice(0, 6).map((t) => `<li>${icon('inbox', 'sm')}<span><b>${esc(t.talepNo)}</b> · ${esc(t.konu)} <small class="muted">· ${esc(t.durum)} · ${fmtDate(t.tarih)}${t.talepEden !== DB.ME.ad ? ` · ${esc(t.talepEden)}` : ''}</small></span></li>`).join('')}</ul>${list.length > 6 ? `<p class="as-note">… ve ${fmtInt(list.length - 6)} talep daha</p>` : ''}<a class="btn btn-sm as-link" href="${APP.isSubeUser && APP.isSubeUser() ? '#/taleplerim' : '#/m/talep/tum-acik-talepler'}">Talepleri aç ${icon('arrowRight', 'sm')}</a>`;
  }
  /* ---------------- Komutlar: not ilet, yağış uyarıları, otomasyon (Atölye tablosu) kur ---------------- */
  // Kişi adı soruda geçiyor mu? En uzun eşleşen ad seçilir ("Ayşe Demir'e" → Ayşe Demir)
  function findPerson(q) {
    const qn = qnorm(q); let best = null;
    DB.kullanicilar.filter((u) => String(u.sicil) !== String(DB.ME.sicil) && u.aktif !== 'Pasif').forEach((u) => {
      const n = ` ${norm(u.ad).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()} `; const sic = ` ${u.sicil} `;
      if (qn.includes(n) || qn.includes(sic)) { if (!best || n.length > best.n.length) best = { u, n }; }
    });
    return best ? best.u : null;
  }
  // Ad yanlış / eksik yazıldıysa benzer adlı kişiler önerilir: "Hande Okay'a …" → "Hande Okyay'a mı?"
  const lev = (a, b) => { const m = a.length, n = b.length; if (!m || !n) return m || n; let p = Array.from({ length: n + 1 }, (_, i) => i); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n]; };
  const sim = (a, b) => 1 - lev(a, b) / Math.max(a.length, b.length);
  function suggestPeople(q, qn) {
    // Not komutu açıkça verilmediyse (ör. sıradan bir kayıt sorusu) öneri yapılmaz
    if (!(/\b(not|notu|notunu|mesaj|mesaji|mesajini)\b/.test(qn) && /\b(ilet|iletin|gonder|yolla)\b/.test(qn)) && !(q.includes(':') && /\b(ilet|gonder)\b/.test(qn))) return null;
    const m = String(q).match(/^\s*(.+?)(?:['’]\s*\p{L}*|\s+(?:kişisine|kisisine|isimli|adlı|adli|için|icin)\b)/u);
    const chunk = (m ? m[1] : String(q).split(/\s+/).slice(0, 2).join(' ')).replace(/^(lütfen|lutfen|şunu|sunu)\s+/iu, '').trim();
    const ct = norm(chunk).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((t) => t.length >= 2);
    if (!ct.length) return null;
    const cands = DB.kullanicilar.filter((x) => String(x.sicil) !== String(DB.ME.sicil) && x.aktif !== 'Pasif').map((x) => {
      const ut = norm(x.ad).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
      const s = ct.reduce((t, c) => t + Math.max(...ut.map((w) => sim(c, w))), 0) / ct.length;
      return { x, s: s - (ct.length < ut.length ? 0.04 * (ut.length - ct.length) : 0) };
    }).filter((c) => c.s >= 0.6).sort((a, b) => b.s - a.s).slice(0, 4);
    if (!cands.length) return `“${esc(chunk)}” adında bir kişi bulamadım. Notu kime iletmemi istediğinizi tam ad ve soyadla yazın; örnek: “Ad Soyad’a şu notu ilet: …”.`;
    return `“${esc(chunk)}” adında bir kişi bulamadım. Şu kişiye mi iletmemi istiyorsunuz?<div class="as-choices">${cands.map((c) => `<button class="as-choice" data-as-q="${esc(String(q).replace(chunk, c.x.ad))}"><b>${esc(c.x.ad)}</b><small>${esc(c.x.unvan || c.x.rol)}${c.x.ekip ? ` · ${esc(c.x.ekip)}` : ''} · Sicil ${esc(c.x.sicil)}</small></button>`).join('')}</div><p class="as-note">${icon('info', 'sm')} Doğru kişiye tıklayınca not ona iletilir.</p>`;
  }
  const GUN_N = { pazartesi: 1, sali: 2, carsamba: 3, persembe: 4, cuma: 5, cumartesi: 6, pazar: 0 };
  function dueOf(qn) {
    const T = new Date(DB.TODAY); const add = (n) => { const d = new Date(T); d.setDate(d.getDate() + n); return DB.iso(d); };
    let m = qn.match(/\b(\d{1,2})[./](\d{1,2})[./](\d{4})\b/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    if (/\b(bugun|bugune kadar|gun sonuna)\b/.test(qn)) return add(0);
    if (/\byarin/.test(qn)) return add(1);
    m = qn.match(/\b(\d+)\s*gun\b/); if (m) return add(+m[1]);
    m = qn.match(/\b(\d+)\s*hafta\b/); if (m) return add(7 * +m[1]);
    if (/\bhafta sonuna\b|\bbu hafta\b/.test(qn)) { const d = new Date(T); while (d.getDay() !== 5) d.setDate(d.getDate() + 1); return DB.iso(d); }
    const g = Object.keys(GUN_N).find((k) => new RegExp(`\\b${k}(ya|ye|a|e)? kadar\\b`).test(qn)); if (g) { const d = new Date(T); d.setDate(d.getDate() + 1); while (d.getDay() !== GUN_N[g]) d.setDate(d.getDate() + 1); return DB.iso(d); }
    return add(3);
  }
  function cmdNote(q, qn) {
    if (!/\b(not|notu|notunu|mesaj|mesaji|mesajini|hatirlatma)\b/.test(qn) && !/\b(ilet|iletin|gonder|yolla)\b/.test(qn)) return null;
    if (!/\b(ilet|iletin|ilet[a-z]*|gonder|gonder[a-z]*|yolla|yaz)\b/.test(qn)) return null;
    const u = findPerson(q); if (!u) return suggestPeople(q, qn);
    if (!APP.isYonetici()) return `Not iletmek için Yönetici, Müdür Yardımcısı, Birim Müdürü veya Bölüm Müdürü rolü gerekir. ${esc(u.ad)} kişisine ulaşmak için yöneticinizden destek isteyebilirsiniz.`;
    // Not metni: iki noktadan sonrası; yoksa ad ve komut kelimeleri çıkarılmış hali
    let metin = '';
    const ci = q.indexOf(':'); if (ci >= 0) metin = q.slice(ci + 1).trim();
    if (!metin) {
      const parts = u.ad.split(/\s+/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      metin = q.replace(new RegExp(`${parts.join('\\s+')}(['’]?\\p{L}*)?`, 'iu'), ' ')
        .replace(/\b(kişisine|kisisine|isimli|adlı|adli|personele|şu|su|bu)\b/giu, ' ')
        .replace(/\b(notunu|notu|not|mesajını|mesajini|mesajı|mesaji|mesaj)\b/giu, ' ')
        .replace(/\b(iletir misin|iletebilir misin|ilet|iletin|gönder|gonder|yolla|yaz)\b[.!?]*\s*$/iu, ' ')
        .replace(/\s+/g, ' ').trim();
    }
    metin = metin.replace(/^[\s,;:-]+|[\s,;]+$/g, '');
    if (metin.length < 3) return `<b>${esc(u.ad)}</b> kişisine hangi notu iletmemi istersiniz? Örnek: “${esc(u.ad)}’a şu notu ilet: etap tarihlerini sisteme girin”`;
    const son = dueOf(qn); const onc = /\bacil\b/.test(qn) ? 'Acil' : /\b(onemli|yuksek oncelik)/.test(qn) ? 'Yüksek' : 'Normal';
    const n = KURAL.send(u, metin.charAt(0).toLocaleUpperCase('tr-TR') + metin.slice(1), son, onc);
    APP.refreshNav && APP.refreshNav();
    return `<div class="as-q-title">Not İletildi · <span class="muted">${esc(u.ad)}</span></div><div class="as-val"><span class="badge success big">${icon('send', 'sm')} Gönderildi</span></div><div class="kv one as-kv"><div><span>Alıcı</span><span>${esc(u.ad)} · ${esc(u.unvan || u.rol)}</span></div><div><span>Not</span><span>${esc(n.metin)}</span></div><div><span>Son Tarih</span><span>${fmtDate(son)}</span></div><div><span>Öncelik</span><span>${esc(onc)}</span></div></div><div class="as-ids" data-notc><span class="tag">Not ID: ${esc(n.id)}</span><span class="tag">Alıcı Sicil: ${esc(u.sicil)}</span></div><p class="as-note">${icon('info', 'sm')} Not, alıcının ana sayfasında kalan süre sayacıyla ve bildirimlerinde görünür. Yanlışsa Ctrl + Z ile geri alabilirsiniz.</p>`;
  }
  function cmdRain(qn) {
    if (!/\b(yagis|yagmur|saganak|sel)\b/.test(qn)) return null;
    if (!window.AFET) return 'Şube risk takibi modülü yüklenmedi.';
    if (DB.LS.get('auto', {}).afet === false) return `Şube deprem ve yağış uyarıları otomasyonu kapalı. Üst çubuktaki ⚡ Otomasyonlar penceresinden açabilirsiniz.`;
    const all = AFET.rainAlerts();
    if (!all.length && !DB.LS.get('afet.wx', null)) { AFET.refresh(true); return `Hava durumu verisi henüz alınmadı; şimdi yenileniyor. Birkaç saniye sonra soruyu tekrar sorun.<div class="as-ids"><button class="btn btn-sm" data-as-q="Bu hafta yüksek yağış alacak şubeler hangileri?">Tekrar Sor</button></div>`; }
    const gun = /\bbugun\b/.test(qn) ? 0 : /\byarin\b/.test(qn) ? 1 : 6;
    const list = all.map((a) => ({ ...a, yerler: a.yerler.map((y) => ({ ...y, gunler: y.gunler.filter((g) => g.i <= gun && (gun === 6 || g.i === gun)) })).filter((y) => y.gunler.length) })).filter((a) => a.yerler.length);
    const sev = (a) => Math.max(...a.yerler.flatMap((y) => y.gunler.map((g) => g.r))); const mx = (a) => Math.max(...a.yerler.flatMap((y) => y.gunler.map((g) => g.mm)));
    const when = gun === 0 ? 'Bugün' : gun === 1 ? 'Yarın' : 'Bu hafta (7 gün)';
    if (!list.length) return `<div class="as-q-title">${when} · <span class="muted">Yüksek yağış</span></div><div class="as-val"><span class="badge success big">Yüksek yağış beklenen şube yok</span></div><p class="as-note">${icon('info', 'sm')} Günlük 20 mm ve üzeri (50 mm üzeri çok kuvvetli) yağış uyarı sayılır. Kaynak: Open-Meteo.</p>`;
    const gl = (d) => { const x = new Date(`${d}T12:00`); return `${['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'][x.getDay()]} ${d.slice(8, 10)}.${d.slice(5, 7)}`; };
    const subeN = list.reduce((s, a) => s + a.yerler.reduce((t, y) => t + y.p.subeler.length, 0), 0);
    return `<div class="as-q-title">${when} · <span class="muted">Yüksek yağış alacak şubeler</span></div><div class="as-val"><b>${fmtInt(list.length)} ilde ${fmtInt(subeN)} şube</b></div><ul class="as-list">${list.slice(0, 8).map((a) => { const sb = a.yerler.flatMap((y) => y.p.subeler.map((s) => ({ s, g: y.gunler.slice().sort((p, r) => r.mm - p.mm)[0] }))); return `<li><span class="badge ${sev(a) === 2 ? 'danger' : 'warning'} plain">${fmtNum(mx(a), 0)} mm</span><span><b>${esc(a.ilT)}</b> · ${fmtInt(sb.length)} şube <small class="muted">· ${sb.slice(0, 4).map((x) => `${esc(x.s.ad)} (${gl(x.g.d)})`).join(', ')}${sb.length > 4 ? ` +${sb.length - 4}` : ''}</small></span></li>`; }).join('')}</ul>${list.length > 8 ? `<p class="as-note">… ve ${fmtInt(list.length - 8)} il daha</p>` : ''}<a class="btn btn-sm as-link" href="#/?afet=yagis">Şube Risk Takibini Aç ${icon('arrowRight', 'sm')}</a>`;
  }
  const ORD = '(?:ilk|birinci|ikinci|üçüncü|ucuncu|dördüncü|dorduncu|beşinci|besinci|altıncı|altinci|yedinci|sekizinci|dokuzuncu|onuncu|son|\\d+\\s*\\.)';
  function parseCols(q) {
    const t = String(q).toLocaleLowerCase('tr-TR').replace(/[’`´]/g, "'");
    const out = [];
    const re = new RegExp(`${ORD}\\s+s[üu]tun(?:un|a|da|unda|una)?\\s*(?:[:=]\\s*)?(.+?)(?=[,;.]?\\s*(?:ve\\s+)?${ORD}\\s+s[üu]tun|$)`, 'gu');
    let m; while ((m = re.exec(t))) out.push(m[1]);
    if (!out.length) { const m2 = t.match(/s[üu]tunlar[ıi]?\s*(?:[:=]|şunlar(?: olsun)?:?)\s*(.+)$/u); if (m2) out.push(...m2[1].split(/\s*(?:,|;|\s+ve\s+)\s*/)); }
    return out.map((c) => c.replace(/\s*(olsun|gelsin|yazsın|yazsin|bulunsun|yer alsın|yer alsin|olacak|gözüksün|gozuksun|görünsün|gorunsun)\s*[.!]*\s*$/u, '').replace(/^(da|de|ta|te|a|e)\s+/u, '').replace(/['"“”]/g, '').replace(/\s+(verisi|bilgisi|alanı|alani)$/u, '').replace(/[,;.!?]+$/g, '').trim()).filter((c) => c.length >= 2);
  }
  function cmdAuto(q, qn) {
    const asks = /\b(otomasyon|otomasyonu|tablo|tabloyu|calisma|rapor|raporu)\b/.test(qn) && /\b(kur|kurar|olustur|hazirla|yap|ac)\b/.test(qn);
    const cols = /\bsutun/.test(qn) ? parseCols(q) : [];
    if (!asks && !cols.length) return null;
    if (!cols.length) return `Otomasyon tablosunu kurabilmem için sütunları yazın. Örnek: “Bana şu otomasyonu kur: ilk sütunda şube kodu, ikinci sütunda çalışma ruhsatı, üçüncü sütunda sorumlu mimar olsun”.`;
    if (!window.ATOLYE) return 'Atölye modülü yüklenmedi.';
    const r = ATOLYE.build(cols);
    if (!r.ok) return `Yazdığınız sütunları (${esc(cols.join(', '))}) portal alanlarıyla eşleştiremedim. “şube kodu”, “çalışma ruhsatı”, “metrekare”, “sorumlu mimar” gibi alan adları kullanmayı deneyin.`;
    if (location.hash.split('?')[0] === '#/atolye') APP.rerender(); else location.hash = '#/atolye';
    if (window.innerWidth < 900) setTimeout(() => close(), 400);
    const miss = r.cols.filter((c) => !c.alan);
    return `<div class="as-q-title">Otomasyon Tablosu Kuruldu · <span class="muted">Atölye</span></div><div class="as-val"><b>${fmtInt(r.cols.length)} sütun · ${fmtInt(r.n)} satır</b></div><ul class="as-list">${r.cols.map((c, i) => `<li><span class="badge ${c.alan ? 'success' : 'warning'} plain">${i + 1}. sütun</span><span>${esc(c.kavram)} → ${c.alan ? `<b>${esc(c.alan)}</b> <small class="muted">· <code>${esc(c.id)}</code> · ${esc(c.tablo)}</small>` : '<b>serbest metin</b> <small class="muted">· eşleşen alan bulunamadı</small>'}</span></li>`).join('')}</ul>${miss.length ? `<p class="as-note">${icon('alert', 'sm')} Eşleşmeyen sütunu başlık menüsünden silip “Sütun Ekle” ile doğru alanı seçebilirsiniz.</p>` : ''}<p class="as-note">${icon('info', 'sm')} Tabloyu <b>Kaydet</b> ile saklayıp <b>Otomatik Rapora Ekle</b> diyerek günlük, haftalık veya aylık Excel raporuna çevirebilirsiniz.</p><a class="btn btn-sm as-link" href="#/atolye">Atölye’yi Aç ${icon('arrowRight', 'sm')}</a>`;
  }

  /* ---------------- Toplu sorular (sayma ve listeleme) ----------------
     "Kaç kapsamlı tadilat projesi var?", "2026'ya göre uygun olmayan şubeler hangileri?", "İstanbul'daki açık talepler kaç?"
     1) Kayıt türü soru kelimelerinden bulunur  2) Sorudaki ifadeler türün kategorik alan değerleriyle eşleştirilir (uzun ifade önce)
     3) Koşulların hepsini sağlayan kayıtlar sayılır; dağılım ve ilk kayıtlar bağlantılarıyla gösterilir.
     Tek kayıtlı sorular (ör. "Kadıköy şubesinin m2'si kaç") bu katmana girmez. */
  const AGG = {
    yangin: { w: ['yangin', 'yonetmelik', 'yonetmeligi', 'yonetmeligine'], l: 'şube (yangın değerlendirmesi)', title: (r) => `${r.subeKod} · ${r.subeAdi}`, route: (r) => `#/r/sube/${r.subeKod}?tab=yangin`, list: '#/m/emlak/yangin-yonetmeligi', cats: ['durum2026', 'durum2007', 'il', 'sprinkler', 'algilama', 'panikBar', 'yanginKapilari', 'acilAydinlatma', 'ekipTatbikat', 'mulkiyet', 'tur'], der: { il: (r) => (DB.get('subeler', r.subeKod) || {}).il || '' } },
    projeler: { w: ['proje', 'projeler', 'projesi', 'projeleri', 'tadilat', 'tadilatlar'], l: 'proje', title: (r) => `${r.kod} · ${r.ad}`, route: (r) => `#/r/proje/${r.kod}`, list: '#/m/insaat/tum-projeler', cats: ['tur', 'statu', 'mimar', 'oncelik', 'il'], der: { il: (r) => ((DB.get('binalar', r.binaId) || {}).il) || '' }, late: (r, t) => ['Devam Ediyor', 'Proje Tanımlandı', 'Beklemede'].includes(r.statu) && r.hedefBitis && r.hedefBitis < t },
    gorevler: { w: ['gorev', 'gorevler', 'gorevi', 'gorevleri'], l: 'görev', title: (r) => `${r.gorevNo} · ${r.konu}`, route: (r) => `#/r/gorev/${r.gorevNo}`, list: '#/m/talep/acik-gorevler', cats: ['statu', 'firma', 'kategori', 'oncelik', 'tur', 'isEmriSahibi'], late: (r) => { const x = PAGES.sla(r); return !!(x && x.open && x.late); } },
    talepler: { w: ['talep', 'talepler', 'talebi', 'talepleri'], l: 'talep', title: (r) => `${r.talepNo} · ${r.konu}`, route: () => '#/m/talep/tum-acik-talepler', list: '#/m/talep/tum-hizmet-binasi-talepleri', cats: ['durum', 'kategori', 'oncelik', 'il', 'sube', 'tur'] },
    subeler: { w: ['sube', 'subeler', 'subesi', 'subeleri', 'birim', 'birimler'], l: 'şube', title: (r) => `${r.kod} · ${r.ad}`, route: (r) => `#/r/sube/${r.kod}`, list: '#/m/emlak/sube-kartlari', cats: ['il', 'tip', 'konsept', 'calismaRuhsati', 'girisKapisi', 'sorumluMimar', 'mulkiyet'] },
    binalar: { w: ['bina', 'binalar', 'binasi', 'binalari'], l: 'bina', title: (r) => r.ad, route: (r) => `#/r/bina/${r.id}`, list: '#/m/emlak/bina-kartlari', cats: ['il', 'mulkiyet', 'iskanBelgesi', 'yanginMerdiveni', 'tescilDurumu'] },
    faturalar: { w: ['fatura', 'faturalar', 'faturasi', 'faturalari'], l: 'fatura', title: (r) => `${r.no} · ${r.firma}`, route: () => '#/m/insaat/tum-faturalar', list: '#/m/insaat/tum-faturalar', cats: ['durum', 'firma', 'kalem', 'sorumlu'], sum: 'toplam' },
    satinAlma: { w: ['form', 'formlar', 'formu', 'formlari', 'satinalma'], l: 'satın alma formu', title: (r) => `${r.talNo} · ${r.konu}`, route: (r) => `#/r/sa/${r.talNo}`, list: '#/m/satinalma/tum-talepler', cats: ['phase', 'durum', 'talepEden', 'uzman'], sum: 'toplam' },
  };
  const AGG_INTENT = /\b(kac|kac tane|sayisi|listele|liste|listesi|hangileri|toplam|say)\b/;
  function aggValues(ds) {
    const valMap = DB.hafiza('asistan-deger', () => new Map());
    if (valMap.has(ds)) return valMap.get(ds);
    const d = AGG[ds]; const out = [];
    d.cats.forEach((k) => {
      const get = (d.der && d.der[k]) || ((r) => r[k]); const set = new Map();
      kayitlar(ds).forEach((r) => { const v = get(r); if (v == null || v === '' || typeof v === 'object' || typeof v === 'boolean') return; const t = String(v).trim(); if (t.length < 2 || set.size > 400) return; set.set(t, (set.get(t) || 0) + 1); });
      if (set.size > 400) return;
      set.forEach((n, v) => { const pn = norm(v).replace(/[^a-z0-9/²\s-]/g, ' ').replace(/\s+/g, ' ').trim(); if (pn.length >= 3) out.push({ k, v, pn, get }); });
    });
    out.sort((a, b) => b.pn.length - a.pn.length); valMap.set(ds, out); return out;
  }
  function aggregate(q, qn) {
    if (!AGG_INTENT.test(qn) && !/\b(hangi|hangileri)\b.*\b(subeler|projeler|gorevler|talepler|binalar|faturalar|formlar)\b/.test(qn)) return null;
    // "uygun olmayan / uymayan" → "uygun değil"; "geciken / gecikmiş" ayrıca işaretlenir
    let qq = qn.replace(/ uygun olmayan | uymayan | uygunsuz /g, ' uygun degil ').replace(/ olmayan /g, ' yok ').replace(/ devam eden /g, ' devam ediyor ').replace(/ tamamlanan /g, ' proje tamamlandi ').replace(/ iptal edilen /g, ' proje iptal ').replace(/ bekleyen projeler/g, ' beklemede projeler').replace(/ acik olan /g, ' acik ').replace(/ kapanan | kapatilan /g, ' kapali ');
    const t = toks(q).map((x) => stem(x));
    const pick = /\b(2007|2026)\b/.test(qq) && /\buygun/.test(qq) ? 'yangin' : Object.keys(AGG).find((ds) => AGG[ds].w.some((w) => t.includes(w) || qq.includes(` ${w} `) || qq.includes(` ${w}`)));
    if (!pick) return null;
    const d = AGG[pick]; const filters = []; let rest = ` ${qq.trim()} `;
    const yil = /\b2007\b/.test(qq) ? '2007' : '2026';
    aggValues(pick).forEach((x) => {
      if (filters.some((f) => f.k === x.k)) return;
      if (pick === 'yangin' && /^durum20/.test(x.k) && !x.k.endsWith(yil)) return;
      // "uygun" tek başına "uygun değil" ifadesinin parçası olarak sayılmaz: eşleşen ifade sorudan çıkarılır
      const pat = ` ${x.pn} `; if (!rest.includes(pat)) return;
      filters.push(x); rest = rest.replace(pat, ' ');
    });
    const late = d.late && /\b(geciken|gecikmis|gecikmeli|geciken|gecikmede|suresi gecmis)\b/.test(qq);
    const bare = new RegExp(`\\b(kac|kac tane|toplam)\\s+(${d.w.join('|')})`).test(qq);
    if (!filters.length && !late && !bare) return null;
    const T = DB.iso(DB.TODAY);
    let rows = kayitlar(pick).filter((r) => filters.every((f) => String(f.get(r) ?? '').trim() === f.v) && (!late || d.late(r, T)));
    const n = rows.length;
    const conds = filters.map((f) => `<span class="tag">${esc(labelOfK(pick, f.k))}: ${esc(f.v)}</span>`).concat(late ? ['<span class="tag">Geciken</span>'] : []).join(' ');
    // Dağılım: koşul olmayan ilk kategorik alana göre
    const dk = d.cats.find((k) => !filters.some((f) => f.k === k) && k !== 'il');
    const getD = dk && ((d.der && d.der[dk]) || ((r) => r[dk]));
    const dist = dk ? [...rows.reduce((m, r) => { const v = String(getD(r) || '—'); m.set(v, (m.get(v) || 0) + 1); return m; }, new Map()).entries()].sort((a, b) => b[1] - a[1]).slice(0, 5) : [];
    const sum = d.sum ? rows.reduce((s0, r) => s0 + (Number(r[d.sum]) || 0), 0) : null;
    const top = rows.slice(0, 8);
    return `<div class="as-q-title">${esc(d.l.charAt(0).toLocaleUpperCase('tr-TR') + d.l.slice(1))} sayısı</div><div class="as-val"><b>${fmtInt(n)}</b> kayıt${sum != null ? ` · toplam ${fmtMoney(sum)}` : ''}</div>${conds ? `<div class="as-ids" data-notc>${conds}</div>` : '<p class="as-note">Koşul bulunamadı; türdeki tüm kayıtlar sayıldı.</p>'}${dist.length && n ? `<ul class="as-list">${dist.map(([v, c]) => `<li><span>${esc(labelOfK(pick, dk))}: <b>${esc(v)}</b></span><span class="muted">${fmtInt(c)}</span></li>`).join('')}</ul>` : ''}${top.length ? `<ul class="as-list">${top.map((r) => `<li><a href="${d.route(r)}">${esc(d.title(r))}</a></li>`).join('')}${n > top.length ? `<li class="muted">+${fmtInt(n - top.length)} kayıt daha</li>` : ''}</ul>` : ''}<a class="btn btn-sm as-link" href="${d.list}">Listeyi Aç ${icon('arrowRight', 'sm')}</a>`;
  }
  const labelOfK = (ds, k) => { if (k === 'durum2007') return '2007 Sonucu'; if (k === 'durum2026') return '2026 Sonucu'; if (k === 'il') return 'İl'; if (k === 'phase') return 'Aşama'; const c = (PAGES.COLS[ds] || []).find((x) => x.key === k); return c ? c.label : k; };
  AS.aggregate = (q) => aggregate(q, qnorm(q));

  function respond(q) {
    if (!DB.hasData()) return 'Portalda henüz veri yok. Ayarlar › Veri Dosyası bölümünden veri yükleyin; ardından kayıtlar hakkında soru sorabilirsiniz.';
    const qn = qnorm(q);
    if (/^\s*(yardim|yardım|help|ne yapabilirsin|neler yapabilirsin|merhaba|selam)\b/.test(qn.trim()) && qn.trim().split(' ').length <= 4) return HELP;
    if (/\b(2007|2026)\b/.test(qn) && /\buygun/.test(qn) && !subeMi() && !(DB.yangin || []).length) return 'Yangın yönetmeliği değerlendirmesi için henüz envanter girilmemiş. Emlak Yönetimi › Yangın Yönetmeliği ekranından veya şube kartındaki Yangın Yönetmeliği sekmesinden ekleyebilirsiniz.';
    const cmd = (subeMi() ? null : cmdAuto(q, qn)) || cmdRain(qn) || cmdNote(q, qn); if (cmd) return cmd;
    const wantsIssues = /\b(eksik|uyari|uyarilar|eksikler)/.test(qn);
    const followUp = /\b(peki|bunun|onun|ayni|aynisi|kaydin|o kaydin)\b/.test(qn);
    const mineQ = /\b(verilerim|eksiklerim|benim eksik|eksik verim|sorumlulugumdaki)/.test(qn);
    if (/\b(en bos|bos firma|firma yuku|is yuku|firma yogun|hangi firma.*(bos|musait|uygun))/.test(qn) && !subeMi()) return answerFirms();
    // Genel talep sayma / listeleme (kişisel olmayan): toplu soru katmanı
    if (AGG_INTENT.test(qn) && !/\b(taleplerim|talebim)/.test(qn) && /\btalep/.test(qn)) { const ag = aggregate(q, qn); if (ag) return ag; }
    if (/\b(taleplerim|talebim|son talebim|acik talepler|subenin talepleri|sube talepleri|tum talepler)/.test(qn)) return answerTalepler(qn);
    const ent = findEntities(q, qn);
    // Toplu soru: kesin kimlik (kod / numara) yoksa ve soru bir kaydın alanını sormuyorsa sayma / listeleme
    const t0 = ent.list[0];
    if (!(t0 && t0.s >= 100) && !(t0 && t0.s >= 6 && matchField(t0.ds, qn)) && !followUp) { const ag = aggregate(q, qn); if (ag) return ag; }
    // Menü sayfası sorusu: “DASK sigortası olmayan gayrimenkuller”, “satılanlar listesi nerede?”
    if (!(t0 && t0.s >= 6) && !followUp && !wantsIssues) { const pg = sayfaBul(qn); if (pg) return pg; }
    const prev = recOf(ctx);
    let list = ent.list; const top = list[0];
    // Takip sorusu: zayıf eşleşme veya açık bağlam ifadesi varsa önceki kayıt kullanılır
    const asksField = !!(prev && matchField(ctx.ds, qn));
    if (prev && followUp && !top && !asksField && !wantsIssues && Object.keys(SYN).some((d) => matchField(d, qn))) return `${esc(DSETS[ctx.ds].tur)} kayıtlarında bu alan tutulmuyor. ${esc(DSETS[ctx.ds].title(prev))} için sorabileceğiniz alanlar: ${Object.values(SYN[ctx.ds] || {}).map((x) => x[0]).slice(0, 8).join(', ')}.`;
    const useCtx = prev && ((followUp && (!top || top.s < 100)) || ((!top || top.s < 3.5) && (asksField || wantsIssues)));
    if (useCtx) list = [{ ds: ctx.ds, r: prev, s: 999 }];
    if (wantsIssues && !subeMi() && (!list.length || mineQ)) return answerMine();
    if (!list.length) return `Bu soruda bir kayıt bulamadım. Şube adı (ör. “Kadıköy/İstanbul”), proje kodu, görev veya form numarası yazmayı deneyin.<div class="as-ids"><button class="btn btn-sm" data-as-q="yardım">Örnek sorular</button></div>`;
    const best = list[0];
    const close = list.filter((x) => x !== best && x.s >= best.s * 0.85 && (best.s < 100 || x.s === 100)).slice(0, 5);
    if (close.length && !useCtx) {
      return `Birden fazla kayıt eşleşti. Hangisini kastettiniz?<div class="as-choices">${[best, ...close].map((x) => `<button class="as-choice" data-as-pick="${esc(x.ds)}|${esc(ID(x.ds, x.r))}" data-as-q="${esc(q)}"><b>${esc(DSETS[x.ds].title(x.r))}</b><small>${esc(DSETS[x.ds].tur)} · ${esc(DSETS[x.ds].idLbl)}: ${esc(ID(x.ds, x.r))}${x.r.il ? ` · ${esc(x.r.ilce ? `${x.r.ilce}/${x.r.il}` : x.r.il)}` : ''}</small></button>`).join('')}</div>`;
    }
    return answerFor(best.ds, best.r, q, qn, wantsIssues);
  }
  // Menü başlıkları arasında arama: sorudaki anlamlı kelimelerin hepsi başlıkta (veya anahtar kelimelerinde) geçmeli
  const SAYFA_BOS = new Set(['sayfa', 'sayfasi', 'sayfasini', 'ekran', 'ekrani', 'menu', 'menusu', 'menude', 'nerede', 'nerde', 'ac', 'acar', 'git', 'goster', 'listele', 'liste', 'listesi', 'kac', 'tane', 'var', 'mi', 'mu', 'hangi', 'hangileri', 'neler', 'ne', 'nasil', 'bul', 'bana', 'misin', 'lutfen', 've', 'ile', 'icin', 'ilgili', 'su', 'bu', 'toplam', 'sayisi', 'tum', 'butun']);
  function sayfaBul(qn) {
    if (APP.isSubeUser && APP.isSubeUser()) return null;
    const ks = qn.trim().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !SAYFA_BOS.has(w)); if (!ks.length) return null;
    const istek = /\b(sayfa\w*|ekran\w*|menu\w*|nerede|nerde|ac|git)\b/.test(qn); if (ks.length < 2 && !istek) return null;
    const kok = (w) => (w.length > 6 ? w.replace(/(lerin|larin|leri|lari|ler|lar|nin|si|i)$/, '') : w);
    const hits = PAGES.LEAVES.filter((x) => !x.leaf.yonetici || APP.isYonetici()).map((x) => {
      const ad = norm(x.leaf.label); const hay = norm(`${x.leaf.label} ${x.group || ''} ${x.mod.label} ${x.leaf.kw || ''}`);
      if (!ks.every((w) => hay.includes(kok(w)))) return null;
      return { x, p: ks.filter((w) => ad.includes(kok(w))).length * 10 - ad.length / 50 };
    }).filter(Boolean).sort((a, b) => b.p - a.p);
    if (!hits.length || (hits[0].p < 5 && !istek)) return null;
    const sat = (x) => { const l = x.leaf; const href = l.href || `#/m/${x.mod.id}/${l.id}`; let n = null; if (l.ds) { try { n = (l.rows ? l.rows() : l.filter ? DB[l.ds].filter(l.filter) : DB[l.ds]).length; } catch (e) { n = null; } } return { href, n, ad: l.label, yol: [x.mod.label, x.group].filter(Boolean).join(' › ') }; };
    const b = sat(hits[0].x); const diger = hits.slice(1, 5).map((h) => sat(h.x));
    return `<div class="as-q-title">${esc(b.ad)} · <span class="muted">${esc(b.yol)}</span></div>${b.n != null ? `<div class="as-val"><b>${fmtInt(b.n)}</b> kayıt</div>` : ''}<a class="btn btn-sm as-link" href="${b.href}">Sayfayı Aç ${icon('arrowRight', 'sm')}</a>${diger.length ? `<p class="as-note" style="margin-top:10px">Benzer başlıklar</p><ul class="as-list">${diger.map((d) => `<li><a class="as-link" href="${d.href}">${esc(d.ad)}</a>${d.n != null ? `<span class="muted">${fmtInt(d.n)}</span>` : ''}</li>`).join('')}</ul>` : ''}`;
  }
  function answerFor(ds, r, q, qn = qnorm(q), wantsIssues = /\b(eksik|uyari)/.test(qn)) {
    if (wantsIssues) return answerIssues(ds, r);
    const f = matchField(ds, qn);
    if (f) return answerField(ds, r, f.k);
    // Alan bu kayıt türünde yoksa: başka türde var mı? (ör. şube için "iskan" → bağlı bina)
    if (ds === 'subeler' || ds === 'gayrimenkuller') { const b = DB.get('binalar', r.binaId); const bf = b && matchField('binalar', qn); if (bf) return `<p class="as-note">${icon('info', 'sm')} Bu bilgi bağlı bina kartında tutuluyor.</p>${answerField('binalar', b, bf.k)}`; }
    return answerSummary(ds, r, matchField('subeler', qn) || matchField('projeler', qn) ? 'Bu soruyu bu kayıt türünde bir alanla eşleştiremedim; kaydın özeti aşağıda.' : '');
  }

  /* ---------------- Arayüz ---------------- */
  const LSK = 'asistan.log';
  // Örnek sorular: oturumdaki kişinin aktif işlerinden üretilir (görevleri, projeleri, sorumlu olduğu şubeler, talepleri)
  const examples = () => {
    if (!DB.hasData()) return [];
    const me = DB.ME.ad; const out = [];
    const add = (q) => { if (q && !out.includes(q) && out.length < 4) out.push(q); };
    if (APP.isSubeUser && APP.isSubeUser()) {
      const ts = APP.subeTalepler().slice().sort((a, b) => (a.tarih < b.tarih ? 1 : -1)); const acik = ts.filter((t) => t.durum === 'Açık');
      add('Şubenin açık talepleri neler?');
      if (acik[0]) add(`${acik[0].talepNo} durumu ne?`);
      const s = DB.ME.subeKod ? DB.get('subeler', DB.ME.subeKod) : null; if (s) add(`${s.ad.replace(/\s*Şubesi$/i, '')} şubesi çalışma ruhsatı var mı?`);
      if (ts[0]) add('Son talebim ne durumda?');
      return out;
    }
    const gor = DB.gorevler.filter((g) => g.isEmriSahibi === me && PAGES.sla(g)?.open).sort((a, b) => (a.hedef < b.hedef ? -1 : 1));
    const pr = DB.projeler.filter((p) => [p.mimar, p.insaatMuh, p.makinaMuh, p.elektrikMuh].includes(me) && ['Devam Ediyor', 'Proje Tanımlandı', 'Beklemede'].includes(p.statu));
    const my = window.KURAL ? KURAL.mine() : [];
    const subeMine = DB.subeler.filter((s) => [s.sorumluMimar, s.sorumluInsaat, s.sorumluMekanik, s.sorumluElektrik].includes(me));
    if (gor[0]) add(`${gor[0].gorevNo} hedef tarihi ne zaman?`);
    if (pr[0]) add(`${pr[0].kod} bütçesi ne kadar?`);
    if (my.length) add('Eksik verilerim neler?');
    if (subeMine[0]) add(`${subeMine[0].ad.replace(/\s*Şubesi$/i, '')} şubesi çalışma ruhsatı var mı?`);
    if (DB.isEmirleri.some((e) => PAGES.canAssign(e) && PAGES.atamaBekliyor(e))) add('En boş firma hangisi?');
    if (APP.isYonetici && APP.isYonetici()) { const sub = (APP.subordinates ? APP.subordinates() : []).find((u) => u.tip !== 'Şube'); if (sub) add(`${sub.ad}'a şu notu ilet: haftalık iş durumunu paylaş`); }
    if (window.AFET && AFET.rainAlerts().length) add('Bu hafta yüksek yağış alacak şubeler hangileri?');
    if (pr[1]) add(`${pr[1].kod} ilerleme yüzde kaç?`);
    // İşi olmayan kullanıcılar için genel örnekler
    const s = DB.subeler.find((x) => x.tip === 'ŞUBE' && x.ad.includes('/')); const p = DB.projeler.find((x) => Number(x.m2));
    if (s) add(`${s.ad.replace(/\s*Şubesi$/i, '')} şubesi çalışma ruhsatı var mı?`);
    if (p) add(`${p.kod} metrekaresi kaç?`);
    add('En boş firma hangisi?');
    return out;
  };
  let el = null; let hoverT = 0;
  const hasChat = () => !!el.querySelector('.as-msg');
  const syncTrash = () => { const has = hasChat() || el.querySelector('.as-in').value.trim() !== ''; el.querySelector('[data-as=clear]').classList.toggle('show', has); };
  function bubble(who, html) {
    const box = el.querySelector('.as-msgs'); box.querySelector('.as-empty')?.remove();
    const d = document.createElement('div'); d.className = `as-msg ${who}`; d.innerHTML = html; box.appendChild(d); box.scrollTop = box.scrollHeight; syncTrash(); return d;
  }
  function ask(q, pickDsId, origQ) {
    q = String(q || '').trim(); if (!q) return;
    bubble('me', esc(q));
    let html;
    try {
      if (pickDsId) { const [ds, id] = pickDsId.split('|'); const r = DB.get(ds, id); html = r ? answerFor(ds, r, origQ || q) : 'Kayıt bulunamadı.'; }
      else html = respond(q);
    } catch (e) { console.error(e); html = `Bu soruyu işlerken bir hata oluştu: ${esc(e.message)}`; }
    bubble('bot', html);
    const log = DB.LS.get(LSK, []); log.push({ q, t: Date.now() }); DB.LS.set(LSK, log.slice(-30));
  }
  function renderEmpty() {
    const box = el.querySelector('.as-msgs');
    const hasD = DB.hasData();
    const ex = hasD ? examples() : [];
    const desc = !hasD
      ? 'Henüz veri yüklenmedi. Veri dosyanızı yükledikten sonra şube, bina, gayrimenkul, proje, görev, form ve firma kayıtlarını sorabilirsiniz.'
      : (APP.isSubeUser && APP.isSubeUser() ? 'Şubenizin taleplerini ve şube bilgilerini sorabilirsiniz.' : 'Aşağıdaki sorular sizin aktif işlerinizden hazırlandı. Şube, bina, gayrimenkul, proje, görev, form ve firma kayıtlarını sorabilirsiniz.');
    box.innerHTML = `<div class="as-empty"><div class="as-ill">${icon('compass', 'lg')}</div><b>Merhaba ${esc(String(DB.ME.ad || '').split(' ')[0])}, ne öğrenmek istersiniz?</b><p>${desc}</p>${ex.length ? `<div class="as-chips" data-notc>${ex.map((x) => `<button class="chip" data-as-q="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''}</div>`;
    syncTrash();
  }
  function open() { if (el.classList.contains('open')) return; NT.close(); if (!hasChat()) renderEmpty(); el.classList.add('open'); if (window.HAREKET) HAREKET.panel(el.querySelector('.as-panel'), el.querySelector('.as-fab'), true); el.querySelector('.as-fab').setAttribute('aria-expanded', 'true'); setTimeout(() => el.querySelector('.as-in').focus(), 60); }
  function close() { if (!el.classList.contains('open')) return; el.classList.remove('open'); if (window.HAREKET) HAREKET.panel(el.querySelector('.as-panel'), el.querySelector('.as-fab'), false); el.querySelector('.as-fab').setAttribute('aria-expanded', 'false'); }
  AS.open = open; AS.close = close; AS.toggle = () => (el && el.classList.contains('open') ? close() : open());
  AS.ask = (q) => { if (!el) return null; open(); ask(q); return el.querySelector('.as-msg.bot:last-child'); };
  AS.answer = (q) => respond(q); // test ve otomasyon için: yalnızca cevap HTML'i
  AS.context = () => ctx;
  AS.match = (q) => findEntities(q, qnorm(q)).list.slice(0, 6).map((x) => [x.ds, ID(x.ds, x.r), +x.s.toFixed(2)]); // test için: eşleşen kayıtlar ve puanları
  AS.init = () => {
    if (document.querySelector('.asistan')) { el = document.querySelector('.asistan'); return; }
    el = document.createElement('div'); el.className = 'asistan';
    el.innerHTML = `<button class="nt-fab" type="button" aria-label="Notlarım" aria-expanded="false" title="Notlarım">${icon('edit', 'sm')}</button><button class="as-fab" aria-label="Portal Asistanı" aria-expanded="false" title="Portal Asistanı (üzerinde 2 sn bekleyince açılır)">${icon('compass')}<span>Asistan</span></button>
      <section class="as-panel" role="dialog" aria-label="Portal Asistanı">
        <header class="as-head"><span class="as-logo">${icon('compass', 'sm')}</span><div><b>Portal Asistanı</b><small>Kayıt ve alan kimliğiyle eşleştirir</small></div><span class="grow"></span><button class="icon-btn sm as-trash" data-as="clear" title="Sohbeti temizle" aria-label="Sohbeti temizle">${icon('trash', 'sm')}</button><button class="icon-btn sm" data-as="close" title="Kapat (Esc)" aria-label="Kapat">${icon('x', 'sm')}</button></header>
        <div class="as-msgs" aria-live="polite"></div>
        <form class="as-form"><input class="input as-in" placeholder="Bir soru yazın…" aria-label="Soru" maxlength="300" autocomplete="off"><button class="btn btn-primary" type="submit" aria-label="Gönder">${icon('send', 'sm')}</button></form>
      </section>
      <section class="nt-panel" role="dialog" aria-label="Notlarım">
        <header class="as-head"><span class="as-logo">${icon('edit', 'sm')}</span><div><b>Notlarım</b><small>Siz silene kadar bu tarayıcıda saklanır</small></div><span class="grow"></span><button class="icon-btn sm" data-nt="new" title="Yeni not" aria-label="Yeni not">${icon('plus', 'sm')}</button><button class="icon-btn sm nt-del" data-nt="del" title="Notu sil" aria-label="Notu sil">${icon('trash', 'sm')}</button><button class="icon-btn sm" data-nt="close" title="Kapat (Esc)" aria-label="Kapat">${icon('x', 'sm')}</button></header>
        <div class="nt-body"><nav class="nt-side" aria-label="Notlar"></nav><div class="nt-edit"></div></div>
      </section>`;
    document.body.appendChild(el); renderEmpty(); NT.bind(); { const kok = el; OTURUM.dinle(kok, () => { if (el === kok && kok.classList.contains('notes')) ntFlush(); return false; }); }
    const fab = el.querySelector('.as-fab');
    fab.onclick = () => { clearTimeout(hoverT); fab.classList.remove('arming'); el.classList.contains('open') ? close() : open(); };
    // Düğmenin üzerinde 2 saniye beklenirse pencere açılır
    fab.addEventListener('mouseenter', () => { clearTimeout(hoverT); fab.classList.add('arming'); hoverT = setTimeout(() => { fab.classList.remove('arming'); open(); }, 2000); });
    fab.addEventListener('mouseleave', () => { clearTimeout(hoverT); fab.classList.remove('arming'); });
    el.querySelector('.as-form').onsubmit = (e) => { e.preventDefault(); const i = el.querySelector('.as-in'); const q = i.value; i.value = ''; ask(q); syncTrash(); };
    el.querySelector('.as-in').addEventListener('input', syncTrash);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-as]');
      if (b) { if (b.dataset.as === 'close') close(); else { ctx = null; el.querySelector('.as-in').value = ''; renderEmpty(); } return; }
      const p = e.target.closest('[data-as-pick]'); if (p) { const [pds, pid] = p.dataset.asPick.split('|'); const pr = DB.get(pds, pid); ask(pr ? DSETS[pds].title(pr) : pid, p.dataset.asPick, p.dataset.asQ); return; }
      const c = e.target.closest('[data-as-q]'); if (c) { ask(c.dataset.asQ); return; }
      if (e.target.closest('a.as-link') && window.innerWidth < 900) close();
    });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.classList.contains('open')) { e.stopPropagation(); close(); } });
  };
  // Sayfanın herhangi bir yerine (asistan penceresi dışında) çift tıklayınca asistan kapanır
  document.addEventListener('dblclick', (e) => { if (el && !e.target.closest('.asistan')) { if (el.classList.contains('open')) close(); NT.close(); } });

  /* ---------------- Notlarım ----------------
     Asistan düğmesinin solundaki küçük düğme, asistanla aynı boyutta bir not penceresi açar.
     Solda not listesi (her not bir düğme), + ile yeni not. Notlar kişiye göre tarayıcıda, silinene kadar saklanır. */
  const NT = {}; AS.notes = NT;
  const ntKey = () => `notlarim.${DB.ME.sicil || 'anon'}`;
  const ntAll = () => DB.LS.get(ntKey(), []);
  const ntSave = (l) => DB.LS.set(ntKey(), l);
  let ntCur = null; let ntT = null;
  const ntTitle = (n) => (n.baslik || '').trim() || (n.metin || '').trim().split('\n')[0].slice(0, 60) || 'Yeni not';
  const ntWhen = (z) => { const d = new Date(z); const t = new Date(); return d.toDateString() === t.toDateString() ? d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: '2-digit' }); };
  const ntEmpty = (n) => !(n.baslik || '').trim() && !(n.metin || '').trim();
  // Boş bırakılan notlar listede birikmez
  function ntPrune(keep) { const l = ntAll(); const k = l.filter((n) => n.id === keep || !ntEmpty(n)); if (k.length !== l.length) ntSave(k); return k; }
  // Sıra: sabitlenenler üstte; her grupta kullanıcının sürükleyerek verdiği sıra korunur
  const ntOrder = (l) => l.filter((n) => n.sabit).concat(l.filter((n) => !n.sabit));
  const ntRenk = (n) => (/^#[0-9a-f]{6}$/i.test(n.renk || '') ? n.renk : '');
  function ntSide() {
    const l = ntOrder(ntAll()); const side = el.querySelector('.nt-side');
    el.querySelector('.nt-del').disabled = !ntCur;
    side.innerHTML = l.map((n) => { const r = ntRenk(n); return `<div class="nt-item ${n.id === ntCur ? 'active' : ''} ${n.sabit ? 'pinned' : ''} ${r ? 'clr' : ''}" data-nt-id="${esc(n.id)}" ${r ? `style="--nc:${r}"` : ''}><button type="button" class="nt-clr" data-nt="renk" title="Renk seç" aria-label="${esc(ntTitle(n))}: renk seç"></button><button type="button" class="nt-open" title="${esc(ntTitle(n))} · sürükleyerek sıralayın (Alt + ↑ ↓)"><b>${esc(ntTitle(n))}</b><small>${esc(ntWhen(n.zaman))}</small></button><button type="button" class="nt-star ${n.sabit ? 'on' : ''}" data-nt="sabit" aria-pressed="${!!n.sabit}" title="${n.sabit ? 'Sabitlemeyi kaldır' : 'Üste sabitle'}" aria-label="${esc(ntTitle(n))}: ${n.sabit ? 'sabitlemeyi kaldır' : 'üste sabitle'}">${icon('star', 'sm')}</button></div>`; }).join('');
  }
  // Yazılanı hemen kaydeder (not değiştirirken, sıralarken veya kapatırken son harfler kaybolmasın)
  function ntFlush() {
    clearTimeout(ntT); const t = el.querySelector('.nt-text'); if (!t) return; const b = el.querySelector('.nt-title').value;
    const l = ntAll(); const x = l.find((y) => y.id === t.dataset.id); if (!x || (x.metin === t.value && x.baslik === b)) return;
    x.metin = t.value; x.baslik = b; x.zaman = new Date().toISOString(); ntSave(l);
  }
  function ntEdit() {
    const box = el.querySelector('.nt-edit'); const n = ntAll().find((x) => x.id === ntCur);
    if (!n) { box.innerHTML = `<div class="as-empty"><div class="as-ill">${icon('edit', 'lg')}</div><b>Henüz not yok</b><p>Yeni bir not açmak için <b>+</b> düğmesine basın.</p></div>`; return; }
    box.innerHTML = `<div class="nt-head"><input class="input nt-title" placeholder="Başlık" maxlength="80" value="${esc(n.baslik || '')}" aria-label="Not başlığı"><button type="button" class="nt-star ${n.sabit ? 'on' : ''}" data-nt="sabit" aria-pressed="${!!n.sabit}" title="${n.sabit ? 'Sabitlemeyi kaldır' : 'Üste sabitle'}" aria-label="${n.sabit ? 'Sabitlemeyi kaldır' : 'Üste sabitle'}">${icon('star', 'sm')}</button></div><textarea class="textarea nt-text" data-id="${esc(n.id)}" placeholder="Notunuzu yazın…" aria-label="Not">${esc(n.metin || '')}</textarea>`;
    const put = () => { clearTimeout(ntT); ntT = setTimeout(() => { ntFlush(); if (!nd) ntSide(); }, 250); };
    box.querySelector('.nt-title').oninput = put; box.querySelector('.nt-text').oninput = put;
  }
  function ntNew() {
    ntFlush(); const l = ntPrune(null); const n = { id: `N${Date.now().toString(36)}`, baslik: '', metin: '', zaman: new Date().toISOString() };
    l.unshift(n); ntSave(l); ntCur = n.id; ntSide(); ntEdit(); setTimeout(() => { const t = el.querySelector('.nt-text'); if (t) t.focus(); }, 30);
  }
  function ntPick(id) { ntFlush(); ntPrune(id); ntCur = id; ntSide(); ntEdit(); }
  function ntPin(id) {
    ntFlush(); const l = ntAll(); const n = l.find((x) => x.id === id); if (!n) return; n.sabit = !n.sabit; ntSave(ntOrder(l)); ntSide();
    const s = el.querySelector('.nt-head .nt-star'); if (s && id === ntCur) { s.classList.toggle('on', n.sabit); s.setAttribute('aria-pressed', n.sabit); s.title = n.sabit ? 'Sabitlemeyi kaldır' : 'Üste sabitle'; s.setAttribute('aria-label', s.title); }
  }
  // Ekrandaki sırayı kaydeder; sabitlenenler her zaman üstte kalır
  function ntSaveOrder() { const ids = [...el.querySelectorAll('.nt-side .nt-item')].map((x) => x.dataset.ntId); const l = ntAll(); const at = (n) => { const i = ids.indexOf(n.id); return i < 0 ? 1e6 : i; }; l.sort((a, b) => at(a) - at(b)); ntSave(ntOrder(l)); }

  /* Not sıralama: farede sürükleyerek, dokunmatikte 0,3 sn basılı tutup sürükleyerek */
  let nd = null; let ntClickBlock = false;
  function ntDragBind() {
    const side = el.querySelector('.nt-side');
    const yer = (x, y) => {
      if (!nd || !nd.on) return; const its = [...side.querySelectorAll('.nt-item')].filter((i) => i !== nd.it && i.classList.contains('pinned') === nd.it.classList.contains('pinned'));
      if (!its.length) return; const nx = its.find((i) => { const r = i.getBoundingClientRect(); return y < r.top + r.height / 2; });
      if (nx) { if (nx.previousElementSibling !== nd.it) side.insertBefore(nd.it, nx); } else { const son = its[its.length - 1]; if (son.nextElementSibling !== nd.it) son.after(nd.it); }
    };
    const es = UI.edgeScroll(() => side, yer);
    const basla = () => { ntFlush(); nd.on = true; nd.it.classList.add('dragging'); side.classList.add('sorting'); };
    const bitir = (iptal) => { const x = nd; nd = null; if (!x) return; clearTimeout(x.hold); es.stop(); if (!x.on) return; x.it.classList.remove('dragging'); side.classList.remove('sorting'); ntClickBlock = true; setTimeout(() => { ntClickBlock = false; }, 60); if (!iptal) ntSaveOrder(); ntSide(); };
    side.addEventListener('pointerdown', (e) => {
      const it = e.target.closest('.nt-item'); if (!it || e.button !== 0 || e.target.closest('[data-nt]')) return;
      nd = { it, x: e.clientX, y: e.clientY, on: false, touch: e.pointerType !== 'mouse' };
      if (nd.touch) nd.hold = setTimeout(() => { if (nd && !nd.on) { basla(); if (navigator.vibrate) navigator.vibrate(15); } }, 300);
    });
    window.addEventListener('pointermove', (e) => {
      if (!nd) return;
      if (!nd.on) { const u = Math.hypot(e.clientX - nd.x, e.clientY - nd.y); if (nd.touch) { if (u > 8) { clearTimeout(nd.hold); nd = null; } return; } if (u < 5) return; basla(); }
      e.preventDefault(); es.move(e.clientX, e.clientY); yer(e.clientX, e.clientY);
    }, { passive: false });
    window.addEventListener('pointerup', () => bitir(false)); window.addEventListener('pointercancel', () => bitir(true));
    side.addEventListener('touchmove', (e) => { if (nd && nd.on) e.preventDefault(); }, { passive: false });
    side.addEventListener('contextmenu', (e) => { if (nd) e.preventDefault(); });
    side.addEventListener('keydown', (e) => {
      if (!e.altKey || !['ArrowUp', 'ArrowDown'].includes(e.key)) return; const it = e.target.closest('.nt-item'); if (!it) return; e.preventDefault(); e.stopPropagation();
      const k = e.key === 'ArrowUp' ? it.previousElementSibling : it.nextElementSibling; if (!k || k.classList.contains('pinned') !== it.classList.contains('pinned')) return;
      if (e.key === 'ArrowUp') k.before(it); else k.after(it); const id = it.dataset.ntId; ntSaveOrder(); ntSide(); const o = side.querySelector(`[data-nt-id="${CSS.escape(id)}"] .nt-open`); if (o) o.focus();
    });
  }

  /* Renk çarkı: açı = ton, merkezden uzaklık = canlılık, kaydırıcı = parlaklık */
  const HAZIR = ['#e34948', '#eb6834', '#eda100', '#1baf7a', '#2a9d8f', '#2a78d6', '#6250d6', '#e87ba4'];
  const hsv2hex = (h, s0, v) => { const f = (n) => { const k = (n + h / 60) % 6; return Math.round((v - v * s0 * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, '0'); }; return `#${f(5)}${f(3)}${f(1)}`; };
  const hex2hsv = (x) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16) / 255); const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b); const h = !d ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, mx ? d / mx : 0, mx]; };
  let ntWheelOff = null;
  const ntWheelClose = () => { if (ntWheelOff) ntWheelOff(); };
  function ntWheel(id) {
    ntWheelClose(); const panel = el.querySelector('.nt-panel'); const it = () => panel.querySelector(`.nt-item[data-nt-id="${CSS.escape(id)}"]`); const n0 = ntAll().find((x) => x.id === id); if (!n0 || !it()) return;
    let [h, sa, v] = hex2hsv(ntRenk(n0) || '#3388ff');
    const w = document.createElement('div'); w.className = 'nt-wheel'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Not rengi');
    w.innerHTML = `<div class="nw-c" tabindex="0" role="slider" aria-label="Renk çarkı (ok tuşlarıyla değişir)"><i class="nw-k"></i></div><label class="nw-v"><span>Parlaklık</span><input type="range" min="25" max="100" aria-label="Parlaklık"></label><div class="nw-p">${HAZIR.map((x) => `<button type="button" data-hz="${x}" style="background:${x}" aria-label="Renk ${x}"></button>`).join('')}</div><div class="nw-f"><button type="button" class="btn btn-sm btn-ghost" data-nw="sil">Rengi Kaldır</button><button type="button" class="btn btn-sm btn-primary" data-nw="tamam">Tamam</button></div>`;
    panel.appendChild(w); const cark = w.querySelector('.nw-c'), top = w.querySelector('.nw-k'), rng = w.querySelector('input');
    const pr = panel.getBoundingClientRect(), ir = it().getBoundingClientRect(); w.style.left = `${Math.max(8, Math.min(ir.left - pr.left + 18, panel.clientWidth - w.offsetWidth - 8))}px`; w.style.top = `${Math.max(8, Math.min(ir.top - pr.top, panel.clientHeight - w.offsetHeight - 8))}px`;
    const ciz = () => { const a = h * Math.PI / 180; top.style.left = `${50 + Math.sin(a) * sa * 50}%`; top.style.top = `${50 - Math.cos(a) * sa * 50}%`; top.style.background = hsv2hex(h, sa, v); cark.style.setProperty('--k', 1 - v); rng.value = Math.round(v * 100); cark.setAttribute('aria-valuetext', hsv2hex(h, sa, v)); };
    const yaz = (r) => { const l = ntAll(); const n = l.find((x) => x.id === id); if (!n) return; if (r) n.renk = r; else delete n.renk; ntSave(l); const i = it(); if (i) { i.classList.toggle('clr', !!r); if (r) i.style.setProperty('--nc', r); else i.style.removeProperty('--nc'); } };
    const sec = (e) => { const r = cark.getBoundingClientRect(); const dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2; h = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360; sa = Math.min(1, Math.hypot(dx, dy) / (r.width / 2)); ciz(); yaz(hsv2hex(h, sa, v)); };
    let tut = false; const mv = (e) => { if (tut) { e.preventDefault(); sec(e); } }, up = () => { tut = false; };
    cark.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; tut = true; cark.focus({ preventScroll: true }); sec(e); }); window.addEventListener('pointermove', mv, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    cark.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key]; if (!d) return; e.preventDefault(); h = (h + d[0] + 360) % 360; sa = Math.max(0, Math.min(1, sa + d[1])); ciz(); yaz(hsv2hex(h, sa, v)); });
    rng.oninput = () => { v = rng.value / 100; ciz(); yaz(hsv2hex(h, sa, v)); };
    w.addEventListener('click', (e) => { const z = e.target.closest('[data-hz]'); if (z) { [h, sa, v] = hex2hsv(z.dataset.hz); ciz(); yaz(z.dataset.hz); return; } const b = e.target.closest('[data-nw]'); if (b) { if (b.dataset.nw === 'sil') yaz(''); ntWheelClose(); } });
    const dis = (e) => { if (!w.contains(e.target) && !e.target.closest('.nt-clr')) ntWheelClose(); };
    document.addEventListener('pointerdown', dis, true); w.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); ntWheelClose(); } });
    ntWheelOff = () => { ntWheelOff = null; document.removeEventListener('pointerdown', dis, true); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); w.remove(); const o = it() && it().querySelector('.nt-clr'); if (o && el.classList.contains('notes')) o.focus({ preventScroll: true }); };
    w.dataset.id = id; ciz(); cark.focus({ preventScroll: true });
  }
  NT.open = () => {
    if (!el || el.classList.contains('notes')) return;
    close(); const l = ntOrder(ntAll()); if (!l.some((n) => n.id === ntCur)) ntCur = l.length ? l[0].id : null;
    el.classList.add('notes'); el.querySelector('.nt-fab').setAttribute('aria-expanded', 'true'); ntSide(); ntEdit(); if (window.HAREKET) HAREKET.panel(el.querySelector('.nt-panel'), el.querySelector('.nt-fab'), true);
    if (!ntCur) ntNew(); else setTimeout(() => { const t = el.querySelector('.nt-text'); if (t) t.focus(); }, 60);
  };
  NT.close = () => { if (!el || !el.classList.contains('notes')) return; ntWheelClose(); ntFlush(); ntPrune(null); el.classList.remove('notes'); if (window.HAREKET) HAREKET.panel(el.querySelector('.nt-panel'), el.querySelector('.nt-fab'), false); el.querySelector('.nt-fab').setAttribute('aria-expanded', 'false'); };
  NT.list = ntAll;
  NT.bind = () => {
    el.querySelector('.nt-fab').onclick = () => (el.classList.contains('notes') ? NT.close() : NT.open());
    ntDragBind();
    el.querySelector('.nt-panel').addEventListener('click', (e) => {
      if (ntClickBlock) return;
      const b = e.target.closest('[data-nt]');
      if (b) {
        const a = b.dataset.nt;
        if (a === 'close') NT.close();
        if (a === 'new') ntNew();
        const nid = (b.closest('.nt-item') || { dataset: {} }).dataset.ntId || ntCur;
        if (a === 'sabit') ntPin(nid);
        if (a === 'renk') { const acik = el.querySelector('.nt-wheel'); if (acik && acik.dataset.id === nid) ntWheelClose(); else ntWheel(nid); }
        if (a === 'del') {
          clearTimeout(ntT); const l = ntOrder(ntAll()); const i = l.findIndex((x) => x.id === ntCur); if (i < 0) return; const [gone] = l.splice(i, 1); ntSave(l);
          ntCur = l.length ? l[Math.min(i, l.length - 1)].id : null; ntSide(); ntEdit();
          if (!ntEmpty(gone)) UI.toast(`“${esc(ntTitle(gone))}” notu silindi`, { action: 'Geri Al', ms: 8000, onAction: () => { const m = ntAll(); m.splice(Math.min(i, m.length), 0, gone); ntSave(m); if (el.classList.contains('notes')) ntPick(gone.id); } });
        }
        return;
      }
      const it = e.target.closest('[data-nt-id]'); if (it) ntPick(it.dataset.ntId);
    });
    el.querySelector('.nt-panel').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); NT.close(); } });
  };
  // Kullanıcı değişince örnek sorular yenilenir
  AS.reset = () => { if (!el) return; NT.close(); ntCur = null; ctx = null; if (!hasChat()) renderEmpty(); };
})();
