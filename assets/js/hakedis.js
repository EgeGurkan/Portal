/* =========================================================
   Hakediş kalem tablosu: firma ekranı ve kurum tarafı aynı tabloyu kullanır
   - Hazır kalem (birim fiyat listesinden): ad, birim ve birim fiyat kilitlidir; yalnızca adet ve metraj girilir.
   - Elle girilen kalem: bütün sütunlar doldurulur.
   - Tutar = adet × metraj × birim fiyat. Metraj boşsa 1 sayılır.
   - Excel gibi çalışır: oklar, Enter ve Tab ile gezilir, Excel'den kopyalanan satırlar yapıştırılır, son satıra yazınca yenisi açılır.
   Ekrandaki her yazı metin olarak yerleştirilir. Sunucu fiyatları listeden alır ve tutarları yeniden hesaplar.
   ========================================================= */
(function () {
  'use strict';
  const H = window.HAKEDIS = { EN_COK: 200, BIRIM: ['Adet', 'm', 'm²', 'm³', 'kg', 'Ton', 'Litre', 'Takım', 'Set', 'Saat', 'Gün', 'Götürü'] };
  const SINIR = { adet: 1e7, metraj: 1e7, birimFiyat: 1e9 }; const AD = 200, BIR = 20;

  /* ---------------- Sayılar ---------------- */
  const BIC = {}; const bic = (enAz, enCok) => BIC[`${enAz}${enCok}`] || (BIC[`${enAz}${enCok}`] = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: enAz, maximumFractionDigits: enCok }));
  // "1.234,56", "2,5", "12.50" ve "1,234.56" okunur. Boş → '', anlaşılmayan → NaN
  H.sayi = (v) => {
    if (typeof v === 'number') return v; let s = String(v == null ? '' : v).replace(/[\s\u00a0₺]|TL$/gi, ''); if (!s) return '';
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.'); else if (/^-?\d{1,3}(,\d{3})+\.\d+$/.test(s)) s = s.replace(/,/g, '');
    return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
  };
  H.yaz = (n, alan) => (n === '' || n == null || Number.isNaN(n) ? '' : alan === 'para' || alan === 'birimFiyat' ? bic(2, 2).format(n) : bic(0, 3).format(n));
  const yuvarla = (x) => Math.floor(x * 100 + 0.5 + 1e-7) / 100; // sunucuyla aynı yuvarlama
  H.tutar = (k) => { const a = H.sayi(k.adet), m = H.sayi(k.metraj), f = H.sayi(k.birimFiyat); if (a === '' || f === '' || Number.isNaN(a) || Number.isNaN(m) || Number.isNaN(f)) return 0; return yuvarla(a * (m === '' ? 1 : m) * f); };
  H.toplam = (l) => yuvarla((l || []).reduce((s, k) => s + H.tutar(k), 0));
  H.kimlik = () => `HK${[...crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16).padStart(2, '0')).join('')}`;

  const sade = (s) => String(s || '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/²/g, '2').replace(/³/g, '3');

  /* ---------------- Düzenleme kuralları (sunucudaki isleyis/hakedis.py ile aynı) ----------------
     hazir: birim fiyat listesi, onceki: kayıtlı satırlar. Hazır kalemin adı, birimi ve fiyatı her zaman listeden gelir.
     dondur: gönderilmiş hakedişi kurum düzenlerken kayıtlı fiyatlar, liste sonradan değişmiş olsa da aynı kalır. */
  const yazi = (v, n) => [...String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, n).join('').trim();
  const olcu = (v, alan) => { const n = H.sayi(v); return n === '' || Number.isNaN(n) || n < 0 || n > SINIR[alan] ? '' : n; };
  H.duzenle = (l, hazir, onceki, dondur) => {
    const Z = new Map((hazir || []).map((x) => [String(x.id), x])); const O = new Map((onceki || []).map((x) => [String(x.id), x])); const gor = new Set(); const out = [];
    (l || []).slice(0, H.EN_COK).forEach((x) => {
      let id = /^[\w-]{1,40}$/.test(String(x.id || '')) ? String(x.id) : H.kimlik(); if (gor.has(id)) id = H.kimlik(); gor.add(id);
      const k = { id, kalemId: '', kod: '', ad: yazi(x.ad, AD), birim: yazi(x.birim, BIR), adet: olcu(x.adet, 'adet'), metraj: olcu(x.metraj, 'metraj'), birimFiyat: olcu(x.birimFiyat, 'birimFiyat') };
      const z = x.kalemId && Z.get(String(x.kalemId)); const o0 = O.get(id); const o = x.kalemId && o0 && String(o0.kalemId) === String(x.kalemId) ? o0 : null; const e = (dondur && o) || z || o; // listeden kalkmış kalem, kayıtlı haliyle kalır
      if (e) { k.kalemId = String(x.kalemId); k.kod = yazi(e.kod, 40); k.ad = yazi(e.ad, AD); k.birim = yazi(e.birim, BIR); k.birimFiyat = olcu(e.birimFiyat, 'birimFiyat'); }
      if (!k.kalemId && !k.ad && !k.birim && k.adet === '' && k.metraj === '' && k.birimFiyat === '') return; k.tutar = H.tutar(k); out.push(k);
    });
    return out;
  };
  /* Aynı göreve iki ekrandan yazılırsa hiçbirinin girdiği kaybolmaz. bilinen: bu ekranın son gördüğü satır numaraları, degisen: bu ekranda değiştirilen veya eklenenler.
     Değiştirilmemiş satırın kayıtlı hali geçerlidir (diğer ekran değiştirmiş veya silmiş olabilir); görülmemiş satırlar korunur. */
  H.birlestir = (yeni, bilinen, kayitli, degisen) => {
    const no = (k) => String(k.id); const b = new Set((bilinen || []).map(String)), y = new Set((yeni || []).map(no)), d = degisen && new Set(degisen.map(String)), K = new Map((kayitli || []).map((k) => [no(k), k])); const l = [];
    (yeni || []).forEach((k) => { if (d && b.has(no(k)) && !d.has(no(k))) { if (K.has(no(k))) l.push(K.get(no(k))); } else l.push(k); }); return l.concat((kayitli || []).filter((k) => !b.has(no(k)) && !y.has(no(k))));
  };
  H.degisen = (l, once) => { const O = new Map((once || []).map((k) => [String(k.id), k])); return (l || []).filter((k) => !O.has(String(k.id)) || !H.ayni([k], [O.get(String(k.id))])).map((k) => String(k.id)); };
  // Bir firmanın seçebileceği hazır kalemler: herkese açık olanlar ve o firmaya özel olanlar. Aynı koda özel fiyat verilmişse geneli gösterilmez
  H.gecerli = (liste, firmaId) => { const f = String(firmaId || ''); const l = (liste || []).filter((k) => k.aktif !== 'Pasif' && (!k.firmaId || String(k.firmaId) === f)); const ozel = new Set(l.filter((k) => k.firmaId && k.kod).map((k) => sade(k.kod))); return l.filter((k) => k.firmaId || !k.kod || !ozel.has(sade(k.kod))); };
  const ALAN = ['id', 'kalemId', 'kod', 'ad', 'birim', 'adet', 'metraj', 'birimFiyat']; H.ayni = (a, b) => (a || []).length === (b || []).length && (a || []).every((k, i) => ALAN.every((x) => String(k[x] == null ? '' : k[x]) === String(b[i][x] == null ? '' : b[i][x])));
  H.ozet = (l) => ((l || []).length ? `${l.length} kalem, toplam ${H.yaz(H.toplam(l), 'para')} ₺` : '');
  // Onaya göndermeden önce eksik kalan yerler: [{ id, alan, m }]
  H.eksikler = (l) => { const out = []; (l || []).forEach((k, i) => { const e = (alan, m) => out.push({ id: k.id, alan, m: `${i + 1}. satır: ${m}` }); if (!k.ad) e('ad', 'kalem adı yazılmamış'); if (!k.birim) e('birim', 'birim seçilmemiş'); if (!(k.adet > 0)) e('adet', 'adet girilmemiş'); if (k.metraj !== '' && !(k.metraj > 0)) e('metraj', 'metraj sıfırdan büyük olmalı'); if (k.birimFiyat === '') e('birimFiyat', 'birim fiyat girilmemiş'); }); return out; };

  /* ---------------- Yapı taşları ---------------- */
  const OZ = new Set(['value', 'type', 'id', 'disabled', 'checked', 'tabIndex', 'hidden', 'placeholder', 'maxLength', 'autocomplete', 'title', 'inputMode', 'readOnly', 'colSpan', 'htmlFor', 'spellcheck']);
  function h(etiket, oz, ...ic) {
    const [ad, ...sinif] = etiket.split('.'); const e = document.createElement(ad || 'div'); if (sinif.length) e.className = sinif.join(' ');
    Object.entries(oz || {}).forEach(([k, v]) => { if (v == null) return; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (OZ.has(k)) e[k] = v; else if (v !== false) e.setAttribute(k, v === true ? '' : String(v)); });
    ic.flat(3).forEach((c) => { if (c == null || c === false || c === '') return; e.append(c.nodeType ? c : String(c)); }); return e;
  }
  const NS = 'http://www.w3.org/2000/svg'; const CIZ = { arti: ['M5 12h14M12 5v14'], sil: ['M18 6 6 18M6 6l12 12'], kilit: ['M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', 'M7 11V7a5 5 0 0 1 10 0v4'], geri: ['M9 14 4 9l5-5', 'M4 9h10.500a5.500 5.500 0 0 1 0 11H11'], ara: ['M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16z', 'm21 21-4.300-4.300'], liste: ['M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'] };
  const ikon = (ad) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'hk-i'); s.setAttribute('aria-hidden', 'true'); CIZ[ad].forEach((d) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); }); return s; };
  const ara = (hazir, q) => { const k = sade(q).split(/\s+/).filter(Boolean); return hazir.filter((z) => { const m = sade(`${z.kod || ''} ${z.ad} ${z.kategori || ''}`); return k.every((x) => m.includes(x)); }); };
  const SUT = [['ad', 'Kalem'], ['birim', 'Birim'], ['adet', 'Adet'], ['metraj', 'Metraj'], ['birimFiyat', 'Birim Fiyat']]; const SAYISAL = new Set(['adet', 'metraj', 'birimFiyat']);
  let sayac = 0; const DOGAL = !!(window.CSS && CSS.supports && CSS.supports('field-sizing', 'content'));

  /* ---------------- Tablo ----------------
     tablo({ kalemler, hazir, duzenle, kilitAc, degisti, bildir }) → { el, oku(), yaz(l), dogrula(), gecersiz(), durum(metin, tur), toplam() }
     duzenle: false ise yalnızca gösterilir. kilitAc: hazır kalemin fiyatı elle değiştirilebilir (yalnızca kurum). */
  H.tablo = ({ kalemler = [], hazir = [], duzenle = true, kilitAc = false, degisti = () => {}, bildir = () => {} } = {}) => {
    hazir = hazir.slice().sort((x, y) => String(x.kategori || '').localeCompare(String(y.kategori || ''), 'tr') || String(x.kod || '').localeCompare(String(y.kod || ''), 'tr', { numeric: true }) || String(x.ad).localeCompare(String(y.ad), 'tr'));
    const no = ++sayac; const S = []; let oneri = null; const govde = h('tbody'), topl = h('td.hk-sag.hk-top', { 'data-l': 'Toplam (KDV hariç)' }), adetT = h('span.hk-n'), durumE = h('span.hk-durum', { role: 'status' });
    const bos = () => ({ id: H.kimlik(), kalemId: '', kod: '', ad: '', birim: '', adet: '', metraj: '', birimFiyat: '' }); const dolu = (k) => !!(k.kalemId || k.ad || k.birim || k.adet !== '' || k.metraj !== '' || k.birimFiyat !== '');
    const oku = () => S.map((s) => s.k).filter(dolu).map((k) => { const x = { ...k }; SAYISAL.forEach((a) => { x[a] = olcu(k[a], a); }); x.ad = yazi(k.ad, AD); x.birim = yazi(k.birim, BIR); x.tutar = H.tutar(x); return x; });
    const hesapla = () => { const l = oku(); topl.textContent = `${H.yaz(H.toplam(l), 'para')} ₺`; adetT.textContent = l.length ? `${l.length} kalem` : ''; let n = 0; S.forEach((s) => { s.no.textContent = dolu(s.k) ? ++n : ''; s.tutar.textContent = dolu(s.k) ? H.yaz(H.tutar(s.k), 'para') : ''; s.tr.classList.toggle('hk-bos', !dolu(s.k)); }); };
    const oldu = () => { hesapla(); if (!DOGAL) boylar(); degisti(oku()); };
    const sonSatir = () => { if (duzenle && S.length < H.EN_COK && (!S.length || dolu(S[S.length - 1].k))) satirEkle(bos()); };
    const etiket = (s, a) => { const g = s.g[a]; if (g) g.setAttribute('aria-label', `${S.indexOf(s) + 1}. satır, ${SUT.find((x) => x[0] === a)[1]}`); };

    function hucre(s, a, l) {
      const k = s.k; const kilit = !!k.kalemId && !['adet', 'metraj'].includes(a); const sag = SAYISAL.has(a); const td = h(`td${sag ? '.hk-sag' : ''}${a === 'ad' ? '.hk-ad' : ''}`, { 'data-l': l, 'data-a': a }); const deger = sag ? H.yaz(H.sayi(k[a]), a) : k[a];
      if (!duzenle || kilit) {
        td.classList.add('hk-oku'); if (a === 'ad') td.append(h('span.hk-metin', null, k.kod && h('small.hk-kod', null, k.kod), deger || '—'), h(`span.hk-tur${k.kalemId ? '.hazir' : ''}`, { title: k.kalemId ? 'Birim fiyat listesinden; adı, birimi ve fiyatı değiştirilemez' : 'Elle girilen kalem' }, k.kalemId ? 'Hazır' : 'Elle'));
        else if (duzenle && a === 'birimFiyat' && kilitAc) td.append(h('button.hk-kilit', { type: 'button', tabIndex: -1, title: 'Fiyatı Elle Değiştir', 'aria-label': 'Fiyatı elle değiştir', onclick: () => { s.k = { ...s.k, kalemId: '', kod: '' }; ciz(s); oldu(); s.g.birimFiyat.focus(); } }, ikon('kilit'), deger));
        else { const kf = duzenle && a === 'birimFiyat'; td.append(h('span.hk-metin', kf ? { title: 'Hazır kalemin birim fiyatı listeden gelir' } : null, kf && ikon('kilit'), deger || '—')); } return td;
      }
      // Kalem adı uzunsa alt satıra geçer, kesilmez
      const g = a === 'ad' ? h('textarea.hk-g', { rows: 1, value: deger, autocomplete: 'off', spellcheck: false, 'data-a': a, maxLength: AD, placeholder: 'Kalem yazın veya seçin', 'aria-autocomplete': 'list' }) : h('input.hk-g', { type: 'text', value: deger, autocomplete: 'off', spellcheck: false, 'data-a': a, maxLength: a === 'birim' ? BIR : 20, inputMode: sag ? 'decimal' : 'text', placeholder: a === 'metraj' ? '—' : '' }); if (a === 'birim') g.setAttribute('list', `hk-birim-${no}`); s.g[a] = g; td.append(g); return td;
    }
    function ciz(s) { s.g = {}; s.no = h('td.hk-no', null, ''); s.tutar = h('td.hk-sag.hk-tutar', { 'data-l': 'Tutar' }); s.tr.replaceChildren(s.no, ...SUT.map(([a, l]) => hucre(s, a, l)), s.tutar, ...(duzenle ? [h('td.hk-sil', null, h('button', { type: 'button', tabIndex: -1, title: 'Satırı Sil (Ctrl + Delete)', 'aria-label': 'Satırı sil', onclick: () => satirSil(s) }, ikon('sil')))] : [])); SUT.forEach(([a]) => etiket(s, a)); }
    function satirEkle(k, yer = S.length) { const s = { k: { ...bos(), ...k }, tr: h('tr'), g: {} }; S.splice(yer, 0, s); ciz(s); govde.insertBefore(s.tr, govde.children[yer] || null); return s; }
    let silinen = null, silZ = 0; const geriB = h('button.hk-dg.ince', { type: 'button', hidden: true, onclick: () => { const x = silinen; geriKapat(); if (!x) return; const s = satirEkle(x.k, Math.min(x.i, S.length)); sonSatir(); oldu(); isle(); odak(s, 'adet'); } }, ikon('geri'), 'Satırı Geri Al'); const geriKapat = () => { clearTimeout(silZ); silinen = null; geriB.hidden = true; };
    function satirSil(s) { const i = S.indexOf(s); if (i < 0) return; const son = i === S.length - 1; if (dolu(s.k)) { silinen = { k: { ...s.k }, i }; geriB.hidden = false; clearTimeout(silZ); silZ = setTimeout(geriKapat, 15000); } S.splice(i, 1); s.tr.remove(); kapatOneri(); sonSatir(); oldu(); const y = S[Math.min(i, S.length - 1)]; if (y && !son) odak(y, 'adet'); }
    const odak = (s, a) => { const g = s && (s.g[a] || s.g.adet); if (g) { g.focus(); g.select(); } };
    const bul = (e) => S.find((s) => s.tr.contains(e));

    /* Hazır kalem önerileri: kalem adı yazılırken listeden eşleşenler */
    function kapatOneri() { if (!oneri) return; oneri.el.remove(); oneri.g.removeAttribute('aria-activedescendant'); oneri.g.removeAttribute('aria-controls'); oneri = null; }
    function oner(s, g) {
      const l = g.value.trim() ? ara(hazir, g.value).slice(0, 8) : []; if (!l.length) { kapatOneri(); return; }
      if (!oneri || oneri.g !== g) { kapatOneri(); const el = h('ul.hk-oner', { role: 'listbox', id: `hk-oner-${no}`, 'aria-label': 'Hazır kalemler' }); if (el.showPopover) el.setAttribute('popover', 'manual'); (g.closest('dialog') || document.body).append(el); if (el.showPopover) el.showPopover(); oneri = { el, g, s, i: -1 }; g.setAttribute('aria-controls', el.id); }
      oneri.l = l; oneri.i = -1; oneri.el.replaceChildren(...l.map((z, i) => h('li', { role: 'option', id: `hk-o-${no}-${i}`, onpointerdown: (e) => { e.preventDefault(); sec(s, z); } }, h('span', null, z.kod && h('small.hk-kod', null, z.kod), z.ad), h('b', null, `${H.yaz(z.birimFiyat, 'para')} ₺ / ${z.birim}`))));
      const r = g.getBoundingClientRect(); const yer = innerHeight - r.bottom; const y = oneri.el; y.style.left = `${Math.max(8, Math.min(r.left, innerWidth - 340))}px`; y.style.minWidth = `${Math.min(Math.max(r.width, 300), innerWidth - 16)}px`; if (yer < 240 && r.top > yer) { y.style.top = 'auto'; y.style.bottom = `${innerHeight - r.top + 4}px`; } else { y.style.bottom = 'auto'; y.style.top = `${r.bottom + 4}px`; }
    }
    const isaretle = (i) => { const c = [...oneri.el.children]; oneri.i = (i + c.length) % c.length; c.forEach((x, n) => x.setAttribute('aria-selected', n === oneri.i ? 'true' : 'false')); oneri.g.setAttribute('aria-activedescendant', c[oneri.i].id); c[oneri.i].scrollIntoView({ block: 'nearest' }); };
    function sec(s, z) { kapatOneri(); s.k = { ...s.k, kalemId: String(z.id), kod: z.kod || '', ad: z.ad, birim: z.birim, birimFiyat: Number(z.birimFiyat) }; ciz(s); sonSatir(); oldu(); odak(s, 'adet'); }

    /* Excel'den yapıştırma: sütunlar sırayla (veya başlık satırına göre) yerleşir; adı veya kodu listede olan satır hazır kalem olur */
    const BASLIK = [['kod', /^(poz|kod|is kodu|poz no|kalem no)/], ['ad', /(kalem|tanim|aciklama|imalat|malzeme|isin adi|hizmet|urun)/], ['birimFiyat', /(birim ?fiyat|b\.? ?fiyat|^fiyat)/], ['birim', /^(birim|olcu birimi|br)$/], ['adet', /^(adet|miktar|sayi|adedi)/], ['metraj', /(metraj|^m2|^olcu$)/]];
    function yapistir(s, a, metin) {
      let rows = metin.replace(/\r/g, '').replace(/\n+$/, '').split('\n').map((x) => x.split('\t').map((y) => y.replace(/^"([\s\S]*)"$/, '$1').replace(/""/g, '"').trim())); const bas = rows[0].map((x) => (BASLIK.find(([, re]) => re.test(sade(x))) || [])[0]);
      const basMi = new Set(bas.filter(Boolean)).size >= 2 && rows[0].every((x) => typeof H.sayi(x) !== 'number' || Number.isNaN(H.sayi(x))); if (basMi) rows = rows.slice(1); const sira = SUT.map((x) => x[0]); const ilk = sira.indexOf(a); let i = S.indexOf(s), n = 0;
      rows.forEach((r) => {
        if (!r.some(Boolean)) return; if (i >= S.length) { if (S.length >= H.EN_COK) return; satirEkle(bos()); } const t = S[i]; i++; const y = {}; r.forEach((v, c) => { const k = basMi ? bas[c] : sira[ilk + c]; if (k) y[k] = v; }); if (basMi && !y.ad && !y.kod) return;
        const z = (y.ad || y.kod) && hazir.find((x) => (y.kod && sade(x.kod) === sade(y.kod)) || (y.ad && (sade(x.ad) === sade(y.ad) || (x.kod && sade(x.kod) === sade(y.ad))))); if (z) Object.assign(t.k, { kalemId: String(z.id), kod: z.kod || '', ad: z.ad, birim: z.birim, birimFiyat: Number(z.birimFiyat) });
        Object.entries(y).forEach(([k, v]) => { if (k === 'kod' || (t.k.kalemId && !['adet', 'metraj'].includes(k))) return; if (SAYISAL.has(k)) { const x = H.sayi(v); t.k[k] = Number.isNaN(x) ? v : x; } else t.k[k] = v; }); ciz(t); n++;
      });
      sonSatir(); oldu(); isle(); if (rows.length > n && S.length >= H.EN_COK) bildir(`En fazla ${H.EN_COK} kalem girilebilir.`, 'hata'); else bildir(`${n} satır yapıştırıldı`); odak(S[Math.min(i, S.length - 1)], a);
    }
    // Sayı olmayan veya sınır dışı değer kırmızı gösterilir, hesaba katılmaz ve kaydedilmez
    const bozuk = (s, a) => { const x = H.sayi(s.k[a]); return x !== '' && olcu(x, a) === ''; };
    const isle = () => S.forEach((s) => SAYISAL.forEach((a) => { if (s.g[a]) s.g[a].classList.toggle('hk-hata', bozuk(s, a)); }));
    const bozuklar = () => { const l = []; S.filter((s) => dolu(s.k)).forEach((s, i) => SUT.forEach(([a, ad]) => { if (SAYISAL.has(a) && bozuk(s, a)) l.push({ id: s.k.id, alan: a, m: `${i + 1}. satır: ${ad.toLocaleLowerCase('tr-TR')} sayı olarak anlaşılamadı` }); })); return l; };

    govde.addEventListener('focusin', (e) => { if (e.target.matches('.hk-g')) { e.target._ilk = e.target.value; e.target.select(); } });
    govde.addEventListener('input', (e) => { const g = e.target; if (!g.matches('.hk-g')) return; const s = bul(g), a = g.dataset.a; if (SAYISAL.has(a)) { const x = H.sayi(g.value); s.k[a] = Number.isNaN(x) ? g.value : x; } else { if (/[\r\n]/.test(g.value)) g.value = g.value.replace(/[\r\n]+/g, ' '); s.k[a] = g.value; if (a === 'ad') boy(g); } g.classList.remove('hk-hata'); if (a === 'ad' && hazir.length) oner(s, g); sonSatir(); oldu(); });
    govde.addEventListener('focusout', (e) => { const g = e.target; if (!g.matches('.hk-g')) return; if (oneri && oneri.g === g) kapatOneri(); const s = bul(g), a = g.dataset.a; if (!s) return; if (SAYISAL.has(a)) { const x = H.sayi(g.value); if (x !== '' && !Number.isNaN(x)) g.value = H.yaz(x, a); } isle(); });
    govde.addEventListener('paste', (e) => { const g = e.target; if (!g.matches('.hk-g')) return; const t = e.clipboardData ? e.clipboardData.getData('text/plain') : ''; if (!/[\t\n]/.test(t.trim())) return; e.preventDefault(); kapatOneri(); yapistir(bul(g), g.dataset.a, t); });
    govde.addEventListener('keydown', (e) => {
      const g = e.target; if (!g.matches('.hk-g')) return; const s = bul(g), a = g.dataset.a, i = S.indexOf(s);
      if (oneri && oneri.g === g) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); isaretle(oneri.i + (e.key === 'ArrowDown' ? 1 : -1)); return; } if ((e.key === 'Enter' || e.key === 'Tab') && oneri.i >= 0) { e.preventDefault(); sec(s, oneri.l[oneri.i]); return; } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); kapatOneri(); return; } }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (g.value !== g._ilk) { g.value = g._ilk; g.dispatchEvent(new Event('input', { bubbles: true })); kapatOneri(); g.select(); } else g.blur(); return; } // hücreden çıkar, pencere kapanmaz
      if ((e.ctrlKey || e.metaKey) && e.key === 'Delete') { e.preventDefault(); satirSil(s); return; }
      if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); e.stopPropagation(); kapatOneri(); if (e.shiftKey) odak(S[i - 1], a); else { if (i === S.length - 1) sonSatir(); odak(S[i + 1], a); } return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const y = S[i + (e.key === 'ArrowDown' ? 1 : -1)]; if (y) { e.preventDefault(); odak(y, a); } return; }
      if ((e.key === 'ArrowRight' && g.selectionStart === g.value.length) || (e.key === 'ArrowLeft' && g.selectionEnd === 0)) { const l = SUT.map((x) => s.g[x[0]]).filter(Boolean); const y = l[l.indexOf(g) + (e.key === 'ArrowRight' ? 1 : -1)]; if (y) { e.preventDefault(); y.focus(); y.select(); } }
    });

    /* Hazır kalem seçme penceresi */
    function secici() {
      const sec2 = new Set(); let kat = ''; const kats = [...new Set(hazir.map((z) => z.kategori).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'tr')); const liste = h('ul.hk-sl'), say = h('span.hk-say'), ekle = h('button.hk-dg.ana', { type: 'button' }, 'Seçilenleri Ekle');
      const q = h('input', { type: 'search', placeholder: 'Kod, kalem veya kategori ara…', autocomplete: 'off', 'aria-label': 'Hazır kalem ara' }); const ks = h('div.hk-kat', { role: 'group', 'aria-label': 'Kategori' });
      const guncel = () => { say.textContent = sec2.size ? `${sec2.size} kalem seçildi` : 'Kalemlere dokunarak seçin'; ekle.disabled = !sec2.size; };
      const cizL = () => { const l = ara(hazir, q.value).filter((z) => !kat || z.kategori === kat); ks.replaceChildren(...['', ...kats].map((k) => h('button', { type: 'button', 'aria-pressed': kat === k ? 'true' : 'false', onclick: () => { kat = k; cizL(); } }, k || 'Tümü'))); liste.replaceChildren(...l.slice(0, 150).map((z) => { const c = h('input', { type: 'checkbox', checked: sec2.has(z.id), onchange: () => { if (c.checked) sec2.add(z.id); else sec2.delete(z.id); guncel(); } }); return h('li', null, h('label', null, c, h('span.hk-sa', null, h('b', null, z.ad), h('small', null, [z.kod, z.kategori].filter(Boolean).join(' · '))), h('span.hk-sf', null, `${H.yaz(z.birimFiyat, 'para')} ₺`, h('small', null, z.birim)))); }), ...(l.length > 150 ? [h('li.hk-fazla', null, `${l.length - 150} kalem daha var, aramayı daraltın`)] : l.length ? [] : [h('li.hk-fazla', null, 'Aramanıza uyan hazır kalem yok')])); guncel(); };
      const d = h('dialog.hk-sec', { 'aria-label': 'Hazır kalem ekle' }, h('div.hk-sb', null, h('h2', null, 'Hazır Kalem Ekle'), h('button.hk-x', { type: 'button', 'aria-label': 'Kapat', onclick: () => d.close() }, ikon('sil'))), h('div.hk-sg', null, ikon('ara'), q), kats.length > 1 && ks, liste, h('div.hk-sa2', null, say, h('button.hk-dg', { type: 'button', onclick: () => d.close() }, 'Vazgeç'), ekle));
      ekle.addEventListener('click', () => { const l = hazir.filter((z) => sec2.has(z.id)); let ilk = null; l.forEach((z) => { const bosS = S.find((s) => !dolu(s.k)); if (!bosS && S.length >= H.EN_COK) return; const s = bosS || satirEkle(bos()); s.k = { ...s.k, kalemId: String(z.id), kod: z.kod || '', ad: z.ad, birim: z.birim, birimFiyat: Number(z.birimFiyat) }; ciz(s); ilk = ilk || s; sonSatir(); }); d.close(); oldu(); odak(ilk, 'adet'); });
      q.addEventListener('input', cizL); q.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); }); d.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.stopPropagation(); }); d.addEventListener('close', () => d.remove()); d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); cizL(); document.body.append(d); d.showModal(); q.focus();
    }

    // Yükseklik içeriğe göre: tarayıcı kendisi yapamıyorsa (field-sizing yoksa) ölçülerek verilir
    const boy = (g) => { if (DOGAL || !g || !g.isConnected) return; g.style.height = 'auto'; g.style.height = `${g.scrollHeight + g.offsetHeight - g.clientHeight}px`; }; const boylar = () => S.forEach((s) => boy(s.g.ad));
    const yazS = (l) => { geriKapat(); const f = document.activeElement; const sf = f && govde.contains(f) ? [S.indexOf(bul(f)), f.dataset.a] : null; kapatOneri(); S.length = 0; govde.replaceChildren(); (l || []).forEach((k) => satirEkle(k)); sonSatir(); hesapla(); isle(); if (sf && S[sf[0]]) odak(S[sf[0]], sf[1]); };
    const el = h(`div.hk${duzenle ? '.hk-duz' : ''}`, null,
      duzenle && h('div.hk-arac', null, h('button.hk-dg.ana', { type: 'button', disabled: !hazir.length, title: hazir.length ? '' : 'Tanımlı hazır kalem yok; kalemleri elle yazabilirsiniz', onclick: secici }, ikon('liste'), 'Hazır Kalem Ekle'), h('button.hk-dg', { type: 'button', onclick: () => { sonSatir(); odak(S[S.length - 1], 'ad'); } }, ikon('arti'), 'Elle Kalem Ekle'), geriB, h('span.hk-bosluk'), durumE),
      h('div.hk-kap', null, h('table.hk-t', { 'aria-label': 'Hakediş kalemleri' }, h('thead', null, h('tr', null, h('th.hk-no', null, '#'), ...SUT.map(([a, l]) => h(`th${SAYISAL.has(a) ? '.hk-sag' : ''}`, { scope: 'col' }, a === 'birimFiyat' ? 'Birim Fiyat (₺)' : l)), h('th.hk-sag', { scope: 'col' }, 'Tutar (₺)'), duzenle && h('th.hk-sil', null, ''))), govde, h('tfoot', null, h('tr', null, h('td.hk-tl', { colSpan: 6 }, 'Toplam ', h('small', null, '(KDV hariç)'), ' ', adetT), topl, duzenle && h('td.hk-sil'))))),
      duzenle && h('datalist', { id: `hk-birim-${no}` }, H.BIRIM.map((b) => h('option', { value: b }))), duzenle && h('p.hk-ipucu', null, `Tutar = Adet × Metraj × Birim Fiyat; metraj boşsa 1 sayılır. Hazır kalemin fiyatı listeden gelir${kilitAc ? ', kilide tıklayarak elle değiştirebilirsiniz' : ''}. Excel’den kopyaladığınız satırları tabloya yapıştırabilirsiniz.`));
    yazS(kalemler); if (!DOGAL && duzenle && window.ResizeObserver) { let en = 0; new ResizeObserver(() => { if (el.offsetWidth !== en) { en = el.offsetWidth; boylar(); } }).observe(el); }
    return {
      el, oku, yaz: yazS, toplam: () => H.toplam(oku()), durum: (m, tur) => { durumE.textContent = m || ''; durumE.className = `hk-durum${tur ? ` ${tur}` : ''}`; }, odak: () => odak(S[S.length - 1], 'ad'),
      gecersiz: () => bozuklar().length > 0,
      // Eksikleri kırmızı işaretler, ilkine gider. Sorun yoksa boş liste döner
      dogrula: () => { const l = bozuklar().concat(H.eksikler(oku())); govde.querySelectorAll('.hk-hata').forEach((g) => g.classList.remove('hk-hata')); isle(); l.forEach((x) => { const s = S.find((y) => y.k.id === x.id); if (s && s.g[x.alan]) s.g[x.alan].classList.add('hk-hata'); }); if (l.length) { const s = S.find((y) => y.k.id === l[0].id); if (s) odak(s, l[0].alan); } return l; },
    };
  };

  /* ---------------- Excel dosyası (.xlsx) ----------------
     Kitaplık gerektirmez: küçük bir sayfa kurulur, tutarlar formülle yazılır. Metinler metin türündedir, formül olarak çalışmaz. */
  const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
  const crc = (u) => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zip(dosyalar) {
    const enc = new TextEncoder(); const p = [], m = []; let yer = 0; const u16 = (n) => [n & 255, (n >> 8) & 255], u32 = (n) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
    dosyalar.forEach(([ad, ic]) => { const a = enc.encode(ad), v = enc.encode(ic), c = crc(v); const ort = [20, 0, 0, 8, 0, 0, 0, 0, 33, 88, ...u32(c), ...u32(v.length), ...u32(v.length), ...u16(a.length), 0, 0]; p.push(new Uint8Array([0x50, 0x4b, 3, 4, ...ort]), a, v); m.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0, ...ort, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(yer)]), a); yer += 30 + a.length + v.length; });
    const mb = m.reduce((s, x) => s + x.length, 0); return new Blob([...p, ...m, new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(dosyalar.length), ...u16(dosyalar.length), ...u32(mb), ...u32(yer), 0, 0])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  H.xlsx = (l, baslik = 'Hakediş') => {
    const x = (s) => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); const m = (y, v, s = 0) => `<c r="${y}" t="inlineStr" s="${s}"><is><t xml:space="preserve">${x(v)}</t></is></c>`; const n = (y, v, s) => (v === '' || v == null ? '' : `<c r="${y}" s="${s}"><v>${v}</v></c>`); const son = l.length + 1;
    const rows = [`<row r="1">${['No', 'Kod', 'Kalem', 'Birim', 'Adet', 'Metraj', 'Birim Fiyat', 'Tutar', 'Tür'].map((v, i) => m(`${'ABCDEFGHI'[i]}1`, v, 1)).join('')}</row>`, ...l.map((k, i) => { const r = i + 2; return `<row r="${r}">${n(`A${r}`, i + 1, 0)}${m(`B${r}`, k.kod)}${m(`C${r}`, k.ad)}${m(`D${r}`, k.birim)}${n(`E${r}`, k.adet, 0)}${n(`F${r}`, k.metraj, 0)}${n(`G${r}`, k.birimFiyat, 2)}<c r="H${r}" s="2"><f>ROUND(E${r}*IF(F${r}="",1,F${r})*G${r},2)</f><v>${H.tutar(k)}</v></c>${m(`I${r}`, k.kalemId ? 'Hazır' : 'Elle')}</row>`; }), `<row r="${son + 1}">${m(`G${son + 1}`, 'Toplam (KDV hariç)', 1)}<c r="H${son + 1}" s="3"><f>SUM(H2:H${son})</f><v>${H.toplam(l)}</v></c></row>`].join('');
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', R = 'http://schemas.openxmlformats.org'; const ad = x(String(baslik).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Hakediş');
    return zip([['[Content_Types].xml', `${X}<Types xmlns="${R}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
      ['_rels/.rels', `${X}<Relationships xmlns="${R}/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${X}<workbook xmlns="${R}/spreadsheetml/2006/main" xmlns:r="${R}/officeDocument/2006/relationships"><sheets><sheet name="${ad}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="${R}/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `${X}<styleSheet xmlns="${R}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/><xf xfId="0" numFmtId="4" applyNumberFormat="1"/><xf xfId="0" fontId="1" numFmtId="4" applyFont="1" applyNumberFormat="1"/></cellXfs></styleSheet>`],
      ['xl/worksheets/sheet1.xml', `${X}<worksheet xmlns="${R}/spreadsheetml/2006/main"><cols><col min="1" max="1" width="6" customWidth="1"/><col min="2" max="2" width="12" customWidth="1"/><col min="3" max="3" width="48" customWidth="1"/><col min="4" max="6" width="11" customWidth="1"/><col min="7" max="8" width="17" customWidth="1"/><col min="9" max="9" width="9" customWidth="1"/></cols><sheetData>${rows}</sheetData></worksheet>`]]);
  };
})();
