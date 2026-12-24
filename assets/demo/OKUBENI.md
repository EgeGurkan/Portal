# Demo bölümü

Portalın sunum için kullanılan her şeyi bu klasördedir. Klasör silindiğinde portalın geri kalanı aynı şekilde çalışır.

| Dosya | İçeriği |
|---|---|
| `demo-veri.js` | Örnek kayıtlar (kişi, firma ve tesis adları kurgusaldır) |
| `demo-kalem.js` | Örnek birim fiyat listesi ve örnek hakediş satırları (fiyatlar uydurmadır) |
| `demo-gorunum.js` | Hızlı görünümler (Çalışan, Yönetici, Talep Sahibi, Firma), kullanıcı değiştirme, "Deneme Verisi Oluştur" düğmesi, şifresiz sunum girişi |
| `demo-firma.js` | Firma ekranını bu tarayıcıdaki örnek kayıtlarla çalıştıran sunum kaynağı |

## Kaldırmak için

```
python araclar/demo-kaldir.py            # ne yapılacağını gösterir, hiçbir şeyi değiştirmez
python araclar/demo-kaldir.py --uygula   # kaldırır
```

Komut bu klasörü siler ve `index.html`, `firma.html`, `sw.js` dosyalarındaki `DEMO` işaretleri arasını çıkarır. Elle yapmak isterseniz aynı iki adım yeterlidir.

## Kaldırınca ne olur?
- Hızlı görünümler, kullanıcı değiştirme ve "Deneme Verisi Oluştur" düğmesi görünmez.
- Kullanıcılar tablosu doluysa girişte listedeki bir kullanıcı adı veya sicil istenir. Şifre yine doğrulanmaz; gerçek doğrulama sunucu bağlanınca başlar.
- Hiç veri yoksa ilk giriş kurulum yöneticisi olarak açılır, veri dosyası yüklenince gerçek kullanıcıyla giriş istenir.
- Firma ekranı, sunucu bağlanana kadar "kapalı" yazısını gösterir.
- Tarayıcılarda daha önce oluşturulmuş örnek kayıtlar silinmez. Onları Ayarlar › Tüm veriyi ve tercihleri sil ile temizleyin.