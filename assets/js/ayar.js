/* =========================================================
   Bağlantı ayarları
   kaynak: 'yerel'   → veriler bu tarayıcıda tutulur (şimdiki kullanım)
           'sunucu'  → veriler kurum sunucusundan okunur ve oraya yazılır; giriş sunucuda doğrulanır
   Sunucuya geçerken başka hiçbir dosyada değişiklik gerekmez. Örnek sunucu bu dosyayı kendi adresiyle kendisi verir.
   Bu dosyaya şifre, anahtar veya bağlantı bilgisi yazılmaz: tarayıcıya giden her dosyayı herkes okuyabilir.
   ========================================================= */
window.AYAR = Object.freeze({
  kaynak: 'yerel',
  sunucu: Object.freeze({
    adres: '/api/v1', // iç portal
    firmaAdres: '/api/firma/v1', // dış firma ekranı
    yenileme: 30, // saniye: başkalarının değişiklikleri bu aralıkla alınır
  }),
});
