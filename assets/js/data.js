/* =========================================================
   Veri katmanı: kayıtlar, hızlı erişim dizinleri, değişiklik geçmişi ve geri alma
   Kayıtlar bir "kaynak"tan okunur ve ona yazılır: yerel depo (depo.js, bu tarayıcı) veya sunucu (kaynak-sunucu.js).
   Hangisinin kullanılacağı ayar.js dosyasında seçilir; diğer ekranlar bu farkı bilmez.
   Burada örnek veri yoktur; örnek kayıtlar ve sunum görünümleri assets/demo klasöründedir ve tek başına kaldırılabilir.
   ========================================================= */
(function () {
  'use strict';
  const pad = (n) => String(n).padStart(2, '0');
  const TODAY = new Date(); TODAY.setHours(0, 0, 0, 0);
  const Y = TODAY.getFullYear();
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const iso = (d) => d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : '';
  const ago = (n) => iso(addDays(TODAY, -n));
  const ahead = (n) => iso(addDays(TODAY, n));
  const trUpper = (s) => s.toLocaleUpperCase('tr-TR');
  const trTitle = (s) => s.toLocaleLowerCase('tr-TR').replace(/(^|[\s/(-])(\S)/g, (m, a, b) => a + b.toLocaleUpperCase('tr-TR'));

  // Oturumdaki kullanıcı: giriş yapılınca Kullanıcılar tablosundan doldurulur
  const ME = { ad: '', sicil: '', unvan: '', birim: '', ekip: '', kullanici: '', initials: '' };
  const BIRIMLER = ['İnşaat ve Gayrimenkul Yönetimi Bölümü', 'Destek Hizmetleri Bölümü', 'İnsan Kaynakları Bölümü', 'Kurumsal İletişim Bölümü', 'Bilgi Teknolojileri Bölümü', 'Satın Alma Bölümü', 'Bireysel Bankacılık Bölümü'];

  /* ---------------- 81 il ve ilçeler ----------------
     [il, enlem, boylam, ilçeler] — ilçe yalnızca ad ise il merkezine yakın konumlanır,
     [ad, enlem, boylam] ise o koordinat kullanılır. 'Merkez' ilçe ayrı şube oluşturmaz. */
  const IL = [
    ['Adana', 37.00, 35.32, ['Seyhan', 'Çukurova', 'Yüreğir', ['Ceyhan', 37.03, 35.81]]],
    ['Adıyaman', 37.76, 38.28, ['Merkez', ['Kahta', 37.78, 38.62]]],
    ['Afyonkarahisar', 38.76, 30.54, ['Merkez', ['Sandıklı', 38.47, 30.27]]],
    ['Ağrı', 39.72, 43.05, ['Merkez', ['Patnos', 39.23, 42.86], ['Doğubayazıt', 39.55, 44.08]]],
    ['Amasya', 40.65, 35.83, ['Merkez', ['Merzifon', 40.87, 35.46]]],
    ['Ankara', 39.93, 32.86, [['Çankaya', 39.90, 32.86], ['Keçiören', 39.98, 32.86], ['Yenimahalle', 39.97, 32.81], ['Mamak', 39.93, 32.92], ['Etimesgut', 39.95, 32.67], ['Sincan', 39.97, 32.58], ['Altındağ', 39.95, 32.88], ['Pursaklar', 40.04, 32.90], ['Gölbaşı', 39.79, 32.81], ['Polatlı', 39.58, 32.15], ['Çubuk', 40.24, 33.03], ['Kahramankazan', 40.21, 32.68], ['Beypazarı', 40.17, 31.92], ['Elmadağ', 39.92, 33.23], ['Akyurt', 40.13, 33.09], ['Şereflikoçhisar', 38.94, 33.54], ['Haymana', 39.43, 32.50], ['Nallıhan', 40.19, 31.35], ['Ayaş', 40.02, 32.35], ['Kızılcahamam', 40.47, 32.65], ['Bala', 39.55, 33.12], ['Kalecik', 40.10, 33.41], ['Güdül', 40.21, 32.25], ['Çamlıdere', 40.49, 32.47], ['Evren', 39.02, 33.81]]],
    ['Antalya', 36.89, 30.71, ['Muratpaşa', 'Kepez', ['Konyaaltı', 36.87, 30.63], ['Alanya', 36.54, 32.00], ['Manavgat', 36.79, 31.44]]],
    ['Artvin', 41.18, 41.82, ['Merkez', ['Hopa', 41.39, 41.42]]],
    ['Aydın', 37.85, 27.85, ['Efeler', ['Nazilli', 37.91, 28.32], ['Kuşadası', 37.86, 27.26], ['Söke', 37.75, 27.41]]],
    ['Balıkesir', 39.65, 27.88, ['Karesi', 'Altıeylül', ['Edremit', 39.59, 27.02], ['Bandırma', 40.35, 27.98]]],
    ['Bilecik', 40.14, 29.98, ['Merkez', ['Bozüyük', 39.91, 30.05]]],
    ['Bingöl', 38.88, 40.50, ['Merkez']],
    ['Bitlis', 38.40, 42.11, ['Merkez', ['Tatvan', 38.50, 42.28]]],
    ['Bolu', 40.74, 31.61, ['Merkez', ['Gerede', 40.80, 32.20]]],
    ['Burdur', 37.72, 30.29, ['Merkez', ['Bucak', 37.46, 30.60]]],
    ['Bursa', 40.19, 29.06, ['Osmangazi', 'Yıldırım', ['Nilüfer', 40.21, 28.98], ['İnegöl', 40.08, 29.51], ['Gemlik', 40.43, 29.15], ['Mudanya', 40.38, 28.88]]],
    ['Çanakkale', 40.15, 26.41, ['Merkez', ['Biga', 40.23, 27.24]]],
    ['Çankırı', 40.60, 33.62, ['Merkez']],
    ['Çorum', 40.55, 34.95, ['Merkez', ['Sungurlu', 40.17, 34.37]]],
    ['Denizli', 37.78, 29.09, ['Pamukkale', 'Merkezefendi', ['Çivril', 38.30, 29.74]]],
    ['Diyarbakır', 37.91, 40.23, ['Kayapınar', 'Bağlar', 'Yenişehir', ['Ergani', 38.27, 39.76]]],
    ['Edirne', 41.68, 26.56, ['Merkez', ['Keşan', 40.86, 26.63]]],
    ['Elazığ', 38.67, 39.22, ['Merkez', ['Kovancılar', 38.72, 39.86]]],
    ['Erzincan', 39.75, 39.49, ['Merkez']],
    ['Erzurum', 39.90, 41.27, ['Yakutiye', 'Palandöken', 'Aziziye']],
    ['Eskişehir', 39.78, 30.52, ['Odunpazarı', 'Tepebaşı']],
    ['Gaziantep', 37.07, 37.38, ['Şahinbey', 'Şehitkamil', ['Nizip', 37.01, 37.79]]],
    ['Giresun', 40.91, 38.39, ['Merkez', ['Bulancak', 40.94, 38.23]]],
    ['Gümüşhane', 40.46, 39.48, ['Merkez', ['Kelkit', 40.13, 39.44]]],
    ['Hakkari', 37.58, 43.74, ['Merkez', ['Yüksekova', 37.57, 44.28]]],
    ['Hatay', 36.20, 36.16, ['Antakya', 'Defne', ['İskenderun', 36.59, 36.17], ['Dörtyol', 36.84, 36.23]]],
    ['Isparta', 37.76, 30.55, ['Merkez', ['Yalvaç', 38.30, 31.18]]],
    ['Mersin', 36.81, 34.64, ['Yenişehir', 'Toroslar', ['Mezitli', 36.76, 34.52], ['Tarsus', 36.92, 34.89], ['Erdemli', 36.61, 34.31]]],
    ['İstanbul', 41.01, 28.98, [['Fatih', 41.01, 28.95], ['Adalar', 40.87, 29.09], ['Arnavutköy', 41.18, 28.74], ['Ataşehir', 40.99, 29.12], ['Avcılar', 40.98, 28.72], ['Bağcılar', 41.04, 28.86], ['Bahçelievler', 41.00, 28.86], ['Bakırköy', 40.98, 28.87], ['Başakşehir', 41.09, 28.80], ['Bayrampaşa', 41.04, 28.91], ['Beşiktaş', 41.04, 29.01], ['Beykoz', 41.13, 29.10], ['Beylikdüzü', 40.99, 28.64], ['Beyoğlu', 41.04, 28.97], ['Büyükçekmece', 41.02, 28.58], ['Çatalca', 41.14, 28.46], ['Çekmeköy', 41.03, 29.18], ['Esenler', 41.04, 28.88], ['Esenyurt', 41.03, 28.67], ['Eyüpsultan', 41.05, 28.93], ['Gaziosmanpaşa', 41.06, 28.91], ['Güngören', 41.02, 28.87], ['Kadıköy', 40.99, 29.03], ['Kağıthane', 41.08, 28.97], ['Kartal', 40.89, 29.19], ['Küçükçekmece', 41.00, 28.78], ['Maltepe', 40.93, 29.13], ['Pendik', 40.88, 29.25], ['Sancaktepe', 41.00, 29.23], ['Sarıyer', 41.17, 29.05], ['Silivri', 41.07, 28.25], ['Sultanbeyli', 40.96, 29.27], ['Sultangazi', 41.10, 28.87], ['Şile', 41.18, 29.61], ['Şişli', 41.06, 28.99], ['Tuzla', 40.82, 29.30], ['Ümraniye', 41.02, 29.12], ['Üsküdar', 41.02, 29.02], ['Zeytinburnu', 40.99, 28.90]]],
    ['İzmir', 38.42, 27.14, [['Konak', 38.42, 27.13], ['Aliağa', 38.80, 26.97], ['Balçova', 38.39, 27.05], ['Bayındır', 38.22, 27.65], ['Bayraklı', 38.46, 27.16], ['Bergama', 39.12, 27.18], ['Beydağ', 38.08, 28.21], ['Bornova', 38.47, 27.22], ['Buca', 38.39, 27.17], ['Çeşme', 38.32, 26.30], ['Çiğli', 38.49, 27.07], ['Dikili', 39.07, 26.89], ['Foça', 38.67, 26.75], ['Gaziemir', 38.32, 27.13], ['Güzelbahçe', 38.37, 26.89], ['Karabağlar', 38.37, 27.11], ['Karaburun', 38.64, 26.51], ['Karşıyaka', 38.46, 27.11], ['Kemalpaşa', 38.43, 27.42], ['Kınık', 39.09, 27.38], ['Kiraz', 38.23, 28.20], ['Menderes', 38.25, 27.13], ['Menemen', 38.61, 27.07], ['Narlıdere', 38.39, 26.99], ['Ödemiş', 38.23, 27.97], ['Seferihisar', 38.20, 26.84], ['Selçuk', 37.95, 27.37], ['Tire', 38.09, 27.73], ['Torbalı', 38.16, 27.36], ['Urla', 38.32, 26.76]]],
    ['Kars', 40.60, 43.10, ['Merkez']],
    ['Kastamonu', 41.38, 33.78, ['Merkez', ['Tosya', 41.02, 34.04]]],
    ['Kayseri', 38.73, 35.48, ['Melikgazi', 'Kocasinan', ['Talas', 38.69, 35.55]]],
    ['Kırklareli', 41.73, 27.22, ['Merkez', ['Lüleburgaz', 41.40, 27.36]]],
    ['Kırşehir', 39.15, 34.16, ['Merkez']],
    ['Kocaeli', 40.77, 29.92, ['İzmit', ['Gebze', 40.80, 29.43], ['Darıca', 40.77, 29.38], ['Körfez', 40.77, 29.74], ['Gölcük', 40.72, 29.82]]],
    ['Konya', 37.87, 32.48, ['Selçuklu', 'Meram', 'Karatay', ['Ereğli', 37.51, 34.05], ['Akşehir', 38.36, 31.42]]],
    ['Kütahya', 39.42, 29.98, ['Merkez', ['Tavşanlı', 39.54, 29.49]]],
    ['Malatya', 38.35, 38.31, ['Battalgazi', 'Yeşilyurt']],
    ['Manisa', 38.61, 27.43, ['Yunusemre', 'Şehzadeler', ['Akhisar', 38.92, 27.84], ['Turgutlu', 38.50, 27.70], ['Salihli', 38.48, 28.14]]],
    ['Kahramanmaraş', 37.58, 36.94, ['Onikişubat', 'Dulkadiroğlu', ['Elbistan', 38.20, 37.20]]],
    ['Mardin', 37.31, 40.74, ['Artuklu', ['Kızıltepe', 37.19, 40.59], ['Nusaybin', 37.07, 41.21]]],
    ['Muğla', 37.22, 28.36, ['Menteşe', ['Bodrum', 37.04, 27.43], ['Fethiye', 36.62, 29.12], ['Milas', 37.32, 27.78], ['Marmaris', 36.85, 28.27]]],
    ['Muş', 38.74, 41.49, ['Merkez', ['Bulanık', 39.09, 42.27]]],
    ['Nevşehir', 38.62, 34.71, ['Merkez', ['Ürgüp', 38.63, 34.91]]],
    ['Niğde', 37.97, 34.68, ['Merkez', ['Bor', 37.89, 34.56]]],
    ['Ordu', 40.98, 37.88, ['Altınordu', ['Ünye', 41.13, 37.29], ['Fatsa', 41.03, 37.50]]],
    ['Rize', 41.02, 40.52, ['Merkez', ['Çayeli', 41.09, 40.73]]],
    ['Sakarya', 40.69, 30.43, ['Adapazarı', 'Serdivan', 'Erenler', ['Akyazı', 40.68, 30.62]]],
    ['Samsun', 41.29, 36.33, ['İlkadım', 'Atakum', 'Canik', ['Bafra', 41.57, 35.91]]],
    ['Siirt', 37.93, 41.94, ['Merkez', ['Kurtalan', 37.93, 41.70]]],
    ['Sinop', 42.03, 35.15, ['Merkez', ['Boyabat', 41.47, 34.77]]],
    ['Sivas', 39.75, 37.02, ['Merkez', ['Şarkışla', 39.35, 36.41]]],
    ['Tekirdağ', 40.98, 27.51, ['Süleymanpaşa', ['Çorlu', 41.16, 27.80], ['Çerkezköy', 41.28, 28.00], ['Kapaklı', 41.33, 27.97]]],
    ['Tokat', 40.31, 36.55, ['Merkez', ['Erbaa', 40.67, 36.57], ['Turhal', 40.39, 36.08]]],
    ['Trabzon', 41.00, 39.72, ['Ortahisar', ['Akçaabat', 41.02, 39.57], ['Araklı', 40.94, 40.06]]],
    ['Tunceli', 39.11, 39.55, ['Merkez']],
    ['Şanlıurfa', 37.16, 38.79, ['Eyyübiye', 'Haliliye', 'Karaköprü', ['Siverek', 37.75, 39.32], ['Viranşehir', 37.23, 39.76]]],
    ['Uşak', 38.68, 29.41, ['Merkez', ['Banaz', 38.74, 29.75]]],
    ['Van', 38.50, 43.38, ['İpekyolu', 'Tuşba', ['Erciş', 39.03, 43.36]]],
    ['Yozgat', 39.82, 34.81, ['Merkez', ['Sorgun', 39.81, 35.19]]],
    ['Zonguldak', 41.45, 31.79, ['Merkez', ['Ereğli', 41.28, 31.42], ['Çaycuma', 41.43, 32.08]]],
    ['Aksaray', 38.37, 34.03, ['Merkez']],
    ['Bayburt', 40.26, 40.23, ['Merkez']],
    ['Karaman', 37.18, 33.22, ['Merkez']],
    ['Kırıkkale', 39.85, 33.51, ['Merkez', 'Yahşihan']],
    ['Batman', 37.89, 41.13, ['Merkez', ['Kozluk', 38.19, 41.49]]],
    ['Şırnak', 37.52, 42.46, ['Merkez', ['Cizre', 37.33, 42.19], ['Silopi', 37.25, 42.47]]],
    ['Bartın', 41.63, 32.34, ['Merkez']],
    ['Ardahan', 41.11, 42.70, ['Merkez']],
    ['Iğdır', 39.92, 44.04, ['Merkez']],
    ['Yalova', 40.66, 29.27, ['Merkez', ['Çiftlikköy', 40.66, 29.32]]],
    ['Karabük', 41.20, 32.62, ['Merkez', ['Safranbolu', 41.25, 32.69]]],
    ['Kilis', 36.72, 37.12, ['Merkez']],
    ['Osmaniye', 37.07, 36.25, ['Merkez', ['Kadirli', 37.37, 36.10]]],
    ['Düzce', 40.84, 31.16, ['Merkez', ['Akçakoca', 41.09, 31.12]]],
  ];
  // Koordinatı verilmeyen ilçeler il merkezinin yakınına, adından türetilen sabit bir kaymayla yerleştirilir
  const kay = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000 - 0.5; };
  const LOC = IL.map(([ilT, lat, lng, ilceler]) => ({
    il: trUpper(ilT), ilT, lat, lng,
    ilceler: ilceler.map((x) => (typeof x === 'string' ? { ad: x, lat: +(lat + kay(`${ilT}${x}e`) * 0.05).toFixed(4), lng: +(lng + kay(`${ilT}${x}b`) * 0.07).toFixed(4) } : { ad: x[0], lat: x[1], lng: x[2] })),
  }));

  /* ---------------- Sabit listeler ---------------- */
  // Proje türleri (iş yükü katsayıları Performans ekranında: Kapsamlı 2, Kısmi 1, Revizyon 0,5, Bakım-Onarım 0,25, Arge 1, Satın Alma 0,15, Yeni Yer 1)
  const PROJE_TUR = ['Kapsamlı Tadilat', 'Kısmi Tadilat', 'Revizyon', 'Bakım-Onarım', 'Arge', 'Satın Alma', 'Yeni Yer İnceleme / Değerlendirme'];
  // Eski tür adları yeni adlara çevrilir (eski veri dosyaları ve Excel içe aktarma)
  const PROJE_TUR_ESKI = { Tadilat: 'Kapsamlı Tadilat', 'Yeni Yer Değerlendirme': 'Yeni Yer İnceleme / Değerlendirme', 'İnceleme/Değerlendirme': 'Yeni Yer İnceleme / Değerlendirme', 'İnceleme / Değerlendirme': 'Yeni Yer İnceleme / Değerlendirme', 'Yeni Yer İnceleme/Değerlendirme': 'Yeni Yer İnceleme / Değerlendirme' };
  const isTadilat = (t) => /tadilat/i.test(String(t || ''));
  const KATEGORI = { Elektrik: ['Aydınlatma arızası', 'Sigorta atması', 'Priz arızası', 'Jeneratör bakımı', 'UPS alarmı'], 'Mekanik/Klima': ['Klima çalışmıyor', 'Kombi arızası', 'Havalandırma gürültüsü', 'Su kaçağı', 'Kalorifer ısıtmıyor'], İnşaat: ['Tavan sarkması', 'Duvar çatlağı', 'Zemin seramiği kırık', 'Boya badana', 'Çatı akıtıyor'], 'Kilit/Kepenk': ['Kepenk açılmıyor', 'Kapı kilidi arızası', 'Otomatik kapı arızası', 'Kasa kapısı ayarı'], Tesisat: ['WC tıkanıklığı', 'Musluk damlatıyor', 'Rögar taşması', 'Su basıncı düşük'], Tabela: ['Tabela ışığı yanmıyor', 'Totem hasarı', 'Bankamatik tabelası kırık'], Mobilya: ['Banko hasarı', 'Koltuk tamiri', 'Dolap kapağı kırık'] };
  const SA_DURUM = [
    ['Taslak olarak kaydedildi', 'Taslak'], ['Revizyon Bekleniyor', 'Taslak'], ['Onayda bekliyor', 'Onay'], ['Satın Alma Kararı Onayda', 'Onay'], ['İhale Onayı Bekleniyor', 'Onay'],
    ['Teklif Bekleniyor', 'Teklif'], ['Teklif Süresi Sona Erdi', 'Teklif'], ['Satın Almacı Atandı', 'Satın Alma'], ['Doğrudan Alım Yetkisi Onaylandı', 'Satın Alma'],
    ['Sipariş Taslağı Oluşturuldu', 'Sipariş'], ['Sipariş Onaylandı', 'Sipariş'], ['Satın Alma Tamamlandı - Otomatik Sipariş Verildi', 'Tamamlandı'],
    ['Geri çekildi', 'İptal'], ['İptal Edildi', 'İptal'],
  ];
  const SA_PHASE = Object.fromEntries(SA_DURUM);
  const SA_PHASES = ['Taslak', 'Onay', 'Teklif', 'Satın Alma', 'Sipariş', 'Tamamlandı', 'İptal'];
  const KATEGORI_SA = { Mobilya: ['Çalışma koltuğu', 'Toplantı masası', 'Dolap', 'Bekleme koltuğu', 'Banko'], 'Dekorasyon': ['Perde', 'Halı', 'Folyo', 'Duvar kağıdı'], 'Reklam/Tabela': ['Cephe tabelası', 'Totem', 'Yönlendirme levhası'], 'Mekanik': ['Klima iç ünite', 'VRF dış ünite', 'Fan coil'], 'Elektrik': ['LED armatür', 'Aydınlatma otomasyonu', 'UPS'], 'Hizmet': ['Montaj hizmeti', 'Bakım onarım hizmeti', 'Peyzaj hizmeti'], 'Yazılım': ['SketchUp lisansı', 'Adobe lisansı', 'AutoCAD lisansı'], 'Sigorta': ['DASK poliçesi', 'Ortak alan poliçesi'] };
  const BIRIM_OLCU = ['Adet', 'm²', 'Metre', 'Takım', 'Hizmet', 'Lisans'];
  const ROLLER = ['Yönetici', 'Müdür Yardımcısı', 'Birim Müdürü', 'Bölüm Müdürü', 'Personel', 'Şube Personeli'];
  const YONETICI_ROLLER = ROLLER.slice(0, 4);
  const DISIPLINLER = ['Mimar', 'İnşaat Mühendisi', 'Makine/Mekanik Mühendisi', 'Elektrik Mühendisi'];

  /* ---------------- Tercihler (localStorage) ---------------- */
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('ip.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ip.' + k, JSON.stringify(v)); } catch (e) { /* yok say */ } },
    del(k) { try { localStorage.removeItem('ip.' + k); } catch (e) { /* yok say */ } },
    trySet(k, v) { try { localStorage.setItem('ip.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  };


  /* ---------------- Veri kümeleri ---------------- */
  const DS = Object.fromEntries(Object.keys(SEMA.kumeler).map((k) => [k, []]));
  const KEYS = SEMA.anahtar;
  const ARR_FIELDS = SEMA.altlar;
  // Hesaplanan alanlar (ör. yangın 2007 / 2026 sonucu): modüller kendi hesaplayıcısını ekler; yükleme, ekleme ve güncellemede çalışır
  const COMPUTED = {};
  const compute = (ds, r) => { if (COMPUTED[ds] && r) { try { COMPUTED[ds](r); } catch (e) { /* hesap hatası kaydı bozmaz */ } } return r; };
  // Kayıt numaraları, kodlar ve sayı alanları ekranda bağlantı / ölçü olarak da kullanılır: Excel'den gelen dosyada
  // bu alanlara işaretleme (< > " ` ) yazılmışsa temizlenir. Ad, açıklama gibi serbest metinler aynen kalır.
  const YASAK = ['__proto__', 'constructor', 'prototype']; // dosyadan gelen bu adlar alan olarak alınmaz
  const KOD_ALAN = /^(no|id|kod|sicil)$|(No|Id|Kod|Kodu|Sicil)$/;
  const sayiAlan = SEMA.sayiAlanlar();
  function temizle(r, d = 0) {
    if (!r || typeof r !== 'object' || d > 3) return r;
    YASAK.forEach((k) => { if (Object.prototype.hasOwnProperty.call(r, k)) delete r[k]; });
    Object.keys(r).forEach((k) => { const v = r[k]; if (typeof v === 'string') { if ((KOD_ALAN.test(k) || sayiAlan.has(k)) && /[<>"`]/.test(v)) r[k] = v.replace(/[<>"`]/g, ''); } else if (v && typeof v === 'object') temizle(v, d + 1); });
    return r;
  }
  // Excel'den eksik sütunla eklenen kayıtlar: bilinen metin alanları boş, tutar / oran alanları 0 sayılır (ekranda NaN / undefined çıkmaz)
  const SIFIR = new Set(['butce', 'gerceklesen', 'ilerleme', 'm2', 'hakedis', 'tutar', 'kdv', 'toplam', 'prim', 'alan', 'toplamAlan', 'ortakAlan', 'aktifIs', 'ciro']);
  const TAMAMLA = new Set(['projeler', 'gorevler', 'subeler', 'binalar', 'gayrimenkuller', 'satinAlma', 'faturalar', 'talepler', 'isEmirleri', 'dask', 'vergi', 'firmalar', 'tedarikciler', 'bolumler', 'beyanlar']);
  const alanlar = {};
  function tamamla(ds, r) {
    if (!TAMAMLA.has(ds)) return;
    if (!alanlar[ds]) alanlar[ds] = Object.entries(SEMA.kumeler[ds].alanlar).filter(([k, t]) => 'mtzs'.includes(t) && (!['toplam', 'toplamAlan', 'phase', 'tip', 'kategori'].includes(k) || !['satinAlma', 'binalar', 'subeler', 'gayrimenkuller'].includes(ds)));
    alanlar[ds].forEach(([k, t]) => { if (r[k] === undefined || (r[k] === null && SIFIR.has(k))) { if (SIFIR.has(k)) r[k] = 0; else if (t !== 's') r[k] = ''; } });
  }
  function normalize(ds, r) {
    temizle(r); tamamla(ds, r);
    if (ds === 'projeler' && PROJE_TUR_ESKI[r.tur]) r.tur = PROJE_TUR_ESKI[r.tur];
    compute(ds, r);
    (ARR_FIELDS[ds] || []).forEach((f) => { if (!Array.isArray(r[f])) r[f] = []; });
    if (ds === 'satinAlma') { r.phase = SA_PHASE[r.durum] || r.phase || 'Onay'; if (r.toplam === '' || r.toplam == null) r.toplam = r.kalemler.reduce((s, k) => s + (Number(k.tutar) || 0), 0); }
    if (ds === 'subeler') { if (r.aktif == null || r.aktif === '') r.aktif = !r.kapanis; r.tip = r.tip || 'ŞUBE'; }
    if (ds === 'binalar') { if (r.toplamAlan == null || r.toplamAlan === '') r.toplamAlan = r.katlar.reduce((s, k) => s + (Number(k.toplam) || 0), 0); if (r.ortakAlan == null) r.ortakAlan = 0; }
    if (ds === 'gorevler' && typeof r.kontrol === 'string') { try { r.kontrol = r.kontrol ? JSON.parse(r.kontrol) : null; } catch (e) { r.kontrol = null; } if (!r.kontrol) delete r.kontrol; }
    if (ds === 'gayrimenkuller') { r.arsiv = r.arsiv === true || r.kategori === 'Arşiv'; r.kategori = r.kategori || (r.mulkiyet === 'Kiralık' ? 'Kiralık' : 'Mülk'); }
    return r;
  }

  /* ---------------- Kalıcılık ----------------
     Değişen kayıtların numaraları burada toplanır, kısa aralıklarla veri kaynağına yazılır. */
  const DATA_VER = 5;
  if (LS.get('dataVer', 0) !== DATA_VER) { ['added', 'edits', 'recent', 'read', 'snapshot'].forEach(LS.del); LS.set('dataVer', DATA_VER); }
  const KAYNAK = window.KAYNAK || window.DEPO; // sunucu bağlantısı tanımlıysa o, değilse yerel depo
  let meta = null; let saveT = null; const dirty = new Map(); // küme → { hepsi, ids: Map(kayıt no → { yani, alan }) }
  /* ---------------- Hızlı erişim dizinleri ----------------
     get(): kayıt numarasıyla doğrudan erişim. grup(): bir alanın değerine göre kayıtlar (ör. binanın şubeleri). hafiza(): pahalı
     sayımların sonucu. Veri değişince sürüm artar ve ilgili dizin kendiliğinden yenilenir; dönen listeler değiştirilmemelidir. */
  let SURUM = 1; const surum = {}; const NO_DIZ = {}; const ALAN_DIZ = {}; const HAF = new Map(); const BOS = Object.freeze([]);
  const degisti = (ds, yapisal) => { SURUM++; if (ds) surum[ds] = SURUM; if (yapisal) delete NO_DIZ[ds]; };
  function noDizini(ds) { let x = NO_DIZ[ds]; const rows = DS[ds]; if (!x || x.n !== rows.length) { const key = KEYS[ds]; const m = new Map(); for (let i = rows.length - 1; i >= 0; i--) m.set(String(rows[i][key]), rows[i]); x = NO_DIZ[ds] = { n: rows.length, m }; } return x; }
  function grup(ds, alan, deger) {
    let d = ALAN_DIZ[ds]; const v = surum[ds] || 0; if (!d || d.v !== v || d.n !== DS[ds].length) d = ALAN_DIZ[ds] = { v, n: DS[ds].length, m: {} };
    let m = d.m[alan]; if (!m) { m = d.m[alan] = new Map(); DS[ds].forEach((r) => { const k = String(r[alan]); const l = m.get(k); if (l) l.push(r); else m.set(k, [r]); }); }
    return m.get(String(deger)) || BOS;
  }
  function hafiza(ad, fn) { const k = `${ad}|${ME.sicil}`; const x = HAF.get(k); if (x && x.v === SURUM) return x.d; const d = fn(); if (HAF.size > 60) HAF.clear(); HAF.set(k, { v: SURUM, d }); return d; }
  // Veri kümesi başına ayrı kayıt: yalnızca değişen küme yazılır
  // Sekmeler arası eşitleme: bir sekme kaydettiğinde diğerleri aynı kümeleri IndexedDB'den yeniden okur
  const BC = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('isleyis-portal') : null;
  const TAB_ID = Math.random().toString(36).slice(2);
  let lastSave = null;
  function flush() {
    clearTimeout(saveT); if (!dirty.size) return Promise.resolve(); const is = new Map(dirty); dirty.clear(); const ks = [...is.keys()]; const paket = {};
    is.forEach((b, ds) => { paket[ds] = b.hepsi ? { hepsi: DS[ds] } : { kayit: [...b.ids].map(([id, x]) => [id, get(ds, id) || null, x]) }; });
    return KAYNAK.yaz(paket, meta || { kaynak: 'Elle', tarih: new Date().toISOString() })
      .then(() => { lastSave = new Date(); kayitHata = 0; if (BC) BC.postMessage({ from: TAB_ID, type: 'ds', keys: ks }); window.dispatchEvent(new CustomEvent('db:saved', { detail: { keys: ks } })); })
      .catch((e) => {
        // Yazılamayan kayıtlar unutulmaz: artan aralıklarla yeniden denenir, kullanıcı uyarılır
        console.error('Kayıt hatası', e); is.forEach((b, ds) => { if (b.hepsi) isaretle(ds, null); b.ids.forEach((x, id) => { if (!(dirty.get(ds) || { ids: new Map() }).ids.has(id)) isaretle(ds, id, x); }); }); kayitHata++; clearTimeout(saveT); saveT = setTimeout(flush, Math.min(60000, 2000 * 2 ** Math.min(kayitHata, 5)));
        if (kayitHata === 1 && window.UI) UI.toast(KAYNAK.ad === 'yerel' ? 'Değişiklikler bu tarayıcıya kaydedilemedi. Yeniden denenecek; disk alanını kontrol edin ve sekmeyi kapatmayın.' : 'Değişiklikler sunucuya kaydedilemedi. Yeniden denenecek; bağlantınızı kontrol edin ve sekmeyi kapatmayın.', { type: 'error', ms: 9000 });
      });
  }
  let kayitHata = 0;
  // id null: kümenin tamamı yazılır. alan: değişen alanlar (yalnızca onlar güncellenir), yani: geri gelen kaydın önündeki kayıt
  function isaretle(ds, id, { yani, alan } = {}) {
    let b = dirty.get(ds); if (!b) dirty.set(ds, (b = { hepsi: false, ids: new Map() })); if (id == null) { b.hepsi = true; return; }
    const k = String(id); const e = b.ids.get(k); if (!e) b.ids.set(k, { yani, alan: alan ? alan.slice() : undefined }); else { if (yani !== undefined) e.yani = yani; if (!alan) e.alan = undefined; else if (e.alan) alan.forEach((a) => { if (!e.alan.includes(a)) e.alan.push(a); }); }
  }
  function markDirty(ds, id, ek) { degisti(ds); isaretle(ds, id === undefined ? null : id, ek); clearTimeout(saveT); saveT = setTimeout(flush, 400); }
  window.addEventListener('beforeunload', () => { if (dirty.size) flush(); });
  // Kaynaktan gelen kayıtlar nesneler korunarak işlenir: açık kart ve listeler eski kopyayla değil güncel değerle çalışır
  const bekleyen = (k) => (dirty.get(k) || { ids: new Map() }).ids; // burada değişmiş, henüz yazılmamış kayıtlar ezilmez
  const birlestir = (e, r) => { Object.keys(e).forEach((a) => { if (!(a in r)) delete e[a]; }); return Object.assign(e, r); };
  function kumeAl(k, rows) {
    const key = KEYS[k]; const eski = new Map(DS[k].map((r) => [String(r[key]), r])); const bekle = bekleyen(k); DS[k].length = 0;
    rows.forEach((r0) => { const r = normalize(k, r0); const id = String(r[key]); const e = eski.get(id); if (!e) { if (!bekle.has(id)) DS[k].push(r); return; } eski.delete(id); DS[k].push(bekle.has(id) ? e : birlestir(e, r)); });
    bekle.forEach((x, id) => { const e = eski.get(id); if (e) DS[k].unshift(e); });
    degisti(k, true);
  }
  // Dışarıdan gelen değişikliklerin listesi (yeni veri uyarısı bunu kullanır)
  function haberVer(biliniyor) { const gelen = biliniyor ? DS.degisiklikler.filter((h) => !biliniyor.has(h.id)) : []; window.dispatchEvent(new CustomEvent('db:dis', { detail: { kayitlar: gelen, hepsi: gelen.some((h) => h.ds === '_veri') } })); return gelen.length; }
  async function reloadKeys(keys) {
    if (dirty.size) await flush();
    const vals = await KAYNAK.okuKume(keys);
    window.dispatchEvent(new Event('db:disOncesi')); const biliniyor = keys.includes('degisiklikler') ? new Set(DS.degisiklikler.map((h) => h.id)) : null;
    keys.forEach((k) => { if (DS[k] && Array.isArray(vals[k])) kumeAl(k, vals[k]); }); haberVer(biliniyor);
  }
  // Sunucudan gelen değişiklik paketi: { kayitlar: { küme: [kayıt] }, silinen: { küme: [no] }, hepsi: { küme: [bütün kayıtlar] } }
  function disUygula({ kayitlar = {}, silinen = {}, hepsi = {} }) {
    window.dispatchEvent(new Event('db:disOncesi')); const biliniyor = new Set(DS.degisiklikler.map((h) => h.id)); const keys = new Set();
    Object.entries(hepsi).forEach(([k, l]) => { if (DS[k]) { kumeAl(k, l); keys.add(k); } });
    Object.entries(kayitlar).forEach(([k, l]) => {
      if (!DS[k] || !l.length) return; const key = KEYS[k]; const m = new Map(DS[k].map((r) => [String(r[key]), r])); const bekle = bekleyen(k); const yeni = [];
      l.forEach((r0) => { const r = normalize(k, r0); const id = String(r[key]); if (bekle.has(id)) return; const e = m.get(id); if (e) birlestir(e, r); else yeni.push(r); });
      if (yeni.length) { const once = DS[k].splice(0); yeni.concat(once).forEach((r) => DS[k].push(r)); } degisti(k, true); keys.add(k);
    });
    Object.entries(silinen).forEach(([k, l]) => { if (!DS[k] || !l.length) return; const key = KEYS[k]; const s = new Set(l.map(String)); const bekle = bekleyen(k); const kal = DS[k].filter((r) => { const id = String(r[key]); return !s.has(id) || bekle.has(id); }); if (kal.length === DS[k].length) return; DS[k].length = 0; kal.forEach((r) => DS[k].push(r)); degisti(k, true); keys.add(k); });
    if (DS.degisiklikler.length > AUDIT_MAX + 200) DS.degisiklikler.length = AUDIT_MAX;
    const n = haberVer(biliniyor); if (n || Object.keys(hepsi).length || Object.keys(silinen).length) window.dispatchEvent(new CustomEvent('db:external', { detail: { keys: [...keys] } })); return n;
  }
  // Kaçırılmış bir haber var mı: kayıtlı değişiklik geçmişi bellektekiyle karşılaştırılır, yeni olanların tabloları okunur
  async function disKontrol() {
    if (KAYNAK.yenile) return KAYNAK.yenile(); // sunucu yalnızca değişenleri gönderir
    if (dirty.size) await flush(); const l = (await KAYNAK.okuKume(['degisiklikler'])).degisiklikler; if (!Array.isArray(l)) return 0;
    const var0 = new Set(DS.degisiklikler.map((h) => h.id)); const yeni = l.filter((h) => !var0.has(h.id)); if (!yeni.length) return 0;
    const keys = yeni.some((h) => h.ds === '_veri') ? Object.keys(DS) : [...new Set(yeni.map((h) => h.ds).concat('degisiklikler'))].filter((k) => DS[k]);
    await reloadKeys(keys); window.dispatchEvent(new CustomEvent('db:external', { detail: { keys } })); return yeni.length;
  }
  if (BC) BC.onmessage = (e) => { const d = e.data || {}; if (d.from === TAB_ID) return; if (KAYNAK.yenile) { KAYNAK.yenile().catch(() => {}); return; } if (d.type === 'ds' && Array.isArray(d.keys)) reloadKeys(d.keys.filter((k) => DS[k])).then(() => window.dispatchEvent(new CustomEvent('db:external', { detail: { keys: d.keys } }))); if (d.type === 'reload') window.dispatchEvent(new CustomEvent('db:external', { detail: { keys: Object.keys(DS), full: true } })); };
  // localStorage tercihleri (favoriler, ana sayfa düzeni, tema…) başka sekmede değişirse
  window.addEventListener('storage', (e) => { if (e.key && e.key.startsWith('ip.')) window.dispatchEvent(new CustomEvent('ls:external', { detail: { key: e.key.slice(3) } })); });
  const KV = KAYNAK.kv; // dosya içerikleri ve büyük ikili veriler
  async function load() {
    try {
      const o = await KAYNAK.oku(); meta = o.meta || null; const adlar = Object.keys(o.veri).filter((n) => DS[n]);
      adlar.forEach((n) => { DS[n].length = 0; o.veri[n].forEach((r) => DS[n].push(normalize(n, r))); degisti(n, true); });
      window.dispatchEvent(new CustomEvent('db:yuklendi', { detail: { kumeler: adlar } }));
    } catch (e) { console.error('Veriler açılamadı', e); window.dispatchEvent(new CustomEvent('db:acilamadi', { detail: { hata: e } })); }
    return hasData();
  }
  const hasData = () => Object.keys(DS).some((k) => k !== 'degisiklikler' && DS[k].length > 0);
  // Veri kümelerini değiştir (tam veya kısmi geri yükleme)
  async function replaceData(data, info, { full = false } = {}) {
    Object.keys(DS).forEach((k) => { if (full || Array.isArray(data[k])) { DS[k].length = 0; (data[k] || []).forEach((r) => DS[k].push(normalize(k, r))); degisti(k, true); isaretle(k, null); } });
    meta = { ...(info || {}), yuklenme: new Date().toISOString() };
    if (full) ['recent', 'read'].forEach(LS.del);
    undoStack.length = 0;
    const tables = Object.keys(DS).filter((k) => full || Array.isArray(data[k])).filter((k) => !NO_AUDIT.has(k));
    DS.degisiklikler.unshift({ id: `D${Date.now().toString(36)}${IZ}x`, zaman: new Date().toISOString(), ds: '_veri', kayit: (info && info.kaynak) || 'Veri dosyası', alan: full ? 'Tam geri yükleme' : 'Kısmi geri yükleme', eski: '', yeni: `${tables.length} tablo`, kim: ME.ad, sicil: ME.sicil, kaynak: 'Excel' });
    isaretle('degisiklikler', DS.degisiklikler[0].id);
    await flush(); if (full && KAYNAK.eskiyiSil) await KAYNAK.eskiyiSil();
  }
  async function clearData() { Object.keys(DS).forEach((k) => { DS[k].length = 0; degisti(k, true); }); undoStack.length = 0; meta = null; dirty.clear(); await KAYNAK.temizle(); }
  const metaInfo = () => meta;

  function get(ds, id) { const s = String(id); const r = noDizini(ds).m.get(s); if (r && String(r[KEYS[ds]]) !== s) { delete NO_DIZ[ds]; return noDizini(ds).m.get(s); } return r; }

  /* ---------------- Değişiklik geçmişi (audit log) ve geri alma ----------------
     Her alan değişikliği "kim, ne zaman, eski → yeni" olarak degisiklikler kümesine yazılır.
     Aynı eşzamanlı işlem içindeki değişiklikler tek bir geri alma adımıdır (Ctrl+Z / Geri Al). */
  const NO_AUDIT = new Set(['degisiklikler']);
  const AUDIT_MAX = 6000;
  let auditSrc = 'Elle'; let replaying = false; let auditSeq = 0; const IZ = TAB_ID.slice(0, 4); // aynı anda iki sekmede / bilgisayarda yazılan geçmiş kayıtlarının numarası çakışmaz
  const undoStack = []; let group = null;
  const sv = (v) => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));
  const OZETLE = { hakedisKalem: (l) => (window.HAKEDIS && Array.isArray(l) ? HAKEDIS.ozet(l) : sv(l)) }; const gs = (alan, v) => (OZETLE[alan] ? OZETLE[alan](v) : sv(v)).slice(0, 500); // geçmişte uzun listeler yerine okunur özet
  function audit(ds, id, alan, eski, yeni, ham) {
    if (NO_AUDIT.has(ds) || !DS.degisiklikler) return;
    const e = { id: `D${Date.now().toString(36)}${IZ}${(auditSeq++).toString(36)}`, zaman: new Date().toISOString(), ds, kayit: String(id), alan, eski: gs(alan, eski), yeni: gs(alan, yeni), kim: ME.ad, sicil: ME.sicil, kaynak: replaying ? 'Geri Al' : auditSrc };
    // Süreli yetkiyi "değişiklikleri onayıma gelsin" ile alan kişinin değişiklikleri yönetici onayına düşer
    const yt = !replaying && window.YETKI && YETKI.denetimli ? YETKI.denetimli(ds) : null;
    if (yt) { e.onay = 'Bekliyor'; e.ytId = yt; e.ham = JSON.stringify(ham !== undefined ? ham : eski === undefined ? null : eski); }
    DS.degisiklikler.unshift(e); isaretle('degisiklikler', e.id);
    if (DS.degisiklikler.length > AUDIT_MAX + 200) DS.degisiklikler.splice(AUDIT_MAX).forEach((x) => isaretle('degisiklikler', x.id)); // eskiler toplu düşer
  }
  function rec(op) {
    if (replaying || NO_AUDIT.has(op.ds)) return;
    if (!group) { group = { ops: [], t: Date.now() }; undoStack.push(group); if (undoStack.length > 30) undoStack.shift(); queueMicrotask(() => { group = null; }); }
    group.ops.push(op);
  }
  // Uyarı modülüne haber verir (geri almada kaynak 'Geri Al' olur; bekleyen mail güncel değere göre yeniden hesaplanır)
  const duyur = (ds, id, tur, prev) => window.dispatchEvent(new CustomEvent('db:change', { detail: { ds, id: String(id), tur, prev: prev || {}, kaynak: auditSrc } }));
  function update(ds, id, patch) {
    const r = get(ds, id); if (!r) return null; if (!replaying && window.KILIT && KILIT.engel(ds, id)) return null; // başkasının düzenlediği kayıt
    const prev = {}; let changed = false;
    Object.keys(patch).forEach((k) => { if (sv(r[k]) !== sv(patch[k])) { prev[k] = r[k] === undefined ? null : JSON.parse(JSON.stringify(r[k])); audit(ds, id, k, r[k], patch[k]); changed = true; } });
    const noDegisti = KEYS[ds] in patch && String(patch[KEYS[ds]]) !== String(id); Object.assign(r, patch); if (KEYS[ds] in patch) degisti(ds, true); compute(ds, r);
    if (noDegisti) { markDirty(ds, id); markDirty(ds, r[KEYS[ds]]); } else markDirty(ds, id, COMPUTED[ds] ? {} : { alan: Object.keys(patch) });
    if (changed) { rec({ t: 'u', ds, id: String(id), prev }); duyur(ds, id, 'u', prev); }
    return r;
  }
  // Okundu bilgisi gibi izlenmesi gerekmeyen alanlar: değişiklik geçmişine ve geri al listesine girmez
  function sessiz(ds, id, patch) { const r = get(ds, id); if (!r) return null; Object.assign(r, patch); markDirty(ds, id, { alan: Object.keys(patch) }); return r; }
  function add(ds, rec0) { compute(ds, rec0); const dz = noDizini(ds); const id = rec0[KEYS[ds]]; DS[ds].unshift(rec0); dz.m.set(String(id), rec0); dz.n++; markDirty(ds, id); audit(ds, id, '(kayıt)', '', 'Eklendi'); rec({ t: 'a', ds, id: String(id) }); duyur(ds, id, 'a'); return rec0; }
  function remove(ds, id) { if (!replaying && window.KILIT && KILIT.engel(ds, id)) return false; const i = DS[ds].findIndex((r) => String(r[KEYS[ds]]) === String(id)); if (i < 0) return false; const [old] = DS[ds].splice(i, 1); degisti(ds, true); markDirty(ds, id); audit(ds, id, '(kayıt)', 'Mevcut', 'Silindi', old); rec({ t: 'r', ds, id: String(id), rec: old, i }); duyur(ds, id, 'r'); return true; }
  function undo(hedef) {
    // Belirli bir bildirimin "Geri Al" düğmesi yalnızca kendi işlemini geri alır; aradan başka işlem geçtiyse en sondaki alınmaz
    if (hedef) { const i = undoStack.indexOf(hedef); if (i < 0) return null; const kim = new Set(hedef.ops.map((o) => `${o.ds}:${o.id}`)); if (undoStack.slice(i + 1).some((x) => x.ops.some((o) => kim.has(`${o.ds}:${o.id}`)))) return null; }
    const g = hedef ? undoStack.splice(undoStack.indexOf(hedef), 1)[0] : undoStack.pop(); if (!g) return null;
    replaying = true; const haber = [];
    try {
      g.ops.slice().reverse().forEach((op) => {
        if (op.t === 'u') { const r = get(op.ds, op.id); if (r) { Object.keys(op.prev).forEach((k) => audit(op.ds, op.id, k, r[k], op.prev[k])); Object.keys(op.prev).forEach((k) => { if (op.prev[k] === null) delete r[k]; else r[k] = op.prev[k]; }); compute(op.ds, r); degisti(op.ds, true); markDirty(op.ds, op.id, COMPUTED[op.ds] ? {} : { alan: Object.keys(op.prev) }); haber.push([op.ds, op.id, 'u', op.prev]); } }
        if (op.t === 'a') { const i = DS[op.ds].findIndex((r) => String(r[KEYS[op.ds]]) === op.id); if (i >= 0) { DS[op.ds].splice(i, 1); audit(op.ds, op.id, '(kayıt)', 'Eklendi', 'Geri alındı'); degisti(op.ds, true); markDirty(op.ds, op.id); haber.push([op.ds, op.id, 'r']); } }
        if (op.t === 'r') { const yer = Math.min(op.i, DS[op.ds].length); const once = yer > 0 ? DS[op.ds][yer - 1][KEYS[op.ds]] : undefined; DS[op.ds].splice(yer, 0, op.rec); audit(op.ds, op.id, '(kayıt)', 'Silindi', 'Geri getirildi'); degisti(op.ds, true); markDirty(op.ds, op.id, { yani: once }); haber.push([op.ds, op.id, 'a']); }
      });
    } finally { replaying = false; }
    const kay = auditSrc; auditSrc = 'Geri Al'; try { haber.forEach((x) => duyur(...x)); } finally { auditSrc = kay; }
    return g;
  }
  const canUndo = () => undoStack.length > 0; const sonIslem = () => undoStack[undoStack.length - 1] || null;
  const lastUndoAge = () => (undoStack.length ? Date.now() - undoStack[undoStack.length - 1].t : Infinity);
  const withSource = (src, fn) => { const p = auditSrc; auditSrc = src; try { return fn(); } finally { auditSrc = p; } };
  const history = (ds, id) => DS.degisiklikler.filter((h) => h.ds === ds && h.kayit === String(id));
  const saveInfo = () => ({ lastSave, lastBackup: LS.get('lastBackup', null), lastExport: LS.get('lastExport', null) });
  function resetAll() { ['added', 'edits', 'drafts', 'favs', 'recent', 'read', 'prefs', 'vekalet', 'auto', 'snapshot'].forEach(LS.del); return clearData(); }
  // içe aktarma: anahtar varsa günceller, yoksa ekler. skipEmpty: boş hücreler mevcut değeri değiştirmez
  function upsert(ds, rec, { skipEmpty = true } = {}) {
    const key = KEYS[ds]; const id = String(rec[key] == null ? '' : rec[key]).trim(); if (!id) return null;
    const ex = get(ds, id);
    if (ex) {
      const patch = {}; Object.keys(rec).forEach((k) => { if (k !== key && !(skipEmpty && (rec[k] === '' || rec[k] == null))) patch[k] = rec[k]; });
      if (ds === 'satinAlma' && patch.durum) patch.phase = SA_PHASE[patch.durum] || ex.phase;
      if (Object.keys(patch).length) update(ds, id, temizle(patch));
      return 'guncellendi';
    }
    rec[key] = id; add(ds, normalize(ds, rec)); return 'eklendi';
  }
  const snapshotInfo = () => null;
  const maxNo = (arr, key, sep) => arr.reduce((m, r) => Math.max(m, +String(r[key]).split(sep)[1] || 0), 0);
  // Sunucu kullanımında numara sunucudan ayrılır (iki kişi aynı numarayı alamaz), yerelde sıradaki numara verilir
  const siradaki = (ds, yerel) => (KAYNAK.numara && KAYNAK.numara(ds)) || yerel();
  function nextSaNo() { return siradaki('satinAlma', () => `T${Y}-${maxNo(DS.satinAlma, 'talNo', '-') + 1}`); }
  function nextTalepNo() { return siradaki('talepler', () => `BO-${Y}-T${maxNo(DS.talepler, 'talepNo', '-T') + 1}`); }
  function nextIsEmriNo() { return siradaki('isEmirleri', () => `BO-${Y}-E${maxNo(DS.isEmirleri, 'isEmriNo', '-E') + 1}`); }
  function nextGorevNo() { return siradaki('gorevler', () => `BO-${Y}-G${maxNo(DS.gorevler, 'gorevNo', '-G') + 1}`); }
  function nextKalemId() { return siradaki('birimFiyatlar', () => `BF-${maxNo(DS.birimFiyatlar, 'id', '-') + 1}`); }
  function nextFirmaId() { return siradaki('firmalar', () => `FRM-${maxNo(DS.firmalar, 'id', '-') + 1}`); }

  /* ---------------- Kişi listeleri: Kullanıcılar tablosundan gelir ---------------- */
  const kisiler = (f) => { const l = DS.kullanicilar.filter((u) => u.tip !== 'Şube' && u.aktif !== 'Pasif' && f(u)).map((u) => u.ad).filter(Boolean); return [...new Set(l)].sort((a, b) => a.localeCompare(b, 'tr')); };
  const KISI = {
    calisanlar: () => hafiza('kisi-calisan', () => kisiler(() => true)), mimarlar: () => hafiza('kisi-mimar', () => kisiler((u) => u.disiplin === 'Mimar')),
    muhendisler: () => hafiza('kisi-muhendis', () => kisiler((u) => /mühendis/i.test(String(u.disiplin || '')))), yoneticiler: () => hafiza('kisi-yonetici', () => kisiler((u) => YONETICI_ROLLER.includes(u.rol))),
    satinAlmacilar: () => hafiza('kisi-sa', () => { const l = kisiler((u) => /satın ?alma/i.test(`${u.ekip || ''} ${u.unvan || ''}`)); return l.length ? l : [...new Set(DS.satinAlma.map((r) => r.uzman).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr')); }),
  };
  const ADRESLER = []; // satın alma formundaki hazır teslim adresleri: [kısa ad, adres]

  window.DB = { computed: COMPUTED, ...DS, DS, KEYS, ME, ROLLER, YONETICI_ROLLER, DISIPLINLER, KISI, ADRESLER, BIRIMLER, KATEGORI, KATEGORI_SA, BIRIM_OLCU, SA_PHASES, SA_PHASE, PROJE_TUR, PROJE_TUR_ESKI, isTadilat, LOC, IL, TODAY, Y, iso, ago, ahead, addDays, trTitle, trUpper, LS, get, grup, hafiza, tazele: () => degisti(), sonIslem, update, sessiz, add, remove, upsert, normalize, snapshotInfo, resetAll, load, hasData, replaceData, clearData, metaInfo, flush, disKontrol, undo, canUndo, lastUndoAge, withSource, history, saveInfo, KV, kaynak: KAYNAK.ad, disUygula, nextSaNo, nextTalepNo, nextIsEmriNo, nextGorevNo, nextFirmaId, nextKalemId, siradaki };
})();
