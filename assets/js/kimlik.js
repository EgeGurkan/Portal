/* =========================================================
   Kimlik: oturumu kimin doğrulayacağı
   Sıra: sunucu (kaynak-sunucu.js) → demo bölümü (assets/demo) → yerel kullanım
   Sağlayıcı arayüzü
     not()                               giriş ekranındaki açıklama
     giris({ kullanici, sifre, kod })    → { sicil } veya { kodGerekli: true }; hatada anlaşılır bir mesajla durur
     sifirla(kullanici)                  şifre sıfırlama isteği
     cikis()                             oturumu kapatır
     acik()                              açık oturum varsa { sicil }, yoksa null
   ========================================================= */
(function () {
  'use strict';
  const esit = (a, b) => !!a && UI.norm(String(a)) === b;
  const yerel = {
    ad: 'yerel',
    not: () => (DB.kullanicilar.length ? 'Yerel kullanım: şifre doğrulanmaz, veriler yalnızca bu tarayıcıdadır. Kurum sunucusu bağlanınca giriş orada doğrulanır.' : 'Kullanıcı listesi henüz yüklenmedi. İlk kurulum için herhangi bir adla girin ve veri dosyanızı yükleyin.'),
    giris: async ({ kullanici }) => {
      if (!DB.kullanicilar.length) return { sicil: '' }; // ilk kurulum
      const k = UI.norm(String(kullanici).trim()); const u = DB.kullanicilar.find((x) => esit(x.sicil, k) || esit(x.kullanici, k) || esit(x.eposta, k) || esit(APP.kullaniciAdi(x.ad), k));
      if (!u) throw new Error('Kullanıcı bulunamadı. Kullanıcı adınızı veya sicil numaranızı kontrol edin.');
      if (u.aktif === 'Pasif') throw new Error('Bu kullanıcı pasif. Yöneticinize başvurun.');
      return { sicil: String(u.sicil) };
    },
    sifirla: async () => { throw new Error('Yerel kullanımda şifre yoktur. Şifre sıfırlama, kurum sunucusu bağlanınca çalışır.'); },
    cikis: async () => {},
    acik: async () => null,
  };
  window.KIMLIK = { get s() { return (window.KAYNAK && window.KAYNAK.kimlik) || (window.DEMO && window.DEMO.kimlik) || yerel; } };
})();
