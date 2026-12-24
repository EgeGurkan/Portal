/* =========================================================
   DEMO BÖLÜMÜ · Örnek birim fiyat listesi (hazır hakediş kalemleri)
   Kodlar, kalemler ve fiyatlar uydurmadır; yalnızca hakediş tablosunun nasıl çalıştığını göstermek içindir.
   ========================================================= */
(function () {
  'use strict';
  // [kategori, kod ön eki, [[kalem, birim, birim fiyat, yalnızca şu firmaya özel]]]
  const L = [
    ['Elektrik', 'ELK', [['Priz veya anahtar değişimi', 'Adet', 185], ['LED panel armatür montajı (60×60)', 'Adet', 940], ['Sigorta değişimi', 'Adet', 265], ['NYM kablo çekimi (3×2,5)', 'm', 78.5], ['Elektrik panosu bakımı', 'Adet', 2450], ['Topraklama ölçümü ve raporu', 'Adet', 1750], ['Acil aydınlatma armatürü değişimi', 'Adet', 690]]],
    ['Mekanik', 'MEK', [['Klima bakımı (split)', 'Adet', 850], ['Klima gazı dolumu', 'kg', 1280], ['Batarya değişimi', 'Adet', 1150], ['Sifon değişimi', 'Adet', 320], ['PPRC boru döşenmesi (25 mm)', 'm', 142.75], ['Fan coil filtre temizliği', 'Adet', 210], ['Su kaçağı tespiti', 'Adet', 1900]]],
    ['İnşaat', 'INS', [['İç cephe boyası (iki kat)', 'm²', 118], ['Alçıpan bölme duvar', 'm²', 695], ['Seramik kaplama', 'm²', 780], ['Asma tavan taş yünü panel değişimi', 'm²', 410], ['Moloz atılması', 'm³', 1350], ['Şap atılması', 'm²', 265]]],
    ['Kapı ve Kilit', 'KAP', [['Kapı kolu değişimi', 'Adet', 540], ['Silindir kilit değişimi', 'Adet', 780], ['Kapı hidroliği değişimi', 'Adet', 1650], ['Otomatik kapı bakımı', 'Adet', 2900]]],
    ['Tabela', 'TAB', [['Işıklı harf tamiri', 'Adet', 1450], ['LED modül değişimi', 'Adet', 135], ['Cephe tabelası temizliği', 'm²', 95]]],
    ['İşçilik ve Nakliye', 'ISC', [['Usta işçiliği', 'Saat', 620], ['Yardımcı işçilik', 'Saat', 380], ['Mesai dışı acil çağrı', 'Adet', 1800], ['Malzeme nakliyesi', 'Takım', 2250], ['Vinçli platform kirası', 'Gün', 7400]]],
    ['Elektrik', 'ELK-A', [['Jeneratör aylık bakımı (sözleşmeli fiyat)', 'Adet', 3900, 'FRM-1']]],
    ['Mekanik', 'MEK-B', [['Asansör aylık bakımı (sözleşmeli fiyat)', 'Adet', 5200, 'FRM-2']]],
  ];
  const D = window.DEMO_KALEM = { liste: [] }; const gun = new Date(); const bugun = `${gun.getFullYear()}-01-01`;
  L.forEach(([kategori, on, l]) => l.forEach(([ad, birim, birimFiyat, firmaId = ''], i) => D.liste.push({ id: `BF-${D.liste.length + 1}`, kod: `${on}-${String(i + 1).padStart(3, '0')}`, ad, kategori, birim, birimFiyat, firmaId, aktif: 'Aktif', guncelleme: bugun, aciklama: 'Örnek kalem' })));
  // Örnek hakediş satırı: listedeki kaleme adet ve metraj verilir
  D.satir = (no, kod, adet, metraj = '') => { const z = D.liste.find((x) => x.kod === kod); const k = { id: `HKornek${no}`, kalemId: z.id, kod: z.kod, ad: z.ad, birim: z.birim, adet, metraj, birimFiyat: z.birimFiyat }; k.tutar = HAKEDIS.tutar(k); return k; };
  // Görevin kategorisine uygun örnek hakediş: üç hazır kalem ve elle girilmiş bir kalem
  D.ornek = (no, kategori) => { const k = String(kategori || '').toLocaleLowerCase('tr-TR'); const kat = L.map((x) => x[0]).find((x) => k.includes(x.split(' ')[0].toLocaleLowerCase('tr-TR'))) || 'İnşaat'; const l = D.liste.filter((x) => x.kategori === kat && !x.firmaId); const s = (i, z, n, m) => (/^m/.test(z.birim) ? D.satir(`${no}${i}`, z.kod, 1, m) : D.satir(`${no}${i}`, z.kod, n)); return [s(1, l[0], 4, 24.5), s(2, l[2], 2, 8), D.satir(`${no}3`, 'ISC-001', 6), D.elle(`${no}4`, 'Ölçüye göre hazırlanan bağlantı parçası', 'Adet', 2, 640)]; };
  D.elle = (no, ad, birim, adet, birimFiyat) => { const k = { id: `HKornek${no}`, kalemId: '', kod: '', ad, birim, adet, metraj: '', birimFiyat }; k.tutar = HAKEDIS.tutar(k); return k; };

  // Birim fiyat listesi çıkmadan önce oluşturulmuş örnek verilere liste bir kez eklenir. Yüklenmiş gerçek veriye dokunulmaz.
  D.tamamla = async () => {
    if (!window.DEPO || (window.AYAR && AYAR.kaynak === 'sunucu')) return null; try { if (localStorage.getItem('ip.demoKalem')) return null; } catch (e) { return null; }
    const o = await DEPO.oku(); if (!(o.veri.firmalar || []).length) return null; localStorage.setItem('ip.demoKalem', '1'); if ((o.veri.birimFiyatlar || []).length || !o.meta || o.meta.kaynak !== 'Deneme verisi') return null;
    const l = JSON.parse(JSON.stringify(D.liste)); await DEPO.yaz({ birimFiyatlar: { hepsi: l } }, null); return l;
  };
})();
