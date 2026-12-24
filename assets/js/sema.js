/* =========================================================
   Veri şeması: her veri kümesinin anahtarı, alanları ve alan türleri
   - Boş Excel şablonu, içe aktarma denetimi ve eksik alanların tamamlanması bu listeyle çalışır.
   - Sunucu tarafındaki tablo tanımı ve mevcut İşleyiş veritabanı eşlemesi de aynı listeden üretilir (backend/sema.json).
   Türler: m metin · s sayı · t tarih (YYYY-AA-GG) · z tarih ve saat · b evet/hayır · l liste · o nesne
   Biçim: 'küme': ['anahtar alan', 'alan:tür alan:tür …', { altListe: 'alan:tür …' }]
   ========================================================= */
(function () {
  'use strict';
  const K = {
    kullanicilar: ['sicil', 'sicil:m ad:m rol:m disiplin:m birim:m ekip:m unvan:m eposta:m aktif:m amirSicil:m telefon:m yetkiler:m tip:m subeKod:m kullanici:m mailUyari:m'],
    ekler: ['id', 'id:m ds:m kayit:m tur:m kategori:m metin:m ad:m boyut:s mime:m kapak:b ekleyen:m sicil:m zaman:z duzen:m'],
    sabitKiymet: ['id', 'id:m demirbasNo:m subeKod:m subeAdi:m ad:m kategori:m adet:s edinimTarihi:t maliyet:s birikmisAmortisman:s netDeger:s konum:m durum:m menkulNo:m faturaNo:m kaynak:m aktarimTarihi:t'],
    yangin: ['subeKod', 'subeKod:m subeAdi:m binaAdi:m tur:m sorumlulukTipi:m tapuCinsi:m mulkiyet:m iskan:m ruhsat:m ruhsatYili:s ruhsatBasvuru:m yapimYili:s binaYuk:s yapiYuk:s merdivenYuk:s toplamAlan:s enBuyukKat:s oturmaAlani:s katSayisi:s bodrumSayisi:s otoparkAlan:s kazanAlan:s kazanKW:s cikisSayisi:s kacisMesafe:s cikmazKoridor:s merdivenGen:s koridorGen:s koridorYuk:s kapiGen:s kapiYuk:s rampaEgim:s rampaSahanlik:s guvenlikHolu:m yanginKapilari:m kapiDisari:m panikBar:m tahliyeProjesi:m katTahliyePlani:m geriGirisKapisi:m sondurucuSayisi:s tupYerlesim:m tupAski:m sprinkler:m yanginDolabi:m itfaiyeSuAlma:m itfaiyeSuVerme:m basinclandirma:m dumanTahliye:m siginakDuman:m kazanDogalgaz:m mutfakDogalgaz:m mutfakDavlumbaz:m algilama:m ihbarButon:m acilAnons:m acilAydinlatma:m acilYonlendirme:m acilAsansor:m santral112:m panelBagli:m elkOdasiGazli:m panoSondurme:m evSarj:m evAcilKesme:m ges:m gesKonum:m ekipTatbikat:m notlar:m durum2007:m durum2026:m'],
    menkuller: ['menkulNo', 'menkulNo:m ad:m kategori:m depo:m adet:s konum:m durum:m subeKod:m subeAdi:m eklenme:t ekleyen:m not:m demirbasNo:m edinimTarihi:t maliyet:s birikmisAmortisman:s faturaNo:m talepTarihi:t'],
    yetkiTalepleri: ['id', 'id:m sicil:m ad:m alan:m gerekce:m tarih:t durum:m karar:m kararVeren:m kararTarihi:t sureGun:s bitisIstek:t bitis:t denetim:m'],
    notlar: ['id', 'id:m gonderenSicil:m gonderen:m gonderenRol:m aliciSicil:m alici:m metin:m olusturma:t sonTarih:t oncelik:m durum:m kayitDs:m kayitId:m tamamlanma:t tur:m otoId:m okundu:t duzen:m'],
    atolyeler: ['id', 'id:m ad:m aciklama:m olusturan:m olusturanSicil:m paylasim:m olusturma:t guncelleme:t tanim:m'],
    degisiklikler: ['id', 'id:m zaman:z ds:m kayit:m alan:m eski:m yeni:m kim:m sicil:m kaynak:m onay:m ytId:m ham:m onayVeren:m onayTarihi:t'],
    binalar: ['id', 'id:m ad:m il:m ilce:m adres:m lat:s lng:s balistikCephe:m tescil:m ustKatAyriGiris:m yanginMerdiveni:m iskanBelgesi:m iskanTarihi:t mulkiyet:m toplamAlan:s ortakAlan:s aktifPasif:m onayliProjeyeAykiri:m insaatKim:m igybBirimi:m yapiKayit:m yapimYili:s depremIvme:s', { katlar: 'kat:m kullanim:s ortak:s toplam:s' }],
    subeler: ['kod', 'kod:m ad:m tip:m binaId:m binaAdi:m il:m ilce:m adres:m lat:s lng:s konsept:m sorumluMimar:m sorumluInsaat:m sorumluMekanik:m sorumluElektrik:m calismaRuhsati:m girisKapisi:m giristeGormeEngelli:m hissedilebilirYuzey:m gormeEngelliYonlendirme:m nizamiOlmayan:m gormeEngelliErisimi:m darKapi:m giristeKotFarki:m ortopedikEngelliErisimi:m bankamatikOrtopedik:m bankamatikGorme:m acilis:t kapanis:t aktif:b mulkiyet:m sonTadilat:t aciklama:m kasaOdasi:m kiralikKasa:b kepenk:b kursunGecirmezCam:b acilKacisKapisi:b acilKacisPenceresi:b anaSube:m', { reklamlar: 'tip:m boy:s en:s yon:m isikli:m beyan:s' }],
    gayrimenkuller: ['no', 'no:m binaId:m binaAdi:m sorumluSube:m kullanim:m il:m ilce:m adres:m bucak:m mahalle:m koy:m cadde:m sokak:m mevki:m pafta:m ada:m parsel:m tapuNo:m mulkiyet:m tur:m kategori:m arsiv:b ihtiyacFazlasi:b ihtiyacFazlasiDurum:m gmStatu:m lokasyonGrubu:m bolge:m lat:s lng:s atmLokasyonNo:m kullanimaGecis:t yapimYili:s insaatTuru:m insaatSinifi:m depremIvme:s takyidat:m binaTipi:m altKira:b uavt:m zeminId:m alan:s kiraBedeli:s aciklama:m', { malikler: 'ad:m pay:m vergi:m aktif:b baslangic:t' }],
    bolumler: ['id', 'id:m gayrimenkulNo:m binaId:m binaAdi:m alanTuru:m birimAdi:m birimKodu:m katNo:m toplam:s kullanim:s durum:m aciklama:m yerlesme:t bosaltma:t aktif:b'],
    projeler: ['kod', 'kod:m ad:m binaId:m binaAdi:m kullaniciKodu:m kullanici:m tur:m etapTarihi:t hizmeteBaslama:t mimar:m statu:m baslangic:t sonStatu:t hedefBitis:t insaatMuh:m makinaMuh:m elektrikMuh:m m2:s butce:s gerceklesen:s ilerleme:s gecici:t oncelik:m tekniker:m insaatFirmasi:m insaatFirmaYetkili:m insaatFirmaTel:m insaatFirmaEposta:m tadilatMail:t', { zaman: 'id:m tur:m baslik:m tarih:t bitis:t saat:m firma:m eposta:m talNo:m not:m durum:m sorumlu:m' }],
    faturalar: ['no', 'no:m tarih:t projeKod:m projeAdi:m firma:m tutar:s kdv:s toplam:s durum:m sorumlu:m vade:t kalem:m aciklama:m talepNo:m siparisNo:m borcBirim:m sorumluMudurYrd:m kontrolEden:m kontrolTarihi:t muhasebeKontrol:m muhasebeTarihi:t onaylayan:m onayTarihi:t iadeNot:m redNot:m gonderen:m atanan:m', { icerik: 'id:s ad:m kategori:m adet:s birimFiyat:s gonderilen:s yer:m' }],
    talepler: ['talepNo', 'talepNo:m tarih:t sube:m subeKod:m il:m kategori:m konu:m tur:m tip:m oncelik:m talepEden:m durum:m aciklama:m kapanis:t'],
    isEmirleri: ['isEmriNo', 'isEmriNo:m talepNo:m tarih:t sube:m firma:m isEmriSahibi:m yonlendiren:m durum:m kategori:m konu:m'],
    gorevler: ['gorevNo', 'gorevNo:m tarih:t statu:m tur:m gorevli:m servis:m firma:m isEmriSahibi:m istenenBaslangic:t baslangic:t hedef:t tamamlanma:t hakedis:s aciklama:m faturaIsleme:m degerlendirme:m isEmriNo:m talepNo:m kategori:m konu:m oncelik:m igyb:b puan:s kontrol:o firmaId:m firmaDurum:m firmaGonderim:z firmaKarar:z', { yorumlar: 'by:m text:m tarih:t saat:m sicil:m duzen:m', hakedisKalem: 'id:m kalemId:m kod:m ad:m birim:m adet:s metraj:s birimFiyat:s tutar:s' }],
    firmalar: ['id', 'id:m ad:m kategori:m yetkili:m telefon:m eposta:m aktif:m aciklama:m disErisim:m'],
    birimFiyatlar: ['id', 'id:m kod:m ad:m kategori:m birim:m birimFiyat:s firmaId:m aktif:m guncelleme:t aciklama:m'],
    firmaMesaj: ['id', 'id:m gorevNo:m firmaId:m yon:m tur:m karar:m metin:m ad:m boyut:s mime:m gonderen:m sicil:m zaman:z okundu:z'],
    satinAlma: ['talNo', 'talNo:m tarih:t durum:m phase:m konu:m talepEden:m talepEdenBirim:m uzman:m siparisNo:m onayci:m toplam:s butceVar:m ekTalep:m dogrudan:m teslimAdresi:m teslimTarihi:t teklifSon:t notlar:m tedarikciCoklu:m projeKod:m', { kalemler: 'kategori:m kalem:m tanim:m aciklama:m kdv:s miktar:s birim:m tutar:s donem:m', tarihce: 'title:m by:m tarih:t kind:m note:m' }],
    dask: ['policeNo', 'policeNo:m gayrimenkulNo:m binaAdi:m il:m baslangic:t bitis:t prim:s teminat:s sigortaci:m durum:m'],
    vergi: ['id', 'id:m gayrimenkulNo:m binaAdi:m il:m yil:s tur:m taksit:m tutar:s vade:t odeme:t durum:m'],
    tedarikciler: ['id', 'id:m ad:m kisa:m kategori:m vergiNo:m il:m yetkili:m telefon:m eposta:m puan:s aktifIs:s ciro:s durum:m sonDegerlendirme:t'],
    tasinmaz: ['id', 'id:m yil:s tarih:t gayrimenkulNo:m binaAdi:m il:m islem:m tutar:s girisYapan:m'],
    reklam: ['id', 'id:m subeKod:m subeAdi:m tip:m boy:s en:s yon:m isikli:m beyan:s'],
    lokasyon: ['kod', 'kod:m ad:m tip:m il:m acilis:t kapanis:t durum:m'],
    beyanlar: ['id', 'id:m yil:s tur:m subeKod:m subeAdi:m il:m ilce:m belediye:m alan:s tutar:s beyanTarihi:t odemeTarihi:t durum:m aciklama:m'],
  };
  const ac = (s) => Object.fromEntries(s.split(' ').map((x) => x.split(':')));
  const S = window.SEMA = { kumeler: {}, anahtar: {}, altlar: {} };
  Object.entries(K).forEach(([ds, [anahtar, alanlar, alt = {}]]) => {
    S.kumeler[ds] = { anahtar, alanlar: ac(alanlar), alt: Object.fromEntries(Object.entries(alt).map(([f, x]) => [f, ac(x)])) };
    S.anahtar[ds] = anahtar; if (Object.keys(alt).length) S.altlar[ds] = Object.keys(alt);
  });
  // Türün örnek değeri: içe aktarmada hücrenin hangi türe çevrileceği buna göre belirlenir
  const ORNEK = { m: 'x', z: 'x', s: 1, t: '2026-01-01', b: true, l: [], o: undefined };
  S.tur = (ds, alan, alt) => { const k = S.kumeler[ds]; return k ? (alt ? (k.alt[alt] || {})[alan] : k.alanlar[alan]) : undefined; };
  S.ornek = (ds, alan, alt) => ORNEK[S.tur(ds, alan, alt)];
  // Alan adları sırasıyla (boş satır): Excel sütun başlıkları için
  S.bosSatir = (ds, alt) => { const k = S.kumeler[ds]; return Object.fromEntries(Object.keys(alt ? k.alt[alt] || {} : k.alanlar).map((a) => [a, ''])); };
  // Yalnızca sayı taşıyan alan adları (hiçbir kümede metin olarak kullanılmayanlar)
  S.sayiAlanlar = () => { const n = new Set(), m = new Set(); const gez = (o) => Object.entries(o).forEach(([a, t]) => (t === 's' ? n : m).add(a)); Object.values(S.kumeler).forEach((k) => { gez(k.alanlar); Object.values(k.alt).forEach(gez); }); m.forEach((a) => n.delete(a)); return n; };
})();
