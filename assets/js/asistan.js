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
    },
    binalar: {
      iskanBelgesi: ['iskan belgesi', 'iskan'], iskanTarihi: ['iskan tarihi'], toplamAlan: ['toplam alan', 'metrekare', 'm2', 'm²', 'alan'], yanginMerdiveni: ['yangın merdiveni'],
      mulkiyet: ['mülkiyet', 'kiralık mı', 'kiralik mi', 'banka malı mı'], yapimYili: ['yapım yılı', 'bina yaşı', 'kaç yaşında', 'ne zaman yapıldı'], depremIvme: ['deprem ivmesi', 'deprem', 'ivme'], katSayisi: ['kat sayısı', 'kaç kat'],
    },
    projeler: {
      m2: ['metrekare', 'm2', 'm²', 'alan'], statu: ['statü', 'durum'], ilerleme: ['ilerleme', 'yüzde kaç', 'tamamlanma oranı'], butce: ['bütçe'], gerceklesen: ['gerçekleşen', 'harcama', 'harcanan'],
      taahhut: ['taahhüt', 'onaylı satın alma'], mimar: ['mimar'], gecici: ['geçici kabul'], hedefBitis: ['hedef bitiş', 'bitiş tarihi', 'ne zaman bitecek'], etapTarihi: ['etap tarihi', 'etap'], insaatMuh: ['inşaat mühendisi'],
    },
    gayrimenkuller: { alan: ['metrekare', 'm2', 'm²', 'alan'], kiraBedeli: ['aylık kira', 'kira bedeli', 'kira'], depremIvme: ['deprem ivmesi', 'deprem', 'ivme'], kullanim: ['kullanım durumu'], tapuNo: ['tapu'], mulkiyet: ['mülkiyet', 'kiralık mı'] },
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
    gorevler: { sla: { l: 'SLA Durumu', f: (r) => { const s = PAGES.sla(r); return s ? s.label : ''; } } },
  };
  const UNIT = { m2: 'm²', alan: 'm²', toplamAlan: 'm²', depremIvme: 'g' };
  const STOP = new Set(['var', 'mi', 'mu', 'mı', 'mü', 'kac', 'kaç', 'nedir', 'kim', 'kimdir', 'ne', 'kadar', 'nasil', 'hangi', 'hangisi', 'peki', 'bu', 'su', 'o', 'icin', 'ile', 've', 'ya', 'da', 'de', 'bana', 'goster', 'soyle', 'acaba', 'bilgisi', 'nin', 'nun', 'in', 'un', 'yok', 'bir', 'olan', 'en', 'tum', 'hepsi', 'lutfen', 'merhaba', 'bunun', 'onun', 'ayni', 'kaydin', 'kayit', 'neler', 'nerede', 'zaman', 'veri', 'verileri', 'verilerim', 'eksik', 'eksikleri', 'eksikler', 'uyari', 'uyarilar']);

  /* ---------------- Metin işleme ---------------- */
  // Kesme işaretinden sonrası (ek) atılır: "m2'si" → "m2", "Kadıköy'deki" → "kadıköy"
  const clean = (q) => String(q).replace(/['’`´]\p{L}*/gu, ' ');
  const qnorm = (q) => ` ${norm(clean(q)).replace(/[^a-z0-9/²\s-]/g, ' ').replace(/\s+/g, ' ').trim()} `;
  const toks = (s) => norm(clean(s)).split(/[^a-z0-9-]+/).map((t) => t.replace(/^-+|-+$/g, '')).filter(Boolean);
  const SUFFIX = ['larindaki', 'lerindeki', 'sindaki', 'sindeki', 'larinin', 'lerinin', 'larini', 'lerini', 'sinin', 'sunun', 'daki', 'deki', 'taki', 'teki', 'nin', 'nun', 'lari', 'leri', 'si', 'su', 'da', 'de', 'ta', 'te', 'in', 'un', 'i', 'u'];
  const stem = (t) => { if (t.length < 5 || /\d/.test(t)) return t; for (const s of SUFFIX) if (t.endsWith(s) && t.length - s.length >= 3) return t.slice(0, -s.length); return t; };
  const hasPhrase = (qn, p) => { const pn = ` ${norm(p).replace(/[^a-z0-9/²\s-]/g, ' ').trim()}`; return qn.includes(pn); };

  /* ---------------- Kayıt dizini (TF-IDF benzeri puanlama) ---------------- */
  let IDX = null; let IDX_SIG = '';
  const sig = () => Object.keys(DSETS).map((d) => DB[d].length).join(',');
  function index() {
    if (IDX && IDX_SIG === sig()) return IDX;
    IDX = {}; IDX_SIG = sig(); const keys = new Map();
    Object.entries(DSETS).forEach(([ds, d]) => {
      const df = new Map(); const recs = DB[ds].map((r) => { const ts = new Set(d.fields.flatMap((f) => toks(r[f] == null ? '' : r[f]))); ts.forEach((t) => df.set(t, (df.get(t) || 0) + 1)); const k = norm(r[d.key]); if (k) { if (!keys.has(k)) keys.set(k, []); keys.get(k).push({ ds, r }); } return { r, ts, full: norm(clean(r[d.fields[1]] || '')).replace(/[^a-z0-9/²\s-]/g, ' ').replace(/\s+/g, ' ').trim(), ad: norm(clean(r[d.fields[1]] || '')).replace(/\b(subesi|sube|binasi|bina|projesi)\b/g, '').replace(/\s+/g, ' ').trim() }; });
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
    const hinted = new Set(Object.keys(DSETS).filter((ds) => DSETS[ds].hint.some((h) => qt.some((t) => t === h || stem(t) === h || t.startsWith(h)))));
    Object.entries(DSETS).forEach(([ds, d]) => {
      const { recs, df, n } = ix[ds]; const hint = hinted.has(ds);
      const qs = qt.filter((t) => !(d.hint.includes(t) || d.hint.includes(stem(t))) || d.fields.length > 0);
      if (!qs.length) return;
      recs.forEach((x) => {
        let s = 0; let matched = 0;
        qs.forEach((t) => {
          const st = stem(t); let best = 0;
          x.ts.forEach((rt) => { const idf = Math.log(1 + n / (df.get(rt) || 1)); if (rt === t || rt === st) best = Math.max(best, idf); else if ((t.length >= 4 && rt.startsWith(t)) || (rt.length >= 4 && (t.startsWith(rt) || st.startsWith(rt)))) best = Math.max(best, idf * 0.7); });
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
    return { list: dedupe(hits).sort((a, b) => b.s - a.s), qt };
  }
  const dedupe = (hs) => { const m = new Map(); hs.forEach((h) => { const k = `${h.ds}:${h.r[DSETS[h.ds].key]}`; if (!m.has(k) || m.get(k).s < h.s) m.set(k, h); }); return [...m.values()]; };

  /* ---------------- Cevap üretimi ---------------- */
  let ctx = null; // son konuşulan kayıt { ds, id }
  const recOf = (c) => (c ? DB.get(c.ds, c.id) : null);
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
  const linkBtn = (ds, r) => `<a class="btn btn-sm as-link" href="${DSETS[ds].route(r)}">${esc(DSETS[ds].link)} ${icon('arrowRight', 'sm')}</a>`;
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
    return `<div class="as-q-title">Eksik Verileriniz · <span class="muted">${esc(DB.ME.disiplin)}</span></div><div class="as-val"><b>${fmtInt(my.length)} kayıtta ${fmtInt(alan)} eksik alan</b></div><ul class="as-list">${my.slice(0, 6).map((x) => `<li>${icon('alert', 'sm')}<span><a href="${x.route}">${esc(x.kayit)}</a> <small class="muted">· ${esc(x.its.map((i) => i.l).join(', '))}</small></span></li>`).join('')}</ul>${my.length > 6 ? `<p class="as-note">… ve ${fmtInt(my.length - 6)} kayıt daha</p>` : ''}<a class="btn btn-sm as-link" href="#/eksik">Eksik Verilerim ekranını aç ${icon('arrowRight', 'sm')}</a>`;
  }
  function answerFirms() {
    const t = PAGES.firmTiers(DB.firmalar.filter((f) => f.aktif !== 'Pasif'));
    if (!t.length) return 'Tanımlı aktif firma yok. Talep Yönetimi › Firmalar ve İş Yükü ekranından firma ekleyin.';
    const cls = ['success', 'warning', 'danger'];
    return `<div class="as-q-title">Firma İş Yükü · <span class="muted">hakedişi girilmemiş işler</span></div><div class="as-val"><b>En boş firma: ${esc(t[0].ad)}</b> <span class="badge success">${fmtInt(t[0].load)} iş</span></div><ul class="as-list">${t.slice(0, 6).map((f) => `<li><span class="badge ${cls[f.tier] || ''} plain">${fmtInt(f.load)} iş</span><span>${esc(f.ad)} <small class="muted">· Firma ID: ${esc(f.id)}</small></span></li>`).join('')}</ul><a class="btn btn-sm as-link" href="#/m/talep/firmalar">Firmalar ve İş Yükü ${icon('arrowRight', 'sm')}</a>`;
  }
  const HELP = `Kayıtlar hakkında doğal Türkçe sorular sorabilirsiniz. Örnekler:<ul class="as-list"><li>${icon('store', 'sm')}<span>“Kadıköy/İstanbul şubesi çalışma ruhsatı var mı?”</span></li><li>${icon('crane', 'sm')}<span>“<i>Proje kodu</i> metrekaresi kaç?”, ardından “peki bütçesi?”</span></li><li>${icon('alert', 'sm')}<span>“Eksik verilerim neler?” veya bir kayıttan sonra “eksik verileri neler?”</span></li><li>${icon('users', 'sm')}<span>“En boş firma hangisi?”</span></li></ul>Cevapta eşleşen <b>Kayıt ID</b> ve <b>Alan ID</b> gösterilir; karta tek tıkla gidebilirsiniz.`;

  // Kullanıcının (kapsamındaki) talepleri: şube kullanıcıları için kapsam seçimine göre, diğerleri için kendi açtıkları
  function answerTalepler(qn) {
    const ts = (APP.isSubeUser && APP.isSubeUser() ? APP.subeTalepler() : DB.talepler.filter((t) => t.talepEden === DB.ME.ad)).slice().sort((a, b) => (a.tarih < b.tarih ? 1 : -1));
    if (!ts.length) return 'Kapsamınızda talep bulunmuyor. Sol menüden yeni ürün veya bakım / onarım / arıza talebi açabilirsiniz.';
    if (/son talebim/.test(qn)) { const t = ts[0]; ctx = { ds: 'talepler', id: t.talepNo }; return answerField('talepler', t, 'durum'); }
    const acik = ts.filter((t) => t.durum === 'Açık'); const list = /acik/.test(qn) ? acik : ts;
    return `<div class="as-q-title">${/acik/.test(qn) ? 'Açık Talepleriniz' : 'Talepleriniz'} · <span class="muted">${fmtInt(list.length)} kayıt</span></div><ul class="as-list">${list.slice(0, 6).map((t) => `<li>${icon('inbox', 'sm')}<span><b>${esc(t.talepNo)}</b> · ${esc(t.konu)} <small class="muted">· ${esc(t.durum)} · ${fmtDate(t.tarih)}${t.talepEden !== DB.ME.ad ? ` · ${esc(t.talepEden)}` : ''}</small></span></li>`).join('')}</ul>${list.length > 6 ? `<p class="as-note">… ve ${fmtInt(list.length - 6)} talep daha</p>` : ''}<a class="btn btn-sm as-link" href="${APP.isSubeUser && APP.isSubeUser() ? '#/taleplerim' : '#/m/talep/tum-acik-talepler'}">Talepleri aç ${icon('arrowRight', 'sm')}</a>`;
  }
  function respond(q) {
    if (!DB.hasData()) return 'Portalda henüz veri yok. Ayarlar › Veri Dosyası bölümünden veri yükleyin; ardından kayıtlar hakkında soru sorabilirsiniz.';
    const qn = qnorm(q);
    if (/^\s*(yardim|yardım|help|ne yapabilirsin|neler yapabilirsin|merhaba|selam)\b/.test(qn.trim()) && qn.trim().split(' ').length <= 4) return HELP;
    const wantsIssues = /\b(eksik|uyari|uyarilar|eksikler)/.test(qn);
    const followUp = /\b(peki|bunun|onun|ayni|aynisi|kaydin|o kaydin)\b/.test(qn);
    const mineQ = /\b(verilerim|eksiklerim|benim eksik|eksik verim|sorumlulugumdaki)/.test(qn);
    if (/\b(en bos|bos firma|firma yuku|is yuku|firma yogun|hangi firma.*(bos|musait|uygun))/.test(qn)) return answerFirms();
    if (/\b(taleplerim|talebim|son talebim|acik taleplerim)/.test(qn)) return answerTalepler(qn);
    const ent = findEntities(q, qn);
    const prev = recOf(ctx);
    let list = ent.list; const top = list[0];
    // Takip sorusu: zayıf eşleşme veya açık bağlam ifadesi varsa önceki kayıt kullanılır
    const asksField = !!(prev && matchField(ctx.ds, qn));
    if (prev && followUp && !top && !asksField && !wantsIssues && Object.keys(SYN).some((d) => matchField(d, qn))) return `${esc(DSETS[ctx.ds].tur)} kayıtlarında bu alan tutulmuyor. ${esc(DSETS[ctx.ds].title(prev))} için sorabileceğiniz alanlar: ${Object.values(SYN[ctx.ds] || {}).map((x) => x[0]).slice(0, 8).join(', ')}.`;
    const useCtx = prev && ((followUp && (!top || top.s < 100)) || ((!top || top.s < 3.5) && (asksField || wantsIssues)));
    if (useCtx) list = [{ ds: ctx.ds, r: prev, s: 999 }];
    if (wantsIssues && (!list.length || mineQ)) return answerMine();
    if (!list.length) return `Bu soruda bir kayıt bulamadım. Şube adı (ör. “Kadıköy/İstanbul”), proje kodu, görev veya form numarası yazmayı deneyin.<div class="as-ids"><button class="btn btn-sm" data-as-q="yardım">Örnek sorular</button></div>`;
    const best = list[0];
    const close = list.filter((x) => x !== best && x.s >= best.s * 0.85 && (best.s < 100 || x.s === 100)).slice(0, 5);
    if (close.length && !useCtx) {
      return `Birden fazla kayıt eşleşti. Hangisini kastettiniz?<div class="as-choices">${[best, ...close].map((x) => `<button class="as-choice" data-as-pick="${esc(x.ds)}|${esc(ID(x.ds, x.r))}" data-as-q="${esc(q)}"><b>${esc(DSETS[x.ds].title(x.r))}</b><small>${esc(DSETS[x.ds].tur)} · ${esc(DSETS[x.ds].idLbl)}: ${esc(ID(x.ds, x.r))}${x.r.il ? ` · ${esc(x.r.ilce ? `${x.r.ilce}/${x.r.il}` : x.r.il)}` : ''}</small></button>`).join('')}</div>`;
    }
    return answerFor(best.ds, best.r, q, qn, wantsIssues);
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
    const me = DB.ME.ad; const out = [];
    const add = (q) => { if (q && !out.includes(q) && out.length < 4) out.push(q); };
    if (APP.isSubeUser && APP.isSubeUser()) {
      const ts = APP.subeTalepler().slice().sort((a, b) => (a.tarih < b.tarih ? 1 : -1)); const acik = ts.filter((t) => t.durum === 'Açık');
      add('Açık taleplerim neler?');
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
    box.innerHTML = `<div class="as-empty"><div class="as-ill">${icon('compass', 'lg')}</div><b>Merhaba ${esc(String(DB.ME.ad || '').split(' ')[0])}, ne öğrenmek istersiniz?</b><p>${APP.isSubeUser && APP.isSubeUser() ? 'Taleplerinizi ve şubenizin bilgilerini sorabilirsiniz.' : 'Aşağıdaki sorular sizin aktif işlerinizden hazırlandı. Şube, bina, gayrimenkul, proje, görev, form ve firma kayıtlarını sorabilirsiniz.'}</p><div class="as-chips" data-notc>${examples().map((x) => `<button class="chip" data-as-q="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>`;
    syncTrash();
  }
  // Mac tarzı pencere: açılırken ve küçültülürken düğmeye doğru "genie" efekti, büyüt / eski boyut
  function open() {
    if (el.classList.contains('open')) return;
    if (!hasChat()) renderEmpty();
    el.classList.remove('closing'); el.classList.add('open', 'opening'); el.querySelector('.as-fab').setAttribute('aria-expanded', 'true');
    setTimeout(() => el.classList.remove('opening'), 420); setTimeout(() => el.querySelector('.as-in').focus(), 80);
  }
  function close(minimize) {
    if (!el.classList.contains('open')) return;
    el.classList.add(minimize ? 'minimizing' : 'closing');
    setTimeout(() => { el.classList.remove('open', 'closing', 'minimizing'); el.querySelector('.as-fab').setAttribute('aria-expanded', 'false'); }, minimize ? 460 : 220);
  }
  const toggleMax = () => { el.classList.add('resizing'); el.classList.toggle('max'); setTimeout(() => el.classList.remove('resizing'), 360); const b = el.querySelector('[data-as=max]'); b.title = el.classList.contains('max') ? 'Eski boyutuna getir' : 'Büyüt'; };
  AS.open = open; AS.close = () => close(false); AS.toggle = () => (el && el.classList.contains('open') ? close(false) : open());
  AS.ask = (q) => { if (!el) return null; open(); ask(q); return el.querySelector('.as-msg.bot:last-child'); };
  AS.answer = (q) => respond(q); // test ve otomasyon için: yalnızca cevap HTML'i
  AS.context = () => ctx;
  AS.init = () => {
    if (document.querySelector('.asistan')) { el = document.querySelector('.asistan'); return; }
    el = document.createElement('div'); el.className = 'asistan';
    el.innerHTML = `<button class="as-fab" aria-label="Portal Asistanı" aria-expanded="false" title="Portal Asistanı (üzerinde 2 sn bekleyince açılır)">${icon('compass')}<span>Asistan</span></button>
      <section class="as-panel" role="dialog" aria-label="Portal Asistanı">
        <header class="as-head"><div class="as-lights"><button class="as-light red" data-as="close" title="Kapat (Esc)" aria-label="Kapat"></button><button class="as-light yellow" data-as="min" title="Küçült" aria-label="Küçült"></button><button class="as-light green" data-as="max" title="Büyüt" aria-label="Büyüt"></button></div><span class="as-logo">${icon('compass', 'sm')}</span><div><b>Portal Asistanı</b><small>Kayıt ve alan kimliğiyle eşleştirir · çevrimdışı çalışır</small></div><span class="grow"></span><button class="icon-btn sm as-trash" data-as="clear" title="Sohbeti temizle" aria-label="Sohbeti temizle">${icon('trash', 'sm')}</button></header>
        <div class="as-msgs" aria-live="polite"></div>
        <form class="as-form"><input class="input as-in" placeholder="Bir soru yazın…" aria-label="Soru" maxlength="300" autocomplete="off"><button class="btn btn-primary" type="submit" aria-label="Gönder">${icon('send', 'sm')}</button></form>
      </section>`;
    document.body.appendChild(el); renderEmpty();
    const fab = el.querySelector('.as-fab');
    fab.onclick = () => { clearTimeout(hoverT); el.classList.contains('open') ? close(false) : open(); };
    // Düğmenin üzerinde 2 saniye beklenirse pencere açılır
    fab.addEventListener('mouseenter', () => { clearTimeout(hoverT); fab.classList.add('arming'); hoverT = setTimeout(() => { fab.classList.remove('arming'); open(); }, 2000); });
    fab.addEventListener('mouseleave', () => { clearTimeout(hoverT); fab.classList.remove('arming'); });
    el.querySelector('.as-form').onsubmit = (e) => { e.preventDefault(); const i = el.querySelector('.as-in'); const q = i.value; i.value = ''; ask(q); syncTrash(); };
    el.querySelector('.as-in').addEventListener('input', syncTrash);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-as]');
      if (b) { const a = b.dataset.as; if (a === 'close') close(false); else if (a === 'min') close(true); else if (a === 'max') toggleMax(); else { ctx = null; el.querySelector('.as-in').value = ''; renderEmpty(); } return; }
      const p = e.target.closest('[data-as-pick]'); if (p) { const [pds, pid] = p.dataset.asPick.split('|'); const pr = DB.get(pds, pid); ask(pr ? DSETS[pds].title(pr) : pid, p.dataset.asPick, p.dataset.asQ); return; }
      const c = e.target.closest('[data-as-q]'); if (c) { ask(c.dataset.asQ); return; }
      if (e.target.closest('a.as-link') && window.innerWidth < 900) close(false);
    });
    el.querySelector('.as-head').addEventListener('dblclick', (e) => { if (!e.target.closest('button')) toggleMax(); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.classList.contains('open')) { e.stopPropagation(); close(false); } });
  };
  // Sayfanın herhangi bir yerine (asistan penceresi dışında) çift tıklayınca asistan kapanır
  document.addEventListener('dblclick', (e) => { if (el && el.classList.contains('open') && !e.target.closest('.asistan')) close(true); });
  // Kullanıcı değişince örnek sorular yenilenir
  AS.reset = () => { if (!el) return; ctx = null; if (!hasChat()) renderEmpty(); };
})();
