/* =========================================================
   Firma ekranı: dış firmalar yalnızca kendilerine atanmış görevleri görür, not ve dosya ekler, onaya gönderir
   - Kurum içi portalın hiçbir kodu veya ekranı bu sayfada yüklenmez.
   - Ekrandaki her yazı metin olarak yerleştirilir; dışarıdan gelen içerik kod gibi çalıştırılamaz.
   - Veriyi FIRMA_KAYNAK sağlar (sunucu veya sunum); hangi alanların geleceğine kaynak karar verir.
   ========================================================= */
(function () {
  'use strict';
  // Başka bir sitenin çerçevesi içinde açılmaz
  try { if (window.top !== window.self && window.top.location.origin !== location.origin) throw new Error('çerçeve'); } catch (e) { document.documentElement.replaceChildren(); return; }
  const K = window.FIRMA_KAYNAK; const kok = document.getElementById('firma'); const BOSTA = 20; // dakika: hareketsizlikte çıkış
  window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); }); // geri tuşuyla eski ekran açılmaz

  /* ---------------- Yapı taşları ---------------- */
  const OZ = new Set(['value', 'type', 'id', 'htmlFor', 'disabled', 'checked', 'tabIndex', 'hidden', 'multiple', 'accept', 'placeholder', 'maxLength', 'autocomplete', 'required', 'title', 'href', 'target', 'rel', 'download', 'src', 'alt', 'rows', 'inputMode', 'noValidate']);
  function h(etiket, oz, ...ic) {
    const [ad, ...sinif] = etiket.split('.'); const e = document.createElement(ad || 'div'); if (sinif.length) e.className = sinif.join(' ');
    Object.entries(oz || {}).forEach(([k, v]) => { if (v == null) return; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'sinif') { if (v) e.className = `${e.className} ${v}`.trim(); } else if (OZ.has(k)) e[k] = v; else if (v !== false) e.setAttribute(k, v === true ? '' : String(v)); });
    ic.flat(4).forEach((c) => { if (c == null || c === false || c === '') return; e.append(c.nodeType ? c : String(c)); }); return e;
  }
  const NS = 'http://www.w3.org/2000/svg'; const daire = (x, y, r) => `M${x} ${y - r}a${r} ${r} 0 1 0 0 ${2 * r}a${r} ${r} 0 1 0 0-${2 * r}`;
  const CIZ = {
    kamyon: ['M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.650a1 1 0 0 0-.22-.62l-3.480-4.350A1 1 0 0 0 17.520 8H14', daire(17, 18, 2), daire(7, 18, 2)],
    ara: [daire(11, 11, 8), 'm21 21-4.300-4.300'], saat: [daire(12, 12, 10), 'M12 6v6l4 2'], onay: ['M20 6 9 17l-5-5'], tamam: [daire(12, 12, 10), 'm9 12 2 2 4-4'], carpi: ['M18 6 6 18M6 6l12 12'], geri: ['M19 12H5M12 19l-7-7 7-7'], ileri: ['M5 12h14M12 5l7 7-7 7'], don: ['M9 14 4 9l5-5', 'M4 9h10.500a5.500 5.500 0 0 1 0 11H11'],
    gonder: ['m22 2-7 20-4-9-9-4Z', 'M22 2 11 13'], ekle: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12'], indir: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3'], kamera: ['M14.500 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.500-3Z', daire(12, 13, 3)],
    dosya: ['M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z', 'M14 2v4a2 2 0 0 0 2 2h4M16 13H8M16 17H8'], konum: ['M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z', daire(12, 10, 3)], cikis: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9'], ay: ['M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z'],
    gunes: [daire(12, 12, 4), 'M12 2v2M12 20v2M4.930 4.930l1.410 1.410M17.660 17.660l1.410 1.410M2 12h2M20 12h2M6.340 17.660l-1.410 1.410M19.070 4.930l-1.410 1.410'], kilit: ['M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', 'M7 11V7a5 5 0 0 1 10 0v4'], kisi: ['M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2', daire(12, 7, 4)], bilgi: [daire(12, 12, 10), 'M12 16v-4M12 8h.01'],
    uyari: ['m21.730 18-8-14a2 2 0 0 0-3.480 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.730-3Z', 'M12 9v4M12 17h.01'], kurum: ['M4 22V4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v18zM9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01'], goz: ['M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z', daire(12, 12, 3)], takvim: ['M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM16 2v4M8 2v4M3 10h18'],
  };
  const ikon = (ad, sinif) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', `i${sinif ? ` ${sinif}` : ''}`); s.setAttribute('aria-hidden', 'true'); (CIZ[ad] || []).forEach((d) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); }); return s; };
  const gunSay = (a) => { const [y, m, d] = String(a).slice(0, 10).split('-').map(Number); const b = new Date(); return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 864e5); };
  const tarih = (v) => (v ? String(v).slice(0, 10).split('-').reverse().join('.') : '—'); const zaman = (v) => (v ? new Date(v).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
  // Tamamı büyük harfle kayıtlı il, ilçe ve birim adları okunur yazılır
  const okunur = (s) => { const t = String(s || ''); return t.length > 2 && t === t.toLocaleUpperCase('tr-TR') && /[A-ZÇĞİÖŞÜ]{3}/.test(t) ? t.toLocaleLowerCase('tr-TR').replace(/(^|[\s/(-])(\S)/g, (_, a, b) => a + b.toLocaleUpperCase('tr-TR')) : t; };
  // Uzun "İlçe/İl Şubesi" adları kelimenin ortasından değil, bölü işaretinden sonra alt satıra geçer
  const bolunur = (s) => String(s || '').split('/').flatMap((x, i) => (i ? ['/', document.createElement('wbr'), x] : [x]));
  const sade = (s) => String(s || '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
  let bildirimZ = 0;
  function bildir(m, tur) { let b = document.querySelector('.bildirim'); if (!b) { b = h('div.bildirim', { role: 'status', 'aria-live': 'polite' }); document.body.append(b); } b.className = `bildirim acik${tur ? ` ${tur}` : ''}`; b.replaceChildren(ikon(tur === 'hata' ? 'uyari' : 'tamam'), h('span', null, m)); clearTimeout(bildirimZ); bildirimZ = setTimeout(() => b.classList.remove('acik'), tur === 'hata' ? 7000 : 3800); }
  // Pencere: tarayıcının kendi iletişim kutusu (odak ve Esc hazır)
  function pencere(sinif, ic, kapaninca) { const d = h(`dialog.${sinif}`); d.append(...[].concat(ic(() => d.close())).flat()); d.addEventListener('close', () => { d.remove(); if (kapaninca) kapaninca(); }); d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); document.body.append(d); d.showModal(); return d; }

  /* ---------------- Tema ---------------- */
  const mq = matchMedia('(prefers-color-scheme: dark)'); const temaOku = () => { try { return localStorage.getItem('if.tema') || ''; } catch (e) { return ''; } }; const koyu = () => (temaOku() || (mq.matches ? 'koyu' : 'acik')) === 'koyu';
  const temaYaz = () => { document.documentElement.dataset.tema = koyu() ? 'koyu' : 'acik'; document.querySelectorAll('[data-tema-d]').forEach((b) => b.replaceChildren(ikon(koyu() ? 'gunes' : 'ay'))); };
  const temaDugme = () => h('button.dg-ikon', { type: 'button', 'data-tema-d': true, title: 'Açık / Koyu Görünüm', 'aria-label': 'Açık / Koyu Görünüm', onclick: () => { try { localStorage.setItem('if.tema', koyu() ? 'acik' : 'koyu'); } catch (e) { /* yok say */ } temaYaz(); } });
  mq.addEventListener('change', temaYaz); temaYaz();

  /* ---------------- Oturum ---------------- */
  let ben = null, liste = [], acik = null, suzgec = 'acik', aranan = '', kac = 30, sonHareket = Date.now(), uyariP = null;
  const isle = async (fn, dugme) => { if (dugme) { if (dugme.getAttribute('aria-busy')) return undefined; dugme.setAttribute('aria-busy', 'true'); } try { return await fn(); } catch (e) { if (e.kod === 401 && ben) { kapat(e.message); return undefined; } bildir(e.message || 'İşlem tamamlanamadı', 'hata'); return undefined; } finally { if (dugme) dugme.removeAttribute('aria-busy'); } };
  function kapat(mesaj) { ben = null; liste = []; acik = null; aranan = ''; suzgec = 'acik'; document.querySelectorAll('dialog').forEach((d) => d.close()); history.replaceState(null, '', location.pathname); girisEkrani(mesaj); }
  async function cikis(mesaj) { if (acik && acik.hakedis.dolu()) await acik.hakedis.kaydet(); try { await K.cikis(); } catch (e) { /* yok say */ } kapat(mesaj); }
  ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach((o) => window.addEventListener(o, () => { sonHareket = Date.now(); }, { passive: true, capture: true }));
  setInterval(() => {
    if (!ben) return; const g = (Date.now() - sonHareket) / 60000; if (g >= BOSTA) { cikis(`${BOSTA} dakika işlem yapılmadığı için oturumunuz kapatıldı.`); return; }
    if (g >= BOSTA - 1 && !uyariP) uyariP = pencere('kutu', (kapa) => [h('h2', null, ikon('saat'), 'Oturum Kapanıyor'), h('p', null, 'Uzun süredir işlem yapmadınız. Devam etmezseniz bir dakika içinde oturumunuz kapanır.'), h('div.kutu-alt', null, h('button.dg.ana', { type: 'button', onclick: kapa }, 'Devam Et'))], () => { uyariP = null; sonHareket = Date.now(); });
  }, 5000);

  function girisEkrani(mesaj, iyi, kullanici) {
    const hata = h('p.hata', { role: 'alert', hidden: !mesaj }, mesaj || ''); const ku = h('input', { type: 'text', id: 'ku', autocomplete: 'username', required: true, maxLength: 120 }); const si = h('input', { type: 'password', id: 'si', autocomplete: 'current-password', required: true, maxLength: 200 }); const ko = h('input', { type: 'text', id: 'ko', autocomplete: 'one-time-code', inputMode: 'numeric', maxLength: 6 }); const koA = h('div.alan', { hidden: true }, h('label', { htmlFor: 'ko' }, 'Doğrulama Kodu'), h('div.gir', null, ikon('kilit'), ko));
    const de = h('button.dg.ana.genis', { type: 'submit' }, 'Giriş Yap', ikon('ileri')); const goster = (m) => { hata.textContent = m; hata.hidden = !m; };
    const form = h('form', { noValidate: true, onsubmit: (e) => {
      e.preventDefault(); if (!ku.value.trim() || !si.value) { goster('Kullanıcı adı ve şifre zorunludur.'); (ku.value.trim() ? si : ku).focus(); return; } if (!koA.hidden && !/^\d{6}$/.test(ko.value.trim())) { goster('Doğrulama uygulamanızdaki 6 haneli kodu yazın.'); ko.focus(); return; }
      if (de.getAttribute('aria-busy')) return; de.setAttribute('aria-busy', 'true'); goster('');
      K.giris({ kullanici: ku.value.trim(), sifre: si.value, kod: koA.hidden ? '' : ko.value.trim() }).then((o) => { if (o.kodGerekli) { koA.hidden = false; ko.focus(); return; } si.value = ''; ben = o; sonHareket = Date.now(); anaEkran(); }).catch((er) => { goster(er.message || 'Giriş yapılamadı.'); (koA.hidden ? si : ko).select(); }).finally(() => de.removeAttribute('aria-busy'));
    } }, h('h1', null, 'Firma Girişi'), h('p.alt', null, 'Size atanan görevleri görüntüleyin, yaptığınız işi not ve fotoğrafla bildirin.'), h('div.alan', null, h('label', { htmlFor: 'ku' }, 'Kullanıcı'), h('div.gir', null, ikon('kisi'), ku)), h('div.alan', null, h('label', { htmlFor: 'si' }, 'Şifre'), h('div.gir', null, ikon('kilit'), si)), koA, hata, de,
    h('button.dg-yazi', { type: 'button', onclick: () => isle(async () => { if (!ku.value.trim()) { goster('Önce kullanıcı adınızı yazın.'); ku.focus(); return; } bildir(await K.sifirla(ku.value.trim())); }) }, 'Şifremi unuttum'), K.not() && h('p.bilgi', null, ikon('bilgi'), h('span', null, K.not())));
    kok.replaceChildren(h('main.giris', null, h('div.giris-ust', null, marka(), h('div', null, K.demo && h('button.dg-ikon', { type: 'button', title: 'Portala Dön', 'aria-label': 'Portala Dön', onclick: portala }, ikon('kurum')), temaDugme())), form)); temaYaz(); if (kullanici) ku.value = kullanici; (kullanici ? si : ku).focus({ preventScroll: true }); if (iyi) bildir(iyi);
  }
  // Davet bağlantısıyla gelen kullanıcı kendi şifresini belirler; ardından doğrulama uygulaması tanıtılır
  function parolaEkrani(jeton) {
    const hata = h('p.hata', { role: 'alert', hidden: true }); const goster = (m) => { hata.textContent = m; hata.hidden = !m; }; const alan = (id, l) => { const g = h('input', { type: 'password', id, autocomplete: 'new-password', maxLength: 200 }); return [g, h('div.alan', null, h('label', { htmlFor: id }, l), h('div.gir', null, ikon('kilit'), g))]; }; const [a, aE] = alan('p1', 'Yeni şifre'), [b, bE] = alan('p2', 'Yeni şifre (tekrar)');
    const de = h('button.dg.ana.genis', { type: 'submit' }, 'Şifreyi Kaydet', ikon('ileri')); const kutu = h('form', { noValidate: true, onsubmit: (e) => { e.preventDefault(); if (a.value.length < 12) { goster('Şifre en az 12 karakter olmalı.'); a.focus(); return; } if (a.value !== b.value) { goster('İki şifre aynı değil.'); b.focus(); return; } if (de.getAttribute('aria-busy')) return; de.setAttribute('aria-busy', 'true'); goster(''); K.parolaBelirle({ jeton, parola: a.value }).then((r) => { a.value = ''; b.value = ''; if (r.kodSir) kodTanit(r); else girisEkrani('', 'Şifreniz kaydedildi. Giriş yapabilirsiniz.', r.kullanici); }).catch((er) => goster(er.message)).finally(() => de.removeAttribute('aria-busy')); } }, h('h1', null, 'Şifrenizi Belirleyin'), h('p.alt', null, 'En az 12 karakter kullanın. Birkaç kelimeyi yan yana yazmak hem güçlü hem kolay hatırlanır.'), aE, bE, hata, de);
    kok.replaceChildren(h('main.giris', null, h('div.giris-ust', null, marka(), h('div', null, temaDugme())), kutu)); temaYaz(); a.focus({ preventScroll: true });
  }
  const kodTanit = (r) => kok.replaceChildren(h('main.giris', null, h('div.giris-ust', null, marka()), h('form', { onsubmit: (e) => { e.preventDefault(); girisEkrani('', '', r.kullanici); } }, h('h1', null, 'Doğrulama Uygulaması'), h('p.alt', null, 'Hesabınız ikinci bir kodla korunur. Telefonunuzdaki doğrulama uygulamasına (Microsoft Authenticator, Google Authenticator gibi) şu anahtarla hesap ekleyin:'), h('p.anahtar', null, r.kodSir.replace(/(.{4})/g, '$1 ').trim()), h('p.bilgi', null, ikon('bilgi'), h('span', null, 'Anahtar bir daha gösterilmez. Girişte uygulamada görünen 6 haneli kod istenir.')), h('button.dg.ana.genis', { type: 'submit' }, 'Ekledim, Girişe Geç', ikon('ileri')))));
  const portala = async () => { if (ben && acik && acik.hakedis.dolu()) await acik.hakedis.kaydet(); try { sessionStorage.removeItem('ip.firmaDemo'); } catch (e) { /* yok say */ } location.href = 'index.html'; };
  const marka = () => h('div.marka', null, h('span.marka-i', null, ikon('kamyon')), h('span', null, h('b', null, 'Firma Ekranı'), h('small', null, ben ? ben.firma : 'İşleyiş Portal')));

  /* ---------------- Görev listesi ---------------- */
  const DUR = { yapilacak: ['Yapılacak', 'mavi'], duzeltme: ['Düzeltme İstendi', 'kirmizi'], incelemede: ['İncelemede', 'sari'], onaylandi: ['Onaylandı', 'yesil'], iptal: ['İptal Edildi', 'gri'] };
  const SUZ = [['acik', 'Yapılacak', (g) => ['yapilacak', 'duzeltme'].includes(g.durum)], ['incelemede', 'İncelemede', (g) => g.durum === 'incelemede'], ['onaylandi', 'Onaylandı', (g) => g.durum === 'onaylandi'], ['tumu', 'Tümü', () => true]];
  const isaret = (g) => h('span.durum', { sinif: (DUR[g.durum] || DUR.iptal)[1] }, (DUR[g.durum] || DUR.iptal)[0]);
  const sure = (g) => { if (!g.hedef || !['yapilacak', 'duzeltme'].includes(g.durum)) return null; const n = gunSay(g.hedef); return h('span.sure', { sinif: n < 0 ? 'gec' : n <= 2 ? 'yakin' : '' }, n < 0 ? `${-n} gün gecikti` : n === 0 ? 'Bugün' : n === 1 ? 'Yarın' : `${n} gün kaldı`); };
  const oncelikli = (g) => (g.oncelik === 'Acil' || g.oncelik === 'Yüksek' ? h('span.oncelik', { sinif: g.oncelik === 'Acil' ? 'acil' : '' }, g.oncelik) : null);
  function suzulen() { const f = (SUZ.find((x) => x[0] === suzgec) || SUZ[0])[2]; const k = sade(aranan.trim()).split(/\s+/).filter(Boolean); const yas = suzgec === 'onaylandi' || suzgec === 'tumu'; return liste.filter((g) => f(g) && k.every((x) => sade(`${g.no} ${g.konu} ${g.kategori} ${g.yer.ad} ${g.yer.il} ${g.yer.ilce}`).includes(x))).sort((a, b) => (yas ? 0 : (b.durum === 'duzeltme') - (a.durum === 'duzeltme')) || (yas ? (a.tarih < b.tarih ? 1 : -1) : String(a.hedef || '9') < String(b.hedef || '9') ? -1 : 1)); }
  let ulEl, suzEl, dahaEl, detayEl, ekranEl;
  function anaEkran() {
    ulEl = h('ul.liste'); suzEl = h('div.suzgec', { role: 'tablist', 'aria-label': 'Görev durumu' }); dahaEl = h('div.daha'); detayEl = h('section.detay', { 'aria-label': 'Görev ayrıntısı' });
    const ara = h('input', { type: 'search', id: 'ara', placeholder: 'Görev no, konu veya şube ara…', maxLength: 80, autocomplete: 'off', oninput: () => { aranan = ara.value; kac = 30; listeCiz(); } });
    ekranEl = h('div.ekran', null, h('header.ust', null, marka(), h('div.ust-sag', null, h('span.kisi', null, ikon('kisi'), ben.kisi || ''), K.demo && h('button.dg.kucuk', { type: 'button', onclick: portala }, ikon('kurum'), 'Portala Dön'), temaDugme(), h('button.dg-ikon', { type: 'button', title: 'Çıkış', 'aria-label': 'Çıkış', onclick: () => cikis('') }, ikon('cikis')))),
      h('div.govde', null, h('section.sol', { 'aria-label': 'Görevler' }, suzEl, h('div.gir.ara', null, ikon('ara'), h('label.gizli', { htmlFor: 'ara' }, 'Görev Ara'), ara), ulEl, dahaEl), detayEl));
    kok.replaceChildren(ekranEl); temaYaz(); ulEl.replaceChildren(...[0, 1, 2, 3].map(() => h('li.iskelet'))); bosDetay();
    isle(async () => { liste = await K.gorevler(); listeCiz(); const n = decodeURIComponent(location.hash.slice(1)); if (n && liste.some((g) => g.no === n)) await ac(n); });
  }
  function listeCiz() {
    suzEl.replaceChildren(...SUZ.map(([k, l, f]) => { const n = liste.filter(f).length; return h('button', { type: 'button', role: 'tab', 'aria-selected': suzgec === k ? 'true' : 'false', onclick: () => { suzgec = k; kac = 30; listeCiz(); } }, l, h('b', null, n)); }));
    const l = suzulen(); if (!l.length) { ulEl.replaceChildren(h('li.bos', null, ikon('tamam'), h('b', null, aranan ? 'Aramanıza uyan görev yok' : suzgec === 'acik' ? 'Bekleyen işiniz yok' : 'Bu bölümde görev yok'), h('span', null, aranan ? 'Başka bir kelime deneyin veya Tümü bölümüne bakın.' : 'Yeni görev atandığında burada görünür.'))); dahaEl.replaceChildren(); return; }
    ulEl.replaceChildren(...l.slice(0, kac).map((g) => h('li', null, h('button.kart', { type: 'button', sinif: acik && acik.no === g.no ? 'secili' : '', 'aria-current': acik && acik.no === g.no ? 'true' : false, onclick: () => ac(g.no) }, h('span.kart-ust', null, isaret(g), oncelikli(g), g.yeni > 0 && h('span.yeni', { title: 'Okunmamış mesaj' }, `${g.yeni} yeni`), h('span.bosluk'), sure(g)), h('b.kart-ad', null, g.konu || 'Görev'), h('span.kart-yer', null, ikon('konum'), h('span', null, okunur(g.yer.ad) || 'Yer belirtilmedi')), h('span.kart-alt', null, h('span', null, g.no), h('span', null, `Hedef ${tarih(g.hedef)}`))))));
    dahaEl.replaceChildren(...(l.length > kac ? [h('button.dg', { type: 'button', onclick: () => { kac += 60; listeCiz(); } }, `Daha Fazla Göster (${l.length - kac})`)] : []));
  }
  const bosDetay = () => { detayEl.replaceChildren(h('div.detay-bos', null, ikon('dosya'), h('b', null, 'Bir görev seçin'), h('span', null, 'Ayrıntılar, yazışma ve dosyalar burada açılır.'))); ekranEl.classList.remove('detayda'); };

  /* ---------------- Görev ayrıntısı ---------------- */
  async function ac(no) {
    if (acik && acik.no !== no && acik.yazma.dolu() && !(await sor('Yazdıklarınız Gönderilmedi', 'Bu görevde henüz göndermediğiniz bir not veya dosya var. Başka göreve geçerseniz silinir.', 'Yine de Geç'))) return;
    if (acik && acik.no !== no && !(await hakedisBirak('Başka göreve geçerseniz'))) return;
    if (!acik || acik.no !== no) { acik = { no, veri: null, yazma: null, hakedis: null }; acik.yazma = yazmaAlani(no); acik.hakedis = hakedisAlani(no); detayEl.replaceChildren(h('div.detay-yuk', null, h('div.iskelet'), h('div.iskelet'), h('div.iskelet'))); }
    ekranEl.classList.add('detayda'); listeCiz(); history.replaceState(null, '', `#${encodeURIComponent(no)}`);
    const v = await isle(() => K.gorev(no)); if (!acik || acik.no !== no) return; if (!v) { if (!acik.veri) { acik = null; if (ben) { bosDetay(); listeCiz(); } } return; } acik.veri = v; const g = liste.find((x) => x.no === no); if (g) Object.assign(g, v, { mesajlar: undefined }); listeCiz(); detayCiz(); if (matchMedia('(max-width: 899px)').matches) detayEl.scrollTo(0, 0);
  }
  function sor(baslik, metin, tamam, ek) { return new Promise((r) => { let s = false; pencere('kutu', (kapa) => [h('h2', null, ikon('uyari'), baslik), h('p', null, metin), ek || [], h('div.kutu-alt', null, h('button.dg', { type: 'button', onclick: kapa }, 'Vazgeç'), h('button.dg.ana', { type: 'button', onclick: () => { s = true; kapa(); } }, tamam))], () => r(s)); }); }
  const DURUM_NOT = {
    yapilacak: () => ['bilgi', 'bilgi', 'İşi tamamladığınızda yaptıklarınızı yazın, fotoğraf ekleyin ve onaya gönderin.'],
    duzeltme: (g) => { const k = g.mesajlar.filter((m) => m.karar === 'duzeltme').pop(); return ['kirmizi', 'don', 'Düzeltme istendi. Eksik giderildikten sonra yeniden onaya gönderin.', k && k.metin]; },
    incelemede: (g) => ['sari', 'saat', g.gonderim ? `${zaman(g.gonderim)} tarihinde onaya gönderdiniz. Kurum inceliyor; sonucu burada göreceksiniz.` : 'Görev kurumda inceleniyor; sonucu burada göreceksiniz.'],
    onaylandi: (g) => ['yesil', 'tamam', `İşiniz onaylandı${g.karar ? ` (${zaman(g.karar)})` : ''}. Bu görev kapandı.`], iptal: () => ['gri', 'carpi', 'Bu görev iptal edildi. Yapmanız gereken bir işlem yok.'],
  };
  function detayCiz() {
    const g = acik.veri; const yer = [g.yer.adres, g.yer.adres && String(g.yer.adres).includes(g.yer.il) ? '' : [okunur(g.yer.ilce), okunur(g.yer.il)].filter(Boolean).join(' / ')].filter(Boolean).join(' · '); const [renk, ic, metin, ek] = (DURUM_NOT[g.durum] || DURUM_NOT.iptal)(g); const harita = g.yer.adres || g.yer.ad ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([g.yer.ad, g.yer.adres, g.yer.ilce, g.yer.il].filter(Boolean).join(' '))}` : '';
    const satir = (l, v) => h('div', null, h('dt', null, l), h('dd', null, v || '—')); const yazilir = ['yapilacak', 'duzeltme', 'incelemede'].includes(g.durum); const altta = detayEl.scrollTop;
    detayEl.replaceChildren(h('div.detay-ic', null, h('div.detay-ust', null, h('button.dg-ikon.geri', { type: 'button', 'aria-label': 'Listeye Dön', onclick: listeye }, ikon('geri')), h('div', null, h('h1', null, g.konu || 'Görev'), h('div.detay-meta', null, h('span.no', null, g.no), isaret(g), oncelikli(g), sure(g)))),
      h('div.not', { sinif: renk }, ikon(ic), h('div', null, h('p', null, metin), ek && h('p.vurgu', null, ek))),
      h('dl.bilgiler', null, satir('Şube / Birim', g.yer.ad && bolunur(okunur(g.yer.ad))), satir('Kategori', g.kategori), satir('Tür', g.tur), satir('Görev Tarihi', tarih(g.tarih)), satir('İstenen Başlangıç', tarih(g.istenen)), satir('Hedef Tamamlanma', tarih(g.hedef)), g.tamamlanma && ['incelemede', 'onaylandi'].includes(g.durum) ? satir('Tamamlanma', tarih(g.tamamlanma)) : null, yer && h('div.tam', null, h('dt', null, 'Adres'), h('dd', null, h('span', null, yer), harita && h('a', { href: harita, target: '_blank', rel: 'noopener noreferrer' }, ikon('konum'), 'Yol Tarifi')))),
      acik.hakedis.el, h('h2.ara-baslik', null, 'Yazışma ve Dosyalar'), g.mesajlar.length ? h('ol.akis', null, g.mesajlar.map((m) => mesajOge(g.no, m))) : h('p.bos-yazi', null, 'Henüz not veya dosya yok.'), yazilir && acik.yazma.el)); acik.yazma.durum(g); acik.hakedis.guncelle(g); detayEl.scrollTop = altta;
  }
  const listeye = async () => { if (acik && acik.yazma.dolu() && !(await sor('Yazdıklarınız Gönderilmedi', 'Henüz göndermediğiniz bir not veya dosya var. Listeye dönerseniz silinir.', 'Listeye Dön'))) return; if (!(await hakedisBirak('Listeye dönerseniz'))) return; acik = null; history.replaceState(null, '', location.pathname); bosDetay(); listeCiz(); };
  const KARAR = { gonderildi: ['Onaya gönderildi', 'gonder', 'sari'], onaylandi: ['Onaylandı', 'onay', 'yesil'], duzeltme: ['Düzeltme istendi', 'don', 'kirmizi'], hakedis: ['Hakediş kurumca güncellendi', 'dosya', 'mavi'] };
  function mesajOge(no, m) {
    const firma = m.yon === 'firma'; const k = m.tur === 'karar' ? KARAR[m.karar] || KARAR.gonderildi : null; const foto = m.tur === 'dosya' && /^image\//.test(m.mime); let resim = null;
    if (foto) { resim = h('button.kucuk-foto', { type: 'button', 'aria-label': `${m.ad} büyüt`, onclick: () => fotoAc(no, m) }, h('span.iskelet')); K.dosyaAc(no, m.id, true).then((b) => { const u = URL.createObjectURL(b); const im = h('img', { alt: m.ad, src: u, onload: () => { resim.replaceChildren(im); URL.revokeObjectURL(u); }, onerror: () => { URL.revokeObjectURL(u); resim.replaceChildren(ikon('dosya')); } }); }).catch(() => resim.replaceChildren(ikon('dosya'))); }
    return h('li', { sinif: `${firma ? 'biz' : 'kurum'}${k ? ` karar ${k[2]}` : ''}` }, h('span.akis-i', null, ikon(k ? k[1] : firma ? 'kamyon' : 'kurum')), h('div.balon', null, h('div.balon-ust', null, h('b', null, firma ? m.gonderen : 'Kurum Yetkilisi'), h('small', null, zaman(m.zaman))), k && h('p.karar-ad', null, k[0]), m.metin && h('p', null, m.metin), m.tur === 'dosya' && h('div.dosya', null, resim || h('span.dosya-i', null, ikon('dosya')), h('div.dosya-ad', null, h('b', null, m.ad), h('small', null, DOSYA.boyut(m.boyut))), h('button.dg-ikon', { type: 'button', title: 'İndir', 'aria-label': `${m.ad} indir`, onclick: (e) => isle(async () => { const b = await K.dosyaAc(no, m.id); const u = URL.createObjectURL(b); h('a', { href: u, download: DOSYA.adTemizle(m.ad, /pdf/.test(b.type) ? 'pdf' : 'jpg') }).click(); setTimeout(() => URL.revokeObjectURL(u), 4000); }, e.currentTarget) }, ikon('indir')))));
  }
  const fotoAc = (no, m) => isle(async () => { const u = URL.createObjectURL(await K.dosyaAc(no, m.id)); pencere('foto-p', (kapa) => [h('div.foto-ust', null, h('b', null, m.ad), h('button.dg-ikon', { type: 'button', 'aria-label': 'Kapat', onclick: kapa }, ikon('carpi'))), h('img', { src: u, alt: m.ad })], () => URL.revokeObjectURL(u)); });

  /* ---------------- Hakediş tablosu ----------------
     Kalemler Excel gibi bir tabloya girilir ve yazıldıkça kaydedilir. Onaya gönderilince kilitlenir; düzeltme istenirse yeniden açılır. */
  let fiyat = null; // hazır kalemler: { liste, zaman }
  const hazirKalemler = async () => { if (!fiyat || Date.now() - fiyat.zaman > 60000) fiyat = { liste: await K.kalemListesi(), zaman: Date.now() }; return fiyat.liste; };
  const HAK_NOT = { yapilacak: 'Yaptığınız işi kalem kalem girin. Yazdıklarınız kendiliğinden kaydedilir; siz onaya gönderince kurum inceler.', incelemede: 'Gönderdiğiniz hakediş inceleniyor, bu aşamada değiştirilemez.', onaylandi: 'Onaylanan hakediş.', iptal: '' }; HAK_NOT.duzeltme = HAK_NOT.yapilacak;
  function hakedisAlani(no) {
    let T = null, tur = '', son = [], kirli = false, is = null, bekle = 0; const kutu = h('div'), not = h('p.hak-not');
    const xl = h('button.dg.kucuk', { type: 'button', onclick: () => { const l = tur === 'duz' && T ? T.oku() : son; if (!l.length) { bildir('Tabloda kalem yok.', 'hata'); return; } const u = URL.createObjectURL(HAKEDIS.xlsx(l, `Hakediş ${no}`)); h('a', { href: u, download: `hakedis-${String(no).replace(/[^\w-]+/g, '-')}.xlsx` }).click(); setTimeout(() => URL.revokeObjectURL(u), 4000); } }, ikon('indir'), 'Excel’e Aktar');
    const el = h('section.hak', { 'aria-label': 'Hakediş' }, h('div.hak-bas', null, h('h2.ara-baslik', null, 'Hakediş'), xl), not, kutu);
    const degisti = () => { kirli = true; T.durum('Kaydediliyor…'); clearTimeout(bekle); bekle = setTimeout(kaydet, 900); };
    async function kaydet() {
      clearTimeout(bekle); while (is) await is; if (!kirli || !T) return !kirli; kirli = false; const t = T; let tamam = true;
      is = (async () => {
        try {
          const l = t.oku(); const y = await K.hakedis(no, { kalemler: l, bilinen: son.map((k) => k.id), degisen: HAKEDIS.degisen(l, son) }); son = y; if (acik && acik.no === no && acik.veri) acik.veri.kalemler = y;
          if (!kirli && T === t) { if (!HAKEDIS.ayni(y, t.oku())) t.yaz(y); if (t.gecersiz()) t.durum('Kırmızı işaretli değerler kaydedilmedi', 'kotu'); else t.durum(`Kaydedildi · ${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`, 'iyi'); }
        } catch (e) {
          tamam = false; kirli = true; if (e.kod === 401) { kapat(e.message); return; } if (T === t) t.durum(e.kod ? e.message : 'Kaydedilemedi, yeniden denenecek', 'kotu'); if (e.kod === 409 || e.kod === 404) tazele(); else bekle = setTimeout(kaydet, e.kod === 429 ? 30000 : 8000);
        }
      })(); await is; is = null; return tamam;
    }
    async function guncelle(g) {
      const y = ['yapilacak', 'duzeltme'].includes(g.durum) ? 'duz' : 'oku'; not.textContent = y === 'oku' && !g.kalemler.length ? 'Bu görev için hakediş kalemi girilmedi.' : HAK_NOT[g.durum]; xl.hidden = y === 'oku' && !g.kalemler.length; el.hidden = g.durum === 'iptal' && !g.kalemler.length;
      if (tur === y) { if (T && !kirli && !is && !HAKEDIS.ayni(g.kalemler, son)) { son = g.kalemler; T.yaz(son); } return; }
      tur = y; son = g.kalemler; kirli = false; clearTimeout(bekle); T = null; let hazir = [];
      if (y === 'duz') { kutu.replaceChildren(h('div.iskelet')); try { hazir = await hazirKalemler(); } catch (e) { if (e.kod === 401) { kapat(e.message); return; } bildir('Hazır kalemler alınamadı; kalemleri elle yazabilirsiniz.', 'hata'); } if (tur !== y || T) return; }
      T = HAKEDIS.tablo({ kalemler: son, hazir, duzenle: y === 'duz', degisti, bildir }); kutu.replaceChildren(...(y === 'duz' || son.length ? [T.el] : []));
    }
    // Onaya göndermeden önce: eksik satırı gösterir, bekleyen değişikliği kaydeder. Sorun varsa null döner
    async function kontrol() {
      if (tur === 'duz' && T) { const e = T.dogrula(); if (e.length) { bildir(`Hakediş tablosunda ${e[0].m}.`, 'hata'); return null; } if ((kirli || is) && !(await kaydet())) { bildir('Hakediş kaydedilemedi. Bağlantınızı kontrol edip yeniden deneyin.', 'hata'); return null; } }
      return { adet: son.length, toplam: HAKEDIS.toplam(son) };
    }
    return { el, guncelle, kaydet, kontrol, dolu: () => kirli || !!is };
  }
  // Görevden çıkarken bekleyen hakediş değişikliği kaydedilir; kaydedilemezse sorulur
  const hakedisBirak = async (ne) => !acik.hakedis.dolu() || (await acik.hakedis.kaydet()) || !acik || sor('Hakediş Kaydedilemedi', `Hakediş tablosundaki son değişiklikler kaydedilemedi. ${ne} silinir.`, 'Yine de Çık');
  const hakedisOzet = (hk) => (hk.adet ? h('dl.sor-ozet', null, h('div', null, h('dt', null, 'Hakediş'), h('dd', null, `${hk.adet} kalem`)), h('div', null, h('dt', null, 'Toplam (KDV hariç)'), h('dd', null, `${HAKEDIS.yaz(hk.toplam, 'para')} ₺`))) : h('p.sor-uyari', null, ikon('bilgi'), h('span', null, 'Hakediş tablosuna kalem girmediniz. Onaya gönderdikten sonra kalem ekleyemezsiniz.')));

  /* ---------------- Not, dosya ve onaya gönderme ---------------- */
  function yazmaAlani(no) {
    const dosyalar = []; let durum = '', mesajVar = false; const ta = h('textarea', { id: 'yeni-not', rows: 3, maxLength: DOSYA.METIN, placeholder: 'Yaptığınız işi, kullandığınız malzemeyi veya sorunuzu yazın…' }); const say = h('small.say'); const secili = h('ul.secili', { hidden: true });
    const yaz = () => { say.textContent = ta.value.length > DOSYA.METIN * 0.8 ? `${ta.value.length} / ${DOSYA.METIN}` : ''; ta.style.height = 'auto'; ta.style.height = `${Math.min(320, ta.scrollHeight + 2)}px`; }; ta.addEventListener('input', yaz);
    const girdi = (ozel) => h('input.gizli', { type: 'file', multiple: true, tabIndex: -1, ...ozel, onchange: (e) => { const l = [...e.target.files]; e.target.value = ''; ekle(l); } });
    const dosyaG = girdi({ accept: DOSYA.KABUL }), kameraG = girdi({ accept: 'image/*', capture: 'environment' });
    const seciliCiz = () => { secili.hidden = !dosyalar.length; secili.replaceChildren(...dosyalar.map((d) => h('li', null, ikon('dosya'), h('span', null, d.ad), h('small', null, d.hazir ? DOSYA.boyut(d.hazir.boyut) : 'hazırlanıyor…'), h('button.dg-ikon', { type: 'button', 'aria-label': `${d.ad} kaldır`, onclick: () => { dosyalar.splice(dosyalar.indexOf(d), 1); seciliCiz(); } }, ikon('carpi'))))); };
    async function ekle(l) { for (const f of l) { if (dosyalar.length >= 10) { bildir('Bir seferde en fazla 10 dosya ekleyebilirsiniz.', 'hata'); break; } const d = { ad: DOSYA.adTemizle(f.name), hazir: null }; dosyalar.push(d); seciliCiz(); try { d.hazir = await DOSYA.hazirla(f); d.ad = d.hazir.ad; } catch (e) { dosyalar.splice(dosyalar.indexOf(d), 1); bildir(e.message, 'hata'); } seciliCiz(); } }
    const hazirMi = () => { if (dosyalar.some((d) => !d.hazir)) { bildir('Dosyalar hazırlanıyor, birkaç saniye sonra yeniden deneyin.', 'hata'); return false; } return true; };
    // Gönderilen dosya listeden düşer: yarıda kesilirse kalanlar yeniden gönderilebilir, aynısı iki kez gitmez
    const dosyaYolla = async () => { while (dosyalar.length) { await K.dosya(no, dosyalar[0].hazir); dosyalar.shift(); seciliCiz(); } };
    const bitti = async (m) => { ta.value = ''; yaz(); bildir(m); liste = await K.gorevler(); await ac(no); };
    const gB = h('button.dg', { type: 'button', onclick: () => { if (!ta.value.trim() && !dosyalar.length) { ta.focus(); bildir('Önce bir not yazın veya dosya seçin.', 'hata'); return; } if (!hazirMi()) return; isle(async () => { if (ta.value.trim()) { await K.mesaj(no, ta.value.trim()); ta.value = ''; yaz(); } await dosyaYolla(); await bitti('Gönderildi'); }, gB); } }, ikon('gonder'), 'Notu Gönder');
    const tB = h('button.dg.ana', { type: 'button', onclick: async () => {
      if (!ta.value.trim() && !dosyalar.length && !mesajVar) { ta.focus(); bildir('Göndermeden önce yaptığınız işi yazın veya fotoğraf ekleyin.', 'hata'); return; } if (!hazirMi()) return;
      const hk = await acik.hakedis.kontrol(); if (!hk || !acik || acik.no !== no) return;
      if (!(await sor('Onaya Gönder', 'İşi tamamladığınızı bildiriyorsunuz. Kurum inceleyip onaylayacak veya düzeltme isteyecek. Devam edilsin mi?', 'Onaya Gönder', hakedisOzet(hk)))) return;
      isle(async () => { await dosyaYolla(); try { await K.gonder(no, ta.value.trim(), hk.toplam); } catch (e) { if (e.kod === 409) tazele(); throw e; } await bitti('Onaya gönderildi'); }, tB);
    } }, ikon('onay'), 'İşi Tamamladım, Onaya Gönder');
    const el = h('div.yazma', null, h('label', { htmlFor: 'yeni-not' }, 'Not veya dosya ekleyin'), ta, say, secili, h('div.yazma-alt', null, h('button.dg.kucuk', { type: 'button', onclick: () => dosyaG.click() }, ikon('ekle'), 'Fotoğraf / PDF'), h('button.dg.kucuk.kamera', { type: 'button', onclick: () => kameraG.click() }, ikon('kamera'), 'Fotoğraf Çek'), h('span.bosluk'), gB, tB), h('p.kucuk-not', null, 'Fotoğraflardaki konum bilgisi gönderilmeden silinir. PDF en fazla 10 MB.'), dosyaG, kameraG);
    ta.addEventListener('paste', (e) => { const f = [...(e.clipboardData ? e.clipboardData.files : [])]; if (f.length) { e.preventDefault(); ekle(f); } });
    ['dragover', 'dragleave', 'drop'].forEach((o) => el.addEventListener(o, (e) => { if (!e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); el.classList.toggle('ustunde', o === 'dragover'); if (o === 'drop') ekle([...e.dataTransfer.files]); }));
    return { el, dolu: () => !!ta.value.trim() || dosyalar.length > 0, durum: (g) => { durum = g.durum; const son = g.mesajlar.filter((m) => m.karar === 'duzeltme').reduce((a, m) => (m.zaman > a ? m.zaman : a), ''); mesajVar = g.mesajlar.some((m) => m.yon === 'firma' && m.tur !== 'karar' && m.zaman > son); tB.hidden = durum === 'incelemede'; gB.classList.toggle('ana', durum === 'incelemede'); } };
  }
  window.addEventListener('beforeunload', (e) => { if (!ben || !acik) return; const hk = acik.hakedis.dolu(); if (hk) acik.hakedis.kaydet(); if (hk || acik.yazma.dolu()) e.preventDefault(); });

  /* ---------------- Başlangıç ---------------- */
  let yenileZ = 0;
  // Kurum bir karar verdiğinde veya mesaj yazdığında liste ve açık görev kendiliğinden tazelenir; yazılan not korunur
  const tazele = () => { clearTimeout(yenileZ); yenileZ = setTimeout(async () => { if (!ben) return; try { liste = await K.gorevler(); listeCiz(); if (acik && acik.veri) { const v = await K.gorev(acik.no); if (acik && v.no === acik.no && JSON.stringify(v) !== JSON.stringify(acik.veri)) { const once = acik.veri.durum; acik.veri = v; const g = liste.find((x) => x.no === v.no); if (g) g.yeni = 0; listeCiz(); const od = document.activeElement; const sec = od && 'selectionStart' in od && od.selectionStart != null ? [od.selectionStart, od.selectionEnd] : null; detayCiz(); if (od && od.isConnected) { od.focus({ preventScroll: true }); if (sec) od.setSelectionRange(...sec); } if (once !== v.durum) bildir(`Görevin durumu değişti: ${(DUR[v.durum] || DUR.iptal)[0]}`); } } } catch (e) { if (e.kod === 401) kapat(e.message); else if (e.kod === 404 && acik) { acik = null; bosDetay(); listeCiz(); bildir('Açık olan görev artık size atanmış değil.', 'hata'); } } }, 350); };
  if (!K) { kok.replaceChildren(h('main.giris', null, h('div.giris-ust', null, marka()), h('div.kapali', null, ikon('kilit'), h('h1', null, 'Firma Ekranı Kapalı'), h('p.alt', null, 'Bu ekran henüz kullanıma açılmadı. Sizinle çalışan kurum yetkilisine başvurun.')))); return; }
  window.addEventListener('hashchange', () => { const n = decodeURIComponent(location.hash.slice(1)); if (ben && n && (!acik || acik.no !== n) && liste.some((g) => g.no === n)) ac(n); });
  const davetMi = () => { const d = !ben && K.parolaBelirle && /^#davet=([\w-]{20,})$/.exec(location.hash); if (d) { history.replaceState(null, '', location.pathname); parolaEkrani(d[1]); } return !!d; }; // bağlantı adres çubuğunda kalmaz
  window.addEventListener('hashchange', davetMi); if (davetMi()) return;
  K.dinle(tazele); K.oturum().then((o) => { if (o) { ben = o; anaEkran(); } else girisEkrani(''); }).catch((e) => girisEkrani(e.message));
})();