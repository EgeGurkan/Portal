/* =========================================================
   DEMO BÖLÜMÜ · Örnek veri üreteci
   Tüm kişi, firma ve tesis adları kurgusaldır. Kayıtlar yalnızca "Deneme Verisi Oluştur" denince üretilir.
   Bu klasör (assets/demo) tek başına silinebilir: kaldırma adımları assets/demo/OKUBENI.md dosyasındadır.
   ========================================================= */
(function () {
  'use strict';
  const { TODAY, Y, addDays, iso, ago, ahead, trUpper, trTitle, IL, BIRIMLER, KATEGORI, KATEGORI_SA, BIRIM_OLCU, SA_PHASE, PROJE_TUR, isTadilat, ROLLER, YONETICI_ROLLER, DISIPLINLER } = DB;
  const pad = (n) => String(n).padStart(2, '0');
  // Sunumda oturumu açan kişi
  const KISI = { ad: 'Arda Yılmazer', sicil: '204517', unvan: 'Mimar', birim: 'İnşaat ve Gayrimenkul Yönetimi Bölümü', ekip: 'Mimarlık', kullanici: 'ayilmazer', initials: 'AY', disiplin: 'Mimar' };
  const ADRES = { kule1: 'Kule Cad. No:1 Genel Müdürlük Kampüsü Kule 1, Ataşehir/İstanbul', kule3: 'Kule Cad. No:1 Genel Müdürlük Kampüsü Kule 3, Ataşehir/İstanbul', kampus: 'Eğitim Kampüsü, Gebze/Kocaeli' };

  function uret() {
    let seed = 20261119;
    function rnd() {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const rf = (a, b, d = 2) => +(a + rnd() * (b - a)).toFixed(d);
    const chance = (p) => rnd() < p;
    const wpick = (pairs) => { const tot = pairs.reduce((s, p) => s + p[1], 0); let r = rnd() * tot; for (const p of pairs) { r -= p[1]; if (r <= 0) return p[0]; } return pairs[0][0]; };
    const ME = KISI;
    const FIRST = ['Arda', 'Ayla', 'Bora', 'Ceren', 'Cansu', 'Doruk', 'Dilara', 'Efe', 'Ekin', 'Eylül', 'Güneş', 'Ilgın', 'Kayra', 'Lale', 'Mert', 'Nil', 'Ozan', 'Öykü', 'Pelin', 'Rüzgar', 'Sarp', 'Sena', 'Tarık', 'Tuğçe', 'Umut', 'Yağmur', 'Zerrin', 'Alp', 'Beren', 'Cenk', 'Damla', 'Egemen', 'Feyza', 'Gökay', 'Hande', 'İlker', 'Kıvanç', 'Leyla', 'Melike', 'Nehir', 'Oya', 'Poyraz', 'Rana', 'Selim', 'Şule', 'Taylan', 'Vildan', 'Yeşim', 'Zafer', 'Aras', 'Berrak', 'Çağan', 'Duru', 'Erkin', 'Figen', 'Gülce', 'Harun', 'İpek', 'Koray', 'Mina'];
    const LAST = ['Akbulut', 'Altıntaş', 'Arıkan', 'Aydemir', 'Başaran', 'Bilgin', 'Çakmak', 'Dalkılıç', 'Demirtaş', 'Duman', 'Ekinci', 'Erol', 'Gençer', 'Gündoğdu', 'Güler', 'Işıkçı', 'Kalkan', 'Karakuş', 'Keskin', 'Kocabaş', 'Kurtuluş', 'Mutlu', 'Okyay', 'Önal', 'Özsoy', 'Pekcan', 'Sağlam', 'Savaş', 'Sezer', 'Soylu', 'Taşkın', 'Tekeli', 'Toprak', 'Uçar', 'Ulusoy', 'Ünver', 'Yalçın', 'Yazıcı', 'Yeşiltaş', 'Yurtsever', 'Zorlu', 'Aktaş', 'Bakır', 'Coşkun', 'Dinç', 'Eren', 'Gökçe', 'Kaptan', 'Oral', 'Sevim', 'Tunç', 'Uzun', 'Yaman', 'Köse', 'Erdoğdu', 'Akyüz', 'Durmaz', 'Ilgaz', 'Sarıkaya', 'Varol'];
    const usedNames = new Set([ME.ad]);
    const person = () => `${pick(FIRST)} ${pick(LAST)}`;
    const uniquePerson = () => { let n; do { n = person(); } while (usedNames.has(n)); usedNames.add(n); return n; };
    const PEOPLE = Array.from({ length: 60 }, uniquePerson);
    const MIMARLAR = PEOPLE.slice(0, 10).concat([ME.ad]);
    const MIMAR_POOL = PEOPLE.slice(0, 10); // rastgele atamalarda kullanıcı ayrıca, düşük oranla eklenir
    const SAHIP_POOL = PEOPLE.slice(36, 58); // iş emri sahipleri / yönlendirenler
    const MUHENDISLER = PEOPLE.slice(10, 22);
    // Her şubenin her disiplinde bir sorumlusu vardır (Kullanicilar tablosundaki disiplinlerle aynı dağılım)
    const MUH_INS = MUHENDISLER.filter((_, i) => i % 3 === 0), MUH_MEK = MUHENDISLER.filter((_, i) => i % 3 === 1), MUH_ELK = MUHENDISLER.filter((_, i) => i % 3 === 2);
    const UZMANLAR = PEOPLE.slice(22, 30);
    const YONETICILER = PEOPLE.slice(30, 36);

    // Kurgusal firma adları: uydurma bir ön ad + sektör
    const FIRM_A = ['Aksöğüt', 'Belentepe', 'Çınarlı', 'Dereboyu', 'Esintili', 'Gümüşdere', 'Ilgınlı', 'Karaçamlı', 'Lavantalı', 'Martıkent', 'Narçiçeği', 'Ortakırlı', 'Rüzgarlı', 'Sarıçiçek', 'Tepealtı', 'Yamaçlı', 'Zeytinlik', 'Kırlangıçlı', 'Defnelik', 'Ardıçlı', 'Mavikaya', 'Serinsu', 'Akçakavak', 'Bulutpınar', 'Yeşilyamaç', 'Gölgeli'];
    const FIRM_B = ['Mekanik', 'Isı Sistemleri', 'Elektrik', 'Mühendislik', 'Tesisat', 'Yapı', 'Kilit Sistemleri', 'İnşaat', 'Klima', 'Tesis Yönetimi', 'Cephe', 'Mimarlık', 'Peyzaj', 'Mobilya', 'Ofis Mobilyaları', 'Folyo Reklam', 'Tabela', 'Asansör', 'Yangın Sistemleri', 'Teknik Servis', 'Aydınlatma', 'Mekanik Taahhüt', 'Elektrik Taahhüt', 'Yapı Denetim', 'Grafik', 'Isı Yalıtım'];
    const shuffled = (a) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
    const FIRMS = shuffled(FIRM_A).map((a, i) => `${a} ${FIRM_B[i]}`);
    // Koordinatı verilmeyen ilçeler rastgele kaydırılır
    const LOC = IL.map(([ilT, lat, lng, ilceler]) => ({
      il: trUpper(ilT), ilT, lat, lng,
      ilceler: ilceler.map((x) => (typeof x === 'string' ? { ad: x, lat: +(lat + (rnd() - 0.5) * 0.05).toFixed(4), lng: +(lng + (rnd() - 0.5) * 0.07).toFixed(4) } : { ad: x[0], lat: x[1], lng: x[2] })),
    }));
    const MAHALLE = ['Cumhuriyet', 'Atatürk', 'Fatih', 'Yeni', 'Merkez', 'Çarşı', 'Kale', 'Hürriyet', 'İstiklal', 'Gazi', 'Mustafa Kemal Paşa', 'Fevzipaşa', 'Yıldıztepe', 'Esentepe', 'Emek', 'Barış', 'Bahçelievler', 'Yenidoğan'];
    const CADDE = ['Atatürk Cad.', 'Cumhuriyet Cad.', 'İnönü Cad.', 'İstiklal Cad.', 'Gazi Bulvarı', 'Menderes Bul.', 'Hürriyet Cad.', 'Fevzi Çakmak Cad.', 'Kazım Karabekir Cad.', 'Okul Sok.', 'Lale Sok.', 'Çınar Sok.'];
    const address = () => `${pick(MAHALLE)} Mah. ${pick(CADDE)} No:${ri(1, 240)}`;

    /* ---------------- Binalar & Gayrimenkuller & Şubeler ---------------- */
    const KATLAR = ['3.Bodrum', '2.Bodrum', '1.Bodrum', 'Zemin Kat', 'Asma Kat', '1.Kat', '2.Kat', '3.Kat', '4.Kat', '5.Kat', '6.Kat'];
    const binalar = [];
    let binaId = 3600;
    function makeBina(name, loc, ilce, opts = {}) {
      const startIdx = ri(0, 3); const nk = opts.kat || ri(2, 5);
      const katlar = [];
      for (let k = 0; k < nk; k++) {
        const label = opts.kat ? (k === 0 ? 'Zemin Kat' : `${k}.Kat`) : KATLAR[Math.min(startIdx + k, KATLAR.length - 1)];
        const kul = rf(opts.kat ? 600 : 80, opts.kat ? 1400 : 520);
        const ortak = chance(0.3) ? rf(5, 60) : 0;
        katlar.push({ kat: label, kullanim: kul, ortak, toplam: +(kul + ortak).toFixed(2) });
      }
      const toplam = +katlar.reduce((s, k) => s + k.toplam, 0).toFixed(2);
      const mulkiyet = opts.mulkiyet || wpick([['Banka Malı', 70], ['Kiralık', 22], ['Banka Malı/Kiralık', 8]]);
      const b = {
        id: String(binaId++), ad: name, il: loc.il, ilce, adres: opts.adres || address(),
        lat: +(loc.lat + (rnd() - 0.5) * 0.012).toFixed(6), lng: +(loc.lng + (rnd() - 0.5) * 0.016).toFixed(6),
        balistikCephe: chance(0.15) ? 'Evet' : 'Hayır', tescil: chance(0.25) ? 'Evet' : 'Hayır', ustKatAyriGiris: chance(0.4) ? 'Evet' : 'Hayır',
        yanginMerdiveni: chance(0.45) ? 'Evet' : 'Hayır', iskanBelgesi: wpick([['Evet', 55], ['Hayır', 10], ['Veri Yok', 35]]),
        iskanTarihi: chance(0.2) ? iso(new Date(ri(1965, 2015), ri(0, 11), ri(1, 28))) : '', mulkiyet,
        katlar, toplamAlan: toplam, ortakAlan: +katlar.reduce((s, k) => s + k.ortak, 0).toFixed(2),
        aktifPasif: wpick([['Aktif', 85], ['Aktif/Pasif', 8], ['Pasif', 7]]), onayliProjeyeAykiri: wpick([['Veri Yok', 60], ['Evet', 15], ['Hayır', 25]]),
        insaatKim: chance(0.7) ? 'Banka' : 'Diğer', igybBirimi: loc.il, yapiKayit: chance(0.2) ? 'E' : 'H', yapimYili: ri(1958, 2020),
        depremIvme: rf(0.1, 0.6, 3),
      };
      binalar.push(b);
      return b;
    }
    const locOf = (ilT) => LOC.find((l) => l.ilT === ilT);
    const distOf = (ilT, ad) => { const l = locOf(ilT); const d = l.ilceler.find((x) => x.ad === ad) || l.ilceler[0]; return { il: l.il, lat: d.lat, lng: d.lng }; };
    const kuleLoc = { il: 'İSTANBUL', lat: 40.9925, lng: 29.1075 };
    const kuleler = [1, 2, 3].map((n) => makeBina(`Genel Müdürlük Kule ${n}`, kuleLoc, 'ATAŞEHİR', { kat: n === 1 ? 40 : 30, mulkiyet: 'Banka Malı', adres: `Merkez Mah. Kule Cad. No:1 Kule ${n}` }));
    kuleler.forEach((k) => { k.yanginMerdiveni = 'Evet'; k.iskanBelgesi = 'Evet'; k.balistikCephe = 'Evet'; k.yapimYili = 2000; });

    const KONSEPT = ['SŞT', 'SŞT_D', 'ŞDP', 'ŞDP_D', 'TCYT', 'Özel', 'SŞT_Oturmalı'];
    const VYV = () => wpick([['Var', 50], ['Yok', 30], ['Veri Yok', 20]]);
    const subeler = [];
    const usedKod = new Set();
    const REKLAM_TIP = ['Cephe tabela', 'Afişlik/pano', 'Totem', 'Bayrak tabela', 'Cam folyo', 'Bankamatik tabela'];
    function makeSube(b, name, tip) {
      let kod; do { kod = String(ri(1000, 9899)); } while (usedKod.has(kod)); usedKod.add(kod);
      const reklamlar = Array.from({ length: ri(1, 4) }, () => { const boy = rf(1, 48), en = rf(0.5, 1.6); const isikli = chance(0.7); return { tip: pick(REKLAM_TIP), boy, en, yon: chance(0.8) ? 'Tek Yön' : 'Çift Yön', isikli: isikli ? 'Işıklı' : 'Işıksız', beyan: +(boy * en).toFixed(2) }; });
      const acilis = iso(new Date(ri(1950, Y - 1), ri(0, 11), ri(1, 28)));
      const kapali = tip === 'ŞUBE' && chance(0.04);
      const s = {
        kod, ad: name, tip, binaId: b.id, binaAdi: b.ad, il: b.il, ilce: b.ilce, adres: b.adres, lat: b.lat, lng: b.lng,
        konsept: tip === 'ŞUBE' ? pick(KONSEPT) : '', sorumluMimar: chance(0.06) ? ME.ad : pick(MIMAR_POOL), sorumluInsaat: pick(MUH_INS), sorumluMekanik: pick(MUH_MEK), sorumluElektrik: pick(MUH_ELK), calismaRuhsati: wpick([['Evet', 55], ['Hayır', 20], ['Veri Yok', 25]]),
        girisKapisi: chance(0.85) ? 'İçeri' : 'Dışarı', giristeGormeEngelli: VYV(), hissedilebilirYuzey: VYV(), gormeEngelliYonlendirme: VYV(), nizamiOlmayan: VYV(),
        gormeEngelliErisimi: VYV(), darKapi: VYV(), giristeKotFarki: VYV(), ortopedikEngelliErisimi: VYV(), bankamatikOrtopedik: VYV(), bankamatikGorme: VYV(),
        acilis, kapanis: kapali ? iso(new Date(ri(2015, Y), ri(0, 11), ri(1, 28))) : '', aktif: !kapali, mulkiyet: b.mulkiyet,
        sonTadilat: iso(new Date(ri(2005, Y), ri(0, 11), ri(1, 28))), aciklama: chance(0.3) ? pick(['Portatif rampa vardır.', 'Engelli WC mevcut.', 'Giriş merdiveni 3 basamak.', 'Asansör yoktur.']) : '',
        kasaOdasi: chance(0.6) ? 'Zırhlı' : 'Zırhsız', kiralikKasa: chance(0.5), kepenk: chance(0.4), kursunGecirmezCam: chance(0.3), acilKacisKapisi: chance(0.7), acilKacisPenceresi: chance(0.3),
        reklamlar, anaSube: '',
      };
      subeler.push(s); return s;
    }
    // Her il için "{İl} Şubesi" + her ilçe için "{İlçe}/{İl} Şubesi"
    const ilBinasi = {};
    LOC.forEach((L0) => {
      const main = L0.ilceler[0];
      const mainB = makeBina(`${L0.ilT} Hizmet Binası`, { il: L0.il, lat: main.lat, lng: main.lng }, trUpper(main.ad));
      ilBinasi[L0.ilT] = mainB;
      makeSube(mainB, `${L0.ilT} Şubesi`, 'ŞUBE');
      L0.ilceler.forEach((d) => {
        if (d.ad === 'Merkez') return;
        const b = makeBina(`${d.ad}/${L0.ilT} Binası`, { il: L0.il, lat: d.lat, lng: d.lng }, trUpper(d.ad));
        const s = makeSube(b, `${d.ad}/${L0.ilT} Şubesi`, 'ŞUBE'); s.anaSube = `${L0.ilT} Şubesi`;
      });
    });
    [['İstanbul', 'İstanbul Avrupa Bölge Müdürlüğü'], ['İstanbul', 'İstanbul Anadolu Bölge Müdürlüğü'], ['Ankara', 'Ankara Bölge Müdürlüğü'], ['İzmir', 'İzmir Bölge Müdürlüğü'], ['Bursa', 'Bursa Bölge Müdürlüğü'], ['Antalya', 'Antalya Bölge Müdürlüğü'], ['Adana', 'Adana Bölge Müdürlüğü'], ['Konya', 'Konya Bölge Müdürlüğü'], ['Kayseri', 'Kayseri Bölge Müdürlüğü'], ['Gaziantep', 'Gaziantep Bölge Müdürlüğü'], ['Samsun', 'Samsun Bölge Müdürlüğü'], ['Trabzon', 'Trabzon Bölge Müdürlüğü'], ['Erzurum', 'Erzurum Bölge Müdürlüğü'], ['Diyarbakır', 'Diyarbakır Bölge Müdürlüğü'], ['Kocaeli', 'Kocaeli Bölge Müdürlüğü']].forEach(([il, ad]) => makeSube(ilBinasi[il], ad, 'BÖLGE'));
    // Tesisler (kurgusal)
    [['Göl Kıyısı Dinlenme Tesisi', 'Sakarya', 'Serdivan'], ['Sahil Dinlenme Tesisi', 'Muğla', 'Bodrum'], ['Kültür Merkezi Binası', 'İstanbul', 'Beyoğlu'], ['Veri Merkezi Binası', 'Ankara', 'Gölbaşı'], ['Eğitim Kampüsü', 'Kocaeli', 'Gebze']].forEach(([n, il, ilce]) => makeBina(n, distOf(il, ilce), trUpper(ilce), { mulkiyet: 'Banka Malı' }));
    ['İNŞAAT VE GAYRİMENKUL YÖNETİMİ BÖLÜMÜ', 'DESTEK HİZMETLERİ BÖLÜMÜ', 'İNSAN KAYNAKLARI BÖLÜMÜ', 'KURUMSAL İLETİŞİM BÖLÜMÜ', 'BİLGİ TEKNOLOJİLERİ BÖLÜMÜ', 'SATIN ALMA BÖLÜMÜ', 'BİREYSEL BANKACILIK BÖLÜMÜ', 'HAZİNE BÖLÜMÜ'].forEach((n, i) => makeSube(kuleler[i % 3], n, 'GM BİRİMİ'));

    const gayrimenkuller = [];
    let gmNo = 100273;
    const KULLANIM = [['Kullanımda', 72], ['Boş', 9], ['Tadilatta', 7], ['Tahliye Edildi', 6], ['Kiraya Verildi', 6]];
    binalar.forEach((b) => {
      const n = b.ad.startsWith('Genel Müdürlük') ? 6 : (chance(0.25) ? 2 : 1);
      for (let j = 0; j < n; j++) {
        gmNo += ri(1, 7);
        const mul = b.mulkiyet === 'Banka Malı/Kiralık' ? pick(['Banka Malı', 'Kiralık']) : b.mulkiyet;
        const tur = wpick([['Hizmet Binası', 76], ['Lojman', 14], ['Diğer', 10]]);
        const arsiv = chance(0.07);
        const kategori = arsiv ? 'Arşiv' : (chance(0.05) ? 'Aday' : (mul === 'Kiralık' ? 'Kiralık' : 'Mülk'));
        gayrimenkuller.push({
          no: String(gmNo), binaId: b.id, binaAdi: b.ad, sorumluSube: '', kullanim: arsiv ? 'Tahliye Edildi' : wpick(KULLANIM),
          il: b.il, ilce: b.ilce, adres: b.adres, bucak: '', mahalle: b.adres.split(' Mah.')[0], koy: '', cadde: b.adres.split('Mah. ')[1]?.split(' No')[0] || '', sokak: '',
          mevki: chance(0.3) ? pick(['Çarşı', 'Merkez', 'Sahil', 'Sanayi']) : '', pafta: chance(0.5) ? String(ri(1, 120)) : '', ada: String(ri(100, 2400)), parsel: String(ri(1, 90)),
          tapuNo: chance(0.6) ? String(ri(10000000, 199999999)) : '', mulkiyet: mul, tur, kategori, arsiv, ihtiyacFazlasi: !arsiv && chance(0.08),
          ihtiyacFazlasiDurum: '', gmStatu: arsiv ? 'Pasif' : 'Aktif', lokasyonGrubu: pick(['A', 'B', 'C', '']), bolge: `${b.ilce}/${b.il}`,
          lat: b.lat, lng: b.lng, atmLokasyonNo: chance(0.4) ? String(ri(1000, 9999)) : '', kullanimaGecis: iso(new Date(ri(1980, Y - 1), ri(0, 11), ri(1, 28))),
          yapimYili: b.yapimYili, insaatTuru: pick(['Betonarme', 'Yığma', 'Çelik', 'Betonarme Karkas']), insaatSinifi: pick(['3A', '3B', '4A', '4C', '5A']),
          depremIvme: b.depremIvme, takyidat: chance(0.1) ? 'Var' : 'Yok', binaTipi: pick(['Kat Kullanımlı', 'Müstakil', 'AVM İçi', 'Plaza Katı']),
          altKira: chance(0.1), uavt: chance(0.5) ? String(ri(1000000000, 1999999999)) : '', zeminId: String(ri(100000000, 199999999)),
          alan: b.toplamAlan / n, kiraBedeli: mul === 'Kiralık' ? ri(25, 420) * 1000 : 0, aciklama: '',
          malikler: mul === 'Kiralık' ? [{ ad: person(), pay: '1/1', vergi: 'Stopaj', aktif: true, baslangic: iso(new Date(ri(2005, Y - 1), ri(0, 11), 1)) }] : [{ ad: 'Banka (Kurum Mülkü)', pay: '1/1', vergi: 'BSMV', aktif: true, baslangic: iso(new Date(ri(1970, 2015), 0, 1)) }],
        });
        if (gayrimenkuller[gayrimenkuller.length - 1].ihtiyacFazlasi) { const g = gayrimenkuller[gayrimenkuller.length - 1]; g.ihtiyacFazlasiDurum = pick(['Satılabilir', 'İGYB Satılamaz', 'Satış Sürecinde', 'Satıldı']); g.aciklama = pick(['Kamulaştırma için ifraz', 'Satış değerlendirmesinde', 'Ekspertiz bekleniyor']); }
      }
    });
    // gayrimenkule sorumlu şube ata
    gayrimenkuller.forEach((g) => { const s = subeler.find((x) => x.binaId === g.binaId && x.tip === 'ŞUBE') || subeler.find((x) => x.binaId === g.binaId); g.sorumluSube = s ? s.ad : (g.binaAdi.startsWith('Genel') ? 'İnşaat ve Gayrimenkul Yönetimi Bölümü' : `${(LOC.find((l) => l.il === g.il) || { ilT: g.il }).ilT} Şubesi`); });

    // Gayrimenkul bölümleri (kat bazında kullanım)
    const bolumler = [];
    binalar.forEach((b) => {
      const gms = gayrimenkuller.filter((g) => g.binaId === b.id);
      const units = subeler.filter((s) => s.binaId === b.id);
      b.katlar.forEach((k, idx) => {
        const g = gms[idx % Math.max(gms.length, 1)]; if (!g) return;
        const u = units.length ? units[idx % units.length] : null;
        const aktif = chance(0.9);
        bolumler.push({ id: `${g.no}-${idx}`, gayrimenkulNo: g.no, binaId: b.id, binaAdi: b.ad, alanTuru: u ? (u.tip === 'GM BİRİMİ' ? 'Ofis Alanı' : 'Hizmet Alanı') : pick(['Arşiv', 'Depo', 'Teknik Hacim']), birimAdi: u ? u.ad : '', birimKodu: u ? u.kod : '', katNo: k.kat, toplam: k.toplam, kullanim: k.kullanim, durum: aktif ? 'Kullanımda' : 'Boşaltıldı', aciklama: '', yerlesme: aktif ? '' : iso(new Date(ri(2000, 2018), ri(0, 11), 1)), bosaltma: aktif ? '' : iso(new Date(ri(2019, Y), ri(0, 11), 1)), aktif });
      });
    });

    const PROJE_STATU = [['Proje Tamamlandı', 48], ['Devam Ediyor', 24], ['Proje Tanımlandı', 10], ['Beklemede', 8], ['Proje İptal', 10]];
    const projeler = [];
    const usedP = new Set();
    for (let i = 0; i < 340; i++) {
      const yr = wpick([[Y, 35], [Y - 1, 30], [Y - 2, 20], [Y - 3, 15]]);
      let kod; do { kod = `${yr}-${pad(ri(1, 2400)).padStart(4, '0')}`; } while (usedP.has(kod)); usedP.add(kod);
      const b = pick(binalar); const s = subeler.find((x) => x.binaId === b.id);
      const tur = wpick([['Yeni Yer İnceleme / Değerlendirme', 22], ['Satın Alma', 28], ['Arge', 7], ['Kapsamlı Tadilat', 10], ['Kısmi Tadilat', 10], ['Revizyon', 8], ['Bakım-Onarım', 15]]);
      const sn = s ? s.ad : b.ad;
      const ad = {
        'Yeni Yer İnceleme / Değerlendirme': chance(0.65) ? `${sn} Yeni Yer Değerlendirme` : `${b.ad} yapısal performans incelemesi`,
        'Satın Alma': `${b.ad} ${pick(['mobilya alımı', 'perde değişimi', 'halı yenileme', 'aydınlatma revizyonu', 'ofis bölümü düzenlemesi', 'bekleme holü yenileme'])}`,
        Arge: `${sn} İşyeri Açma Arge`,
        'Kapsamlı Tadilat': `${sn} Kapsamlı Tadilat Projesi`,
        'Kısmi Tadilat': `${b.ad} ${pick(['bekleme holü yenileme', 'ofis bölümü düzenlemesi', 'ıslak hacim yenileme', 'banko alanı düzenlemesi'])}`,
        Revizyon: `${b.ad} ${pick(['aydınlatma revizyonu', 'yangın algılama revizyonu', 'mimari proje revizyonu', 'elektrik tesisatı revizyonu'])}`,
        'Bakım-Onarım': `${b.ad} ${pick(['cephe cam değişimi', 'çatı izolasyonu', 'elektrik tesisatı periyodik kontrolü', 'asansör bakımı', 'atık su bertarafı'])}`,
      }[tur];
      const statu = wpick(PROJE_STATU);
      let bas = new Date(yr, ri(0, yr === Y ? TODAY.getMonth() : 11), ri(1, 28)); if (bas > TODAY) bas = addDays(TODAY, -ri(1, 20));
      const butce = ri(5, 900) * 10000;
      const ilerleme = statu === 'Proje Tamamlandı' ? 100 : statu === 'Devam Ediyor' ? ri(10, 90) : statu === 'Proje Tanımlandı' ? 0 : statu === 'Beklemede' ? ri(0, 40) : ri(0, 30);
      const gerceklesen = statu === 'Proje İptal' ? 0 : Math.round(butce * (ilerleme / 100) * rf(0.8, 1.2));
      const mimar = chance(0.08) ? ME.ad : (chance(0.85) ? pick(MIMAR_POOL) : '');
      const bitis = addDays(bas, ri(20, 260));
      projeler.push({
        kod, ad, binaId: b.id, binaAdi: b.ad, kullaniciKodu: s ? s.kod : '', kullanici: s ? s.ad : '', tur, etapTarihi: chance(0.3) ? iso(addDays(bas, ri(10, 90))) : '',
        hizmeteBaslama: statu === 'Proje Tamamlandı' && chance(0.5) ? iso(bitis) : '', mimar, statu, baslangic: iso(bas), sonStatu: iso(bitis > TODAY ? TODAY : bitis), hedefBitis: iso(bitis),
        insaatMuh: chance(0.4) ? pick(MUHENDISLER) : '', makinaMuh: chance(0.35) ? pick(MUHENDISLER) : '', elektrikMuh: chance(0.45) ? pick(MUHENDISLER) : '',
        m2: isTadilat(tur) || tur === 'Yeni Yer İnceleme / Değerlendirme' ? rf(80, 900) : 0, butce, gerceklesen, ilerleme, gecici: statu === 'Proje Tamamlandı' && chance(0.6) ? iso(addDays(bitis, ri(5, 30))) : '',
        oncelik: wpick([['Normal', 70], ['Yüksek', 22], ['Acil', 8]]),
      });
    }
    projeler.sort((a, b) => (a.baslangic < b.baslangic ? 1 : -1));

    const faturalar = [];
    const FAT_DURUM = [['Ödendi', 55], ['Ödemeler Servisinde', 18], ['Aksiyon Bekliyor', 17], ['Reddedildi', 10]];
    for (let i = 0; i < 320; i++) {
      const p = pick(projeler.filter((x) => x.statu !== 'Proje Tanımlandı'));
      const from = Math.max(new Date(p.baslangic).getTime(), addDays(TODAY, -700).getTime());
      let t = new Date(from + rnd() * Math.max(0, TODAY.getTime() - from)); if (t > TODAY) t = new Date(TODAY);
      const tutar = ri(5, 900) * 1000 + ri(0, 99) * 10;
      const recent = (TODAY - t) / 864e5 < 45;
      faturalar.push({ no: `F${t.getFullYear()}-${10000 + i * 431 + ri(0, 400)}`, tarih: iso(t > TODAY ? TODAY : t), projeKod: p.kod, projeAdi: p.ad, firma: pick(FIRMS), tutar, kdv: Math.round(tutar * 0.2), toplam: Math.round(tutar * 1.2), durum: recent ? wpick([['Aksiyon Bekliyor', 45], ['Ödemeler Servisinde', 40], ['Ödendi', 15]]) : wpick(FAT_DURUM), sorumlu: chance(0.12) ? ME.ad : pick(MIMAR_POOL), vade: iso(addDays(t, 30)), kalem: pick(['Hakediş', 'Malzeme', 'Hizmet', 'Danışmanlık', 'Avans']) });
    }
    faturalar.sort((a, b) => (a.tarih < b.tarih ? 1 : -1));

    /* ---------------- Talep / İş Emri / Görev ---------------- */
    const TALEP_TUR = [['Arıza', 70], ['Yeni Menkul/Yerleşim', 10], ['İç Görevlendirme', 8], ['Periyodik Bakım', 7], ['Bankamatik', 5]];
    const ONCELIK = [['Normal', 60], ['Yüksek', 22], ['Düşük', 10], ['Acil', 8]];
    const talepler = [], isEmirleri = [], gorevler = [];
    let tNo = 23660, eNo = 23240, gNo = 195880;
    const subeOnly = subeler.filter((s) => s.tip !== 'GM BİRİMİ');
    const tAges = Array.from({ length: 520 }, () => Math.floor(Math.pow(rnd(), 1.6) * 200)).sort((a, b) => a - b);
    let gCur = gNo;
    for (let i = 0; i < 520; i++) {
      const age = tAges[i];
      const tarih = addDays(TODAY, -age);
      const s = chance(0.1) ? pick(subeler.filter((x) => x.tip === 'GM BİRİMİ')) : pick(subeOnly);
      const kat = pick(Object.keys(KATEGORI));
      const tur = wpick(TALEP_TUR);
      const durum = age < 10 ? wpick([['Açık', 85], ['Kapalı', 10], ['İptal', 5]]) : age < 40 ? wpick([['Açık', 40], ['Kapalı', 52], ['İptal', 8]]) : wpick([['Açık', 6], ['Kapalı', 84], ['İptal', 10]]);
      const t = { talepNo: `BO-${Y}-T${tNo - i}`, tarih: iso(tarih), sube: s.ad, subeKod: s.kod, il: s.il, kategori: kat, konu: pick(KATEGORI[kat]), tur, tip: tur === 'Bankamatik' ? 'Bankamatik' : 'Hizmet Binası', oncelik: wpick(ONCELIK), talepEden: chance(0.06) ? ME.ad : person(), durum, aciklama: '', kapanis: durum !== 'Açık' ? iso(addDays(tarih, ri(1, Math.max(2, age)))) : '' };
      talepler.push(t);
      if (durum === 'İptal' && chance(0.6)) continue;
      const firma = pick(FIRMS);
      const sahip = chance(0.07) ? ME.ad : pick(SAHIP_POOL);
      const e = { isEmriNo: `BO-${Y}-E${eNo - i}`, talepNo: t.talepNo, tarih: t.tarih, sube: t.sube, firma, isEmriSahibi: sahip, yonlendiren: chance(0.08) ? ME.ad : pick(SAHIP_POOL), durum: durum === 'Açık' ? 'Açık' : durum === 'İptal' ? 'İptal' : 'Kapalı', kategori: kat, konu: t.konu };
      isEmirleri.push(e);
      const hedef = addDays(tarih, wpick([[3, 30], [7, 40], [12, 20], [30, 10]]));
      let statu;
      if (durum === 'Açık') statu = wpick([['Açık', 75], ['Görev Onayda', 25]]);
      else if (durum === 'İptal') statu = 'İptal';
      else statu = wpick([['Kapalı', 45], ['Faturalandı', 55]]);
      const bas = statu !== 'Açık' || chance(0.4) ? addDays(tarih, ri(0, 3)) : null;
      const tam = ['Kapalı', 'Faturalandı', 'Görev Onayda'].includes(statu) ? addDays(tarih, ri(1, 20)) : null;
      gorevler.push({
        gorevNo: `BO-${Y}-G${(gCur -= ri(1, 3))}`, tarih: t.tarih, statu, tur: t.tur, gorevli: `${person()} (${firma.split(' ')[0]})`, servis: t.sube, firma, isEmriSahibi: sahip,
        istenenBaslangic: t.tarih, baslangic: iso(bas), hedef: iso(hedef), tamamlanma: iso(tam && tam > TODAY ? TODAY : tam), hakedis: ['Kapalı', 'Faturalandı', 'Görev Onayda'].includes(statu) ? rf(800, 45000) : 0,
        aciklama: ['Kapalı', 'Faturalandı', 'Görev Onayda'].includes(statu) ? pick(['Servis ve hakediş tamamlandı', 'Parça değişimi yapıldı', 'Arıza giderildi', 'Kontrol edildi, sorun yok']) : '',
        faturaIsleme: statu === 'Faturalandı' ? 'Evet' : 'Hayır', degerlendirme: statu === 'Kapalı' || statu === 'Faturalandı' ? pick(['Açık', 'Değerlendirildi', 'Değerlendirildi']) : 'Açık',
        isEmriNo: e.isEmriNo, talepNo: t.talepNo, kategori: kat, konu: t.konu, oncelik: t.oncelik, igyb: chance(0.3), puan: statu === 'Kapalı' || statu === 'Faturalandı' ? ri(2, 5) : null,
      });
    }

    /* ---------------- Görev atanacak firmalar (varsayılan A-B-C) ----------------
       Hakedişi girilmemiş (tutarı 0) ve iptal edilmemiş görevler firmanın "mevcut iş" yükünü oluşturur. */
    const firmalar = ['A Firması', 'B Firması', 'C Firması'].map((ad, i) => ({ id: `FRM-${i + 1}`, ad, kategori: 'Genel Bakım-Onarım', yetkili: '', telefon: '', eposta: '', aktif: 'Aktif', aciklama: 'Varsayılan firma', disErisim: 'Açık' }));
    // Demo: en yeni 6 açık işin görevi henüz atanmamış olsun; iş emri kullanıcının üzerinde beklesin
    const bekleyen = gorevler.filter((g) => g.statu === 'Açık' && !g.baslangic).slice(0, 6);
    bekleyen.forEach((g) => {
      gorevler.splice(gorevler.indexOf(g), 1);
      const e = isEmirleri.find((x) => x.isEmriNo === g.isEmriNo); if (e) { e.isEmriSahibi = ME.ad; e.firma = ''; }
    });
    // Demo: açık görevleri varsayılan firmalara dağıt (A yoğun, B orta, C boş)
    let fk = 0;
    gorevler.forEach((g) => {
      if (g.statu !== 'Açık' || Number(g.hakedis) > 0) return;
      const f = ['A Firması', 'B Firması', 'A Firması', 'B Firması', 'A Firması'][fk++ % 5];
      g.firma = f; g.gorevli = String(g.gorevli).replace(/\([^)]*\)$/, `(${f})`);
      const e = isEmirleri.find((x) => x.isEmriNo === g.isEmriNo); if (e) e.firma = f;
    });

    /* ---------------- Satın Alma (Kibele) ---------------- */
    const SA_ITEMS = ['Çalışma Koltuğu Siparişi', 'Perde Talebi', 'Halı Kurulum Hizmeti', 'Folyo Talebi', 'Mobilya Siparişi', 'Para Çekmecesi', 'Reklam İşleri', 'Tavan Revizyonu', 'Aydınlatma Revizyonu', 'VRF Klima Alımı', 'Yönlendirme Totemi Yazı Değişimi', 'Banko Yazısı İlavesi', 'Su Hasarı Onarımı', 'Paslanmaz Mutfak Tezgahı', 'Bölme Duvar İmalatı', 'Yıllık Peyzaj Bakım Onarım', 'DASK Poliçeleri Yenilemesi', 'Güvenlik Kabini İmalatı', 'Toplantı Masası Cila Yenilemesi', 'Kapanış Paketi', 'Yeni Yer Reklam Siparişi', 'Atık Kutusu Folyosu', 'Kumlamalı Folyo Talebi', 'Ofis Bölümü Düzenlemesi', 'Ledli Işık Destek Paketi'];
    function saLoc() {
      const r = rnd();
      if (r < 0.35) return `Kule ${pick([1, 1, 2, 3])} Kat ${ri(2, 40)}`;
      if (r < 0.75) return pick(subeOnly.filter((s) => s.tip === 'ŞUBE')).ad;
      return pick(['Genel Müdürlük Kampüsü', 'Göl Kıyısı Dinlenme Tesisi', 'Sahil Dinlenme Tesisi', 'Veri Merkezi Binası', 'Eğitim Kampüsü']);
    }
    function makeItems() {
      return Array.from({ length: ri(1, 4) }, () => { const k = pick(Object.keys(KATEGORI_SA)); const m = ri(1, 40); const bf = ri(2, 300) * 100; return { kategori: k, kalem: pick(KATEGORI_SA[k]), tanim: '', aciklama: '', kdv: 20, miktar: m, birim: pick(BIRIM_OLCU), tutar: m * bf, donem: String(Y) }; });
    }
    const satinAlma = [];
    let saNo = 6172;
    const saAges = Array.from({ length: 420 }, () => Math.floor(Math.pow(rnd(), 1.3) * 330)).sort((a, b) => a - b);
    for (let i = 0; i < 420; i++) {
      saNo -= ri(1, 4);
      const age = saAges[i];
      const tarih = addDays(TODAY, -age);
      const mine = chance(0.15);
      const birim = mine ? ME.birim : (chance(0.7) ? ME.birim : pick(BIRIMLER));
      let durum;
      if (age < 12) durum = wpick([['Onayda bekliyor', 20], ['Teklif Bekleniyor', 18], ['Satın Almacı Atandı', 12], ['İhale Onayı Bekleniyor', 8], ['Sipariş Taslağı Oluşturuldu', 8], ['Taslak olarak kaydedildi', 8], ['Satın Alma Tamamlandı - Otomatik Sipariş Verildi', 14], ['Doğrudan Alım Yetkisi Onaylandı', 6], ['Geri çekildi', 4], ['Satın Alma Kararı Onayda', 6]]);
      else if (age < 45) durum = wpick([['Teklif Bekleniyor', 10], ['Teklif Süresi Sona Erdi', 6], ['Sipariş Onaylandı', 16], ['Satın Alma Tamamlandı - Otomatik Sipariş Verildi', 30], ['Doğrudan Alım Yetkisi Onaylandı', 18], ['Satın Almacı Atandı', 8], ['İptal Edildi', 8], ['Onayda bekliyor', 4]]);
      else durum = wpick([['Satın Alma Tamamlandı - Otomatik Sipariş Verildi', 40], ['Doğrudan Alım Yetkisi Onaylandı', 25], ['Sipariş Onaylandı', 12], ['İptal Edildi', 20], ['Teklif Süresi Sona Erdi', 3]]);
      const phase = SA_PHASE[durum];
      const uzman = ['Teklif', 'Satın Alma', 'Sipariş'].includes(phase) || (phase === 'Tamamlandı' && chance(0.4)) || (durum === 'Doğrudan Alım Yetkisi Onaylandı') ? pick(UZMANLAR) : '';
      const siparis = ['Sipariş', 'Tamamlandı'].includes(phase) ? (chance(0.15) ? `S${Y}-${ri(4000, 5500)} ; S${Y}-${ri(4000, 5500)}` : `S${Y}-${ri(4000, 5500)}`) : '';
      const items = makeItems();
      const onayci = pick(YONETICILER); // onay yöneticilerdedir (mimar / mühendis onaycı olmaz)
      const konu = `${saLoc()} - ${pick(SA_ITEMS)}`;
      satinAlma.push({
        talNo: `T${tarih.getFullYear()}-${saNo}`, tarih: iso(tarih), durum, phase, konu, talepEden: mine ? ME.ad : person(), talepEdenBirim: birim, uzman, siparisNo: siparis,
        onayci, toplam: items.reduce((s, x) => s + x.tutar, 0), kalemler: items, butceVar: chance(0.7) ? 'EVET' : 'HAYIR', ekTalep: chance(0.1) ? 'EVET' : 'HAYIR', dogrudan: chance(0.4) ? 'EVET' : 'HAYIR',
        teslimAdresi: ADRES.kule1, teslimTarihi: iso(addDays(tarih, ri(10, 60))), teklifSon: phase === 'Teklif' ? iso(addDays(tarih, ri(5, 25))) : '',
        notlar: chance(0.3) ? 'Mevcut mobilya standardına uygun olmalıdır.' : '', tedarikciCoklu: chance(0.7) ? 'Evet' : 'Hayır',
      });
    }
    // Tarihçe üret
    function buildHistory(r) {
      const steps = [];
      const d0 = new Date(r.tarih);
      const add = (title, by, off, kind = 'done', note = '') => steps.push({ title, by, tarih: iso(addDays(d0, off)), kind, note });
      add('Form oluşturuldu', r.talepEden, 0);
      if (r.phase === 'Taslak') { steps[0].kind = 'cur'; steps[0].title = 'Taslak olarak kaydedildi'; return steps; }
      add('Onaya gönderildi', r.talepEden, 0);
      if (r.durum === 'Geri çekildi') { add('Talep sahibi tarafından geri çekildi', r.talepEden, 1, 'bad'); return steps; }
      if (r.phase === 'Onay') { add(r.durum, r.onayci, 1, 'cur'); return steps; }
      add('Yönetici onayı verildi', r.onayci, 1, 'done', chance(0.4) ? 'Uygundur.' : '');
      if (r.durum === 'İptal Edildi') { add('Talep iptal edildi', pick(UZMANLAR), 3, 'bad', 'Bütçe kapsamı dışında kaldı.'); return steps; }
      add('Satın Alma Bölümüne iletildi', 'Sistem', 1);
      if (r.uzman) add(`Satın almacı atandı (${r.uzman})`, 'Satın Alma Bölümü', 2);
      if (r.phase === 'Teklif') { add(r.durum, r.uzman || 'Satın Alma', 4, r.durum.includes('Sona') ? 'bad' : 'cur'); return steps; }
      if (r.phase === 'Satın Alma') { add(r.durum, r.uzman || 'Satın Alma', 4, 'cur'); return steps; }
      add('Teklifler değerlendirildi', r.uzman || 'Satın Alma', 6);
      if (r.phase === 'Sipariş') { add(r.durum, r.uzman || 'Satın Alma', 8, 'cur'); return steps; }
      add('Sipariş oluşturuldu ' + (r.siparisNo || ''), 'Sistem', 8);
      add('Satın alma tamamlandı', 'Sistem', 9);
      return steps;
    }
    satinAlma.forEach((r) => { r.tarihce = buildHistory(r); });

    /* ---------------- Diğer kümeler ---------------- */
    const SIGORTACI = ['Kalkanlı Sigorta A.Ş.', 'Pusulalı Sigorta', 'Limanköy Sigorta', 'Çatıaltı Sigorta A.Ş.'];
    const dask = gayrimenkuller.filter((g) => g.mulkiyet === 'Banka Malı' && !g.arsiv).slice(0, 110).map((g) => {
      const bas = addDays(TODAY, -ri(0, 380)); const bit = addDays(bas, 365); const days = (bit - TODAY) / 864e5;
      return { policeNo: `DASK-${ri(10000000, 99999999)}`, gayrimenkulNo: g.no, binaAdi: g.binaAdi, il: g.il, baslangic: iso(bas), bitis: iso(bit), prim: ri(180, 2400), teminat: ri(300, 3000) * 1000, sigortaci: pick(SIGORTACI), durum: days < 0 ? 'Sona Erdi' : days < 30 ? 'Süresi Doluyor' : 'Aktif' };
    });
    const vergi = [];
    gayrimenkuller.filter((g) => g.mulkiyet === 'Banka Malı').slice(0, 70).forEach((g) => {
      [Y - 1, Y].forEach((yr) => [1, 2].forEach((tk) => {
        const vade = iso(new Date(yr, tk === 1 ? 4 : 10, tk === 1 ? 31 : 30));
        const past = new Date(vade) < TODAY;
        const st = past ? (chance(0.93) ? 'Ödendi' : 'Gecikmiş') : 'Bekliyor';
        vergi.push({ id: `${g.no}-${yr}-${tk}`, gayrimenkulNo: g.no, binaAdi: g.binaAdi, il: g.il, yil: yr, tur: chance(0.85) ? 'Emlak Vergisi' : 'Çevre Temizlik Vergisi', taksit: `${tk}. Taksit`, tutar: ri(800, 48000), vade, odeme: st === 'Ödendi' ? iso(addDays(new Date(vade), -ri(0, 20))) : '', durum: st });
      }));
    });
    const tedarikciler = FIRMS.map((f, i) => ({ id: String(5000 + i * 7), ad: `${f} ${pick(['Ltd. Şti.', 'A.Ş.', 'San. Tic. Ltd. Şti.'])}`, kisa: f, kategori: /Mobilya/.test(f) ? 'Mobilya' : /Elektrik|Aydınlatma/.test(f) ? 'Elektrik' : /Isı|Klima|Mekanik|Tesisat/.test(f) ? 'Mekanik' : /Folyo|Tabela|Reklam|Grafik/.test(f) ? 'Reklam/Tabela' : /Peyzaj|Tesis Yönetimi|Teknik Servis/.test(f) ? 'Hizmet' : /Asansör|Yangın|Kilit/.test(f) ? 'Güvenlik/Sistem' : 'İnşaat', vergiNo: String(ri(1000000000, 9999999999)), il: pick(LOC).il, yetkili: person(), telefon: `0 000 ${ri(100, 999)} ${pad(ri(10, 99))} ${pad(ri(10, 99))}`, eposta: `info@${f.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/\s+/g, '')}.example`, puan: rf(2.8, 5, 1), aktifIs: ri(0, 18), ciro: ri(80, 9000) * 1000, durum: wpick([['Onaylı', 80], ['Değerlendirmede', 12], ['Askıda', 8]]), sonDegerlendirme: ago(ri(5, 300)) }));
    const tasinmaz = Array.from({ length: 160 }, (_, i) => { const g = pick(gayrimenkuller); const yr = ri(2010, 2020); return { id: String(i + 1), yil: yr, tarih: iso(new Date(yr, ri(0, 11), ri(1, 28))), gayrimenkulNo: g.no, binaAdi: g.binaAdi, il: g.il, islem: wpick([['Alım', 25], ['Satış', 25], ['Kiralama', 35], ['Tahliye', 15]]), tutar: ri(20, 4000) * 1000, girisYapan: pick(PEOPLE) }; }).sort((a, b) => (a.tarih < b.tarih ? 1 : -1));
    const reklam = []; subeler.forEach((s) => s.reklamlar.forEach((r, i) => reklam.push({ id: `${s.kod}-${i}`, subeKod: s.kod, subeAdi: s.ad, ...r })));
    const lokasyon = subeler.map((s) => ({ kod: s.kod, ad: s.ad, tip: s.tip, il: s.il, acilis: s.acilis, kapanis: s.kapanis, durum: s.aktif ? 'Açık' : 'Kapalı' }));

    let sicilNo = 204600;
    const kullanicilar = [{ sicil: ME.sicil, ad: ME.ad, rol: 'Personel', disiplin: 'Mimar', birim: ME.birim, ekip: ME.ekip, unvan: ME.unvan, eposta: '', aktif: 'Aktif' }];
    const addU = (ad, rol, disiplin, unvan) => kullanicilar.push({ sicil: String(sicilNo += ri(3, 40)), ad, rol, disiplin, birim: ME.birim, ekip: disiplin === 'Mimar' ? 'Mimarlık' : disiplin ? 'Mühendislik' : 'Yönetim', unvan, eposta: '', aktif: 'Aktif' });
    YONETICILER.forEach((p, i) => addU(p, ['Bölüm Müdürü', 'Müdür Yardımcısı', 'Birim Müdürü', 'Birim Müdürü', 'Yönetici', 'Müdür Yardımcısı'][i % 6], '', ['Bölüm Müdürü', 'Müdür Yardımcısı', 'Birim Müdürü', 'Birim Müdürü', 'Yönetici', 'Müdür Yardımcısı'][i % 6]));
    MIMAR_POOL.forEach((p) => addU(p, 'Personel', 'Mimar', 'Mimar'));
    MUHENDISLER.forEach((p, i) => { const d = DISIPLINLER[1 + (i % 3)]; addU(p, 'Personel', d, d); });
    // Gayrimenkul ekibi, muhasebe birimi ve saha teknikerleri: kişiye göre yetki örnekleri ve tadilat maili iletişim bilgileri için
    [['Gayrimenkul Uzmanı', 'Gayrimenkul'], ['Gayrimenkul Uzmanı', 'Gayrimenkul'], ['Muhasebe Uzmanı', 'Muhasebe'], ['Muhasebe Uzmanı', 'Muhasebe'], ['Tekniker', 'Saha'], ['Tekniker', 'Saha'], ['Tekniker', 'Saha']].forEach(([unvan, ekip]) => kullanicilar.push({ sicil: String(sicilNo += ri(3, 40)), ad: uniquePerson(), rol: 'Personel', disiplin: '', birim: ME.birim, ekip, unvan, eposta: '', aktif: 'Aktif' }));
    const notlar = [];
    const yoneticiU = kullanicilar.filter((u) => YONETICI_ROLLER.includes(u.rol));
    [[2, 'Kule 2 tadilat projesinin etap tarihlerini sisteme girin.'], [5, 'Bölge şubelerinin çalışma ruhsatı durumlarını güncelleyin.'], [12, 'DASK yenileme listesini kontrol edip onaya sunun.'], [-1, 'Aylık hakediş raporunu iletin.']].forEach(([gun, metin], i) => {
      const g = yoneticiU[i % yoneticiU.length];
      notlar.push({ id: `NOT-${i + 1}`, gonderenSicil: g.sicil, gonderen: g.ad, gonderenRol: g.rol, aliciSicil: ME.sicil, alici: ME.ad, metin, olusturma: ago(ri(1, 6)), sonTarih: ahead(gun), oncelik: gun <= 2 ? 'Yüksek' : 'Normal', durum: 'Açık' });
    });

    /* ---------------- Atölye çalışmaları (kayıtlı / paylaşılan) ----------------
       tanim: Atölye tablosunun tanımı (sütunlar, satır referansları, filtre, renkler) JSON olarak. */
    const atolyeler = [];
    const atl = (id, ad, aciklama, u, paylasim, ds, cols, f = {}, extra = {}) => {
      const C2 = cols.map(([key, title], i) => ({ id: `c${i + 1}`, type: 'field', title, ds, key, mode: 'list' }));
      const fmap = Object.fromEntries(Object.entries(f).map(([k, v]) => [C2.find((c) => c.key === k).id, v]));
      const tanim = { cols: C2, rows: DS0(ds).map((r) => ({ ref: { ds, key: String(r[ds === 'yangin' ? 'subeKod' : ds === 'binalar' ? 'id' : 'kod']) }, v: {}, c: {} })), f: fmap, page: 1, cmp: null, onlyDiff: false, seq: C2.length + 1, colColor: extra.colColor || {} };
      atolyeler.push({ id, ad, aciklama, olusturan: u.ad, olusturanSicil: u.sicil, paylasim, olusturma: ago(ri(3, 40)), guncelleme: ago(ri(0, 3)), tanim: JSON.stringify(tanim) });
    };
    const DS0 = (ds) => (ds === 'yangin' ? yangin : { subeler, binalar, projeler }[ds] || []);
    const uBy = (rol, d) => kullanicilar.find((u) => (rol ? u.rol === rol : true) && (d ? u.disiplin === d : true)) || kullanicilar[1];
    atl('ATL-1', 'Ruhsatı Eksik Şubeler', 'Çalışma ruhsatı “Veri Yok” olan şubeler ve sorumlu inşaat mühendisleri. Haftalık takip için.', uBy(null, 'İnşaat Mühendisi'), 'Paylaşıldı', 'subeler', [['kod', 'Şube Kodu'], ['ad', 'Şube Adı'], ['il', 'İl'], ['calismaRuhsati', 'Çalışma Ruhsatı'], ['sorumluInsaat', 'Sorumlu İnşaat Mühendisi']], { calismaRuhsati: 'veri yok' }, { colColor: { c4: 'kirmizi' } });
    atl('ATL-2', 'Engelli Erişimi Kontrol Listesi', 'Şubelerin görme ve ortopedik engelli erişim bilgileri; eksikler mimarlara iletilecek.', kullanicilar.find((u) => u.disiplin === 'Mimar' && u.sicil !== ME.sicil), 'Paylaşıldı', 'subeler', [['ad', 'Şube Adı'], ['gormeEngelliErisimi', 'Görme Engelli Erişimi'], ['ortopedikEngelliErisimi', 'Ortopedik Engelli Erişimi'], ['hissedilebilirYuzey', 'Hissedilebilir Yüzey'], ['sorumluMimar', 'Sorumlu Mimar']]);
    atl('ATL-3', 'Devam Eden Tadilat Bütçeleri', 'Devam eden projelerin bütçe ve gerçekleşen tutarları; aylık yönetim raporu.', uBy('Müdür Yardımcısı'), 'Paylaşıldı', 'projeler', [['kod', 'Proje Kodu'], ['ad', 'Proje Adı'], ['statu', 'Statü'], ['butce', 'Bütçe'], ['gerceklesen', 'Gerçekleşen']], { statu: 'devam' }, { colColor: { c5: 'sari' } });
    atl('ATL-4', 'İskan Durumu Takibi', 'Binaların iskan belgesi ve tarihleri. Henüz paylaşılmadı.', kullanicilar[0], 'Özel', 'binalar', [['ad', 'Bina Adı'], ['il', 'İl'], ['iskanBelgesi', 'İskan Belgesi'], ['iskanTarihi', 'İskan Tarihi']]);

    const degisiklikler = [];
    // Satın alma formlarının bir kısmı projelere bağlı: proje kartında Bütçe → Taahhüt → Gerçekleşen takibi
    const aktifP = projeler.filter((p) => ['Devam Ediyor', 'Proje Tanımlandı', 'Beklemede'].includes(p.statu));
    satinAlma.forEach((s) => { const cand = aktifP.filter((p) => Number(p.butce) >= (Number(s.toplam) || 0) * 2.5); s.projeKod = cand.length && chance(0.35) ? pick(cand).kod : ''; });
    // Genel müdürlük personelinin bağlı olduğu müdür yardımcısı (amir): radar kapsamı ve fatura yönlendirmesi için
    const myler = kullanicilar.filter((u) => u.rol === 'Müdür Yardımcısı');
    kullanicilar.filter((u) => u.rol === 'Personel').forEach((u, i) => { u.amirSicil = myler.length ? myler[i % myler.length].sicil : ''; });
    // Şube kullanıcıları (talep sahipleri): Yetkili → 2. Müdür → Müdür Yardımcısı → Müdür hiyerarşisi; yalnızca talep açarlar
    const subeKadro = subeler.filter((s) => s.tip === 'ŞUBE' && s.aktif).filter((s, i) => /^(ataşehir|kadıköy)\//i.test(s.ad.toLocaleLowerCase('tr-TR')) || i % 23 === 0).slice(0, 14);
    let tNoSube = talepler.reduce((m, t) => Math.max(m, +String(t.talepNo).split('-T')[1] || 0), 0) + 1;
    subeKadro.forEach((s) => {
      let ust = '';
      ['Müdür', 'Müdür Yardımcısı', '2. Müdür', 'Yetkili'].forEach((unvan) => {
        const u = { sicil: String(sicilNo += ri(3, 40)), ad: uniquePerson(), rol: 'Şube Personeli', disiplin: '', birim: s.ad, ekip: s.ad, unvan, eposta: '', aktif: 'Aktif', tip: 'Şube', subeKod: s.kod, amirSicil: ust };
        kullanicilar.push(u); ust = u.sicil;
      });
      const kadro = kullanicilar.filter((u) => u.subeKod === s.kod);
      talepler.filter((t) => t.subeKod === s.kod).forEach((t) => { if (chance(0.85)) t.talepEden = pick(kadro).ad; });
      // Şube kadrosunun açtığı örnek talepler: yeni ürün ve bakım / onarım / arıza
      for (let k = 0; k < ri(6, 11); k++) {
        const urun = chance(0.3); const kat = urun ? pick(Object.keys(KATEGORI_SA)) : pick(Object.keys(KATEGORI)); const tarih = addDays(TODAY, -ri(0, 120));
        const durum = (TODAY - tarih) / 864e5 < 20 ? wpick([['Açık', 70], ['Kapalı', 30]]) : wpick([['Açık', 25], ['Kapalı', 75]]);
        talepler.unshift({ talepNo: `BO-${Y}-T${tNoSube++}`, tarih: iso(tarih), sube: s.ad, subeKod: s.kod, il: s.il, kategori: kat, konu: pick((urun ? KATEGORI_SA : KATEGORI)[kat]), tur: urun ? 'Yeni Ürün' : 'Arıza', tip: 'Hizmet Binası', oncelik: wpick([['Normal', 60], ['Yüksek', 25], ['Acil', 8], ['Düşük', 7]]), talepEden: pick(kadro).ad, durum, aciklama: '', kapanis: durum !== 'Açık' ? iso(addDays(tarih, ri(1, 15))) : '' });
      }
    });
    talepler.sort((a, b) => (a.tarih < b.tarih ? 1 : -1));
    // Kurgusal iletişim bilgileri (tadilat maili imza bölümü için) ve kişiye özel yetki alanı (boş: rolün varsayılanı)
    const slug = (s) => String(s).toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');
    kullanicilar.forEach((u) => { u.telefon = u.telefon || `0 5${ri(30, 55)} ${ri(100, 999)} ${pad(ri(10, 99))} ${pad(ri(10, 99))}`; u.eposta = u.eposta || `${slug(u.ad)}@kurum.example`; u.yetkiler = u.yetkiler || ''; });

    /* ---------------- Proje ekibi, inşaat firması ve tadilat zaman çizelgesi ----------------
       zaman: projeye elle girilen zaman çizelgesi kayıtları (Kibele siparişleri, reklam, mobilya, folyo, perde, kasa…).
       Tadilat programı kuralı: mobilya, reklam, folyo, perde hizmete başlamadan önceki Cuma; elektrik, mekanik,
       kiralık kasa Cumartesi; BT ve inşaat ekibi Pazar; temizlik Pazar akşamı. */
    const teknikerler = kullanicilar.filter((u) => u.unvan === 'Tekniker').map((u) => u.ad);
    const insFirma = tedarikciler.filter((t) => t.kategori === 'İnşaat');
    projeler.forEach((p) => {
      Object.assign(p, { tekniker: '', insaatFirmasi: '', insaatFirmaYetkili: '', insaatFirmaTel: '', insaatFirmaEposta: '', tadilatMail: '', zaman: [] });
      if ((isTadilat(p.tur) || ['Revizyon', 'Bakım-Onarım', 'Yeni Yer İnceleme / Değerlendirme'].includes(p.tur)) && p.statu !== 'Proje İptal' && chance(0.7)) { const f = pick(insFirma.length ? insFirma : tedarikciler); Object.assign(p, { tekniker: pick(teknikerler), insaatFirmasi: f.ad, insaatFirmaYetkili: f.yetkili, insaatFirmaTel: f.telefon, insaatFirmaEposta: f.eposta }); }
    });
    const nextMon = (n) => { const d = addDays(TODAY, n); while (d.getDay() !== 1) d.setDate(d.getDate() + 1); return d; };
    const tadCand = projeler.filter((p) => p.kullanici && p.kullaniciKodu && p.statu !== 'Proje İptal').sort((a, b) => (b.mimar === ME.ad) - (a.mimar === ME.ad)).slice(0, 2);
    const tedOf = (kat) => tedarikciler.filter((t) => t.kategori === kat)[0] || tedarikciler[0];
    const saPool = satinAlma.filter((s) => ['Sipariş', 'Tamamlandı'].includes(s.phase));
    let zId = 1;
    tadCand.forEach((p, k) => {
      const hb = nextMon(k === 0 ? 1 : 8); const fri = iso(addDays(hb, -3)), sat = iso(addDays(hb, -2)), sun = iso(addDays(hb, -1));
      const f = insFirma[k % Math.max(1, insFirma.length)] || tedarikciler[0];
      Object.assign(p, { tur: 'Kapsamlı Tadilat', ad: `${p.kullanici} Tadilat Projesi`, statu: 'Devam Ediyor', mimar: ME.ad, hizmeteBaslama: iso(hb), hedefBitis: sun, sonStatu: iso(TODAY), baslangic: iso(addDays(hb, -40)), ilerleme: k === 0 ? 75 : 40, insaatMuh: p.insaatMuh || MUHENDISLER[0], makinaMuh: p.makinaMuh || MUHENDISLER[1], elektrikMuh: p.elektrikMuh || MUHENDISLER[2], tekniker: teknikerler[k] || teknikerler[0], insaatFirmasi: f.ad, insaatFirmaYetkili: f.yetkili, insaatFirmaTel: f.telefon, insaatFirmaEposta: f.eposta, butce: Math.max(p.butce, 2500000), gerceklesen: Math.round(Math.max(p.butce, 2500000) * 0.42) });
      const z = (tur, baslik, tarih, extra = {}) => p.zaman.push({ id: `Z${zId++}`, tur, baslik, tarih, saat: '', firma: '', eposta: '', talNo: '', not: '', durum: tarih < iso(TODAY) ? 'Tamamlandı' : 'Planlandı', ...extra });
      z('İnşaat', 'Söküm ve kırım işleri başladı', iso(addDays(hb, -30)), { firma: f.ad, eposta: f.eposta });
      z('İnşaat', 'Şap atılacak', iso(addDays(hb, k === 0 ? -12 : -9)), { firma: f.ad, eposta: f.eposta });
      if (k !== 0) return;
      // Kibele siparişleri: proje numarasıyla eşleşir, tarihi girilince zaman çizelgesinde yer alır
      [['Reklam', 'Reklam İşleri', 'Reklam/Tabela'], ['Mobilya', 'Mobilya Siparişi', 'Mobilya'], ['Folyo', 'Folyo Talebi', 'Reklam/Tabela'], ['Perde', 'Perde Talebi', 'İnşaat']].forEach(([tur, konu, kat], j) => {
        const s = saPool[j]; if (!s) return; s.projeKod = p.kod; s.konu = `${p.kullanici} - ${konu}`; const t = tedOf(kat);
        z(tur, `${tur} uygulaması`, fri, { firma: t.ad, eposta: t.eposta, talNo: s.talNo });
      });
      z('Kiralık Kasa', 'Kiralık kasa montajı', sat);
      z('Elektrik', 'Elektrik tesisatı ve aydınlatma', sat);
      z('Mekanik', 'Klima ve havalandırma devreye alma', sat);
      z('BT', 'Ağ, terminal ve BT kurulumu', sun);
      z('İnşaat', 'İnşaat işlerinin tamamlanması', sun, { firma: f.ad, eposta: f.eposta });
      z('Temizlik', 'İnşaat sonrası temizlik', sun, { saat: 'Akşam' });
    });
    // Devam eden ve planlanan projelerin iş aşamaları (başlangıç–bitiş aralıklı); zaman çizelgesinde çubuk olarak görünür
    const FAZ = [['Diğer', 'Keşif ve proje çizimi', 0, 0.18], ['İnşaat', 'Söküm ve kırım', 0.15, 0.32], ['İnşaat', 'İnşaat ve şap', 0.3, 0.62], ['Elektrik', 'Elektrik ve aydınlatma', 0.5, 0.78], ['Mekanik', 'Mekanik ve klima', 0.55, 0.82], ['Mobilya', 'Mobilya ve reklam montajı', 0.8, 0.96], ['Temizlik', 'Teslim ve temizlik', 0.95, 1]];
    const tadSet = new Set(tadCand.map((p) => p.kod));
    projeler.filter((p) => ['Devam Ediyor', 'Proje Tanımlandı', 'Beklemede'].includes(p.statu) && !tadSet.has(p.kod)).forEach((p) => {
      const b0 = new Date(`${p.baslangic}T12:00`); const top = Math.max(14, Math.round((new Date(`${p.hedefBitis}T12:00`) - b0) / 864e5));
      const fazlar = FAZ.filter((f, i) => i === 0 || i === FAZ.length - 1 || chance(isTadilat(p.tur) || p.tur === 'Yeni Yer İnceleme / Değerlendirme' ? 0.95 : 0.55));
      fazlar.forEach(([tur, baslik, a, z]) => {
        const t1 = iso(addDays(b0, Math.round(top * a))); const t2 = iso(addDays(b0, Math.max(Math.round(top * a) + 1, Math.round(top * z))));
        const f = tur === 'Diğer' ? null : pick(insFirma.length && tur === 'İnşaat' ? insFirma : tedarikciler);
        const bitti = t2 < iso(TODAY);
        p.zaman.push({ id: `Z${zId++}`, tur, baslik, tarih: t1, bitis: t2, saat: '', firma: f ? f.ad : '', eposta: f ? f.eposta : '', talNo: '', not: '', durum: p.statu === 'Beklemede' && !bitti ? 'Ertelendi' : bitti ? (chance(0.82) ? 'Tamamlandı' : 'Planlandı') : t1 <= iso(TODAY) && chance(0.15) ? 'Tamamlandı' : 'Planlandı', sorumlu: tur === 'Diğer' ? p.mimar : '' });
      });
    });
    // Yetki talepleri: kişiler yetkileri olmayan ekranlar için yöneticiden yetki ister
    const yetkiTalepleri = [];
    const mimar2 = kullanicilar.find((u) => u.disiplin === 'Mimar' && u.sicil !== ME.sicil);
    if (mimar2) yetkiTalepleri.push({ id: 'YT-1', sicil: mimar2.sicil, ad: mimar2.ad, alan: 'gayrimenkul', gerekce: 'Sorumlu olduğum şubelerin gayrimenkul kartlarındaki kira ve tapu bilgilerini güncellemem gerekiyor.', tarih: ago(1), durum: 'Bekliyor', karar: '', kararVeren: '', kararTarihi: '', sureGun: 14, bitisIstek: '', bitis: '', denetim: '' });
    // Gelen faturalar: açıklamada Kibele talep veya sipariş numarası geçer; eşleştirme otomasyonu proje, borç birimi ve sorumluyu doldurur
    const saProje = satinAlma.filter((s) => s.projeKod);
    faturalar.forEach((f, i) => {
      f.aciklama = `${f.kalem} bedeli · ${f.firma}`; f.talepNo = f.talepNo || ''; f.siparisNo = f.siparisNo || ''; f.borcBirim = f.borcBirim || ''; f.sorumluMudurYrd = f.sorumluMudurYrd || '';
      if (i < 70 && saProje.length) {
        const s = pick(saProje); const sip = String(s.siparisNo || '').split(';')[0].trim();
        f.aciklama = sip && chance(0.5) ? `${sip} numaralı siparişe ait ${f.kalem.toLocaleLowerCase('tr-TR')} faturası` : `Kibele ${s.talNo} talebi kapsamında ${f.kalem.toLocaleLowerCase('tr-TR')} bedeli`;
        if (i < 40) { f.projeKod = ''; f.projeAdi = ''; f.sorumlu = ''; f.durum = 'Eşleşme Bekliyor'; }
      }
    });
    // Fatura onay akışı: sorumlu mimar / mühendis → muhasebe → müdür yardımcısı → ödemeler servisi
    const muhU = kullanicilar.filter((u) => u.ekip === 'Muhasebe');
    const amirAd = (ad) => { const u = kullanicilar.find((x) => x.ad === ad); const m = u && u.amirSicil ? kullanicilar.find((x) => x.sicil === u.amirSicil) : null; return m ? m.ad : ''; };
    const dPlus = (d, n) => { const x = addDays(new Date(d), n); return iso(x > TODAY ? TODAY : x); };
    faturalar.forEach((f, i) => {
      f.sorumluMudurYrd = f.sorumluMudurYrd || amirAd(f.sorumlu);
      Object.assign(f, { kontrolEden: '', kontrolTarihi: '', muhasebeKontrol: '', muhasebeTarihi: '', onaylayan: '', onayTarihi: '', iadeNot: '' });
      const m = muhU.length ? muhU[i % muhU.length].ad : '';
      if (f.durum === 'Aksiyon Bekliyor' && f.projeKod && i % 3 === 1) f.durum = 'Muhasebe Kontrolünde';
      else if (f.durum === 'Aksiyon Bekliyor' && f.projeKod && i % 3 === 2 && f.sorumluMudurYrd) f.durum = 'Müdür Yardımcısı Onayında';
      const s = { 'Muhasebe Kontrolünde': 1, 'Müdür Yardımcısı Onayında': 2, 'Ödemeler Servisinde': 3, 'Ödendi': 3 }[f.durum] || 0;
      if (s >= 1) Object.assign(f, { kontrolEden: f.sorumlu, kontrolTarihi: dPlus(f.tarih, 2) });
      if (s >= 2) Object.assign(f, { muhasebeKontrol: m, muhasebeTarihi: dPlus(f.tarih, 4) });
      if (s >= 3) Object.assign(f, { onaylayan: f.sorumluMudurYrd, onayTarihi: dPlus(f.tarih, 6) });
    });
    // Kayda bağlı yönetici notları: kartta en güncel not sabit, öncekiler arşivde
    const notP = aktifP[0]; const notS = subeler.find((s) => s.tip === 'ŞUBE');
    [[notP && 'projeler', notP && notP.kod, 'Etap planını güncelleyip bütçe revizyonunu sisteme girin.', 4, 'Açık', 3], [notP && 'projeler', notP && notP.kod, 'Proje ekibini netleştirin ve mekanik mühendisini atayın.', -10, 'Tamamlandı', 20], [notP && 'projeler', notP && notP.kod, 'Keşif raporunu proje kartına ekleyin.', -25, 'Tamamlandı', 34], [notS && 'subeler', notS && notS.kod, 'Engelli erişim kriterlerini yerinde kontrol edip karta işleyin.', 6, 'Açık', 2], [notS && 'subeler', notS && notS.kod, 'Tabela ölçülerini reklam bilgilerine girin.', -15, 'Tamamlandı', 30]].forEach(([ds, id, metin, gun, durum, once], i) => {
      if (!ds || !id) return; const g = yoneticiU[(i + 1) % yoneticiU.length];
      notlar.push({ id: `NOT-${notlar.length + 1}`, gonderenSicil: g.sicil, gonderen: g.ad, gonderenRol: g.rol, aliciSicil: ME.sicil, alici: ME.ad, metin, olusturma: ago(once), sonTarih: ahead(gun), oncelik: 'Normal', durum, kayitDs: ds, kayitId: String(id), ...(durum === 'Tamamlandı' ? { tamamlanma: ago(Math.max(0, once - 3)) } : {}) });
    });
    // Sabit kıymetler (demirbaşlar) ve yangın yönetmeliği envanteri: şube kartı ve şube kullanıcısı ekranları için
    const SK = [['Bankamatik', 'Bankacılık Ekipmanı', 180000, 420000], ['Para Sayma Makinesi', 'Bankacılık Ekipmanı', 15000, 45000], ['Kiralık Kasa Ünitesi', 'Güvenlik', 60000, 200000], ['Güvenlik Kamerası Sistemi', 'Güvenlik', 25000, 90000], ['Alarm Paneli', 'Güvenlik', 8000, 30000], ['Klima İç Ünite', 'Mekanik', 18000, 55000], ['VRF Dış Ünite', 'Mekanik', 90000, 260000], ['UPS', 'Elektrik', 30000, 120000], ['Jeneratör', 'Elektrik', 150000, 480000], ['Gişe Bankosu', 'Mobilya', 35000, 110000], ['Bekleme Koltuğu Takımı', 'Mobilya', 12000, 40000], ['Çalışma Masası', 'Mobilya', 6000, 18000], ['Masaüstü Bilgisayar', 'Bilgi İşlem', 22000, 45000], ['Yazıcı', 'Bilgi İşlem', 9000, 30000], ['Sıra Matik', 'Bilgi İşlem', 20000, 60000]];
    const sabitKiymet = []; let skNo = 100000;
    subeler.filter((s) => s.tip === 'ŞUBE').forEach((s) => {
      const n = ri(5, 9); const used = new Set();
      for (let k = 0; k < n; k++) {
        let it; do { it = pick(SK); } while (used.has(it[0]) && used.size < SK.length); used.add(it[0]);
        const adet = it[1] === 'Mobilya' || it[1] === 'Bilgi İşlem' ? ri(1, 12) : ri(1, 3); const maliyet = ri(it[2], it[3]) * adet; const yas = ri(0, 9);
        const amort = Math.round(maliyet * Math.min(1, yas / 10)); const ed = iso(new Date(Y - yas, ri(0, 11), ri(1, 28)));
        sabitKiymet.push({ id: String(++skNo), demirbasNo: `DMB-${s.kod}-${String(k + 1).padStart(3, '0')}`, subeKod: s.kod, subeAdi: s.ad, ad: it[0], kategori: it[1], adet, edinimTarihi: ed, maliyet, birikmisAmortisman: amort, netDeger: maliyet - amort, konum: pick(['Zemin Kat', 'Gişe Holü', 'Arka Ofis', 'Kasa Dairesi', 'Bodrum', 'Dış Cephe']), durum: wpick([['Kullanımda', 82], ['Bakımda', 8], ['Hurdaya Ayrılacak', 6], ['Depoda', 4]]), menkulNo: '', faturaNo: '', kaynak: '', aktarimTarihi: '' });
      }
    });
    const yangin = subeler.map((s) => {
      const kat = s.tip === 'GM BİRİMİ' ? ri(4, 14) : ri(1, 4); const bod = ri(0, 2); const toplam = rf(s.tip === 'GM BİRİMİ' ? 1500 : 180, s.tip === 'GM BİRİMİ' ? 9000 : 1400, 0);
      const vy = (p) => (chance(p) ? 'Var' : 'Yok'); const ruhsat = vy(0.6); const binaYuk = +(kat * 3.3).toFixed(1); const kazan = chance(0.3) ? ri(10, 60) : 0;
      return {
        subeKod: s.kod, subeAdi: s.ad, binaAdi: (binalar.find((b) => b.id === s.binaId) || {}).ad || '', tur: s.tip === 'ŞUBE' ? 'Şube' : s.tip === 'BÖLGE' ? 'Bölge' : 'GM Binası',
        sorumlulukTipi: s.tip === 'GM BİRİMİ' || chance(0.25) ? 'Müstakil Banka Binası / GM' : 'Bina İçi Bağımsız Bölüm (Şube)', tapuCinsi: pick(['İşyeri / Büro', 'Dükkan / Mağaza', 'Komple Bina / Müstakil', 'Betonarme Bina']), mulkiyet: s.mulkiyet === 'Kiralık' ? 'Kiralık' : 'Mülk',
        iskan: vy(0.7), ruhsat, ruhsatYili: ruhsat === 'Var' ? ri(1996, 2025) : '', ruhsatBasvuru: ruhsat === 'Yok' && chance(0.5) ? `${pad(ri(1, 28))}.${pad(ri(1, 12))}.${ri(2015, 2026)}` : '', yapimYili: ri(1975, 2022),
        binaYuk, yapiYuk: +(binaYuk + bod * 3.2).toFixed(1), merdivenYuk: kat > 1 ? +(binaYuk - 1).toFixed(1) : 0, toplamAlan: toplam, enBuyukKat: Math.round(toplam / kat), oturmaAlani: Math.round(toplam / kat), katSayisi: kat + bod, bodrumSayisi: bod,
        otoparkAlan: chance(0.2) ? ri(100, 1500) : 0, kazanAlan: kazan, kazanKW: kazan ? ri(80, 600) : 0, cikisSayisi: ri(1, 3), kacisMesafe: ri(8, 40), cikmazKoridor: ri(3, 18), merdivenGen: ri(80, 140), koridorGen: ri(100, 160), koridorYuk: ri(210, 300), kapiGen: ri(80, 120), kapiYuk: ri(200, 230), rampaEgim: chance(0.3) ? ri(4, 12) : 0, rampaSahanlik: ri(120, 200),
        guvenlikHolu: vy(0.3), yanginKapilari: vy(0.6), kapiDisari: pick(['Evet', 'Evet', 'Hayır', 'Uygulanmaz']), panikBar: pick(['Evet', 'Hayır', 'Uygulanmaz']), tahliyeProjesi: vy(0.6), katTahliyePlani: vy(0.75), geriGirisKapisi: kat > 4 ? pick(['Var', 'Yok']) : 'Uygulanmaz',
        sondurucuSayisi: ri(1, 8), tupYerlesim: chance(0.85) ? 'Evet' : 'Hayır', tupAski: wpick([['Askıda <=90 cm', 75], ['Askıda >90 cm', 15], ['Askıda Değil / Yerde', 10]]), sprinkler: vy(0.25), yanginDolabi: vy(0.5), itfaiyeSuAlma: vy(0.4), itfaiyeSuVerme: vy(0.35), basinclandirma: vy(0.3), dumanTahliye: vy(0.3), siginakDuman: pick(['Var', 'Yok', 'Uygulanmaz', 'Uygulanmaz']),
        kazanDogalgaz: kazan ? pick(['Uygun', 'Uygun', 'Uygun Değil']) : 'Kazan / Doğalgaz Yok', mutfakDogalgaz: vy(0.2), mutfakDavlumbaz: 'Mutfak Yok / <50 Kişi', algilama: vy(0.75), ihbarButon: vy(0.7), acilAnons: vy(0.3), acilAydinlatma: vy(0.8), acilYonlendirme: vy(0.8), acilAsansor: vy(0.15), santral112: pick(['Var', 'Yok', 'Uygulanmaz']), panelBagli: pick(['Evet', 'Hayır', 'Uygulanmaz']),
        elkOdasiGazli: chance(0.3) ? 'Mevcut' : 'Mevcut Değil', panoSondurme: vy(0.35), evSarj: wpick([['Şarj İstasyonu Yok', 80], ['Var - Yönetmeliğe Uygun', 12], ['Var - Eksik (Acil Kesme / Algılama Yok)', 8]]), evAcilKesme: 'Uygulanmaz', ges: wpick([['GES Yok', 85], ['Var - Yönetmeliğe Uygun', 10], ['Var - Eksik (Acil Kesici / Plan / Sprinkler Yok)', 5]]), gesKonum: 'Yok', ekipTatbikat: vy(0.7), notlar: '',
      };
    }).map((r) => (chance(0.22) ? { ...r, cikisSayisi: 2, kacisMesafe: ri(10, 25), cikmazKoridor: ri(3, 9), merdivenGen: ri(120, 140), koridorGen: ri(120, 160), koridorYuk: ri(230, 300), kapiGen: ri(90, 120), kapiYuk: ri(210, 230), rampaEgim: 0, guvenlikHolu: 'Var', yanginKapilari: 'Var', kapiDisari: 'Evet', panikBar: 'Evet', tahliyeProjesi: 'Var', katTahliyePlani: 'Var', geriGirisKapisi: 'Var', tupYerlesim: 'Evet', tupAski: 'Askıda <=90 cm', sprinkler: 'Var', yanginDolabi: 'Var', itfaiyeSuAlma: 'Var', itfaiyeSuVerme: 'Var', basinclandirma: 'Var', dumanTahliye: 'Var', siginakDuman: 'Var', kazanDogalgaz: r.kazanAlan ? 'Uygun' : 'Kazan / Doğalgaz Yok', algilama: 'Var', ihbarButon: 'Var', acilAnons: 'Var', acilAydinlatma: 'Var', acilYonlendirme: 'Var', acilAsansor: 'Var', santral112: 'Var', panelBagli: 'Evet', elkOdasiGazli: 'Mevcut', panoSondurme: 'Var', evSarj: 'Şarj İstasyonu Yok', ges: 'GES Yok', ekipTatbikat: 'Var' } : r));
    // Paylaşılan örnek çalışma: yangın kontrolü (algılama, söndürme ve tahliye donanımı eksik şubeler)
    atl('ATL-5', 'Yangın Kontrolü: Eksik Donanım', 'Yangın algılama sistemi olmayan şubeler; sprinkler, acil aydınlatma, yangın kapısı, panik bar, söndürücü ve tatbikat durumu. Bakım ekipleri ve mimarlar için aylık kontrol listesi.', uBy('Müdür Yardımcısı'), 'Paylaşıldı', 'yangin', [['subeKod', 'Şube Kodu'], ['subeAdi', 'Şube Adı'], ['durum2007', '2007 Sonucu'], ['durum2026', '2026 Sonucu'], ['algilama', 'Yangın Algılama'], ['sprinkler', 'Sprinkler'], ['acilAydinlatma', 'Acil Aydınlatma'], ['yanginKapilari', 'Yangın Kapıları'], ['panikBar', 'Panik Bar'], ['sondurucuSayisi', 'Söndürücü Sayısı'], ['ekipTatbikat', 'Ekip / Tatbikat']], { algilama: 'yok' }, { colColor: { c4: 'kirmizi', c5: 'kirmizi' } });
    // Depo menkulleri (TUTOM, ATOM, Kule depoları)
    const MK = [['Gişe Bankosu', 'Mobilya'], ["3'lü Bekleme Koltuğu", 'Mobilya'], ['Çalışma Masası', 'Mobilya'], ['Dosya Dolabı', 'Mobilya'], ['Masaüstü Bilgisayar', 'Bilgi İşlem'], ['Monitör 24"', 'Bilgi İşlem'], ['Yazıcı', 'Bilgi İşlem'], ['Sıra Matik Cihazı', 'Bilgi İşlem'], ['Para Sayma Makinesi', 'Bankacılık Ekipmanı'], ['Bankamatik Kabini', 'Bankacılık Ekipmanı'], ['Güvenlik Kamerası', 'Güvenlik'], ['Alarm Paneli', 'Güvenlik'], ['UPS 3 kVA', 'Elektrik'], ['LED Panel Armatür', 'Elektrik'], ['Split Klima İç Ünite', 'Mekanik'], ['Cephe Tabelası', 'Reklam / Tabela'], ['Totem', 'Reklam / Tabela']];
    const menkuller = []; let mkNo = 2026000100; const mkSube = subeler.filter((x) => x.tip === 'ŞUBE');
    ['TUTOM', 'ATOM', 'Kule'].forEach((depo) => { const n = ri(18, 28); for (let k = 0; k < n; k++) { const it = pick(MK); const gitti = chance(0.15); const s = gitti ? pick(mkSube) : null; menkuller.push({ menkulNo: String(mkNo += ri(1, 37)), ad: it[0], kategori: it[1], depo, adet: it[1] === 'Mobilya' ? ri(1, 6) : 1, konum: `${'ABCDE'[ri(0, 4)]}-${ri(1, 30)}`, durum: gitti ? 'Şubeye Gönderildi' : wpick([['Depoda', 90], ['Hurda', 10]]), subeKod: s ? s.kod : '', subeAdi: s ? s.ad : '', eklenme: iso(addDays(TODAY, -ri(5, 400))), ekleyen: 'Sistem', not: '', demirbasNo: '', edinimTarihi: '', maliyet: '', birikmisAmortisman: '', faturaNo: '' }); } });
    // Örnek fatura içerikleri: malzeme faturalarındaki menkuller (rastgele sıra bozulmasın diye üreteç kullanılmaz)
    faturalar.forEach((f, i) => { f.icerik = []; if (f.kalem !== 'Malzeme') return; const a = MK[(i * 5) % MK.length], b = MK[(i * 5 + 7) % MK.length]; const n1 = 1 + (i % 4), n2 = 1 + (i % 3); f.icerik = [[1, a, n1, 0.55], [2, b, n2, 0.4]].map(([id, m, n, o]) => ({ id, ad: m[0], kategori: m[1], adet: n, birimFiyat: Math.floor((f.tutar * o) / n), gonderilen: 0, yer: '' })); });
    /* İlan ve reklam beyannameleri: şube tabelası ve bankamatik reklam alanı için her yıl belediyeye verilir.
       Tutar ve durum, kayıt numarasından türetilir (rastgele sıra bozulmasın diye üreteç kullanılmaz). */
    const beyanlar = [];
    {
      const kr = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; };
      const bmBina = new Set(gayrimenkuller.filter((g) => g.atmLokasyonNo).map((g) => g.binaId));
      subeler.filter((s) => s.tip === 'ŞUBE' && s.aktif).forEach((s) => {
        const sAlan = s.reklamlar.reduce((t, r) => t + (Number(r.beyan) || 0), 0);
        [['Şube', 'S', sAlan], ['Bankamatik', 'B', 2.4]].forEach(([tur, k, alan]) => {
          if (tur === 'Bankamatik' && !bmBina.has(s.binaId)) return;
          [Y - 2, Y - 1, Y].forEach((yil) => {
            const id = `BYN-${yil}-${s.kod}-${k}`; const x = kr(id); if (x > (yil === Y ? 0.86 : 0.97)) return;
            const tarih = `${yil}-01-${pad(5 + Math.floor(kr(`${id}t`) * 24))}`; const odendi = yil < Y || kr(`${id}o`) < 0.7;
            beyanlar.push({ id, yil, tur, subeKod: s.kod, subeAdi: s.ad, il: s.il, ilce: s.ilce, belediye: `${trTitle(s.ilce || s.il)} Belediyesi`, alan: +Number(alan).toFixed(2), tutar: Math.round(alan * (60 + kr(`${id}m`) * 90)), beyanTarihi: tarih, odemeTarihi: odendi ? iso(addDays(new Date(`${tarih}T12:00`), 3 + Math.floor(kr(`${id}g`) * 20))) : '', durum: odendi ? 'Ödendi' : 'Ödeme Bekliyor', aciklama: '' });
          });
        });
      });
      beyanlar.sort((a, b) => b.yil - a.yil || (a.id < b.id ? -1 : 1));
    }
    /* ---------------- Firma dönüşleri: firma ekranını göstermek için birkaç örnek yazışma ----------------
       Rastgele üretici kullanılmaz ki diğer örnek kayıtlar değişmesin. */
    const firmaMesaj = []; const A = firmalar[0];
    const firmaVer = (g, f) => { g.firma = f.ad; g.gorevli = String(g.gorevli).replace(/\([^)]*\)$/, `(${f.ad})`); const e = isEmirleri.find((x) => x.isEmriNo === g.isEmriNo); if (e) e.firma = f.ad; };
    const an = (gun, sa, dk) => { const d = new Date(addDays(TODAY, -gun)); d.setHours(sa, dk, 0, 0); return d.toISOString(); };
    const yaz = (g, x) => { firmaMesaj.push({ id: `FMornek${firmaMesaj.length + 1}`, gorevNo: g.gorevNo, firmaId: A.id, yon: 'firma', tur: 'not', karar: '', metin: '', ad: '', boyut: 0, mime: '', gonderen: x.yon === 'kurum' ? g.isEmriSahibi : A.ad, sicil: '', zaman: '', okundu: x.yon === 'kurum' ? an(0, 8, 5) : '', ...x }); };
    const sec = (f) => gorevler.find((g) => g.isEmriSahibi === ME.ad && !g.ornek && f(g)) || gorevler.find((g) => !g.ornek && f(g)); const ornekler = [];
    const al = (f) => { const g = sec(f); if (g) { g.ornek = 1; ornekler.push(g); firmaVer(g, A); } return g; };
    const o1 = al((g) => g.statu === 'Görev Onayda' && g.tarih <= ago(5)); // firma tamamladı, onay bekliyor
    const hak = (g, no, gonderildi) => { g.hakedisKalem = DEMO_KALEM.ornek(no, g.kategori); if (gonderildi) g.hakedis = HAKEDIS.toplam(g.hakedisKalem); };
    if (o1) { hak(o1, 'a', true); o1.tamamlanma = ago(1); o1.firmaDurum = 'Onay Bekliyor'; o1.firmaGonderim = an(1, 16, 40); yaz(o1, { yon: 'kurum', metin: 'Şubeye mesai saatlerinde gidebilirsiniz. İş bitiminde fotoğraf ekleyin.', zaman: an(4, 10, 15) }); yaz(o1, { metin: 'Arıza giderildi, çalışır durumda teslim edildi.', zaman: an(1, 16, 31), okundu: '' }); yaz(o1, { tur: 'dosya', ad: 'is-bitimi.jpg', mime: 'image/jpeg', zaman: an(1, 16, 34) }); yaz(o1, { tur: 'karar', karar: 'gonderildi', zaman: o1.firmaGonderim }); }
    const o2 = al((g) => g.statu === 'Açık' && g.firma === A.ad && g.tarih <= ago(3)); // düzeltme istendi
    if (o2) { hak(o2, 'b', false); o2.firmaDurum = 'Düzeltme İstendi'; o2.firmaKarar = an(0, 9, 10); yaz(o2, { metin: 'İlk müdahale yapıldı.', zaman: an(2, 15, 5), okundu: an(1, 9, 0) }); yaz(o2, { tur: 'karar', karar: 'gonderildi', zaman: an(2, 15, 6), okundu: an(1, 9, 0) }); yaz(o2, { yon: 'kurum', tur: 'karar', karar: 'duzeltme', metin: 'Sorun aynı gün tekrar etti. Yeniden kontrol edip iş bitimi fotoğrafı ekleyin.', zaman: o2.firmaKarar, okundu: '' }); }
    const o3 = al((g) => g.statu === 'Kapalı' && g.tamamlanma && g.tamamlanma >= ago(120)); // onaylandı
    if (o3) { hak(o3, 'c', true); o3.firmaDurum = 'Onaylandı'; o3.firmaGonderim = `${o3.tamamlanma}T12:20:00.000Z`; o3.firmaKarar = `${o3.tamamlanma}T13:05:00.000Z`; yaz(o3, { metin: 'İş tamamlandı, alan temizlendi.', zaman: `${o3.tamamlanma}T12:10:00.000Z`, okundu: o3.firmaKarar }); yaz(o3, { tur: 'karar', karar: 'gonderildi', zaman: o3.firmaGonderim, okundu: o3.firmaKarar }); yaz(o3, { yon: 'kurum', tur: 'karar', karar: 'onaylandi', metin: 'Elinize sağlık.', zaman: o3.firmaKarar }); }
    const o4 = al((g) => g.statu === 'Açık' && g.firma === A.ad && g.tarih < ago(0)); // yapılacak, kurum notu var
    if (o4) yaz(o4, { yon: 'kurum', metin: 'Giriş için şube müdürüne haber verin. Yedek parça gerekirse önce bu ekrandan yazın.', zaman: an(0, 8, 30), okundu: '' });
    ornekler.forEach((g) => { delete g.ornek; }); gorevler.forEach((g) => { const f = firmalar.find((x) => x.ad === g.firma); if (f) g.firmaId = f.id; });
    const ekler = []; // kayıtlara eklenen notlar ve ek dokümanlar (dosya içerikleri IndexedDB'de)
    const birimFiyatlar = DEMO_KALEM.liste.map((x) => ({ ...x }));
    return { kullanicilar, ekler, sabitKiymet, yangin, menkuller, yetkiTalepleri, notlar, atolyeler, degisiklikler, binalar, subeler, gayrimenkuller, bolumler, projeler, faturalar, talepler, isEmirleri, gorevler, firmalar, birimFiyatlar, firmaMesaj, satinAlma, dask, vergi, tedarikciler, tasinmaz, reklam, lokasyon, beyanlar };
  }

  const D = window.DEMO = { KISI, ADRES };
  let kopya = null;
  D.veri = () => { if (!kopya) { kopya = JSON.parse(JSON.stringify(uret())); if (DB.computed.yangin) kopya.yangin.forEach(DB.computed.yangin); } return kopya; };
  Object.defineProperty(DB, 'DEMO', { get: D.veri, configurable: true });
  DB.ADRESLER.push(['Kule 1', ADRES.kule1], ['Kule 3', ADRES.kule3], ['Eğitim Kampüsü', ADRES.kampus]);
})();
