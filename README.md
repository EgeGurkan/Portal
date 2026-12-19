# İşleyiş Portal

İnşaat, gayrimenkul, talep ve satın alma süreçlerini tek bir modern, mobil uyumlu web arayüzünde toplayan bir yönetim platformu.

- **Canlı Uygulama:** https://egegurkan.github.io/Portal/

> **Boş kabuk:** Bu depo yalnızca uygulamanın kendisini (arayüz ve iş kurallarını) içerir. İçinde hiçbir veri yoktur. Portal ilk açıldığında boştur; veriler kullanıcının kendi Excel dosyasından yüklenir ve yalnızca o kişinin tarayıcısında tutulur.

> **Hassas bilgi içermez:** Depoda gerçek, kişisel, gizli, ticari ya da herhangi bir kuruma ait veri, belge, kaynak kod, parola veya erişim anahtarı **yer almaz**. Uygulama hiçbir sunucuya veri göndermez. Bu proje bağımsız, kişisel bir çalışmadır; herhangi bir kurum veya kuruluşla bağlantılı değildir, onlar tarafından desteklenmez ve resmi bir ürün değildir. Geçen marka ve sistem adları sahiplerine aittir.

## Hızlı Başlangıç

Kurulum, bağımlılık veya derleme adımı gerekmez.

| Yöntem | Nasıl |
| --- | --- |
| **GitHub Pages** | Depo ayarlarında *Pages › Branch: main / root* seçin; site `https://<kullanıcı>.github.io/Portal/` adresinde açılır. |
| **Yerel sunucu** | Klasörde `py -m http.server 5517` çalıştırın, ardından [http://localhost:5517](http://localhost:5517) adresini açın. |
| **Doğrudan dosya** | `index.html` dosyasına çift tıklayın (Excel işlemleri için yerel sunucu önerilir). |

Giriş ekranında herhangi bir kullanıcı adı ve parola ile oturum açılır. Gerçek bir kimlik doğrulama yoktur; kurumsal kullanımda bir kimlik sağlayıcıya bağlanmalıdır.

## Veriler Nasıl Yüklenir?

1. **Ayarlar › Veri Dosyası › Boş Şablon İndir** ile tüm sekmeleri ve sütunları hazır boş Excel dosyasını indirin.
2. Dosyayı doldurun.
3. **Veri Dosyasını Geri Yükle** ile yükleyin. Önizlemede hangi tabloların alınacağını tek tek seçebilirsiniz (kısmi geri yükleme yalnızca seçilen sekmeleri değiştirir).
4. **Veri Dosyasını Yedekle** ile istediğiniz an tüm verinin yedeğini alın.

```
flowchart LR
  A[Boş Şablon] --> B[Excel'i Doldur]
  B --> C[Geri Yükle]
  C --> D[(Tarayıcı Belleği<br>IndexedDB)]
  D --> E[Portal Ekranları]
  E --> F[Yedek Excel İndir]
```

### Excel Dosya Düzeni

- Sekme sırası: `_Bilgi`, `Kullanicilar`, `Notlar`, `Atolyeler`, ardından her modül için önce genel bilgi sekmesi, sonra o modüle ait tablo sekmeleri (ör. `EmlakYonetimi`, `Emlak_Subeler`, `Emlak_SubeReklamlar`, `Kibele_Kalemler`, `Kibele_Tedarikciler`).
- Başlıklar alan kimlikleridir (`snake_case`). Ekrandaki her sütunun Excel'de bir karşılığı vardır; ekranda bir sütun başlığının üzerine gelince alan kimliği görünür.
- Alt tablolar, üst kayda bir anahtar sütunu ve bir `sira` sütunu ile bağlanır.
- Excel okuma ve yazma, ekranı dondurmamak için ayrı bir iş parçacığında (Web Worker) çalışır.

## Modüller

| Modül | İçerik |
| --- | --- |
| **İnşaat Yönetimi** | Projeler, faturalar, raporlar, proje değerlendirme |
| **Emlak Yönetimi** | Bina ve şube kartları, gayrimenkuller, vergi ödemeleri, şube reklamları, DASK, erişilebilirlik |
| **Talep Yönetimi** | Talepler, iş emirleri, görevler, firmalar ve iş yükü, hakediş |
| **Kibele (Satın Alma)** | Form oluşturma sihirbazı, onay akışı, tedarikçiler, kalemler, raporlar |
| **Atölye** | Kendi çalışma tablolarınızı oluşturma, renklendirme, kaydetme ve paylaşma |

## Öne Çıkan Özellikler

- **Firmaya Görev Atama:** Yalnızca iş emri sahibi atama yapabilir. Firmalar "A Firması (Mevcutta 5 İş Yapıyor)" biçiminde, hakedişi girilmemiş iş sayısına göre en boştan en doluya sıralanır ve yeşil, turuncu, kırmızı renklerle gösterilir.
- **Şube Risk Takibi:** 81 il ve şubeli ilçeler için son 7 günün depremleri (Kandilli, EMSC) ve 7 günlük yoğun yağış uyarıları (Open-Meteo). Uyarıdan tek tıkla hasar tespit talebi açılabilir.
- **Otomatik Raporlama:** Herhangi bir liste (o anki filtresiyle) veya bir Atölye çalışması günlük, haftalık ya da aylık `.xlsx` raporuna dönüşür. Rapor tarayıcıda indirilmeye hazır tutulur ve isteğe bağlı olarak e-posta ile gönderilir.
- **Eksik Bilgi Uyarıları:** Disipline göre (mimari, inşaat, mekanik, elektrik) eksik alanlar ilgili sorumluya gösterilir; Müdür Yardımcısı tek tuşla eksikleri sorumlulara bildirebilir.
- **Yönetici Notları:** Süreli notlar, canlı geri sayım ve hatırlatma.
- **Kişiselleştirilebilir Ana Sayfa:** *Ana Sayfayı Düzenle* ile bileşenler sürüklenerek taşınır, sağ alt köşeden boyutlandırılır, kaldırılır ve geri eklenir. Düzen tarayıcıda saklanır; *Ayarlar › Ana Sayfayı Sıfırla* ve *Favorileri Sıfırla* ile varsayılana dönülür.
- **Arama ve Gezinme:** Komut paleti (Ctrl+K), favori menüler, son görüntülenenler, ana sayfaya tablo sabitleme, rehberli tanıtım turu.
- **Görünümler:** Tablo, Kanban panosu, harita; sütun seçimi, toplu işlemler, yazdırma.
- **Tema:** Açık, koyu ve sistem teması; mobilde alt gezinme çubuğu.

## Gizlilik ve Güvenlik

- Tüm veriler yalnızca kullanıcının tarayıcısında (IndexedDB) saklanır; sunucuya yüklenmez.
- Dış bağlantılar yalnızca şunlar içindir: yazı tipi (Google Fonts), harita altlığı (Leaflet, Esri, OpenStreetMap), deprem ve hava durumu verileri (Kandilli, EMSC, Open-Meteo). Bu isteklerde portal verisi gönderilmez.
- E-posta ile rapor gönderimi isteğe bağlıdır ve kullanıcının kendi Google Apps Script hesabı üzerinden çalışır (`apps-script/RaporMail.gs`, kurulum adımları dosyanın başındadır).
- Paylaşım, ortak Excel veri dosyası üzerinden yapılır; canlı bir sunucu yoktur.

## Dosya Yapısı

| Dosya | İçerik |
| --- | --- |
| `index.html` | Giriş noktası |
| `assets/css/app.css` | Tasarım sistemi (açık/koyu tema, duyarlı yerleşim, animasyonlar) |
| `assets/css/glass.css` | Cam görünüm katmanı |
| `assets/js/data.js` | Veri katmanı ve IndexedDB kalıcılığı |
| `assets/js/ui.js` | İkonlar, tablo, grafikler, pencereler, bildirimler, tur |
| `assets/js/pages.js` | Modül ağaçları, liste ve kart ekranları, raporlar, satın alma sihirbazı |
| `assets/js/app.js` | Kabuk, menü, yönlendirme, ana sayfa, ayarlar, otomasyonlar |
| `assets/js/afet.js` | Deprem ve hava durumu takibi |
| `assets/js/rapor.js` | Zamanlanmış Excel raporları |
| `assets/js/excel.js`, `excel-worker.js` | Çok sekmeli Excel içe ve dışa aktarma |
| `assets/js/kurallar.js` | Eksik bilgi kuralları ve yönetici notları |
| `assets/js/atolye.js` | Atölye çalışma alanı |
| `assets/vendor/xlsx.full.min.js` | SheetJS Community Edition 0.20.3 (Apache 2.0) |
| `apps-script/RaporMail.gs` | İsteğe bağlı e-posta servisi |

## Teknoloji

Saf HTML, CSS ve JavaScript. Çerçeve, paket yöneticisi veya derleme adımı yoktur; her statik barındırma hizmetinde çalışır.

## Lisans

Tüm hakları saklıdır. Kullanım koşulları için [LICENSE](LICENSE) dosyasına bakın. Yazılım "olduğu gibi" sunulur; hiçbir garanti verilmez ve kullanımdan doğan sonuçlardan geliştirici sorumlu tutulamaz.

Üçüncü taraf bileşen: [SheetJS Community Edition](https://sheetjs.com) Apache License 2.0 ile lisanslıdır.
