/* =========================================================
   Sayfalar: modül ağaçları, liste görünümleri, kartlar (detay),
   raporlar ve yeni satın alma talebi sihirbazı
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, fmtDate, fmtNum, fmtInt, fmtMoney, badge, toast, modal, drawer, confirmBox, Grid, daysBetween, initials } = UI;
  const ME = DB.ME;
  const TODAY = DB.iso(DB.TODAY);
  const C = (key, label, type, extra = {}) => ({ key, label, type, ...extra });
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const go = (h) => { location.hash = h; };
  // Kişiye göre yetki (YETKI modülü): alan kimliği ve kontrol
  const can = (a) => !window.YETKI || YETKI.can(a);
  const YETKI_DS = (ds) => (window.YETKI ? YETKI.DS_AREA[ds] : null);
  const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  const sumBy = (arr, f) => arr.reduce((s, x) => s + (Number(f(x)) || 0), 0);
  const groupCount = (arr, f) => { const m = new Map(); arr.forEach((x) => { const k = f(x); m.set(k, (m.get(k) || 0) + 1); }); return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value); };
  const groupSum = (arr, f, v) => { const m = new Map(); arr.forEach((x) => { const k = f(x); m.set(k, (m.get(k) || 0) + (Number(v(x)) || 0)); }); return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value); };
  const last12 = () => { const out = []; const d = new Date(DB.TODAY); d.setDate(1); for (let i = 11; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push({ key: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`, label: `${AYLAR[x.getMonth()]} ${String(x.getFullYear()).slice(2)}` }); } return out; };

  /* ---------------- Erişilebilirlik ve hedef süre ---------------- */
  const ACC = [
    ['gormeEngelliErisimi', 'Görme engelli erişimi', true], ['ortopedikEngelliErisimi', 'Ortopedik engelli erişimi', true], ['hissedilebilirYuzey', 'Hissedilebilir yüzey', true],
    ['gormeEngelliYonlendirme', 'Görme engelli yönlendirme', true], ['giristeGormeEngelli', 'Girişte görme engelli düzenlemesi', true], ['bankamatikOrtopedik', 'Bankamatik ortopedik erişim', true],
    ['bankamatikGorme', 'Bankamatik görme engelli erişimi', true], ['darKapi', "100 cm'den dar kapı", false], ['giristeKotFarki', 'Girişte kot farkı', false], ['nizamiOlmayan', 'Nizami olmayan rampa/merdiven', false],
  ];
  function accScore(s) { let ok = 0, known = 0; ACC.forEach(([k, , pos]) => { const v = s[k]; if (!v || v === 'Veri Yok') return; known++; if ((v === 'Var') === pos) ok++; }); return known ? Math.round((ok / known) * 100) : null; }
  const scoreTone = (v) => (v == null ? '' : v >= 70 ? 'success' : v >= 40 ? 'warning' : 'danger');
  const scoreCell = (v) => (v == null ? '<span class="muted">Veri yok</span>' : `<div class="progress-cell"><div class="progress" style="width:70px"><span style="width:${v}%;background:var(--${scoreTone(v)})"></span></div><span class="num">%${v}</span></div>`);
  const isDone = (g) => ['Kapalı', 'Faturalandı', 'Görev Onayda', 'İptal'].includes(g.statu);
  function sla(g) {
    if (g.statu === 'İptal' || !g.hedef) return null;
    if (isDone(g) && g.tamamlanma) { const d = daysBetween(g.hedef, g.tamamlanma); return { late: d > 0, label: d > 0 ? `${d} gün gecikmeli tamamlandı` : 'Süresinde tamamlandı' }; }
    const d = daysBetween(TODAY, g.hedef);
    return d < 0 ? { late: true, open: true, label: `${-d} gün gecikti` } : { late: false, open: true, label: d === 0 ? 'Bugün son gün' : `${d} gün kaldı` };
  }
  const hedefCell = (g) => { const s = sla(g); return `<span class="cellx"><span class="num">${fmtDate(g.hedef)}</span>${UI.countdown(g.hedef, !!(s && s.open))}</span>`; };

  /* ---------------- Sütun tanımları ---------------- */
  const COLS = {
    yangin: window.YANGIN ? YANGIN.COLS : [],
    menkuller: [C('menkulNo', 'Menkul No', 'strong'), C('ad', 'Menkul', null, { w: 220 }), C('kategori', 'Kategori'), C('depo', 'Depo'), C('konum', 'Konum'), C('adet', 'Adet', 'int', { sum: true }), C('durum', 'Durum', 'badge'), C('subeKod', 'Şube Kodu'), C('subeAdi', 'Şube'), C('eklenme', 'Eklenme', 'date'), C('ekleyen', 'Ekleyen', null, { hidden: true }), C('not', 'Not', null, { hidden: true })],
    sabitKiymet: [C('id', 'Kayıt No', null, { hidden: true }), C('demirbasNo', 'Demirbaş No', 'strong'), C('subeKod', 'Şube Kodu'), C('subeAdi', 'Şube Adı', null, { w: 180 }), C('ad', 'Kıymet Adı', null, { w: 200 }), C('kategori', 'Kategori'), C('adet', 'Adet', 'int', { sum: true }), C('edinimTarihi', 'Edinim Tarihi', 'date'), C('maliyet', 'Edinim Maliyeti', 'money', { sum: true }), C('birikmisAmortisman', 'Birikmiş Amortisman', 'money', { sum: true, hidden: true }), C('netDeger', 'Net Defter Değeri', 'money', { sum: true }), C('konum', 'Konum'), C('durum', 'Durum', 'badge'), C('kaynak', 'Geldiği Yer'), C('aktarimTarihi', 'Aktarım Tarihi', 'date', { hidden: true })],
    gayrimenkuller: [C('no', 'Gayrimenkul No', 'link'), C('binaAdi', 'Bina Adı', 'strong', { w: 200 }), C('sorumluSube', 'Sorumlu Şube'), C('kullanim', 'Kullanım Durumu', 'badge'), C('il', 'İl'), C('ilce', 'İlçe'), C('adres', 'Adres', null, { w: 220 }), C('mahalle', 'Mahalle / Köy'), C('tapuNo', 'Tapu Taşınmaz No'), C('pafta', 'Pafta'), C('ada', 'Ada'), C('parsel', 'Parsel'), C('mulkiyet', 'Mülkiyet', 'badge'), C('tur', 'Bina Türü'), C('kategori', 'Kategori', null, { hidden: true }), C('alan', 'Alan (m²)', 'num', { sum: true }), C('kiraBedeli', 'Aylık Kira', 'money', { hidden: true, sum: true }), C('gmStatu', 'GM Statü', 'badge', { hidden: true }), C('mevki', 'Mevkii', null, { hidden: true }), C('cadde', 'Cadde', null, { hidden: true })],
    binalar: [C('ad', 'Bina Adı', 'strong', { w: 200 }), C('il', 'İl'), C('balistikCephe', 'Balistik Cephe'), C('tescil', 'Tescil Durumu'), C('ustKatAyriGiris', 'Üst Kat Ayrı Giriş'), C('yanginMerdiveni', 'Yangın Merdiveni'), C('iskanBelgesi', 'İskan Belgesi', 'badge'), C('mulkiyet', 'Mülkiyet Durumu', 'badge'), C('katBilgi', 'Kat Bilgileri', null, { value: (r) => r.katlar.map((k) => k.kat).join(', '), w: 180 }), C('katAlan', 'Kat Kullanım Alanları (m²)', null, { value: (r) => r.katlar.map((k) => fmtNum(k.kullanim)).join('; '), hidden: true }), C('toplamAlan', 'Toplam Bina (m²)', 'num', { sum: true }), C('aktifPasif', 'Taşınmaz Aktif/Pasif', 'badge'), C('iskanTarihi', 'İskan Tarihi', 'date'), C('onayliProjeyeAykiri', 'Onaylı Projeye Aykırı'), C('insaatKim', 'İnşaat Kim Tarafından'), C('yapimYili', 'Yapım Yılı', 'int', { hidden: true })],
    subeler: [C('kod', 'Şube/Birim Kodu', 'link'), C('ad', 'Şube/Birim Adı', 'strong', { w: 190 }), C('tip', 'Tip'), C('konsept', 'Konsept Tipi'), C('sorumluMimar', 'Sorumlu Mimar'), C('sorumluInsaat', 'Sorumlu İnşaat Mühendisi', null, { hidden: true }), C('sorumluMekanik', 'Sorumlu Mekanik Mühendisi', null, { hidden: true }), C('sorumluElektrik', 'Sorumlu Elektrik Mühendisi', null, { hidden: true }), C('calismaRuhsati', 'Çalışma Ruhsatı', 'badge'), C('girisKapisi', 'Giriş Kapısı'), C('erisim', 'Erişilebilirlik', 'int', { value: (r) => accScore(r), render: (r) => scoreCell(accScore(r)) }), C('giristeGormeEngelli', 'Girişte Görme Engelli'), C('hissedilebilirYuzey', 'Hissedilebilir Yüzey'), C('gormeEngelliYonlendirme', 'Görme Engelli Yönlendirme'), C('nizamiOlmayan', 'Nizami Olmayan'), C('gormeEngelliErisimi', 'Görme Engelli Erişimi'), C('darKapi', "100 cm'den Dar Kapı"), C('giristeKotFarki', 'Girişte Kot Farkı'), C('ortopedikEngelliErisimi', 'Ortopedik Engelli Erişimi'), C('bankamatikOrtopedik', 'Bankamatik Ortopedik'), C('il', 'İl', null, { hidden: true }), C('acilis', 'Açılış Tarihi', 'date', { hidden: true })],
    projeler: [C('kod', 'Proje Kodu', 'link'), C('ad', 'Proje Adı', 'strong', { w: 280 }), C('binaAdi', 'Bina Adı'), C('kullaniciKodu', 'Kullanıcı Kodu'), C('kullanici', 'Kullanıcı'), C('tur', 'Proje Türü'), C('etapTarihi', 'Etap Tarihi', 'date', { hidden: true }), C('hizmeteBaslama', 'Hizmete Başlama', 'date', { hidden: true }), C('mimar', 'Mimar', 'person'), C('statu', 'Proje Statüsü', 'badge'), C('ilerleme', 'İlerleme', 'progress'), C('baslangic', 'Proje Başlangıç', 'date'), C('sonStatu', 'Son Statü', 'date'), C('insaatMuh', 'İnşaat Mühendisi'), C('makinaMuh', 'Makina Mühendisi', null, { hidden: true }), C('elektrikMuh', 'Elektrik Mühendisi', null, { hidden: true }), C('m2', 'Proje Kat (m²)', 'num'), C('butce', 'Bütçe', 'money', { sum: true }), C('gerceklesen', 'Gerçekleşen', 'money', { sum: true }), C('gecici', 'Geçici Kabul', 'date', { hidden: true })],
    faturalar: [C('no', 'Fatura No', 'link'), C('tarih', 'Fatura Tarihi', 'date'), C('projeKod', 'Proje Kodu'), C('projeAdi', 'Proje Adı', null, { w: 240 }), C('firma', 'Firma'), C('kalem', 'Kalem'), C('tutar', 'Tutar', 'money', { sum: true }), C('kdv', 'KDV', 'money', { sum: true, hidden: true }), C('toplam', 'KDV Dahil', 'money', { sum: true }), C('vade', 'Vade', 'date'), C('durum', 'Durum', 'badge'), C('sorumlu', 'Sorumlu', 'person')],
    talepler: [C('talepNo', 'Talep No', 'link'), C('tarih', 'Tarih', 'date'), C('sube', 'Şube / Birim', null, { w: 180 }), C('tip', 'Talep Tipi'), C('tur', 'Talep Türü'), C('kategori', 'Kategori'), C('konu', 'Konu', 'strong', { w: 200 }), C('oncelik', 'Öncelik', 'badge'), C('talepEden', 'Talep Eden', 'person'), C('durum', 'Durum', 'badge'), C('kapanis', 'Kapanış', 'date', { hidden: true })],
    isEmirleri: [C('isEmriNo', 'İş Emri No', 'link'), C('tarih', 'Tarih', 'date'), C('talepNo', 'Talep No'), C('sube', 'Şube / Birim', null, { w: 180 }), C('kategori', 'Kategori'), C('konu', 'Konu', 'strong'), C('firma', 'Firma'), C('isEmriSahibi', 'İş Emri Sahibi', 'person'), C('yonlendiren', 'Yönlendiren', 'person'), C('durum', 'Durum', 'badge')],
    gorevler: [C('gorevNo', 'Görev Numarası', 'link'), C('tarih', 'Görev Tarihi', 'date'), C('statu', 'Görev Statüsü', 'badge'), C('tur', 'Görev Türü'), C('gorevli', 'Görevli Kişi / Merkez'), C('servis', 'Servis Verilecek', null, { w: 170 }), C('firma', 'Firma / Çalışan'), C('isEmriSahibi', 'İş Emri Sahibi'), C('istenenBaslangic', 'İstenen Başlangıç', 'date'), C('baslangic', 'Başlangıç', 'date'), C('hedef', 'Hedef Tamamlanma', 'date', { render: hedefCell }), C('tamamlanma', 'Tamamlanma', 'date'), C('hakedis', 'Hakediş Tutarı', 'money', { sum: true }), C('aciklama', 'Açıklama'), C('faturaIsleme', 'Fatura İşleme'), C('degerlendirme', 'Değerlendirme Durumu', 'badge'), C('firmaDurum', 'Firma Dönüşü', 'badge'), C('isEmriNo', 'İş Emri No'), C('talepNo', 'Talep No'), C('kategori', 'Kategori', null, { hidden: true }), C('oncelik', 'Öncelik', 'badge', { hidden: true })],
    satinAlma: [C('talNo', 'Tal.No', 'link'), C('tarih', 'Tarih', 'date'), C('durum', 'Durum', 'badge', { w: 220 }), C('konu', 'Konu', 'strong', { w: 340 }), C('talepEden', 'Talep Eden', 'person'), C('talepEdenBirim', 'Talep Eden Birim', null, { hidden: true }), C('uzman', 'Satın Alma Uzmanı'), C('siparisNo', 'Sipariş No'), C('toplam', 'Bütçe Tutarı', 'money', { hidden: true, sum: true })],
    dask: [C('policeNo', 'Poliçe No', 'link'), C('gayrimenkulNo', 'Gayrimenkul No'), C('binaAdi', 'Bina Adı', 'strong'), C('il', 'İl'), C('sigortaci', 'Sigorta Şirketi'), C('baslangic', 'Başlangıç', 'date'), C('bitis', 'Bitiş', 'date'), C('prim', 'Prim', 'money', { sum: true }), C('teminat', 'Teminat', 'money'), C('durum', 'Durum', 'badge')],
    vergi: [C('gayrimenkulNo', 'Gayrimenkul No', 'link'), C('binaAdi', 'Bina Adı', 'strong'), C('il', 'İl'), C('yil', 'Yıl'), C('tur', 'Vergi Türü'), C('taksit', 'Taksit'), C('tutar', 'Tutar', 'money', { sum: true }), C('vade', 'Vade', 'date'), C('odeme', 'Ödeme Tarihi', 'date'), C('durum', 'Durum', 'badge')],
    tedarikciler: [C('ad', 'Tedarikçi', 'strong', { w: 220 }), C('kategori', 'Kategori'), C('il', 'İl'), C('yetkili', 'Yetkili', 'person'), C('telefon', 'Telefon'), C('eposta', 'E-posta', null, { hidden: true }), C('puan', 'Puan', 'num', { dec: 1, render: (r) => stars(r.puan) }), C('aktifIs', 'Aktif İş', 'int'), C('ciro', 'Yıllık Ciro', 'money', { sum: true }), C('durum', 'Durum', 'badge'), C('sonDegerlendirme', 'Son Değerlendirme', 'date')],
    tasinmaz: [C('tarih', 'Tarih', 'date'), C('yil', 'Yıl'), C('gayrimenkulNo', 'Gayrimenkul No', 'link'), C('binaAdi', 'Bina Adı', 'strong'), C('il', 'İl'), C('islem', 'İşlem', 'badge'), C('tutar', 'Tutar', 'money', { sum: true }), C('girisYapan', 'Giriş Yapan')],
    reklam: [C('subeKod', 'Şube Kodu', 'link'), C('subeAdi', 'Şube Adı', 'strong'), C('tip', 'Reklam Tipi'), C('boy', 'Boy (m)', 'num'), C('en', 'En (m)', 'num'), C('yon', 'Tek/Çift Yön'), C('isikli', 'Işıklı/Işıksız', 'badge'), C('beyan', 'Beyan Alanı (m²)', 'num', { sum: true })],
    beyanlar: [C('id', 'Beyan No', 'link', { w: 170 }), C('yil', 'Yıl'), C('tur', 'Beyan Türü'), C('subeKod', 'Şube Kodu'), C('subeAdi', 'Şube Adı', 'strong', { w: 180 }), C('il', 'İl'), C('belediye', 'Belediye'), C('alan', 'Reklam Alanı (m²)', 'num', { sum: true }), C('tutar', 'Vergi Tutarı', 'money', { sum: true }), C('beyanTarihi', 'Beyan Tarihi', 'date'), C('odemeTarihi', 'Ödeme Tarihi', 'date'), C('durum', 'Durum', 'badge'), C('aciklama', 'Açıklama', null, { hidden: true })],
    lokasyon: [C('kod', 'Şube/Birim Kodu', 'link'), C('ad', 'Şube/Birim Adı', 'strong'), C('tip', 'Tip'), C('il', 'İl'), C('acilis', 'Açılış Tarihi', 'date'), C('kapanis', 'Kapanış Tarihi', 'date'), C('durum', 'Durum', 'badge')],
    bolumler: [C('gayrimenkulNo', 'Gayrimenkul No', 'link'), C('binaAdi', 'Bina Adı', 'strong'), C('alanTuru', 'Alan Kullanım Türü'), C('birimAdi', 'Şube/Birim Adı'), C('birimKodu', 'Şube/Birim Kodu'), C('katNo', 'Kat No'), C('toplam', 'Toplam Kat Alanı (m²)', 'num', { sum: true }), C('kullanim', 'Kullanım Alanı (m²)', 'num', { sum: true }), C('durum', 'Alan Kullanım Durumu', 'badge'), C('yerlesme', 'Yerleştiği Tarih', 'date'), C('bosaltma', 'Boşalttığı Tarih', 'date')],
    firmalar: [C('ad', 'Firma', 'strong', { w: 200 }), C('yuk', 'Hakedişi Girilmemiş İş', 'int', { value: (r) => firmLoad(r.ad), render: (r) => loadBadge(r) }), C('toplamIs', 'Toplam Görev', 'int', { value: (r) => DB.grup('gorevler', 'firma', r.ad).length }), C('kategori', 'Kategori'), C('yetkili', 'Yetkili', 'person'), C('telefon', 'Telefon'), C('eposta', 'E-posta'), C('aktif', 'Durum', 'badge'), C('disErisim', 'Firma Ekranı', null, { value: (r) => (r.disErisim === 'Açık' ? 'Açık' : 'Kapalı'), render: (r) => (r.disErisim === 'Açık' ? badge('Açık', 'info') : '<span class="muted">Kapalı</span>') }), C('aciklama', 'Açıklama', null, { hidden: true })],
    // es: Excel'den yüklerken kabul edilen diğer başlıklar (küçük harf, Türkçe işaretsiz) · al: hücredeki yazının kayda çevrilmesi (null: bulunamadı)
    birimFiyatlar: [C('kod', 'Kod', 'strong', { es: /^(poz( (no|numarasi|kodu))?|is kodu|kalem kodu|kod no|kodu)$/ }), C('ad', 'Kalem', null, { w: 280, es: /^(kalem adi|tanimi?|is( kalemi)?|(is|isin|imalat|imalatin|kalem|kalemin) (adi|cinsi|tanimi|kalemi)|imalat)$/ }), C('kategori', 'Kategori'), C('birim', 'Birim', null, { es: /^(olcu( birimi)?|birimi|br)$/ }), C('birimFiyat', 'Birim Fiyat', 'money', { es: /^(b\. ?fiyati?|(birim ?)?fiyati?)( ?\(.{1,12}\))?$/ }), C('firmaId', 'Geçerli Olduğu Firma', null, { value: (r) => (r.firmaId ? HAKEDISKURUM.firmaAd(r.firmaId) : 'Tüm firmalar'), al: (v) => HAKEDISKURUM.firmaBul(v), es: /^(firma( adi)?|yuklenici|taseron)$/ }), C('aktif', 'Durum', 'badge'), C('guncelleme', 'Fiyat Tarihi', 'date'), C('id', 'Kalem No', null, { hidden: true }), C('aciklama', 'Açıklama', null, { hidden: true })],
  };
  /* ---------------- Son tarih geri sayımı (açık işler) ---------------- */
  const OPEN_FAT = (r) => !/ödendi|reddedildi/i.test(r.durum || '');
  const OPEN_VERGI = (r) => r.durum !== 'Ödendi';
  const OPEN_DASK = (r) => r.durum !== 'Sona Erdi' || r.bitis >= DB.ahead(-30);
  const cdCell = (k, open) => (r) => `<span class="cellx"><span class="num">${fmtDate(r[k])}</span>${UI.countdown(r[k], open(r))}</span>`;
  [['faturalar', 'vade', OPEN_FAT], ['vergi', 'vade', OPEN_VERGI], ['dask', 'bitis', OPEN_DASK]].forEach(([ds, k, open]) => { const c = COLS[ds].find((x) => x.key === k); if (c) c.render = cdCell(k, open); });

  /* ---------------- Fatura → Kibele → Proje eşleştirme ----------------
     Fatura açıklamasındaki Kibele talep (T2026-1234) veya sipariş (S2026-4567) numarası bulunur,
     formdaki proje koduna göre proje bağlanır; borç kaydı projenin şube / bölümüne, fatura projenin sorumlusuna
     yönlendirilir ve sorumlunun bağlı olduğu müdür yardımcısı faturaya eklenir. */
  const TAL_RE = /\bT\d{4}-\d+\b/i; const SIP_RE = /\bS\d{4}-\d+\b/i;
  const sipList = (sa) => String(sa.siparisNo || '').split(';').map((v) => v.trim().toUpperCase()).filter(Boolean);
  function matchInvoice(f) {
    const txt = `${f.aciklama || ''} ${f.talepNo || ''} ${f.siparisNo || ''}`;
    const t = txt.match(TAL_RE); const s = txt.match(SIP_RE);
    let sa = t ? DB.get('satinAlma', t[0].toUpperCase()) : null; let by = sa ? 'talep' : '';
    if (!sa && s) { sa = DB.satinAlma.find((x) => sipList(x).includes(s[0].toUpperCase())) || null; by = sa ? 'sipariş' : ''; }
    if (!sa) return null;
    const p = sa.projeKod ? DB.get('projeler', sa.projeKod) : null;
    const sube = p ? DB.subeler.find((x) => String(x.kod) === String(p.kullaniciKodu)) || null : sa.subeKod ? DB.get('subeler', sa.subeKod) : null;
    const sorumlu = (p && p.mimar) || (sube && sube.sorumluMimar) || f.sorumlu || '';
    const u = DB.kullanicilar.find((x) => x.ad === sorumlu);
    const my = u && u.amirSicil ? DB.kullanicilar.find((x) => String(x.sicil) === String(u.amirSicil)) : null;
    const patch = { talepNo: sa.talNo, siparisNo: (s && sipList(sa).includes(s[0].toUpperCase()) ? s[0].toUpperCase() : sipList(sa)[0]) || '', projeKod: p ? p.kod : f.projeKod, projeAdi: p ? p.ad : f.projeAdi, borcBirim: p ? `${p.kullaniciKodu} · ${p.kullanici}` : sube ? `${sube.kod} · ${sube.ad}` : sa.talepEdenBirim || '', sorumlu, sorumluMudurYrd: my ? my.ad : '' };
    if (f.durum === 'Eşleşme Bekliyor') patch.durum = 'Aksiyon Bekliyor';
    return { sa, p, patch, by };
  }
  // Yalnızca eksik alanı olan faturalar işlenir; değişiklikler geçmişe "Otomasyon" kaynağıyla yazılır
  // force: kullanıcı "Kibele ile Eşleştir" dediğinde daha önce eşleşmiş faturalar da yeniden denenir
  function matchInvoices(list = DB.faturalar, { force = false } = {}) {
    let n = 0, bulunamadi = 0; const ornek = [];
    DB.withSource('Otomasyon', () => list.forEach((f) => {
      if (!force && f.talepNo) return; // bir kez eşleşen fatura otomatik olarak yeniden yazılmaz (elle yapılan değişiklikler korunur)
      const m = matchInvoice(f);
      if (!m) { if (TAL_RE.test(f.aciklama || '') || SIP_RE.test(f.aciklama || '')) bulunamadi++; return; }
      if (!Object.keys(m.patch).some((k) => String(f[k] ?? '') !== String(m.patch[k] ?? ''))) return;
      DB.update('faturalar', f.no, m.patch); n++; if (ornek.length < 5) ornek.push(`${f.no} → ${m.sa.talNo}${m.p ? ` → ${m.p.kod}` : ''} · ${m.patch.sorumlu || 'sorumlu yok'}`);
    }));
    return { n, bulunamadi, ornek };
  }
  const fatCols = COLS.faturalar; const at = fatCols.findIndex((c) => c.key === 'firma');
  fatCols.splice(at, 0, C('talepNo', 'Kibele Talep No', null, { render: (r) => (r.talepNo ? `<a href="#/r/sa/${esc(r.talepNo)}">${esc(r.talepNo)}</a>` : '<span class="muted">—</span>') }), C('siparisNo', 'Sipariş No'));
  fatCols.push(C('borcBirim', 'Borç Kaydı (Şube / Bölüm)', null, { w: 200 }), C('sorumluMudurYrd', 'Sorumlu Müdür Yardımcısı', 'person'), C('aciklama', 'Açıklama', null, { w: 280, hidden: true }), C('kontrolEden', 'Kontrol Eden', 'person', { hidden: true }), C('muhasebeKontrol', 'Muhasebe Kontrolü', 'person', { hidden: true }), C('onaylayan', 'Onaylayan', 'person', { hidden: true }), C('onayTarihi', 'Onay Tarihi', 'date', { hidden: true }));

  /* ---------------- Fatura onay akışı ----------------
     1) Sorumlu mimar / mühendis faturanın ilk verilerini girer, kontrol eder ve muhasebeye gönderir
     2) Muhasebe son kontrolleri yapar ve sorumlunun müdür yardımcısına iletir
     3) Müdür yardımcısı kontrol eder ve onaylar → ödemeler servisi
     Muhasebe ve müdür yardımcısı faturayı nedeniyle bir önceki adıma geri gönderebilir. */
  const FA_S = { giris: 'Aksiyon Bekliyor', muh: 'Muhasebe Kontrolünde', my: 'Müdür Yardımcısı Onayında', odeme: 'Ödemeler Servisinde' };
  const FA_STEPS = ['Giriş ve Kontrol', 'Muhasebe Kontrolü', 'Müdür Yardımcısı Onayı', 'Ödemeler Servisi'];
  const FA_IDX = { 'Eşleşme Bekliyor': 0, 'Aksiyon Bekliyor': 0, 'Muhasebe Kontrolünde': 1, 'Müdür Yardımcısı Onayında': 2, 'Ödemeler Servisinde': 3, 'Ödendi': 4 };
  const faStep = (f) => (f.durum in FA_IDX ? FA_IDX[f.durum] : -1);
  const isMuhasebe = () => /muhasebe|finans/.test(UI.norm(`${ME.ekip || ''} ${ME.unvan || ''}`));
  const faMY = (f) => { if (f.sorumluMudurYrd) return f.sorumluMudurYrd; const u = DB.grup('kullanicilar', 'ad', f.sorumlu)[0]; const m = u && u.amirSicil ? DB.get('kullanicilar', u.amirSicil) : null; return m ? m.ad : ''; };
  // Oturumdaki kişinin bu faturada yapabileceği adım: 'giris' | 'muh' | 'my' | null
  function faCan(f) {
    const s = faStep(f); const vk = vekilOf(); const me = (x) => !!x && (x === ME.ad || (!!vk && x === vk));
    if (s === 0) return me(f.sorumlu) || (!f.sorumlu && !!ME.disiplin) ? 'giris' : null;
    if (s === 1) return (f.atanan ? me(f.atanan) : isMuhasebe()) ? 'muh' : null;
    if (s === 2) { const my = faMY(f); return me(my) || (!my && ME.rol === 'Müdür Yardımcısı') ? 'my' : null; }
    return null;
  }
  // Gönderilecek yer seçenekleri: varsayılan bir sonraki adım; istenirse herhangi bir kişi
  function faTargetOpts(f) {
    const k = faCan(f); const my = faMY(f); const o = [];
    if (k === 'my') o.push(['odeme', 'Onayla · Ödemeler Servisi']);
    if (k !== 'muh' || f.atanan) o.push(['muh', 'Muhasebe Birimi']);
    if (my && my !== ME.ad) o.push(['u:' + my, `Müdür Yardımcısı · ${my}`]);
    if (f.sorumlu && f.sorumlu !== ME.ad) o.push(['u:' + f.sorumlu, `Sorumlu · ${f.sorumlu}`]);
    o.push(['kisi', 'Başka bir kişi seç…']);
    const def = k === 'giris' ? 'muh' : k === 'muh' ? (my ? 'u:' + my : 'kisi') : 'odeme';
    return { o, def };
  }
  const faTargetHtml = (f, idp) => { const { o, def } = faTargetOpts(f); return `<div class="fa-send"><div class="field"><label for="${idp}_to">Gönderilecek yer</label><select class="select" id="${idp}_to">${o.map(([v, l]) => `<option value="${esc(v)}" ${v === def ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div><div class="field fa-kisi ${def === 'kisi' ? '' : 'hide'}"><label for="${idp}_kisi">Kişi</label><input class="input" id="${idp}_kisi" placeholder="Ad, unvan veya ekip yazın…" autocomplete="off"></div><div class="field"><label for="${idp}_nt">Not <small class="muted">(isteğe bağlı)</small></label><input class="input" id="${idp}_nt" placeholder="Alıcıya iletilecek kısa not"></div></div>`; };
  function faTargetInit(root, idp) {
    const inp = root.querySelector(`#${idp}_kisi`); if (!inp) return;
    root[`_fa_${idp}`] = UI.combo(inp, DB.kullanicilar.filter((u) => u.tip !== 'Şube' && u.aktif !== 'Pasif' && String(u.sicil) !== String(ME.sicil)).map((u) => ({ value: u.ad, label: u.ad, sub: `${u.unvan || u.rol}${u.ekip ? ` · ${u.ekip}` : ''}` })));
    const sel = root.querySelector(`#${idp}_to`); sel.addEventListener('change', () => { inp.closest('.fa-kisi').classList.toggle('hide', sel.value !== 'kisi'); if (sel.value === 'kisi') inp.focus(); });
  }
  function faTargetRead(root, idp) {
    const sel = root.querySelector(`#${idp}_to`); if (!sel) return { err: 'Gönderilecek yer seçilmedi' };
    let t = sel.value; const note = ((root.querySelector(`#${idp}_nt`) || {}).value || '').trim();
    if (t === 'kisi') { const c = root[`_fa_${idp}`]; const typed = root.querySelector(`#${idp}_kisi`).value.trim(); const u = DB.kullanicilar.find((x) => x.ad === ((c && c.value()) || typed)); if (!u) { root.querySelector(`#${idp}_kisi`).classList.add('invalid'); return { err: 'Listeden gönderilecek kişiyi seçin' }; } t = 'u:' + u.ad; }
    return { target: t, note };
  }
  // Seçilen yere gönderir; kişi seçilirse kişinin birimine göre adım belirlenir (muhasebe → muhasebe kontrolü, yönetici → onay, diğer → sorumlu)
  function faSend(f, target, note) {
    const k = faCan(f); if (!k) return { err: `${f.no} şu an sizde değil` };
    if (k === 'giris') { const miss = [!f.firma && 'firma', !(Number(f.tutar) > 0) && 'tutar', !f.projeKod && 'proje kodu'].filter(Boolean); if (miss.length) return { err: `${f.no}: ${miss.join(', ')} eksik` }; }
    const p = { iadeNot: note ? `${ME.ad} (${fmtDate(TODAY)}): ${note}` : '', gonderen: ME.ad };
    if (k === 'giris') Object.assign(p, { kontrolEden: ME.ad, kontrolTarihi: TODAY });
    if (k === 'muh') Object.assign(p, { muhasebeKontrol: ME.ad, muhasebeTarihi: TODAY });
    let msg;
    if (target === 'odeme') { Object.assign(p, { durum: FA_S.odeme, onaylayan: ME.ad, onayTarihi: TODAY, atanan: '' }); msg = 'onaylandı ve ödemeler servisine gönderildi'; }
    else if (target === 'muh') { Object.assign(p, { durum: FA_S.muh, atanan: '' }); msg = 'muhasebe birimine gönderildi'; }
    else {
      const ad = String(target).slice(2); const u = DB.kullanicilar.find((x) => x.ad === ad); if (!u) return { err: 'Gönderilecek kişi bulunamadı' };
      if (/muhasebe|finans/.test(UI.norm(`${u.ekip || ''} ${u.unvan || ''}`))) Object.assign(p, { durum: FA_S.muh, atanan: u.ad });
      else if (DB.YONETICI_ROLLER.includes(u.rol)) Object.assign(p, { durum: FA_S.my, sorumluMudurYrd: u.ad, atanan: '' });
      else Object.assign(p, { durum: FA_S.giris, sorumlu: u.ad, atanan: '' });
      msg = `${u.ad} kişisine gönderildi`;
    }
    return { patch: p, msg };
  }
  function faFlowHtml(f) {
    const s = faStep(f); const red = f.durum === 'Reddedildi';
    const now = s >= 0 && s < 3 ? [f.sorumlu || 'Sorumlu atanmadı', f.atanan || 'Muhasebe birimi', faMY(f) || 'Müdür yardımcısı'][s] : '';
    return `${red ? `<div class="notice danger" style="margin-bottom:12px">${icon('xCircle', 'sm')}<span>Fatura reddedildi${f.redNot ? `: ${esc(f.redNot)}` : ''}</span></div>` : ''}
      ${f.iadeNot && !red ? `<div class="notice warning" style="margin-bottom:12px">${icon('send', 'sm')}<span><b>Not:</b> ${esc(f.iadeNot)}</span></div>` : ''}
      ${now ? `<p class="muted fa-now">${icon('clock', 'sm')} Şu an <b>${FA_STEPS[s]}</b> · ${esc(now)}${faCan(f) ? ' <span class="badge warning plain">Sizin işleminiz bekleniyor</span>' : ''}</p>` : ''}
      ${faCan(f) ? faTargetHtml(f, 'fd') : ''}`;
  }
  function faActs(f) {
    const k = faCan(f); if (!k) return '<button class="btn" data-close>Kapat</button>';
    return `${k === 'giris' ? '<button class="btn btn-danger" data-a="fa-red">Reddet</button>' : ''}<button class="btn" data-a="fa-edit">${icon('edit', 'sm')}Düzenle</button><button class="btn btn-primary" data-a="fa-ok">${icon('send', 'sm')}Gönder</button>`;
  }
  const faNote = (title, label) => new Promise((res) => {
    const f = document.createElement('div'); f.style.display = 'contents'; f.innerHTML = '<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>Gönder</button>'; let val = null;
    const m = modal({ title, icon: 'edit', body: `<div class="field"><label for="fa_nt">${esc(label)} <span class="req">*</span></label><textarea class="textarea" id="fa_nt"></textarea></div>`, foot: f, onClose: () => res(val) });
    f.querySelector('[data-ok]').onclick = () => { const v = m.el.querySelector('#fa_nt').value.trim(); if (v.length < 3) { m.el.querySelector('#fa_nt').classList.add('invalid'); return; } val = v; m.close(); };
  });
  async function faDo(f, act, done, root) {
    if (act === 'fa-edit') { faturaDialog(f, done); return; }
    if (act === 'fa-ok') { const t = faTargetRead(root, 'fd'); if (t.err) { toast(t.err, { type: 'error' }); return; } const r = faSend(f, t.target, t.note); if (r.err) { toast(`${esc(r.err)}. Önce “Düzenle” ile tamamlayın.`, { type: 'error', ms: 7000 }); return; } DB.update('faturalar', f.no, r.patch); APP.undoToast(`<b>${esc(f.no)}</b> ${esc(r.msg)}`, done); done(); return; }
    if (act === 'fa-red' && faCan(f) === 'giris') { const n = await faNote('Faturayı Reddet', 'Ret nedeni'); if (n == null) return; DB.update('faturalar', f.no, { durum: 'Reddedildi', redNot: `${ME.ad} (${fmtDate(TODAY)}): ${n}` }); toast(`<b>${esc(f.no)}</b> reddedildi`, { type: 'warn' }); done(); }
  }
  // Toplu gönderim: her fatura kendi varsayılan bir sonraki adımına gider
  const faBulk = (label, ic) => ({ label, icon: ic, fn: (sel, done) => {
    let n = 0; const errs = [];
    DB.withSource('Toplu işlem', () => sel.forEach((f) => { if (!faCan(f)) return; const { def } = faTargetOpts(f); if (def === 'kisi') { errs.push(`${f.no}: gönderilecek kişi seçilmeli`); return; } const r = faSend(f, def, ''); if (r.err) { errs.push(r.err); return; } DB.update('faturalar', f.no, r.patch); n++; }));
    toast(n ? `${n} fatura bir sonraki adıma gönderildi` : 'Seçilenler arasında sizin işleminizi bekleyen fatura yok', { type: n ? '' : 'warn' });
    if (errs.length) toast(`${errs.length} fatura gönderilmedi: ${esc(errs.slice(0, 3).join(' · '))}`, { type: 'warn', ms: 8000 });
    done(); APP.refreshNav();
  } });

  /* ---------------- Hazır görünümler (preset views) ve gecikme kuralları ---------------- */
  const ACTIVE_P = ['Devam Ediyor', 'Proje Tanımlandı', 'Beklemede'];
  const LATE = {
    gorevler: (r) => { const s = sla(r); return !!(s && s.open && s.late); },
    projeler: (r) => ACTIVE_P.includes(r.statu) && !!r.hedefBitis && r.hedefBitis < TODAY,
    faturalar: (r) => OPEN_FAT(r) && !!r.vade && r.vade < TODAY,
    vergi: (r) => r.durum === 'Gecikmiş' || (r.durum === 'Bekliyor' && !!r.vade && r.vade < TODAY),
    talepler: (r) => r.durum === 'Açık' && daysBetween(r.tarih, TODAY) > 30,
  };
  const SOON = { faturalar: ['vade', OPEN_FAT], vergi: ['vade', OPEN_VERGI], dask: ['bitis', (r) => r.durum !== 'Sona Erdi'], projeler: ['hedefBitis', (r) => ACTIVE_P.includes(r.statu)], gorevler: ['hedef', (r) => { const s = sla(r); return !!(s && s.open); }] };
  const RESP_F = ['sorumluMimar', 'sorumluInsaat', 'sorumluMekanik', 'sorumluElektrik', 'mimar', 'insaatMuh', 'makinaMuh', 'elektrikMuh', 'isEmriSahibi', 'sorumlu'];
  function presetsFor(ds) {
    const out = [];
    if (ds === 'faturalar') out.push({ id: 'eslesme', label: 'Eşleşme Bekliyor', icon: 'link', desc: 'Açıklamasında Kibele talep / sipariş numarası olan ama henüz eşleşmemiş faturalar', test: (r) => !r.talepNo && (TAL_RE.test(r.aciklama || '') || SIP_RE.test(r.aciklama || '')) });
    if (ds === 'isEmirleri') out.push({ id: 'atama', label: 'Görev Ataması Bekleyen', icon: 'send', desc: 'Firmaya henüz görev atanmamış, atama yetkiniz olan açık iş emirleri', test: (r) => canAssign(r) && atamaBekliyor(r) });
    if (LATE[ds]) out.push({ id: 'geciken', label: 'Geciken İşler', icon: 'alert', desc: 'Son tarihi geçmiş, hâlâ açık kayıtlar', test: LATE[ds] });
    if (SOON[ds]) { const [k, open] = SOON[ds]; out.push({ id: 'yakin', label: 'Son 30 Gün', icon: 'clock', desc: 'Önümüzdeki 30 gün içinde son tarihi dolacak açık kayıtlar', test: (r) => open(r) && !!r[k] && r[k] >= TODAY && r[k] <= DB.ahead(30) }); }
    if (window.KURAL && KURAL.RULES[ds] && KURAL.rulesOf(ds).length) {
      out.push({ id: 'eksik', label: 'Eksik Verisi Olan', icon: 'alert', desc: 'Zorunlu alanlarından en az biri boş olan kayıtlar', test: (r) => KURAL.issues(ds, r).length > 0 });
      if (ME.disiplin) out.push({ id: 'disiplin', label: `${(KURAL.KISA || {})[ME.disiplin] || ME.disiplin} Eksiklerim`, icon: 'user', desc: 'Disiplininizde ve sorumluluğunuzda olan eksikler', test: (r) => KURAL.issues(ds, r).some((x) => x.d === ME.disiplin && x.sorumlu === ME.ad) });
    }
    const sample = DB[ds] && DB[ds][0];
    if (sample && RESP_F.some((f) => f in sample)) out.push({ id: 'benim', label: 'Sorumluluğumdakiler', icon: 'user', desc: 'Sorumlu, mimar, mühendis veya iş emri sahibi olarak adınızın geçtiği kayıtlar', test: (r) => RESP_F.some((f) => r[f] === ME.ad) });
    return out;
  }
  const presetTest = (ds, id) => { const p = presetsFor(ds).find((x) => x.id === id); return p ? p.test : null; };

  /* ---------------- Karşılaştırma modu: ek metrikler ---------------- */
  const gmOfBina = (bid) => DB.grup('gayrimenkuller', 'binaId', bid);
  const kiraM2 = (gms) => { const k = gms.filter((g) => g.mulkiyet === 'Kiralık' && Number(g.kiraBedeli) && Number(g.alan)); return k.length ? sumBy(k, (g) => g.kiraBedeli) / sumBy(k, (g) => g.alan) : null; };
  const ivme = (gms) => { const v = gms.map((g) => Number(g.depremIvme)).filter(Number.isFinite); return v.length ? Math.max(...v) : null; };
  const COMPARE = {
    subeler: { title: (r) => `${r.kod} · ${r.ad}`, extra: [
      { l: 'Kullanım Alanı (m²)', f: (r) => sumBy(DB.bolumler.filter((x) => x.birimKodu === r.kod), (x) => x.kullanim) || null, better: 'high' },
      { l: 'Kira / m² (₺)', f: (r) => kiraM2(gmOfBina(r.binaId)), dec: 2, better: 'low' },
      { l: 'Erişilebilirlik Skoru (%)', f: (r) => accScore(r), better: 'high' },
      { l: 'Deprem İvmesi (g)', f: (r) => ivme(gmOfBina(r.binaId)), dec: 3, better: 'low' },
      { l: 'Açık Talep Sayısı', f: (r) => DB.talepler.filter((t) => t.subeKod === r.kod && t.durum === 'Açık').length, better: 'low' },
      { l: 'Eksik Veri Sayısı', f: (r) => (window.KURAL ? KURAL.issues('subeler', r).length : null), better: 'low' },
    ] },
    binalar: { title: (r) => r.ad, extra: [
      { l: 'Kat Sayısı', f: (r) => (r.katlar || []).length },
      { l: 'Kira / m² (₺)', f: (r) => kiraM2(gmOfBina(r.id)), dec: 2, better: 'low' },
      { l: 'Deprem İvmesi (g)', f: (r) => ivme(gmOfBina(r.id)), dec: 3, better: 'low' },
      { l: 'Şube / Birim Sayısı', f: (r) => DB.subeler.filter((s) => s.binaId === r.id).length },
      { l: 'Açık Talep Sayısı', f: (r) => { const k = new Set(DB.subeler.filter((s) => s.binaId === r.id).map((s) => s.kod)); return DB.talepler.filter((t) => k.has(t.subeKod) && t.durum === 'Açık').length; }, better: 'low' },
      { l: 'Proje Sayısı', f: (r) => DB.projeler.filter((p) => p.binaId === r.id).length },
    ] },
    projeler: { title: (r) => `${r.kod} · ${r.ad}`, extra: [
      { l: 'Taahhüt (Onaylı Satın Alma ₺)', f: (r) => commitOf(r.kod), dec: 0 },
      { l: 'Bütçe Sapması (₺)', f: (r) => (Number(r.gerceklesen) || 0) - (Number(r.butce) || 0), better: 'low' },
      { l: 'Bütçe Kullanımı (%)', f: (r) => (Number(r.butce) ? Math.round(((Number(r.gerceklesen) || 0) / r.butce) * 100) : null), better: 'low' },
      { l: 'Eksik Veri Sayısı', f: (r) => (window.KURAL ? KURAL.issues('projeler', r).length : null), better: 'low' },
    ] },
    gayrimenkuller: { title: (r) => `${r.no} · ${r.binaAdi}`, extra: [
      { l: 'Kira / m² (₺)', f: (r) => (Number(r.kiraBedeli) && Number(r.alan) ? r.kiraBedeli / r.alan : null), dec: 2, better: 'low' },
      { l: 'Deprem İvmesi (g)', f: (r) => (r.depremIvme === '' || r.depremIvme == null ? null : Number(r.depremIvme)), dec: 3, better: 'low' },
      { l: 'Bina Yaşı', f: (r) => (r.yapimYili ? DB.Y - r.yapimYili : null), better: 'low' },
    ] },
  };
  COLS.subeler.find((c) => c.key === 'erisim').better = 'high';
  // İş özetine (yazdırılabilir A4) eklenebilecek kayıt türleri
  const OZET_DS = ['subeler', 'binalar', 'projeler', 'gayrimenkuller', 'gorevler', 'talepler', 'satinAlma', 'faturalar', 'dask', 'vergi', 'isEmirleri'];

  /* ---------------- Bütçe → Taahhüt → Gerçekleşen ---------------- */
  // Taahhüt: projeye bağlanmış (İlgili Proje Kodu), onay akışından geçmiş satın alma formları
  const COMMIT_PHASES = ['Teklif', 'Satın Alma', 'Sipariş', 'Tamamlandı'];
  const commitForms = (kod) => DB.grup('satinAlma', 'projeKod', kod).filter((s) => COMMIT_PHASES.includes(s.phase));
  const pendingForms = (kod) => DB.grup('satinAlma', 'projeKod', kod).filter((s) => s.phase === 'Onay');
  const commitOf = (kod) => sumBy(commitForms(kod), (s) => s.toplam);

  function stars(p) { if (p == null || p === '' || !Number.isFinite(Number(p))) return ''; p = Number(p); const full = Math.max(0, Math.min(5, Math.round(p))); return `<span class="cellx" title="${p}"><span style="color:#d99a00;letter-spacing:1px">${'★'.repeat(full)}<span style="color:var(--border-strong)">${'★'.repeat(5 - full)}</span></span><span class="num muted">${fmtNum(p, 1)}</span></span>`; }

  /* ---------------- Pano (kanban) tanımları ---------------- */
  const LANE_COL = ['var(--s1)', 'var(--s7)', 'var(--s4)', 'var(--s3)', 'var(--s6)', 'var(--s8)'];
  const boardGorev = {
    lanes: ['Açık', 'Görev Onayda', 'Faturalandı', 'Kapalı', 'İptal'].map((k, i) => ({ key: k, label: k, color: [LANE_COL[0], LANE_COL[2], LANE_COL[4], LANE_COL[3], LANE_COL[5]][i] })),
    laneOf: (r) => r.statu,
    onMove: (r, lane) => { if (!can('talep')) { YETKI.deny('talep'); APP.rerender(true); return; } if (lane === 'Açık' && r.statu === 'Görev Onayda' && FIRMADONUS.acik(r)) { APP.rerender(true); FIRMADONUS.duzeltme(r, () => { APP.rerender(); APP.refreshNav(); }); return; } if (['Kapalı', 'Faturalandı'].includes(lane) && !r.kontrol) { checklistDialog(r.gorevNo, `“${lane}” statüsüne taşıma`, () => { boardGorev.onMove(r, lane); APP.rerender(); }); return; } if (['Kapalı', 'Faturalandı'].includes(lane) && (r.firmaDurum || FIRMADONUS.acik(r)) && r.firmaDurum !== FIRMADONUS.DURUM.onay) { FIRMADONUS.onayYaz(r, lane); APP.undoToast(`${esc(r.gorevNo)} → <b>${esc(lane)}</b>`, () => APP.rerender()); return; } const prev = { statu: r.statu, tamamlanma: r.tamamlanma }; DB.update('gorevler', r.gorevNo, { statu: lane, tamamlanma: lane === 'Açık' ? '' : ['Kapalı', 'Faturalandı', 'Görev Onayda'].includes(lane) && !r.tamamlanma ? TODAY : r.tamamlanma }); toast(`${r.gorevNo} → <b>${esc(lane)}</b>`, { action: 'Geri al', onAction: () => { DB.update('gorevler', r.gorevNo, prev); APP.rerender(); } }); },
    card: (r) => { const s = sla(r); return `<div class="k-title">${esc(r.konu)}</div><div class="k-meta"><span>${esc(r.gorevNo)}</span>${badge(r.oncelik)}</div><div class="k-meta">${icon('store', 'sm')}${esc(r.servis)}</div><div class="k-meta">${icon('clock', 'sm')}${s ? `<span style="color:${s.late ? 'var(--danger)' : 'inherit'}">${esc(s.label)}</span>` : 'İptal'}</div>`; },
  };
  const ganttProje = (host, rows, ctx) => GANTT.projects(host, rows, ctx);
  /* Liste alt toplamında özet: alan değerlerine göre adetler (çoktan aza) ve toplam m² */
  const sumTags = (rows, k, short = (v) => v) => { const m = new Map(); rows.forEach((r) => { const v = r[k] || '—'; m.set(v, (m.get(v) || 0) + 1); }); return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([v, n]) => `<span class="tot-tag">${esc(short(v))} <b>${fmtInt(n)}</b></span>`).join(''); };
  const SUMMARY = {
    projeler: (rows) => { const m2 = rows.reduce((s, r) => s + (Number(r.m2) || 0), 0); return `<span class="tot-grp">${sumTags(rows, 'tur', (v) => String(v).replace('Yeni Yer İnceleme / Değerlendirme', 'Yeni Yer İnc./Değ.'))}</span><span class="tot-grp">${sumTags(rows, 'statu', (v) => String(v).replace(/^Proje /, ''))}</span><span class="tot-grp"><span class="tot-tag">Toplam m² <b>${fmtNum(m2, 0)}</b></span></span>`; },
  };
  const boardProje = {
    lanes: ['Proje Tanımlandı', 'Devam Ediyor', 'Beklemede', 'Proje Tamamlandı', 'Proje İptal'].map((k, i) => ({ key: k, label: k, color: [LANE_COL[0], LANE_COL[1], LANE_COL[2], LANE_COL[4], LANE_COL[5]][i] })),
    laneOf: (r) => r.statu,
    onMove: (r, lane) => { if (!can('insaat')) { YETKI.deny('insaat'); APP.rerender(true); return; } const prev = { statu: r.statu, ilerleme: r.ilerleme }; DB.update('projeler', r.kod, { statu: lane, ilerleme: lane === 'Proje Tamamlandı' ? 100 : r.ilerleme }); toast(`${r.kod} → <b>${esc(lane)}</b>`, { action: 'Geri al', onAction: () => { DB.update('projeler', r.kod, prev); APP.rerender(); } }); },
    card: (r) => `<div class="k-title">${esc(r.ad)}</div><div class="k-meta"><span>${esc(r.kod)}</span><span>${esc(r.tur)}</span></div><div class="progress"><span style="width:${r.ilerleme}%"></span></div><div class="k-meta">${r.mimar ? `<span class="avatar sm" style="width:20px;height:20px;font-size:9px">${initials(r.mimar)}</span>${esc(r.mimar)}` : '<span>Mimar atanmadı</span>'}<span style="margin-left:auto">${fmtMoney(r.butce)}</span></div>`,
  };
  const boardSA = {
    lanes: DB.SA_PHASES.map((k, i) => ({ key: k, label: k, color: ['var(--s7)', 'var(--s4)', 'var(--s1)', 'var(--s3)', 'var(--s2)', 'var(--s6)', 'var(--s8)'][i] })),
    laneOf: (r) => r.phase,
    card: (r) => `<div class="k-title">${esc(r.konu)}</div><div class="k-meta"><span>${esc(r.talNo)}</span><span>${fmtDate(r.tarih)}</span></div><div>${badge(r.durum)}</div><div class="k-meta">${icon('user', 'sm')}${esc(r.talepEden)}${r.uzman ? ` · ${esc(r.uzman)}` : ''}</div>`,
  };
  const KUL_COLOR = { Kullanımda: 'var(--s1)', Boş: 'var(--s4)', Tadilatta: 'var(--s7)', 'Tahliye Edildi': 'var(--s8)', 'Kiraya Verildi': 'var(--s3)' };
  const KUL_HEX = { Kullanımda: '#2a78d6', Boş: '#eda100', Tadilatta: '#6250d6', 'Tahliye Edildi': '#e34948', 'Kiraya Verildi': '#1baf7a' };
  const mapGM = { lat: (r) => r.lat, lng: (r) => r.lng, color: (r) => KUL_HEX[r.kullanim] || '#2a78d6', popup: (r) => `<b>${esc(r.binaAdi)}</b><br>${esc(r.no)} · ${esc(r.kullanim)}<br>${esc(r.mulkiyet)}<br><a href="#" data-open="${esc(r.no)}">Kartı aç →</a>`, legend: Object.keys(KUL_HEX).map((k) => ({ label: k, color: KUL_HEX[k] })) };
  const MUL_HEX = { 'Banka Malı': '#2a78d6', Kiralık: '#eb6834', 'Banka Malı/Kiralık': '#1baf7a' };
  const mapBina = { lat: (r) => r.lat, lng: (r) => r.lng, color: (r) => MUL_HEX[r.mulkiyet], popup: (r) => `<b>${esc(r.ad)}</b><br>${esc(r.mulkiyet)} · ${fmtNum(r.toplamAlan)} m²<br><a href="#" data-open="${esc(r.id)}">Bina kartını aç →</a>`, legend: Object.keys(MUL_HEX).map((k) => ({ label: k, color: MUL_HEX[k] })) };
  const TIP_HEX = { 'ŞUBE': '#2a78d6', 'BÖLGE': '#eb6834', 'GM BİRİMİ': '#1baf7a' };
  const mapSube = { lat: (r) => r.lat, lng: (r) => r.lng, color: (r) => TIP_HEX[r.tip], popup: (r) => `<b>${esc(r.ad)}</b><br>${esc(r.kod)} · ${esc(r.tip)}<br>Erişilebilirlik: ${accScore(r) == null ? 'veri yok' : '%' + accScore(r)}<br><a href="#" data-open="${esc(r.kod)}">Şube kartını aç →</a>`, legend: Object.keys(TIP_HEX).map((k) => ({ label: UI.capsLabel(k), color: TIP_HEX[k] })) };

  /* ---------------- Firma iş yükü ve görev atama ----------------
     Mevcut iş = firmaya atanmış, iptal edilmemiş ve hakedişi henüz girilmemiş görevler. */
  const hasHakedis = (g) => Number(g.hakedis) > 0;
  function firmLoad(ad) { return DB.grup('gorevler', 'firma', ad).filter((g) => g.statu !== 'İptal' && (g.statu === 'Açık' || !hasHakedis(g))).length; }
  // En az yoğun → yeşil (0), orta → turuncu (1), en yoğun → kırmızı (2). Çok firmada sıralamaya göre üçe bölünür; eşit yükler aynı renkte kalır.
  function firmTiers(list) {
    const s = list.map((f) => ({ ...f, load: firmLoad(f.ad) })).sort((a, b) => a.load - b.load || a.ad.localeCompare(b.ad, 'tr'));
    const n = s.length; if (!n) return s;
    const min = s[0].load, max = s[n - 1].load;
    s.forEach((f) => {
      if (min === max || f.load === min) f.tier = 0;
      else if (f.load === max) f.tier = 2;
      else f.tier = Math.min(2, Math.max(0, Math.floor((s.findIndex((x) => x.load === f.load) * 3) / n)));
    });
    return s;
  }
  const TIER = [{ cls: 'success', label: 'Önerilen' }, { cls: 'warning', label: 'Orta yoğun' }, { cls: 'danger', label: 'Yoğun' }];
  const activeFirms = () => DB.firmalar.filter((f) => f.aktif !== 'Pasif');
  const firmLabel = (f) => `${f.ad} (Mevcutta ${f.load} İş Yapıyor)`;
  function loadBadge(r) { const t = firmTiers(activeFirms()).find((x) => x.id === r.id); const n = firmLoad(r.ad); return t ? `<span class="badge ${TIER[t.tier].cls}">${n} iş</span>` : `<span class="badge">${n} iş</span>`; }
  // Vekalet bu tarayıcıda tutulan bir kolaylıktır; sunucu kullanımında kimsenin yerine işlem yapma yetkisi vermez
  function vekilOf() { if (DB.kaynak === 'sunucu') return null; const v = DB.LS.get('vekalet', null); return v && v.mode === 'al' && v.baslangic <= TODAY && v.bitis >= TODAY ? v.kisi : null; }
  const canAssign = (e) => !!e && (e.isEmriSahibi === ME.ad || (vekilOf() && e.isEmriSahibi === vekilOf()));
  const openTaskOf = (isEmriNo) => DB.grup('gorevler', 'isEmriNo', isEmriNo).find((g) => g.statu !== 'İptal');
  const HEDEF_GUN = { Acil: 3, Yüksek: 7, Normal: 12, Düşük: 30 };
  // Firma seçim listesi: en boş üstte, yeşil önerilir
  function firmPickerHtml(current) {
    const list = firmTiers(activeFirms());
    if (!list.length) return '<div class="notice warning">Aktif firma yok. Talep Yönetimi › Firmalar ekranından firma ekleyin.</div>';
    const pick = current && list.some((f) => f.ad === current) ? current : list[0].ad;
    return `<div class="firm-pick" role="radiogroup" aria-label="Firma">${list.map((f, i) => `<label class="firm-opt t${f.tier}"><input type="radio" name="firma" value="${esc(f.ad)}" ${f.ad === pick ? 'checked' : ''}><span class="fo-main"><b>${esc(firmLabel(f))}</b><small>${esc(f.kategori || '')}${f.ad === current ? ' · mevcut firma' : ''}</small></span><span class="badge ${TIER[f.tier].cls} plain">${i === 0 && f.tier === 0 ? 'Önerilen' : TIER[f.tier].label}</span></label>`).join('')}</div>`;
  }
  function createTask(e, t, firma, { hedef, gorevli, not } = {}) {
    const tal = t || DB.get('talepler', e.talepNo) || {};
    const gorevNo = DB.nextGorevNo();
    const rec = { gorevNo, tarih: TODAY, statu: 'Açık', tur: tal.tur || 'Arıza', gorevli: gorevli || `${firma} ekibi`, servis: e.sube, firma, isEmriSahibi: e.isEmriSahibi, istenenBaslangic: tal.tarih || TODAY, baslangic: '', hedef: hedef || DB.iso(DB.addDays(DB.TODAY, HEDEF_GUN[tal.oncelik] || 12)), tamamlanma: '', hakedis: 0, aciklama: not || '', faturaIsleme: 'Hayır', degerlendirme: 'Açık', isEmriNo: e.isEmriNo, talepNo: e.talepNo, kategori: e.kategori, konu: e.konu, oncelik: tal.oncelik || 'Normal', igyb: false, puan: null, yorumlar: [], ...FIRMADONUS.atama(firma) };
    DB.add('gorevler', rec); DB.update('isEmirleri', e.isEmriNo, { firma }); if (not && FIRMADONUS.acik(rec)) FIRMADONUS.ekle(rec, { metin: not });
    return rec;
  }
  // İş emri sahibi firmaya görev atar (görev varsa firmayı değiştirir)
  function assignDialog(isEmriNo, onDone) {
    if (!can('talep')) { YETKI.deny('talep'); return; }
    const e = DB.get('isEmirleri', isEmriNo); if (!e) { toast('İş emri bulunamadı', { type: 'error' }); return; }
    if (!canAssign(e)) { toast(`Bu iş emri <b>${esc(e.isEmriSahibi)}</b> üzerinde; görevi yalnızca iş emri sahibi atayabilir.`, { type: 'warn', ms: 6000 }); return; }
    const t = DB.get('talepler', e.talepNo); const g = openTaskOf(isEmriNo);
    const reassign = g && ['Açık', 'Görev Onayda'].includes(g.statu);
    const hedef0 = reassign ? g.hedef : DB.iso(DB.addDays(DB.TODAY, HEDEF_GUN[t && t.oncelik] || 12));
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('send', 'sm')}${reassign ? 'Firmayı değiştir' : 'Görevi ata'}</button>`;
    const m = modal({ title: reassign ? 'Görevi başka firmaya yönlendir' : 'Firmaya görev ata', icon: 'send', wide: true, body: `
      <div class="kv one" style="margin-bottom:14px">${[['İş Emri', `${e.isEmriNo} · ${e.konu}`], ['Şube / Birim', e.sube], ['Talep', t ? `${t.talepNo} · ${t.oncelik} öncelik` : e.talepNo], ['İş emri sahibi', e.isEmriSahibi]].map(([k, v]) => `<div><span>${k}</span><span>${esc(v)}</span></div>`).join('')}</div>
      <div class="field"><span class="label">Firma <small class="muted">(hakedişi girilmemiş işlerine göre; en boş firma üstte)</small></span>${firmPickerHtml(reassign ? g.firma : '')}</div>${reassign && HAKEDISKURUM.var(g) ? `<div class="notice warning" style="margin-top:12px">${icon('receipt', 'sm')}<span>Başka firma seçerseniz <b>${esc(g.firma)}</b> için girilen hakediş görevden kaldırılır; dökümü Yorumlar sekmesine not olarak yazılır.</span></div>` : ''}
      <div class="form-grid" style="margin-top:12px"><div class="field"><label for="ah">Hedef tamamlanma</label><input class="input" type="date" id="ah" value="${hedef0}" min="${TODAY}"></div><div class="field"><label for="ag">Görevli kişi (isteğe bağlı)</label><input class="input" id="ag" placeholder="Firma ekibi"></div><div class="field span-2"><label for="an">Firmaya iletilecek açıklama</label><textarea class="textarea" id="an" maxlength="${DOSYA.METIN}" placeholder="İşin yapılacağı yer, ulaşılacak saat, dikkat edilecekler…"></textarea><small class="muted">Firma ekranı erişimi açık firmalar bu açıklamayı kendi ekranında görür.</small></div></div>`, foot });
    foot.querySelector('[data-ok]').onclick = () => {
      const sel = m.el.querySelector('[name=firma]:checked'); if (!sel) { toast('Firma seçin', { type: 'error' }); return; }
      const firma = sel.value; const hedef = m.el.querySelector('#ah').value; const gorevli = m.el.querySelector('#ag').value.trim(); const not = m.el.querySelector('#an').value.trim();
      if (reassign) {
        const ayni = firma === g.firma; // yeni firma işe baştan başlar: onaydaki görev yeniden açılır, önceki firmanın yazışması ona görünmez
        DB.update('gorevler', g.gorevNo, { firma, gorevli: gorevli || `${firma} ekibi`, hedef: hedef || g.hedef, yorumlar: (g.yorumlar || []).concat(not ? [{ by: ME.ad, text: `Yönlendirme: ${not}`, tarih: TODAY, saat: '' }] : []).concat(!ayni && HAKEDISKURUM.var(g) ? [{ by: ME.ad, text: HAKEDISKURUM.devirNotu(g), tarih: TODAY, saat: '' }] : []), ...(ayni ? {} : { statu: 'Açık', tamamlanma: '', ...FIRMADONUS.atama(firma) }) }); if (not && FIRMADONUS.acik(g)) FIRMADONUS.ekle(g, { metin: not });
        DB.update('isEmirleri', e.isEmriNo, { firma });
        toast(`${g.gorevNo} görevi <b>${esc(firma)}</b> firmasına yönlendirildi`);
      } else {
        const rec = createTask(e, t, firma, { hedef, gorevli, not });
        toast(`<b>${rec.gorevNo}</b> görevi ${esc(firma)} firmasına atandı`, { action: 'Görevi aç', onAction: () => go(`#/r/gorev/${rec.gorevNo}`) });
      }
      m.close(); onDone ? onDone() : (APP.rerender(), APP.refreshNav());
    };
  }
  // Seçili iş emirlerini en az yoğun firmalara sırayla dağıtır (her atamadan sonra yük yeniden hesaplanır)
  function autoAssign(list) {
    let n = 0; const out = {};
    list.forEach((e) => { if (!canAssign(e) || openTaskOf(e.isEmriNo)) return; const f = firmTiers(activeFirms())[0]; if (!f) return; createTask(e, null, f.ad); out[f.ad] = (out[f.ad] || 0) + 1; n++; });
    return { n, out };
  }
  /* ---------------- Görev kapanışında kategori bazlı kontrol listesi ----------------
     Görev onaylanırken veya hakediş girilirken zorunlu maddeler + harici fotoğraf/doküman bağlantısı */
  const CHECKLIST = {
    Elektrik: ['Pano ve sigorta etiketleri kontrol edildi', 'Topraklama / kaçak akım testi yapıldı', 'Aydınlatma ve prizler çalışır durumda'],
    Mekanik: ['Cihaz çalışma testi yapıldı', 'Sızıntı / kaçak kontrolü yapıldı', 'Bakım etiketi ve filtre durumu güncellendi'],
    'İnşaat': ['Malzeme ve işçilik kalitesi kontrol edildi', 'Çalışma alanı temizlenip teslim edildi', 'Önce / sonra fotoğrafları çekildi'],
    'Güvenlik': ['Alarm ve kamera sistemi test edildi', 'Kilit / kepenk mekanizması kontrol edildi', 'Güvenlik birimine bilgi verildi'],
    'Kilit': ['Kilit / kepenk mekanizması test edildi', 'Yedek anahtarlar teslim edildi', 'Güvenlik birimine bilgi verildi'],
    'Mobilya': ['Ölçü ve montaj kontrol edildi', 'Hasarlı parça değiştirildi', 'Önce / sonra fotoğrafları çekildi'],
  };
  const COMMON_CHECK = ['İş yerinde kontrol edildi ve tamamlandı', 'Şube / birim yetkilisi işi teslim aldı'];
  const checkItems = (g) => { const k = Object.keys(CHECKLIST).find((x) => UI.norm(String(g.kategori || '')).includes(UI.norm(x))); return COMMON_CHECK.concat(k ? CHECKLIST[k] : ['Fotoğraf / doküman ile belgelendi']); };
  function checklistDialog(no, amac, next, { firmaNotu, ust = '' } = {}) {
    const g = DB.get('gorevler', no); if (!g) return;
    const items = checkItems(g); const prev = g.kontrol || {};
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok disabled>${icon('check', 'sm')}Kontrolü Kaydet ve Devam Et</button>`;
    const m = modal({ title: `Kapanış Kontrol Listesi · ${esc(g.kategori || 'Genel')}`, icon: 'clipboard', body: `<p class="muted" style="margin-top:0">${esc(g.gorevNo)} · ${esc(g.konu)}. ${esc(amac)} için tüm maddeleri işaretleyin.</p>${ust}
      <div class="checklist-form">${items.map((x, i) => `<label class="check"><input type="checkbox" data-ci="${i}" ${(prev.maddeler || []).includes(x) ? 'checked' : ''}> ${esc(x)} <span class="req">*</span></label>`).join('')}</div>
      <div class="field" style="margin-top:12px"><label for="ck_link">Fotoğraf / doküman bağlantısı (SharePoint, Drive vb.)</label><input class="input" id="ck_link" type="url" placeholder="https://…" value="${esc(prev.link || '')}"><small class="muted">İsteğe bağlı; yalnızca https:// ile başlayan bağlantılar kabul edilir.</small></div>${firmaNotu ? `<div class="field" style="margin-top:12px"><label for="ck_fn">Firmaya not (isteğe bağlı)</label><textarea class="textarea" id="ck_fn" maxlength="${DOSYA.METIN}" placeholder="Örn. Elinize sağlık, iş uygun bulundu."></textarea><small class="muted">Firma onayla birlikte bu notu da görür. Kontrol listesi ve bağlantı firmaya gösterilmez.</small></div>` : ''}`, foot });
    const ok = foot.querySelector('[data-ok]');
    const sync = () => { ok.disabled = [...m.el.querySelectorAll('[data-ci]')].some((c) => !c.checked); };
    m.el.addEventListener('change', sync); sync();
    ok.onclick = () => {
      const link = m.el.querySelector('#ck_link').value.trim();
      if (link && !/^https:\/\/\S+$/i.test(link)) { m.el.querySelector('#ck_link').classList.add('invalid'); toast('Bağlantı https:// ile başlamalı', { type: 'error' }); return; }
      DB.update('gorevler', no, { kontrol: { maddeler: items.slice(), link, tarih: TODAY, kim: ME.ad } });
      const fn = m.el.querySelector('#ck_fn'); const not = fn ? fn.value.trim() : ''; m.close(); next && next(not);
    };
  }
  const hakedisDialog = (no, onDone) => HAKEDISKURUM.pencere(no, onDone);
  function firmaDialog(r, onDone) { if (r && window.KILIT) return KILIT.sar('firmalar', r.id, r.ad, () => firmaDialog0(r, onDone)); return firmaDialog0(r, onDone); }
  function firmaDialog0(r, onDone) {
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `${r ? `<button class="btn" data-t>${r.aktif === 'Pasif' ? 'Aktifleştir' : 'Pasifleştir'}</button><span class="grow"></span>` : ''}<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>Kaydet</button>`;
    const v = r || { ad: '', kategori: 'Genel Bakım-Onarım', yetkili: '', telefon: '', eposta: '', aciklama: '' };
    const m = modal({ title: r ? 'Firmayı düzenle' : 'Yeni firma', icon: 'truck', body: `<div class="form-grid">${[['ad', 'Firma adı', true], ['kategori', 'Kategori'], ['yetkili', 'Yetkili'], ['telefon', 'Telefon'], ['eposta', 'E-posta'], ['aciklama', 'Açıklama']].map(([k, l, req]) => `<div class="field ${k === 'aciklama' ? 'span-2' : ''}"><label for="f_${k}">${l}${req ? ' <span class="req">*</span>' : ''}</label><input class="input" id="f_${k}" value="${esc(v[k] || '')}"></div>`).join('')}<div class="field span-2"><span class="label">Firma ekranı erişimi</span><div class="seg ${YETKI.isAdmin() ? '' : 'disabled'}" ${YETKI.isAdmin() ? '' : 'inert'}><label><input type="radio" name="f_dis" value="Kapalı" ${v.disErisim === 'Açık' ? '' : 'checked'}><span>Kapalı</span></label><label><input type="radio" name="f_dis" value="Açık" ${v.disErisim === 'Açık' ? 'checked' : ''}><span>Açık</span></label></div><small class="muted">Açık olduğunda firma yalnızca kendisine atanmış görevleri görür; hakediş kalemlerini girer, not ve dosya ekleyip onaya gönderir. Değerlendirme, yorum ve iç notlar gösterilmez.${YETKI.isAdmin() ? '' : ' Bu ayarı yalnızca yönetici değiştirebilir.'}</small>${r && FIRMADONUS.kullaniciVar() ? `<button type="button" class="btn btn-sm" data-fk style="margin-top:8px">${icon('users', 'sm')}Firma Kullanıcıları</button>` : ''}</div></div>`, foot });
    const done = () => { m.close(); onDone ? onDone() : APP.rerender(); }; const fk = m.el.querySelector('[data-fk]'); if (fk) fk.onclick = () => { m.close(); FIRMADONUS.kullanicilar(r); };
    const tg = foot.querySelector('[data-t]'); if (tg) tg.onclick = () => { DB.update('firmalar', r.id, { aktif: r.aktif === 'Pasif' ? 'Aktif' : 'Pasif' }); toast('Firma durumu güncellendi'); done(); };
    foot.querySelector('[data-ok]').onclick = () => {
      const val = (k) => m.el.querySelector(`#f_${k}`).value.trim(); const ad = val('ad');
      if (ad.length < 2) { m.el.querySelector('#f_ad').classList.add('invalid'); toast('Firma adı zorunludur', { type: 'error' }); return; }
      if (DB.firmalar.some((f) => f.ad.toLocaleLowerCase('tr-TR') === ad.toLocaleLowerCase('tr-TR') && (!r || f.id !== r.id))) { m.el.querySelector('#f_ad').classList.add('invalid'); toast('Bu adla bir firma zaten var', { type: 'error' }); return; }
      const rec = { ad, kategori: val('kategori'), yetkili: val('yetkili'), telefon: val('telefon'), eposta: val('eposta'), aciklama: val('aciklama'), disErisim: m.el.querySelector('[name=f_dis]:checked').value };
      if (r) {
        if (r.ad !== ad) { DB.gorevler.filter((g) => (g.firmaId ? String(g.firmaId) === String(r.id) : g.firma === r.ad)).forEach((g) => DB.update('gorevler', g.gorevNo, { firma: ad })); DB.isEmirleri.filter((x) => x.firma === r.ad).forEach((x) => DB.update('isEmirleri', x.isEmriNo, { firma: ad })); }
        DB.update('firmalar', r.id, rec); toast('Firma güncellendi');
      } else { DB.add('firmalar', { id: DB.nextFirmaId(), aktif: 'Aktif', ...rec }); toast(`<b>${esc(ad)}</b> eklendi`); }
      done();
    };
  }
  const atamaBekliyor = (r) => r.durum === 'Açık' && !openTaskOf(r.isEmriNo);

  /* ---------------- Yeni tedarikçi (Satın Alma › Tedarikçi Listesi) ---------------- */
  const TED_KAT = ['İnşaat', 'Mobilya', 'Elektrik', 'Mekanik', 'Reklam/Tabela', 'Hizmet', 'Güvenlik/Sistem'];
  function tedarikciDialog(onDone) {
    if (!can('tedarikci')) { YETKI.deny('tedarikci'); return; }
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('plus', 'sm')}Tedarikçiyi Ekle</button>`;
    const m = modal({ title: 'Yeni Tedarikçi', icon: 'truck', wide: true, body: `<div class="form-grid">
      <div class="field span-2"><label for="td_ad">Tedarikçi unvanı <span class="req">*</span></label><input class="input" id="td_ad" placeholder="örn. Örnek Yapı Ltd. Şti."></div>
      <div class="field"><label for="td_kat">Kategori</label><select class="select" id="td_kat">${TED_KAT.map((k) => `<option>${esc(k)}</option>`).join('')}</select></div>
      <div class="field"><label for="td_vn">Vergi numarası</label><input class="input" id="td_vn" inputmode="numeric" maxlength="11"></div>
      <div class="field"><label for="td_il">İl</label><input class="input" id="td_il" list="td_ill"><datalist id="td_ill">${[...new Set(DB.LOC.map((x) => x.il))].map((x) => `<option value="${esc(x)}">`).join('')}</datalist></div>
      <div class="field"><label for="td_y">Yetkili</label><input class="input" id="td_y"></div>
      <div class="field"><label for="td_t">Telefon</label><input class="input" id="td_t" placeholder="0 5xx xxx xx xx"></div>
      <div class="field"><label for="td_e">E-posta</label><input class="input" id="td_e" type="email"></div>
    </div>`, foot });
    const q = (s) => m.el.querySelector(s);
    foot.querySelector('[data-ok]').onclick = () => {
      const ad = q('#td_ad').value.trim();
      if (ad.length < 2) { q('#td_ad').classList.add('invalid'); toast('Tedarikçi unvanı zorunludur', { type: 'error' }); return; }
      if (DB.tedarikciler.some((x) => UI.norm(x.ad) === UI.norm(ad))) { q('#td_ad').classList.add('invalid'); toast('Bu adla bir tedarikçi zaten var', { type: 'error' }); return; }
      const id = String(DB.tedarikciler.reduce((mx, x) => Math.max(mx, Number(x.id) || 0), 5000) + 7);
      DB.add('tedarikciler', { id, ad, kisa: ad.split(' ')[0], kategori: q('#td_kat').value, vergiNo: q('#td_vn').value.trim(), il: q('#td_il').value.trim(), yetkili: q('#td_y').value.trim(), telefon: q('#td_t').value.trim(), eposta: q('#td_e').value.trim(), puan: '', aktifIs: 0, ciro: 0, durum: 'Değerlendirmede', sonDegerlendirme: '' });
      m.close(); APP.undoToast(`<b>${esc(ad)}</b> tedarikçi listesine eklendi`); onDone && onDone();
    };
  }

  /* ---------------- Modül ağaçları ---------------- */
  const L = (id, label, cfg = {}) => ({ id, label, ...cfg });
  const G = (label, icon, items, desc) => ({ group: label, icon, items, desc });
  const gmView = (id, label, f, desc, kw) => L(id, label, { ds: 'gayrimenkuller', filter: f, modes: ['table', 'map'], map: mapGM, desc, kw });
  // İhtiyaç fazlası listeleri: satış durumu sütunu öne alınır
  const gmFazla = (id, label, f, desc, kw = '') => ({ ...gmView(id, label, (r) => !!r.ihtiyacFazlasi && f(r), desc, `ihtiyaç fazlası satış ${kw}`), cols: [COLS.gayrimenkuller[0], COLS.gayrimenkuller[1], C('ihtiyacFazlasiDurum', 'Satış Durumu', 'badge', { w: 150 })].concat(COLS.gayrimenkuller.slice(2)) });
  const daskAktif = (r) => r.durum !== 'Sona Erdi' && (!r.bitis || r.bitis >= TODAY);
  /* ---------------- İlan ve reklam beyannameleri ---------------- */
  const beyanNo = (yil, kod, tur) => `BYN-${yil}-${kod}-${tur === 'Bankamatik' ? 'B' : 'S'}`;
  const reklamAlan = (s, tur) => (tur === 'Bankamatik' ? 2.4 : Math.round(sumBy(s.reklamlar || [], (x) => Number(x.beyan) || 0) * 100) / 100);
  const bankamatikliBina = () => new Set(DB.gayrimenkuller.filter((g) => g.atmLokasyonNo).map((g) => g.binaId));
  // Bu yıl beyanı verilmemiş şubeler ve bankamatikler
  function beyanEksik() {
    const var0 = new Set(DB.beyanlar.filter((b) => Number(b.yil) === DB.Y).map((b) => `${b.subeKod}|${b.tur}`)); const bm = bankamatikliBina(); const out = [];
    DB.subeler.filter((s) => s.tip === 'ŞUBE' && s.aktif).forEach((s) => ['Şube', 'Bankamatik'].forEach((tur) => {
      if (tur === 'Bankamatik' && !bm.has(s.binaId)) return; if (var0.has(`${s.kod}|${tur}`)) return;
      const son = DB.grup('beyanlar', 'subeKod', s.kod).filter((b) => b.tur === tur).reduce((m, b) => Math.max(m, Number(b.yil) || 0), 0);
      out.push({ satir: `${s.kod}-${tur}`, kod: s.kod, ad: s.ad, tur, il: s.il, ilce: s.ilce, alan: reklamAlan(s, tur), sonBeyan: son || '', sorumluMimar: s.sorumluMimar });
    }));
    return out;
  }
  const BEYAN_EKSIK_COLS = [C('kod', 'Şube Kodu', 'link'), C('ad', 'Şube Adı', 'strong', { w: 190 }), C('tur', 'Beyan Türü'), C('il', 'İl'), C('ilce', 'İlçe'), C('alan', 'Reklam Alanı (m²)', 'num', { sum: true }), C('sonBeyan', 'Son Beyan Yılı', 'int', { render: (r) => (r.sonBeyan ? esc(r.sonBeyan) : '<span class="muted">Hiç Verilmemiş</span>') }), C('sorumluMimar', 'Sorumlu Mimar', 'person')];
  const beyanYeni = (s, tur, yil, ek = {}) => ({ id: beyanNo(yil, s.kod, tur), yil, tur, subeKod: s.kod, subeAdi: s.ad, il: s.il, ilce: s.ilce, belediye: `${DB.trTitle(s.ilce || s.il)} Belediyesi`, alan: reklamAlan(s, tur), tutar: 0, beyanTarihi: TODAY, odemeTarihi: '', durum: 'Ödeme Bekliyor', aciklama: '', ...ek });
  function beyanToplu(sel, done) {
    if (!can('gayrimenkul')) { YETKI.deny('gayrimenkul'); return; }
    let n = 0; sel.forEach((r) => { const s = DB.get('subeler', r.kod); if (!s || DB.get('beyanlar', beyanNo(DB.Y, s.kod, r.tur))) return; DB.add('beyanlar', beyanYeni(s, r.tur, DB.Y)); n++; });
    if (n) APP.undoToast(`${n} beyanname kaydı oluşturuldu; tutarları İlan ve Reklam Beyannameleri listesinden girebilirsiniz`); else toast('Seçilenlerin beyannamesi zaten var', { type: 'warn' });
    done(); APP.refreshNav();
  }
  function beyanDialog(r0, onDone) {
    if (!can('gayrimenkul')) { YETKI.deny('gayrimenkul'); return; }
    const r = r0 || {}; const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('save', 'sm')}Kaydet</button>`;
    const m = modal({ title: r0 ? 'Beyannameyi Düzenle' : 'Yeni İlan ve Reklam Beyannamesi', icon: 'wallet', wide: true, body: `<div class="form-grid">
      <div class="field span-2"><label for="by_s">Şube <span class="req">*</span></label>${r0 ? `<input class="input" id="by_s" value="${esc(r.subeKod)} · ${esc(r.subeAdi)}" disabled>` : '<input class="input" id="by_s" placeholder="Şube adı veya kodu">'}</div>
      <div class="field"><label for="by_t">Beyan Türü</label><select class="select" id="by_t" ${r0 ? 'disabled' : ''}>${['Şube', 'Bankamatik'].map((x) => `<option ${x === r.tur ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      <div class="field"><label for="by_y">Yıl</label><input class="input" type="number" id="by_y" min="2000" max="${DB.Y + 1}" value="${esc(r.yil || DB.Y)}" ${r0 ? 'disabled' : ''}></div>
      <div class="field"><label for="by_d">Beyan Tarihi <span class="req">*</span></label><input class="input" type="date" id="by_d" value="${esc(r.beyanTarihi || TODAY)}"></div>
      <div class="field"><label for="by_a">Reklam Alanı (m²)</label><input class="input" type="number" step="0.01" min="0" id="by_a" value="${esc(r.alan == null ? '' : r.alan)}" placeholder="Boş bırakılırsa tabelalardan hesaplanır"></div>
      <div class="field"><label for="by_u">Vergi Tutarı (₺)</label><input class="input" type="number" step="0.01" min="0" id="by_u" value="${esc(r.tutar == null ? '' : r.tutar)}"></div>
      <div class="field"><label for="by_o">Ödeme Tarihi <small class="muted">(girilirse Ödendi olur)</small></label><input class="input" type="date" id="by_o" value="${esc(r.odemeTarihi || '')}"></div>
      <div class="field span-2"><label for="by_n">Açıklama</label><textarea class="textarea" id="by_n">${esc(r.aciklama || '')}</textarea></div></div>`, foot });
    const q = (x) => m.el.querySelector(x);
    const cb = r0 ? null : UI.combo(q('#by_s'), DB.subeler.filter((s) => s.tip === 'ŞUBE').map((s) => ({ value: `${s.kod} · ${s.ad}`, label: `${s.kod} · ${s.ad}` })));
    foot.querySelector('[data-ok]').onclick = () => {
      const typed = q('#by_s').value.trim(); const s = r0 ? DB.get('subeler', r.subeKod) || { kod: r.subeKod, ad: r.subeAdi } : DB.get('subeler', String((cb && cb.value()) || typed).split(' · ')[0]) || DB.subeler.find((x) => x.ad === typed);
      if (!s) { q('#by_s').classList.add('invalid'); toast('Listeden bir şube seçin', { type: 'error' }); return; }
      const yil = Number(q('#by_y').value); if (!r0 && !(yil >= 2000 && yil <= DB.Y + 1)) { q('#by_y').classList.add('invalid'); toast('Geçerli bir yıl girin', { type: 'error' }); return; }
      if (!q('#by_d').value) { q('#by_d').classList.add('invalid'); toast('Beyan tarihini girin', { type: 'error' }); return; }
      const tur = q('#by_t').value; const odeme = q('#by_o').value; const al = q('#by_a').value;
      const p = { beyanTarihi: q('#by_d').value, alan: al === '' ? reklamAlan(s, r.tur || tur) : Math.max(0, Number(al) || 0), tutar: Math.max(0, Number(q('#by_u').value) || 0), odemeTarihi: odeme, durum: odeme ? 'Ödendi' : 'Ödeme Bekliyor', aciklama: q('#by_n').value.trim() };
      if (r0) { DB.update('beyanlar', r.id, p); APP.undoToast('Beyanname güncellendi'); }
      else { if (DB.get('beyanlar', beyanNo(yil, s.kod, tur))) { toast(`${esc(s.ad)} için ${yil} yılı ${tur.toLocaleLowerCase('tr-TR')} beyannamesi zaten var`, { type: 'error', ms: 6000 }); return; } DB.add('beyanlar', beyanYeni(s, tur, yil, p)); APP.undoToast(`<b>${esc(s.ad)}</b> ${yil} beyannamesi eklendi`); }
      m.close(); onDone && onDone();
    };
  }
  const projeRows = (f) => () => DB.projeler.filter(f);
  const mine = (v) => v === ME.ad;
  // Taslaklar "Oluşturduğum Talepler" listesinin en üstünde Taslak durumuyla görünür; tıklayınca sihirbazda kaldığı adımdan açılır
  const draftForms = () => DB.LS.get('drafts', []).map((d) => ({ talNo: d.id, tarih: d.updated, durum: 'Taslak', phase: 'Taslak', konu: d.konu || '(Konu girilmedi)', talepEden: ME.ad, talepEdenBirim: ME.birim, uzman: '', siparisNo: '', toplam: (d.kalemler || []).reduce((t, k) => t + (Number(k.tutar) || 0), 0), kalemler: [], _draft: true }));

  const MODULES = [
    {
      id: 'insaat', label: 'İnşaat Yönetimi', icon: 'crane', desc: 'Projeler, faturalar ve inşaat raporları', tree: [
        G('Projeler', 'crane', [
          L('aksiyon-bekleyen-projelerim', 'Aksiyon Bekleyen Projelerim', { ds: 'projeler', filter: (r) => mine(r.mimar) && ['Devam Ediyor', 'Proje Tanımlandı', 'Beklemede'].includes(r.statu), modes: ['table', 'board', 'gantt'], board: boardProje, gantt: ganttProje, kw: 'benim projelerim mimar zaman çizelgesi gantt' }),
          L('devam-eden-projeler', 'Devam Eden Projeler', { ds: 'projeler', filter: (r) => r.statu === 'Devam Ediyor', chips: { key: 'tur' }, modes: ['table', 'gantt'], gantt: ganttProje }),
          L('tamamlanan-projeler', 'Tamamlanan Projeler', { ds: 'projeler', filter: (r) => r.statu === 'Proje Tamamlandı', chips: { key: 'tur' } }),
          L('tum-projeler', 'Tüm Projeler', { ds: 'projeler', chips: { key: 'statu' }, modes: ['table', 'board', 'gantt'], board: boardProje, gantt: ganttProje }),
          L('proje-tarihleri', 'Proje Tarihleri', { ds: 'projeler', filter: (r) => r.statu !== 'Proje İptal' && (['Devam Ediyor', 'Proje Tanımlandı', 'Beklemede'].includes(r.statu) || (r.hedefBitis && r.hedefBitis >= DB.iso(DB.TODAY))), chips: { key: 'statu' }, modes: ['gantt', 'table'], gantt: ganttProje, kw: 'takvim etap hedef bitiş geçici kabul zaman çizelgesi gantt timeline sürükle', cols: [C('kod', 'Proje Kodu', 'link'), C('ad', 'Proje Adı', 'strong', { w: 280 }), C('statu', 'Statü', 'badge'), C('baslangic', 'Başlangıç', 'date'), C('etapTarihi', 'Etap Tarihi', 'date'), C('hedefBitis', 'Hedef Bitiş', 'date'), C('sonStatu', 'Son Statü', 'date'), C('hizmeteBaslama', 'Hizmete Başlama', 'date'), C('gecici', 'Geçici Kabul', 'date'), C('sure', 'Süre (gün)', 'int', { value: (r) => daysBetween(r.baslangic, r.sonStatu) })] }),
          L('tadilat-programi', 'Haftalık Tadilat Programı', { href: '#/tadilat-programi', isNew: true, kw: 'haftalık program pazartesi eklenen değişen tarih tadilat mail' }),
        ]),
        G('Faturalar', 'receipt', [
          L('aksiyon-bekleyen-faturalarim', 'Aksiyon Bekleyen Faturalarım', { kw: 'onay ödeme kontrol', ds: 'faturalar', filter: (r) => !!faCan(r), desc: 'Kontrolünüzü veya onayınızı bekleyen faturalar: bilgileri kontrol edin, gönderilecek yeri seçip gönderin.', bulk: [faBulk('Gönder', 'send')] }),
          L('onayimdaki-faturalar', 'Onayımı Bekleyen Faturalar', { kw: 'müdür yardımcısı onay fatura', ds: 'faturalar', filter: (r) => r.durum === FA_S.my && faCan(r) === 'my', desc: '3. adım: müdür yardımcısı kontrol edip onaylar; onaylanan fatura ödemeler servisine gider.', emptyText: 'Onayınızı bekleyen fatura yok.', bulk: [faBulk('Onayla ve Ödemeye Gönder', 'check')] }),
          L('tum-faturalar', 'Tüm Faturalar', { ds: 'faturalar', chips: { key: 'durum' }, create: 'fatura' }),
        ]),
        G('İnşaat Raporları', 'chart', [
          L('butce-raporu', 'Bütçe Raporu', { report: 'butce' }),
          L('proje-durum-raporu', 'Proje Durum Raporu', { report: 'projeDurum' }),
          L('performans', 'Performans ve İş Yükü', { href: '#/performans', yonetici: true, isNew: true, kw: 'performans iş yükü m2 tadilat çalışan kapasite doluluk takip yönetici' }),
          L('gayrimenkul-kullanim', 'Gayrimenkul Kullanım Bilgileri', { report: 'gmKullanim' }),
          L('fatura-gider-raporu', 'Fatura Gider Raporu', { report: 'faturaGider' }),
        ]),
      ],
    },
    {
      id: 'emlak', label: 'Emlak Yönetimi', icon: 'building', desc: 'Bina, şube ve gayrimenkul kartları', tree: [
        L('bina-kartlari', 'Bina Kartları', { ds: 'binalar', modes: ['table', 'map'], map: mapBina, chips: { key: 'mulkiyet' }, kw: 'bina kart iskan yangın' }),
        L('sube-kartlari', 'Şube Kartları', { ds: 'subeler', modes: ['table', 'map'], map: mapSube, chips: { key: 'tip' }, kw: 'şube birim bölge erişilebilirlik engelli konsept' }),
        gmView('tum-gayrimenkuller', 'Tüm Gayrimenkuller', null),
        gmView('aday-gayrimenkuller', 'Aday Gayrimenkuller', (r) => r.kategori === 'Aday', 'Değerlendirme aşamasındaki, henüz edinilmemiş taşınmazlar', 'aday taşınmaz yeni yer'),
        G('Mülk Gayrimenkuller', 'shield', [
          gmView('mulk-hizmet', 'Mülk Hizmet Binaları', (r) => r.kategori === 'Mülk' && r.tur === 'Hizmet Binası', '', 'banka malı mülk'),
          gmView('mulk-lojman', 'Mülk Lojmanlar', (r) => r.kategori === 'Mülk' && r.tur === 'Lojman', '', 'banka malı lojman gayrimenkul'),
          gmView('mulk-diger', 'Diğer Mülkler', (r) => r.kategori === 'Mülk' && r.tur === 'Diğer', '', 'banka malı mülk'),
        ], 'Bankanın sahip olduğu taşınmazlar'),
        G('İhtiyaç Fazlası', 'store', [
          gmFazla('ihtiyac-fazlasi', 'İhtiyaç Fazlası (Tümü)', () => true, 'Satış veya değerlendirme sürecindeki tüm ihtiyaç fazlası taşınmazlar'),
          gmFazla('satis-listesinde', 'Satış Listesinde', (r) => r.ihtiyacFazlasiDurum === 'Satılabilir', 'Satılabilir durumdaki, satış listesinde bekleyen taşınmazlar', 'satılık satılabilir'),
          gmFazla('satisi-devam-eden', 'Satışı Devam Edenler', (r) => r.ihtiyacFazlasiDurum === 'Satış Sürecinde', 'Satış işlemleri süren taşınmazlar', 'satış sürecinde ihale'),
          gmFazla('satilanlar', 'Satılanlar', (r) => r.ihtiyacFazlasiDurum === 'Satıldı', 'Satışı tamamlanan taşınmazlar', 'satıldı satılan'),
        ], 'Kullanılmayan, satışı değerlendirilen banka malı taşınmazlar'),
        G('Kiralık Gayrimenkuller', 'key', [
          gmView('kiralik-hizmet', 'Kiralık Hizmet Binaları', (r) => r.kategori === 'Kiralık' && r.tur === 'Hizmet Binası', '', 'kira'),
          gmView('kiralik-lojman', 'Kiralık Lojmanlar', (r) => r.kategori === 'Kiralık' && r.tur === 'Lojman', '', 'kira lojman gayrimenkul'),
          gmView('kiralik-diger', 'Diğer Kiralıklar', (r) => r.kategori === 'Kiralık' && r.tur === 'Diğer', '', 'kira'),
        ], 'Kira ile kullanılan taşınmazlar'),
        G('Arşiv Gayrimenkuller', 'archive', [
          gmView('arsiv-banka', 'Arşiv · Banka Malı', (r) => r.arsiv && r.mulkiyet === 'Banka Malı', '', 'arşivdeki mülk'),
          gmView('arsiv-kiralik', 'Arşiv · Kiralık', (r) => r.arsiv && r.mulkiyet === 'Kiralık', '', 'arşivdeki'),
          gmView('arsiv-tum', 'Arşivdeki Gayrimenkuller (Tümü)', (r) => r.arsiv, '', 'arşiv tüm'),
        ], 'Kullanımdan çıkmış taşınmazlar'),
        G('Vergi ve Beyannameler', 'wallet', [
          L('vergi-odemeleri', 'Emlak Vergisi Ödemeleri', { ds: 'vergi', chips: { key: 'durum' }, rowClass: (r) => (r.durum === 'Gecikmiş' ? 'overdue' : ''), kw: 'vergi ödeme çtv taksit ödemeler' }),
          L('beyannameler', 'İlan ve Reklam Beyannameleri', { ds: 'beyanlar', filter: (r) => Number(r.yil) >= DB.Y, chips: { key: 'durum' }, create: 'beyan', isNew: true, desc: `${DB.Y} yılı için belediyelere verilen ilan ve reklam vergisi beyannameleri`, kw: 'ödemeler vergi reklam tabela belediye ilan bankamatik' }),
          L('gecmis-beyannameler', 'Geçmiş İlan ve Reklam Beyannameleri', { ds: 'beyanlar', filter: (r) => Number(r.yil) < DB.Y, chips: { key: 'yil', options: [1, 2, 3].map((i) => ({ value: String(DB.Y - i), label: String(DB.Y - i) })) }, isNew: true, desc: 'Önceki yılların ilan ve reklam vergisi beyannameleri', kw: 'ödemeler vergi reklam tabela belediye ilan eski' }),
          L('beyani-olmayan', 'Beyanı Olmayan Şube / Bankamatikler', { ds: 'subeler', key: 'satir', rows: beyanEksik, chips: { key: 'tur' }, isNew: true, desc: `${DB.Y} yılı ilan ve reklam beyanı henüz verilmemiş şube ve bankamatikler. Satıra tıklayınca şube kartı açılır; seçip toplu beyanname kaydı oluşturabilirsiniz.`, emptyText: 'Tüm şube ve bankamatiklerin bu yılki beyannamesi verilmiş.', kw: 'ilan reklam beyanı olmayan eksik beyanname vergi ödemeler', cols: BEYAN_EKSIK_COLS, bulk: [{ label: 'Beyanname Kaydı Oluştur', icon: 'plus', fn: (sel, done) => beyanToplu(sel, done) }] }),
        ], 'Emlak vergisi taksitleri, ilan ve reklam beyannameleri'),
        G('DASK Sigortası', 'umbrella', [
          L('dask-policeler', 'Tüm DASK Poliçeleri', { ds: 'dask', chips: { key: 'durum' }, rowClass: (r) => (r.durum !== 'Aktif' ? 'overdue' : ''), kw: 'sigorta deprem poliçe' }),
          L('dask-aktif', 'Aktif DASK Poliçeleri', { ds: 'dask', filter: daskAktif, chips: { key: 'durum' }, desc: 'Süresi devam eden poliçeler (bitişi yaklaşanlar dahil)', kw: 'sigorta deprem poliçe geçerli' }),
          L('dask-pasif', 'Pasif DASK Poliçeleri', { ds: 'dask', filter: (r) => !daskAktif(r), desc: 'Süresi dolmuş poliçeler', emptyText: 'Süresi dolmuş poliçe yok.', kw: 'sigorta deprem poliçe süresi dolan sona eren' }),
          gmView('dask-olmayan', 'DASK Sigortası Olmayan Gayrimenkuller', (r) => r.mulkiyet === 'Banka Malı' && !r.arsiv && r.ihtiyacFazlasiDurum !== 'Satıldı' && !DB.grup('dask', 'gayrimenkulNo', r.no).some(daskAktif), 'Geçerli DASK poliçesi bulunmayan banka malı taşınmazlar', 'sigortasız poliçesiz deprem'),
        ], 'Zorunlu deprem sigortası poliçeleri'),
        G('Detay Bilgiler', 'layers', [
          L('gayrimenkul-bolumleri', 'Gayrimenkul Bölümleri', { ds: 'bolumler', chips: { key: 'durum' }, kw: 'kat bölüm kullanımları alan m2' }),
          L('lokasyon-tarihleri', 'Lokasyon Açılış / Kapanış Tarihleri', { ds: 'lokasyon', chips: { key: 'durum' }, kw: 'şube açılış kapanış' }),
          L('sube-reklam', 'Şube Reklam Bilgileri', { ds: 'reklam', chips: { key: 'isikli' }, kw: 'reklam tabela totem tabelalar' }),
          L('sabit-kiymetler', 'Sabit Kıymetler', { ds: 'sabitKiymet', chips: { key: 'kategori' }, kw: 'demirbaş envanter amortisman sabit kıymet raporu' }),
          L('yangin-yonetmeligi', 'Yangın Yönetmeliği Değerlendirmesi', { ds: 'yangin', isNew: true, kw: 'yangın yönetmelik 2007 2026 uygun değil sprinkler kaçış', desc: 'Şube yangın envanteri 2007 ve 2026 yönetmeliklerine göre değerlendirilir. “Yangın Değerlendirme” Excel dosyası aynı başlıklarla içe aktarılabilir.', chips: { key: 'durum26', test: (r, v) => YANGIN.evaluate(r).i26 === v, options: [{ value: 'UYGUN', label: '2026 Uygun' }, { value: 'UYGUN DEĞİL', label: '2026 Uygun Değil' }, { value: 'VERİ BEKLENİYOR', label: 'Veri Bekleniyor' }] } }),
        ], 'Bölüm, lokasyon, reklam, demirbaş ve yangın bilgileri'),
        G('Gayrimenkul Raporları', 'chart', [
          L('banka-mali-raporu', 'Banka Malı Gayrimenkul Raporu', { report: 'gmBanka', isNew: true, kw: 'mülk rapor' }),
          L('kiralik-raporu', 'Kiralık Gayrimenkul Raporu', { report: 'gmKiralik', isNew: true, kw: 'kira gideri rapor malik' }),
          L('gayrimenkul-raporlari', 'Gayrimenkul Genel Raporu', { report: 'gmGenel', kw: 'raporları' }),
          L('dagilim-raporu', 'Gayrimenkul Dağılım Raporu', { report: 'dagilim', kw: 'illere göre dağılım' }),
          L('ozet-raporu', 'Gayrimenkul Özet Raporu', { report: 'ozet' }),
          L('bina-sube-kullanim', 'Bina ve Şube Bazlı Kullanım Alanı', { report: 'binaSube', kw: 'doluluk m2 alanları' }),
        ]),
      ],
    },
    {
      id: 'talep', label: 'Talep Yönetimi', icon: 'wrench', desc: 'Arıza talepleri, iş emirleri ve görevler', tree: [
        G('Talepler', 'inbox', [
          L('hizmet-binasi-talepleri', 'Hizmet Binası Talepleri', { ds: 'talepler', filter: (r) => mine(r.talepEden) && r.tip !== 'Bankamatik', chips: { key: 'durum' }, create: 'talep', kw: 'arıza bina yeni talep aç', desc: 'Açtığınız hizmet binası talepleri; “Yeni talep” ile yeni talep açılır.' }),
          L('acik-taleplerim', 'Açık Taleplerim', { ds: 'talepler', filter: (r) => mine(r.talepEden) && r.durum === 'Açık', create: 'talep', kw: 'arıza' }),
          L('kapali-taleplerim', 'Kapalı / İptal Taleplerim', { ds: 'talepler', filter: (r) => mine(r.talepEden) && r.durum !== 'Açık' }),
          L('tum-hizmet-binasi-talepleri', 'Tüm Hizmet Binası Talepleri', { ds: 'talepler', filter: (r) => r.tip !== 'Bankamatik', chips: { key: 'durum' }, kw: 'tüm talepler arıza bina' }),
          L('tum-acik-talepler', 'Tüm Açık Talepler', { ds: 'talepler', filter: (r) => r.durum === 'Açık', chips: { key: 'oncelik' } }),
          L('tum-kapali-iptal', 'Tüm Kapalı / İptal Talepler', { ds: 'talepler', filter: (r) => r.durum !== 'Açık' }),
        ], 'Şubelerden gelen arıza ve hizmet talepleri'),
        G('İş Emirleri', 'send', [
          L('acik-is-emirlerim', 'Açık İş Emirlerim', { ds: 'isEmirleri', filter: (r) => mine(r.isEmriSahibi) && r.durum === 'Açık', desc: 'Üzerinizdeki açık iş emirleri. Görev ataması bekleyenler için “Görev Ataması Bekleyen” görünümünü seçin; satıra tıklayıp firmaya görev atayın veya seçip otomatik dağıtın.', kw: 'firma ata görev ataması bekleyen dağıt hakediş', bulk: [{ label: 'En boş firmalara otomatik dağıt', icon: 'zap', fn: (sel, done) => { const r = autoAssign(sel.filter((x) => canAssign(x) && atamaBekliyor(x))); toast(r.n ? `${r.n} görev atandı: ${Object.entries(r.out).map(([f, n]) => `${esc(f)} ${n}`).join(', ')}` : 'Seçilenler arasında görev ataması bekleyen iş emri yok', r.n ? {} : { type: 'warn' }); done(); APP.refreshNav(); } }] }),
          L('kapali-is-emirlerim', 'Kapalı / İptal İş Emirlerim', { ds: 'isEmirleri', filter: (r) => mine(r.isEmriSahibi) && r.durum !== 'Açık' }),
          L('yonlendirdigim', 'Yönlendirdiğim İş Emirlerim', { ds: 'isEmirleri', filter: (r) => mine(r.yonlendiren) }),
          L('tum-acik-is-emirleri', 'Tüm Açık İş Emirleri', { ds: 'isEmirleri', filter: (r) => r.durum === 'Açık' }),
          L('tum-kapali-is-emirleri', 'Tüm Kapalı / İptal İş Emirleri', { ds: 'isEmirleri', filter: (r) => r.durum !== 'Açık' }),
        ], 'Talepten firmaya yönlendirilen işler'),
        G('Görevler', 'clipboard', [
          L('aksiyon-bekleyen-gorevlerim', 'Aksiyon Bekleyen Görevlerim', { ds: 'gorevler', filter: (r) => mine(r.isEmriSahibi) && ['Açık', 'Görev Onayda'].includes(r.statu), modes: ['table', 'board'], board: boardGorev, rowClass: (r) => (sla(r)?.late && sla(r)?.open ? 'overdue' : ''), sort: { key: 'hedef', dir: 'asc' }, kw: 'iş listem yapılacak sla geciken onay' }),
          L('acik-gorevlerim', 'Açık Görevlerim', { ds: 'gorevler', filter: (r) => mine(r.isEmriSahibi) && r.statu === 'Açık', rowClass: (r) => (sla(r)?.late ? 'overdue' : '') }),
          L('kapali-gorevlerim', 'Kapalı / İptal Görevlerim', { ds: 'gorevler', filter: (r) => mine(r.isEmriSahibi) && ['Kapalı', 'İptal', 'Faturalandı'].includes(r.statu) }),
          L('faturalanmis-gorevler', 'Faturalanmış Görevler', { ds: 'gorevler', filter: (r) => r.statu === 'Faturalandı', kw: 'hakediş' }),
          L('aksiyon-bekleyen-gorevler', 'Aksiyon Bekleyen Görevler', { ds: 'gorevler', filter: (r) => ['Açık', 'Görev Onayda'].includes(r.statu), chips: { key: 'statu' }, modes: ['table', 'board'], board: boardGorev, rowClass: (r) => (sla(r)?.late && sla(r)?.open ? 'overdue' : ''), sort: { key: 'hedef', dir: 'asc' }, kw: 'onay bekleyen igyb geciken sla' }),
          L('firma-onayi-bekleyen', 'Firma Onayı Bekleyenler', { ds: 'gorevler', filter: (r) => FIRMADONUS.bekliyor(r), sort: { key: 'hedef', dir: 'asc' }, desc: 'Firmanın tamamladığını bildirdiği, incelemenizi ve onayınızı bekleyen görevler.', kw: 'firma dönüşü taşeron yüklenici onay düzeltme' }),
          L('acik-gorevler', 'Açık Görevler', { ds: 'gorevler', filter: (r) => r.statu === 'Açık', modes: ['table', 'board'], board: boardGorev, rowClass: (r) => (sla(r)?.late ? 'overdue' : ''), kw: 'tüm görevler geciken' }),
          L('kapali-gorevler', 'Kapalı / İptal Görevler', { ds: 'gorevler', filter: (r) => ['Kapalı', 'İptal', 'Faturalandı'].includes(r.statu), chips: { key: 'statu' } }),
        ], 'Firmalara atanan saha görevleri'),
        G('Tanımlar ve Raporlar', 'chart', [
          L('firmalar', 'Firmalar ve İş Yükü', { ds: 'firmalar', create: 'firma', sort: { key: 'yuk', dir: 'asc' }, desc: 'Görev atanabilen firmalar; hakedişi girilmemiş işlerine göre renklendirilir (yeşil boş, turuncu orta, kırmızı yoğun).', kw: 'firma taşeron yüklenici hakediş yük A B C' }),
          L('birim-fiyatlar', 'Birim Fiyat Listesi', { ds: 'birimFiyatlar', create: 'birimfiyat', chips: { key: 'kategori' }, sort: { key: 'kod', dir: 'asc' }, isNew: true, desc: 'Hakediş tablosunda hazır kalem olarak seçilen işler ve KDV hariç birim fiyatları. Firma bu fiyatları değiştiremez.', kw: 'hakediş hazır kalem poz fiyat listesi metraj birim fiyat tarife' }),
          L('talep-analizi', 'Talep ve Süre Analizi', { report: 'talep', kw: 'rapor süre gecikme' }),
        ]),
      ],
    },
    {
      id: 'satinalma', label: 'Satın Alma (Kibele)', icon: 'cart', desc: 'Satın alma formları ve tedarikçiler', tree: [
        L('yeni', 'Yeni Form Oluştur', { href: '#/sa/yeni', icon: 'plus', kw: 'yeni talep form oluştur' }),
        G('Bana Ait Formlar', 'user', [
          L('onayimda', 'Onayımı Bekleyen Formlar', { yonetici: true, kw: 'onayımda onay', ds: 'satinAlma', filter: (r) => r.phase === 'Onay' && mine(r.onayci), desc: 'Onayınızı bekleyen satın alma formları', cols: COLS.satinAlma.map((c) => (c.key === 'talepEdenBirim' ? { ...c, hidden: false } : c)) }),
          L('olusturdugum', 'Oluşturduğum Talepler', { ds: 'satinAlma', rows: () => draftForms().concat(DB.satinAlma.filter((r) => mine(r.talepEden))), key: 'talNo', kw: 'taslak taslaklarım', chips: { key: 'phase', options: DB.SA_PHASES.map((p) => ({ value: p, label: p })) }, modes: ['table', 'board'], board: boardSA, cols: COLS.satinAlma.map((c) => (c.key === 'talepEden' ? { ...c, hidden: true } : c.key === 'talepEdenBirim' ? { ...c, hidden: false } : c)) }),
          L('arsivim', 'Arşivlenen Formlarım', { kw: 'arşivim tamamlanan iptal', ds: 'satinAlma', filter: (r) => mine(r.talepEden) && ['Tamamlandı', 'İptal'].includes(r.phase) || (mine(r.talepEden) && r.durum === 'Doğrudan Alım Yetkisi Onaylandı' && daysBetween(r.tarih, TODAY) > 30) }),
        ], 'Oluşturduğunuz veya onayınızdaki formlar'),
        G('Bölüm ve Kurum', 'users', [
          L('bolumumun', 'Bölümümün Talepleri', { ds: 'satinAlma', filter: (r) => r.talepEdenBirim === ME.birim, chips: { key: 'phase', options: DB.SA_PHASES.map((p) => ({ value: p, label: p })) }, modes: ['table', 'board'], board: boardSA }),
          L('tum-talepler', 'Tüm Satın Alma Talepleri', { ds: 'satinAlma', chips: { key: 'phase', options: DB.SA_PHASES.map((p) => ({ value: p, label: p })) }, modes: ['board', 'table'], board: boardSA }),
        ]),
        G('Tedarikçi ve Raporlar', 'truck', [
          L('tedarikciler', 'Tedarikçi Listesi', { ds: 'tedarikciler', chips: { key: 'kategori' }, create: 'tedarikci', kw: 'firma tedarikçi puan yeni tedarikçi ekle' }),
          L('satinalma-raporu', 'Satın Alma Raporu', { report: 'satinAlma' }),
        ]),
      ],
    },
  ];
  // düz indeks
  const LEAVES = [];
  MODULES.forEach((m) => m.tree.forEach((n) => { if (n.group) n.items.forEach((x) => LEAVES.push({ mod: m, leaf: x, group: n.group })); else LEAVES.push({ mod: m, leaf: n, group: null }); }));
  // Kaldırılan sayfalar (ör. ana sayfaya sabitlenmiş eski tablo) yerine geçen sayfayla bulunur
  const findLeaf = (mid, lid) => { const f = LEAVES.find((x) => x.mod.id === mid && x.leaf.id === lid); if (f) return f; const al = window.APP && APP.OLD_LEAF && APP.OLD_LEAF[`${mid}/${lid}`]; if (!al) return undefined; const [m2, l2] = al.split('?')[0].split('/'); return LEAVES.find((x) => x.mod.id === m2 && x.leaf.id === l2); };

  /* ---------------- Kayıt açma ---------------- */
  const ROUTE = { yangin: (r) => `#/r/sube/${r.subeKod}?tab=yangin`, binalar: (r) => `#/r/bina/${r.id}`, subeler: (r) => `#/r/sube/${r.kod}`, gayrimenkuller: (r) => `#/r/gm/${r.no}`, projeler: (r) => `#/r/proje/${r.kod}`, gorevler: (r) => `#/r/gorev/${r.gorevNo}`, satinAlma: (r) => (r._draft ? `#/sa/yeni?d=${r.talNo}` : `#/r/sa/${r.talNo}`) };
  function openRecord(ds, r) { if (ROUTE[ds]) go(ROUTE[ds](r)); else recordDrawer(ds, r); }
  const linkTo = (ds, r, text) => (r ? `<a href="${ROUTE[ds] ? ROUTE[ds](r) : '#'}">${esc(text)}</a>` : esc(text));

  function recordDrawer(ds, r) {
    const cols = (COLS[ds] || []).filter((c) => !c.render || c.type);
    const title = { faturalar: `Fatura ${r.no}`, talepler: `Talep ${r.talepNo}`, isEmirleri: `İş Emri ${r.isEmriNo}`, dask: `DASK ${r.policeNo}`, vergi: 'Vergi Ödemesi', tedarikciler: r.ad, tasinmaz: 'Taşınmaz Girişi', reklam: 'Reklam Bilgisi', lokasyon: r.ad, bolumler: 'Gayrimenkul Bölümü', beyanlar: `Beyanname ${r.id}`, sabitKiymet: r.ad, birimFiyatlar: r.ad }[ds] || 'Kayıt';
    const kv = (COLS[ds] || []).map((c) => { let v; if (c.render) v = c.render(r); else if (c.type === 'badge') v = badge(c.value ? c.value(r) : r[c.key]); else { const raw = c.value ? c.value(r) : r[c.key]; v = esc(c.type === 'date' ? fmtDate(raw) : c.type === 'money' ? fmtMoney(raw) : c.type === 'num' ? fmtNum(raw, c.dec ?? 2) : raw == null ? '' : raw); } return `<div><span>${esc(c.label)}</span><span>${v || '<span class="muted">—</span>'}</span></div>`; }).join('');
    let related = '';
    const gm = r.gayrimenkulNo && DB.get('gayrimenkuller', r.gayrimenkulNo);
    if (gm) related += `<li><span class="li-ic">${icon('building', 'sm')}</span><div class="li-t">${linkTo('gayrimenkuller', gm, gm.binaAdi)}<small>Gayrimenkul ${esc(gm.no)}</small></div></li>`;
    if (ds === 'faturalar') { const p = DB.get('projeler', r.projeKod); if (p) related += `<li><span class="li-ic">${icon('crane', 'sm')}</span><div class="li-t">${linkTo('projeler', p, p.ad)}<small>Proje ${esc(p.kod)}</small></div></li>`; }
    if (ds === 'talepler' || ds === 'isEmirleri') { const g = DB.gorevler.find((x) => x.talepNo === r.talepNo); if (g) related += `<li><span class="li-ic">${icon('clipboard', 'sm')}</span><div class="li-t">${linkTo('gorevler', g, g.gorevNo)}<small>Görev · ${esc(g.statu)}</small></div></li>`; const s = DB.subeler.find((x) => x.ad === r.sube); if (s) related += `<li><span class="li-ic">${icon('store', 'sm')}</span><div class="li-t">${linkTo('subeler', s, s.ad)}<small>Şube kartı</small></div></li>`; }
    if (ds === 'reklam' || ds === 'lokasyon' || ds === 'beyanlar') { const s = DB.get('subeler', r.subeKod || r.kod); if (s) related += `<li><span class="li-ic">${icon('store', 'sm')}</span><div class="li-t">${linkTo('subeler', s, s.ad)}<small>Şube kartı</small></div></li>`; }
    if (ds === 'tedarikciler') { const gs = DB.gorevler.filter((g) => r.ad.startsWith(g.firma)); related += `<li><span class="li-ic">${icon('clipboard', 'sm')}</span><div class="li-t"><b>${gs.length}</b> görev<small>Ortalama puan: ${gs.filter((g) => g.puan).length ? fmtNum(sumBy(gs.filter((g) => g.puan), (g) => g.puan) / gs.filter((g) => g.puan).length, 1) : '—'}</small></div></li>`; }
    const body = `${ds === 'faturalar' ? faFlowHtml(r) : ''}<div class="kv one">${kv}</div>${related ? `<h4 style="margin:22px 0 8px">İlişkili kayıtlar</h4><div class="card"><ul class="list-plain">${related}</ul></div>` : ''}`;
    const foot = document.createElement('div'); foot.style.display = 'contents';
    let acts = '<button class="btn" data-close>Kapat</button>';
    if (ds === 'faturalar') acts = faActs(r);
    if (ds === 'talepler' && r.durum === 'Açık') acts = '<button class="btn" data-a="iptal">Talebi iptal et</button><button class="btn" data-a="kapat">Talebi kapat</button>';
    // İş emri sahibi firmaya görev atar
    const ie = ds === 'isEmirleri' ? r : ds === 'talepler' ? DB.isEmirleri.find((x) => x.talepNo === r.talepNo) : null;
    const open = ds === 'isEmirleri' ? r.durum === 'Açık' : ds === 'talepler' && r.durum === 'Açık';
    let atamaNot = '';
    if (open && ie) {
      const g0 = openTaskOf(ie.isEmriNo);
      if (canAssign(ie) && (!g0 || ['Açık', 'Görev Onayda'].includes(g0.statu))) acts += `<button class="btn btn-primary" data-a="ata">${icon('send', 'sm')}${g0 ? 'Firmayı değiştir' : 'Firmaya görev ata'}</button>`;
      else if (!canAssign(ie)) atamaNot = `<div class="notice" style="margin-top:14px">${icon('info', 'sm')}<span>İş emri <b>${esc(ie.isEmriSahibi)}</b> üzerinde. Firmaya görevi iş emri sahibi atar.</span></div>`;
    } else if (open && ds === 'talepler' && !ie) acts += `<button class="btn btn-primary" data-a="ustlen">${icon('send', 'sm')}İş emrini üstlen ve ata</button>`;
    if (ds === 'firmalar') acts = `<button class="btn" data-close>Kapat</button><button class="btn btn-primary" data-a="firma">${icon('edit', 'sm')}Düzenle</button>`;
    if (ds === 'birimFiyatlar') acts = `<button class="btn" data-close>Kapat</button><button class="btn btn-primary" data-a="bf-duz">${icon('edit', 'sm')}Düzenle</button>`;
    if (ds === 'beyanlar') acts = `<button class="btn" data-close>Kapat</button>${r.durum !== 'Ödendi' ? `<button class="btn btn-success" data-a="by-odendi">${icon('check', 'sm')}Ödendi</button>` : ''}<button class="btn btn-primary" data-a="by-duz">${icon('edit', 'sm')}Düzenle</button>`;
    if (ds === 'sabitKiymet') { const s = DB.get('subeler', r.subeKod); acts = `<button class="btn" data-close>Kapat</button>${s ? `<a class="btn" href="#/r/sube/${encodeURIComponent(s.kod)}?tab=sabit" data-kapat>${icon('store', 'sm')}Şube Kartı</a>` : ''}<button class="btn btn-primary" data-a="sk-gon">${icon('send', 'sm')}Şubeye / Depoya Gönder</button>`; }
    foot.innerHTML = acts;
    const d = drawer({ title: esc(title), body: body + atamaNot, foot, icon: { faturalar: 'receipt', talepler: 'wrench', isEmirleri: 'clipboard', dask: 'umbrella', vergi: 'wallet', beyanlar: 'wallet', tedarikciler: 'truck', firmalar: 'truck', sabitKiymet: 'box', birimFiyatlar: 'list' }[ds] || 'file' });
    if (ds === 'faturalar') { faTargetInit(d.el, 'fd'); d.el.querySelector('.modal-body').appendChild(MENKUL.faturaPanel(r.no, !!faCan(r) || can('fatura'))); }
    // Her kaydın Ekler ve Notlar bölümü
    if (window.EKLER && DB.KEYS[ds] && r[DB.KEYS[ds]] != null) d.el.querySelector('.modal-body').appendChild(EKLER.panel(ds, r[DB.KEYS[ds]]));
    foot.onclick = (e) => {
      if (e.target.closest('[data-kapat]')) { d.close(); return; }
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'sk-gon') { MENKUL.gonderDialog([{ tip: 'sube', id: r.id }], { onDone: () => { d.close(); APP.rerender(); } }); return; }
      if (ds === 'faturalar' && a.dataset.a.startsWith('fa-')) { if (a.dataset.a === 'fa-edit') d.close(); faDo(r, a.dataset.a, () => { d.close(); APP.rerender(); APP.refreshNav(); }, d.el); return; }
      if (['ata', 'ustlen', 'kapat', 'iptal', 'firma'].includes(a.dataset.a) && !can('talep')) { YETKI.deny('talep'); return; }
      if (a.dataset.a === 'bf-duz') { if (!can('firma')) { YETKI.deny('firma'); return; } d.close(); HAKEDISKURUM.kalemPencere(r); return; }
      if (a.dataset.a === 'by-duz') { d.close(); beyanDialog(r, () => APP.rerender()); return; }
      if (a.dataset.a === 'by-odendi') { if (!can('gayrimenkul')) { YETKI.deny('gayrimenkul'); return; } DB.update('beyanlar', r.id, { durum: 'Ödendi', odemeTarihi: TODAY }); d.close(); APP.undoToast(`<b>${esc(r.subeAdi)}</b> beyannamesi ödendi olarak işaretlendi`); APP.rerender(); return; }
      if (a.dataset.a === 'ata') { d.close(); assignDialog(ie.isEmriNo); return; }
      if (a.dataset.a === 'firma') { d.close(); firmaDialog(r); return; }
      if (a.dataset.a === 'ustlen') { const e2 = { isEmriNo: DB.nextIsEmriNo(), talepNo: r.talepNo, tarih: TODAY, sube: r.sube, firma: '', isEmriSahibi: ME.ad, yonlendiren: ME.ad, durum: 'Açık', kategori: r.kategori, konu: r.konu }; DB.add('isEmirleri', e2); d.close(); assignDialog(e2.isEmriNo); return; }
      if (a.dataset.a === 'kapat') { DB.update('talepler', r.talepNo, { durum: 'Kapalı', kapanis: TODAY }); toast(`${r.talepNo} kapatıldı`); }
      if (a.dataset.a === 'iptal') { DB.update('talepler', r.talepNo, { durum: 'İptal', kapanis: TODAY }); toast(`${r.talepNo} iptal edildi`, { type: 'warn' }); }
      d.close(); APP.rerender(); APP.refreshNav();
    };
    d.el.querySelector('.modal-body').addEventListener('click', (e) => { if (e.target.closest('a[href^="#/"]')) d.close(); });
  }

  /* ---------------- Ortak sayfa parçaları ---------------- */
  const crumbs = (items) => `<nav class="crumbs" aria-label="Konum">${items.map((x, i) => (i ? icon('chevRight', 'sm') : '') + (x.href ? `<a href="${x.href}">${esc(x.label)}</a>` : `<span>${esc(x.label)}</span>`)).join('')}</nav>`;
  const starBtn = (route, title, ic) => `<button class="icon-btn star-btn ${APP.isFav(route) ? 'on' : ''}" data-fav="${esc(route)}" data-fav-title="${esc(title)}" data-fav-icon="${ic}" title="Favorilere ekle/çıkar" aria-label="Favori">${icon('star')}</button>`;
  function card(title, content, { actions = '', flush = false, cls = '' } = {}) {
    const c = el(`<div class="card ${cls}"><div class="card-head"><h3>${title}</h3><div class="actions">${actions}</div></div><div class="card-body ${flush ? 'flush' : ''}"></div></div>`);
    const b = c.querySelector('.card-body'); if (typeof content === 'string') b.innerHTML = content; else if (content) b.appendChild(content);
    return c;
  }
  const kpi = (label, value, { ic = 'chart', tone = '', foot = '', href } = {}) => `<${href ? `a href="${href}"` : 'div'} class="card kpi"><div class="kpi-top"><span class="kpi-icon ${tone}">${icon(ic)}</span>${esc(label)}</div><div class="value num">${value}</div>${foot ? `<div class="foot">${foot}</div>` : ''}</${href ? 'a' : 'div'}>`;
  const miniTable = (cols, rows, { onRow, foot } = {}) => {
    const t = el(`<div class="mini-wrap"><table class="mini"><thead><tr>${cols.map((c) => `<th class="${c.right ? 'right' : ''}">${esc(c.l)}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map((r, i) => `<tr class="${onRow ? 'click' : ''}" data-i="${i}">${cols.map((c) => `<td class="${c.right ? 'right num' : ''}">${c.f(r)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${cols.length}" class="muted" style="text-align:center;padding:22px">Tabloda herhangi bir veri mevcut değil</td></tr>`}</tbody>${foot ? `<tfoot><tr>${foot}</tr></tfoot>` : ''}</table></div>`);
    if (onRow) t.addEventListener('click', (e) => { const tr = e.target.closest('tr[data-i]'); if (tr) onRow(rows[+tr.dataset.i]); });
    return t;
  };

  /* ---------------- Liste sayfası ---------------- */
  function renderList(root, mid, lid, params = {}) {
    const hit = findLeaf(mid, lid);
    if (!hit) { root.innerHTML = notFound(); return; }
    const { mod, leaf, group } = hit;
    if (leaf.href) { go(leaf.href); return; }
    const route = `#/m/${mid}/${lid}`;
    if (leaf.report) { renderReport(root, hit, route); return; }
    const create = (leaf.ds && !leaf.rows ? `<button class="btn" data-rapor title="Bu sayfayı ekrandaki arama, durum ve sütun filtreleriyle günlük, haftalık veya aylık Excel raporu olarak zamanla">${icon('calendar', 'sm')}Raporu zamanla</button>` : '') + (leaf.create && !(leaf.create === 'fatura' && !can('fatura') && window.YETKI && !YETKI.canRequest('fatura')) ? `<button class="btn btn-primary" data-create="${leaf.create}">${icon('plus', 'sm')}${{ birimfiyat: 'Yeni Kalem', firma: 'Yeni Firma', fatura: 'Yeni Fatura Girişi', tedarikci: 'Yeni Tedarikçi', beyan: 'Yeni Beyanname' }[leaf.create] || 'Yeni talep'}</button>` : mid === 'satinalma' ? `<a class="btn btn-primary" href="#/sa/yeni">${icon('plus', 'sm')}Yeni Form Oluştur</a>` : '');
    root.innerHTML = `${crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: mod.label }].concat(group ? [{ label: group }] : []))}
      <div class="page-head"><div><h1>${esc(leaf.label)} <span class="count-pill num" data-count>…</span>${leaf.isNew ? '<span class="badge violet plain">Yeni</span>' : ''}</h1>${leaf.desc ? `<div class="sub">${esc(leaf.desc)}</div>` : ''}</div><div class="actions">${starBtn(route, leaf.label, mod.icon)}<button class="icon-btn pin-btn ${APP.isPinned(route) ? 'on' : ''}" data-pin title="${APP.isPinned(route) ? 'Ana Sayfadan Kaldır' : 'Ana Sayfaya Ekle (ekrandaki filtreyle)'}" aria-label="Ana Sayfaya Ekle">${icon('home')}</button>${create}</div></div>
      <div data-grid></div>`;
    const countEl = root.querySelector('[data-count]');
    const ds = leaf.ds;
    let g = null;
    const canImport = !!DB.KEYS[ds] && !leaf.rows;
    g = Grid(root.querySelector('[data-grid]'), {
      id: `${mid}.${lid}`, title: leaf.label, key: leaf.key || DB.KEYS[ds], keyLabel: KEY_LABEL[ds],
      onImport: canImport ? () => (!can(YETKI_DS(ds)) ? YETKI.deny(YETKI_DS(ds)) : importDialog(ds, leaf.cols || COLS[ds], leaf.label, () => { g.refresh(); APP.refreshNav(); })) : null,
      rows: leaf.rows || (() => (leaf.filter ? DB[ds].filter(leaf.filter) : DB[ds])),
      columns: leaf.cols || COLS[ds], sort: leaf.sort, chips: leaf.chips, modes: leaf.modes, board: leaf.board, map: leaf.map, gantt: leaf.gantt, summary: leaf.summary || SUMMARY[ds],
      rowClass: leaf.rowClass, emptyText: leaf.emptyText,
      bulk: (leaf.bulk || []).concat(ds === 'faturalar' ? [{ label: 'Kibele ile Eşleştir', icon: 'link', fn: (sel, done) => { if (!can('fatura')) { YETKI.deny('fatura'); return; } const r = matchInvoices(sel, { force: true }); toast(r.n ? `${r.n} fatura Kibele formu ve projesiyle eşleştirildi` : 'Eşleştirilecek fatura bulunamadı (açıklamada talep / sipariş numarası yok veya zaten eşleşmiş)', { type: r.n ? '' : 'warn', ms: 6000 }); done(); } }] : []).concat(ds === 'sabitKiymet' ? [{ label: 'Şubeye / Depoya Gönder', icon: 'send', fn: (sel, done) => { MENKUL.gonderDialog(sel.map((r) => ({ tip: 'sube', id: r.id })), { onDone: done }); } }] : []).concat(OZET_DS.includes(ds) ? [{ label: 'İş Özetine Ekle', icon: 'printer', fn: (sel, done) => { APP.addToOzet(ds, sel); done(); } }] : []),
      presets: leaf.rows ? [] : presetsFor(ds), initialPreset: params.view, lateFirst: leaf.rows ? null : LATE[ds], compare: COMPARE[ds],
      onRow: (r) => openRecord(ds, r), onCount: (n) => { countEl.textContent = fmtInt(n); },
    });
    APP.setGrid(g);
    const pb = root.querySelector('[data-pin]'); if (pb) pb.onclick = () => { const on = APP.togglePin({ route, mid, lid, title: leaf.label, icon: mod.icon, filtre: g.snapshot() }); pb.classList.toggle('on', on); pb.title = on ? 'Ana Sayfadan Kaldır' : 'Ana Sayfaya Ekle (ekrandaki filtreyle)'; };
    const rb = root.querySelector('[data-rapor]'); if (rb) rb.onclick = () => RAPOR.planDialog(null, null, { sayfa: `${mid}/${lid}`, filtre: g.snapshot() });
    const cb = root.querySelector('[data-create]'); if (cb) cb.onclick = () => (cb.dataset.create === 'birimfiyat' ? HAKEDISKURUM.kalemPencere(null, () => { g.refresh(); }) : cb.dataset.create === 'firma' ? (can('firma') ? firmaDialog(null, () => { g.refresh(); }) : YETKI.deny('firma')) : cb.dataset.create === 'beyan' ? beyanDialog(null, () => { g.refresh(); APP.refreshNav(); }) : cb.dataset.create === 'tedarikci' ? tedarikciDialog(() => { g.refresh(); }) : cb.dataset.create === 'fatura' ? faturaDialog(null, () => { g.refresh(); APP.refreshNav(); }) : APP.newTalep({ tip: cb.dataset.create === 'bankamatik' ? 'Bankamatik' : 'Hizmet Binası' }));
  }
  /* ---------------- CSV içe aktarma ---------------- */
  const KEY_LABEL = { binalar: 'Bina No', subeler: 'Şube/Birim Kodu', gayrimenkuller: 'Gayrimenkul No', bolumler: 'Bölüm No', projeler: 'Proje Kodu', faturalar: 'Fatura No', talepler: 'Talep No', isEmirleri: 'İş Emri No', gorevler: 'Görev Numarası', satinAlma: 'Tal.No', dask: 'Poliçe No', vergi: 'Kayıt No', tedarikciler: 'Tedarikçi No', tasinmaz: 'Kayıt No', reklam: 'Kayıt No', yangin: 'Şube Kodu', sabitKiymet: 'Kayıt No', menkuller: 'Menkul No', lokasyon: 'Şube/Birim Kodu', beyanlar: 'Beyan No', birimFiyatlar: 'Kalem No' };
  function parseCell(c, v) {
    v = String(v == null ? '' : v).trim();
    if (!v) return '';
    if (c.type === 'date') {
      // Geçersiz tarih (ör. 32.13.2020) boş döner ve önizlemede satır bazlı uyarı olarak raporlanır
      const ok = (y, mo, d) => { const dt = new Date(Date.UTC(+y, +mo - 1, +d)); return dt.getUTCFullYear() === +y && dt.getUTCMonth() === +mo - 1 && dt.getUTCDate() === +d; };
      const m = v.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/); if (m) return ok(m[3], m[2], m[1]) ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : '';
      const m2 = v.match(/^(\d{4})-(\d{2})-(\d{2})/); return m2 && ok(m2[1], m2[2], m2[3]) ? m2[0].slice(0, 10) : '';
    }
    if (['num', 'money', 'int', 'progress'].includes(c.type)) { const n = Number(v.replace(/[\s₺%]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(n) ? n : ''; }
    if (c.type === 'bool') return /^(evet|true|1|var|e)$/i.test(v);
    return v;
  }
  function importDialog(ds, cols, title, onDone) {
    const key = DB.KEYS[ds]; const keyLabel = KEY_LABEL[ds] || 'Kayıt No';
    const ozel = ds === 'birimFiyatlar' ? HAKEDISKURUM.iceAktar : null; // anahtar sütunu olmayan listeler başka bir sütunla eşleşir
    const importable = cols.filter((c) => !c.value || c.al);
    if (!importable.some((c) => c.key === key)) importable.unshift({ key, label: keyLabel });
    let parsed = null;
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn btn-ghost" data-tpl style="margin-right:auto">${icon('download', 'sm')}Boş şablon indir</button><button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok disabled>İçe aktar</button>`;
    const m = modal({ title: `İçe aktar · ${esc(title)}`, icon: 'upload', wide: true, body: `
      <p class="muted" style="margin-top:0">Listeyi bu ekrandan <b>Excel'e gönder</b> ile indirip düzenleyin, Excel (.xlsx) olarak kaydedip yükleyin (CSV de kabul edilir). Sütunlar başlık adına göre eşleşir; <b>${esc(ozel ? `${keyLabel} veya ${ozel.etiket}` : keyLabel)}</b> değeri bulunan kayıtlar güncellenir, bulunmayanlar yeni kayıt olarak eklenir. Boş hücreler mevcut değeri değiştirmez.</p>
      <label class="dropzone" data-drop>${icon('upload', 'lg')}<div style="margin-top:8px"><b>Excel (.xlsx) dosyasını sürükleyip bırakın</b> veya seçmek için tıklayın</div><input type="file" accept=".xlsx,.csv,.txt" hidden></label>
      <div data-res style="margin-top:14px"></div>`, foot });
    const res = m.el.querySelector('[data-res]'); const ok = foot.querySelector('[data-ok]'); const drop = m.el.querySelector('[data-drop]');
    const fail = (msg) => { parsed = null; ok.disabled = true; ok.textContent = 'İçe aktar'; res.innerHTML = `<div class="notice danger">${icon('alert', 'sm')}<span>${esc(msg)}</span></div>`; };
    const handle = async (file) => {
      if (!file) return;
      try {
        const rows = /\.xlsx$/i.test(file.name) ? await UI.readXlsxRows(file) : UI.parseCSV(await UI.readFile(file));
        if (rows.length < 2) throw new Error('Dosyada başlık satırı ve en az bir kayıt satırı olmalı.');
        const bas = (c, h) => UI.norm(c.label) === UI.norm(h) || UI.norm(c.key) === UI.norm(h) || UI.fieldId(c.key) === UI.norm(h) || (!!c.es && c.es.test(UI.norm(h).replace(/\s+/g, ' ').trim()));
        const hi = Math.max(0, rows.slice(0, 12).findIndex((r) => r.some((h) => UI.norm(String(h).trim()) === UI.norm(keyLabel) || UI.norm(String(h).trim()) === UI.norm(key)) || (ozel && r.filter((h) => String(h).trim() && cols.some((c) => bas(c, String(h).trim()))).length >= 3)));
        const header = rows[hi].map((h) => String(h).trim());
        const map = header.map((h) => importable.find((c) => bas(c, h)) || (UI.norm(h) === 'kayit no' ? { key, label: keyLabel } : null));
        if (ozel && !map.some((c) => c && [key, 'ad'].includes(c.key))) throw new Error('“Kalem” sütunu bulunamadı. En az Kalem, Birim ve Birim Fiyat sütunları gerekir.');
        if (!ozel && !map.some((c) => c && c.key === key)) throw new Error(`Anahtar sütun “${keyLabel}” bulunamadı. Listeyi önce bu ekrandan dışa aktarıp o dosyayı düzenleyin.`);
        // Satır bazlı doğrulama: boş anahtar, bozuk tarih, sayı olmayan değer, yinelenen kayıt
        const issues = []; const seen = new Set();
        const recs = [];
        rows.slice(hi + 1).forEach((r, ri) => {
          const rowNo = ri + hi + 2; const o = {}; if (!r.some((v) => String(v == null ? '' : v).trim())) return; // tamamen boş satırlar atlanır
          map.forEach((c, i) => {
            if (!c) return; const rawv = String(r[i] == null ? '' : r[i]).trim();
            if (c.key === key) { o[key] = rawv; return; }
            const v = c.al ? c.al(rawv) : parseCell(c, r[i]); if (v === null) { o._atla = true; issues.push({ row: rowNo, col: c.label, msg: `“${rawv}” bulunamadı: satır atlanacak` }); return; } o[c.key] = v;
            if (rawv && v === '' && c.type === 'date') issues.push({ row: rowNo, col: c.label, msg: `Tarih biçimi bozuk: “${rawv}” (GG.AA.YYYY olmalı)` });
            else if (rawv && v === '' && ['num', 'money', 'int', 'progress'].includes(c.type)) issues.push({ row: rowNo, col: c.label, msg: `Sayı bekleniyordu: “${rawv}”` });
          });
          if (o._atla) return;
          if (ozel) { if (!o[key]) o[key] = ozel.eslestir(o); const h = ozel.denetle(o, DB.get(ds, o[key])); if (h) { issues.push({ row: rowNo, col: 'Kalem', msg: `${h}: satır atlanacak` }); return; } }
          if (!o[key]) { issues.push({ row: rowNo, col: keyLabel, msg: 'Anahtar boş: satır atlanacak' }); return; }
          if (seen.has(o[key])) issues.push({ row: rowNo, col: keyLabel, msg: `Yinelenen kayıt “${o[key]}”: son satır geçerli olur` });
          seen.add(o[key]); recs.push(o);
        });
        if (!recs.length) throw new Error(`“${keyLabel}” sütunu dolu olan satır yok.`);
        parsed = recs;
        const flat = (c, v) => (c.al ? (v ? c.value({ [c.key]: v }) : '') : c.key === key && String(v).startsWith('yeni:') ? 'yeni numara' : v === '' || v == null ? '' : c.type === 'date' ? fmtDate(v) : v === true ? 'Evet' : v === false ? 'Hayır' : String(v));
        const changes = []; let upd = 0, same = 0;
        recs.forEach((o) => { const ex = DB.get(ds, o[key]); if (!ex) return; const ch = map.filter((c) => c && c.key !== key && o[c.key] !== '' && flat(c, o[c.key]) !== flat(c, ex[c.key])); if (ch.length) { upd++; if (changes.length < 12) changes.push({ id: o[key], ch: ch.map((c) => ({ l: c.label, eski: flat(c, ex[c.key]), yeni: flat(c, o[c.key]) })) }); } else same++; });
        const yeni = recs.filter((o) => !DB.get(ds, o[key]));
        const matched = map.filter(Boolean); const ignored = header.filter((h, i) => !map[i] && h);
        const pv = matched.slice(0, 6);
        res.innerHTML = `<div class="notice">${icon('checkCircle', 'sm')}<span><b>${esc(file.name)}</b> · ${recs.length} kayıt okundu. ${matched.length} sütun eşleşti${ignored.length ? `; tanınmayan sütunlar yok sayılacak: <b>${esc(ignored.join(', '))}</b>` : ''}.</span></div>
          <div class="diff-sum"><span class="badge success">${fmtInt(yeni.length)} Eklenecek</span><span class="badge warning">${fmtInt(upd)} Güncellenecek</span><span class="badge plain">${fmtInt(same)} Değişmeyecek</span><span class="badge ${issues.length ? 'danger' : 'success'}">${issues.length ? `${fmtInt(issues.length)} Uyarı` : 'Hata Yok'}</span></div>
          ${issues.length ? `<details class="imp-issues" open><summary>${icon('alert', 'sm')} Satır Bazlı Uyarılar (${fmtInt(issues.length)})</summary><div class="mini-wrap"><table class="mini"><thead><tr><th>Satır</th><th>Sütun</th><th>Sorun</th></tr></thead><tbody>${issues.slice(0, 60).map((x) => `<tr><td class="num">${x.row}</td><td>${esc(x.col)}</td><td>${esc(x.msg)}</td></tr>`).join('')}</tbody></table></div>${issues.length > 60 ? `<small class="muted">İlk 60 uyarı gösteriliyor.</small>` : ''}</details>` : ''}
          ${changes.length ? `<details class="imp-issues" open><summary>${icon('edit', 'sm')} Değişecek Hücreler (eski → yeni)</summary><div class="mini-wrap"><table class="mini"><thead><tr><th>${esc(keyLabel)}</th><th>Alan</th><th>Eski</th><th>Yeni</th></tr></thead><tbody>${changes.flatMap((x) => x.ch.map((c, i) => `<tr><td>${i ? '' : esc(x.id)}</td><td>${esc(c.l)}</td><td class="diff-old">${esc(c.eski) || '<span class="muted">boş</span>'}</td><td class="diff-new">${esc(c.yeni)}</td></tr>`)).join('')}</tbody></table></div></details>` : ''}
          ${yeni.length ? `<details class="imp-issues"><summary>${icon('plus', 'sm')} Yeni Kayıtlar (ilk 5)</summary><div class="mini-wrap"><table class="mini"><thead><tr>${pv.map((c) => `<th>${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${yeni.slice(0, 5).map((o) => `<tr class="diff-add">${pv.map((c) => `<td>${esc(flat(c, o[c.key]))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>` : ''}`;
        ok.disabled = false; ok.textContent = `İçe aktar (${recs.length} kayıt)`;
      } catch (e) { fail(e.message); }
    };
    drop.querySelector('input').onchange = (e) => handle(e.target.files[0]);
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); handle(e.dataTransfer.files[0]); });
    foot.querySelector('[data-tpl]').onclick = () => UI.exportCSV(`${title} - şablon`, importable, [], { silent: true });
    ok.onclick = () => {
      if (!parsed) return; let a = 0, u = 0;
      DB.withSource('Excel', () => parsed.forEach((r0) => { const r = ozel ? ozel.tamamla(r0) : r0; const x = DB.upsert(ds, r); if (x === 'eklendi') a++; else if (x === 'guncellendi') u++; }));
      m.close(); APP.undoToast(`İçe aktarma tamamlandı: ${u} kayıt güncellendi, ${a} kayıt eklendi`, onDone); onDone && onDone();
    };
  }

  const notFound = () => `<div class="empty" style="padding:90px 20px"><div class="ill">${icon('compass', 'lg')}</div><b>Sayfa bulunamadı</b>Aradığınız sayfa taşınmış veya kaldırılmış olabilir.<div style="margin-top:16px"><a class="btn" href="#/">Ana sayfaya dön</a></div></div>`;

  /* ---------------- Form alanları (kartlar için) ---------------- */
  function fieldHtml(f, v, editing) {
    const dis = !editing || f.ro ? 'disabled' : '';
    const id = `f_${f.k}`;
    const req = f.req ? '<span class="req">*</span>' : '';
    let input;
    switch (f.t) {
      case 'select': input = `<select class="select" id="${id}" data-k="${f.k}" ${dis}>${f.o.includes(v) || !v ? '' : `<option>${esc(v)}</option>`}${f.empty ? '<option value=""></option>' : ''}${f.o.map((o) => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`; break;
      case 'yn': case 'eh': { const opts = f.t === 'eh' ? [['E', 'Evet'], ['H', 'Hayır']] : (f.o || ['Evet', 'Hayır']).map((x) => [x, x]); input = `<div class="seg" role="radiogroup">${opts.map(([val, lab]) => `<label><input type="radio" name="${id}" data-k="${f.k}" value="${esc(val)}" ${val === v ? 'checked' : ''} ${dis}><span>${esc(lab)}</span></label>`).join('')}</div>`; break; }
      case 'bool': input = `<label class="switch"><input type="checkbox" data-k="${f.k}" ${v ? 'checked' : ''} ${dis}><span></span></label>`; break;
      case 'textarea': input = `<textarea class="textarea" id="${id}" data-k="${f.k}" ${dis}>${esc(v || '')}</textarea>`; break;
      case 'date': input = `<input class="input" type="date" id="${id}" data-k="${f.k}" value="${esc(v || '')}" ${dis}>`; break;
      case 'num': input = `<input class="input num" type="number" step="any" id="${id}" data-k="${f.k}" value="${v == null ? '' : esc(v)}" ${dis} style="text-align:right">`; break;
      default: input = `<input class="input" id="${id}" data-k="${f.k}" value="${esc(v == null ? '' : v)}" ${dis}>`;
    }
    return `<div class="field ${f.span ? 'span-2' : ''}"><label for="${id}">${esc(f.l)} ${req}</label>${input}</div>`;
  }
  function collectFields(root) {
    const out = {};
    root.querySelectorAll('[data-k]').forEach((i) => { const k = i.dataset.k; if (i.type === 'radio') { if (i.checked) out[k] = i.value; else if (!(k in out)) out[k] = out[k]; } else if (i.type === 'checkbox') out[k] = i.checked; else if (i.type === 'number') out[k] = i.value === '' ? '' : Number(i.value); else out[k] = i.value; });
    Object.keys(out).forEach((k) => out[k] === undefined && delete out[k]);
    return out;
  }
  // düzenlenebilir bölüm grubu
  function editable(host, { ds, id, rec, sections, onSaved }) {
    let lock = null; const klAd = rec.ad || rec.baslik || rec.adi || String(id);
    let editing = false; const tk = `${ds}:${id}`; const kilitBirak = () => { if (lock) { lock.birak(); lock = null; } };
    OTURUM.dinle(host, () => { if (!editing) return false; const f = OTURUM.fark(collectFields(host), rec); if (!Object.keys(f).length) return false; OTURUM.taslakYaz(tk, f); return true; });
    function render() {
      host.innerHTML = (!editing && can(YETKI_DS(ds)) ? OTURUM.notHtml(tk, 'data-e') : '') + sections.map((s) => `<details class="card section" ${s.closed ? '' : 'open'}><summary>${s.icon ? icon(s.icon) : ''}${esc(s.title)}${icon('chevDown', 'chev')}</summary><div class="section-body">${s.html ? s.html(rec) : `<div class="form-grid">${s.fields.map((f) => fieldHtml(f, rec[f.k], editing)).join('')}</div>`}</div></details>`).join('') +
        `<div class="editbar"><span class="kl-info" data-kl-info="${esc(`${ds}:${id}`)}"></span>${!can(YETKI_DS(ds)) ? YETKI.lockHtml(YETKI_DS(ds)) : editing ? `<span class="muted">${icon('edit', 'sm')} Düzenleme modundasınız</span><button class="btn" data-e="cancel">Vazgeç</button><button class="btn btn-primary" data-e="save">${icon('save', 'sm')}Kaydet</button>` : `<button class="btn" data-e="edit">${icon('edit', 'sm')}Düzenle</button>`}</div>`;
      sections.forEach((s, i) => { if (s.after) s.after(host.querySelectorAll('.section')[i], rec); }); window.KILIT && KILIT.ciz();
    }
    host.addEventListener('click', (e) => {
      const b = e.target.closest('[data-e]'); if (!b) return;
      if (b.dataset.e === 'tsil') { OTURUM.taslakSil(tk); render(); toast('Kaydedilen taslak silindi'); return; }
      const geri = b.dataset.e === 'tgeri' ? OTURUM.taslak(tk) : null;
      if (b.dataset.e === 'edit' || geri) { (async () => { if (window.KILIT && !lock) { lock = await KILIT.al(ds, id, { ad: klAd, el: host, reopen: () => { const eb = (host.isConnected ? host : document).querySelector('[data-e=edit]'); eb && eb.click(); } }); if (!lock) return; } editing = true; render(); if (geri) { OTURUM.doldur(host, 'data-k', geri.vals); toast('Değişiklikler geri yüklendi; kontrol edip Kaydet’e basın', { ms: 6000 }); } const f = host.querySelector('[data-k]:not([disabled])'); f && f.focus(); })(); }
      if (b.dataset.e === 'cancel') { editing = false; OTURUM.taslakSil(tk); kilitBirak(); render(); }
      if (b.dataset.e === 'save') {
        const vals = collectFields(host); let bad = null;
        sections.forEach((s) => (s.fields || []).forEach((f) => { if (f.req && (vals[f.k] === '' || vals[f.k] == null)) { const i = host.querySelector(`[data-k="${f.k}"]`); i && i.classList.add('invalid'); bad = bad || i; } }));
        if (bad) { bad.focus(); toast('Zorunlu alanları doldurun', { type: 'error' }); return; }
        DB.update(ds, id, vals); editing = false; OTURUM.taslakSil(tk); kilitBirak(); render(); APP.undoToast('Değişiklikler kaydedildi', () => APP.rerender()); onSaved && onSaved();
      }
    });
    render();
  }

  /* ---------------- Detay sayfası iskeleti ---------------- */
  function detailPage(root, { crumbs: cr, ic, title, meta, actions = '', kpis = '', tabs, route, favTitle, initial = 0 }) {
    const em = window.EKLER && String(route || '').match(/^#\/r\/(gm|bina|sube|proje|gorev|sa)\/(.+)$/);
    if (em) { const eds = { gm: 'gayrimenkuller', bina: 'binalar', sube: 'subeler', proje: 'projeler', gorev: 'gorevler', sa: 'satinAlma' }[em[1]]; let eid = em[2]; try { eid = decodeURIComponent(eid); } catch (e) { /* % içeren kod: olduğu gibi */ } tabs = tabs.concat([{ label: 'Ekler ve Notlar', count: EKLER.count(eds, eid), render: (h) => h.appendChild(EKLER.panel(eds, eid, { onChange: () => { const tc = root.querySelector('.tabs [data-tab]:last-child .tcount'); if (tc) tc.textContent = EKLER.count(eds, eid); } })) }]); }
    initial = Math.max(0, Math.min(tabs.length - 1, initial || 0));
    root.innerHTML = `${crumbs(cr)}<div class="detail-head"><div class="detail-icon">${icon(ic, 'lg')}</div><div style="min-width:0;flex:1"><h1>${esc(title || 'Adsız kayıt')}</h1><div class="meta">${meta}</div></div><div class="actions">${starBtn(route, favTitle || title, ic)}${actions}</div></div>${kpis ? `<div class="grid g-4" style="margin-bottom:18px">${kpis}</div>` : ''}<div class="tabs" role="tablist">${tabs.map((t, i) => `<button role="tab" data-tab="${i}" class="${i === initial ? 'on' : ''}">${esc(t.label)}${t.count != null ? ` <span class="tcount">${t.count}</span>` : ''}</button>`).join('')}</div><div data-tab-body></div>`;
    const body = root.querySelector('[data-tab-body]');
    const show = (i) => { root.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', +b.dataset.tab === i)); body.innerHTML = ''; tabs[i].render(body); };
    root.querySelector('.tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) show(+b.dataset.tab); });
    show(initial);
    return { show };
  }
  const mapCard = (lat, lng, label) => { if (lat == null || lng == null || lat === '' || isNaN(lat)) return card(`${icon('pin')} Konum`, `<div class="map small"><div class="map-fallback"><div>${icon('map', 'lg')}<p>Bu kayıt için koordinat girilmemiş.</p></div></div></div>`); const c = card(`${icon('pin')} Konum`, `<div class="map small"></div><div class="row muted" style="margin-top:10px;font-size:12.5px;flex-wrap:wrap"><span>Enlem ${fmtNum(lat, 6)}</span><span>Boylam ${fmtNum(lng, 6)}</span><a style="margin-left:auto" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${lat},${lng}">Haritada aç ↗</a></div>`); setTimeout(() => UI.renderMap(c.querySelector('.map'), [{ lat, lng, popup: esc(label) }], { center: [lat, lng], zoom: 15 }), 0); return c; };
  const ynSel = (k, l, o = ['Evet', 'Hayır', 'Veri Yok']) => ({ k, l, t: 'yn', o });

  /* ---------------- Gayrimenkul kartı ---------------- */
  function renderGM(root, no) {
    const g = DB.get('gayrimenkuller', no); if (!g) { root.innerHTML = notFound(); return; }
    const b = DB.get('binalar', g.binaId);
    APP.addRecent(`#/r/gm/${no}`, g.binaAdi, `Gayrimenkul ${no}`, 'building');
    const bolum = DB.bolumler.filter((x) => x.gayrimenkulNo === no);
    const vergi = DB.vergi.filter((x) => x.gayrimenkulNo === no); const dask = DB.dask.filter((x) => x.gayrimenkulNo === no);
    const projeler = DB.projeler.filter((p) => p.binaId === g.binaId);
    detailPage(root, {
      route: `#/r/gm/${no}`, ic: 'building', title: g.binaAdi, favTitle: `${g.binaAdi} (${no})`,
      crumbs: [{ label: 'Ana Sayfa', href: '#/' }, { label: 'Emlak Yönetimi', href: '#/m/emlak/tum-gayrimenkuller' }, { label: 'Gayrimenkuller', href: '#/m/emlak/tum-gayrimenkuller' }, { label: no }],
      meta: `<span class="tag">${icon('hash', 'sm')}${esc(no)}</span><span class="tag">${esc(g.tur)}</span>${badge(g.kullanim)}${badge(g.mulkiyet)}${g.ihtiyacFazlasi ? badge('İhtiyaç Fazlası', 'warning') : ''}${g.arsiv ? badge('Arşiv', 'danger') : ''}<span>${icon('pin', 'sm')} ${esc(g.ilce)}/${esc(g.il)}</span>`,
      actions: b ? `<a class="btn" href="#/r/bina/${b.id}">${icon('building', 'sm')}Bina kartı</a>` : '',
      kpis: kpi('Alan', `${fmtNum(g.alan)} m²`, { ic: 'layers' }) + kpi('Yapım yılı', Number(g.yapimYili) ? esc(g.yapimYili) : '—', { ic: 'calendar', foot: Number(g.yapimYili) ? `Bina yaşı: ${DB.Y - g.yapimYili}` : 'Girilmedi' }) + kpi('Deprem ivme değeri', Number(g.depremIvme) ? `${fmtNum(g.depremIvme, 3)} g` : '—', { ic: 'alert', tone: !Number(g.depremIvme) ? '' : g.depremIvme > 0.4 ? 'danger' : g.depremIvme > 0.25 ? 'warning' : 'success', foot: !Number(g.depremIvme) ? 'Girilmedi' : g.depremIvme > 0.4 ? 'Yüksek risk bölgesi' : 'Orta / düşük risk' }) + kpi(g.mulkiyet === 'Kiralık' ? 'Aylık kira' : 'Vergi (bu yıl)', g.mulkiyet === 'Kiralık' ? fmtMoney(g.kiraBedeli) : fmtMoney(sumBy(vergi.filter((v) => v.yil === DB.Y), (v) => v.tutar)), { ic: 'wallet' }),
      tabs: [
        { label: 'Ana Bilgiler', render: (h) => { const wrap = el('<div class="grid g-main"><div data-ed></div><div class="stack" data-side></div></div>'); h.appendChild(wrap); editable(wrap.querySelector('[data-ed]'), { ds: 'gayrimenkuller', id: no, rec: g, sections: [
          { title: 'Gayrimenkul Genel Bilgileri', icon: 'info', fields: [{ k: 'no', l: 'Gayrimenkul No', ro: true }, { k: 'gmStatu', l: 'GM Statü', t: 'select', o: ['Aktif', 'Pasif'] }, { k: 'binaAdi', l: 'Bina Adı', req: true }, { k: 'tur', l: 'Bina Türü', t: 'select', o: ['Hizmet Binası', 'Lojman', 'Diğer'], req: true }, { k: 'mulkiyet', l: 'Mülkiyet Durumu', t: 'select', o: ['Banka Malı', 'Kiralık'], req: true }, { k: 'lokasyonGrubu', l: 'Lokasyon Grubu' }, { k: 'sorumluSube', l: 'Sorumlu Şube', req: true }, { k: 'bolge', l: 'Bölge', ro: true }, { k: 'il', l: 'İl', ro: true }, { k: 'ilce', l: 'İlçe', ro: true }, { k: 'adres', l: 'Adres', t: 'textarea', span: true }, { k: 'mahalle', l: 'Mahalle' }, { k: 'atmLokasyonNo', l: 'Bankamatik Lokasyon No' }, { k: 'lat', l: 'Koordinat (Enlem)', t: 'num' }, { k: 'lng', l: 'Koordinat (Boylam)', t: 'num' }] },
          { title: 'Gayrimenkul Detay Bilgileri', icon: 'layers', fields: [{ k: 'kullanim', l: 'Gayrimenkul Kullanım Durumu', t: 'select', o: ['Kullanımda', 'Boş', 'Tadilatta', 'Tahliye Edildi', 'Kiraya Verildi'], req: true }, { k: 'kullanimaGecis', l: 'Kullanıma Geçiş Tarihi', t: 'date' }, { k: 'yapimYili', l: 'Yapım Yılı', t: 'num' }, { k: 'insaatTuru', l: 'İnşaatın Türü', t: 'select', o: ['Betonarme', 'Yığma', 'Çelik', 'Betonarme Karkas'] }, { k: 'insaatSinifi', l: 'İnşaatın Sınıfı', t: 'select', o: ['3A', '3B', '4A', '4C', '5A'] }, { k: 'binaTipi', l: 'Bina Tipi', t: 'select', o: ['Kat Kullanımlı', 'Müstakil', 'AVM İçi', 'Plaza Katı'] }, { k: 'ihtiyacFazlasi', l: 'İhtiyaç Fazlası', t: 'bool' }, { k: 'ihtiyacFazlasiDurum', l: 'İhtiyaç Fazlası Taşınmaz Durumu', t: 'select', o: ['Satılabilir', 'İGYB Satılamaz', 'Satış Sürecinde', 'Satıldı'], empty: true }, { k: 'arsiv', l: 'Arşiv', t: 'bool', ro: true }, { k: 'altKira', l: 'Alt Kira Var Mı?', t: 'bool' }, { k: 'depremIvme', l: 'Deprem İvme Değeri (g)', t: 'num' }, { k: 'takyidat', l: 'Takyidat Durumu', t: 'select', o: ['Yok', 'Var'] }, { k: 'uavt', l: 'UAVT' }, { k: 'zeminId', l: 'Zemin Id' }, { k: 'aciklama', l: 'Detay Bilgileri Açıklama', t: 'textarea', span: true }] },
          { title: 'Tapu Bilgileri', icon: 'file', closed: true, fields: [{ k: 'tapuNo', l: 'Tapu Taşınmaz No' }, { k: 'pafta', l: 'Pafta' }, { k: 'ada', l: 'Ada' }, { k: 'parsel', l: 'Parsel' }, { k: 'mevki', l: 'Mevkii' }, { k: 'cadde', l: 'Cadde' }] },
        ] }); wrap.querySelector('[data-side]').appendChild(mapCard(g.lat, g.lng, g.binaAdi)); } },
        { label: 'Malik / Satıcı', count: g.malikler.length, render: (h) => { const draw = () => { h.innerHTML = ''; const t = miniTable([{ l: 'Malik / Satıcı', f: (m) => `<b>${esc(m.ad)}</b>` }, { l: 'Ortaklık Payı', f: (m) => esc(m.pay) }, { l: 'Vergi Durumu', f: (m) => esc(m.vergi) }, { l: 'Aktif', f: (m) => (m.aktif ? badge('Aktif') : badge('Pasif')) }, { l: 'Malik Olma Başlangıç', f: (m) => fmtDate(m.baslangic) }, { l: '', f: (m, i) => '' }], g.malikler); h.appendChild(card('Malik / Satıcı', t, { flush: true, actions: `<button class="btn btn-sm" data-add>${icon('plus', 'sm')}Ekle</button><button class="btn btn-sm" data-xl>${icon('download', 'sm')}Excel'e gönder</button>` })); h.querySelector('[data-xl]').onclick = () => UI.exportCSV(`${no}-malikler`, [{ key: 'ad', label: 'Malik' }, { key: 'pay', label: 'Pay' }, { key: 'vergi', label: 'Vergi' }, { key: 'baslangic', label: 'Başlangıç', type: 'date' }], g.malikler); h.querySelector('[data-add]').onclick = () => { if (!can(YETKI_DS('gayrimenkuller'))) { YETKI.deny(YETKI_DS('gayrimenkuller')); return; } const f = document.createElement('div'); f.style.display = 'contents'; f.innerHTML = '<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>Ekle</button>'; const m = modal({ title: 'Malik / Satıcı ekle', icon: 'users', body: `<div class="form-grid"><div class="field span-2"><label>Malik / Satıcı <span class="req">*</span></label><input class="input" id="mAd"></div><div class="field"><label>Ortaklık payı (x/y)</label><input class="input" id="mPay" value="1/1"></div><div class="field"><label>Vergi durumu</label><select class="select" id="mVergi"><option>Stopaj</option><option>BSMV</option><option>KDV</option></select></div><div class="field"><label>Başlangıç tarihi</label><input class="input" type="date" id="mBas" value="${TODAY}"></div></div>`, foot: f }); f.querySelector('[data-ok]').onclick = () => { const ad = m.el.querySelector('#mAd').value.trim(); if (!ad) { m.el.querySelector('#mAd').classList.add('invalid'); return; } const list = g.malikler.concat([{ ad, pay: m.el.querySelector('#mPay').value, vergi: m.el.querySelector('#mVergi').value, aktif: true, baslangic: m.el.querySelector('#mBas').value }]); if (!DB.update('gayrimenkuller', no, { malikler: list })) return; m.close(); toast('Malik eklendi'); draw(); }; }; }; draw(); } },
        { label: 'Bölümler', count: bolum.length, render: (h) => h.appendChild(card('Gayrimenkul Bölümleri Kullanım Listesi', miniTable([{ l: 'Kat No', f: (r) => esc(r.katNo) }, { l: 'Alan Kullanım Türü', f: (r) => esc(r.alanTuru) }, { l: 'Şube/Birim', f: (r) => esc(r.birimAdi) }, { l: 'Toplam (m²)', right: true, f: (r) => fmtNum(r.toplam) }, { l: 'Kullanım (m²)', right: true, f: (r) => fmtNum(r.kullanim) }, { l: 'Durum', f: (r) => badge(r.durum) }], bolum, { foot: `<td colspan="3">Toplam</td><td class="right num">${fmtNum(sumBy(bolum, (r) => r.toplam))}</td><td class="right num">${fmtNum(sumBy(bolum, (r) => r.kullanim))}</td><td></td>` }), { flush: true })) },
        { label: 'Ödemeler & Sigorta', count: vergi.length + dask.length, render: (h) => { h.appendChild(card('Vergi Ödemeleri', miniTable([{ l: 'Yıl', f: (r) => r.yil }, { l: 'Tür', f: (r) => esc(r.tur) }, { l: 'Taksit', f: (r) => esc(r.taksit) }, { l: 'Tutar', right: true, f: (r) => fmtMoney(r.tutar) }, { l: 'Vade', f: (r) => fmtDate(r.vade) }, { l: 'Durum', f: (r) => badge(r.durum) }], vergi), { flush: true })); h.appendChild(el('<div style="height:16px"></div>')); h.appendChild(card('DASK Poliçeleri', miniTable([{ l: 'Poliçe No', f: (r) => esc(r.policeNo) }, { l: 'Sigortacı', f: (r) => esc(r.sigortaci) }, { l: 'Başlangıç', f: (r) => fmtDate(r.baslangic) }, { l: 'Bitiş', f: (r) => fmtDate(r.bitis) }, { l: 'Prim', right: true, f: (r) => fmtMoney(r.prim) }, { l: 'Durum', f: (r) => badge(r.durum) }], dask), { flush: true })); } },
        { label: 'Projeler', count: projeler.length, render: (h) => h.appendChild(card('Binaya ait projeler', miniTable([{ l: 'Kod', f: (r) => `<span class="cell-link">${esc(r.kod)}</span>` }, { l: 'Proje Adı', f: (r) => esc(r.ad) }, { l: 'Tür', f: (r) => esc(r.tur) }, { l: 'Statü', f: (r) => badge(r.statu) }, { l: 'Bütçe', right: true, f: (r) => fmtMoney(r.butce) }], projeler, { onRow: (r) => go(`#/r/proje/${r.kod}`) }), { flush: true })) },
      ],
    });
  }

  /* ---------------- Bina kartı ---------------- */
  function renderBina(root, id) {
    const b = DB.get('binalar', id); if (!b) { root.innerHTML = notFound(); return; }
    APP.addRecent(`#/r/bina/${id}`, b.ad, `Bina kartı ${id}`, 'building');
    const gms = DB.gayrimenkuller.filter((g) => g.binaId === id); const units = DB.subeler.filter((s) => s.binaId === id); const bol = DB.bolumler.filter((x) => x.binaId === id); const pr = DB.projeler.filter((p) => p.binaId === id);
    const kul = sumBy(b.katlar, (k) => k.kullanim);
    detailPage(root, {
      route: `#/r/bina/${id}`, ic: 'building', title: b.ad, favTitle: b.ad,
      crumbs: [{ label: 'Ana Sayfa', href: '#/' }, { label: 'Emlak Yönetimi', href: '#/m/emlak/bina-kartlari' }, { label: 'Bina Kartları', href: '#/m/emlak/bina-kartlari' }, { label: `${id}` }],
      meta: `<span class="tag">${icon('hash', 'sm')}${esc(id)}</span><span class="tag">BİNA</span>${badge(b.aktifPasif)}${badge(b.mulkiyet)}${badge('İskan: ' + b.iskanBelgesi, b.iskanBelgesi === 'Evet' ? 'success' : b.iskanBelgesi === 'Hayır' ? 'danger' : '')}<span>${icon('pin', 'sm')} ${esc(b.ilce)}/${esc(b.il)}</span>`,
      kpis: kpi('Bina toplam alanı', `${fmtNum(b.toplamAlan)} m²`, { ic: 'layers' }) + kpi('Kullanım alanı', `${fmtNum(kul)} m²`, { ic: 'grid', foot: `Ortak alan ${fmtNum(b.ortakAlan)} m²` }) + kpi('Kat sayısı', b.katlar.length, { ic: 'building' }) + kpi('Şube / birim', units.length, { ic: 'store', foot: `${gms.length} bağlı gayrimenkul` }),
      tabs: [
        { label: 'Ana Bilgiler', render: (h) => { const w = el('<div class="grid g-main"><div data-ed></div><div class="stack" data-side></div></div>'); h.appendChild(w); editable(w.querySelector('[data-ed]'), { ds: 'binalar', id, rec: b, sections: [
          { title: 'Bina Bilgileri', icon: 'info', fields: [{ k: 'ad', l: 'Bina Adı', ro: true, span: true }, ynSel('onayliProjeyeAykiri', 'Onaylı Projeye Aykırı İmalat'), { k: 'iskanTarihi', l: 'İskan Tarihi', t: 'date' }, { k: 'mulkiyet', l: 'Mülkiyet Durumu', t: 'select', o: ['Banka Malı', 'Kiralık', 'Banka Malı/Kiralık'] }, ynSel('iskanBelgesi', 'İskan Belgesi'), { k: 'igybBirimi', l: 'Bağlı Olduğu İGYB Birimi' }, ynSel('yanginMerdiveni', 'Yangın Merdiveni', ['Evet', 'Hayır']), { k: 'yapiKayit', l: 'Yapı Kayıt Belgesi', t: 'eh' }, ynSel('balistikCephe', 'Balistik Cephe', ['Evet', 'Hayır']), ynSel('tescil', 'Tescil Durumu', ['Evet', 'Hayır']), ynSel('ustKatAyriGiris', 'Üst Kat Ayrı Giriş', ['Evet', 'Hayır']), { k: 'insaatKim', l: 'İnşaat Kim Tarafından', t: 'select', o: ['Banka', 'Diğer'] }, { k: 'aktifPasif', l: 'Taşınmaz Aktif/Pasif', t: 'select', o: ['Aktif', 'Aktif/Pasif', 'Pasif'] }] },
          { title: 'Kat Bazında Alanlar', icon: 'layers', html: () => '<div data-kat></div>', after: (sec) => { const host = sec.querySelector('[data-kat]'); host.appendChild(miniTable([{ l: 'Kat No', f: (k) => esc(k.kat) }, { l: 'Kullanım Alanı (m²)', right: true, f: (k) => fmtNum(k.kullanim) }, { l: 'Ortak Alan (m²)', right: true, f: (k) => fmtNum(k.ortak) }, { l: 'Toplam', right: true, f: (k) => fmtNum(k.toplam) }], b.katlar.length > 12 ? b.katlar.slice(0, 12) : b.katlar, { foot: `<td>Toplam${b.katlar.length > 12 ? ` (${b.katlar.length} kat)` : ''}</td><td class="right num">${fmtNum(kul)}</td><td class="right num">${fmtNum(b.ortakAlan)}</td><td class="right num">${fmtNum(b.toplamAlan)}</td>` })); const ch = UI.hbar(b.katlar.slice(0, 12).map((k) => ({ label: k.kat, value: k.toplam, metric: 'Toplam m²' })), { fmt: (v) => fmtNum(v) }); ch.style.marginTop = '16px'; host.appendChild(ch); } },
        ] }); w.querySelector('[data-side]').appendChild(mapCard(b.lat, b.lng, b.ad)); } },
        { label: 'Bağlı Gayrimenkuller', count: gms.length, render: (h) => h.appendChild(card('Binaya Bağlı Gayrimenkuller', miniTable([{ l: 'Gayrimenkul No', f: (r) => `<span class="cell-link">${esc(r.no)}</span>` }, { l: 'Tür', f: (r) => esc(r.tur) }, { l: 'Sorumlu Şube', f: (r) => esc(r.sorumluSube) }, { l: 'Kullanım', f: (r) => badge(r.kullanim) }, { l: 'Mülkiyet', f: (r) => badge(r.mulkiyet) }, { l: 'Alan (m²)', right: true, f: (r) => fmtNum(r.alan) }], gms, { onRow: (r) => go(`#/r/gm/${r.no}`) }), { flush: true })) },
        { label: 'Şube ve Birimler', count: units.length, render: (h) => h.appendChild(card('Binadaki Şube ve Birimler', miniTable([{ l: 'Kod', f: (r) => `<span class="cell-link">${esc(r.kod)}</span>` }, { l: 'Şube/Birim Adı', f: (r) => `<b>${esc(r.ad)}</b>` }, { l: 'Tip', f: (r) => esc(r.tip) }, { l: 'Konsept', f: (r) => esc(r.konsept) }, { l: 'Erişilebilirlik', f: (r) => scoreCell(accScore(r)) }, { l: 'Açılış', f: (r) => fmtDate(r.acilis) }], units, { onRow: (r) => go(`#/r/sube/${r.kod}`) }), { flush: true })) },
        { label: 'Gayrimenkul Bölümleri', count: bol.length, render: (h) => { const cols = [{ l: 'Gayrimenkul No', f: (r) => esc(r.gayrimenkulNo) }, { l: 'Alan Kullanım Türü', f: (r) => esc(r.alanTuru) }, { l: 'Şube/Birim Adı', f: (r) => esc(r.birimAdi) }, { l: 'Şube/Birim Kodu', f: (r) => esc(r.birimKodu) }, { l: 'Kat No', f: (r) => esc(r.katNo) }, { l: 'Toplam Kat Alanı', right: true, f: (r) => fmtNum(r.toplam) }, { l: 'Kullanım Alanı', right: true, f: (r) => fmtNum(r.kullanim) }, { l: 'Durum', f: (r) => badge(r.durum) }, { l: 'Yerleştiği', f: (r) => fmtDate(r.yerlesme) }, { l: 'Boşalttığı', f: (r) => fmtDate(r.bosaltma) }]; h.appendChild(card('Aktif Gayrimenkul Bölümleri Kullanım Listesi', miniTable(cols, bol.filter((x) => x.aktif)), { flush: true, actions: `<button class="btn btn-sm" data-xl>${icon('download', 'sm')}Excel'e gönder</button>` })); h.appendChild(el('<div style="height:16px"></div>')); h.appendChild(card('Pasif Gayrimenkul Bölümleri Kullanım Listesi', miniTable(cols, bol.filter((x) => !x.aktif)), { flush: true })); h.querySelector('[data-xl]').onclick = () => UI.exportCSV(`${b.ad}-bolumler`, COLS.bolumler, bol); } },
        { label: 'Projeler', count: pr.length, render: (h) => h.appendChild(card('Projeler', miniTable([{ l: 'Kod', f: (r) => `<span class="cell-link">${esc(r.kod)}</span>` }, { l: 'Proje Adı', f: (r) => esc(r.ad) }, { l: 'Tür', f: (r) => esc(r.tur) }, { l: 'Statü', f: (r) => badge(r.statu) }, { l: 'Başlangıç', f: (r) => fmtDate(r.baslangic) }, { l: 'Bütçe', right: true, f: (r) => fmtMoney(r.butce) }], pr, { onRow: (r) => go(`#/r/proje/${r.kod}`) }), { flush: true })) },
      ],
    });
  }


  /* ---------------- Sabit kıymetler raporu (şube kartı ve şube kullanıcısı ekranı) ---------------- */
  function sabitKiymetPanel(kod) {
    const xs = DB.sabitKiymet.filter((x) => String(x.subeKod) === String(kod));
    const w = el('<div></div>'); w.dataset.skpanel = kod; const gonder = ME.tip !== 'Şube' && xs.length > 0; // şube kullanıcısı yalnızca görüntüler
    w.appendChild(el(`<div class="grid g-4" style="margin-bottom:16px">${kpi('Kıymet Kalemi', fmtInt(xs.length), { ic: 'layers' })}${kpi('Toplam Adet', fmtInt(sumBy(xs, (x) => x.adet)), { ic: 'grid' })}${kpi('Edinim Maliyeti', fmtMoney(sumBy(xs, (x) => x.maliyet)), { ic: 'wallet' })}${kpi('Net Defter Değeri', fmtMoney(sumBy(xs, (x) => x.netDeger)), { ic: 'receipt', foot: `Birikmiş amortisman ${fmtMoney(sumBy(xs, (x) => x.birikmisAmortisman))}` })}</div>`));
    if (xs.length) { const g = el('<div class="grid g-2" style="margin-bottom:16px"></div>'); g.appendChild(card('Kategoriye Göre Net Değer', UI.hbar(groupSum(xs, (x) => x.kategori, (x) => x.netDeger).map((x) => ({ ...x, metric: 'Net değer' })), { fmt: (v) => fmtMoney(v) }))); g.appendChild(card('Duruma Göre', UI.donut(groupCount(xs, (x) => x.durum)))); w.appendChild(g); }
    const cols = COLS.sabitKiymet.filter((c) => !['subeKod', 'subeAdi', 'id', 'aktarimTarihi'].includes(c.key));
    const c = card(`Sabit Kıymetler Raporu <span class="count-pill">${xs.length}</span>`, miniTable((gonder ? [{ l: '', f: MENKUL.secimKutusu }] : []).concat(cols.map((cc) => ({ l: cc.label, right: ['money', 'int'].includes(cc.type), f: (r) => (cc.type === 'badge' ? badge(r[cc.key]) : esc(UI.cellText(cc, r))) }))), xs, { foot: `<td colspan="${cols.findIndex((cc) => cc.key === 'maliyet') + (gonder ? 1 : 0)}">Toplam</td>${cols.slice(cols.findIndex((cc) => cc.key === 'maliyet')).map((cc) => `<td class="right num">${['money'].includes(cc.type) ? fmtMoney(sumBy(xs, (x) => x[cc.key])) : ''}</td>`).join('')}` }), { flush: true, actions: `${gonder ? `<button class="btn btn-sm btn-primary" data-skgon disabled>${icon('send', 'sm')}Seçilenleri Gönder</button>` : ''}<button class="btn btn-sm" data-skx>${icon('download', 'sm')}Excel'e Aktar</button>` });
    c.querySelector('[data-skx]').onclick = () => UI.exportCSV(`Sabit Kıymetler - ${kod}`, COLS.sabitKiymet, xs);
    // Gönderimden sonra yalnızca bu bölüm ve sekme sayısı yenilenir
    if (gonder) MENKUL.secimBagla(c, () => { const e = document.querySelector('[data-skpanel]'); if (!e || e.dataset.skpanel !== String(kod)) return; const y = sabitKiymetPanel(kod); e.replaceWith(y); const tc = [...document.querySelectorAll('.tabs [data-tab]')].find((b) => /Sabit Kıymetler/.test(b.textContent)); if (tc && tc.querySelector('.tcount')) tc.querySelector('.tcount').textContent = DB.sabitKiymet.filter((x) => String(x.subeKod) === String(kod)).length; });
    w.appendChild(c);
    return w;
  }
  const reklamPanel = (s) => { const isikli = sumBy(s.reklamlar.filter((r) => r.isikli === 'Işıklı'), (r) => r.beyan); const isiksiz = sumBy(s.reklamlar.filter((r) => r.isikli !== 'Işıklı'), (r) => r.beyan); return card(`Şube Reklam Bilgileri <span class="count-pill">${s.reklamlar.length}</span>`, miniTable([{ l: 'Reklam Tipi', f: (r) => esc(r.tip) }, { l: 'Boy (m)', right: true, f: (r) => fmtNum(r.boy) }, { l: 'En (m)', right: true, f: (r) => fmtNum(r.en) }, { l: 'Tek/Çift Yön', f: (r) => esc(r.yon) }, { l: 'Işıklı/Işıksız', f: (r) => badge(r.isikli, r.isikli === 'Işıklı' ? 'info' : '') }, { l: 'Beyan Toplam Alan (m²)', right: true, f: (r) => fmtNum(r.beyan) }], s.reklamlar, { foot: `<td colspan="5">Işıklı toplam: <b class="num">${fmtNum(isikli)} m²</b> · Işıksız toplam: <b class="num">${fmtNum(isiksiz)} m²</b></td><td class="right num">${fmtNum(isikli + isiksiz)}</td>` }), { flush: true }); };

  /* ---------------- Şube kartı ---------------- */
  function renderSube(root, kod, params = {}) {
    const s = DB.get('subeler', kod); if (!s) { root.innerHTML = notFound(); return; }
    APP.addRecent(`#/r/sube/${kod}`, s.ad, `Şube kartı ${kod}`, 'store');
    const b = DB.get('binalar', s.binaId); const score = accScore(s);
    const bol = DB.bolumler.filter((x) => x.birimKodu === kod); const tal = DB.talepler.filter((t) => t.subeKod === kod); const gor = DB.gorevler.filter((g) => g.servis === s.ad);
    const isikli = sumBy(s.reklamlar.filter((r) => r.isikli === 'Işıklı'), (r) => r.beyan); const isiksiz = sumBy(s.reklamlar.filter((r) => r.isikli !== 'Işıklı'), (r) => r.beyan);
    detailPage(root, {
      route: `#/r/sube/${kod}`, ic: 'store', initial: { foto: 1, sabit: 5, plan: 6, yangin: 7 }[params.tab] || 0, title: `${kod} · ${s.ad}`, favTitle: s.ad,
      crumbs: [{ label: 'Ana Sayfa', href: '#/' }, { label: 'Emlak Yönetimi', href: '#/m/emlak/sube-kartlari' }, { label: 'Şube Kartları', href: '#/m/emlak/sube-kartlari' }, { label: kod }],
      meta: `<span class="tag">${esc(s.tip)}</span>${badge(s.aktif ? 'Aktif' : 'Kapalı', s.aktif ? 'success' : 'danger')}${badge(s.mulkiyet)}${s.konsept ? `<span class="tag">Konsept ${esc(s.konsept)}</span>` : ''}<span>${icon('pin', 'sm')} ${esc(s.ilce)}/${esc(s.il)}</span>`,
      actions: `${b ? `<a class="btn" href="#/r/bina/${b.id}">${icon('building', 'sm')}Bina kartı</a>` : ''}<button class="btn btn-primary" data-newtalep>${icon('plus', 'sm')}Talep oluştur</button>`,
      kpis: kpi('Erişilebilirlik skoru', score == null ? '—' : `%${score}`, { ic: 'access', tone: scoreTone(score), foot: 'Engelli erişim kriterlerine göre' }) + kpi('Kullanım alanı', `${fmtNum(sumBy(bol, (x) => x.kullanim))} m²`, { ic: 'layers', foot: `${bol.length} bölüm` }) + kpi('Açık talepler', tal.filter((t) => t.durum === 'Açık').length, { ic: 'wrench', tone: 'warning', foot: `Toplam ${tal.length} talep` }) + kpi('Reklam alanı', `${fmtNum(isikli + isiksiz)} m²`, { ic: 'flag', foot: `${s.reklamlar.length} reklam unsuru` }),
      tabs: [
        { label: 'Şube/Birim Bilgileri', render: (h) => { const w = el('<div class="grid g-main"><div data-ed></div><div class="stack" data-side></div></div>'); h.appendChild(w); editable(w.querySelector('[data-ed]'), { ds: 'subeler', id: kod, rec: s, sections: [
          { title: 'Şube/Birim Bilgileri', icon: 'info', fields: [{ k: 'kod', l: 'Şube/Birim Kodu', ro: true }, { k: 'ad', l: 'Şube/Birim Adı', ro: true }, { k: 'anaSube', l: 'Ana Şube/Bölüm' }, { k: 'tip', l: 'Şube/Birim Tipi', t: 'select', o: ['ŞUBE', 'BÖLGE', 'GM BİRİMİ'] }, { k: 'acilis', l: 'Açılış Tarihi', t: 'date' }, { k: 'kapanis', l: 'Kapanış Tarihi', t: 'date' }, { k: 'aktif', l: 'Aktif', t: 'bool' }, { k: 'mulkiyet', l: 'Mülkiyet Durumu', ro: true }] },
          { title: 'Adres Bilgileri', icon: 'pin', fields: [{ k: 'il', l: 'İl', ro: true }, { k: 'ilce', l: 'İlçe', ro: true }, { k: 'adres', l: 'Adres', t: 'textarea', span: true }] },
          { title: 'Mimari Bilgiler', icon: 'building', fields: [{ k: 'konsept', l: 'Konsept Tipi', t: 'select', o: ['SŞT', 'SŞT_D', 'ŞDP', 'ŞDP_D', 'TCYT', 'Özel', 'SŞT_Oturmalı'], empty: true }, { k: 'sonTadilat', l: 'Son Tadilat Tarihi', t: 'date' }, { k: 'sorumluMimar', l: 'Sorumlu Mimar', t: 'select', o: DB.KISI.mimarlar(), empty: true }, { k: 'kasaOdasi', l: 'Kasa Odası', t: 'select', o: ['Zırhlı', 'Zırhsız'] }, { k: 'girisKapisi', l: 'Şube/Birim Giriş Kapısı Yönü', t: 'select', o: ['İçeri', 'Dışarı'] }, { k: 'calismaRuhsati', l: 'Çalışma Ruhsatı', t: 'yn', o: ['Evet', 'Hayır', 'Veri Yok'] }, { k: 'kiralikKasa', l: 'Kiralık Kasa Odası', t: 'bool' }, { k: 'kepenk', l: 'Kepenk', t: 'bool' }, { k: 'kursunGecirmezCam', l: 'Kurşun Geçirmez Cam', t: 'bool' }, { k: 'acilKacisKapisi', l: 'Acil Durum Kaçış Kapısı', t: 'bool' }, { k: 'acilKacisPenceresi', l: 'Acil Durum Kaçış Penceresi', t: 'bool' }, { k: 'aciklama', l: 'Açıklama', t: 'textarea', span: true }] },
        ] }); w.querySelector('[data-side]').appendChild(mapCard(s.lat, s.lng, s.ad)); } },
        { label: 'Şube Fotoğrafları', count: EKLER.fotoCount('subeler', kod), render: (h) => h.appendChild(EKLER.fotoPanel('subeler', kod, { readOnly: !can('binaSube'), onChange: () => { const tc = root.querySelector('.tabs [data-tab="1"] .tcount'); if (tc) tc.textContent = EKLER.fotoCount('subeler', kod); kapakYaz(root, kod); } })) },
        { label: 'Erişilebilirlik', render: (h) => {
          const items = ACC.map(([k, l, pos]) => { const v = s[k]; const st = !v || v === 'Veri Yok' ? 'na' : (v === 'Var') === pos ? 'ok' : 'no'; return { k, l, v: v || 'Veri Yok', st }; });
          const miss = items.filter((x) => x.st === 'no');
          const c = card('Engelli Erişim Değerlendirmesi', `<div class="score"><div class="score-ring" style="--p:${score || 0};--c:var(--${scoreTone(score) || 'border'})"><div>${score == null ? '—' : score}</div></div><div><b style="font-size:16px">${score == null ? 'Yeterli veri yok' : score >= 70 ? 'İyi düzeyde' : score >= 40 ? 'Geliştirilmeli' : 'Kritik eksikler var'}</b><p class="muted" style="margin:4px 0 0">10 kriter üzerinden, bilinen değerlere göre hesaplanır. ${miss.length} kriterde iyileştirme gerekiyor.</p></div></div><div class="acc-list" style="margin-top:18px">${items.map((x) => `<div class="acc-item"><span class="${x.st}-ic">${icon(x.st === 'ok' ? 'checkCircle' : x.st === 'no' ? 'xCircle' : 'minusCircle')}</span><span>${esc(x.l)}</span><span class="st muted">${esc(x.v)}</span></div>`).join('')}</div>`);
          h.appendChild(c);
          if (miss.length) { h.appendChild(el('<div style="height:16px"></div>')); const m = card('Önerilen aksiyonlar', `<ul class="list-plain">${miss.map((x) => `<li><span class="li-ic">${icon('wrench', 'sm')}</span><div class="li-t"><b>${esc(x.l)}</b><small>Uygun hale getirilmesi için iyileştirme talebi oluşturun</small></div><button class="btn btn-sm" data-fix="${esc(x.l)}">Talep oluştur</button></li>`).join('')}</ul>`, { flush: true }); h.appendChild(m); m.addEventListener('click', (e) => { const bt = e.target.closest('[data-fix]'); if (bt) APP.newTalep({ sube: s.ad, kategori: 'İnşaat', konu: `Erişilebilirlik iyileştirmesi: ${bt.dataset.fix}`, oncelik: 'Yüksek' }); }); }
        } },
        { label: 'Reklam Bilgileri', count: s.reklamlar.length, render: (h) => h.appendChild(card('Şube Reklam Bilgileri', miniTable([{ l: 'Reklam Tipi', f: (r) => esc(r.tip) }, { l: 'Boy (m)', right: true, f: (r) => fmtNum(r.boy) }, { l: 'En (m)', right: true, f: (r) => fmtNum(r.en) }, { l: 'Tek/Çift Yön', f: (r) => esc(r.yon) }, { l: 'Işıklı/Işıksız', f: (r) => badge(r.isikli, r.isikli === 'Işıklı' ? 'info' : '') }, { l: 'Beyan Toplam Alan (m²)', right: true, f: (r) => fmtNum(r.beyan) }], s.reklamlar, { foot: `<td colspan="5">Işıklı toplam: <b class="num">${fmtNum(isikli)} m²</b> · Işıksız toplam: <b class="num">${fmtNum(isiksiz)} m²</b></td><td class="right num">${fmtNum(isikli + isiksiz)}</td>` }), { flush: true })) },
        { label: 'Kullanım Alanları', count: bol.length, render: (h) => h.appendChild(card('Kat Bazında Kullanım Alanları', miniTable([{ l: 'Bina', f: (r) => esc(r.binaAdi) }, { l: 'Gayrimenkul No', f: (r) => esc(r.gayrimenkulNo) }, { l: 'Kat No', f: (r) => esc(r.katNo) }, { l: 'Alan Türü', f: (r) => esc(r.alanTuru) }, { l: 'Kullanım Alanı (m²)', right: true, f: (r) => fmtNum(r.kullanim) }, { l: 'Durum', f: (r) => badge(r.durum) }], bol), { flush: true })) },
        { label: 'Sabit Kıymetler', count: DB.sabitKiymet.filter((x) => String(x.subeKod) === String(kod)).length, render: (h) => h.appendChild(sabitKiymetPanel(kod)) },
        { label: 'Planlar', count: window.EKLER ? EKLER.planCount('subeler', kod) : 0, render: (h) => { h.appendChild(el(`<p class="muted" style="margin:0 0 12px">Kat planları, tahliye planları ve erişilebilirlik planları PDF olarak yüklenir; şube kullanıcıları da görüntüleyebilir.</p>`)); h.appendChild(EKLER.planPanel('subeler', kod, { readOnly: !can('binaSube') })); } },
        { label: 'Yangın Yönetmeliği', render: (h) => h.appendChild(YANGIN.panel(s)) },
        { label: 'Talepler & Görevler', count: tal.length, render: (h) => { h.appendChild(card('Talepler', miniTable([{ l: 'Talep No', f: (r) => `<span class="cell-link">${esc(r.talepNo)}</span>` }, { l: 'Tarih', f: (r) => fmtDate(r.tarih) }, { l: 'Konu', f: (r) => esc(r.konu) }, { l: 'Öncelik', f: (r) => badge(r.oncelik) }, { l: 'Durum', f: (r) => badge(r.durum) }], tal.slice(0, 30), { onRow: (r) => recordDrawer('talepler', r) }), { flush: true })); h.appendChild(el('<div style="height:16px"></div>')); h.appendChild(card('Görevler', miniTable([{ l: 'Görev No', f: (r) => `<span class="cell-link">${esc(r.gorevNo)}</span>` }, { l: 'Firma', f: (r) => esc(r.firma) }, { l: 'Statü', f: (r) => badge(r.statu) }, { l: 'Hedef', f: (r) => hedefCell(r) }, { l: 'Hakediş', right: true, f: (r) => fmtMoney(r.hakedis) }], gor.slice(0, 30), { onRow: (r) => go(`#/r/gorev/${r.gorevNo}`) }), { flush: true })); } },
      ],
    });
    root.querySelector('[data-newtalep]').onclick = () => APP.newTalep({ sube: s.ad }); kapakYaz(root, kod);
  }
  // Kapak fotoğrafı şube kartı başlığındaki simgenin yerinde görünür
  async function kapakYaz(root, kod) {
    const d = root.querySelector('.detail-icon'); if (!d) return; const u = await EKLER.kapakUrl('subeler', kod); 
    if (u) { d.innerHTML = `<img src="${u}" alt="Şube kapak fotoğrafı">`; const im = d.firstChild; im.onload = im.onerror = () => URL.revokeObjectURL(u); d.classList.add('foto'); } else { d.innerHTML = icon('store', 'lg'); d.classList.remove('foto'); }
  }

  /* ---------------- Proje zaman çizelgesi, tadilat programı ve tadilat maili ----------------
     Zaman çizelgesine elle kayıt girilir (şap, söküm, reklam, mobilya…). Projeye bağlı Kibele talepleri proje numarasıyla
     eşleşir; tarihi girilince çizelgede yerini alır. Tadilat programı kuralı (hizmete başlamadan önceki son hafta sonu):
     Cuma mobilya, reklam, folyo, perde · Cumartesi elektrik, mekanik, kiralık kasa · Pazar BT ve inşaat ekibi · Pazar akşamı temizlik. */
  const ZTUR = ['Kibele Sipariş', 'Reklam', 'Mobilya', 'Folyo', 'Perde', 'Kiralık Kasa', 'Elektrik', 'Mekanik', 'BT', 'Bankamatik', 'DHB', 'İnşaat', 'Şap', 'Temizlik', 'Diğer'];
  const ZIC = { 'Kibele Sipariş': ['cart', '#2a78d6'], Reklam: ['flag', '#eb6834'], Mobilya: ['grid', '#1baf7a'], Folyo: ['layers', '#c98500'], Perde: ['columns', '#e87ba4'], 'Kiralık Kasa': ['lock', '#6250d6'], Elektrik: ['zap', '#d99a00'], Mekanik: ['sliders', '#199e70'], BT: ['monitor', '#3987e5'], Bankamatik: ['wallet', '#2a9d8f'], DHB: ['headset', '#8e5bd6'], İnşaat: ['crane', '#9a6b2f'], Şap: ['layers', '#7a7f8c'], Temizlik: ['checkCircle', '#0e9f9f'], Diğer: ['dot', '#7a7f8c'], Proje: ['flag', '#5b7fc7'] };
  const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const gunAdi = (d) => (d && GUNLER[new Date(`${d}T12:00`).getDay()]) || '';
  const fmtGun = (d) => (d ? `${fmtDate(d)} ${gunAdi(d)}` : '');
  const addD = (d, n) => { const x = new Date(`${d}T12:00`); x.setDate(x.getDate() + n); return DB.iso(x); };
  const PROGRAM = [['Reklam', 'cuma', 'Reklam uygulaması'], ['Mobilya', 'cuma', 'Mobilya montajı'], ['Folyo', 'cuma', 'Folyo uygulaması'], ['Perde', 'cuma', 'Perde montajı'], ['Elektrik', 'cmt', 'Elektrik işleri'], ['Mekanik', 'cmt', 'Mekanik işler'], ['Kiralık Kasa', 'cmt', 'Kiralık kasa montajı'], ['BT', 'pazar', 'BT kurulumu'], ['İnşaat', 'pazar', 'İnşaat işlerinin tamamlanması'], ['Temizlik', 'pazar', 'Tadilat sonrası temizlik']];
  const PGUN = { cuma: 'Cuma', cmt: 'Cumartesi', pazar: 'Pazar' };
  // Hizmete başlama tarihinden önceki son Pazar ve öncesindeki Cuma / Cumartesi
  function programDays(hb) {
    if (!hb || Number.isNaN(new Date(`${hb}T12:00`).getTime())) return null; let sun = addD(hb, -1); while (new Date(`${sun}T12:00`).getDay() !== 0) sun = addD(sun, -1);
    return { cuma: addD(sun, -2), cmt: addD(sun, -1), pazar: sun };
  }
  const turOf = (txt) => { const n = UI.norm(txt); const m = [['reklam', 'Reklam'], ['tabela', 'Reklam'], ['totem', 'Reklam'], ['mobilya', 'Mobilya'], ['koltuk', 'Mobilya'], ['masa', 'Mobilya'], ['banko', 'Mobilya'], ['folyo', 'Folyo'], ['perde', 'Perde'], ['kasa', 'Kiralık Kasa'], ['klima', 'Mekanik'], ['vrf', 'Mekanik'], ['aydinlatma', 'Elektrik'], ['led', 'Elektrik'], ['ups', 'Elektrik']].find(([k]) => n.includes(k)); return m ? m[1] : 'Kibele Sipariş'; };
  const uOf = (ad) => DB.grup('kullanicilar', 'ad', ad)[0] || null;
  const TM_DEF = { yonetici: 'yoneticiler@kurum.example', bt: 'bt.birimi@kurum.example', mekanik: 'mekanik.grup@kurum.example', elektrik: 'elektrik.grup@kurum.example', insaat: 'insaat.grup@kurum.example' };
  const TM_L = { yonetici: 'Yöneticiler', bt: 'BT Birimi', mekanik: 'Mekanik Grup', elektrik: 'Elektrik Grup', insaat: 'İnşaat Grup' };
  const tmCfg = () => ({ ...TM_DEF, ...DB.LS.get('tadilat.alicilar', {}) });
  const subeAdOf = (p) => String(p.kullanici || p.binaAdi || '').replace(/\s*Şubesi$/i, '').trim();
  const zList = (p) => (Array.isArray(p.zaman) ? p.zaman : []);
  const kibeleOf = (p) => DB.grup('satinAlma', 'projeKod', p.kod).slice();
  const saveZ = (p, list, msg) => { DB.update('projeler', p.kod, { zaman: list }); if (msg) APP.undoToast(msg, () => APP.rerender()); };
  // Zaman çizelgesi kaydı ekle / düzenle
  function zamanDialog(p, z0, pre = {}, onDone) { if (!can('insaat')) { YETKI.deny('insaat'); return; } if (window.KILIT) return KILIT.sar('projeler', p.kod, p.ad, () => zamanDialog0(p, z0, pre, onDone)); return zamanDialog0(p, z0, pre, onDone); }
  function zamanDialog0(p, z0, pre = {}, onDone) {
    if (!can('insaat')) { YETKI.deny('insaat'); return; }
    const z = z0 || { id: 'Z' + Date.now().toString(36), tur: pre.tur || 'Diğer', baslik: pre.baslik || '', tarih: pre.tarih || '', saat: pre.saat || '', firma: pre.firma || '', eposta: pre.eposta || '', talNo: pre.talNo || '', not: '', durum: 'Planlandı' };
    const forms = kibeleOf(p);
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `${z0 ? `<button class="btn btn-danger" data-del style="margin-right:auto">${icon('trash', 'sm')}Sil</button>` : ''}<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('save', 'sm')}${z0 ? 'Kaydet' : 'Çizelgeye Ekle'}</button>`;
    const m = modal({ title: z0 ? 'Zaman Çizelgesi Kaydı' : 'Zaman Çizelgesine Ekle', icon: 'calendar', wide: true, body: `<div class="form-grid">
      <div class="field"><label for="zt_t">Tür</label><select class="select" id="zt_t">${ZTUR.map((x) => `<option ${x === z.tur ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
      <div class="field"><label for="zt_d">Tarih <span class="req">*</span></label><input class="input" type="date" id="zt_d" value="${esc(z.tarih)}"><small class="muted" data-gun>${esc(gunAdi(z.tarih))}</small></div>
      <div class="field"><label for="zt_bt">Bitiş <small class="muted">(birkaç gün sürüyorsa)</small></label><input class="input" type="date" id="zt_bt" value="${esc(z.bitis || '')}"></div>
      <div class="field span-2"><label for="zt_b">Ne yapılacak? <span class="req">*</span></label><input class="input" id="zt_b" value="${esc(z.baslik)}" placeholder="Örn. Şap atılacak, mobilya montajı, folyo uygulaması"></div>
      <div class="field"><label for="zt_s">Saat / Zaman</label><input class="input" id="zt_s" value="${esc(z.saat)}" placeholder="Örn. Akşam, 09:00"></div>
      <div class="field"><label for="zt_k">İlgili Kibele Talebi</label><select class="select" id="zt_k"><option value="">Yok</option>${forms.map((s) => `<option value="${esc(s.talNo)}" ${s.talNo === z.talNo ? 'selected' : ''}>${esc(s.talNo)} · ${esc(s.konu)}</option>`).join('')}${z.talNo && !forms.some((s) => s.talNo === z.talNo) ? `<option selected>${esc(z.talNo)}</option>` : ''}</select></div>
      <div class="field"><label for="zt_f">Firma</label><input class="input" id="zt_f" value="${esc(z.firma)}" placeholder="Siparişin verildiği firma" list="zt_fl"><datalist id="zt_fl">${DB.tedarikciler.slice(0, 80).map((t) => `<option value="${esc(t.ad)}">`).join('')}</datalist></div>
      <div class="field"><label for="zt_e">Firma E-posta <small class="muted">(tadilat mailine eklenir)</small></label><input class="input" id="zt_e" type="email" value="${esc(z.eposta)}"></div>
      <div class="field"><label for="zt_u">Durum</label><select class="select" id="zt_u">${['Planlandı', 'Tamamlandı', 'Ertelendi', 'İptal'].map((x) => `<option ${x === z.durum ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      <div class="field span-2"><label for="zt_n">Not</label><textarea class="textarea" id="zt_n">${esc(z.not)}</textarea></div></div>`, foot });
    const q = (s) => m.el.querySelector(s);
    q('#zt_d').oninput = () => { q('[data-gun]').textContent = gunAdi(q('#zt_d').value); };
    q('#zt_f').onchange = () => { const t = DB.tedarikciler.find((x) => x.ad === q('#zt_f').value); if (t && !q('#zt_e').value) q('#zt_e').value = t.eposta || ''; };
    q('#zt_k').onchange = () => { const s = DB.get('satinAlma', q('#zt_k').value); if (s && !q('#zt_b').value.trim()) { q('#zt_b').value = String(s.konu).split(' - ').pop(); q('#zt_t').value = turOf(s.konu); } };
    const del = foot.querySelector('[data-del]'); if (del) del.onclick = () => { saveZ(p, zList(p).filter((x) => x.id !== z.id), 'Kayıt zaman çizelgesinden silindi'); m.close(); onDone && onDone(); };
    foot.querySelector('[data-ok]').onclick = () => {
      const bt = q('#zt_bt').value;
      const rec = { ...z, tur: q('#zt_t').value, tarih: q('#zt_d').value, bitis: bt && bt > q('#zt_d').value ? bt : '', baslik: q('#zt_b').value.trim(), saat: q('#zt_s').value.trim(), talNo: q('#zt_k').value, firma: q('#zt_f').value.trim(), eposta: q('#zt_e').value.trim(), durum: q('#zt_u').value, not: q('#zt_n').value.trim() };
      let bad = false; if (!rec.tarih) { q('#zt_d').classList.add('invalid'); bad = true; } if (rec.baslik.length < 2) { q('#zt_b').classList.add('invalid'); bad = true; } if (bad) { toast('Tarih ve yapılacak işi girin', { type: 'error' }); return; }
      const list = zList(p).slice(); const i = list.findIndex((x) => x.id === z.id); if (i >= 0) list[i] = rec; else list.push(rec);
      saveZ(p, list, z0 ? 'Zaman çizelgesi kaydı güncellendi' : `<b>${esc(rec.baslik)}</b> ${fmtGun(rec.tarih)} tarihine eklendi`); m.close(); onDone && onDone();
    };
  }
  // Tadilat programı panosu: varsayılan Cuma / Cumartesi / Pazar; günler yeniden adlandırılır, eklenir (etaplı işler için özel tarih), silinir;
  // her iş başka güne taşınır (seçim kutusu veya sürükle-bırak) ya da programdan çıkarılır. Aynı türdeki yakın kayıtların tarihi güncellenir.
  function programDialog(p, onDone) { if (!can('insaat')) { YETKI.deny('insaat'); return; } if (window.KILIT) return KILIT.sar('projeler', p.kod, p.ad, () => programDialog0(p, onDone)); return programDialog0(p, onDone); }
  function programDialog0(p, onDone) {
    if (!can('insaat')) { YETKI.deny('insaat'); return; }
    let hb = p.hizmeteBaslama || '';
    const match = (list, tur, h, used) => list.find((x) => !used.has(x) && x.tur === tur && !['İptal', 'Tamamlandı'].includes(x.durum) && (x.prog || (h && x.tarih >= addD(h, -10))));
    const has = (tur) => match(zList(p), tur, hb, new Set());
    const uid = () => 'g' + Math.random().toString(36).slice(2, 8);
    const d0 = programDays(hb) || { cuma: '', cmt: '', pazar: '' };
    const saved = DB.LS.get(`program.${p.kod}`, null);
    let days, items;
    if (saved && saved.hb === hb && Array.isArray(saved.days)) { days = saved.days; items = saved.items; } else {
      days = Object.entries(PGUN).map(([k, l]) => ({ id: k, ad: l, tarih: d0[k], std: k, auto: true }));
      items = PROGRAM.map(([tur, gun, baslik]) => ({ id: uid(), tur, baslik, day: gun, on: true, saat: tur === 'Temizlik' ? 'Akşam' : '' }));
    }
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn btn-ghost" data-reset style="margin-right:auto">${icon('refresh', 'sm')}Varsayılana Dön</button><button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('zap', 'sm')}Programı Oluştur</button>`;
    const m = modal({ title: 'Tadilat Programı Oluştur', icon: 'zap', wide: true, body: `<p class="muted" style="margin-top:0">Varsayılan: hizmete başlamadan önceki son hafta sonu (<b>Cuma</b> mobilya, reklam, folyo, perde · <b>Cumartesi</b> elektrik, mekanik, kiralık kasa · <b>Pazar</b> BT, inşaat, akşam temizlik). Gün adlarını değiştirebilir, etaplı işler için <b>özel tarihli gün</b> ekleyebilir, işleri <b>sürükleyip bırakarak</b> veya gün seçim kutusundan başka güne taşıyabilir ya da kaldırabilirsiniz.</p>
      <div class="pb-top"><div class="field"><label for="pg_hb">Hizmete Başlama <span class="req">*</span></label><input class="input" type="date" id="pg_hb" value="${esc(hb)}"><small class="muted" data-g="hb">${esc(gunAdi(hb))}</small></div><button class="btn" type="button" data-addday>${icon('plus', 'sm')}Gün Ekle</button></div>
      <div class="pb-board" data-board></div>`, foot });
    const q = (x) => m.el.querySelector(x); const board = q('[data-board]');
    const dayOpts = (cur) => days.map((g) => `<option value="${esc(g.id)}" ${g.id === cur ? 'selected' : ''}>${esc(g.ad || 'Gün')}${g.tarih ? ` · ${fmtDate(g.tarih)}` : ''}</option>`).join('');
    function draw() {
      board.innerHTML = days.map((g) => { const xs = items.filter((x) => x.day === g.id); return `<div class="pb-col" data-day="${esc(g.id)}">
        <div class="pb-head"><input class="input pb-name" data-dname="${esc(g.id)}" value="${esc(g.ad)}" placeholder="Gün adı (ör. 2. Etap)" aria-label="Gün adı">${days.length > 1 ? `<button class="icon-btn sm" type="button" data-delday="${esc(g.id)}" title="Günü kaldır (işleri ilk güne taşınır)">${icon('x', 'sm')}</button>` : ''}</div>
        <div class="field" style="margin:0"><input class="input" type="date" data-ddate="${esc(g.id)}" value="${esc(g.tarih)}"><small class="muted">${esc(gunAdi(g.tarih)) || 'Tarih seçin'}</small></div>
        <div class="pb-items">${xs.map((x) => `<div class="pb-item ${x.on ? '' : 'off'}" data-item="${esc(x.id)}"><span class="pb-grip" title="Sürükleyerek başka güne taşıyın">${icon('grip', 'sm')}</span><label class="check"><input type="checkbox" data-on="${esc(x.id)}" ${x.on ? 'checked' : ''}> <span>${esc(x.tur)}${x.saat ? ` <small class="muted">(${esc(x.saat.toLowerCase())})</small>` : ''}${has(x.tur) ? ' <span class="badge info plain">güncellenir</span>' : ''}</span></label><select class="select select-sm" data-move="${esc(x.id)}" title="Başka güne taşı" aria-label="Gün">${dayOpts(g.id)}</select><button class="icon-btn sm" type="button" data-rm="${esc(x.id)}" title="Programdan kaldır">${icon('trash', 'sm')}</button></div>`).join('') || '<p class="muted pb-empty">İş yok. Başka günden taşıyın veya ekleyin.</p>'}</div>
        <div class="pb-add"><select class="select select-sm" data-addsel="${esc(g.id)}"><option value="">+ İş ekle…</option>${ZTUR.filter((t) => t !== 'Kibele Sipariş').map((t) => `<option>${esc(t)}</option>`).join('')}</select></div></div>`; }).join('');
    }
    const persist = () => DB.LS.set(`program.${p.kod}`, { hb, days, items });
    const relabel = (g) => { if (g.auto && g.tarih) g.ad = gunAdi(g.tarih); };
    board.addEventListener('change', (e) => {
      const t = e.target; const ds = t.dataset;
      if (ds.ddate) { const g = days.find((x) => x.id === ds.ddate); g.tarih = t.value; relabel(g); draw(); }
      else if (ds.on) { items.find((x) => x.id === ds.on).on = t.checked; draw(); }
      else if (ds.move) { items.find((x) => x.id === ds.move).day = t.value; draw(); }
      else if (ds.addsel && t.value) { const tur = t.value; const pr = PROGRAM.find((x) => x[0] === tur); items.push({ id: uid(), tur, baslik: pr ? pr[2] : tur, day: ds.addsel, on: true, saat: '' }); draw(); }
    });
    board.addEventListener('input', (e) => { const id = e.target.dataset.dname; if (id) { const g = days.find((x) => x.id === id); g.ad = e.target.value; g.auto = false; board.querySelectorAll('[data-move] option').forEach((o) => { if (o.value === id) o.textContent = `${g.ad || 'Gün'}${g.tarih ? ` · ${fmtDate(g.tarih)}` : ''}`; }); } });
    board.addEventListener('click', (e) => {
      const rm = e.target.closest('[data-rm]'); if (rm) { items = items.filter((x) => x.id !== rm.dataset.rm); draw(); return; }
      const dd = e.target.closest('[data-delday]'); if (dd) { const id = dd.dataset.delday; days = days.filter((x) => x.id !== id); items.forEach((x) => { if (x.day === id) x.day = days[0].id; }); draw(); }
    });
    // Sürükle-bırak (fare ve dokunmatik): işi tutup başka günün sütununa bırakın. Farede işin herhangi bir yerinden,
    // dokunmatik ekranda soldaki tutamaçtan sürüklenir; bırakılan sütun vurgulanır.
    let pd = null;
    board.addEventListener('pointerdown', (e) => {
      const it = e.target.closest('[data-item]'); if (!it || e.button !== 0 || e.target.closest('input, select, button')) return;
      const grip = e.target.closest('.pb-grip'); if (e.pointerType !== 'mouse' && !grip) return;
      pd = { id: it.dataset.item, el: it, x: e.clientX, y: e.clientY, on: false }; if (grip) e.preventDefault();
    });
    const hedefle = (x, y) => {
      if (!pd || !pd.on) return;
      pd.gh.style.transform = `translate(${x - 24}px, ${y - 18}px)`;
      const t = document.elementFromPoint(x, y); const c = t && t.closest('.pb-col');
      board.querySelectorAll('.pb-col.over').forEach((o) => { if (o !== c) o.classList.remove('over'); });
      pd.col = c && board.contains(c) ? c.dataset.day : null; if (pd.col) c.classList.add('over');
    };
    const esDikey = UI.edgeScroll(() => board.closest('.modal-body'), hedefle); const esYatay = UI.edgeScroll(() => board, hedefle);
    const pmove = (e) => {
      if (!board.isConnected) { off(); return; } if (!pd) return;
      if (!pd.on) { if (Math.hypot(e.clientX - pd.x, e.clientY - pd.y) < 5) return; pd.on = true; pd.gh = pd.el.cloneNode(true); pd.gh.classList.add('pb-ghost'); pd.gh.style.width = `${pd.el.offsetWidth}px`; document.body.appendChild(pd.gh); pd.el.classList.add('pb-src'); }
      e.preventDefault(); esDikey.move(e.clientX, e.clientY); esYatay.move(e.clientX, e.clientY); hedefle(e.clientX, e.clientY);
    };
    const pup = (ue) => { esDikey.stop(); esYatay.stop(); if (!pd) return; const p = pd; pd = null; if (!p.on) return; if (ue && ue.type === 'pointercancel') p.col = null; p.gh.remove(); p.el.classList.remove('pb-src'); board.querySelectorAll('.pb-col.over').forEach((x) => x.classList.remove('over')); if (p.col) { const it = items.find((x) => x.id === p.id); if (it.day !== p.col) { it.day = p.col; draw(); } } };
    const off = () => { esDikey.stop(); esYatay.stop(); window.removeEventListener('pointermove', pmove); window.removeEventListener('pointerup', pup); window.removeEventListener('pointercancel', pup); };
    window.addEventListener('pointermove', pmove, { passive: false }); window.addEventListener('pointerup', pup); window.addEventListener('pointercancel', pup);
    q('[data-addday]').onclick = () => { const last = days.map((g) => g.tarih).filter(Boolean).sort().pop(); const t = last ? addD(last, 7) : ''; days.push({ id: uid(), ad: `${days.filter((g) => !g.std).length + 2}. Etap`, tarih: t, auto: false }); draw(); board.lastElementChild.scrollIntoView({ block: 'nearest', inline: 'end', behavior: 'smooth' }); };
    q('#pg_hb').onchange = () => { hb = q('#pg_hb').value; q('[data-g="hb"]').textContent = gunAdi(hb); const nd = programDays(hb); if (nd) days.forEach((g) => { if (g.std) { g.tarih = nd[g.std]; relabel(g); } }); draw(); };
    foot.querySelector('[data-reset]').onclick = () => { DB.LS.del(`program.${p.kod}`); const nd = programDays(hb) || d0; days = Object.entries(PGUN).map(([k, l]) => ({ id: k, ad: l, tarih: nd[k], std: k, auto: true })); items = PROGRAM.map(([tur, gun, baslik]) => ({ id: uid(), tur, baslik, day: gun, on: true, saat: tur === 'Temizlik' ? 'Akşam' : '' })); draw(); };
    draw();
    foot.querySelector('[data-ok]').onclick = () => {
      if (!hb) { q('#pg_hb').classList.add('invalid'); toast('Hizmete başlama tarihini girin', { type: 'error' }); return; }
      const act = items.filter((x) => x.on); const noDate = act.filter((x) => !(days.find((g) => g.id === x.day) || {}).tarih);
      if (noDate.length) { toast(`Tarihi seçilmemiş gün var: ${noDate.map((x) => esc(x.tur)).join(', ')}`, { type: 'error' }); return; }
      const list = zList(p).map((x) => ({ ...x })); const forms = kibeleOf(p); const used = new Set(); let yeni = 0, guncel = 0;
      act.forEach((x) => {
        const g = days.find((y) => y.id === x.day); const gun = g.ad && g.ad !== gunAdi(g.tarih) ? g.ad : '';
        const ex = match(list, x.tur, hb, used);
        if (ex) { used.add(ex); ex.tarih = g.tarih; ex.prog = true; ex.gun = gun; if (x.saat) ex.saat = ex.saat || x.saat; guncel++; return; }
        const f = forms.find((s) => turOf(s.konu) === x.tur && !list.some((z) => z.talNo === s.talNo));
        const rec = { id: 'Z' + Date.now().toString(36) + yeni, tur: x.tur, baslik: x.baslik + (gun ? ` (${gun})` : ''), tarih: g.tarih, saat: x.saat, firma: '', eposta: '', talNo: f ? f.talNo : '', not: '', durum: 'Planlandı', prog: true, gun };
        list.push(rec); used.add(rec); yeni++;
      });
      persist();
      DB.update('projeler', p.kod, { zaman: list, ...(hb !== p.hizmeteBaslama ? { hizmeteBaslama: hb } : {}) });
      m.close(); APP.undoToast(`Tadilat programı oluşturuldu: ${yeni} yeni kayıt, ${guncel} kayıt güncellendi`, () => APP.rerender()); onDone && onDone();
    };
  }
  // Tadilat maili metni: alıcılar, konu ve gövde
  function tadilatMail(p) {
    const hb = p.hizmeteBaslama; const d = programDays(hb) || {}; const zs = zList(p).filter((x) => x.durum !== 'İptal');
    const of = (tur) => zs.filter((x) => x.tur === tur).sort((a, b) => (a.tarih < b.tarih ? 1 : -1))[0] || null;
    const dt = (tur, gun) => { const z = of(tur); return (z && z.tarih) || d[gun] || ''; };
    const sube = subeAdOf(p);
    // Tadilat maili altlığı: hizmete başlangıç, iş türü ve kapsamı, birimlere iş bitiş tarihleri, İGYB iletişim bilgileri
    const L = [];
    L.push('Merhaba,', '');
    L.push(`${sube} Şubesi hizmete başlangıç tarihi ${hb ? fmtDate(hb) : 'XX.XX.XXXX'}, iş türü ${p.tur || 'Tadilat'} olarak belirlenmiştir. İlgili iş kapsamında ${p.kapsam || 'mimari revizyon'} yapılacaktır.`, '');
    L.push(`●Şube: Şubenin ${d.cuma ? fmtGun(d.cuma) : '…'} günü mesai bitiminden itibaren açık tutulması, emniyet birimlerine ve alarm firmasına bilgi verilmesi, çalışma izninin alınması, kişisel eşyaların kaldırılması ve Pazar günü akşamı için temizlik organize edilmesi,`);
    // [etiket, zaman çizelgesi türü, program günü (her zaman yazılır) veya null (yalnızca kayıt varsa), ek not]
    [['Elektrik', 'Elektrik', 'cmt'], ['Mekanik', 'Mekanik', 'cmt'], ['BT', 'BT', 'pazar', " (NOT: Bu işlemler sebebiyle diğer alanlar etkileniyorsa BT'ye açıklayıcı şekilde revizyon bulutu ile bilgi verilmelidir.)"], ['Bankamatik', 'Bankamatik', null], ['DHB', 'DHB', null], ['Reklam', 'Reklam', null], ['Mobilya', 'Mobilya', null], ['Folyo', 'Folyo', null], ['Perde', 'Perde', null], ['Kasa', 'Kiralık Kasa', null], ['Yüklenici', 'İnşaat', 'pazar']].forEach(([lab, tur, gun, ek]) => {
      // Programdaki tüm kayıtlar (etaplı işlerde birden fazla tarih); yoksa en son kayıt veya varsayılan program günü
      const xs = zs.filter((x) => x.tur === tur && x.tarih); const px = xs.filter((x) => x.prog);
      const sec = px.length ? px : xs.length ? [xs.sort((a, b) => (a.tarih < b.tarih ? 1 : -1))[0]] : gun && d[gun] ? [{ tarih: d[gun] }] : [];
      const ts = [...new Set(sec.sort((a, b) => (a.tarih < b.tarih ? -1 : 1)).map((x) => `${fmtGun(x.tarih)}${x.gun && x.gun !== gunAdi(x.tarih) ? ` (${x.gun})` : ''}`))]; if (!ts.length) return;
      L.push(`●${lab}: ${ts.join(' ve ')} ${ts.length > 1 ? 'tarihlerinde' : 'tarihinde'} projeye göre işlemlerin tamamlanması,${ek || ''}`);
    });
    L.push('Konusunda bilgi edinilmesi ve gereği rica olunur.', '', 'İletişim');
    const kisi = (l, ad) => { const u = ad ? uOf(ad) : null; L.push(`${l}: ${ad || '—'}${u && u.telefon ? ` · ${u.telefon}` : ''}`); };
    kisi('İGYB Saha', p.tekniker); kisi('İGYB Mimari', p.mimar); kisi('İGYB Elektrik', p.elektrikMuh); kisi('İGYB Mekanik', p.makinaMuh); kisi('İGYB İnşaat', p.insaatMuh);
    L.push(`Yüklenici: ${p.insaatFirmasi || '—'}${p.insaatFirmaYetkili ? ` · ${p.insaatFirmaYetkili}` : ''}${p.insaatFirmaTel ? ` · ${p.insaatFirmaTel}` : ''}`);
    L.push('', 'EK: Mevcut ve Revize Durumu Gösteren Proje Dosyası JPEG & PDF Formatında', '', 'Saygılarımızla,');
    const c = tmCfg(); const subeU = DB.kullanicilar.filter((u) => u.tip === 'Şube' && String(u.subeKod) === String(p.kullaniciKodu) && u.eposta).map((u) => u.eposta);
    const to = [...new Set([c.yonetici, c.bt, c.mekanik, c.elektrik, c.insaat, ...zs.map((x) => x.eposta), p.insaatFirmaEposta, ...subeU].map((x) => String(x || '').trim()).filter(Boolean))];
    const cc = [...new Set([p.mimar, p.elektrikMuh, p.makinaMuh, p.insaatMuh, p.tekniker].map((ad) => (uOf(ad) || {}).eposta).filter(Boolean))];
    return { to, cc, konu: `${sube} Şubesi Tadilat Programı · Hizmete Başlama ${fmtDate(hb)}`, govde: L.join('\n') };
  }
  function markMail(p) { if (!can('insaat')) { YETKI.deny('insaat'); return false; } DB.update('projeler', p.kod, { tadilatMail: TODAY }); toast('Tadilat programı maili iletildi olarak işaretlendi; hatırlatmalar sonlandı'); APP.refreshNav(); return true; }
  function mailDialog(p) {
    if (!p.hizmeteBaslama) { toast('Önce projenin hizmete başlama tarihini girin veya Tadilat Programı Oluştur’u kullanın', { type: 'warn', ms: 6000 }); return; }
    const t = tadilatMail(p); const svc = !!(DB.LS.get('rapor.mail', {}) || {}).url;
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `${window.YETKI && YETKI.isAdmin() ? `<button class="btn btn-ghost" data-m="grp" style="margin-right:auto">${icon('users', 'sm')}Alıcı Grupları</button>` : '<span style="margin-right:auto"></span>'}<button class="btn" data-m="copy">${icon('copy', 'sm')}Kopyala</button><button class="btn" data-m="mailto">${icon('send', 'sm')}E-posta Uygulamasında Aç</button>${svc ? `<button class="btn" data-m="svc">${icon('send', 'sm')}E-posta Servisiyle Gönder</button>` : ''}<button class="btn btn-primary" data-m="done">${icon('checkCircle', 'sm')}İletildi Olarak İşaretle</button>`;
    const m = modal({ title: 'Tadilat Programı Maili', icon: 'send', wide: true, body: `${p.tadilatMail ? `<div class="notice" style="margin-bottom:12px">${icon('checkCircle', 'sm')}<span>Bu proje için tadilat maili ${fmtDate(p.tadilatMail)} tarihinde iletildi olarak işaretlenmiş.</span></div>` : ''}
      <div class="field"><label for="tm_to">Kime</label><textarea class="textarea" id="tm_to" rows="2">${esc(t.to.join('; '))}</textarea><small class="muted">BT, yöneticiler, mekanik, elektrik ve inşaat grupları, sipariş verilen firmalar, inşaat firması ve şube çalışanları</small></div>
      <div class="field"><label for="tm_cc">Bilgi (CC)</label><input class="input" id="tm_cc" value="${esc(t.cc.join('; '))}"></div>
      <div class="field"><label for="tm_k">Konu</label><input class="input" id="tm_k" value="${esc(t.konu)}"></div>
      <div class="field"><label for="tm_g">Mesaj</label><textarea class="textarea tm-body" id="tm_g" rows="18">${esc(t.govde)}</textarea></div>`, foot });
    const q = (s) => m.el.querySelector(s); const val = () => ({ to: q('#tm_to').value.trim(), cc: q('#tm_cc').value.trim(), konu: q('#tm_k').value.trim(), govde: q('#tm_g').value });
    foot.onclick = async (e) => {
      const b = e.target.closest('[data-m]'); if (!b) return; const a = b.dataset.m; const v = val();
      if (a === 'copy') UI.copyText(`Kime: ${v.to}\n${v.cc ? `Bilgi: ${v.cc}\n` : ''}Konu: ${v.konu}\n\n${v.govde}`, 'Mail metni panoya kopyalandı');
      if (a === 'mailto') { await UI.mailAc({ to: v.to, cc: v.cc, konu: v.konu, govde: v.govde }); toast('E-posta uygulamanız açıldı. Gönderdikten sonra iletildi olarak işaretleyin.', { action: 'İletildi Olarak İşaretle', onAction: () => { markMail(p); APP.rerender(); }, ms: 12000 }); }
      if (a === 'svc') { b.disabled = true; try { const st = await RAPOR.sendMail(v.to.split(/[;,]\s*/).concat(v.cc ? v.cc.split(/[;,]\s*/) : []).filter(Boolean).join(','), v.konu, v.govde); toast(`Tadilat maili ${esc(st)}`); if (markMail(p)) { m.close(); APP.rerender(); } } catch (err) { toast(esc(err.message), { type: 'error', ms: 6000 }); } b.disabled = false; }
      if (a === 'done') { if (markMail(p)) { m.close(); APP.rerender(); } }
      if (a === 'grp') {
        const c = tmCfg(); const f2 = document.createElement('div'); f2.style.display = 'contents'; f2.innerHTML = '<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>Kaydet</button>';
        const g = modal({ title: 'Tadilat Maili Alıcı Grupları', icon: 'users', body: `<p class="muted" style="margin-top:0">Grup e-posta adresleri her tadilat mailine otomatik eklenir. Bu tarayıcıda saklanır ve ayar dosyasıyla taşınır.</p>${Object.keys(TM_DEF).map((k) => `<div class="field"><label for="tg_${k}">${TM_L[k]}</label><input class="input" id="tg_${k}" value="${esc(c[k])}"></div>`).join('')}`, foot: f2 });
        f2.querySelector('[data-ok]').onclick = () => { const o = {}; Object.keys(TM_DEF).forEach((k) => { o[k] = g.el.querySelector(`#tg_${k}`).value.trim(); }); DB.LS.set('tadilat.alicilar', o); g.close(); q('#tm_to').value = tadilatMail(p).to.join('; '); toast('Alıcı grupları kaydedildi'); };
      }
    };
  }
  // Zaman çizelgesi sekmesi
  function zamanTab(h, p) {
    const draw = () => {
      h.innerHTML = '';
      const ok = can('insaat'); const hb = p.hizmeteBaslama; const pd = programDays(hb);
      const kalan = hb ? daysBetween(TODAY, hb) : null;
      const forms = kibeleOf(p); const linked = new Set(zList(p).map((x) => x.talNo).filter(Boolean)); const bekleyen = forms.filter((s) => !linked.has(s.talNo));
      const head = el(`<div class="card zt-head"><div class="card-body"><div class="zt-top"><div class="zt-hb"><span class="kpi-icon" style="width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:var(--primary-50);color:var(--primary)">${icon('flag')}</span><div><small class="muted">Hizmete Başlama</small><b>${hb ? fmtGun(hb) : 'Girilmedi'}</b>${hb && kalan >= 0 ? `<span class="badge ${kalan <= 7 ? 'warning' : 'info'} plain">${kalan === 0 ? 'Bugün' : `${kalan} gün kaldı`}</span>` : ''}</div></div>
        <div class="zt-mail ${p.tadilatMail ? 'ok' : hb && kalan >= 0 && kalan <= 14 ? 'warn' : ''}">${icon(p.tadilatMail ? 'checkCircle' : 'send', 'sm')}<span>${p.tadilatMail ? `Tadilat maili ${fmtDate(p.tadilatMail)} tarihinde iletildi` : 'Tadilat programı maili henüz iletilmedi'}</span></div>
        <span class="grow"></span><div class="row" style="gap:6px;flex-wrap:wrap">${ok ? `<button class="btn" data-z="add">${icon('plus', 'sm')}Kayıt Ekle</button><button class="btn" data-z="prog">${icon('zap', 'sm')}Tadilat Programı Oluştur</button>` : YETKI.lockHtml('insaat', 'Zaman çizelgesini düzenleme yetkiniz yok')}<button class="btn btn-primary" data-z="mail">${icon('send', 'sm')}Tadilat Maili Oluştur</button></div></div>
        ${bekleyen.length ? `<div class="zt-kibele"><small class="muted">${icon('cart', 'sm')} Proje numarasıyla eşleşen, tarihi girilmemiş Kibele talepleri:</small>${bekleyen.map((s) => `<span class="zt-kchip"><a href="#/r/sa/${esc(s.talNo)}">${esc(s.talNo)}</a> ${esc(String(s.konu).split(' - ').pop())} <small class="muted">· ${esc(s.durum)}</small>${ok ? `<button class="btn btn-sm" data-zk="${esc(s.talNo)}">${icon('calendar', 'sm')}Tarih Gir</button>` : ''}</span>`).join('')}</div>` : ''}</div></div>`);
      h.appendChild(head);
      // Tadilat hafta sonu panosu: Cuma · Cumartesi · Pazar · Hizmete Başlama
      if (pd) {
        const cols = [['cuma', 'Cuma', pd.cuma], ['cmt', 'Cumartesi', pd.cmt], ['pazar', 'Pazar', pd.pazar], ['hb', 'Hizmete Başlama', hb]];
        const items = (d) => zList(p).filter((x) => x.tarih === d && x.durum !== 'İptal');
        h.appendChild(el(`<div class="zt-week">${cols.map(([k, l, d]) => `<div class="zt-day ${k === 'hb' ? 'hb' : ''} ${d === TODAY ? 'today' : ''}"><div class="zt-dh"><b>${l}</b><small>${fmtDate(d)}</small></div>${k === 'hb' ? `<div class="zt-hbx">${icon('flag')}<span>${esc(subeAdOf(p))} hizmete başlıyor</span></div>` : items(d).map((x) => `<div class="zt-it" style="--zc:${(ZIC[x.tur] || ZIC.Diğer)[1]}" data-zid="${esc(x.id)}">${icon((ZIC[x.tur] || ZIC.Diğer)[0], 'sm')}<span><b>${esc(x.tur)}</b><small>${x.saat ? `${esc(x.saat)} · ` : ''}${esc(x.firma || x.baslik)}</small></span></div>`).join('') || '<small class="muted zt-none">Kayıt yok</small>'}</div>`).join('')}</div>`));
      }
      // Bu projenin Gantt görünümü (sürükle-bırak ile tarih değiştirilir)
      if (zList(p).length && window.GANTT) { const gh = document.createElement('div'); gh.className = 'gt-host'; h.appendChild(gh); GANTT.projects(gh, [p], { single: true, onRow: () => {}, onChange: () => { p = DB.get('projeler', p.kod) || p; draw(); } }); }
      // Dikey zaman çizelgesi: elle girilen kayıtlar + proje kilometre taşları
      const ms = [['Proje başlangıcı', p.baslangic], ['Etap tarihi', p.etapTarihi], ['Hedef bitiş', p.hedefBitis], ['Hizmete başlama', p.hizmeteBaslama], ['Geçici kabul', p.gecici]].filter((x) => x[1]).map(([t, d]) => ({ ms: true, tur: 'Proje', baslik: t, tarih: d }));
      const all = zList(p).concat(ms).sort((a, b) => (a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : (a.ms ? 1 : 0) - (b.ms ? 1 : 0)));
      const byDay = new Map(); all.forEach((x) => { if (!byDay.has(x.tarih)) byDay.set(x.tarih, []); byDay.get(x.tarih).push(x); });
      let nowPut = false; let html = '';
      [...byDay.entries()].forEach(([d, xs]) => {
        if (!nowPut && d > TODAY) { html += `<li class="zt-now"><span>${icon('clock', 'sm')} Bugün · ${fmtGun(TODAY)}</span></li>`; nowPut = true; }
        html += `<li class="zt-dayrow ${d < TODAY ? 'past' : d === TODAY ? 'today' : ''}"><div class="zt-date"><b>${fmtDate(d)}</b><small>${gunAdi(d)}${UI.relDate(d) && UI.relDate(d) !== fmtDate(d) ? ` · ${UI.relDate(d)}` : ''}</small></div><div class="zt-list">${xs.map((x) => { const [ic, col] = ZIC[x.tur] || ZIC.Diğer; const s = x.talNo ? DB.get('satinAlma', x.talNo) : null; return `<div class="zt-card ${x.ms ? 'ms' : ''} ${x.durum === 'İptal' ? 'cancel' : ''}" style="--zc:${col}" ${x.ms ? '' : `data-zid="${esc(x.id)}"`}><span class="zt-ic">${icon(ic, 'sm')}</span><div class="zt-tx"><div><span class="zt-tur">${esc(x.tur)}</span> <b>${esc(x.baslik)}</b>${x.bitis ? ` <span class="tag">${fmtDate(x.bitis)} tarihine kadar</span>` : ''}${x.saat ?` <span class="tag">${esc(x.saat)}</span>` : ''}</div>${x.ms ? '' : `<small class="muted">${[x.firma ? esc(x.firma) : '', x.talNo ? `<a href="#/r/sa/${esc(x.talNo)}">Kibele ${esc(x.talNo)}</a>${s ? ` · ${esc(s.durum)}` : ''}` : '', x.not ? esc(x.not) : ''].filter(Boolean).join(' · ')}</small>`}</div>${x.ms ? '' : badge(x.durum, x.durum === 'Tamamlandı' ? 'success' : x.durum === 'İptal' ? 'danger' : x.durum === 'Ertelendi' ? 'warning' : 'info')}</div>`; }).join('')}</div></li>`;
      });
      if (!nowPut) html += `<li class="zt-now"><span>${icon('clock', 'sm')} Bugün · ${fmtGun(TODAY)}</span></li>`;
      h.appendChild(card(`Zaman Çizelgesi <span class="count-pill">${zList(p).length}</span>`, `<ul class="zt-line">${html}</ul>${zList(p).length ? '' : `<p class="muted" style="margin:10px 0 0">Henüz kayıt yok. “Kayıt Ekle” ile şap, söküm gibi işleri girin veya “Tadilat Programı Oluştur” ile hafta sonu programını hizmete başlama tarihine göre otomatik oluşturun.</p>`}`));
      h.onclick = (e) => {
        const b = e.target.closest('[data-z]'); if (b) { const a = b.dataset.z; if (a === 'add') zamanDialog(p, null, {}, draw); if (a === 'prog') programDialog(p, draw); if (a === 'mail') mailDialog(p); return; }
        const k = e.target.closest('[data-zk]'); if (k) { const s = DB.get('satinAlma', k.dataset.zk); zamanDialog(p, null, { tur: turOf(s.konu), baslik: String(s.konu).split(' - ').pop(), talNo: s.talNo }, draw); return; }
        const it = e.target.closest('[data-zid]'); if (it && !e.target.closest('a')) { const z = zList(p).find((x) => x.id === it.dataset.zid); if (z) { if (can('insaat')) zamanDialog(p, z, {}, draw); else YETKI.deny('insaat'); } }
      };
    };
    draw();
  }

  /* ---------------- Kibele kalem listesi: Excel'e aktar / Excel'den yükle ---------------- */
  const KALEM_COLS = [C('kategori', 'Kategori'), C('kalem', 'Kalem'), C('tanim', 'Kısa Tanım'), C('aciklama', 'Satır Açıklaması'), C('kdv', 'KDV (%)', 'int'), C('miktar', 'Miktar', 'num'), C('birim', 'Birim'), C('tutar', 'Bütçe Tutarı', 'money'), C('donem', 'Dönem')];
  const KALEM_SYN = { kategori: ['kategori'], kalem: ['kalem', 'urun', 'ürün', 'urun / hizmet', 'ürün / hizmet'], tanim: ['kisa tanim', 'kısa tanım', 'tanim', 'tanım'], aciklama: ['satir aciklamasi', 'satır açıklaması', 'aciklama', 'açıklama', 'firmaya iletilecek satir aciklamasi'], kdv: ['kdv', 'kdv (%)', 'kdv orani', 'kdv oranı'], miktar: ['miktar', 'adet'], birim: ['birim', 'birimi', 'olcu birimi', 'ölçü birimi'], tutar: ['butce tutari', 'bütçe tutarı', 'tutar', 'talebe ayrilan butce tutari', 'talebe ayrılan bütçe tutarı'], donem: ['donem', 'dönem', 'yil', 'yıl'] };
  const exportKalem = (name, rows) => UI.exportCSV(`${name} - Kalemler`, KALEM_COLS, rows);
  function kalemImport(onApply, hasExisting) {
    let parsed = null;
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn btn-ghost" data-tpl style="margin-right:auto">${icon('download', 'sm')}Boş Şablon İndir</button><button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok disabled>Kalemleri Yükle</button>`;
    const m = modal({ title: "Kalem Listesini Excel'den Yükle", icon: 'upload', wide: true, body: `<p class="muted" style="margin-top:0">Sütunlar başlık adına göre eşleşir: Kategori, Kalem, Kısa Tanım, Satır Açıklaması, KDV (%), Miktar, Birim, Bütçe Tutarı, Dönem. Kalem ve miktar zorunludur.</p>
      <label class="dropzone" data-drop>${icon('upload', 'lg')}<div style="margin-top:8px"><b>Excel (.xlsx) dosyasını sürükleyip bırakın</b> veya seçmek için tıklayın</div><input type="file" accept=".xlsx,.csv,.txt" hidden></label>
      ${hasExisting ? `<div class="seg" style="margin-top:12px"><label><input type="radio" name="km" value="degistir" checked><span>Mevcut kalemlerin yerine</span></label><label><input type="radio" name="km" value="ekle"><span>Mevcut kalemlerin sonuna ekle</span></label></div>` : ''}
      <div data-res style="margin-top:12px"></div>`, foot });
    const res = m.el.querySelector('[data-res]'); const ok = foot.querySelector('[data-ok]'); const drop = m.el.querySelector('[data-drop]');
    const handle = async (file) => {
      if (!file) return;
      try {
        const rows = /\.xlsx$/i.test(file.name) ? await UI.readXlsxRows(file) : UI.parseCSV(await UI.readFile(file));
        if (rows.length < 2) throw new Error('Dosyada başlık satırı ve en az bir kalem satırı olmalı.');
        const head = rows[0].map((x) => UI.norm(String(x).trim()));
        const map = head.map((h) => KALEM_COLS.find((c) => (KALEM_SYN[c.key] || []).some((s) => UI.norm(s) === h) || UI.norm(c.label) === h || c.key === h) || null);
        if (!map.some((c) => c && c.key === 'kalem')) throw new Error('“Kalem” sütunu bulunamadı. Önce Excel’e Aktar ile örnek dosyayı indirip onu doldurun.');
        const issues = []; const items = [];
        rows.slice(1).forEach((r, i) => {
          const o = { kategori: '', kalem: '', tanim: '', aciklama: '', kdv: 20, miktar: 1, birim: 'Adet', tutar: 0, donem: String(DB.Y) };
          map.forEach((c, j) => { if (!c) return; const raw = String(r[j] == null ? '' : r[j]).trim(); if (!raw) return; const v = parseCell(c, raw); if (v === '' && ['int', 'num', 'money'].includes(c.type)) issues.push({ row: i + 2, col: c.label, msg: `Sayı bekleniyordu: “${raw}”` }); else o[c.key] = v; });
          if (!o.kalem) { issues.push({ row: i + 2, col: 'Kalem', msg: 'Kalem boş: satır atlandı' }); return; }
          if (o.kategori && !DB.KATEGORI_SA[o.kategori]) { const k = Object.keys(DB.KATEGORI_SA).find((x) => UI.norm(x) === UI.norm(o.kategori)); if (k) o.kategori = k; else issues.push({ row: i + 2, col: 'Kategori', msg: `Tanımlı olmayan kategori “${o.kategori}”: olduğu gibi alınacak` }); }
          if (!o.kategori) { const k = Object.keys(DB.KATEGORI_SA).find((x) => DB.KATEGORI_SA[x].some((y) => UI.norm(y) === UI.norm(o.kalem))); if (k) o.kategori = k; }
          if (!(Number(o.miktar) > 0)) issues.push({ row: i + 2, col: 'Miktar', msg: 'Miktar 0 veya boş' });
          o.kdv = Number(o.kdv) || 0; o.miktar = Number(o.miktar) || 0; o.tutar = Number(o.tutar) || 0; o.donem = String(o.donem || DB.Y);
          items.push(o);
        });
        if (!items.length) throw new Error('Yüklenecek kalem bulunamadı.');
        parsed = items;
        res.innerHTML = `<div class="notice">${icon('checkCircle', 'sm')}<span><b>${esc(file.name)}</b> · ${items.length} kalem okundu · toplam ${fmtMoney(sumBy(items, (k) => k.tutar))}</span></div>${issues.length ? `<details class="imp-issues" open><summary>${icon('alert', 'sm')} Uyarılar (${issues.length})</summary><div class="mini-wrap"><table class="mini"><thead><tr><th>Satır</th><th>Sütun</th><th>Sorun</th></tr></thead><tbody>${issues.slice(0, 40).map((x) => `<tr><td class="num">${x.row}</td><td>${esc(x.col)}</td><td>${esc(x.msg)}</td></tr>`).join('')}</tbody></table></div></details>` : ''}<div class="mini-wrap" style="margin-top:10px;max-height:240px;overflow:auto"><table class="mini"><thead><tr>${KALEM_COLS.map((c) => `<th class="${['int', 'num', 'money'].includes(c.type) ? 'right' : ''}">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${items.slice(0, 30).map((k) => `<tr>${KALEM_COLS.map((c) => `<td class="${['int', 'num', 'money'].includes(c.type) ? 'right num' : ''}">${esc(c.type === 'money' ? fmtMoney(k[c.key]) : k[c.key])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
        ok.disabled = false; ok.textContent = `${items.length} Kalemi Yükle`;
      } catch (err) { parsed = null; ok.disabled = true; res.innerHTML = `<div class="notice danger">${icon('alert', 'sm')}<span>${esc(err.message)}</span></div>`; }
    };
    drop.querySelector('input').onchange = (e) => handle(e.target.files[0]);
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); handle(e.dataTransfer.files[0]); });
    foot.querySelector('[data-tpl]').onclick = () => UI.exportCSV('Kibele Kalem Şablonu', KALEM_COLS, [], { silent: true });
    ok.onclick = () => { if (!parsed) return; const mode = (m.el.querySelector('[name=km]:checked') || {}).value || 'degistir'; m.close(); onApply(parsed, mode); };
  }

  /* ---------------- Yeni fatura girişi (muhasebe) ---------------- */
  function faturaDialog(f0, onDone) { if (!f0 && !can('fatura')) { YETKI.deny('fatura'); return; } if (f0 && window.KILIT) return KILIT.sar('faturalar', f0.no, `${f0.no} numaralı fatura`, () => faturaDialog0(f0, onDone)); return faturaDialog0(f0, onDone); }
  function faturaDialog0(f0, onDone) {
    if (!f0 && !can('fatura')) { YETKI.deny('fatura'); return; }
    const v0 = f0 || {}; const rate = f0 && Number(f0.tutar) ? Math.round((Number(f0.kdv) / Number(f0.tutar)) * 100) : 20;
    const foot = document.createElement('div'); foot.style.display = 'contents';
    const sendable = !!(f0 && faCan(f0));
    foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn ${sendable ? '' : 'btn-primary'}" data-ok>${icon('save', 'sm')}${f0 ? 'Kaydet' : 'Faturayı Kaydet'}</button>${sendable ? `<button class="btn btn-primary" data-ok-send>${icon('send', 'sm')}Kaydet ve Gönder</button>` : ''}`;
    const m = modal({ title: f0 ? `Fatura Bilgileri · ${esc(f0.no)}` : 'Yeni Fatura Girişi', icon: 'receipt', wide: true, body: `<div class="form-grid">
      <div class="field"><label for="fa_no">Fatura No <span class="req">*</span></label><input class="input" id="fa_no" placeholder="F${DB.Y}-12345" value="${esc(v0.no || '')}" ${f0 ? 'disabled' : ''}></div>
      <div class="field"><label for="fa_t">Fatura Tarihi</label><input class="input" type="date" id="fa_t" value="${esc(v0.tarih || TODAY)}"></div>
      <div class="field"><label for="fa_f">Firma <span class="req">*</span></label><input class="input" id="fa_f" list="fa_fl" value="${esc(v0.firma || '')}"><datalist id="fa_fl">${[...new Set(DB.faturalar.map((x) => x.firma).concat(DB.tedarikciler.map((x) => x.ad)))].slice(0, 150).map((x) => `<option value="${esc(x)}">`).join('')}</datalist></div>
      <div class="field"><label for="fa_k">Kalem</label><select class="select" id="fa_k">${['Hakediş', 'Malzeme', 'Hizmet', 'Danışmanlık', 'Avans'].map((x) => `<option ${x === v0.kalem ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      <div class="field"><label for="fa_tu">Tutar (KDV hariç) <span class="req">*</span></label><input class="input num" type="number" min="0" step="0.01" id="fa_tu" style="text-align:right" value="${esc(v0.tutar ?? '')}"></div>
      <div class="field"><label for="fa_kd">KDV Oranı</label><select class="select" id="fa_kd">${[20, 10, 1, 0].map((x) => `<option value="${x}" ${x === rate ? 'selected' : ''}>%${x}</option>`).join('')}</select></div>
      <div class="field"><label for="fa_v">Vade</label><input class="input" type="date" id="fa_v" value="${esc(v0.vade || DB.ahead(30))}"></div>
      <div class="field"><label for="fa_p">Proje Kodu <small class="muted">(biliniyorsa)</small></label><input class="input" id="fa_p" list="fa_pl" placeholder="Boş bırakılabilir" value="${esc(v0.projeKod || '')}"><datalist id="fa_pl">${DB.projeler.filter((p) => ACTIVE_P.includes(p.statu)).map((p) => `<option value="${esc(p.kod)}">${esc(p.ad)}</option>`).join('')}</datalist></div>
      <div class="field span-2"><label for="fa_a">Açıklama</label><textarea class="textarea" id="fa_a" placeholder="Örn. T${DB.Y}-5979 talebi kapsamında malzeme bedeli">${esc(v0.aciklama || '')}</textarea><small class="muted">Açıklamada Kibele talep (T${DB.Y}-…) veya sipariş (S${DB.Y}-…) numarası varsa fatura otomatik olarak forma, projeye, borç birimine ve sorumluya eşleştirilir.</small></div></div><h4 style="margin:16px 0 8px">Fatura İçeriğindeki Menkuller <small class="muted">(isteğe bağlı)</small></h4><div data-ice></div>${sendable ? `<h4 style="margin:16px 0 8px">Gönderim</h4>${faTargetHtml(f0, 'fe')}` : ''}`, foot });
    if (sendable) faTargetInit(m.el, 'fe');
    let andSend = false; const sb = foot.querySelector('[data-ok-send]'); if (sb) sb.onclick = () => { andSend = true; foot.querySelector('[data-ok]').click(); andSend = false; };
    const q = (s) => m.el.querySelector(s); const ice = MENKUL.icerikEditor(q('[data-ice]'), f0, () => q('#fa_tu').value); q('#fa_tu').addEventListener('input', ice.topl);
    foot.querySelector('[data-ok]').onclick = () => {
      const no = f0 ? f0.no : q('#fa_no').value.trim(); const firma = q('#fa_f').value.trim(); const tutar = Number(q('#fa_tu').value);
      if (f0) {
        if (!firma || !(tutar > 0)) { if (!firma) q('#fa_f').classList.add('invalid'); if (!(tutar > 0)) q('#fa_tu').classList.add('invalid'); toast('Firma ve tutar zorunlu', { type: 'error' }); return; }
        const kdv2 = Math.round(tutar * Number(q('#fa_kd').value)) / 100; const p2 = DB.get('projeler', q('#fa_p').value.trim());
        if (q('#fa_p').value.trim() && !p2) { q('#fa_p').classList.add('invalid'); toast('Proje kodu bulunamadı', { type: 'error' }); return; }
        const icerik = ice.oku(); if (!icerik) return;
        DB.update('faturalar', no, { icerik, tarih: q('#fa_t').value || f0.tarih, firma, kalem: q('#fa_k').value, tutar, kdv: kdv2, toplam: Math.round((tutar + kdv2) * 100) / 100, vade: q('#fa_v').value, projeKod: p2 ? p2.kod : '', projeAdi: p2 ? p2.ad : '', aciklama: q('#fa_a').value.trim(), ...(f0.durum === 'Eşleşme Bekliyor' && p2 ? { durum: 'Aksiyon Bekliyor' } : {}), ...(!f0.sorumlu ? { sorumlu: ME.ad } : {}) });
        if (andSend) { const t = faTargetRead(m.el, 'fe'); if (t.err) { toast(t.err, { type: 'error' }); return; } const r2 = faSend(DB.get('faturalar', no), t.target, t.note); if (r2.err) { toast(esc(r2.err), { type: 'error', ms: 7000 }); return; } DB.update('faturalar', no, r2.patch); m.close(); APP.undoToast(`<b>${esc(no)}</b> kaydedildi ve ${esc(r2.msg)}`, onDone); onDone && onDone(); return; }
        m.close(); APP.undoToast(`<b>${esc(no)}</b> bilgileri güncellendi`, onDone); onDone && onDone(); return;
      }
      let bad = false; if (!no || DB.get('faturalar', no)) { q('#fa_no').classList.add('invalid'); bad = true; } if (!firma) { q('#fa_f').classList.add('invalid'); bad = true; } if (!(tutar > 0)) { q('#fa_tu').classList.add('invalid'); bad = true; }
      if (bad) { toast(no && DB.get('faturalar', no) ? 'Bu fatura numarası zaten kayıtlı' : 'Zorunlu alanları doldurun', { type: 'error' }); return; }
      const icerik = ice.oku(); if (!icerik) return;
      const kdv = Math.round(tutar * Number(q('#fa_kd').value)) / 100; const p = DB.get('projeler', q('#fa_p').value.trim());
      const rec = { icerik, no, tarih: q('#fa_t').value || TODAY, projeKod: p ? p.kod : '', projeAdi: p ? p.ad : '', talepNo: '', siparisNo: '', firma, kalem: q('#fa_k').value, tutar, kdv, toplam: Math.round((tutar + kdv) * 100) / 100, vade: q('#fa_v').value, durum: p ? 'Aksiyon Bekliyor' : 'Eşleşme Bekliyor', sorumlu: (p && p.mimar) || (ME.disiplin ? ME.ad : ''), aciklama: q('#fa_a').value.trim(), borcBirim: '', sorumluMudurYrd: '', kontrolEden: '', kontrolTarihi: '', muhasebeKontrol: '', muhasebeTarihi: '', onaylayan: '', onayTarihi: '', iadeNot: '' };
      DB.add('faturalar', rec); const r = matchInvoices([rec]); m.close();
      APP.undoToast(r.n ? `<b>${esc(no)}</b> kaydedildi ve ${esc(rec.talepNo)} → ${esc(rec.projeKod || 'proje yok')} ile eşleşti; ${esc(rec.sorumlu || 'sorumlu')} kişisine yönlendirildi` : `<b>${esc(no)}</b> kaydedildi${rec.durum === 'Eşleşme Bekliyor' ? ' · Kibele eşleşmesi bekliyor' : ''}`, onDone); onDone && onDone();
    };
  }

  /* ---------------- Proje kartı ---------------- */
  function renderProje(root, kod, params = {}) {
    const p = DB.get('projeler', kod); if (!p) { root.innerHTML = notFound(); return; }
    APP.addRecent(`#/r/proje/${kod}`, p.ad, `Proje ${kod}`, 'crane');
    if (params.mail) setTimeout(() => mailDialog(p), 150);
    const fat = DB.faturalar.filter((f) => f.projeKod === kod); const b = DB.get('binalar', p.binaId);
    const sapma = p.gerceklesen - p.butce;
    detailPage(root, {
      route: `#/r/proje/${kod}`, ic: 'crane', initial: params.tab === 'zaman' ? 3 : params.tab === 'butce' ? 1 : 0, title: p.ad, favTitle: `${kod} · ${p.ad}`,
      crumbs: [{ label: 'Ana Sayfa', href: '#/' }, { label: 'İnşaat Yönetimi', href: '#/m/insaat/tum-projeler' }, { label: 'Projeler', href: '#/m/insaat/tum-projeler' }, { label: kod }],
      meta: `<span class="tag">${icon('hash', 'sm')}${esc(kod)}</span>${badge(p.statu)}<span class="tag">${esc(p.tur)}</span>${badge(p.oncelik)}${b ? `<a href="#/r/bina/${b.id}">${icon('building', 'sm')} ${esc(b.ad)}</a>` : ''}`,
      kpis: kpi('Bütçe', fmtMoney(p.butce), { ic: 'wallet' }) + kpi('Gerçekleşen', fmtMoney(p.gerceklesen), { ic: 'receipt', foot: `${fat.length} fatura` }) + kpi('Sapma', `${sapma > 0 ? '+' : ''}${fmtMoney(sapma)}`, { ic: 'chart', tone: sapma > 0 ? 'danger' : 'success', foot: sapma > 0 ? 'Bütçe aşımı' : 'Bütçe içinde' }) + kpi('İlerleme', `%${p.ilerleme}`, { ic: 'flag', foot: `<div class="progress" style="margin-top:6px"><span style="width:${p.ilerleme}%"></span></div>` }),
      tabs: [
        { label: 'Genel Bilgiler', render: (h) => editable(h, { ds: 'projeler', id: kod, rec: p, onSaved: () => APP.rerender(), sections: [
          { title: 'Proje Bilgileri', icon: 'info', fields: [{ k: 'kod', l: 'Proje Kodu', ro: true }, { k: 'tur', l: 'Proje Türü', t: 'select', o: DB.PROJE_TUR }, { k: 'ad', l: 'Proje Adı', req: true, span: true }, { k: 'statu', l: 'Proje Statüsü', t: 'select', o: ['Proje Tanımlandı', 'Devam Ediyor', 'Beklemede', 'Proje Tamamlandı', 'Proje İptal'] }, { k: 'oncelik', l: 'Öncelik', t: 'select', o: ['Normal', 'Yüksek', 'Acil'] }, { k: 'binaAdi', l: 'Bina Adı', ro: true }, { k: 'kullanici', l: 'Kullanıcı', ro: true }, { k: 'ilerleme', l: 'İlerleme (%)', t: 'num' }, { k: 'm2', l: 'Proje Kat (m²)', t: 'num' }, { k: 'kapsam', l: 'İş Kapsamı (tadilat mailinde “… yapılacaktır”)', span: true }] },
          { title: 'Ekip', icon: 'users', fields: [{ k: 'mimar', l: 'Mimar', t: 'select', o: DB.KISI.mimarlar(), empty: true }, { k: 'insaatMuh', l: 'İnşaat Mühendisi', t: 'select', o: DB.KISI.muhendisler(), empty: true }, { k: 'makinaMuh', l: 'Makina Mühendisi', t: 'select', o: DB.KISI.muhendisler(), empty: true }, { k: 'elektrikMuh', l: 'Elektrik Mühendisi', t: 'select', o: DB.KISI.muhendisler(), empty: true }, { k: 'tekniker', l: 'Saha Kontrol Teknikeri', t: 'select', o: DB.kullanicilar.filter((u) => /tekniker/i.test(u.unvan || '')).map((u) => u.ad), empty: true }, { k: 'insaatFirmasi', l: 'İnşaat Firması' }, { k: 'insaatFirmaYetkili', l: 'Firma İlgili Kişi' }, { k: 'insaatFirmaTel', l: 'Firma Telefonu' }, { k: 'insaatFirmaEposta', l: 'Firma E-posta' }] },
          { title: 'Tarihler ve Bütçe', icon: 'calendar', fields: [{ k: 'baslangic', l: 'Proje Başlangıç', t: 'date' }, { k: 'hedefBitis', l: 'Hedef Bitiş', t: 'date' }, { k: 'etapTarihi', l: 'Etap Tarihi', t: 'date' }, { k: 'hizmeteBaslama', l: 'Hizmete Başlama', t: 'date' }, { k: 'tadilatMail', l: 'Tadilat Maili İletildi', t: 'date' }, { k: 'gecici', l: 'Geçici Kabul', t: 'date' }, { k: 'sonStatu', l: 'Son Statü Tarihi', t: 'date', ro: true }, { k: 'butce', l: 'Bütçe (₺)', t: 'num' }, { k: 'gerceklesen', l: 'Gerçekleşen (₺)', t: 'num', ro: true }] },
        ] }) },
        { label: 'Bütçe Takibi', render: (h) => {
          const butce = Number(p.butce) || 0; const taah = commitOf(kod); const ger = Number(p.gerceklesen) || 0; const bekl = sumBy(pendingForms(kod), (s) => s.toplam);
          const risk = Math.max(taah, ger) + bekl; const pct = butce ? Math.round((Math.max(taah, ger) / butce) * 100) : null;
          const tone = !butce ? 'warning' : ger > butce || taah > butce ? 'danger' : pct >= 85 || risk > butce ? 'warning' : 'success';
          const msg = !butce ? 'Projeye bütçe girilmemiş; takip için Genel Bilgiler sekmesinden bütçe girin.' : ger > butce ? `Gerçekleşen tutar bütçeyi ${fmtMoney(ger - butce)} aştı.` : taah > butce ? `Onaylı satın alma taahhütleri bütçeyi ${fmtMoney(taah - butce)} aşıyor: erken bütçe aşımı uyarısı.` : risk > butce ? `Onay bekleyen formlar (${fmtMoney(bekl)}) onaylanırsa bütçe aşılacak.` : pct >= 85 ? `Bütçenin %${pct} kadarı kullanıldı veya taahhüt edildi.` : `Bütçe içinde: %${pct} kullanıldı veya taahhüt edildi.`;
          h.appendChild(el(`<div class="notice ${tone === 'success' ? '' : tone}" style="margin-bottom:14px">${icon(tone === 'success' ? 'checkCircle' : 'alert', 'sm')}<span><b>${esc(msg)}</b></span></div>`));
          const w = el('<div class="grid g-2"></div>');
          const ch = UI.hbar([{ label: 'Planlanan Bütçe', value: butce, color: 'var(--s1)' }, { label: 'Taahhüt (Onaylı Satın Alma)', value: taah, color: taah > butce ? 'var(--danger)' : 'var(--s7)' }, { label: 'Gerçekleşen (Fatura)', value: ger, color: ger > butce ? 'var(--danger)' : 'var(--s3)' }, { label: 'Onay Bekleyen Formlar', value: bekl, color: 'var(--s4)' }], { fmt: (v) => fmtMoney(v), max: Math.max(butce, taah, ger, bekl, 1) });
          w.appendChild(card('Bütçe → Taahhüt → Gerçekleşen', ch));
          const forms = DB.satinAlma.filter((s) => s.projeKod === kod);
          w.appendChild(card(`Projeye Bağlı Satın Alma Formları <span class="count-pill">${forms.length}</span>`, miniTable([{ l: 'Tal.No', f: (r) => `<span class="cell-link">${esc(r.talNo)}</span>` }, { l: 'Konu', f: (r) => esc(r.konu) }, { l: 'Durum', f: (r) => badge(r.durum) }, { l: 'Tutar', right: true, f: (r) => fmtMoney(r.toplam) }], forms, { onRow: (r) => go(`#/r/sa/${r.talNo}`) }), { flush: true }));
          h.appendChild(w);
          h.appendChild(el(`<p class="muted" style="font-size:12.5px;margin:10px 0 0">Taahhüt: “İlgili Proje Kodu” bu proje olan ve onay aşamasını geçmiş satın alma formlarının toplamı. Yeni satın alma talebi sihirbazında proje kodunu seçerek formu bu projeye bağlayabilirsiniz.</p>`));
        } },
        { label: 'Faturalar', count: fat.length, render: (h) => h.appendChild(card('Projeye ait faturalar', miniTable([{ l: 'Fatura No', f: (r) => `<span class="cell-link">${esc(r.no)}</span>` }, { l: 'Tarih', f: (r) => fmtDate(r.tarih) }, { l: 'Firma', f: (r) => esc(r.firma) }, { l: 'Kalem', f: (r) => esc(r.kalem) }, { l: 'KDV Dahil', right: true, f: (r) => fmtMoney(r.toplam) }, { l: 'Durum', f: (r) => badge(r.durum) }], fat, { onRow: (r) => recordDrawer('faturalar', r), foot: `<td colspan="4">Toplam</td><td class="right num">${fmtMoney(sumBy(fat, (f) => f.toplam))}</td><td></td>` }), { flush: true })) },
        { label: 'Zaman Çizelgesi', count: zList(p).length, render: (h) => zamanTab(h, p) },
      ],
    });
  }

  /* ---------------- Görev kartı ---------------- */
  const yorumIzin = (y) => APP.isYonetici() || (y.sicil ? String(y.sicil) === String(ME.sicil) : y.by === ME.ad); // yorumu yazan veya yönetici düzenler
  function renderGorev(root, no, params = {}) {
    const g = DB.get('gorevler', no); if (!g) { root.innerHTML = notFound(); return; }
    APP.addRecent(`#/r/gorev/${no}`, g.konu, `Görev ${no}`, 'clipboard');
    const t = DB.get('talepler', g.talepNo); const e = DB.get('isEmirleri', g.isEmriNo); const s = DB.subeler.find((x) => x.ad === g.servis);
    const sl = sla(g); const firmaSekme = FIRMADONUS.sekme(g, () => { if (location.hash.startsWith(`#/r/gorev/${encodeURIComponent(no)}`)) { renderGorev(root, no, { tab: 'firma' }); } }); const dis = FIRMADONUS.acik(g);
    const steps = ['Açık', 'Başladı', 'Görev Onayda', g.statu === 'Faturalandı' ? 'Faturalandı' : 'Kapalı'];
    const idx = g.statu === 'İptal' ? -1 : g.statu === 'Açık' ? (g.baslangic ? 1 : 0) : g.statu === 'Görev Onayda' ? 2 : 3;
    const acts = [];
    if (g.statu === 'Görev Onayda') acts.push(`<button class="btn btn-danger" data-g="reddet">${dis ? `${icon('undo', 'sm')}Düzeltme İste` : `${icon('x', 'sm')}Reddet`}</button><button class="btn btn-success" data-g="onayla">${icon('check', 'sm')}Görevi onayla</button>`);
    if (g.statu === 'Açık') acts.push(`<button class="btn" data-g="yonlendir" ${e && canAssign(e) ? '' : `title="Yalnızca iş emri sahibi (${esc(g.isEmriSahibi)}) yönlendirebilir"`}>${icon('send', 'sm')}Başka firmaya yönlendir</button><button class="btn" data-g="iptal">İptal et</button>`);
    if (g.statu === 'Açık' || (g.statu === 'Görev Onayda' && !hasHakedis(g))) acts.push(`<button class="btn btn-primary" data-g="hakedis">${icon('receipt', 'sm')}${hasHakedis(g) ? 'Hakedişi Güncelle ve Onaya Gönder' : 'Hakediş gir'}</button>`); // reddedilen görev yeniden onaya gönderilebilir
    if (['Kapalı', 'Faturalandı'].includes(g.statu) && g.degerlendirme === 'Açık') acts.push(`<button class="btn btn-primary" data-g="degerlendir">${icon('star', 'sm')}Değerlendir</button>`);
    detailPage(root, {
      route: `#/r/gorev/${no}`, ic: 'clipboard', initial: params.tab === 'hakedis' ? 1 : params.tab === 'firma' && firmaSekme.length ? 2 : 0, title: g.konu || `Görev ${no}`, favTitle: `${no} · ${g.konu}`,
      crumbs: [{ label: 'Ana Sayfa', href: '#/' }, { label: 'Talep Yönetimi', href: '#/m/talep/aksiyon-bekleyen-gorevler' }, { label: 'Görevler', href: '#/m/talep/aksiyon-bekleyen-gorevler' }, { label: no }],
      meta: `<span class="tag">${icon('hash', 'sm')}${esc(no)}</span>${badge(g.statu)}${badge(g.oncelik)}<span class="tag">${esc(g.kategori)}</span>${sl ? badge(sl.label, sl.late ? 'danger' : 'success') : ''}`,
      actions: acts.join(''),
      tabs: [
        { label: 'Görev Bilgileri', render: (h) => {
          h.appendChild(el(`<div class="card" style="padding:18px 12px 4px;margin-bottom:16px"><div class="stepper">${steps.map((x, i) => `<div class="st ${g.statu === 'İptal' ? (i === 0 ? 'bad' : '') : i < idx ? 'done' : i === idx ? (i === 3 ? 'done' : 'cur') : ''}"><span class="n">${i < idx || (i === 3 && idx === 3) ? '✓' : i + 1}</span>${esc(x)}</div>`).join('')}</div></div>`));
          const w = el('<div class="grid g-2"></div>');
          w.appendChild(card('Görev', `<div class="kv one">${[['Görev Tarihi', fmtDate(g.tarih)], ['Görev Türü', g.tur], ['Görevli Kişi / Merkez', g.gorevli], ['Firma / Çalışan', g.firma], ['İstenen Başlangıç', fmtDate(g.istenenBaslangic)], ['Başlangıç', fmtDate(g.baslangic)], ['Hedef Tamamlanma', fmtDate(g.hedef)], ['Tamamlanma', fmtDate(g.tamamlanma)], ['Hakediş Tutarı', fmtMoney(g.hakedis) + (g.hakedisKalem.length ? ` · ${g.hakedisKalem.length} kalem` : '')], ['Fatura İşleme', g.faturaIsleme], ['Değerlendirme', g.degerlendirme + (g.puan ? ` · ${'★'.repeat(g.puan)}` : '')], ['Açıklama', g.aciklama]].map(([k, v]) => `<div><span>${k}</span><span>${esc(v) || '<span class="muted">—</span>'}</span></div>`).join('')}</div>`));
          const right = el('<div class="stack"></div>');
          right.appendChild(card('Talep & İş Emri', `<div class="kv one">${[['Talep No', t ? t.talepNo : g.talepNo], ['Talep Eden', t ? t.talepEden : ''], ['Talep Tarihi', fmtDate(t ? t.tarih : '')], ['İş Emri No', g.isEmriNo], ['İş Emri Sahibi', g.isEmriSahibi], ['Yönlendiren', e ? e.yonlendiren : '']].map(([k, v]) => `<div><span>${k}</span><span>${esc(v) || '—'}</span></div>`).join('')}</div>`));
          const kt = g.kontrol; const items = checkItems(g);
          right.appendChild(card(`Kapanış Kontrol Listesi ${kt ? badge('Tamamlandı', 'success') : ['Kapalı', 'Faturalandı'].includes(g.statu) ? badge('Kayıt Yok', '') : badge('Bekliyor', 'warning')}`, `<ul class="checklist">${(kt ? kt.maddeler : items).map((x) => `<li class="${kt ? 'ok' : ''}">${icon(kt ? 'checkCircle' : 'minusCircle', 'sm')}${esc(x)}</li>`).join('')}</ul>${kt ? `<p class="muted" style="font-size:12.5px;margin:8px 0 0">${esc(kt.kim)} · ${fmtDate(kt.tarih)}${/^https?:\/\//i.test(kt.link || '') ? ` · <a href="${esc(kt.link)}" target="_blank" rel="noopener noreferrer">Fotoğraf / doküman ↗</a>` : ''}</p>` : `<p class="muted" style="font-size:12.5px;margin:8px 0 0">${['Kapalı', 'Faturalandı'].includes(g.statu) ? 'Bu görev kontrol listesi kullanılmadan kapatılmış.' : 'Görev onaylanırken veya hakediş girilirken doldurulur.'}</p>`}`));
          if (s) right.appendChild(card('Servis verilecek lokasyon', `<ul class="list-plain"><li><span class="li-ic">${icon('store', 'sm')}</span><div class="li-t"><a href="#/r/sube/${s.kod}">${esc(s.ad)}</a><small>${esc(s.adres)}</small></div></li></ul>`, { flush: true }));
          w.appendChild(right); h.appendChild(w);
        } },
        HAKEDISKURUM.sekme(g, () => { if (location.hash.startsWith(`#/r/gorev/${encodeURIComponent(no)}`)) renderGorev(root, no, { tab: 'hakedis' }); APP.refreshNav(); }), ...firmaSekme,
        { label: 'Yorumlar', count: (g.yorumlar || []).length, render: (h) => { const draw = () => { const list = g.yorumlar || []; h.innerHTML = ''; const c = card('Yorumlar ve notlar', `${dis ? `<p class="muted ic-not">${icon('lock', 'sm')}Yorumlar yalnızca kurum içinde görünür; firma göremez.</p>` : ''}<ul class="timeline yorumlar">${list.map((y, i) => `<li><span class="t-dot done">${icon('user', 'sm')}</span><div class="t-title">${esc(y.by)}</div><div class="t-meta">${fmtDate(y.tarih)} ${esc(y.saat || '')}</div><div class="t-note">${esc(y.text)}</div>${EKLER.duzen.html(y)}${yorumIzin(y) ? EKLER.duzen.dugme(`data-yd="${i}"`) : ''}</li>`).join('') || '<p class="muted" style="margin:0 0 12px">Henüz yorum yok. Ekip içi notlarınızı buraya ekleyin.</p>'}</ul><div class="field"><textarea class="textarea" id="yorum" placeholder="Yorum yazın… (Ctrl+Enter ile gönder)"></textarea></div><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn btn-primary" data-y>${icon('send', 'sm')}Gönder</button></div>`); h.appendChild(c); const ta = c.querySelector('#yorum'); const send = () => { const v = ta.value.trim(); if (!v) return; const now = new Date(); DB.update('gorevler', no, { yorumlar: list.concat([{ by: ME.ad, sicil: String(ME.sicil), text: v, tarih: TODAY, saat: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` }]) }); toast('Yorum eklendi'); draw(); }; c.querySelector('[data-y]').onclick = send; ta.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) send(); }); c.querySelector('.yorumlar').addEventListener('click', (ev) => { const b = ev.target.closest('[data-yd]'); if (!b) return; const i = +b.dataset.yd, y = list[i]; if (!y || !yorumIzin(y)) return; EKLER.duzen.pencere({ baslik: 'Yorumu Düzenle', metin: y.text, kaydet: (v) => { const son = g.yorumlar || []; const s = son[i]; if (!s || s.by !== y.by || s.text !== y.text) { toast('Bu yorum siz düzenlerken değişti; güncel hali gösteriliyor', { type: 'warn' }); draw(); return true; } if (v === s.text) return true; if (!DB.update('gorevler', no, { yorumlar: son.map((x, k) => (k === i ? { ...x, text: v, duzen: EKLER.duzen.ekle(x, x.text) } : x)) })) return false; APP.undoToast('Yorum güncellendi', () => { if (h.isConnected) draw(); else APP.rerender(); }); draw(); return true; } }); }); }; draw(); } },
      ],
    });
    root.querySelector('.detail-head .actions').addEventListener('click', async (ev) => {
      const b = ev.target.closest('[data-g]'); if (!b) return; const a = b.dataset.g; if (!can('talep')) { YETKI.deny('talep'); return; }
      if (a === 'onayla') { FIRMADONUS.onayla(g, () => { APP.rerender(); APP.refreshNav(); }); return; }
      if (a === 'reddet' && dis) { FIRMADONUS.duzeltme(g, () => { APP.rerender(); APP.refreshNav(); }); return; }
      if (a === 'reddet') { if (!(await confirmBox('Görevi reddet', 'Görev firmaya yeniden açılacak. Devam edilsin mi?', 'Reddet', true))) return; DB.update('gorevler', no, { statu: 'Açık', tamamlanma: '' }); toast('Görev reddedildi ve yeniden açıldı', { type: 'warn' }); }
      if (a === 'iptal') { if (!(await confirmBox('Görevi iptal et', 'Bu görev iptal edilecek. Emin misiniz?', 'İptal et', true))) return; DB.update('gorevler', no, { statu: 'İptal' }); toast('Görev iptal edildi', { type: 'warn' }); }
      if (a === 'yonlendir') { assignDialog(g.isEmriNo); return; }
      if (a === 'hakedis') { hakedisDialog(no); return; }
      if (a === 'degerlendir') { const f = document.createElement('div'); f.style.display = 'contents'; f.innerHTML = '<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>Kaydet</button>'; let puan = 5; const m = modal({ title: 'Firma hizmetini değerlendir', icon: 'star', body: `<p class="muted" style="margin-top:0">${esc(g.firma)} · ${esc(g.konu)}</p><div class="row" id="stars" style="font-size:30px;gap:4px;cursor:pointer;color:#d99a00">${[1, 2, 3, 4, 5].map((i) => `<span data-s="${i}" role="button" aria-label="${i} yıldız">★</span>`).join('')}</div><div class="field" style="margin-top:12px"><label>Yorum</label><textarea class="textarea" id="dy"></textarea></div>`, foot: f }); const st = m.el.querySelector('#stars'); const paint = () => st.querySelectorAll('[data-s]').forEach((x) => (x.style.color = +x.dataset.s <= puan ? '#d99a00' : 'var(--border-strong)')); st.onclick = (e2) => { const x = e2.target.closest('[data-s]'); if (x) { puan = +x.dataset.s; paint(); } }; f.querySelector('[data-ok]').onclick = () => { const dy = m.el.querySelector('#dy').value.trim(); DB.update('gorevler', no, { degerlendirme: 'Değerlendirildi', puan, ...(dy ? { yorumlar: (g.yorumlar || []).concat([{ by: ME.ad, text: `Değerlendirme (${puan}/5): ${dy}`, tarih: TODAY, saat: '' }]) } : {}) }); m.close(); toast('Değerlendirme kaydedildi'); APP.rerender(); }; return; }
      APP.rerender(); APP.refreshNav();
    });
  }

  /* ---------------- Satın alma formu (detay) ---------------- */
  function renderSA(root, no) {
    const r = DB.get('satinAlma', no); if (!r) { root.innerHTML = notFound(); return; }
    APP.addRecent(`#/r/sa/${no}`, r.konu, `Satın alma ${no}`, 'cart');
    const phases = ['Taslak', 'Onay', 'Teklif', 'Satın Alma', 'Sipariş', 'Tamamlandı'];
    const pi = phases.indexOf(r.phase);
    const canApprove = r.phase === 'Onay' && r.onayci === ME.ad;
    const canWithdraw = r.talepEden === ME.ad && ['Onay', 'Teklif'].includes(r.phase);
    const canEdit = r.talepEden === ME.ad && r.phase === 'Taslak';
    const kdvDahil = sumBy(r.kalemler, (k) => k.tutar * (1 + (k.kdv || 0) / 100));
    const rel = DB.satinAlma.filter((x) => x.talNo !== no && x.konu.split(' - ')[0] === r.konu.split(' - ')[0]).slice(0, 12);
    detailPage(root, {
      route: `#/r/sa/${no}`, ic: 'cart', title: r.konu, favTitle: `${no} · ${r.konu}`,
      crumbs: [{ label: 'Ana Sayfa', href: '#/' }, { label: 'Satın Alma', href: '#/m/satinalma/bolumumun' }, { label: 'Satın Alma Talebi' }, { label: no }],
      meta: `<span class="tag">${icon('hash', 'sm')}Form ${esc(no)}</span>${badge(r.durum)}<span>${icon('calendar', 'sm')} ${fmtDate(r.tarih)}</span><span>${icon('user', 'sm')} ${esc(r.talepEden)}</span>`,
      actions: `${canApprove ? `<button class="btn btn-danger" data-s="reddet">${icon('x', 'sm')}Reddet</button><button class="btn" data-s="revizyon">${icon('undo', 'sm')}Revizyona gönder</button><button class="btn btn-success" data-s="onayla">${icon('check', 'sm')}Onayla</button>` : ''}${canWithdraw ? `<button class="btn" data-s="geri">${icon('undo', 'sm')}Geri çek</button>` : ''}${canEdit ? `<button class="btn btn-primary" data-s="duzenle">${icon('edit', 'sm')}Formu düzenle</button>` : ''}<button class="btn" data-s="kopya" title="Bu formu yeni bir talebe kopyala">${icon('copy', 'sm')}Kopyala</button><button class="icon-btn" data-s="yazdir" title="Yazdır">${icon('printer')}</button>`,
      tabs: [
        { label: 'Form Bilgileri', render: (h) => {
          h.appendChild(el(`<div class="card" style="padding:18px 12px 4px;margin-bottom:16px"><div class="stepper">${phases.map((x, i) => `<div class="st ${r.phase === 'İptal' ? (i === 0 ? 'bad' : '') : i < pi ? 'done' : i === pi ? (x === 'Tamamlandı' ? 'done' : 'cur') : ''}"><span class="n">${i < pi || (x === 'Tamamlandı' && pi === i) ? '✓' : i + 1}</span>${esc(x)}</div>`).join('')}</div>${r.phase === 'İptal' ? `<p style="text-align:center;margin:0 0 12px">${badge(r.durum)}</p>` : ''}</div>`));
          const sec = (title, inner, ic) => `<details class="card section" open><summary>${icon(ic)}${esc(title)}${icon('chevDown', 'chev')}</summary><div class="section-body">${inner}</div></details>`;
          const kv = (pairs) => `<div class="kv">${pairs.map(([k, v]) => `<div><span>${esc(k)}</span><span>${esc(v) || '<span class="muted">—</span>'}</span></div>`).join('')}</div>`;
          h.insertAdjacentHTML('beforeend', sec('Talep Bilgileri', kv([['Form Numarası', no], ['Tarih', fmtDate(r.tarih)], ['Adı Soyadı', r.talepEden], ['Birimi', r.talepEdenBirim]]), 'info') +
            sec('Genel Bilgiler', kv([['Talebin Konusu', r.konu], ['Talebin Bütçesi Var Mı?', r.butceVar], ['Ek Talep Mi?', r.ekTalep], ['Doğrudan/Mahallen Alım Talebi Mi?', r.dogrudan], ['Borç Kaydı Yapılacak Bölüm', r.talepEdenBirim], ['Teslim Alacak Kişi', r.talepEden], ['Onay Alınacak Yönetici', r.onayci], ['Satın Alma Uzmanı', r.uzman], ['Sipariş No', r.siparisNo], ['Teklif Son Tarihi', fmtDate(r.teklifSon)], ['İlgili Proje / Şube Kodu', r.projeKod || r.subeKod || '']]), 'file') +
            sec('Teslimat Bilgileri', kv([['Teslimat Adresi', r.teslimAdresi], ['Talep Edilen Teslim Tarihi', fmtDate(r.teslimTarihi)]]), 'truck'));
          const items = miniTable([{ l: 'No', f: (k) => r.kalemler.indexOf(k) + 1 }, { l: 'Kategori', f: (k) => esc(k.kategori) }, { l: 'Kalem', f: (k) => `<b>${esc(k.kalem)}</b>` }, { l: 'Kısa Tanım', f: (k) => esc(k.tanim) }, { l: 'KDV', right: true, f: (k) => `%${k.kdv}` }, { l: 'Miktar', right: true, f: (k) => fmtInt(k.miktar) }, { l: 'Birim', f: (k) => esc(k.birim) }, { l: 'Bütçe Tutarı', right: true, f: (k) => fmtMoney(k.tutar) }, { l: 'Dönem', f: (k) => esc(k.donem) }], r.kalemler, { foot: `<td colspan="7">Genel Toplam (TL) · KDV dahil: <b class="num">${fmtMoney(kdvDahil)}</b></td><td class="right num">${fmtMoney(r.toplam)}</td><td></td>` });
          const it = el(`<details class="card section" open><summary>${icon('cart')}Ürün / Hizmet${icon('chevDown', 'chev')}</summary><div class="section-body" style="padding:0"><div class="items-bar"><span class="muted">${r.kalemler.length} kalem</span><span class="grow"></span><button class="btn btn-sm" data-kx="out">${icon('download', 'sm')}Excel'e Aktar</button>${canEdit ? `<button class="btn btn-sm" data-kx="in">${icon('upload', 'sm')}Excel'den Yükle</button>` : ''}</div></div></details>`); it.querySelector('.section-body').appendChild(items); h.appendChild(it);
          it.querySelector('[data-kx=out]').onclick = () => exportKalem(no, r.kalemler);
          const kin = it.querySelector('[data-kx=in]'); if (kin) kin.onclick = () => (can('satinalma') ? kalemImport((list, mode) => { const kal = mode === 'ekle' ? r.kalemler.concat(list) : list; DB.update('satinAlma', no, { kalemler: kal, toplam: sumBy(kal, (k) => k.tutar) }); APP.undoToast(`${list.length} kalem yüklendi`, () => APP.rerender()); APP.rerender(); }, r.kalemler.length > 0) : YETKI.deny('satinalma'));
          if (r.notlar) h.insertAdjacentHTML('beforeend', sec('Satın Almaya İletilecek Dahili Notlar', `<p style="margin:0">${esc(r.notlar)}</p>`, 'file'));
        } },
        { label: 'Tarihçe', count: r.tarihce.length, render: (h) => h.appendChild(card('Tarihçe', `<ul class="timeline">${r.tarihce.map((x) => `<li><span class="t-dot ${esc(x.kind)}">${x.kind === 'done' ? icon('check', 'sm') : x.kind === 'bad' ? icon('x', 'sm') : ''}</span><div class="t-title">${esc(x.title)}</div><div class="t-meta">${esc(x.by)} · ${fmtDate(x.tarih)}</div>${x.note ? `<div class="t-note">${esc(x.note)}</div>` : ''}</li>`).join('')}</ul>`)) },
        { label: 'İlişkili Formlar', count: rel.length, render: (h) => h.appendChild(card('Aynı lokasyona ait formlar', miniTable([{ l: 'Tal.No', f: (x) => `<span class="cell-link">${esc(x.talNo)}</span>` }, { l: 'Tarih', f: (x) => fmtDate(x.tarih) }, { l: 'Konu', f: (x) => esc(x.konu) }, { l: 'Durum', f: (x) => badge(x.durum) }], rel, { onRow: (x) => go(`#/r/sa/${x.talNo}`) }), { flush: true })) },
        { label: 'Yetkililer', render: (h) => h.appendChild(card('Formdaki yetkililer', `<ul class="list-plain">${[['Talep eden', r.talepEden, r.talepEdenBirim], ['Onaycı yönetici', r.onayci, 'Onay akışı'], ['Satın alma uzmanı', r.uzman || 'Henüz atanmadı', 'Satın Alma Bölümü']].map(([rol, ad, alt]) => `<li><span class="avatar sm">${initials(ad)}</span><div class="li-t"><b>${esc(ad)}</b><small>${esc(rol)} · ${esc(alt)}</small></div></li>`).join('')}</ul>`, { flush: true })) },
      ],
    });
    root.querySelector('.detail-head .actions').addEventListener('click', async (ev) => {
      const b = ev.target.closest('[data-s]'); if (!b) return; const a = b.dataset.s;
      const hist = (title, kind = 'done', note = '') => r.tarihce.map((x) => (x.kind === 'cur' ? { ...x, kind: 'done' } : x)).concat([{ title, by: ME.ad, tarih: TODAY, kind, note }]);
      const askNote = (title, label, danger) => new Promise((res) => { const f = document.createElement('div'); f.style.display = 'contents'; f.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${esc(label)}</button>`; let val = null; const m = modal({ title, icon: 'edit', body: `<div class="field"><label>Onay notu ${danger ? '<span class="req">*</span>' : '(isteğe bağlı)'}</label><textarea class="textarea" id="nt" placeholder="Onay Notu eklemek için mesaj giriniz"></textarea></div>`, foot: f, onClose: () => res(val) }); f.querySelector('[data-ok]').onclick = () => { const v = m.el.querySelector('#nt').value.trim(); if (danger && !v) { m.el.querySelector('#nt').classList.add('invalid'); return; } val = v; m.close(); }; });
      if (a === 'onayla') { const n = await askNote('Formu onayla', 'Onayla'); if (n === null) return; const uzl = DB.KISI.satinAlmacilar(); const uz = uzl.length ? uzl[Math.floor(Math.random() * uzl.length)] : ''; DB.update('satinAlma', no, { durum: 'Satın Almacı Atandı', phase: 'Satın Alma', uzman: uz, tarihce: hist('Yönetici onayı verildi', 'done', n).concat([{ title: uz ? `Satın almacı atandı (${uz})` : 'Satın Alma Bölümüne iletildi', by: 'Sistem', tarih: TODAY, kind: 'cur', note: '' }]) }); toast(`${no} onaylandı, satın alma bölümüne iletildi`); }
      if (a === 'reddet') { const n = await askNote('Formu reddet', 'Reddet', true); if (n === null) return; DB.update('satinAlma', no, { durum: 'İptal Edildi', phase: 'İptal', tarihce: hist('Yönetici tarafından reddedildi', 'bad', n) }); toast(`${no} reddedildi`, { type: 'warn' }); }
      if (a === 'revizyon') { const n = await askNote('Revizyona gönder', 'Gönder', true); if (n === null) return; DB.update('satinAlma', no, { durum: 'Revizyon Bekleniyor', phase: 'Taslak', tarihce: hist('Revizyon istendi', 'cur', n) }); toast(`${no} talep sahibine revizyona gönderildi`); }
      if (a === 'geri') { if (!(await confirmBox('Formu geri çek', 'Form onay akışından geri çekilecek. Devam edilsin mi?', 'Geri çek', true))) return; DB.update('satinAlma', no, { durum: 'Geri çekildi', phase: 'İptal', tarihce: hist('Talep sahibi tarafından geri çekildi', 'bad') }); toast('Form geri çekildi', { type: 'warn' }); }
      if (a === 'kopya' || a === 'duzenle') { const acik = a === 'duzenle' && DB.LS.get('drafts', []).find((x) => x.kaynakNo === no); if (acik) { go(`#/sa/yeni?d=${acik.id}`); return; } const d = { ...(a === 'duzenle' ? { kaynakNo: no } : {}), ilgiliKod: r.projeKod || r.subeKod || '', id: 'D' + Date.now().toString(36), updated: TODAY, step: 0, konu: a === 'kopya' ? `${r.konu} (kopya)` : r.konu, butceVar: r.butceVar, ekTalep: r.ekTalep, dogrudan: r.dogrudan, kisiselVeri: 'HAYIR', borcBolum: ME.birim, faturaBolum: ME.birim, teslimAlan: ME.ad, teslimAdresi: r.teslimAdresi, teslimTarihi: '', kalemler: r.kalemler.map((k) => ({ ...k })), kurlar: [], sorular: {}, tedarikciCoklu: r.tedarikciCoklu, onerilen: [], teknikIster: 'Yok', teknik: [], dosyalar: [], ekler: [], onayci: r.onayci, onayNotu: '', dahiliNot: r.notlar || '', sozlesmeOnaycilar: [], ...(a === 'duzenle' ? { ...((Array.isArray(r.formEk) && r.formEk[0]) || {}), teslimTarihi: r.teslimTarihi || '', onerilen: (Array.isArray(r.onerilen) ? r.onerilen : []).slice() } : {}) }; const all = DB.LS.get('drafts', []); all.unshift(d); DB.LS.set('drafts', all); toast(a === 'kopya' ? 'Form kopyalandı, yeni taslak açıldı' : 'Taslak düzenleme için açıldı'); go(`#/sa/yeni?d=${d.id}`); return; }
      if (a === 'yazdir') { window.print(); return; }
      APP.rerender(); APP.refreshNav();
    });
  }

  /* ---------------- Raporlar ---------------- */
  function renderReport(root, hit, route) {
    const { mod, leaf, group } = hit;
    root.innerHTML = `${crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: mod.label }, { label: group || 'Rapor' }])}<div class="page-head"><div><h1>${esc(leaf.label)}${leaf.isNew ? ' <span class="badge violet plain">Yeni</span>' : ''}</h1><div class="sub">Canlı veriden üretilir · ${fmtDate(TODAY)} itibarıyla</div></div><div class="actions">${starBtn(route, leaf.label, 'chart')}<button class="btn" data-yazdir>${icon('printer', 'sm')}Yazdır / PDF</button></div></div><div class="stack" data-rep></div>`;
    REPORTS[leaf.report](root.querySelector('[data-rep]'));
  }
  const kpiRow = (html) => el(`<div class="grid g-4">${html}</div>`);
  const row2 = (...cards) => { const w = el('<div class="grid g-2"></div>'); cards.forEach((c) => w.appendChild(c)); return w; };
  // Banka malı ve kiralık gayrimenkul raporları aynı düzende: özet, dağılımlar, öne çıkanlar ve tam liste
  function gmMulkRapor(h, mul) {
    const kira = mul === 'Kiralık'; const all = DB.gayrimenkuller.filter((g) => !g.arsiv && g.mulkiyet === mul && g.ihtiyacFazlasiDurum !== 'Satıldı');
    const alan = sumBy(all, (g) => Number(g.alan) || 0); const topKira = sumBy(all, (g) => Number(g.kiraBedeli) || 0);
    const sigortali = new Set(DB.dask.filter(daskAktif).map((d) => String(d.gayrimenkulNo))); const sig = all.filter((g) => sigortali.has(String(g.no))).length;
    h.appendChild(kpiRow(kpi(kira ? 'Kiralık gayrimenkul' : 'Banka malı gayrimenkul', fmtInt(all.length), { ic: kira ? 'key' : 'shield' }) + kpi('Toplam alan', `${fmtInt(Math.round(alan))} m²`, { ic: 'layers' })
      + (kira ? kpi('Aylık kira', fmtMoney(topKira), { ic: 'wallet', tone: 'warning', foot: `Yıllık ${fmtMoney(topKira * 12)}` }) + kpi('Ortalama kira / m²', fmtMoney(alan ? topKira / alan : 0), { ic: 'chart' })
        : kpi('Geçerli DASK poliçesi', `%${all.length ? Math.round((sig / all.length) * 100) : 0}`, { ic: 'umbrella', tone: sig < all.length ? 'warning' : 'success', foot: `${fmtInt(all.length - sig)} taşınmaz sigortasız`, href: '#/m/emlak/dask-olmayan' }) + kpi('İhtiyaç fazlası', fmtInt(all.filter((g) => g.ihtiyacFazlasi).length), { ic: 'archive', tone: 'warning', href: '#/m/emlak/ihtiyac-fazlasi' }))));
    h.appendChild(row2(card('Kullanım durumu', UI.donut(groupCount(all, (g) => g.kullanim).map((x) => ({ ...x, color: KUL_COLOR[x.label] })))), card('Bina türü', UI.donut(groupCount(all, (g) => g.tur)))));
    h.appendChild(row2(card('İllere göre adet (ilk 10)', UI.hbar(groupCount(all, (g) => DB.trTitle(g.il)).slice(0, 10).map((x) => ({ ...x, metric: 'Gayrimenkul' })))), kira ? card('İllere göre aylık kira (ilk 10)', UI.hbar(groupSum(all, (g) => DB.trTitle(g.il), (g) => Number(g.kiraBedeli) || 0).slice(0, 10).map((x) => ({ ...x, metric: 'Aylık kira' })), { fmt: fmtMoney })) : card('İllere göre alan (m², ilk 10)', UI.hbar(groupSum(all, (g) => DB.trTitle(g.il), (g) => Number(g.alan) || 0).slice(0, 10).map((x) => ({ ...x, metric: 'm²' })), { fmt: (v) => fmtInt(Math.round(v)) }))));
    const cols = [{ l: 'No', f: (r) => `<span class="cell-link">${esc(r.no)}</span>` }, { l: 'Bina', f: (r) => esc(r.binaAdi) }, { l: 'İl', f: (r) => esc(DB.trTitle(r.il)) }, { l: 'Bina Türü', f: (r) => esc(r.tur) }, { l: 'Kullanım', f: (r) => badge(r.kullanim) }, { l: 'Alan (m²)', right: true, f: (r) => fmtNum(r.alan) }].concat(kira ? [{ l: 'Malik', f: (r) => esc(((r.malikler || [])[0] || {}).ad || '') }, { l: 'Aylık Kira', right: true, f: (r) => fmtMoney(r.kiraBedeli) }] : [{ l: 'DASK', f: (r) => (sigortali.has(String(r.no)) ? badge('Var', 'success') : badge('Yok', 'danger')) }]);
    const rows = all.slice().sort((a, b) => (kira ? (Number(b.kiraBedeli) || 0) - (Number(a.kiraBedeli) || 0) : (Number(b.alan) || 0) - (Number(a.alan) || 0))); const N = 60;
    const tb = card(`${kira ? 'Kirası' : 'Alanı'} en yüksek gayrimenkuller${rows.length > N ? ` (ilk ${N} / ${fmtInt(rows.length)})` : ''}`, miniTable(cols, rows.slice(0, N), { onRow: (r) => go(`#/r/gm/${r.no}`) }), { flush: true, actions: `<button class="btn btn-sm" data-xl>${icon('download', 'sm')}Excel'e Gönder</button>` });
    tb.querySelector('[data-xl]').onclick = () => UI.exportCSV(`${mul} Gayrimenkul Raporu`, COLS.gayrimenkuller.map((c2) => ({ ...c2, hidden: false })), rows);
    h.appendChild(tb);
  }
  const REPORTS = {
    gmGenel(h) {
      const all = DB.gayrimenkuller.filter((g) => !g.arsiv);
      h.appendChild(kpiRow(kpi('Aktif gayrimenkul', fmtInt(all.length), { ic: 'building', href: '#/m/emlak/tum-gayrimenkuller' }) + kpi('Banka malı', fmtInt(all.filter((g) => g.mulkiyet === 'Banka Malı').length), { ic: 'shield', tone: 'success' }) + kpi('Kiralık', fmtInt(all.filter((g) => g.mulkiyet === 'Kiralık').length), { ic: 'key', tone: 'warning', foot: `Aylık kira: ${fmtMoney(sumBy(all, (g) => g.kiraBedeli))}` }) + kpi('Toplam alan', `${fmtInt(Math.round(sumBy(all, (g) => g.alan)))} m²`, { ic: 'layers' })));
      h.appendChild(row2(card('İllere göre dağılım (ilk 12)', UI.hbar(groupCount(all, (g) => UI.trTitle ? g.il : g.il).slice(0, 12).map((x) => ({ ...x, label: DB.trTitle(x.label), metric: 'Gayrimenkul' })))), card('Kullanım durumu', UI.donut(groupCount(all, (g) => g.kullanim).map((x) => ({ ...x, color: KUL_COLOR[x.label] }))))));
      h.appendChild(row2(card('Mülkiyet durumu', UI.donut(groupCount(all, (g) => g.mulkiyet))), card('Bina türü', UI.donut(groupCount(all, (g) => g.tur)))));
    },
    gmBanka(h) { gmMulkRapor(h, 'Banka Malı'); },
    gmKiralik(h) { gmMulkRapor(h, 'Kiralık'); },
    dagilim(h) {
      const all = DB.gayrimenkuller.filter((g) => !g.arsiv); const turler = ['Hizmet Binası', 'Lojman', 'Diğer'];
      const iller = groupCount(all, (g) => g.il).map((x) => x.label);
      const rows = iller.map((il) => { const a = all.filter((g) => g.il === il); return { il, ...Object.fromEntries(turler.map((t) => [t, a.filter((g) => g.tur === t).length])), toplam: a.length, alan: sumBy(a, (g) => g.alan) }; });
      h.appendChild(card('Alan dağılımı — illere göre (m², ilk 12)', UI.hbar(groupSum(all, (g) => DB.trTitle(g.il), (g) => g.alan).slice(0, 12).map((x) => ({ ...x, metric: 'm²' })), { fmt: (v) => fmtInt(Math.round(v)) })));
      h.appendChild(card('İl × Bina türü', miniTable([{ l: 'İl', f: (r) => `<b>${esc(DB.trTitle(r.il))}</b>` }].concat(turler.map((t) => ({ l: t, right: true, f: (r) => fmtInt(r[t]) }))).concat([{ l: 'Toplam', right: true, f: (r) => `<b>${fmtInt(r.toplam)}</b>` }, { l: 'Alan (m²)', right: true, f: (r) => fmtNum(r.alan) }]), rows, { foot: `<td>Genel toplam</td>${turler.map((t) => `<td class="right num">${fmtInt(sumBy(rows, (r) => r[t]))}</td>`).join('')}<td class="right num">${fmtInt(all.length)}</td><td class="right num">${fmtNum(sumBy(rows, (r) => r.alan))}</td>` }), { flush: true, actions: `<button class="btn btn-sm" data-xl>${icon('download', 'sm')}Excel'e gönder</button>` }));
      h.querySelector('[data-xl]').onclick = () => UI.exportCSV('Gayrimenkul Dağılım Raporu', [{ key: 'il', label: 'İl' }].concat(turler.map((t) => ({ key: t, label: t }))).concat([{ key: 'toplam', label: 'Toplam' }, { key: 'alan', label: 'Alan', type: 'num' }]), rows);
    },
    ozet(h) {
      const B = DB.binalar, S = DB.subeler, G = DB.gayrimenkuller;
      h.appendChild(kpiRow(kpi('Bina', fmtInt(B.length), { ic: 'building', href: '#/m/emlak/bina-kartlari' }) + kpi('Şube / bölge', fmtInt(S.filter((s) => s.tip !== 'GM BİRİMİ').length), { ic: 'store', href: '#/m/emlak/sube-kartlari' }) + kpi('Ortalama bina yaşı', `${Math.round(sumBy(B, (b) => DB.Y - b.yapimYili) / B.length)} yıl`, { ic: 'calendar' }) + kpi('İhtiyaç fazlası', fmtInt(G.filter((g) => g.ihtiyacFazlasi).length), { ic: 'archive', tone: 'warning', href: '#/m/emlak/ihtiyac-fazlasi' })));
      h.appendChild(kpiRow(kpi('İskan belgesi olmayan', fmtInt(B.filter((b) => b.iskanBelgesi === 'Hayır').length), { ic: 'alert', tone: 'danger', foot: `${B.filter((b) => b.iskanBelgesi === 'Veri Yok').length} binada veri yok` }) + kpi('Yangın merdiveni olmayan', fmtInt(B.filter((b) => b.yanginMerdiveni === 'Hayır').length), { ic: 'alert', tone: 'warning' }) + kpi('Erişilebilirliği kritik şube', fmtInt(S.filter((s) => accScore(s) != null && accScore(s) < 40).length), { ic: 'access', tone: 'danger' }) + kpi('Yüksek deprem riskli', fmtInt(G.filter((g) => g.depremIvme > 0.4).length), { ic: 'alert', tone: 'danger', foot: 'İvme > 0,40 g' })));
      h.appendChild(row2(card('İskan belgesi durumu', UI.donut(groupCount(B, (b) => b.iskanBelgesi))), card('Şube konsept tipleri', UI.hbar(groupCount(S.filter((s) => s.konsept), (s) => s.konsept).map((x) => ({ ...x, metric: 'Şube' }))))));
    },
    binaSube(h) {
      const rows = DB.binalar.map((b) => { const bol = DB.grup('bolumler', 'binaId', b.id); const dolu = sumBy(bol.filter((x) => x.aktif), (x) => x.kullanim); return { b, birim: DB.grup('subeler', 'binaId', b.id).length, toplam: b.toplamAlan, kul: sumBy(b.katlar, (k) => k.kullanim), ortak: b.ortakAlan, doluluk: Math.min(100, Math.round((dolu / Math.max(1, sumBy(b.katlar, (k) => k.kullanim))) * 100)) }; }).sort((a, c) => c.toplam - a.toplam);
      h.appendChild(card('En büyük 10 bina (toplam alan, m²)', UI.hbar(rows.slice(0, 10).map((r) => ({ label: r.b.ad, value: r.toplam, metric: 'm²' })), { fmt: (v) => fmtInt(Math.round(v)), onClick: (d) => { const r = rows.find((x) => x.b.ad === d.label); r && go(`#/r/bina/${r.b.id}`); } })));
      h.appendChild(card('Bina ve şube bazlı kullanım alanı', miniTable([{ l: 'Bina', f: (r) => `<span class="cell-link">${esc(r.b.ad)}</span>` }, { l: 'İl', f: (r) => esc(DB.trTitle(r.b.il)) }, { l: 'Şube/Birim', right: true, f: (r) => r.birim }, { l: 'Toplam (m²)', right: true, f: (r) => fmtNum(r.toplam) }, { l: 'Kullanım (m²)', right: true, f: (r) => fmtNum(r.kul) }, { l: 'Ortak (m²)', right: true, f: (r) => fmtNum(r.ortak) }, { l: 'Doluluk', f: (r) => `<div class="progress-cell"><div class="progress" style="width:80px"><span style="width:${r.doluluk}%"></span></div><span class="num">%${r.doluluk}</span></div>` }], rows.slice(0, 60), { onRow: (r) => go(`#/r/bina/${r.b.id}`) }), { flush: true }));
    },
    butce(h) {
      const P = DB.projeler.filter((p) => p.statu !== 'Proje İptal'); const tb = sumBy(P, (p) => p.butce), tg = sumBy(P, (p) => p.gerceklesen);
      h.appendChild(kpiRow(kpi('Toplam bütçe', fmtMoney(tb), { ic: 'wallet' }) + kpi('Gerçekleşen', fmtMoney(tg), { ic: 'receipt' }) + kpi('Gerçekleşme oranı', tb ? `%${Math.round((tg / tb) * 100)}` : '—', { ic: 'chart' }) + kpi('Bütçeyi aşan proje', fmtInt(P.filter((p) => p.gerceklesen > p.butce).length), { ic: 'alert', tone: 'danger', href: '#/m/insaat/tum-projeler' })));
      const turs = DB.PROJE_TUR; const by = turs.map((t) => P.filter((p) => p.tur === t));
      h.appendChild(card('Proje türüne göre bütçe ve gerçekleşen', UI.vbar(turs.map((t) => t.replace('Yeni Yer İnceleme / Değerlendirme', 'Yeni Yer İnc./Değ.')), [{ name: 'Bütçe', values: by.map((a) => sumBy(a, (p) => p.butce)) }, { name: 'Gerçekleşen', values: by.map((a) => sumBy(a, (p) => p.gerceklesen)) }], { fmt: fmtMoney })));
      h.appendChild(card('Tür bazında özet', miniTable([{ l: 'Proje türü', f: (r) => `<b>${esc(r.t)}</b>` }, { l: 'Proje', right: true, f: (r) => r.n }, { l: 'Bütçe', right: true, f: (r) => fmtMoney(r.b) }, { l: 'Gerçekleşen', right: true, f: (r) => fmtMoney(r.g) }, { l: 'Sapma', right: true, f: (r) => `<span style="color:${r.g > r.b ? 'var(--danger)' : 'var(--success)'}">${fmtMoney(r.g - r.b)}</span>` }], turs.map((t, i) => ({ t, n: by[i].length, b: sumBy(by[i], (p) => p.butce), g: sumBy(by[i], (p) => p.gerceklesen) }))), { flush: true }));
    },
    projeDurum(h) {
      const P = DB.projeler; const yrs = [DB.Y - 3, DB.Y - 2, DB.Y - 1, DB.Y];
      h.appendChild(row2(card('Statü dağılımı', UI.donut(groupCount(P, (p) => p.statu))), card('Yıllara göre başlayan projeler', UI.vbar(yrs.map(String), [{ name: 'Proje', values: yrs.map((y) => P.filter((p) => String(p.baslangic || '').startsWith(String(y))).length) }]))));
      h.appendChild(card('Mimar bazında devam eden proje yükü', UI.hbar(groupCount(P.filter((p) => p.mimar && ['Devam Ediyor', 'Proje Tanımlandı', 'Beklemede'].includes(p.statu)), (p) => p.mimar).map((x) => ({ ...x, metric: 'Aktif proje', color: x.label === ME.ad ? 'var(--s2)' : undefined })))));
    },
    gmKullanim(h) {
      const G = DB.gayrimenkuller.filter((g) => !g.arsiv);
      h.appendChild(row2(card('Kullanım durumu', UI.donut(groupCount(G, (g) => g.kullanim).map((x) => ({ ...x, color: KUL_COLOR[x.label] })))), card('Boş gayrimenkuller — illere göre', UI.hbar(groupCount(G.filter((g) => g.kullanim === 'Boş'), (g) => DB.trTitle(g.il)).slice(0, 10).map((x) => ({ ...x, metric: 'Boş gayrimenkul' }))))));
      h.appendChild(card('Boş ve tadilattaki gayrimenkuller', miniTable([{ l: 'No', f: (r) => `<span class="cell-link">${esc(r.no)}</span>` }, { l: 'Bina', f: (r) => esc(r.binaAdi) }, { l: 'İl', f: (r) => esc(DB.trTitle(r.il)) }, { l: 'Kullanım', f: (r) => badge(r.kullanim) }, { l: 'Mülkiyet', f: (r) => badge(r.mulkiyet) }, { l: 'Alan (m²)', right: true, f: (r) => fmtNum(r.alan) }], G.filter((g) => ['Boş', 'Tadilatta'].includes(g.kullanim)), { onRow: (r) => go(`#/r/gm/${r.no}`) }), { flush: true }));
    },
    faturaGider(h) {
      const F = DB.faturalar; const ms = last12();
      h.appendChild(kpiRow(kpi('Son 12 ay gider', fmtMoney(sumBy(F.filter((f) => f.tarih >= ms[0].key), (f) => f.toplam)), { ic: 'receipt' }) + kpi('Aksiyon bekleyen', fmtInt(F.filter((f) => f.durum === 'Aksiyon Bekliyor').length), { ic: 'clock', tone: 'warning', href: '#/m/insaat/aksiyon-bekleyen-faturalarim' }) + kpi('Ödemeler servisinde', fmtInt(F.filter((f) => f.durum === 'Ödemeler Servisinde').length), { ic: 'send', href: '#/m/insaat/tum-faturalar' }) + kpi('Reddedilen', fmtInt(F.filter((f) => f.durum === 'Reddedildi').length), { ic: 'xCircle', tone: 'danger' })));
      h.appendChild(card('Aylık fatura gideri (KDV dahil)', UI.line(ms.map((m) => m.label), [{ name: 'Gider', values: ms.map((m) => sumBy(F.filter((f) => String(f.tarih || '').startsWith(m.key)), (f) => f.toplam)) }], { fmt: fmtMoney })));
      h.appendChild(row2(card('En çok ödeme yapılan firmalar', UI.hbar(groupSum(F, (f) => f.firma, (f) => f.toplam).slice(0, 10).map((x) => ({ ...x, metric: 'Toplam' })), { fmt: (v) => UI.fmtCompact(v) + ' ₺' })), card('Fatura durumları', UI.donut(groupCount(F, (f) => f.durum)))));
    },
    talep(h) {
      const T = DB.talepler, Gv = DB.gorevler;
      const closed = T.filter((t) => t.kapanis); const avg = closed.length ? sumBy(closed, (t) => daysBetween(t.tarih, t.kapanis)) / closed.length : 0;
      const withSla = Gv.filter((g) => sla(g)); const ok = withSla.filter((g) => !sla(g).late).length;
      h.appendChild(kpiRow(kpi('Açık talep', fmtInt(T.filter((t) => t.durum === 'Açık').length), { ic: 'wrench', href: '#/m/talep/tum-acik-talepler' }) + kpi('Ortalama çözüm süresi', `${fmtNum(avg, 1)} gün`, { ic: 'clock' }) + kpi('Süresinde tamamlanma oranı', `%${Math.round((ok / Math.max(1, withSla.length)) * 100)}`, { ic: 'checkCircle', tone: 'success', foot: `${withSla.length - ok} görevde hedef aşıldı` }) + kpi('Geciken açık görev', fmtInt(Gv.filter((g) => sla(g)?.open && sla(g)?.late).length), { ic: 'alert', tone: 'danger', href: '#/m/talep/acik-gorevler?view=geciken' })));
      const weeks = Array.from({ length: 12 }, (_, i) => { const end = DB.addDays(DB.TODAY, -7 * (11 - i)); const start = DB.addDays(end, -6); return { s: DB.iso(start), e: DB.iso(end), label: `${String(start.getDate()).padStart(2, '0')} ${AYLAR[start.getMonth()]}` }; });
      h.appendChild(card('Haftalık açılan ve kapanan talepler', UI.line(weeks.map((w) => w.label), [{ name: 'Açılan', values: weeks.map((w) => T.filter((t) => t.tarih >= w.s && t.tarih <= w.e).length) }, { name: 'Kapanan', values: weeks.map((w) => T.filter((t) => t.kapanis && t.kapanis >= w.s && t.kapanis <= w.e).length) }])));
      h.appendChild(row2(card('Kategoriye göre talepler', UI.hbar(groupCount(T, (t) => t.kategori).map((x) => ({ ...x, metric: 'Talep' })))), card('Öncelik dağılımı', UI.donut(groupCount(T, (t) => t.oncelik)))));
      h.appendChild(card('En çok talep açılan şubeler', UI.hbar(groupCount(T, (t) => t.sube).slice(0, 10).map((x) => ({ ...x, metric: 'Talep' })), { onClick: (d) => { const s = DB.subeler.find((x) => x.ad === d.label); s && go(`#/r/sube/${s.kod}`); } })));
    },
    satinAlma(h) {
      const S = DB.satinAlma.filter((r) => r.talepEdenBirim === ME.birim); const ms = last12();
      h.appendChild(kpiRow(kpi('Bölüm talepleri', fmtInt(S.length), { ic: 'cart', href: '#/m/satinalma/bolumumun' }) + kpi('Süreçte olan', fmtInt(S.filter((r) => !['Tamamlandı', 'İptal'].includes(r.phase)).length), { ic: 'clock', tone: 'warning' }) + kpi('Tamamlanan', fmtInt(S.filter((r) => r.phase === 'Tamamlandı' || r.durum === 'Doğrudan Alım Yetkisi Onaylandı').length), { ic: 'checkCircle', tone: 'success' }) + kpi('Toplam bütçe tutarı', fmtMoney(sumBy(S, (r) => r.toplam)), { ic: 'wallet' })));
      h.appendChild(card('Aylık talep sayısı (bölümüm)', UI.vbar(ms.map((m) => m.label), [{ name: 'Talep', values: ms.map((m) => S.filter((r) => String(r.tarih || '').startsWith(m.key)).length) }])));
      h.appendChild(row2(card('Süreç aşamaları', UI.donut(DB.SA_PHASES.map((p) => ({ label: p, value: S.filter((r) => r.phase === p).length })))), card('Kategoriye göre bütçe', UI.hbar(groupSum(S.flatMap((r) => r.kalemler), (k) => k.kategori, (k) => k.tutar).map((x) => ({ ...x, metric: 'Tutar' })), { fmt: (v) => UI.fmtCompact(v) + ' ₺' }))));
      h.appendChild(card('Satın alma uzmanı iş yükü (süreçteki formlar)', UI.hbar(groupCount(S.filter((r) => r.uzman && !['Tamamlandı', 'İptal'].includes(r.phase)), (r) => r.uzman).map((x) => ({ ...x, metric: 'Form' })))));
    },
  };

  /* ---------------- Yeni satın alma talebi (sihirbaz) ---------------- */
  const STEPS = ['Genel Bilgiler', 'Ürün / Hizmet', 'Tedarikçi & Teknik', 'Dosyalar', 'Onay & Gönder'];
  const SORU = { Mobilya: ['Mevcut mobilya standardına uygun mu?', 'Montaj hizmeti dahil mi?'], 'Dekorasyon': ['Ölçü alımı yapıldı mı?'], 'Reklam/Tabela': ['Belediye ruhsatı gerekiyor mu?'], Mekanik: ['Mevcut sistemle uyumlu mu?', 'Garanti süresi (ay)?'], Elektrik: ['Enerji verimlilik sınıfı?'], Hizmet: ['Hizmet süresi (ay)?'], Yazılım: ['Lisans süresi?', 'Kullanıcı sayısı?'], Sigorta: ['Poliçe başlangıç tarihi?'] };
  const blankDraft = () => ({ id: 'D' + Date.now().toString(36), updated: TODAY, step: 0, konu: '', butceVar: '', ekTalep: 'HAYIR', dogrudan: '', kisiselVeri: '', borcBolum: ME.birim, faturaBolum: ME.birim, teslimAlan: ME.ad, sozlesmeBirim: '', sozlesmeOnaycilar: [], teslimAdresi: '', teslimTarihi: '', kalemler: [{ kategori: '', kalem: '', tanim: '', aciklama: '', kdv: 20, miktar: 1, birim: 'Adet', tutar: '', donem: String(DB.Y) }], kurlar: [], dahiliNot: '', sorular: {}, tedarikciCoklu: '', onerilen: [], teknikIster: 'Yok', teknik: [], dosyalar: [], ekler: [], onayci: '', onayNotu: '' });
  function renderWizard(root, params) {
    if (!can('satinalma')) { root.innerHTML = `${crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'Satın Alma' }, { label: 'Yeni Satın Alma Talebi' }])}<div class="empty card" style="padding:70px 20px"><div class="ill">${icon('lock', 'lg')}</div><b>Satın Alma Formu Oluşturma Yetkiniz Yok</b>Yöneticinizden bu alan için yetki isteyebilirsiniz.<div style="margin-top:16px" class="row"><span class="grow"></span>${YETKI.lockHtml('satinalma', 'Satın alma formu oluşturma yetkiniz yok')}<span class="grow"></span></div></div>`; return; }
    const drafts = DB.LS.get('drafts', []);
    let d = params.d ? drafts.find((x) => x.id === params.d) : null;
    const isNewDraft = !d; if (!d) d = blankDraft();
    let saved = !isNewDraft; let saveT;
    const persist = (silent) => { d.updated = TODAY; const all = DB.LS.get('drafts', []).filter((x) => x.id !== d.id); all.unshift(d); DB.LS.set('drafts', all); saved = true; const a = root.querySelector('[data-autosave]'); if (a) { const n = new Date(); a.innerHTML = `${icon('checkCircle', 'sm')} Taslak kaydedildi · ${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`; } if (!silent) toast('Taslak olarak kaydedildi'); APP.refreshNav(); };
    const autosave = () => { clearTimeout(saveT); const a = root.querySelector('[data-autosave]'); if (a) a.innerHTML = `${icon('clock', 'sm')} Kaydediliyor…`; saveT = setTimeout(() => { if (d.konu || d.kalemler.some((k) => k.kalem)) persist(true); else if (a) a.innerHTML = ''; }, 700); };
    let kirli = false; root.addEventListener('input', () => { kirli = true; }); root.addEventListener('change', () => { kirli = true; });
    const wz = root; OTURUM.dinle(wz, () => { if (!kirli || !root.querySelector('.wizard-foot')) return false; clearTimeout(saveT); persist(true); return true; });
    const totals = () => { const net = sumBy(d.kalemler, (k) => (Number(k.tutar) || 0)); const brut = sumBy(d.kalemler, (k) => (Number(k.tutar) || 0) * (1 + (Number(k.kdv) || 0) / 100)); return { net, kdv: brut - net, brut }; };
    const valid = (i) => {
      const e = [];
      if (i === 0) { if (!d.konu || d.konu.trim().length < 5) e.push(['konu', 'Talebin konusunu girin (en az 5 karakter)']); if (!d.butceVar) e.push(['butceVar', 'Bütçe durumu seçin']); if (!d.dogrudan) e.push(['dogrudan', 'Doğrudan/mahallen alım sorusunu yanıtlayın']); if (!d.kisiselVeri) e.push(['kisiselVeri', 'Kişisel veri aktarımı sorusunu yanıtlayın']); }
      if (i === 1) { if (!d.teslimAdresi.trim()) e.push(['teslimAdresi', 'Teslimat adresi girin']); const okItems = d.kalemler.filter((k) => k.kategori && k.kalem && Number(k.miktar) > 0 && Number(k.tutar) > 0); if (!okItems.length) e.push(['kalemler', 'En az bir eksiksiz ürün/hizmet satırı ekleyin (kategori, kalem, miktar, tutar)']); }
      if (i === 2) { if (!d.tedarikciCoklu) e.push(['tedarikciCoklu', 'Tedarikçi sorusunu yanıtlayın']); if (d.teknikIster === 'Var' && !d.teknik.some((t) => t.soru)) e.push(['teknik', 'En az bir teknik ister ekleyin']); }
      if (i === 4) { if (!d.onayci) e.push(['onayci', 'Onay alınacak yöneticiyi seçin']); }
      return e;
    };
    const opt = (list, v, empty = true) => (empty ? '<option value="">Seçiniz…</option>' : '') + list.map((x) => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
    const withCur = (list, v) => (v && !list.includes(v) ? list.concat([v]) : list); // Excel'den gelen listede olmayan değer kaybolmasın
    const seg = (k, opts) => `<div class="seg" role="radiogroup">${opts.map((o) => `<label><input type="radio" name="w_${k}" data-w="${k}" value="${esc(o[0])}" ${d[k] === o[0] ? 'checked' : ''}><span>${esc(o[1])}</span></label>`).join('')}</div>`;
    const errFor = (errs, k) => { const x = errs.find((e) => e[0] === k); return x ? `<div class="err">${esc(x[1])}</div>` : ''; };
    let showErr = false;

    function stepHtml(i, errs) {
      const E = (k) => (showErr ? errFor(errs, k) : '');
      if (i === 0) return `
        <details class="card section" open><summary>${icon('info')}Talep Bilgileri${icon('chevDown', 'chev')}</summary><div class="section-body"><div class="form-grid">
          <div class="field"><label>Form Numarası</label><input class="input" disabled value="Gönderimde atanacak"></div>
          <div class="field"><label>Tarih</label><input class="input" disabled value="${fmtDate(TODAY)}"></div>
          <div class="field"><label>Adı Soyadı</label><input class="input" disabled value="${esc(ME.ad)} - ${ME.sicil}"></div>
          <div class="field"><label>Birimi</label><input class="input" disabled value="${esc(ME.birim)}"></div></div></div></details>
        <details class="card section" open><summary>${icon('file')}Genel Bilgiler${icon('chevDown', 'chev')}</summary><div class="section-body"><div class="form-grid">
          <div class="field span-2"><label for="w_konu">Talebin Konusu <span class="req">*</span></label><input class="input ${showErr && errs.some((e) => e[0] === 'konu') ? 'invalid' : ''}" id="w_konu" data-w="konu" value="${esc(d.konu)}" placeholder="Örn. Kule 1 Kat 22 - Toplantı odaları masa cila yenilemesi" maxlength="160">${E('konu')}<div class="hint">Lokasyon + iş tanımı biçiminde yazmanız aramayı kolaylaştırır.</div></div>
          <div class="field"><label>Talebin Bütçesi Var Mı? <span class="req">*</span></label>${seg('butceVar', [['EVET', 'Evet'], ['HAYIR', 'Hayır']])}${E('butceVar')}</div>
          <div class="field"><label>Ek Talep Mi?</label>${seg('ekTalep', [['EVET', 'Evet'], ['HAYIR', 'Hayır']])}</div>
          <div class="field"><label for="w_borc">Borç Kaydı Yapılacak Bölüm</label><select class="select" id="w_borc" data-w="borcBolum">${opt(DB.BIRIMLER, d.borcBolum, false)}</select></div>
          <div class="field"><label for="w_fat">Fatura Sürecini Başlatacak Bölüm</label><select class="select" id="w_fat" data-w="faturaBolum">${opt(DB.BIRIMLER, d.faturaBolum, false)}</select></div>
          <div class="field"><label>Doğrudan/Mahallen Alım Talebi Mi? <span class="req">*</span></label>${seg('dogrudan', [['EVET', 'Evet'], ['HAYIR', 'Hayır']])}${E('dogrudan')}</div>
          <div class="field"><label for="w_teslim">Teslim Alacak Kişi</label><select class="select" id="w_teslim" data-w="teslimAlan">${opt(withCur([ME.ad].concat(DB.KISI.calisanlar().filter((x) => x !== ME.ad)), d.teslimAlan), d.teslimAlan, false)}</select></div>
          <div class="field span-2"><label>Alınacak ürün/hizmet kapsamında kişisel verilerin yurt dışına aktarımı söz konusu mu? <span class="req">*</span></label>${seg('kisiselVeri', [['EVET', 'Evet'], ['HAYIR', 'Hayır']])}${E('kisiselVeri')}${d.kisiselVeri === 'EVET' ? '<div class="hint" style="color:var(--warning)">KVKK uyum ekibinin onayı akışa otomatik eklenecektir.</div>' : ''}</div>
          <div class="field span-2"><label for="w_ilgili">İlgili Proje / Şube Kodu <small class="muted">(isteğe bağlı)</small></label><select class="select" id="w_ilgili" data-w="ilgiliKod"><option value="">Bağlantı yok</option><optgroup label="Aktif Projeler (bütçe takibine dahil olur)">${DB.projeler.filter((p) => ACTIVE_P.includes(p.statu)).map((p) => `<option value="${esc(p.kod)}" ${d.ilgiliKod === p.kod ? 'selected' : ''}>${esc(p.kod)} · ${esc(p.ad)}</option>`).join('')}</optgroup><optgroup label="Şubeler">${DB.subeler.filter((s) => s.tip === 'ŞUBE').map((s) => `<option value="${esc(s.kod)}" ${d.ilgiliKod === s.kod ? 'selected' : ''}>${esc(s.kod)} · ${esc(s.ad)}</option>`).join('')}</optgroup></select><div class="hint">Proje seçilirse form onaylandığında proje kartındaki Bütçe → Taahhüt → Gerçekleşen grafiğine eklenir.</div></div>
          <div class="field"><label for="w_sb">Sözleşme Sahibi Birim</label><select class="select" id="w_sb" data-w="sozlesmeBirim">${opt(DB.BIRIMLER, d.sozlesmeBirim)}</select></div>
          <div class="field"><label for="w_so">Talep Sahibi Bölüm Sözleşme Onaycısı</label><div class="row"><select class="select" id="w_so">${opt(DB.KISI.yoneticiler(), '')}</select><button class="btn" data-act="addOnayci" type="button">${icon('plus', 'sm')}Ekle</button></div></div>
          ${d.sozlesmeOnaycilar.length ? `<div class="span-2"><table class="mini"><thead><tr><th>Sicil No</th><th>Ad Soyad</th><th class="right">Sil</th></tr></thead><tbody>${d.sozlesmeOnaycilar.map((o, j) => `<tr><td class="num">${esc(o.sicil)}</td><td>${esc(o.ad)}</td><td class="right"><button class="icon-btn sm" data-act="delOnayci" data-i="${j}" aria-label="Sil">${icon('trash', 'sm')}</button></td></tr>`).join('')}</tbody></table></div>` : ''}
        </div></div></details>`;
      if (i === 1) {
        const t = totals();
        return `
        <details class="card section" open><summary>${icon('truck')}Teslimat Bilgileri${icon('chevDown', 'chev')}</summary><div class="section-body"><div class="form-grid">
          <div class="field"><label for="w_adr">Teslimat Adresi <span class="req">*</span></label><textarea class="textarea ${showErr && errs.some((e) => e[0] === 'teslimAdresi') ? 'invalid' : ''}" id="w_adr" data-w="teslimAdresi" placeholder="Teslimatın yapılacağı açık adres">${esc(d.teslimAdresi)}</textarea>${E('teslimAdresi')}${DB.ADRESLER.length ? `<div class="row" style="gap:6px;flex-wrap:wrap">${DB.ADRESLER.map(([l, x]) => `<button class="chip" type="button" data-adr="${esc(x)}">${esc(l)}</button>`).join('')}</div>` : ''}</div>
          <div class="field"><label for="w_tt">Talep Edilen Teslim/Proje Başlangıç Tarihi</label><input class="input" type="date" id="w_tt" data-w="teslimTarihi" value="${esc(d.teslimTarihi)}" min="${TODAY}"></div>
        </div></div></details>
        <details class="card section" open><summary>${icon('cart')}Ürün / Hizmet${icon('chevDown', 'chev')}</summary><div class="section-body" style="padding:0">
          <div class="mini-wrap"><table class="mini items-table"><thead><tr><th>No</th><th>Kategori</th><th>Kalem</th><th>Kısa Tanım</th><th>Firmaya İletilecek Satır Açıklaması</th><th>KDV</th><th>Miktar</th><th>Birimi</th><th>Talebe Ayrılan Bütçe Tutarı</th><th>Dönem</th><th></th></tr></thead><tbody>
          ${d.kalemler.map((k, j) => `<tr data-row="${j}"><td class="num" style="padding-top:16px">${j + 1}</td>
            <td><select class="select" data-it="kategori">${opt(withCur(Object.keys(DB.KATEGORI_SA), k.kategori), k.kategori)}</select></td>
            <td><select class="select" data-it="kalem" ${k.kategori || k.kalem ? '' : 'disabled'}>${opt(withCur(DB.KATEGORI_SA[k.kategori] || [], k.kalem), k.kalem)}</select></td>
            <td><input class="input" data-it="tanim" value="${esc(k.tanim)}" style="min-width:140px"></td>
            <td><input class="input" data-it="aciklama" value="${esc(k.aciklama)}" style="min-width:180px"></td>
            <td><select class="select" data-it="kdv" style="min-width:76px">${[0, 1, 10, 20].map((x) => `<option value="${x}" ${+k.kdv === x ? 'selected' : ''}>%${x}</option>`).join('')}</select></td>
            <td><input class="input num" type="number" min="0" data-it="miktar" value="${esc(k.miktar)}" style="min-width:76px;text-align:right"></td>
            <td><select class="select" data-it="birim">${opt(DB.BIRIM_OLCU, k.birim, false)}</select></td>
            <td><input class="input num" type="number" min="0" step="0.01" data-it="tutar" value="${esc(k.tutar)}" placeholder="0,00" style="min-width:120px;text-align:right"></td>
            <td><select class="select" data-it="donem" style="min-width:86px">${opt([String(DB.Y), String(DB.Y + 1)], k.donem, false)}</select></td>
            <td><button class="icon-btn sm" type="button" data-act="delItem" data-i="${j}" aria-label="Satırı sil" ${d.kalemler.length === 1 ? 'disabled' : ''}>${icon('trash', 'sm')}</button></td></tr>`).join('')}
          </tbody><tfoot><tr><td colspan="8">Genel Toplam Tutar (TL)</td><td class="right num" data-tot="net">${fmtNum(t.net)}</td><td colspan="2"></td></tr><tr><td colspan="8">Genel Toplam Tutar (TL) — KDV Dahil</td><td class="right num" data-tot="brut">${fmtNum(t.brut)}</td><td colspan="2"></td></tr></tfoot></table></div>
          <div style="padding:12px 18px;flex-wrap:wrap" class="row"><button class="btn" type="button" data-act="addItem">${icon('plus', 'sm')}Satır ekle</button>${E('kalemler')}<span class="grow"></span><button class="btn" type="button" data-act="kalemXin">${icon('upload', 'sm')}Excel'den Kalem Yükle</button><button class="btn" type="button" data-act="kalemXout">${icon('download', 'sm')}Kalemleri Excel'e Aktar</button></div>
        </div></details>
        <details class="card section" ${d.kurlar.length ? 'open' : ''}><summary>${icon('wallet')}Kullanılan Kurlar <span class="muted" style="font-weight:400;font-size:13px">(dövizli alımlarda)</span>${icon('chevDown', 'chev')}</summary><div class="section-body">
          ${d.kurlar.map((k, j) => `<div class="row" style="margin-bottom:8px"><select class="select" data-kur="${j}" data-kk="doviz" style="max-width:140px">${opt(['USD', 'EUR', 'GBP', 'CHF'], k.doviz, false)}</select><input class="input num" type="number" step="0.0001" data-kur="${j}" data-kk="kur" value="${esc(k.kur)}" placeholder="Kur" style="max-width:160px"><button class="icon-btn sm" type="button" data-act="delKur" data-i="${j}">${icon('trash', 'sm')}</button></div>`).join('')}
          <button class="btn btn-sm" type="button" data-act="addKur">${icon('plus', 'sm')}Döviz ekle</button></div></details>
        <details class="card section"><summary>${icon('file')}Satın Almaya İletilecek Dahili Notlar${icon('chevDown', 'chev')}</summary><div class="section-body"><textarea class="textarea" data-w="dahiliNot" placeholder="Satın alma uzmanının görmesini istediğiniz notlar">${esc(d.dahiliNot)}</textarea></div></details>`;
      }
      if (i === 2) {
        const kats = [...new Set(d.kalemler.map((k) => k.kategori).filter(Boolean))];
        const qs = kats.flatMap((k) => (SORU[k] || []).map((q) => ({ k, q })));
        const sug = DB.tedarikciler.filter((t) => kats.some((k) => t.kategori === k || (k === 'Dekorasyon' && t.kategori === 'Reklam/Tabela'))).sort((a, b) => b.puan - a.puan).slice(0, 6);
        return `
        <details class="card section" open><summary>${icon('help')}Soru Setleri${icon('chevDown', 'chev')}</summary><div class="section-body">${qs.length ? `<div class="form-grid">${qs.map((x) => `<div class="field"><label>${esc(x.q)} <span class="tag">${esc(x.k)}</span></label><input class="input" data-q="${esc(x.q)}" value="${esc(d.sorular[x.q] || '')}"></div>`).join('')}</div>` : '<p class="muted" style="margin:0">Ürün/hizmet satırlarında kategori seçtiğinizde ilgili sorular burada görünür.</p>'}</div></details>
        <details class="card section" open><summary>${icon('truck')}Tedarikçi Soruları${icon('chevDown', 'chev')}</summary><div class="section-body">
          <div class="field"><label>Teklif alınabilecek tedarikçi sayısı birden fazla mı? <span class="req">*</span></label>${seg('tedarikciCoklu', [['Evet', 'Evet, birden fazla tedarikçiden teklif alınabilir'], ['Hayır', 'Hayır, tek tedarikçi var']])}${E('tedarikciCoklu')}</div>
          ${sug.length ? `<div class="field" style="margin-top:18px"><label>Önerilen tedarikçiler <span class="badge violet plain">Yeni</span></label><div class="hint" style="margin-bottom:6px">Kategoriye ve geçmiş performans puanına göre önerilir. Seçtikleriniz satın alma uzmanına iletilir.</div><div class="chips">${sug.map((t) => `<button type="button" class="chip ${d.onerilen.includes(t.ad) ? 'on' : ''}" data-ted="${esc(t.ad)}">${esc(t.kisa)} <span class="count">★ ${fmtNum(t.puan, 1)}</span></button>`).join('')}</div></div>` : ''}
        </div></details>
        <details class="card section" open><summary>${icon('sliders')}Teknik İsterler${icon('chevDown', 'chev')}</summary><div class="section-body">
          <a href="#/kilavuz" style="display:inline-flex;gap:6px;align-items:center;margin-bottom:10px">${icon('book', 'sm')}Teknik Şartname Hazırlama Kılavuzu</a>
          <div class="field"><label>Teknik ister</label>${seg('teknikIster', [['Yok', 'Yok'], ['Var', 'Var']])}</div>
          ${d.teknikIster === 'Var' ? `<div style="margin-top:14px"><table class="mini"><thead><tr><th style="width:110px">Kod</th><th>Soru</th><th>Cevap</th><th></th></tr></thead><tbody>${d.teknik.map((t, j) => `<tr><td><input class="input" data-tk="${j}" data-tf="kod" value="${esc(t.kod)}"></td><td><input class="input" data-tk="${j}" data-tf="soru" value="${esc(t.soru)}"></td><td><input class="input" data-tk="${j}" data-tf="cevap" value="${esc(t.cevap)}"></td><td><button class="icon-btn sm" type="button" data-act="delTek" data-i="${j}">${icon('trash', 'sm')}</button></td></tr>`).join('')}</tbody></table><button class="btn btn-sm" style="margin-top:10px" type="button" data-act="addTek">${icon('plus', 'sm')}Teknik ister ekle</button>${E('teknik')}</div>` : ''}
        </div></details>`;
      }
      if (i === 3) {
        const fileRows = (list, key) => list.map((f, j) => `<div class="file-row"><span class="file-ic">${esc((f.name.split('.').pop() || 'DOS').slice(0, 4).toUpperCase())}</span><div style="min-width:0;flex:1"><div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(f.name)}</div><div class="muted" style="font-size:12px">${(f.size / 1024).toFixed(0)} KB</div></div><input class="input" style="max-width:320px" placeholder="Lütfen buraya dosya açıklamasını giriniz" data-fd="${key}" data-i="${j}" value="${esc(f.aciklama || '')}"><button class="icon-btn sm" type="button" data-act="delFile" data-key="${key}" data-i="${j}" aria-label="Dosyayı kaldır">${icon('trash', 'sm')}</button></div>`).join('');
        return `
        <details class="card section" open><summary>${icon('send')}Tedarikçiye İletilecek Dosyalar <span class="muted" style="font-weight:400;font-size:13px">(en fazla 5)</span>${icon('chevDown', 'chev')}</summary><div class="section-body">
          <label class="dropzone" data-drop="dosyalar">${icon('upload', 'lg')}<div style="margin-top:8px"><b>Dosyaları sürükleyip bırakın</b> veya seçmek için tıklayın</div><div style="font-size:12px;margin-top:4px">PDF, DWG, XLSX, JPG — dosya başına 25 MB</div><input type="file" multiple hidden data-file="dosyalar"></label>
          <div class="file-list">${fileRows(d.dosyalar, 'dosyalar')}</div></div></details>
        <details class="card section" open><summary>${icon('file')}Ek Dokümanlar${icon('chevDown', 'chev')}</summary><div class="section-body">
          <label class="dropzone" data-drop="ekler">${icon('upload', 'lg')}<div style="margin-top:8px"><b>Ek doküman ekleyin</b> — yalnızca iç onay akışında görünür</div><input type="file" multiple hidden data-file="ekler"></label>
          <div class="file-list">${fileRows(d.ekler, 'ekler')}</div></div></details>
        <p class="muted" style="font-size:12.5px">${icon('info', 'sm')} Bu adımda dosyaların yalnızca adı ve boyutu kaydedilir. Dosyanın kendisini form kaydındaki Ekler ve Notlar sekmesinden ekleyin.</p>`;
      }
      const t = totals();
      return `
        <details class="card section" open><summary>${icon('users')}Onaycı Seçimi${icon('chevDown', 'chev')}</summary><div class="section-body"><div class="field"><label for="w_on">Onay Alınacak Yönetici <span class="req">*</span></label><select class="select ${showErr && errs.some((e) => e[0] === 'onayci') ? 'invalid' : ''}" id="w_on" data-w="onayci">${opt(withCur(DB.KISI.yoneticiler().filter((x) => x !== ME.ad), d.onayci), d.onayci)}</select>${E('onayci')}<div class="hint">${t.brut > 500000 ? `${icon('alert', 'sm')} Tutar 500.000 ₺ üzerinde olduğu için akışa İhale Komitesi onayı eklenecek.` : 'Tutar limiti dahilinde tek onay yeterlidir.'}</div></div></div></details>
        <details class="card section" open><summary>${icon('edit')}Onay Notları${icon('chevDown', 'chev')}</summary><div class="section-body"><textarea class="textarea" data-w="onayNotu" placeholder="Onay notu eklemek için mesaj giriniz">${esc(d.onayNotu)}</textarea></div></details>
        <details class="card section" open><summary>${icon('checkCircle')}Gönderim Öncesi Özet${icon('chevDown', 'chev')}</summary><div class="section-body"><div class="kv">${[['Konu', d.konu], ['Bütçe var mı?', d.butceVar], ['Doğrudan alım', d.dogrudan], ['Teslimat adresi', d.teslimAdresi], ['Teslim tarihi', fmtDate(d.teslimTarihi)], ['Kalem sayısı', d.kalemler.filter((k) => k.kalem).length], ['Tedarikçi', d.tedarikciCoklu === 'Evet' ? 'Birden fazla' : d.tedarikciCoklu === 'Hayır' ? 'Tek tedarikçi' : ''], ['Önerilen tedarikçi', d.onerilen.join(', ')], ['Dosyalar', `${d.dosyalar.length + d.ekler.length} dosya`], ['KDV dahil toplam', fmtMoney(t.brut)]].map(([k, v]) => `<div><span>${esc(k)}</span><span>${esc(v) || '<span class="muted">—</span>'}</span></div>`).join('')}</div></div></details>
        <details class="card section"><summary>${icon('history')}Tarihçe${icon('chevDown', 'chev')}</summary><div class="section-body"><p class="muted" style="margin:0">Form gönderildiğinde onay adımları burada listelenir.</p></div></details>`;
    }

    function render() {
      const errs = valid(d.step); const t = totals();
      const stepsDone = STEPS.map((_, i) => valid(i).length === 0);
      root.innerHTML = `${crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'Satın Alma', href: '#/m/satinalma/olusturdugum' }, { label: 'Yeni Satın Alma Talebi' }])}
        <div class="page-head"><div><h1>Satın Alma Talebi <span class="badge info plain">Form Yaratılıyor</span></h1><div class="sub">Adımları tamamlayın; değişiklikler taslak olarak otomatik kaydedilir.</div></div><div class="actions"><button class="btn" data-act="yetkililer">${icon('users', 'sm')}Yetkililer</button><a class="btn" href="#/m/satinalma/olusturdugum">${icon('link', 'sm')}İlişkili formları göster</a></div></div>
        <div class="card" style="padding:18px 12px 4px;margin-bottom:16px"><div class="stepper" role="tablist">${STEPS.map((s, i) => `<button type="button" class="st ${i === d.step ? 'cur' : stepsDone[i] && i < d.step ? 'done' : ''}" data-step="${i}"><span class="n">${stepsDone[i] && i < d.step ? '✓' : i + 1}</span>${esc(s)}</button>`).join('')}</div></div>
        <div class="wizard"><form class="stack" data-form novalidate style="gap:0">${stepHtml(d.step, errs)}</form>
          <aside class="wizard-side">
            <div class="card"><div class="card-head"><h3>Özet</h3></div><div class="card-body"><div class="summary-list"><div><span>Form ID</span><span class="num">${isNewDraft && !saved ? '0' : esc(d.id)}</span></div><div><span>Statü</span><b>Form Yaratılıyor</b></div><div><span>Dolduran</span><span>${esc(ME.ad)}</span></div><div class="dd-sep" style="margin:4px 0"></div><div><span>Ara toplam</span><span class="num" data-sum="net">${fmtMoney(t.net)}</span></div><div><span>KDV</span><span class="num" data-sum="kdv">${fmtMoney(t.kdv)}</span></div><div><span>KDV dahil</span><span class="total num" data-sum="brut">${fmtMoney(t.brut)}</span></div></div></div></div>
            <div class="card"><div class="card-head"><h3>Kontrol listesi</h3></div><div class="card-body"><ul class="checklist">${STEPS.map((s, i) => `<li class="${stepsDone[i] ? 'ok' : ''}">${icon(stepsDone[i] ? 'checkCircle' : 'minusCircle', 'sm')}${esc(s)}</li>`).join('')}</ul></div></div>
          </aside></div>
        <div class="wizard-foot"><span class="autosave" data-autosave>${saved ? `${icon('checkCircle', 'sm')} Taslak kayıtlı` : ''}</span><span class="grow"></span>
          ${d.step > 0 ? `<button class="btn" data-act="prev">${icon('arrowLeft', 'sm')}Geri</button>` : ''}<button class="btn" data-act="draft">${icon('save', 'sm')}Taslak olarak kaydet</button>
          ${d.step < STEPS.length - 1 ? `<button class="btn btn-primary" data-act="next">İleri${icon('arrowRight', 'sm')}</button>` : `<button class="btn btn-primary" data-act="send">${icon('send', 'sm')}Gönder</button>`}</div>`;
    }
    const updateTotals = () => { const t = totals(); const q = (s) => root.querySelector(s); if (q('[data-tot=net]')) q('[data-tot=net]').textContent = fmtNum(t.net); if (q('[data-tot=brut]')) q('[data-tot=brut]').textContent = fmtNum(t.brut); q('[data-sum=net]').textContent = fmtMoney(t.net); q('[data-sum=kdv]').textContent = fmtMoney(t.kdv); q('[data-sum=brut]').textContent = fmtMoney(t.brut); };
    const addFiles = (key, files) => { const list = d[key]; for (const f of files) { if (key === 'dosyalar' && list.length >= 5) { toast('En fazla 5 dosya eklenebilir', { type: 'warn' }); break; } list.push({ name: f.name, size: f.size, aciklama: '' }); } autosave(); render(); };

    root.addEventListener('submit', (e) => e.preventDefault());
    root.oninput = (e) => {
      const t = e.target;
      if (t.dataset.w && t.type !== 'radio') { d[t.dataset.w] = t.value; t.classList.remove('invalid'); autosave(); if (t.dataset.w === 'kisiselVeri') render(); }
      if (t.dataset.it) { const j = +t.closest('tr').dataset.row; d.kalemler[j][t.dataset.it] = t.value; updateTotals(); autosave(); }
      if (t.dataset.q) { d.sorular[t.dataset.q] = t.value; autosave(); }
      if (t.dataset.tk) { d.teknik[+t.dataset.tk][t.dataset.tf] = t.value; autosave(); }
      if (t.dataset.kur) { d.kurlar[+t.dataset.kur][t.dataset.kk] = t.value; autosave(); }
      if (t.dataset.fd) { d[t.dataset.fd][+t.dataset.i].aciklama = t.value; autosave(); }
    };
    root.onchange = (e) => {
      const t = e.target;
      if (t.dataset.w && t.type === 'radio') { d[t.dataset.w] = t.value; autosave(); if (['teknikIster', 'kisiselVeri'].includes(t.dataset.w)) render(); }
      if (t.dataset.w && t.tagName === 'SELECT') { d[t.dataset.w] = t.value; t.classList.remove('invalid'); autosave(); }
      if (t.dataset.it) { const j = +t.closest('tr').dataset.row; d.kalemler[j][t.dataset.it] = t.value; if (t.dataset.it === 'kategori') { d.kalemler[j].kalem = ''; render(); } else updateTotals(); autosave(); }
      if (t.dataset.kur) { d.kurlar[+t.dataset.kur][t.dataset.kk] = t.value; autosave(); }
      if (t.dataset.file) addFiles(t.dataset.file, t.files);
    };
    root.onclick = (e) => {
      const s = e.target.closest('[data-step]'); if (s) { const to = +s.dataset.step; if (to > d.step) { for (let i = d.step; i < to; i++) if (valid(i).length) { d.step = i; showErr = true; render(); toast('Önce bu adımdaki eksikleri tamamlayın', { type: 'error' }); return; } } showErr = false; d.step = to; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      const adr = e.target.closest('[data-adr]'); if (adr) { d.teslimAdresi = adr.dataset.adr; autosave(); render(); return; }
      const ted = e.target.closest('[data-ted]'); if (ted) { const n = ted.dataset.ted; d.onerilen = d.onerilen.includes(n) ? d.onerilen.filter((x) => x !== n) : d.onerilen.concat(n); ted.classList.toggle('on'); autosave(); return; }
      const a = e.target.closest('[data-act]'); if (!a) return;
      const act = a.dataset.act;
      if (act === 'next') { const errs = valid(d.step); if (errs.length) { showErr = true; render(); const first = root.querySelector('.invalid, .err'); first && first.scrollIntoView({ behavior: 'smooth', block: 'center' }); toast(errs[0][1], { type: 'error' }); return; } showErr = false; d.step++; autosave(); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      if (act === 'prev') { showErr = false; d.step--; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      if (act === 'draft') persist(false);
      if (act === 'kalemXout') { const rows = d.kalemler.filter((k) => k.kalem || k.kategori); if (!rows.length) { toast('Aktarılacak kalem yok', { type: 'warn' }); return; } exportKalem(d.konu || 'Yeni talep', rows); }
      if (act === 'kalemXin') kalemImport((items, mode) => { d.kalemler = mode === 'ekle' ? d.kalemler.filter((k) => k.kalem || k.kategori).concat(items) : items; autosave(); render(); toast(`${items.length} kalem yüklendi`); }, d.kalemler.some((k) => k.kalem));
      if (act === 'addItem') { d.kalemler.push({ kategori: '', kalem: '', tanim: '', aciklama: '', kdv: 20, miktar: 1, birim: 'Adet', tutar: '', donem: String(DB.Y) }); render(); }
      if (act === 'delItem') { d.kalemler.splice(+a.dataset.i, 1); autosave(); render(); }
      if (act === 'addKur') { d.kurlar.push({ doviz: 'USD', kur: '' }); render(); }
      if (act === 'delKur') { d.kurlar.splice(+a.dataset.i, 1); autosave(); render(); }
      if (act === 'addTek') { d.teknik.push({ kod: `T${d.teknik.length + 1}`, soru: '', cevap: '' }); render(); }
      if (act === 'delTek') { d.teknik.splice(+a.dataset.i, 1); autosave(); render(); }
      if (act === 'delFile') { d[a.dataset.key].splice(+a.dataset.i, 1); autosave(); render(); }
      if (act === 'addOnayci') { const so = root.querySelector('#w_so'); const v = so.value; if (!v) { so.classList.add('invalid'); so.focus(); toast('Önce listeden bir onaycı seçin', { type: 'warn' }); return; } if (d.sozlesmeOnaycilar.some((o) => o.ad === v)) toast(`${esc(v)} zaten listede`, { type: 'warn' }); else d.sozlesmeOnaycilar.push({ ad: v, sicil: String((DB.grup('kullanicilar', 'ad', v)[0] || {}).sicil || '') }); autosave(); render(); }
      if (act === 'delOnayci') { d.sozlesmeOnaycilar.splice(+a.dataset.i, 1); autosave(); render(); }
      if (act === 'yetkililer') modal({ title: 'Form yetkilileri', icon: 'users', body: `<ul class="list-plain"><li><span class="avatar sm">${ME.initials}</span><div class="li-t"><b>${esc(ME.ad)}</b><small>Dolduran · ${esc(ME.birim)}</small></div></li><li><span class="avatar sm">${d.onayci ? initials(d.onayci) : '?'}</span><div class="li-t"><b>${esc(d.onayci || 'Henüz seçilmedi')}</b><small>Onaycı yönetici</small></div></li><li><span class="avatar sm">SA</span><div class="li-t"><b>Satın Alma Bölümü</b><small>Uzman ataması onay sonrası yapılır</small></div></li></ul>` });
      if (act === 'send') {
        for (let i = 0; i < STEPS.length; i++) { if (valid(i).length) { d.step = i; showErr = true; render(); toast(`"${STEPS[i]}" adımında eksikler var`, { type: 'error' }); return; } }
        const t = totals(); const eski = d.kaynakNo ? DB.get('satinAlma', d.kaynakNo) : null; const guncelle = !!eski && eski.talepEden === ME.ad && eski.phase === 'Taslak'; const no = guncelle ? eski.talNo : DB.nextSaNo();
        const rec = { talNo: no, tarih: TODAY, durum: 'Onayda bekliyor', phase: 'Onay', konu: d.konu.trim(), talepEden: ME.ad, talepEdenBirim: ME.birim, uzman: '', siparisNo: '', onayci: d.onayci, toplam: t.net, kalemler: d.kalemler.filter((k) => k.kalem).map((k) => ({ ...k, miktar: Number(k.miktar), tutar: Number(k.tutar), kdv: Number(k.kdv) })), butceVar: d.butceVar, ekTalep: d.ekTalep, dogrudan: d.dogrudan, teslimAdresi: d.teslimAdresi, teslimTarihi: d.teslimTarihi, teklifSon: '', notlar: d.dahiliNot, tedarikciCoklu: d.tedarikciCoklu, onerilen: d.onerilen, // formEk: revizyonda form eksiksiz geri gelir
          formEk: [JSON.parse(JSON.stringify(Object.fromEntries(['kisiselVeri', 'borcBolum', 'faturaBolum', 'teslimAlan', 'sozlesmeBirim', 'sozlesmeOnaycilar', 'kurlar', 'sorular', 'teknikIster', 'teknik', 'dosyalar', 'ekler'].filter((k) => d[k] !== undefined).map((k) => [k, d[k]]))))],
          projeKod: d.ilgiliKod && DB.get('projeler', d.ilgiliKod) ? d.ilgiliKod : '', subeKod: d.ilgiliKod && DB.get('subeler', d.ilgiliKod) ? d.ilgiliKod : '',
          tarihce: [{ title: 'Form oluşturuldu', by: ME.ad, tarih: TODAY, kind: 'done', note: '' }, { title: 'Onaya gönderildi', by: ME.ad, tarih: TODAY, kind: 'done', note: d.onayNotu }, { title: `Onayda bekliyor - ${d.onayci}`, by: d.onayci, tarih: TODAY, kind: 'cur', note: '' }] };
        if (guncelle) { const { talNo, tarih, tarihce, ...yeni } = rec; if (!DB.update('satinAlma', no, { ...yeni, tarihce: (eski.tarihce || []).map((x) => (x.kind === 'cur' ? { ...x, kind: 'done' } : x)).concat([{ ...tarihce[1], title: 'Form düzenlendi ve yeniden onaya gönderildi' }, tarihce[2]]) })) return; }
        else DB.add('satinAlma', rec);
        DB.LS.set('drafts', DB.LS.get('drafts', []).filter((x) => x.id !== d.id));
        clearTimeout(saveT);
        toast(`<b>${no}</b> numaralı form onaya gönderildi`);
        APP.refreshNav(); go(`#/r/sa/${no}`);
      }
    };
    root.addEventListener('dragover', (e) => { const z = e.target.closest('[data-drop]'); if (z) { e.preventDefault(); z.classList.add('over'); } });
    root.addEventListener('dragleave', (e) => { const z = e.target.closest('[data-drop]'); if (z) z.classList.remove('over'); });
    root.addEventListener('drop', (e) => { const z = e.target.closest('[data-drop]'); if (z) { e.preventDefault(); z.classList.remove('over'); addFiles(z.dataset.drop, e.dataTransfer.files); } });
    render();
    if (!isNewDraft) toast('Taslak yüklendi');
  }

  /* ---------------- Kurumsal Vade ve Yenileme Takvimi ----------------
     DASK bitişleri, emlak vergisi vadeleri, proje etap / hedef / geçici kabul tarihleri, görev hedefleri,
     fatura vadeleri ve yönetici notu son tarihleri tek zaman çizelgesinde */
  function vadeRows() {
    const out = [];
    const push = (tur, ic, id, baslik, alt, tarih, durum, route) => { if (tarih) out.push({ id, tur, ic, baslik, alt, tarih: String(tarih).slice(0, 10), kalan: daysBetween(TODAY, tarih), durum, route }); };
    DB.dask.filter((d) => d.durum !== 'Sona Erdi').forEach((d) => push('DASK Bitişi', 'umbrella', `dask:${d.policeNo}`, d.binaAdi, `Poliçe ${d.policeNo} · ${d.sigortaci}`, d.bitis, d.durum, `#/r/gm/${d.gayrimenkulNo}`));
    DB.vergi.filter(OPEN_VERGI).forEach((v) => push('Emlak Vergisi Vadesi', 'wallet', `vergi:${v.id}`, v.binaAdi, `${v.tur} · ${v.taksit} · ${fmtMoney(v.tutar)}`, v.vade, v.durum, `#/r/gm/${v.gayrimenkulNo}`));
    DB.projeler.forEach((p) => {
      const r = `#/r/proje/${p.kod}`;
      if (ACTIVE_P.includes(p.statu)) { push('Proje Hedef Bitiş', 'crane', `ph:${p.kod}`, p.ad, `${p.kod} · ${p.binaAdi || ''}`, p.hedefBitis, p.statu, r); if (p.etapTarihi && p.etapTarihi >= TODAY) push('Proje Etap Tarihi', 'flag', `pe:${p.kod}`, p.ad, `${p.kod} · etap`, p.etapTarihi, p.statu, r); }
      if (p.gecici && p.gecici >= TODAY) push('Geçici Kabul', 'checkCircle', `pg:${p.kod}`, p.ad, `${p.kod} · geçici kabul`, p.gecici, p.statu, r);
    });
    DB.gorevler.forEach((g) => { const s = sla(g); if (s && s.open) push('Görev Hedefi', 'clipboard', `g:${g.gorevNo}`, g.konu, `${g.gorevNo} · ${g.servis} · ${g.firma}`, g.hedef, g.statu, `#/r/gorev/${g.gorevNo}`); });
    DB.faturalar.filter(OPEN_FAT).forEach((f) => push('Fatura Vadesi', 'receipt', `f:${f.no}`, `${f.no} · ${f.firma}`, `${f.projeAdi || ''} · ${fmtMoney(f.toplam)}`, f.vade, f.durum, '#/m/insaat/tum-faturalar'));
    if (window.KURAL) KURAL.myNotes().forEach((n) => push('Yönetici Notu', 'send', `n:${n.id}`, n.metin, `${n.gonderen} · ${n.oncelik}`, n.sonTarih, n.durum, '#/?not=1'));
    return out;
  }
  function renderTakvim(root, params = {}) {
    const rows = vadeRows();
    const in90 = rows.filter((r) => r.kalan >= 0 && r.kalan <= 90); const late = rows.filter((r) => r.kalan < 0);
    const weeks = Array.from({ length: 13 }, (_, i) => i);
    const TUR_TONE = { 'DASK Bitişi': 'warning', 'Emlak Vergisi Vadesi': 'violet', 'Proje Hedef Bitiş': 'info', 'Proje Etap Tarihi': 'info', 'Geçici Kabul': 'success', 'Görev Hedefi': '', 'Fatura Vadesi': 'warning', 'Yönetici Notu': 'danger' };
    root.innerHTML = `${crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'Vade ve Yenileme Takvimi' }])}
      <div class="page-head"><div><h1>Vade ve Yenileme Takvimi <span class="count-pill num" data-count>…</span></h1><div class="sub">DASK poliçe bitişleri, emlak vergisi vadeleri, proje etap / hedef / geçici kabul tarihleri, görev hedefleri, fatura vadeleri ve yönetici notları tek zaman çizelgesinde.</div></div></div>
      <div class="grid g-4" style="margin-bottom:16px">${kpi('30 Gün İçinde', fmtInt(rows.filter((r) => r.kalan >= 0 && r.kalan <= 30).length), { ic: 'clock', tone: 'danger', href: '#/takvim?view=g30' })}${kpi('60 Gün İçinde', fmtInt(rows.filter((r) => r.kalan >= 0 && r.kalan <= 60).length), { ic: 'calendar', tone: 'warning', href: '#/takvim?view=g60' })}${kpi('90 Gün İçinde', fmtInt(in90.length), { ic: 'calendar', href: '#/takvim?view=g90' })}${kpi('Süresi Geçmiş', fmtInt(late.length), { ic: 'alert', tone: late.length ? 'danger' : 'success', href: '#/takvim?view=gecmis', foot: 'Hâlâ açık olan kayıtlar' })}</div>
      <div class="grid g-2" style="margin-bottom:16px" data-charts></div>
      <div data-grid></div>`;
    const ch = root.querySelector('[data-charts]');
    const wl = weeks.map((w) => { const d = new Date(DB.TODAY); d.setDate(d.getDate() + w * 7); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`; });
    ch.appendChild(card('Önümüzdeki 13 Hafta', UI.vbar(wl, [{ name: 'Kayıt', values: weeks.map((w) => in90.filter((r) => Math.floor(r.kalan / 7) === w).length) }])));
    const byT = groupCount(in90, (r) => r.tur);
    ch.appendChild(card('90 Gün İçinde Türe Göre', byT.length ? UI.hbar(byT, { fmt: fmtInt }) : '<p class="muted" style="margin:0">90 gün içinde dolacak kayıt yok.</p>'));
    const countEl = root.querySelector('[data-count]');
    const g = Grid(root.querySelector('[data-grid]'), {
      id: 'takvim', title: 'Vade ve Yenileme Takvimi', key: 'id', rows: () => rows, chips: { key: 'tur' }, sort: { key: 'tarih', dir: 'asc' },
      columns: [C('tarih', 'Tarih', 'date', { render: (r) => `<span class="cellx"><span class="num">${fmtDate(r.tarih)}</span>${UI.countdown(r.tarih)}</span>` }), C('kalan', 'Kalan Gün', 'int', { render: (r) => `<span class="num ${r.kalan < 0 ? 'neg' : ''}">${r.kalan < 0 ? `${-r.kalan} gün geçti` : r.kalan === 0 ? 'Bugün' : `${r.kalan} gün`}</span>` }), C('tur', 'Tür', null, { render: (r) => `<span class="badge ${TUR_TONE[r.tur] || ''} plain">${icon(r.ic, 'sm')} ${esc(r.tur)}</span>` }), C('baslik', 'Kayıt', 'strong', { w: 260 }), C('alt', 'Ayrıntı', null, { w: 260 }), C('durum', 'Durum', 'badge')],
      presets: [{ id: 'g30', label: '30 Gün', icon: 'clock', test: (r) => r.kalan >= 0 && r.kalan <= 30 }, { id: 'g60', label: '60 Gün', icon: 'clock', test: (r) => r.kalan >= 0 && r.kalan <= 60 }, { id: 'g90', label: '90 Gün', icon: 'calendar', test: (r) => r.kalan >= 0 && r.kalan <= 90 }, { id: 'gecmis', label: 'Süresi Geçmiş', icon: 'alert', test: (r) => r.kalan < 0 }],
      initialPreset: params.view || 'g30', lateFirst: (r) => r.kalan < 0,
      onRow: (r) => { location.hash = r.route; }, onCount: (n) => { countEl.textContent = fmtInt(n); }, emptyText: 'Bu aralıkta dolacak kayıt yok.',
    });
    APP.setGrid(g);
  }

  /* ---------------- İş Özeti (A4, yazdırılabilir) ---------------- */
  const OZET_TITLE = { subeler: (r) => `${r.kod} · ${r.ad}`, binalar: (r) => r.ad, projeler: (r) => `${r.kod} · ${r.ad}`, gayrimenkuller: (r) => `${r.no} · ${r.binaAdi}`, gorevler: (r) => `${r.gorevNo} · ${r.konu}`, talepler: (r) => `${r.talepNo} · ${r.konu}`, satinAlma: (r) => `${r.talNo} · ${r.konu}`, faturalar: (r) => `${r.no} · ${r.firma}`, dask: (r) => `${r.policeNo} · ${r.binaAdi}`, vergi: (r) => `${r.binaAdi} · ${r.taksit}`, isEmirleri: (r) => `${r.isEmriNo} · ${r.konu}` };
  const DS_LABEL = { subeler: 'Şubeler', binalar: 'Binalar', projeler: 'Projeler', gayrimenkuller: 'Gayrimenkuller', gorevler: 'Görevler', talepler: 'Talepler', satinAlma: 'Satın Alma Formları', faturalar: 'Faturalar', dask: 'DASK Poliçeleri', vergi: 'Vergi Ödemeleri', isEmirleri: 'İş Emirleri' };
  function renderOzet(root) {
    if (APP.isSubeUser && APP.isSubeUser()) { renderOzetSube(root); return; }
    const sel = DB.LS.get('ozetSecim', []).map((x) => ({ ...x, r: DB.get(x.ds, x.id) })).filter((x) => x.r);
    const lateG = DB.gorevler.filter(LATE.gorevler); const lateV = DB.vergi.filter(LATE.vergi); const daskSoon = DB.dask.filter((d) => d.durum === 'Süresi Doluyor');
    const overB = DB.projeler.filter((p) => ACTIVE_P.includes(p.statu) && Number(p.butce) && (Number(p.gerceklesen) > p.butce || commitOf(p.kod) > p.butce));
    const lateP = DB.projeler.filter(LATE.projeler);
    const eksik = window.KURAL ? KURAL.all() : [];
    const eksikBy = groupCount(eksik, (x) => x.tur);
    const afet = window.AFET && AFET.notifications ? AFET.notifications().slice(0, 5) : [];
    const now = new Date();
    const cols4 = (ds) => (COLS[ds] || []).filter((c) => !c.hidden && !c.render && c.type !== 'link').slice(0, 4);
    const crit = [
      [lateG.length, 'danger', `${fmtInt(lateG.length)} görev hedef tarihini geçti`, lateG.slice(0, 5).map((g) => `${g.gorevNo} · ${g.servis} · ${sla(g).label}`)],
      [overB.length, 'danger', `${fmtInt(overB.length)} aktif projede bütçe aşımı veya taahhüt aşımı`, overB.slice(0, 5).map((p) => `${p.kod} · ${p.ad} · bütçe ${fmtMoney(p.butce)} / gerçekleşen ${fmtMoney(p.gerceklesen)} / taahhüt ${fmtMoney(commitOf(p.kod))}`)],
      [lateP.length, 'warning', `${fmtInt(lateP.length)} aktif projenin hedef bitiş tarihi geçti`, lateP.slice(0, 5).map((p) => `${p.kod} · ${p.ad} · hedef ${fmtDate(p.hedefBitis)}`)],
      [lateV.length, 'warning', `${fmtInt(lateV.length)} emlak vergisi taksiti gecikmede`, lateV.slice(0, 5).map((v) => `${v.binaAdi} · ${v.taksit} · ${fmtMoney(v.tutar)}`)],
      [daskSoon.length, 'warning', `${fmtInt(daskSoon.length)} DASK poliçesinin süresi 30 gün içinde doluyor`, daskSoon.slice(0, 5).map((d) => `${d.binaAdi} · ${fmtDate(d.bitis)}`)],
      [eksik.length, 'info', `${fmtInt(eksik.length)} kayıtta zorunlu veri eksik`, eksikBy.map((x) => `${x.label}: ${fmtInt(x.value)} kayıt`)],
      [afet.length, 'danger', `${fmtInt(afet.length)} afet / hava durumu uyarısı`, afet.map((a) => String(a.text || '').replace(/<[^>]+>/g, ''))],
    ].filter((x) => x[0]);
    const groups = [...new Set(sel.map((x) => x.ds))];
    root.innerHTML = `${crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'İş Özeti' }])}
      <div class="page-head no-print"><div><h1>İş Özeti</h1><div class="sub">Toplantıya hazır, tek sayfalık özet: metrikler, kritik uyarılar ve seçtiğiniz kayıtlar. Liste ekranlarında kayıt seçip <b>İş Özetine Ekle</b> ile buraya ekleyin.</div></div><div class="actions">${sel.length ? `<button class="btn" data-clear>${icon('trash', 'sm')}Seçimi Temizle</button>` : ''}<button class="btn" data-copy>${icon('copy', 'sm')}Metin Olarak Kopyala</button><button class="btn btn-primary" data-print>${icon('printer', 'sm')}İş Özeti Yazdır</button></div></div>
      <article class="ozet-page">
        <header class="ozet-head"><div><h2>İş Özeti</h2><small>İşleyiş Portal · ${now.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })} ${now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })} · Hazırlayan: ${esc(ME.ad)}</small></div></header>
        <section class="ozet-kpis">${[['Aktif Şube', DB.subeler.filter((s) => s.aktif && s.tip === 'ŞUBE').length], ['Aktif Proje', DB.projeler.filter((p) => ACTIVE_P.includes(p.statu)).length], ['Açık Talep', DB.talepler.filter((t) => t.durum === 'Açık').length], ['Geciken Görev', lateG.length], ['Bütçe Aşımı', overB.length], ['Eksik Veri (Kayıt)', eksik.length]].map(([l, v]) => `<div><b class="num">${fmtInt(v)}</b><span>${l}</span></div>`).join('')}</section>
        <section><h3>Kritik Uyarılar</h3>${crit.length ? `<ul class="ozet-crit">${crit.map(([, t, h, sub]) => `<li class="${t}"><b>${esc(h)}</b>${sub.length ? `<ul>${sub.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>` : '<p class="muted">Kritik uyarı yok.</p>'}</section>
        <section><h3>Seçili Kayıtlar ${sel.length ? `<small class="muted">(${sel.length})</small>` : ''}</h3>${sel.length ? groups.map((ds) => { const cs = cols4(ds); const rs = sel.filter((x) => x.ds === ds); return `<h4>${esc(DS_LABEL[ds] || ds)}</h4><table class="ozet-table"><thead><tr><th>Kayıt</th>${cs.map((c) => `<th>${esc(c.label)}</th>`).join('')}<th class="no-print"></th></tr></thead><tbody>${rs.map((x) => `<tr><td><b>${esc((OZET_TITLE[ds] || ((r) => r[DB.KEYS[ds]]))(x.r))}</b></td>${cs.map((c) => `<td>${esc(UI.cellText(c, x.r))}</td>`).join('')}<td class="no-print"><button class="icon-btn sm" data-rm="${esc(ds)}|${esc(x.id)}" title="Özetten çıkar">${icon('x', 'sm')}</button></td></tr>`).join('')}</tbody></table>`; }).join('') : '<p class="muted">Henüz kayıt seçilmedi. Liste ekranlarında satırları işaretleyip seçim çubuğundaki <b>İş Özetine Ekle</b> düğmesini kullanın.</p>'}</section>
        <footer class="ozet-foot">İşleyiş Portal · Bu özet tarayıcıdaki verilerden ${now.toLocaleString('tr-TR')} tarihinde oluşturuldu.</footer>
      </article>`;
    root.querySelector('[data-print]').onclick = () => window.print();
    const clr = root.querySelector('[data-clear]'); if (clr) clr.onclick = () => { DB.LS.del('ozetSecim'); APP.rerender(); };
    root.querySelector('[data-copy]').onclick = () => UI.copyText([`İş Özeti · ${now.toLocaleDateString('tr-TR')}`, '', 'Kritik Uyarılar:', ...crit.flatMap(([, , h, sub]) => [`• ${h}`, ...sub.map((s) => `   - ${s}`)]), '', sel.length ? 'Seçili Kayıtlar:' : '', ...sel.map((x) => `• ${(OZET_TITLE[x.ds] || ((r) => r[DB.KEYS[x.ds]]))(x.r)}`), '', 'İşleyiş Portal'].join('\n'), 'Özet metni panoya kopyalandı');
    root.addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (!b) return; const [ds, id] = b.dataset.rm.split('|'); DB.LS.set('ozetSecim', DB.LS.get('ozetSecim', []).filter((x) => !(x.ds === ds && String(x.id) === id))); APP.rerender(); });
  }
  // Şube kullanıcısının iş özeti: kapsamındaki taleplerin durumu (A4 yazdırılabilir)
  function renderOzetSube(root) {
    const ts = APP.subeTalepler(); const now = new Date(); const s = ME.subeKod ? DB.get('subeler', ME.subeKod) : null;
    const acik = ts.filter((t) => t.durum === 'Açık'); const eski = acik.filter((t) => daysBetween(t.tarih, TODAY) > 30); const acil = acik.filter((t) => ['Acil', 'Yüksek'].includes(t.oncelik));
    const crit = [[eski.length, 'danger', `${fmtInt(eski.length)} talep 30 günden uzun süredir açık`, eski.slice(0, 6).map((t) => `${t.talepNo} · ${t.konu} · ${fmtDate(t.tarih)}`)], [acil.length, 'warning', `${fmtInt(acil.length)} yüksek / acil öncelikli açık talep`, acil.slice(0, 6).map((t) => `${t.talepNo} · ${t.konu} · ${t.oncelik}`)]].filter((x) => x[0]);
    root.innerHTML = `${crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'İş Özeti' }])}
      <div class="page-head no-print"><div><h1>İş Özeti</h1><div class="sub">Şubenizin tüm taleplerinin özeti.</div></div><div class="actions"><button class="btn btn-primary" data-print>${icon('printer', 'sm')}İş Özeti Yazdır</button></div></div>
      <article class="ozet-page"><header class="ozet-head"><div><h2>İş Özeti</h2><small>${esc(s ? s.ad : ME.birim)} · ${now.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })} · Hazırlayan: ${esc(ME.ad)} (${esc(ME.unvan)})</small></div></header>
        <section class="ozet-kpis">${[['Açık Talep', acik.length], ['30+ Gün Açık', eski.length], ['Acil / Yüksek', acil.length], ['Son 30 Gün', ts.filter((t) => t.tarih >= DB.ago(30)).length], ['Sonuçlanan', ts.length - acik.length], ['Toplam', ts.length]].map(([l, v]) => `<div><b class="num">${fmtInt(v)}</b><span>${l}</span></div>`).join('')}</section>
        <section><h3>Dikkat Gerekenler</h3>${crit.length ? `<ul class="ozet-crit">${crit.map(([, t, h, sub]) => `<li class="${t}"><b>${esc(h)}</b><ul>${sub.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></li>`).join('')}</ul>` : '<p class="muted">Dikkat gerektiren talep yok.</p>'}</section>
        <section><h3>Açık Talepler</h3>${acik.length ? `<table class="ozet-table"><thead><tr><th>Talep No</th><th>Tarih</th><th>Konu</th><th>Talep Eden</th><th>Öncelik</th></tr></thead><tbody>${acik.slice(0, 40).map((t) => `<tr><td>${esc(t.talepNo)}</td><td>${fmtDate(t.tarih)}</td><td>${esc(t.konu)}</td><td>${esc(t.talepEden)}</td><td>${esc(t.oncelik)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Açık talep yok.</p>'}</section>
        <footer class="ozet-foot">İşleyiş Portal · ${now.toLocaleString('tr-TR')}</footer></article>`;
    root.querySelector('[data-print]').onclick = () => window.print();
  }
  const routeOf = (ds, r) => (ROUTE[ds] ? ROUTE[ds](r) : null);

  window.PAGES = { sabitKiymetPanel, reklamPanel, faStep, faCan, faMY, FA_S, tadilatMail: (kod) => { const p = DB.get('projeler', kod); if (p) mailDialog(p); }, tadilatMetni: tadilatMail, programDays, fmtGun, faturaDialog, exportKalem, kalemImport, zamanDialog, matchInvoice, matchInvoices, presetsFor, presetTest, LATE, COMPARE, commitOf, routeOf, renderTakvim, renderOzet, OZET_TITLE, DS_LABEL, checklistDialog, vadeRows, firmLoad, firmTiers, assignDialog, autoAssign, hakedisDialog, firmaDialog, canAssign, vekilOf, atamaBekliyor, MODULES, LEAVES, COLS, KEY_LABEL, importDialog, findLeaf, checklistDialog, renderList, renderGM, renderBina, renderSube, renderProje, renderGorev, renderSA, renderWizard, openRecord, recordDrawer, accScore, sla, kpi, card, miniTable, crumbs, notFound, el, groupCount, last12, sumBy, starBtn };
})();
