/* =========================================================
   Depo Menkulleri: TUTOM, ATOM ve Kule depolarındaki menkuller
   Şubeye / depoya gönderme (sabit kıymetler raporu) · fatura içeriğindeki menkuller
   Liste · ekle / kaldır · seçilileri e-posta listesine ekle · destek hizmetlerine
   “ilgili menkullerin şubeye kaydedilmesi” maili (kopyala, e-posta uygulaması, servisle gönder)
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, fmtInt, fmtDate, badge, toast, modal, confirmBox } = UI;
  const LS = DB.LS;
  const DEPOLAR = ['TUTOM', 'ATOM', 'Kule'];
  const DEPO_AD = { TUTOM: 'TUTOM Deposu', ATOM: 'ATOM Deposu', Kule: 'Kule Deposu' };
  const KATEGORI = ['Mobilya', 'Bilgi İşlem', 'Bankacılık Ekipmanı', 'Güvenlik', 'Elektrik', 'Mekanik', 'Reklam / Tabela', 'Diğer'];
  const DURUM = ['Depoda', 'Şubeye Gönderildi', 'Kayıt Talep Edildi', 'Hurda'];
  const sepet = () => LS.get('menkul.sepet', []) || [];
  const setSepet = (l) => LS.set('menkul.sepet', [...new Set(l)]);
  const cfg = () => ({ kime: 'destek.hizmetleri@kurum.example', bilgi: '', ...(LS.get('menkul.mail', {}) || {}) });
  const yetki = () => !window.YETKI || YETKI.can('binaSube');
  const list = () => DB.menkuller || [];

  function ekleDialog(onDone, rec) { if (!yetki()) { YETKI.deny('binaSube'); return; } if (rec && window.KILIT) return KILIT.sar('menkuller', rec.menkulNo, `${rec.menkulNo} · ${rec.ad}`, () => ekleDialog0(onDone, rec)); return ekleDialog0(onDone, rec); }
  function ekleDialog0(onDone, rec) {
    if (!yetki()) { YETKI.deny('binaSube'); return; }
    const r = rec || { menkulNo: '', ad: '', kategori: 'Mobilya', depo: 'TUTOM', adet: 1, konum: '', durum: 'Depoda', not: '' };
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('save', 'sm')}${rec ? 'Kaydet' : 'Menkul Ekle'}</button>`;
    const m = modal({ title: rec ? 'Menkulü Düzenle' : 'Menkul Ekle', icon: 'box', wide: true, body: `<div class="form-grid">
      <div class="field"><label for="mk_no">Menkul No <span class="req">*</span></label><input class="input" id="mk_no" value="${esc(r.menkulNo)}" ${rec ? 'readonly' : ''} placeholder="Örn. 2026001234"></div>
      <div class="field"><label for="mk_d">Depo <span class="req">*</span></label><select class="select" id="mk_d">${DEPOLAR.map((d) => `<option value="${d}" ${d === r.depo ? 'selected' : ''}>${DEPO_AD[d]}</option>`).join('')}</select></div>
      <div class="field span-2"><label for="mk_a">Menkul Adı / Tanımı <span class="req">*</span></label><input class="input" id="mk_a" value="${esc(r.ad)}" placeholder="Örn. Gişe bankosu, 3 kişilik bekleme koltuğu"></div>
      <div class="field"><label for="mk_k">Kategori</label><select class="select" id="mk_k">${KATEGORI.map((k) => `<option ${k === r.kategori ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
      <div class="field"><label for="mk_n">Adet</label><input class="input" type="number" min="1" id="mk_n" value="${esc(r.adet)}"></div>
      <div class="field"><label for="mk_r">Depo İçi Konum</label><input class="input" id="mk_r" value="${esc(r.konum)}" placeholder="Örn. Raf B-12"></div>
      <div class="field"><label for="mk_s">Durum</label><select class="select" id="mk_s">${DURUM.map((k) => `<option ${k === r.durum ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
      <div class="field span-2"><label for="mk_t">Not</label><textarea class="textarea" id="mk_t">${esc(r.not || '')}</textarea></div></div>`, foot });
    const q = (s) => m.el.querySelector(s);
    foot.querySelector('[data-ok]').onclick = () => {
      const o = { ...r, menkulNo: q('#mk_no').value.trim(), depo: q('#mk_d').value, ad: q('#mk_a').value.trim(), kategori: q('#mk_k').value, adet: Number(q('#mk_n').value) || 1, konum: q('#mk_r').value.trim(), durum: q('#mk_s').value, not: q('#mk_t').value.trim() };
      if (!o.menkulNo) { q('#mk_no').classList.add('invalid'); toast('Menkul numarasını girin', { type: 'error' }); return; }
      if (!o.ad) { q('#mk_a').classList.add('invalid'); toast('Menkul adını girin', { type: 'error' }); return; }
      if (!rec && DB.get('menkuller', o.menkulNo)) { q('#mk_no').classList.add('invalid'); toast('Bu menkul numarası zaten kayıtlı', { type: 'error' }); return; }
      if (rec) DB.update('menkuller', o.menkulNo, o); else DB.add('menkuller', { ...o, eklenme: DB.iso(DB.TODAY), ekleyen: DB.ME.ad });
      m.close(); APP.undoToast(rec ? 'Menkul güncellendi' : `<b>${esc(o.menkulNo)}</b> ${esc(DEPO_AD[o.depo])} listesine eklendi`, () => APP.rerender()); onDone();
    };
  }

  // Destek hizmetlerine gönderilecek profesyonel mail
  function mailMetni(xs, sube) {
    const depolar = [...new Set(xs.map((x) => x.depo))];
    const subeTxt = sube ? `${sube.ad} (${sube.kod})` : '[Şube adı ve kodu]';
    const konu = `Depo Menkullerinin ${sube ? sube.ad : 'Şube'} Kayıtlarına Aktarılması Hk.`;
    const L = [];
    L.push('Sayın Destek Hizmetleri Yetkilileri,', '');
    L.push(`Kurumumuza ait ${depolar.join(', ').replace(/, ([^,]*)$/, ' ve $1')} ${depolar.length > 1 ? 'depolarında' : 'deposunda'} bulunan ve aşağıda menkul numaraları ile tanımları belirtilen ${xs.length} kalem menkul, ${subeTxt} bünyesinde kullanılmak üzere ilgili şubeye tahsis edilmiştir.`, '');
    L.push('İlgili menkullerin depo kayıtlarından düşülerek şubenin demirbaş (sabit kıymet) kayıtlarına aktarılması hususunda gereğinin yapılmasını rica ederiz.', '');
    xs.forEach((x, i) => L.push(`${i + 1}. Menkul No: ${x.menkulNo} · ${x.ad} · Adet: ${x.adet || 1} · ${DEPO_AD[x.depo] || x.depo}${x.konum ? ` (${x.konum})` : ''}`));
    L.push('', `Toplam: ${xs.length} kalem, ${fmtInt(xs.reduce((s, x) => s + (Number(x.adet) || 1), 0))} adet`, '');
    L.push('Kayıt işlemlerinin tamamlanmasının ardından tarafımıza bilgi verilmesini rica eder, iyi çalışmalar dileriz.', '', 'Saygılarımızla,', DB.ME.ad, [DB.ME.unvan, DB.ME.birim].filter(Boolean).join(' · '));
    return { konu, govde: L.join('\n') };
  }

  function mailDialog(onDone) {
    const xs = sepet().map((no) => DB.get('menkuller', no)).filter(Boolean);
    if (!xs.length) { toast('E-posta listesi boş. Önce menkul seçip “Seçilileri E-postaya Ekle”ye basın.', { type: 'warn' }); return; }
    const c = cfg(); let sube = null;
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn btn-ghost" data-copy style="margin-right:auto">${icon('copy', 'sm')}Kopyala</button><a class="btn" data-mailto>${icon('mail', 'sm')}E-posta Uygulamasında Aç</a><button class="btn btn-primary" data-send>${icon('send', 'sm')}Gönder</button>`;
    const m = modal({ title: 'Destek Hizmetlerine Menkul Kayıt Maili', icon: 'mail', wide: true, body: `<div class="form-grid">
      <div class="field"><label for="mm_k">Kime</label><input class="input" id="mm_k" value="${esc(c.kime)}"></div>
      <div class="field"><label for="mm_b">Bilgi (CC)</label><input class="input" id="mm_b" value="${esc(c.bilgi)}" placeholder="isteğe bağlı"></div>
      <div class="field span-2"><label for="mm_s">Kaydedilecek Şube <span class="req">*</span></label><input class="input" id="mm_s" list="mm_sl" placeholder="Şube adı veya kodu yazın"><datalist id="mm_sl">${DB.subeler.filter((s) => s.aktif !== false).map((s) => `<option value="${esc(s.kod)} · ${esc(s.ad)}">`).join('')}</datalist></div>
      <div class="field span-2"><label for="mm_c">Konu</label><input class="input" id="mm_c"></div>
      <div class="field span-2"><label for="mm_g">Metin</label><textarea class="textarea" id="mm_g" style="min-height:300px;font-family:inherit"></textarea></div></div>
      <label class="check" style="margin-top:6px"><input type="checkbox" id="mm_x" checked> Gönderince menkullerin durumunu “Kayıt Talep Edildi” yap ve e-posta listesini boşalt</label>`, foot });
    const q = (s) => m.el.querySelector(s);
    const fill = () => { const t = mailMetni(xs, sube); q('#mm_c').value = t.konu; q('#mm_g').value = t.govde; };
    q('#mm_s').oninput = () => { const v = q('#mm_s').value; const kod = v.split(' · ')[0].trim(); sube = DB.get('subeler', kod) || DB.subeler.find((s) => UI.norm(s.ad) === UI.norm(v)) || null; fill(); };
    fill();
    const bitti = (msg) => {
      if (window.YETKI && YETKI.isAdmin()) LS.set('menkul.mail', { kime: q('#mm_k').value.trim(), bilgi: q('#mm_b').value.trim() });
      if (q('#mm_x').checked) { xs.forEach((x) => DB.update('menkuller', x.menkulNo, { ...(x.durum === SK_DEPODA ? {} : { durum: 'Kayıt Talep Edildi' }), subeKod: sube ? sube.kod : x.subeKod || '', subeAdi: sube ? sube.ad : x.subeAdi || '', talepTarihi: DB.iso(DB.TODAY) })); setSepet([]); }
      m.close(); toast(msg); onDone();
    };
    foot.querySelector('[data-copy]').onclick = () => { UI.copyText(`Konu: ${q('#mm_c').value}\n\n${q('#mm_g').value}`); toast('Mail metni kopyalandı'); };
    foot.querySelector('[data-mailto]').addEventListener('click', async (e) => {
      e.preventDefault(); if (!sube) { toast('Önce kaydedilecek şubeyi seçin', { type: 'warn' }); return; }
      await UI.mailAc({ to: q('#mm_k').value, cc: q('#mm_b').value, konu: q('#mm_c').value, govde: q('#mm_g').value });
      // Taslağın açılması gönderildiği anlamına gelmez: durum, onaydan sonra değişir
      if (await UI.confirmBox('Mail Gönderildi mi?', 'E-posta uygulamanızda taslak açıldı. Maili gönderdiyseniz menkullerin durumu güncellenir.', 'Gönderdim')) bitti('Mail gönderildi olarak kaydedildi');
    });
    foot.querySelector('[data-send]').onclick = async () => {
      if (!sube) { q('#mm_s').classList.add('invalid'); toast('Kaydedilecek şubeyi seçin', { type: 'error' }); return; }
      if (!q('#mm_k').value.trim()) { q('#mm_k').classList.add('invalid'); return; }
      if (!window.RAPOR || !(LS.get('rapor.mail', {}) || {}).url) { toast('E-posta servisi tanımlı değil. “E-posta Uygulamasında Aç” veya “Kopyala” ile gönderin; servis Otomatik Raporlama › E-posta Ayarları’ndan tanımlanır.', { type: 'warn', ms: 8000 }); return; }
      try { await RAPOR.sendMail([q('#mm_k').value.trim(), q('#mm_b').value.trim()].filter(Boolean).join(','), q('#mm_c').value, q('#mm_g').value); bitti('Mail destek hizmetlerine gönderildi'); } catch (e) { toast('Gönderilemedi: ' + esc(e.message), { type: 'error' }); }
    };
  }

  /* ---------------- Menkul gönderme: depo, şube ve fatura içeriği arasında ----------------
     Kaynak: { tip: 'depo', id: menkulNo } · { tip: 'sube', id: sabit kıymet kayıt no } · { tip: 'fatura', id: faturaNo, satir: satırNo }
     Hedef:  { tip: 'sube', sube } → şubenin sabit kıymetler raporu · { tip: 'depo', depo } → depo menkulleri
     Bir gönderimdeki bütün kayıtlar tek geri alma adımıdır. */
  const SK_DEPODA = 'Şubeye Gönderildi';
  const bos = (v) => v === '' || v == null;
  const kurus = (v) => Math.round(v * 100) / 100;
  const pay = (v, n, t) => (bos(v) ? '' : n >= t ? Number(v) : kurus((Number(v) * n) / t)); // tutarın gönderilen adede düşen payı
  const kalan = (v, n, t) => (bos(v) ? '' : kurus(Number(v) - pay(v, n, t)));
  const topla = (a, b) => (bos(a) && bos(b) ? '' : kurus((Number(a) || 0) + (Number(b) || 0)));
  const net = (m, a) => (bos(m) ? '' : kurus(Number(m) - (Number(a) || 0)));
  const tekNo = (ds, alan, ist) => { const var0 = new Set(DB.DS[ds].map((r) => String(r[alan]))); let n = String(ist), i = 2; while (var0.has(n)) n = `${ist}-${i++}`; return n; };
  const skId = () => String(DB.sabitKiymet.reduce((m, r) => Math.max(m, Number(r.id) || 0), 100000) + 1);
  const bagli = (no) => (bos(no) ? [] : DB.sabitKiymet.filter((r) => String(r.menkulNo || '') === String(no)));
  const satirKalan = (s) => Math.max(0, (Number(s.adet) || 0) - (Number(s.gonderilen) || 0));

  // Kaynağın güncel hali; gönderilemiyorsa engel nedeni
  function oku(k) {
    if (k.tip === 'depo') {
      const r = DB.get('menkuller', k.id); if (!r) return null; const yer = DEPO_AD[r.depo] || r.depo;
      return { r, ds: 'menkuller', no: r.menkulNo, ad: r.ad, kategori: r.kategori, max: Number(r.adet) || 1, yer, maliyet: r.maliyet, engel: r.durum === 'Hurda' ? 'hurda' : r.durum === SK_DEPODA && bagli(r.menkulNo).length ? `zaten ${r.subeAdi || 'şubede'} kaydında` : '' };
    }
    if (k.tip === 'sube') { const r = DB.get('sabitKiymet', k.id); return r && { r, ds: 'sabitKiymet', no: r.demirbasNo, ad: r.ad, kategori: r.kategori, max: Number(r.adet) || 1, yer: r.subeAdi, maliyet: r.maliyet, engel: '' }; }
    const f = DB.get('faturalar', k.id); const s = f && (f.icerik || []).find((x) => String(x.id) === String(k.satir)); if (!s) return null;
    return { r: f, s, ds: 'faturalar', no: `${f.no}-${(f.icerik || []).indexOf(s) + 1}`, ad: s.ad, kategori: s.kategori, max: satirKalan(s), yer: `Fatura ${f.no}`, maliyet: bos(s.birimFiyat) ? '' : kurus(Number(s.birimFiyat) * satirKalan(s)), engel: f.durum === 'Reddedildi' ? 'fatura reddedilmiş' : satirKalan(s) ? '' : 'tamamı gönderilmiş' };
  }

  // Gönderilen parçanın taşıdığı bilgiler
  function parca(o, n, girilen) {
    const r = o.r; const mal = !bos(girilen) ? Number(girilen) : pay(o.maliyet, n, o.max); const fat = o.ds === 'faturalar';
    return { ad: o.ad, kategori: o.kategori || 'Diğer', adet: n, maliyet: mal, birikmisAmortisman: fat ? (bos(mal) ? '' : 0) : pay(r.birikmisAmortisman, n, o.max), edinimTarihi: fat ? r.tarih || DB.iso(DB.TODAY) : r.edinimTarihi || '', faturaNo: fat ? r.no : r.faturaNo || '', kaynak: o.yer };
  }
  function subeyeYaz(p, sube, konum, demirbasNo, menkulNo) {
    DB.add('sabitKiymet', { id: skId(), demirbasNo: tekNo('sabitKiymet', 'demirbasNo', demirbasNo), subeKod: sube.kod, subeAdi: sube.ad, ad: p.ad, kategori: p.kategori, adet: p.adet, edinimTarihi: p.edinimTarihi || DB.iso(DB.TODAY), maliyet: p.maliyet, birikmisAmortisman: p.birikmisAmortisman, netDeger: net(p.maliyet, p.birikmisAmortisman), konum: konum || '', durum: 'Kullanımda', menkulNo: menkulNo || '', faturaNo: p.faturaNo, kaynak: p.kaynak, aktarimTarihi: DB.iso(DB.TODAY) });
  }
  function depoyaYaz(p, depo, konum, no, demirbasNo) {
    DB.add('menkuller', { menkulNo: tekNo('menkuller', 'menkulNo', no), ad: p.ad, kategori: p.kategori, depo, adet: p.adet, konum: konum || '', durum: 'Depoda', subeKod: '', subeAdi: '', eklenme: DB.iso(DB.TODAY), ekleyen: DB.ME.ad, not: p.kaynak ? `${p.kaynak} kaydından geldi` : '', demirbasNo: demirbasNo || '', edinimTarihi: p.edinimTarihi, maliyet: p.maliyet, birikmisAmortisman: p.birikmisAmortisman, faturaNo: p.faturaNo });
  }

  function tekAktar(k, n, girilen, h) {
    const o = oku(k); if (!o || o.engel) return false; n = Math.min(o.max, Math.max(1, Math.floor(Number(n) || 1))); const tam = n >= o.max; const r = o.r; const p = parca(o, n, girilen); const bugun = DB.iso(DB.TODAY);
    const azalt = () => ({ adet: o.max - n, ...(bos(r.maliyet) ? {} : { maliyet: kalan(r.maliyet, n, o.max), birikmisAmortisman: kalan(r.birikmisAmortisman, n, o.max) }) });
    if (k.tip === 'depo') {
      if (h.tip === 'sube') {
        subeyeYaz(p, h.sube, h.konum, r.demirbasNo || r.menkulNo, r.menkulNo);
        DB.update('menkuller', r.menkulNo, tam ? { durum: SK_DEPODA, subeKod: h.sube.kod, subeAdi: h.sube.ad } : azalt()); return true;
      }
      if (r.depo === h.depo && r.durum === 'Depoda') return false;
      if (tam) DB.update('menkuller', r.menkulNo, { depo: h.depo, konum: h.konum || '', durum: 'Depoda', subeKod: '', subeAdi: '' });
      else { depoyaYaz(p, h.depo, h.konum, r.menkulNo, r.demirbasNo); DB.update('menkuller', r.menkulNo, azalt()); }
      return true;
    }
    if (k.tip === 'sube') {
      const L = bos(r.menkulNo) ? null : DB.get('menkuller', r.menkulNo); const tekBag = L && L.durum === SK_DEPODA && tam && bagli(r.menkulNo).length === 1; const eskiMenkul = r.menkulNo;
      if (h.tip === 'sube') {
        if (String(r.subeKod) === String(h.sube.kod)) return false;
        if (tam) DB.update('sabitKiymet', r.id, { subeKod: h.sube.kod, subeAdi: h.sube.ad, konum: h.konum || '', kaynak: r.subeAdi, aktarimTarihi: bugun });
        else { subeyeYaz(p, h.sube, h.konum, r.demirbasNo, eskiMenkul); DB.update('sabitKiymet', r.id, { ...azalt(), netDeger: net(kalan(r.maliyet, n, o.max), kalan(r.birikmisAmortisman, n, o.max)) }); }
        if (tekBag) DB.update('menkuller', L.menkulNo, { subeKod: h.sube.kod, subeAdi: h.sube.ad });
        return true;
      }
      const tasi = { demirbasNo: r.demirbasNo, edinimTarihi: p.edinimTarihi };
      if (tekBag) DB.update('menkuller', L.menkulNo, { ...tasi, depo: h.depo, konum: h.konum || '', durum: 'Depoda', subeKod: '', subeAdi: '', adet: n, maliyet: p.maliyet, birikmisAmortisman: p.birikmisAmortisman });
      else if (L && L.depo === h.depo && L.durum === 'Depoda') DB.update('menkuller', L.menkulNo, { ...tasi, adet: (Number(L.adet) || 0) + n, maliyet: topla(L.maliyet, p.maliyet), birikmisAmortisman: topla(L.birikmisAmortisman, p.birikmisAmortisman) });
      else depoyaYaz(p, h.depo, h.konum, eskiMenkul || r.demirbasNo, r.demirbasNo);
      if (tam) DB.remove('sabitKiymet', r.id); else DB.update('sabitKiymet', r.id, { ...azalt(), netDeger: net(kalan(r.maliyet, n, o.max), kalan(r.birikmisAmortisman, n, o.max)) });
      return true;
    }
    if (h.tip === 'sube') subeyeYaz(p, h.sube, h.konum, o.no, ''); else depoyaYaz(p, h.depo, h.konum, o.no, '');
    const yer = h.tip === 'sube' ? h.sube.ad : DEPO_AD[h.depo] || h.depo;
    DB.update('faturalar', r.no, { icerik: r.icerik.map((x) => (x === o.s ? { ...x, gonderilen: (Number(x.gonderilen) || 0) + n, yer: [x.yer, `${yer} (${n})`].filter(Boolean).join(', ') } : x)) });
    return true;
  }
  // isler: [{ k, n, maliyet }] · başka birinin düzenlediği kayıt varsa hiçbir şey yazılmaz
  function aktar(isler, hedef) {
    if (!yetki()) { YETKI.deny('binaSube'); return 0; }
    if (window.KILIT && isler.some((x) => { const o = oku(x.k); if (!o) return false; const m = x.k.tip === 'sube' && o.r.menkulNo; return KILIT.engel(o.ds, o.ds === 'faturalar' ? o.r.no : x.k.id) || (m && DB.get('menkuller', m) && KILIT.engel('menkuller', m)); })) return 0;
    let n = 0; isler.forEach((x) => { if (tekAktar(x.k, x.n, x.maliyet, hedef)) n++; });
    const cikan = new Set(isler.filter((x) => x.k.tip === 'depo').map((x) => String(x.k.id))); if (n && cikan.size && hedef.tip === 'sube') setSepet(sepet().filter((no) => { const m = DB.get('menkuller', no); return !(cikan.has(String(no)) && m && m.durum === SK_DEPODA); }));
    return n;
  }

  // Gönderme penceresi: şube veya depo seçilir, adetler düzenlenir
  function gonderDialog(kaynaklar, { sube, onDone } = {}) {
    if (!yetki()) { YETKI.deny('binaSube'); return null; }
    const hepsi = kaynaklar.map((k) => ({ k, o: oku(k) })).filter((x) => x.o); const engelli = hepsi.filter((x) => x.o.engel); let xs = hepsi.filter((x) => !x.o.engel);
    if (!xs.length) { toast(engelli.length ? `Gönderilebilecek menkul yok: ${esc(engelli.slice(0, 3).map((x) => `${x.o.ad} (${x.o.engel})`).join(', '))}` : 'Gönderilecek menkul seçin', { type: 'warn', ms: 6000 }); return null; }
    const subeden = xs.every((x) => x.k.tip === 'sube'); const tekSube = subeden && new Set(xs.map((x) => String(x.o.r.subeKod))).size === 1 ? String(xs[0].o.r.subeKod) : '';
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('send', 'sm')}Gönder</button>`;
    const m = modal({ title: 'Menkul Gönder', icon: 'send', wide: true, foot, body: `<div class="seg mk-hedef" role="radiogroup" aria-label="Gönderilecek yer"><label><input type="radio" name="mg_h" value="sube" checked><span>${icon('store', 'sm')} ${subeden ? 'Başka Şubeye' : 'Şubeye'}</span></label><label><input type="radio" name="mg_h" value="depo"><span>${icon('box', 'sm')} Depoya</span></label></div>
      <div class="form-grid"><div class="field" data-h="sube"><label for="mg_s">Şube / Birim <span class="req">*</span></label><input class="input" id="mg_s" placeholder="Şube adı, kodu veya ili yazın"></div>
      <div class="field" data-h="depo" hidden><label for="mg_d">Depo <span class="req">*</span></label><select class="select" id="mg_d">${DEPOLAR.map((d) => `<option value="${d}">${DEPO_AD[d]}</option>`).join('')}</select></div>
      <div class="field"><label for="mg_k">Konum <small class="muted">(isteğe bağlı)</small></label><input class="input" id="mg_k" placeholder="Örn. Gişe holü veya Raf B-12"></div></div>
      ${engelli.length ? `<div class="notice warning" style="margin-top:12px">${icon('alert', 'sm')}<span>${engelli.length} menkul gönderilemez: ${esc(engelli.slice(0, 4).map((x) => `${x.o.ad} (${x.o.engel})`).join(', '))}</span></div>` : ''}
      <div data-l style="margin-top:14px"></div><p class="muted" style="font-size:12.5px;margin:10px 0 0" data-acik></p>` });
    const q = (s) => m.el.querySelector(s); const D = xs.map((x) => ({ ...x, n: x.o.max, mal: '' }));
    const cb = UI.combo(q('#mg_s'), DB.subeler.filter((s) => s.aktif !== false && String(s.kod) !== tekSube).map((s) => ({ value: `${s.kod} · ${s.ad}`, label: s.ad, sub: `${s.kod} · ${[s.ilce, s.il].filter(Boolean).map(DB.trTitle).join(' / ')}` })));
    const on = sube && DB.get('subeler', sube); if (on && String(on.kod) !== tekSube) cb.set(`${on.kod} · ${on.ad}`);
    const tip = () => q('[name=mg_h]:checked').value;
    const ciz = () => {
      q('[data-l]').innerHTML = `<div class="mini-wrap"><table class="mini mk-gon"><thead><tr><th>Menkul</th><th>Bulunduğu Yer</th><th class="right">Gönderilecek Adet</th><th class="right">Edinim Maliyeti (₺)</th><th></th></tr></thead><tbody>${D.map((x, i) => `<tr><td><b>${esc(x.o.ad)}</b><small class="muted">${esc(x.o.no)}</small></td><td data-l="Bulunduğu Yer">${esc(x.o.yer || '')}</td><td class="right mk-adet" data-l="Gönderilecek Adet">${x.o.max === 1 ? '<span class="num">1</span>' : `<input class="input num" type="number" min="1" max="${x.o.max}" step="1" value="${esc(x.n)}" data-n="${i}" aria-label="${esc(x.o.ad)} adedi"><small class="muted"> / ${fmtInt(x.o.max)}</small>`}</td><td class="right" data-l="Edinim Maliyeti (₺)">${bos(x.o.maliyet) ? `<input class="input num" type="number" min="0" step="0.01" value="${esc(x.mal)}" data-m="${i}" placeholder="isteğe bağlı" aria-label="${esc(x.o.ad)} toplam maliyeti">` : `<span class="num" data-mt="${i}">${UI.fmtMoney(pay(x.o.maliyet, Number(x.n) || 0, x.o.max))}</span>`}</td><td>${D.length > 1 ? `<button class="icon-btn sm" type="button" data-cik="${i}" title="Bu gönderimden çıkar" aria-label="Bu gönderimden çıkar">${icon('x', 'sm')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
      foot.querySelector('[data-ok]').innerHTML = `${icon('send', 'sm')}${D.length > 1 ? `${D.length} Menkulü Gönder` : 'Gönder'}`;
    };
    const hedefCiz = () => { const t = tip(); m.el.querySelectorAll('[data-h]').forEach((e) => { e.hidden = e.dataset.h !== t; }); q('[data-acik]').textContent = t === 'sube' ? 'Gönderilen menkuller seçilen şubenin Sabit Kıymetler raporuna eklenir ve bulundukları yerden düşülür.' : 'Gönderilen menkuller Depo Menkulleri listesine eklenir ve bulundukları yerden düşülür.'; };
    ciz(); hedefCiz();
    m.el.querySelectorAll('[name=mg_h]').forEach((r) => { r.onchange = hedefCiz; });
    q('[data-l]').addEventListener('input', (e) => { const i = e.target.dataset.n; if (i != null) { D[i].n = e.target.value; const t = q(`[data-mt="${i}"]`); if (t) t.textContent = UI.fmtMoney(pay(D[i].o.maliyet, Math.min(D[i].o.max, Number(e.target.value) || 0), D[i].o.max)); } if (e.target.dataset.m != null) D[e.target.dataset.m].mal = e.target.value; e.target.classList.remove('invalid'); });
    q('[data-l]').addEventListener('click', (e) => { const c = e.target.closest('[data-cik]'); if (c) { D.splice(+c.dataset.cik, 1); ciz(); } });
    foot.querySelector('[data-ok]').onclick = () => {
      const h = { tip: tip(), konum: q('#mg_k').value.trim() };
      if (h.tip === 'sube') { const v = cb.value() || q('#mg_s').value; h.sube = DB.get('subeler', String(v).split(' · ')[0].trim()); if (!h.sube) { q('#mg_s').classList.add('invalid'); toast('Listeden bir şube seçin', { type: 'error' }); return; } } else h.depo = q('#mg_d').value;
      const kotu = D.findIndex((x) => !Number.isInteger(Number(x.n)) || Number(x.n) < 1 || Number(x.n) > x.o.max); if (kotu >= 0) { q(`[data-n="${kotu}"]`).classList.add('invalid'); toast(`<b>${esc(D[kotu].o.ad)}</b> için 1 ile ${D[kotu].o.max} arasında bir adet girin`, { type: 'error' }); return; }
      const eksi = D.findIndex((x) => !bos(x.mal) && !(Number(x.mal) >= 0)); if (eksi >= 0) { q(`[data-m="${eksi}"]`).classList.add('invalid'); toast('Maliyet sıfırdan küçük olamaz', { type: 'error' }); return; }
      const ayni = D.filter((x) => (h.tip === 'sube' ? x.k.tip === 'sube' && String(x.o.r.subeKod) === String(h.sube.kod) : x.k.tip === 'depo' && x.o.r.depo === h.depo && x.o.r.durum === 'Depoda')).length;
      if (ayni === D.length) { toast('Seçilen menkuller zaten orada; başka bir yer seçin', { type: 'warn' }); return; }
      const n = aktar(D.map((x) => ({ k: x.k, n: x.n, maliyet: x.mal })), h); if (!n) return;
      m.close(); APP.undoToast(`<b>${n} menkul</b> ${h.tip === 'sube' ? `${esc(h.sube.ad)} sabit kıymetler raporuna eklendi` : `${esc(DEPO_AD[h.depo])} listesine eklendi`}${ayni ? `; ${ayni} menkul zaten oradaydı` : ''}`, () => APP.rerender()); onDone && onDone();
    };
    return m;
  }

  /* ---------------- Fatura içeriğindeki menkuller ---------------- */
  // Düzenleme tablosu: fatura penceresinde ve fatura kaydındaki "İçeriği Düzenle" penceresinde kullanılır
  function icerikEditor(host, f, tutar) {
    const D = ((f && f.icerik) || []).map((x) => ({ ...x })); let sira = D.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0);
    const sa = f && f.talepNo && DB.get('satinAlma', f.talepNo); const saK = sa ? (sa.kalemler || []).filter((k) => k.kalem) : [];
    const yeni = (o = {}) => D.push({ id: ++sira, ad: '', kategori: 'Mobilya', adet: 1, birimFiyat: '', gonderilen: 0, yer: '', ...o });
    const topl = () => { const e = host.querySelector('[data-it]'); if (!e) return; const t = kurus(D.reduce((s, x) => s + (Number(x.adet) || 0) * (Number(x.birimFiyat) || 0), 0)); const ft = Number(tutar ? tutar() : f && f.tutar) || 0; e.innerHTML = D.length ? `İçerik toplamı <b class="num">${UI.fmtMoney(t)}</b>${ft ? ` · Fatura tutarı <b class="num">${UI.fmtMoney(ft)}</b>${t > ft + 0.01 ? ' <span class="badge warning plain">Fatura tutarını aşıyor</span>' : ''}` : ''}` : ''; };
    const ciz = () => {
      host.innerHTML = `${D.length ? `<div class="mini-wrap"><table class="mini mk-ic"><thead><tr><th>Menkul</th><th>Kategori</th><th class="right">Adet</th><th class="right">Birim Fiyat (₺)</th><th></th></tr></thead><tbody>${D.map((x, i) => { const g = Number(x.gonderilen) || 0; return `<tr data-i="${i}"><td><input class="input" data-f="ad" value="${esc(x.ad)}" placeholder="Örn. Bekleme koltuğu" aria-label="Menkul adı">${g ? `<small class="muted">${g} adet gönderildi: ${esc(x.yer || '')}</small>` : ''}</td><td data-l="Kategori"><select class="select" data-f="kategori" aria-label="Kategori">${KATEGORI.concat(KATEGORI.includes(x.kategori) || !x.kategori ? [] : [x.kategori]).map((k) => `<option ${k === x.kategori ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></td><td data-l="Adet"><input class="input num" type="number" min="${Math.max(1, g)}" step="1" data-f="adet" value="${esc(x.adet)}" aria-label="Adet"></td><td data-l="Birim Fiyat (₺)"><input class="input num" type="number" min="0" step="0.01" data-f="birimFiyat" value="${esc(x.birimFiyat ?? '')}" aria-label="Birim fiyat"></td><td><button class="icon-btn sm" type="button" data-isil="${i}" ${g ? 'disabled title="Gönderilmiş satır silinemez"' : 'title="Satırı sil"'} aria-label="Satırı sil">${icon('trash', 'sm')}</button></td></tr>`; }).join('')}</tbody></table></div>` : ''}<div class="mk-ic-alt"><button class="btn btn-sm" type="button" data-iek>${icon('plus', 'sm')}Menkul Satırı Ekle</button>${saK.length ? `<button class="btn btn-sm" type="button" data-isa>${icon('cart', 'sm')}Satın Alma Formundan Getir (${saK.length})</button>` : ''}<span class="muted" data-it></span></div>`; topl();
    };
    host.addEventListener('input', (e) => { const tr = e.target.closest('tr[data-i]'); if (!tr || !e.target.dataset.f) return; D[+tr.dataset.i][e.target.dataset.f] = e.target.value; e.target.classList.remove('invalid'); topl(); });
    host.addEventListener('click', (e) => {
      if (e.target.closest('[data-iek]')) { yeni(); ciz(); const l = host.querySelectorAll('[data-f=ad]'); l[l.length - 1].focus(); }
      const s = e.target.closest('[data-isil]'); if (s) { D.splice(+s.dataset.isil, 1); ciz(); }
      if (e.target.closest('[data-isa]')) { let n = 0; for (let i = D.length - 1; i >= 0; i--) if (!String(D[i].ad).trim() && !Number(D[i].gonderilen)) D.splice(i, 1); saK.forEach((k) => { const ad = [k.kalem, k.tanim].filter(Boolean).join(' · '); if (D.some((x) => x.ad === ad)) return; const a = Math.max(1, Math.round(Number(k.miktar) || 1)); const kt = KATEGORI.find((x) => UI.norm(x).replace(/\W/g, '') === UI.norm(k.kategori || '').replace(/\W/g, '')); yeni({ ad, kategori: kt || 'Diğer', adet: a, birimFiyat: Number(k.tutar) ? kurus(Number(k.tutar) / a) : '' }); n++; }); ciz(); toast(n ? `${n} kalem satın alma formundan getirildi` : 'Formdaki kalemler zaten listede', { type: n ? '' : 'warn' }); }
    });
    ciz();
    // Geçerliyse satırları, değilse null döndürür (boş satırlar atlanır)
    return { topl, oku: () => {
      const out = [];
      for (let i = 0; i < D.length; i++) {
        const x = D[i]; const ad = String(x.ad || '').trim(); const g = Number(x.gonderilen) || 0; if (!ad && !g && bos(x.birimFiyat)) continue;
        const hata = (a, t) => { const e = host.querySelector(`tr[data-i="${i}"] [data-f="${a}"]`); if (e) { e.classList.add('invalid'); e.focus(); } toast(t, { type: 'error' }); return null; };
        if (!ad) return hata('ad', 'Fatura içeriğinde menkul adını girin'); const a = Number(x.adet);
        if (!Number.isInteger(a) || a < Math.max(1, g)) return hata('adet', g ? `Bu satırdan ${g} adet gönderildi; adet bundan az olamaz` : 'Adet en az 1 olan tam sayı olmalı');
        if (!bos(x.birimFiyat) && !(Number(x.birimFiyat) >= 0)) return hata('birimFiyat', 'Birim fiyat sıfırdan küçük olamaz');
        out.push({ ...x, ad, adet: a, birimFiyat: bos(x.birimFiyat) ? '' : Number(x.birimFiyat), gonderilen: g, yer: x.yer || '' });
      }
      return out;
    } };
  }
  function icerikDialog(f, onDone) { const ac = () => icerikDialog0(DB.get('faturalar', f.no), onDone); return window.KILIT ? KILIT.sar('faturalar', f.no, `${f.no} numaralı fatura`, ac) : ac(); }
  function icerikDialog0(f, onDone) {
    const foot = document.createElement('div'); foot.style.display = 'contents'; foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('save', 'sm')}Kaydet</button>`;
    const m = modal({ title: `Fatura İçeriği · ${esc(f.no)}`, icon: 'box', wide: true, foot, body: '<p class="muted" style="margin:0 0 12px">Faturadaki menkulleri satır satır girin. Kaydettikten sonra istediklerinizi bir şubenin sabit kıymetler raporuna veya depoya gönderebilirsiniz.</p><div data-ice></div>' });
    const ed = icerikEditor(m.el.querySelector('[data-ice]'), f); if (!(f.icerik || []).length) m.el.querySelector('[data-iek]').click();
    foot.querySelector('[data-ok]').onclick = () => { const l = ed.oku(); if (!l) return; if (!DB.update('faturalar', f.no, { icerik: l })) return; m.close(); APP.undoToast(`<b>${esc(f.no)}</b> içeriği kaydedildi`, () => APP.rerender()); onDone && onDone(); };
    return m;
  }
  // Fatura kaydındaki bölüm: satırlar seçilip gönderilir
  function faturaPanel(no, duzenler) {
    const f = DB.get('faturalar', no); const l = (f && f.icerik) || []; const w = document.createElement('div'); w.className = 'card mk-fat'; const gon = l.filter((s) => satirKalan(s) > 0 && f.durum !== 'Reddedildi');
    w.innerHTML = `<div class="card-head"><h3>${icon('box')} Fatura İçeriğindeki Menkuller <span class="count-pill">${l.length}</span></h3><div class="actions">${duzenler ? `<button class="btn btn-sm" data-fi="duz">${icon(l.length ? 'edit' : 'plus', 'sm')}${l.length ? 'İçeriği Düzenle' : 'İçerik Ekle'}</button>` : ''}</div></div><div class="card-body flush">${l.length ? `<div class="mini-wrap"><table class="mini"><thead><tr><th style="width:36px">${gon.length ? '<input type="checkbox" data-fhep aria-label="Tümünü seç">' : ''}</th><th>Menkul</th><th class="right">Adet</th><th class="right">Birim Fiyat</th><th>Gönderildiği Yer</th></tr></thead><tbody>${l.map((s) => `<tr><td>${gon.includes(s) ? `<input type="checkbox" data-fs="${esc(s.id)}" aria-label="${esc(s.ad)} seç">` : ''}</td><td><b>${esc(s.ad)}</b><small class="muted" style="display:block">${esc(s.kategori || '')}</small></td><td class="right num">${fmtInt(s.adet)}</td><td class="right num">${UI.fmtMoney(s.birimFiyat)}</td><td>${s.yer ? `${esc(s.yer)}${satirKalan(s) ? `<small class="muted" style="display:block">${satirKalan(s)} adet bekliyor</small>` : ''}` : '<span class="muted">Gönderilmedi</span>'}</td></tr>`).join('')}</tbody></table></div>${gon.length ? `<div class="mk-ic-alt" style="padding:10px 14px 4px"><button class="btn btn-sm btn-primary" data-fi="gon" disabled>${icon('send', 'sm')}Seçilenleri Şubeye / Depoya Gönder</button></div>` : ''}` : '<p class="muted" style="margin:0;padding:14px 18px">Bu faturaya menkul girilmemiş. İçerik girilince menkuller bir şubenin sabit kıymetler raporuna veya depoya gönderilebilir.</p>'}</div>`;
    const tazele = () => { if (w.isConnected) w.replaceWith(faturaPanel(no, duzenler)); };
    const sec = () => [...w.querySelectorAll('[data-fs]:checked')].map((x) => x.dataset.fs);
    w.addEventListener('change', (e) => { if (e.target.matches('[data-fhep]')) w.querySelectorAll('[data-fs]').forEach((x) => { x.checked = e.target.checked; }); const b = w.querySelector('[data-fi=gon]'); if (b) b.disabled = !sec().length; });
    w.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fi]'); if (!b) return;
      if (b.dataset.fi === 'duz') { icerikDialog(f, tazele); return; }
      const p = DB.get('projeler', f.projeKod); gonderDialog(sec().map((s) => ({ tip: 'fatura', id: no, satir: s })), { sube: p && p.kullaniciKodu, onDone: tazele });
    });
    return w;
  }

  /* Şubenin sabit kıymetler tablosunda seçim ve gönderme */
  const secimKutusu = (r) => `<input type="checkbox" data-sks="${esc(r.id)}" aria-label="${esc(r.ad)} seç">`;
  function secimBagla(kart, onDone) {
    const th = kart.querySelector('thead th'); th.style.width = '36px'; th.innerHTML = '<input type="checkbox" data-skhep aria-label="Tümünü seç">'; const b = kart.querySelector('[data-skgon]');
    const sec = () => [...kart.querySelectorAll('[data-sks]:checked')].map((x) => x.dataset.sks);
    kart.addEventListener('change', (e) => { if (e.target.matches('[data-skhep]')) kart.querySelectorAll('[data-sks]').forEach((x) => { x.checked = e.target.checked; }); if (e.target.type !== 'checkbox') return; const n = sec().length; b.disabled = !n; b.lastChild.textContent = n ? `Seçilenleri Gönder (${n})` : 'Seçilenleri Gönder'; });
    b.onclick = () => gonderDialog(sec().map((id) => ({ tip: 'sube', id })), { onDone });
  }

  function render(root, params = {}) {
    const st = { depo: params.depo || '', q: '', durum: '', sel: new Set() };
    root.innerHTML = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'Otomatik Raporlama', href: '#/raporlar' }, { label: 'Depo Menkulleri' }])}
      <div class="page-head"><div><h1>Depo Menkulleri</h1><div class="sub">TUTOM, ATOM ve Kule depolarındaki menkuller · seçilenler bir şubenin sabit kıymetler raporuna veya başka depoya gönderilir, istenirse destek hizmetlerine e-postalanır</div></div><div class="actions"><button class="btn" data-xls>${icon('download', 'sm')}Excel'e Aktar</button><button class="btn btn-primary" data-add>${icon('plus', 'sm')}Menkul Ekle</button></div></div>
      <div class="mk-layout"><div class="mk-main">
        <div class="card" style="margin-bottom:12px"><div class="card-body mk-filters"><div class="seg" data-depo>${['', ...DEPOLAR].map((d) => `<label><input type="radio" name="mkd" value="${d}" ${d === st.depo ? 'checked' : ''}><span>${d ? DEPO_AD[d] : 'Tüm Depolar'} <b class="num" data-dc="${d}"></b></span></label>`).join('')}</div>
          <select class="select" data-durum style="max-width:200px"><option value="">Tüm durumlar</option>${DURUM.map((d) => `<option>${d}</option>`).join('')}</select>
          <input class="input" data-q placeholder="Menkul no, ad veya konum ara" style="max-width:260px"></div></div>
        <div class="card"><div class="card-head"><h3>${icon('box')} Menkuller <span class="count-pill" data-n></span></h3><div class="actions"><span class="muted" data-seln style="font-size:12.5px"></span><button class="btn btn-sm btn-primary" data-gon disabled>${icon('send', 'sm')}Seçilileri Gönder</button><button class="btn btn-sm" data-toMail disabled>${icon('mail', 'sm')}Seçilileri E-postaya Ekle</button><button class="btn btn-sm btn-danger" data-del disabled>${icon('trash', 'sm')}Seçilileri Kaldır</button></div></div><div data-tbl></div></div>
      </div><aside class="card mk-basket" data-basket></aside></div>`;
    const q = (s) => root.querySelector(s);
    const rows = () => list().filter((x) => (!st.depo || x.depo === st.depo) && (!st.durum || x.durum === st.durum) && (!st.q || UI.norm(`${x.menkulNo} ${x.ad} ${x.konum} ${x.kategori}`).includes(UI.norm(st.q)))).sort((a, b) => (a.depo === b.depo ? (a.menkulNo < b.menkulNo ? -1 : 1) : DEPOLAR.indexOf(a.depo) - DEPOLAR.indexOf(b.depo)));
    function drawBasket() {
      const xs = sepet().map((no) => DB.get('menkuller', no)).filter(Boolean);
      q('[data-basket]').innerHTML = `<div class="card-head"><h3>${icon('mail')} E-posta Listesi <span class="count-pill">${xs.length}</span></h3></div><div class="card-body">${xs.length ? `<ul class="mk-blist">${xs.map((x) => `<li><div><b>${esc(x.menkulNo)}</b><small class="muted">${esc(x.ad)} · ${esc(DEPO_AD[x.depo] || x.depo)}</small></div><button class="icon-btn sm" data-brm="${esc(x.menkulNo)}" title="Listeden çıkar">${icon('x', 'sm')}</button></li>`).join('')}</ul><div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn btn-primary" data-mail>${icon('send', 'sm')}Mail Oluştur</button><button class="btn btn-ghost" data-bclr>Listeyi Boşalt</button></div>` : '<p class="muted" style="margin:0">Listeden menkul seçip “Seçilileri E-postaya Ekle”ye basın. Burada toplanan menkuller için destek hizmetlerine şubeye kayıt maili hazırlanır.</p>'}</div>`;
    }
    function draw() {
      const xs = rows(); const inB = new Set(sepet());
      DEPOLAR.concat('').forEach((d) => { const e = q(`[data-dc="${d}"]`); if (e) e.textContent = fmtInt(list().filter((x) => !d || x.depo === d).length); });
      q('[data-n]').textContent = fmtInt(xs.length);
      st.sel.forEach((no) => { if (!xs.some((x) => x.menkulNo === no)) st.sel.delete(no); });
      q('[data-tbl]').innerHTML = `<div class="mini-wrap"><table class="mini mk-table"><thead><tr><th style="width:36px"><input type="checkbox" data-all ${xs.length && xs.every((x) => st.sel.has(x.menkulNo)) ? 'checked' : ''} aria-label="Tümünü seç"></th><th>Menkul No</th><th>Menkul</th><th>Kategori</th><th>Depo</th><th>Konum</th><th class="right">Adet</th><th>Durum</th><th>Şube</th><th></th></tr></thead><tbody>${xs.slice(0, 500).map((x) => `<tr class="${st.sel.has(x.menkulNo) ? 'sel' : ''}"><td><input type="checkbox" data-s="${esc(x.menkulNo)}" ${st.sel.has(x.menkulNo) ? 'checked' : ''}></td><td class="num"><b>${esc(x.menkulNo)}</b>${inB.has(x.menkulNo) ? ` <span title="E-posta listesinde">${icon('mail', 'sm')}</span>` : ''}</td><td>${esc(x.ad)}</td><td>${esc(x.kategori)}</td><td><span class="tag">${esc(DEPO_AD[x.depo] || x.depo)}</span></td><td>${esc(x.konum || '')}</td><td class="right num">${fmtInt(x.adet || 1)}</td><td>${badge(x.durum, x.durum === 'Depoda' ? 'info' : x.durum === 'Kayıt Talep Edildi' ? 'warning' : x.durum === 'Hurda' ? 'danger' : 'success')}</td><td>${x.subeKod && DB.get('subeler', x.subeKod) ? `<a href="#/r/sube/${encodeURIComponent(x.subeKod)}?tab=sabit">${esc(x.subeAdi || x.subeKod)}</a>` : esc(x.subeAdi || '')}</td><td><button class="icon-btn sm" data-ed="${esc(x.menkulNo)}" title="Düzenle">${icon('edit', 'sm')}</button></td></tr>`).join('') || '<tr><td colspan="10" class="empty">Kayıt yok</td></tr>'}</tbody></table></div>`;
      const n = st.sel.size; q('[data-seln]').textContent = n ? `${n} seçili` : ''; q('[data-gon]').disabled = !n; q('[data-toMail]').disabled = !n; q('[data-del]').disabled = !n;
      drawBasket();
    }
    q('[data-depo]').onchange = (e) => { st.depo = e.target.value; st.sel.clear(); draw(); };
    q('[data-durum]').onchange = (e) => { st.durum = e.target.value; draw(); };
    q('[data-q]').oninput = (e) => { st.q = e.target.value; draw(); };
    root.addEventListener('change', (e) => {
      if (e.target.matches('[data-all]')) { rows().forEach((x) => (e.target.checked ? st.sel.add(x.menkulNo) : st.sel.delete(x.menkulNo))); draw(); }
      else if (e.target.dataset.s) { e.target.checked ? st.sel.add(e.target.dataset.s) : st.sel.delete(e.target.dataset.s); draw(); }
    });
    root.addEventListener('click', async (e) => {
      const ed = e.target.closest('[data-ed]'); if (ed) { ekleDialog(draw, DB.get('menkuller', ed.dataset.ed)); return; }
      const br = e.target.closest('[data-brm]'); if (br) { setSepet(sepet().filter((x) => x !== br.dataset.brm)); draw(); return; }
      if (e.target.closest('[data-bclr]')) { setSepet([]); draw(); return; }
      if (e.target.closest('[data-mail]')) { mailDialog(draw); return; }
      if (e.target.closest('[data-gon]')) { const ids = [...st.sel]; const k = new Set(ids.map((no) => (DB.get('menkuller', no) || {}).subeKod || '')); gonderDialog(ids.map((id) => ({ tip: 'depo', id })), { sube: k.size === 1 ? [...k][0] : '', onDone: () => { st.sel.clear(); draw(); } }); return; }
      if (e.target.closest('[data-toMail]')) { const add = [...st.sel]; setSepet(sepet().concat(add)); toast(`${add.length} menkul e-posta listesine eklendi`); st.sel.clear(); draw(); return; }
      if (e.target.closest('[data-del]')) {
        if (!yetki()) { YETKI.deny('binaSube'); return; }
        const ids = [...st.sel]; if (!(await confirmBox('Menkulleri Kaldır', `<b>${ids.length}</b> menkul depo listesinden kaldırılacak. Geri Al ile geri getirebilirsiniz.`, 'Kaldır', true))) return;
        ids.forEach((no) => DB.remove('menkuller', no)); setSepet(sepet().filter((x) => !ids.includes(x))); st.sel.clear(); APP.undoToast(`${ids.length} menkul kaldırıldı`, () => APP.rerender()); draw();
      }
    });
    q('[data-add]').onclick = () => ekleDialog(draw);
    q('[data-xls]').onclick = () => UI.exportCSV('Depo Menkulleri', [{ key: 'menkulNo', label: 'Menkul No' }, { key: 'ad', label: 'Menkul' }, { key: 'kategori', label: 'Kategori' }, { key: 'depo', label: 'Depo' }, { key: 'konum', label: 'Konum' }, { key: 'adet', label: 'Adet', type: 'int' }, { key: 'durum', label: 'Durum' }, { key: 'subeAdi', label: 'Şube' }, { key: 'eklenme', label: 'Eklenme', type: 'date' }], rows());
    draw();
  }
  window.MENKUL = { render, gonderDialog, aktar, icerikEditor, faturaPanel, secimKutusu, secimBagla, mailMetni, DEPOLAR, DEPO_AD };
})();
