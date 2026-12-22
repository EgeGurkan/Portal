/* =========================================================
   Yangın Yönetmeliği değerlendirmesi (2007 ve 2026 yönetmelikleri)
   "Yangın Değerlendirme v9" çalışma kitabındaki envanter sütunları ve formüllerin tarayıcıdaki karşılığıdır:
   - Envanter: her şube için bir kayıt (DB.yangin, anahtar: şube kodu); Excel'den aynı başlıklarla yüklenebilir
   - Değerlendirme: 8 kriter grubunda 2007 / 2026 uygunluk, eksik sayısı, geçiş özeti, Md.141 muafiyeti ve madde dayanaklı sebepler
   Excel'deki boş hücreler sayısal karşılaştırmada 0, formülden gelen boş metin ise sayılardan büyük kabul edilir.
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, badge, toast, modal, fmtInt } = UI;
  const Y = window.YANGIN = {};
  const VY = ['Var', 'Yok'], EH = ['Evet', 'Hayır'], VYU = ['Var', 'Yok', 'Uygulanmaz'], EHU = ['Evet', 'Hayır', 'Uygulanmaz'];
  // [anahtar, Excel başlığı, tür, seçenekler, bölüm]
  const F = [
    ['tur', 'Tür', 'select', ['Şube', 'Bölge', 'GM Binası', 'Depo Binası', 'Şube Arşivi', 'Müze', 'Lokal', 'Sosyal Tesis'], 'genel'],
    ['sorumlulukTipi', 'Bina / Sorumluluk Tipi', 'select', ['Müstakil Banka Binası / GM', 'Bina İçi Bağımsız Bölüm (Şube)'], 'genel'],
    ['tapuCinsi', 'Tapudaki Cinsi (Bilgi)', 'select', ['Arsa', 'Daire / Mesken', 'İşyeri / Büro', 'Dükkan / Mağaza', 'Komple Bina / Müstakil', 'Kargir Bina', 'Betonarme Bina', 'Depo / Antrepo', 'Fabrika / İmalathane', 'Otel / Turizm Tesisi', 'Tarla / Bahçe', 'Diğer'], 'genel'],
    ['mulkiyet', 'Mülkiyet Durumu', 'select', ['Mülk', 'Kiralık', 'Banka Malı/Kiralık'], 'genel'],
    ['iskan', 'İskan (Var/Yok)', 'select', VY, 'genel'],
    ['ruhsat', 'Çalışma Ruhsatı Var mı?', 'select', VY, 'genel'],
    ['ruhsatYili', 'Çalışma Ruhsatı Yılı', 'int', null, 'genel'],
    ['ruhsatBasvuru', 'Ruhsat Başvuru Tarihi (Yoksa)', 'text', null, 'genel'],
    ['yapimYili', 'Binanın Yapım Yılı', 'int', null, 'genel'],
    ['binaYuk', 'Bina Yüksekliği (m)', 'num', null, 'olcu'],
    ['yapiYuk', 'Yapı Yüksekliği (m)', 'num', null, 'olcu'],
    ['merdivenYuk', 'Merdiven Evi Yüksekliği (m)', 'num', null, 'olcu'],
    ['toplamAlan', 'Toplam Kapalı / Net Kullanım Alanı (m²) (Ek-5)', 'num', null, 'olcu'],
    ['enBuyukKat', 'En Büyük Kat Net Kullanım Alanı (m²) (Ek-5)', 'num', null, 'olcu'],
    ['oturmaAlani', 'Bina Oturma Alanı (m²)', 'num', null, 'olcu'],
    ['katSayisi', 'Toplam Kat Sayısı', 'int', null, 'olcu'],
    ['bodrumSayisi', 'Bodrum Kat Sayısı', 'int', null, 'olcu'],
    ['otoparkAlan', 'Kapalı Otopark Alanı (m²)', 'num', null, 'olcu'],
    ['kazanAlan', 'Kazan Dairesi Alanı (m²)', 'num', null, 'olcu'],
    ['kazanKW', 'Kazan Dairesi Isıl Kapasitesi (kW)', 'num', null, 'olcu'],
    ['cikisSayisi', 'Bağımsız Çıkış / Merdiven Sayısı', 'int', null, 'kacis'],
    ['kacisMesafe', 'Ölçülen En Uzun Kaçış Mesafesi (m)', 'num', null, 'kacis'],
    ['cikmazKoridor', 'Ölçülen En Uzun Çıkmaz Koridor (m)', 'num', null, 'kacis'],
    ['merdivenGen', 'En Dar Merdiven Genişliği (cm)', 'num', null, 'kacis'],
    ['koridorGen', 'En Dar Koridor Genişliği (cm)', 'num', null, 'kacis'],
    ['koridorYuk', 'En Dar Koridor Yüksekliği (cm) (Md.33/5)', 'num', null, 'kacis'],
    ['kapiGen', 'En Dar Çıkış Kapısı Genişliği (cm)', 'num', null, 'kacis'],
    ['kapiYuk', 'En Dar Çıkış Kapısı Yüksekliği (cm)', 'num', null, 'kacis'],
    ['rampaEgim', 'Kaçış Rampası Eğimi (%) (Yoksa 0)', 'num', null, 'kacis'],
    ['rampaSahanlik', 'Kaçış Rampası Sahanlık Genişliği (cm)', 'num', null, 'kacis'],
    ['guvenlikHolu', 'Yangın Güvenlik Holü', 'select', VY, 'kacis'],
    ['yanginKapilari', 'Yangın Kapıları (60/90 dk)', 'select', VY, 'kacis'],
    ['kapiDisari', '50+ Kişi Mekanlarda Kapılar Dışarı mı?', 'select', EHU, 'kacis'],
    ['panikBar', '100+ Kişi Binalarda Panik Bar Var mı?', 'select', EHU, 'kacis'],
    ['tahliyeProjesi', 'Tahliye Projesi Var mı?', 'select', VY, 'kacis'],
    ['katTahliyePlani', 'Kat Tahliye Planı Asılı mı? (Md.5/11)', 'select', VY, 'kacis'],
    ['geriGirisKapisi', 'Merdivenden Kata Geri Giriş Kapısı (4+ Katta Bir, Md.47/4)', 'select', VYU, 'kacis'],
    ['sondurucuSayisi', 'Mevcut 6 kg Söndürücü Sayısı', 'int', null, 'sistem'],
    ['tupYerlesim', 'Yangın Tüpleri Yerleşimi & İşaretleme Uygun mu?', 'select', EH, 'sistem'],
    ['tupAski', 'Yangın Tüpü Askı Durumu (Md.101)', 'select', ['Askıda <=90 cm', 'Askıda >90 cm', 'Askıda Değil / Yerde'], 'sistem'],
    ['sprinkler', 'Otomatik Yağmurlama (Sprinkler)', 'select', VY, 'sistem'],
    ['yanginDolabi', 'Yangın Dolapları & Sabit Boru', 'select', VY, 'sistem'],
    ['itfaiyeSuAlma', 'İtfaiye Su Alma Ağzı (Kat)', 'select', VY, 'sistem'],
    ['itfaiyeSuVerme', 'İtfaiye Su Verme Bağlantısı (Dış)', 'select', VY, 'sistem'],
    ['basinclandirma', 'Merdiven Basınçlandırma', 'select', VY, 'sistem'],
    ['dumanTahliye', 'Duman Tahliye', 'select', VY, 'sistem'],
    ['siginakDuman', 'Sığınak >100 m² Duman Tahliyesi (Md.59)', 'select', VYU, 'sistem'],
    ['kazanDogalgaz', 'Kazan Dairesi & Doğalgaz Tedbirleri (Md.114)', 'select', ['Uygun', 'Uygun Değil', 'Kazan / Doğalgaz Yok'], 'sistem'],
    ['mutfakDogalgaz', 'Mutfakta Doğalgaz Var mı?', 'select', VY, 'sistem'],
    ['mutfakDavlumbaz', 'Mutfak Davlumbaz Söndürme', 'select', ['Mutfak Yok / <50 Kişi', '50-100 Kişi - Otomatik Söndürme Var', '50-100 Kişi - Otomatik Söndürme Yok', '100+ Kişi / AVM / Yüksek Bina - Var', '100+ Kişi / AVM / Yüksek Bina - Yok'], 'sistem'],
    ['algilama', 'Otomatik Yangın Algılama', 'select', VY, 'sistem'],
    ['ihbarButon', 'Yangın Uyarı Butonu & Siren', 'select', VY, 'sistem'],
    ['acilAnons', 'Acil Anons (Sesli Tahliye)', 'select', VY, 'sistem'],
    ['acilAydinlatma', 'Acil Durum Aydınlatma Sistemi Durumu', 'select', VY, 'sistem'],
    ['acilYonlendirme', 'Acil Durum Yönlendirme Sistemi Durumu', 'select', VY, 'sistem'],
    ['acilAsansor', 'Acil Durum (İtfaiyeci) Asansörü', 'select', VY, 'sistem'],
    ['santral112', '112 Otomatik Haberleşme Santrali (Md.76/3)', 'select', VYU, 'sistem'],
    ['panelBagli', 'Sprinkler/Gazlı/Basınç. Panele Bağlı mı? (Md.79-81)', 'select', EHU, 'sistem'],
    ['elkOdasiGazli', 'Elektrik Odası Gazlı Söndürme', 'select', ['Mevcut', 'Mevcut Değil'], 'elektrik'],
    ['panoSondurme', 'Ana Elektrik Panosu Oto. Söndürme', 'select', VY, 'elektrik'],
    ['evSarj', 'EV Şarj İstasyonu Durumu', 'select', ['Şarj İstasyonu Yok', 'Var - Yönetmeliğe Uygun', 'Var - Eksik (Acil Kesme / Algılama Yok)'], 'elektrik'],
    ['evAcilKesme', 'EV Şarj Acil Durum Kesme Butonu (Var/Yok)', 'select', VYU, 'elektrik'],
    ['ges', 'GES (Güneş Enerjisi) Durumu', 'select', ['GES Yok', 'Var - Yönetmeliğe Uygun', 'Var - Eksik (Acil Kesici / Plan / Sprinkler Yok)'], 'elektrik'],
    ['gesKonum', 'GES Konumu (Yok / Çatı / Cephe)', 'select', ['Yok', 'Çatı', 'Cephe'], 'elektrik'],
    ['ekipTatbikat', 'Ekip / Tatbikat / Periyodik Bakım', 'select', VY, 'elektrik'],
    ['notlar', 'Genel / Madde Bazlı Notlar', 'textarea', null, 'not'],
  ];
  const BOLUM = { genel: 'Genel ve Ruhsat', olcu: 'Ölçüler ve Alanlar', kacis: 'Kaçış Yolları', sistem: 'Yangın Sistemleri', elektrik: 'Elektrik, EV Şarj ve GES', not: 'Notlar' };
  Y.FIELDS = F;
  const KATEGORI = [
    ['kacis', 'Kaçış Mesafesi'], ['cikis', 'Çıkış ve Genişlik'], ['sprinkler', 'Sprinkler'], ['algilama', 'Algılama ve Panel'],
    ['anons', 'Anons, Dolap ve İtfaiye'], ['basinc', 'Basınç, Hol, Duman, Sığınak'], ['kapi', 'Kapı, Panik Bar, Rampa, Proje'], ['tup', 'Tüp, Kazan, Mutfak, Pano, EV, GES'],
  ];
  const SEBEP07 = {
    kacis: 'Kaçış mesafesi / çıkmaz koridor sınırı aşıldı (Ek-5/B).',
    cikis: 'Çıkış sayısı veya merdiven / koridor / kapı genişliği yetersiz (Md.33, 47, 52).',
    sprinkler: 'Otomatik sprinkler sistemi zorunlu ama yok (Md.96/165).',
    algilama: 'Otomatik algılama, ihbar butonu veya panel bağlantısı eksik (Md.75, 78-80).',
    anons: 'Acil anons, yangın dolabı (kazan >350/500 kW) veya itfaiye bağlantısı eksik (Md.81, 94, 97, 164).',
    basinc: 'Basınçlandırma, güvenlik holü, duman tahliyesi, sığınak duman tahliyesi veya acil asansör eksik.',
    kapi: 'Acil aydınlatma / yönlendirme, yangın kapısı, kapı yönü (50+), panik bar (100+), tahliye projesi (>2000 m²) veya rampa (%10) uygunsuz.',
    tup: (t) => `Tüp adedi (<${t}) / yerleşim / askı (<=90 cm), kazan / doğalgaz (Md.112), mutfak (doğalgazlı 100+) veya ekip / bakım (50+) eksik.`,
  };
  const SEBEP26 = {
    kacis: 'Kaçış mesafesi / çıkmaz koridor sınırı aşıldı (Ek-6).',
    cikis: 'Çıkış sayısı, merdiven (>=100 cm), koridor (>=120 cm / yükseklik >=220 cm, Md.33/5) veya kapı (>=90x210 cm) yetersiz.',
    sprinkler: 'Otomatik sprinkler zorunlu (otopark >300 m² / yapı >30,5 m / cephede GES, Md.98/2-ğ).',
    algilama: 'Otomatik algılama, ihbar butonu, panel bağlantısı (Md.79-81) veya 112 haberleşme santrali (Md.76/3) eksik.',
    anons: 'Acil anons, yangın dolabı (>1000 m² / otopark >300 m² / kazan >100 m²) veya itfaiye bağlantısı (çatı GES >1000 m², Md.96/1-a-1) eksik.',
    basinc: 'Basınçlandırma (>21,5 m, Md.90), güvenlik holü (>30,5 m), duman tahliyesi, sığınak duman (Md.59) veya acil asansör eksik.',
    kapi: 'Aydınlatma / yönlendirme (Md.73-74), yangın kapısı / panik bar, kat tahliye planı (Md.5/11), merdivenden kata geri giriş kapısı (Md.47/4), tahliye projesi (>1000 m² / yapı >21,5 m) veya rampa (%8) uygunsuz.',
    tup: (t) => `Ana pano söndürme (Md.100/7), tüp adedi (<${t}) / yerleşim / askı (<=90 cm, Md.101), kazan / doğalgaz (Md.114), mutfak (doğalgazlı 50+), EV şarj / acil kesme (Md.60), GES veya ekip / tatbikat (50+, Md.128) eksik.`,
  };

  /* ---------------- Değerlendirme motoru ---------------- */
  // Excel'den metin olarak gelen Türkçe ondalık ("12,5") da sayı kabul edilir
  const say = (v) => (typeof v === 'string' && /^\s*-?[\d.]*,\d+\s*$/.test(v) ? Number(v.replace(/\./g, '').replace(',', '.')) : Number(v));
  const isNum = (v) => v !== '' && v != null && Number.isFinite(say(v));
  function evaluate(r) {
    r = r || {};
    const n = (k) => (isNum(r[k]) ? say(r[k]) : 0); const s = (k) => String(r[k] == null ? '' : r[k]).trim();
    const E = s('tur'); const isDepo = E === 'Depo Binası' || E === 'Şube Arşivi'; const isLokal = ['Lokal', 'Sosyal Tesis', 'Müze'].includes(E);
    const kat = isDepo ? 30 : E === 'Müze' ? 5 : E === 'Lokal' || E === 'Sosyal Tesis' ? 1.5 : 10;
    // Formülden gelen boş metin, Excel'de her sayıdan büyüktür
    const CD = isNum(r.enBuyukKat) ? Math.ceil(n('enBuyukKat') / kat) : Infinity;
    const CE = isNum(r.toplamAlan) ? Math.ceil(n('toplamAlan') / kat) : Infinity;
    const basvuruYil = () => { const v = s('ruhsatBasvuru'); if (/^\d{4}-\d{2}-\d{2}/.test(v)) return +v.slice(0, 4); if (/^\d{5}(\.\d+)?$/.test(v)) return new Date(Math.round((Number(v) - 25569) * 864e5)).getUTCFullYear(); /* Excel tarih sayısı */ const m = v.match(/(?:^|\D)(\d{4})\s*$/); return m ? +m[1] : 0; };
    const yil = s('ruhsat') === 'Var' && isNum(r.ruhsatYili) ? n('ruhsatYili') : s('ruhsat') === 'Yok' && s('ruhsatBasvuru') !== '' ? basvuruYil() : n('yapimYili');
    const statu = yil < 2008 ? '2007 Öncesi (Mevcut Bina)' : '2007 Sonrası (Standart Bina)';
    const pre = statu.startsWith('2007 Öncesi');
    const hasData = s('sorumlulukTipi') !== '' || isNum(r.toplamAlan) || isNum(r.binaYuk);
    const out = { statu, cdKat: CD === Infinity ? '' : CD, ceTop: CE === Infinity ? '' : CE, cats: [], h07: '', j26: '' };
    if (!hasData) { out.g07 = out.i26 = 'VERİ BEKLENİYOR'; out.gecis = 'Veri bekleniyor'; out.muaf = 'VERİ BEKLENİYOR'; out.sebep07 = out.sebep26 = []; return out; }
    const X = n('binaYuk'), Yy = n('yapiYuk'), Z = n('merdivenYuk'), AA = n('toplamAlan'), AB = n('enBuyukKat'), AC = n('oturmaAlani'), AD = n('katSayisi'), AE = n('bodrumSayisi'), AF = n('otoparkAlan'), AG = n('kazanAlan');
    const AH = n('cikisSayisi'), AI = n('kacisMesafe'), AJ = n('cikmazKoridor'), AK = n('merdivenGen'), AL = n('koridorGen'), AM = n('kapiGen'), AN = n('kapiYuk'), AO = n('rampaEgim'), AP = n('rampaSahanlik'), AV = n('sondurucuSayisi'), BV = n('kazanKW');
    const AY = s('sprinkler'), BW = s('gesKonum'), BH = s('mutfakDavlumbaz'), BR = s('evSarj'), BT = s('ges');
    const notSube = s('sorumlulukTipi') !== 'Bina İçi Bağımsız Bölüm (Şube)';
    const high = X > 21.5 || Yy > 30.5;
    const lim = AH >= 2 ? (AY === 'Var' ? (isDepo || isLokal ? 60 : 75) : (isDepo ? 30 : 45)) : (AY === 'Var' ? 30 : (!isDepo && !isLokal && AD <= 2 && AE <= 1 && Yy < 21.5 && CD < 50 ? 25 : 15));
    const kacisBad = AI > lim || AJ > (AY === 'Var' ? 20 : 15);
    // Çıkış ve genişlik
    const kucuk = Yy < 21.5 && CD < 50 && AI <= lim;
    const req07 = CD > 1000 ? 4 : CD > (pre ? 600 : 500) ? 3 : (CD > (pre ? 60 : 50) || !kucuk) ? 2 : 1;
    const mer07 = pre ? (CD > 60 ? 70 : 60) : (high ? 120 : CD > 2000 ? 200 : CD > 500 ? 150 : CD >= 50 ? 100 : 80);
    const cikis07 = AH < req07 || (AD > 1 && AK < mer07) || AL < 110 || AM < (pre ? 70 : 80) || AN < (pre ? 190 : 200);
    const req26 = CD > 1000 ? 4 : CD > 500 ? 3 : (CD >= 50 || !kucuk) ? 2 : 1;
    const cikis26 = AH < req26 || (AD > 1 && AK < (high ? 120 : 100)) || AL < 120 || (s('koridorYuk') !== '' && n('koridorYuk') < 220) || AM < 90 || AN < 210;
    // Sprinkler
    const spr07 = notSube && (pre ? (Yy > 51.5 || AF > 1000) : (Yy > 30.5 || AF > 600)) && AY !== 'Var';
    const spr26 = notSube && (Yy > 30.5 || AF > 300 || BW === 'Cephe') && AY !== 'Var';
    // Algılama ve panel
    const alg07 = ((Yy > 30.5 || AA > 5000) && s('algilama') !== 'Var') || (((AB > 400 && AD >= 2) || AD > 4 || high) && s('ihbarButon') !== 'Var') || s('panelBagli') === 'Hayır';
    const alg26 = ((Yy > 15.5 || AA > 1000 || AF > 300) && s('algilama') !== 'Var') || ((AB > 400 || Yy > 12.5) && s('ihbarButon') !== 'Var') || s('panelBagli') === 'Hayır' || s('santral112') === 'Yok';
    // Anons, dolap, itfaiye
    const anonsReq = AA > 5000 || CE > 1000 || Yy > 51.5;
    const dolap07 = pre ? (high || BV > 500) : (high || AF > 600 || BV > 350);
    const suAlma07 = pre ? (high || AF > 1000) : (high || AF > 600);
    const spr07Req = pre ? (Yy > 51.5 || AF > 1000) : (Yy > 30.5 || AF > 600);
    const suVerme07 = pre ? (dolap07 && AB > 2000) : ((dolap07 || spr07Req || s('yanginDolabi') === 'Var' || AY === 'Var') && (high || AC > 1000));
    const anons07 = notSube && ((anonsReq && s('acilAnons') !== 'Var') || (dolap07 && s('yanginDolabi') !== 'Var') || (suAlma07 && s('itfaiyeSuAlma') !== 'Var') || (suVerme07 && s('itfaiyeSuVerme') !== 'Var'));
    const dolap26 = high || AA > 1000 || AF > 300 || AG > 100;
    const suAlma26 = high || AB > 1000 || AF > 300 || (BW === 'Çatı' && AC > 1000);
    const suVerme26 = dolap26 || Yy > 30.5 || AF > 300 || BW === 'Cephe' || s('yanginDolabi') === 'Var' || AY === 'Var';
    const anons26 = notSube && ((anonsReq && s('acilAnons') !== 'Var') || (dolap26 && s('yanginDolabi') !== 'Var') || (suAlma26 && s('itfaiyeSuAlma') !== 'Var') || (suVerme26 && s('itfaiyeSuVerme') !== 'Var'));
    // Basınçlandırma, hol, duman, sığınak, asansör
    const basinc07 = notSube && ((!pre && Yy > 51.5 && s('guvenlikHolu') !== 'Var') || ((pre ? (Z > 51.5 || AE > 4) : (Z > 30.5 || AE > 4)) && s('basinclandirma') !== 'Var') || ((Yy > 51.5 || AF > 2000) && s('dumanTahliye') !== 'Var') || (!pre && Yy > 51.5 && s('acilAsansor') !== 'Var') || s('siginakDuman') === 'Yok');
    const basinc26 = notSube && (((Z > 30.5 || Yy > 30.5) && s('guvenlikHolu') !== 'Var') || ((Z > 21.5 || AE > 4) && s('basinclandirma') !== 'Var') || ((Yy > 51.5 || AF > 1000) && s('dumanTahliye') !== 'Var') || (Yy > 30.5 && s('acilAsansor') !== 'Var') || s('siginakDuman') === 'Yok');
    // Kapı, panik bar, rampa, tahliye projesi
    const aydYon = s('acilAydinlatma') !== 'Var' || s('acilYonlendirme') !== 'Var';
    const kapi07 = ((high || CE > 200 || AH >= 2 || AF > 0) && aydYon) || ((AD > 1 || CD > 100) && s('yanginKapilari') !== 'Var') || (CD > 50 && s('kapiDisari') === 'Hayır') || (CD > 100 && s('panikBar') === 'Hayır') || (AB > 2000 && s('tahliyeProjesi') !== 'Var') || (AO > 0 && (AO > 10 || (AP > 0 && AP < AK)));
    const kapi26 = aydYon || ((AD > 1 || AE >= 1 || Yy > 21.5) && s('yanginKapilari') !== 'Var') || (CD > 50 && s('kapiDisari') === 'Hayır') || s('panikBar') !== 'Evet' || ((AB > 1000 || Yy > 21.5) && s('tahliyeProjesi') !== 'Var') || s('katTahliyePlani') === 'Yok' || (AD > 4 && s('geriGirisKapisi') === 'Yok') || (AO > 0 && (AO > 8 || (AP > 0 && AP < 150)));
    // Tüp, kazan, mutfak, pano, EV, GES
    const tupReq = Math.max(1, Math.ceil(AA / 500)) + (AG > 0 ? 1 : 0);
    const ortakTup = AV < tupReq || s('tupYerlesim') === 'Hayır' || s('tupAski') !== 'Askıda <=90 cm' || (notSube && s('kazanDogalgaz') === 'Uygun Değil') || (CE > 50 && s('ekipTatbikat') !== 'Var');
    const evEksik = /eksik/i.test(BR) || (BR.startsWith('Var') && s('evAcilKesme') === 'Yok');
    const gesEksik = /eksik/i.test(BT);
    const tup07 = (s('mutfakDogalgaz') === 'Var' && BH.startsWith('100+') && BH.endsWith('Yok')) || ortakTup;
    const tup26 = s('panoSondurme') !== 'Var' || (s('mutfakDogalgaz') === 'Var' && (BH.startsWith('100+') || BH.startsWith('50-100')) && BH.endsWith('Yok')) || ortakTup || evEksik || gesEksik;
    const pairs = { kacis: [kacisBad, kacisBad], cikis: [cikis07, cikis26], sprinkler: [spr07, spr26], algilama: [alg07, alg26], anons: [anons07, anons26], basinc: [basinc07, basinc26], kapi: [kapi07, kapi26], tup: [tup07, tup26] };
    out.cats = KATEGORI.map(([k, l]) => ({ k, l, b07: pairs[k][0], b26: pairs[k][1] }));
    out.h07 = out.cats.filter((c) => c.b07).length; out.j26 = out.cats.filter((c) => c.b26).length;
    out.g07 = out.h07 === 0 ? 'UYGUN' : 'UYGUN DEĞİL'; out.i26 = out.j26 === 0 ? 'UYGUN' : 'UYGUN DEĞİL';
    out.gecis = out.h07 === 0 && out.j26 === 0 ? 'Her iki yönetmeliğe tam uyumlu' : out.h07 === 0 && out.j26 > 0 ? '2007 UYGUN → 2026 ek tedbir gerekli (Md.141 kontrol edilmeli)' : out.j26 > out.h07 ? '2007 eksikleri + 2026 ek gereksinimler' : 'Her iki yönetmelikte ortak eksikler';
    out.muaf = out.g07 === 'UYGUN' ? (evEksik || gesEksik || (notSube && BW === 'Cephe' && AY !== 'Var') || (notSube && BW === 'Çatı' && AC > 1000 && s('itfaiyeSuAlma') !== 'Var') ? 'UYGUN DEĞİL (EV/GES)' : 'UYGUN (Md.141 Muaf)') : out.i26;
    out.sebep07 = out.cats.filter((c) => c.b07).map((c) => (typeof SEBEP07[c.k] === 'function' ? SEBEP07[c.k](tupReq) : SEBEP07[c.k]));
    out.sebep26 = out.cats.filter((c) => c.b26).map((c) => (typeof SEBEP26[c.k] === 'function' ? SEBEP26[c.k](tupReq) : SEBEP26[c.k]));
    return out;
  }
  Y.evaluate = evaluate;
  /* Sonuç etiketleri: her kayıtta durum2007 / durum2026 = Uygun · Uygun Değil · Veri Bekleniyor.
     Kayıt eklenince, güncellenince ve yüklenince yeniden hesaplanır; Atölye, filtreler, Excel ve asistan bu alanları kullanır. */
  const lab = (v) => (/^UYGUN DEĞİL/.test(v) ? 'Uygun Değil' : /^UYGUN/.test(v) ? 'Uygun' : 'Veri Bekleniyor');
  const tag = (r) => { const e = evaluate(r); r.durum2007 = lab(e.g07); r.durum2026 = lab(e.i26); };
  if (DB.computed) { DB.computed.yangin = tag; (DB.yangin || []).forEach(tag); ((DB.DEMO && DB.DEMO.yangin) || []).forEach(tag); }
  Y.tag = tag;
  const tone = (v) => (/^UYGUN DEĞİL/.test(v) ? 'danger' : /^UYGUN/.test(v) ? 'success' : 'warning');
  Y.tone = tone;

  /* ---------------- Liste sütunları (Emlak › Yangın Yönetmeliği) ---------------- */
  // Aynı satırın on sütunu tek değerlendirmeyi paylaşır
  const ev = (r) => { const m = DB.hafiza('yangin-ev', () => new WeakMap()); let x = m.get(r); if (!x) { x = evaluate(r); m.set(r, x); } return x; };
  Y.COLS = [
    { key: 'subeKod', label: 'Şube Kodu', type: 'link' }, { key: 'subeAdi', label: 'Şube Adı', type: 'strong', w: 200 }, { key: 'binaAdi', label: 'Bina Adı', hidden: true },
    { key: 'statu', label: 'Tabi Olduğu Statü', value: (r) => ev(r).statu },
    { key: 'durum07', label: '2007 Durumu', value: (r) => ev(r).g07, render: (r) => badge(ev(r).g07, tone(ev(r).g07)) },
    { key: 'eksik07', label: '2007 Eksik', type: 'int', value: (r) => ev(r).h07 },
    { key: 'durum26', label: '2026 Durumu', value: (r) => ev(r).i26, render: (r) => badge(ev(r).i26, tone(ev(r).i26)) },
    { key: 'eksik26', label: '2026 Eksik', type: 'int', value: (r) => ev(r).j26 },
    { key: 'muaf', label: '2026 Hukuki Muafiyet (Md.141)', value: (r) => ev(r).muaf, render: (r) => badge(ev(r).muaf, tone(ev(r).muaf)) },
    { key: 'gecis', label: '2007 → 2026 Geçiş Özeti', value: (r) => ev(r).gecis, w: 240 },
    { key: 'durum2007', label: '2007 Sonucu', type: 'badge', hidden: true }, { key: 'durum2026', label: '2026 Sonucu', type: 'badge', hidden: true },
  ].concat(F.map(([k, l, t]) => ({ key: k, label: l, type: t === 'int' ? 'int' : t === 'num' ? 'num' : undefined, hidden: true })));

  /* ---------------- Şube kartı: Yangın Yönetmeliği sekmesi ---------------- */
  const get = (kod) => DB.get('yangin', kod);
  Y.get = get;
  Y.panel = (sube) => {
    const el = document.createElement('div');
    let editing = false; let lock = null;
    const can = () => !window.YETKI || YETKI.can('binaSube');
    const tk = `yangin:${sube.kod}`;
    const topla = () => { const o = {}; el.querySelectorAll('[data-yk]').forEach((i) => { o[i.dataset.yk] = i.value; }); return o; };
    OTURUM.dinle(el, () => { if (!editing) return false; const f = OTURUM.fark(topla(), get(sube.kod) || {}); if (!Object.keys(f).length) return false; OTURUM.taslakYaz(tk, f); return true; });
    function draw() {
      const r = get(sube.kod) || { subeKod: sube.kod }; const e = evaluate(r);
      const fld = ([k, l, t, o]) => { const v = r[k] == null ? '' : r[k]; const dis = editing ? '' : 'disabled'; let inp;
        if (t === 'select') inp = `<select class="select" data-yk="${k}" ${dis}><option value=""></option>${o.map((x) => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}${v && !o.includes(v) ? `<option selected>${esc(v)}</option>` : ''}</select>`;
        else if (t === 'textarea') inp = `<textarea class="textarea" data-yk="${k}" ${dis}>${esc(v)}</textarea>`;
        else inp = `<input class="input ${t === 'int' || t === 'num' ? 'num' : ''}" data-yk="${k}" ${t === 'int' || t === 'num' ? 'type="number" step="any" style="text-align:right"' : ''} value="${esc(v)}" ${dis}>`;
        return `<div class="field ${t === 'textarea' ? 'span-2' : ''}"><label>${esc(l)}</label>${inp}</div>`; };
      el.innerHTML = `${!editing && can() ? OTURUM.notHtml(tk, 'data-yg') : ''}<div class="grid g-4" style="margin-bottom:16px">${PAGES.kpi('Tabi Olduğu Statü', `<span style="font-size:15px">${esc(e.statu)}</span>`, { ic: 'calendar' })}${PAGES.kpi('2007 Yönetmeliği', badge(e.g07, tone(e.g07)), { ic: 'shield', foot: e.h07 !== '' ? `${e.h07} kriterde eksik` : 'Envanter girilmedi' })}${PAGES.kpi('2026 Yönetmeliği', badge(e.i26, tone(e.i26)), { ic: 'shield', foot: e.j26 !== '' ? `${e.j26} kriterde eksik` : 'Envanter girilmedi' })}${PAGES.kpi('Md.141 Muafiyet', badge(e.muaf, tone(e.muaf)), { ic: 'info', foot: esc(e.gecis) })}</div>
        <div class="grid g-2" style="margin-bottom:16px"><div class="card"><div class="card-head"><h3>${icon('shield')} Kriter Bazında Durum</h3><span class="muted" style="font-size:12.5px">Kullanıcı: en yoğun kat ${e.cdKat === '' ? '—' : fmtInt(e.cdKat)} · toplam ${e.ceTop === '' ? '—' : fmtInt(e.ceTop)} kişi</span></div><div class="card-body flush"><div class="mini-wrap"><table class="mini"><thead><tr><th>Kriter</th><th>2007</th><th>2026</th></tr></thead><tbody>${e.cats.length ? e.cats.map((c) => `<tr><td>${esc(c.l)}</td><td>${badge(c.b07 ? 'Uygun Değil' : 'Uygun', c.b07 ? 'danger' : 'success')}</td><td>${badge(c.b26 ? 'Uygun Değil' : 'Uygun', c.b26 ? 'danger' : 'success')}</td></tr>`).join('') : '<tr><td colspan="3" class="muted" style="text-align:center;padding:18px">Değerlendirme için Bina / Sorumluluk Tipi, toplam alan veya bina yüksekliğini girin.</td></tr>'}</tbody></table></div></div></div>
        <div class="card"><div class="card-head"><h3>${icon('alert')} Uygunsuzluk Sebepleri</h3></div><div class="card-body"><b style="font-size:13px">2007 Yönetmeliği</b>${e.sebep07.length ? `<ul class="yg-list">${e.sebep07.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="muted" style="margin:4px 0 12px">${e.h07 === '' ? 'Veri bekleniyor.' : 'Uygunsuzluk tespit edilmedi.'}</p>`}<b style="font-size:13px">2026 Yönetmeliği</b>${e.sebep26.length ? `<ul class="yg-list">${e.sebep26.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="muted" style="margin:4px 0 0">${e.j26 === '' ? 'Veri bekleniyor.' : 'Uygunsuzluk tespit edilmedi.'}</p>`}</div></div></div>
        ${Object.entries(BOLUM).map(([b, t]) => `<details class="card section" ${b === 'genel' || editing ? 'open' : ''}><summary>${esc(t)}${icon('chevDown', 'chev')}</summary><div class="section-body"><div class="form-grid">${F.filter((f) => f[4] === b).map(fld).join('')}</div></div></details>`).join('')}
        <div class="editbar"><span class="kl-info" data-kl-info="yangin:${esc(sube.kod)}"></span>${!can() ? (window.YETKI ? YETKI.lockHtml('binaSube') : '') : editing ? `<span class="muted">${icon('edit', 'sm')} Yangın envanteri düzenleniyor</span><button class="btn" data-yg="cancel">Vazgeç</button><button class="btn btn-primary" data-yg="save">${icon('save', 'sm')}Kaydet</button>` : `<button class="btn" data-yg="edit">${icon('edit', 'sm')}Envanteri Düzenle</button>`}</div>`;
      if (window.KILIT) { KILIT.ciz(); setTimeout(KILIT.ciz, 0); }
    }
    el.addEventListener('click', (ev2) => {
      const b = ev2.target.closest('[data-yg]'); if (!b) return; const a = b.dataset.yg;
      if (a === 'tsil') { OTURUM.taslakSil(tk); draw(); return; }
      const geri = a === 'tgeri' ? OTURUM.taslak(tk) : null;
      if (a === 'edit' || geri) { (async () => { if (window.KILIT && !lock) { lock = await KILIT.al('yangin', sube.kod, { ad: `${sube.ad} yangın envanteri`, el, reopen: () => { const eb = (el.isConnected ? el : document).querySelector('[data-yg=edit]'); eb && eb.click(); } }); if (!lock) return; } editing = true; draw(); if (geri) OTURUM.doldur(el, 'data-yk', geri.vals); window.KILIT && KILIT.ciz(); })(); }
      if (a === 'cancel') { editing = false; OTURUM.taslakSil(tk); if (lock) { lock.birak(); lock = null; } draw(); }
      if (a === 'save') {
        const rec = { subeKod: sube.kod, subeAdi: sube.ad, binaAdi: (DB.get('binalar', sube.binaId) || {}).ad || '' };
        el.querySelectorAll('[data-yk]').forEach((i) => { const f = F.find((x) => x[0] === i.dataset.yk); rec[i.dataset.yk] = f && (f[2] === 'int' || f[2] === 'num') ? (i.value === '' ? '' : Number(i.value)) : i.value; });
        if (get(sube.kod)) DB.update('yangin', sube.kod, rec); else DB.add('yangin', rec);
        editing = false; OTURUM.taslakSil(tk); if (lock) { lock.birak(); lock = null; } draw(); APP.undoToast('Yangın envanteri kaydedildi ve yeniden değerlendirildi', () => APP.rerender());
      }
    });
    draw();
    return el;
  };
})();
