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

```mermaid
flowchart LR
  A[Boş Şablon] --> B[Excel'i Doldur]
  B --> C[Geri Yükle]
  C --> D[(Tarayıcı Belleği<br>IndexedDB)]
  D --> E[Portal Ekranları]
  E --> F[Yedek Excel İndir]
```

### Excel Dosya Düzeni

- Sekme sırası: `_Bilgi`, `Kullanicilar`, `Notlar`, `Atolyeler`, `Degisiklikler` (değişiklik geçmişi), ardından her modül için önce genel bilgi sekmesi, sonra o modüle ait tablo sekmeleri (ör. `EmlakYonetimi`, `Emlak_Subeler`, `Emlak_SubeReklamlar`, `Kibele_Kalemler`, `Kibele_Tedarikciler`).
- Başlıklar alan kimlikleridir (`snake_case`). Ekrandaki her sütunun Excel'de bir karşılığı vardır; ekranda bir sütun başlığının üzerine gelince alan kimliği görünür.
- Alt tablolar, üst kayda bir anahtar sütunu ve bir `sira` sütunu ile bağlanır.
- Excel okuma ve yazma, ekranı dondurmamak için ayrı bir iş parçacığında (Web Worker) çalışır; veri dosyası, liste dışa aktarımı, Atölye ve zamanlanmış raporlar aynı katmanı kullanır.
- Geri yüklemeden önce önizleme gösterilir: sekme başına eklenecek / güncellenecek / silinecek kayıt sayısı, değişecek hücre örnekleri (eski → yeni) ve satır bazlı doğrulama uyarıları (bozuk tarih, sayı olmayan değer, boş veya yinelenen anahtar, eşleşmeyen alt kayıt, tanınmayan sütun).

## Modüller

| Modül | İçerik |
| --- | --- |
| **İnşaat Yönetimi** | Projeler, faturalar, raporlar |
| **Emlak Yönetimi** | Bina ve şube kartları, gayrimenkuller, ihtiyaç fazlası, vergi ödemeleri, ilan ve reklam beyannameleri, şube reklamları, DASK, raporlar, erişilebilirlik |
| **Talep Yönetimi** | **Talepler:** Hizmet Binası Talepleri, Açık / Kapalı-İptal Taleplerim, Tüm Hizmet Binası / Açık / Kapalı-İptal Talepler · **İş Emirleri:** Açık / Kapalı-İptal İş Emirlerim (görev ataması bekleyenler görünümüyle), Yönlendirdiğim İş Emirlerim, Tüm Açık / Kapalı-İptal İş Emirleri · **Görevler:** Aksiyon Bekleyen / Açık / Kapalı-İptal Görevlerim, Faturalanmış Görevler, Aksiyon Bekleyen / Açık / Kapalı-İptal Görevler · **Tanımlar ve Raporlar:** Firmalar ve İş Yükü, Talep ve Süre Analizi |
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
- **Tema ve Mobil:** Açık, koyu ve sistem teması; mobilde alt gezinme çubuğu, sola kaydırınca kapanan menü ve her ekranda portal simgesi.

### Veri Yönetimi ve Hızlı İşlem

- **Portal Asistanı:** Sağ alttaki sohbet penceresine doğal Türkçe soru yazılır (“Ataşehir/İstanbul şubesi çalışma ruhsatı var mı?”, “2026-0624 metrekaresi kaç?”, ardından “peki bütçesi?”). Soru, kayıt kimliği ve alan kimliğiyle eşleştirilir; cevapta Kayıt ID ve Alan ID gösterilir, karta tek tıkla gidilir. Harici servis veya yapay zekâ kullanmaz, tamamen tarayıcıda çalışır.
- **Kayıtlı Görünümler:** Liste ekranlarında hazır sekmeler (Geciken İşler, Son 30 Gün, Eksik Verisi Olan, Disiplin Eksiklerim, Sorumluluğumdakiler) ve kullanıcının adlandırıp kaydettiği filtre kombinasyonları.
- **Filtreli veya Tüm Veri Dışa Aktarımı:** Excel'e aktarırken “mevcut filtrelenmiş görünüm” ya da “tüm veri” seçilir.
- **Doğrulamalı İçe Aktarım:** Önizlemede satır bazlı hatalar ve değişecek hücreler (eski → yeni) renk kodlarıyla gösterilir.

### Takip, Uyarı ve Hesap Verebilirlik

- **Eksik Veri ve Risk Radarı:** Üst çubukta eksik veri ve kritik gecikme sayaçları; tıklayınca kayıt türüne ve disipline göre döküm açılır, seçilen satır listesi süzülmüş olarak gelir.
- **Değişiklik Geçmişi:** Her düzenleme “kim, ne zaman, eski değer → yeni değer” olarak kaydedilir; kartlardaki *Geçmiş* düğmesiyle görülür ve Excel yedeğine dahildir.
- **Son Tarihler:** Görev hedefleri, vergi ve fatura vadeleri, DASK bitişleri için görsel geri sayım (Son 3 Gün, Gecikti); geciken işler listenin başında; listeyi e-posta / mesaj formatında özet metin olarak kopyalama.
- **Sabitlenmiş Yönetici Notları:** Şube, bina, gayrimenkul, proje ve görev kartlarında en güncel not üstte sabit, öncekiler kronolojik arşivde.

### Kullanıcı Deneyimi ve Veri Güvenliği

- **Geri Al:** Kayıt ve içe aktarım sonrası 9 saniyelik *Geri Al* bildirimi ve Ctrl+Z. Değişiklikler anında tarayıcıya kaydedilir; üst çubukta son kayıt, son yedek ve son dışa aktarma zamanı görünür.
- **Sütun ve Yoğunluk:** Sütun gizleme ve Rahat / Normal / Kompakt satır yüksekliği.
- **İş Özeti Yazdır:** Özet metrikler, kritik uyarılar ve listelerden seçilen kayıtlar A4 yazdırılabilir tek sayfada.

### Operasyonel Akış ve Karar Destek

- **Vade ve Yenileme Takvimi:** DASK, emlak vergisi, proje etap / hedef bitiş / geçici kabul, görev hedefi, fatura vadesi ve yönetici notu son tarihleri tek zaman çizelgesinde; 30 / 60 / 90 gün ve süresi geçmiş filtreleri.
- **Bütçe → Taahhüt → Gerçekleşen:** Satın alma sihirbazında isteğe bağlı *İlgili Proje / Şube Kodu*; proje kartında üçlü grafik ve erken bütçe aşımı uyarısı.
- **Karşılaştırma Modu:** Listede 2–4 kayıt seçilip yan yana karşılaştırılır (şubelerde m², kira/m², erişilebilirlik skoru, deprem ivmesi, açık talep sayısı); en iyi ve en zayıf değerler renklenir.
- **Brifingi Kopyala:** Kartın özet bilgilerini, eksik veri uyarılarını, açık işlerini ve notlarını e-posta / Teams mesajına hazır metin olarak panoya kopyalar.
- **Görev Kapanış Kontrol Listesi:** Görev onaylanırken veya hakediş girilirken kategoriye göre zorunlu maddeler ve fotoğraf / doküman bağlantısı.
- **Kural Ayarları:** Yönetici rolleri eksik veri kurallarını düzenler (uyarı metni, sorumlu disiplin, ek koşul), pasife alır, varsayılana döndürür ve yeni kural ekler.
- **Hızlı Görünümler (sunum):** Kullanıcı menüsünden tek tıkla Çalışan / Yönetici / Talep Sahibi / Firma görünümü.
- **Fatura Eşleştirme:** Gelen faturanın açıklamasındaki Kibele talep (T2026-…) veya sipariş (S2026-…) numarasıyla form bulunur, formdaki proje numarasıyla projeye bağlanır. Faturaya talep, sipariş ve proje numarası yazılır, borç kaydı projenin şube / bölümüne ayarlanır, fatura projenin sorumlusuna yönlendirilir ve sorumlunun bağlı olduğu müdür yardımcısı eklenir. Açılışta ve veri yüklendikten sonra otomatik çalışır; listede *Kibele ile Eşleştir* ve *Eşleşme Bekliyor* görünümü vardır.
- **Otomasyonlar:** Her kural tek başına çalıştırılabilir ve sonuç ekranı tek tıkla açılır; *Şimdi Çalıştır* yalnızca açık kuralları çalıştırır. Yöneticiler hazır otomasyonları da yeni otomasyon penceresinin aynısıyla düzenler: adı, açıklaması, gün ayarı (DASK, vergi), çalışma mantığı (portalın hazır kuralı veya kendi koşulu), kayıt türü + koşul ve eylem (say veya kişiye not gönder). Yeni otomasyon da aynı alanlarla eklenir.
- **Proje Zaman Çizelgesi (Gantt):** Proje Tarihleri ekranı (ve Tüm / Devam Eden / Aksiyon Bekleyen Projeler › Zaman görünümü) projeleri ve iş aşamalarını ortak bir gün ekseninde gösterir: proje çubuğu başlangıçtan hedef bitişe, elmas hizmete başlama, alt satırlarda zaman çizelgesi kayıtları (tarih → bitiş). Çubuklar sürükle-bırak ile gün gün kaydırılır, kenarlarından uzatılıp kısaltılır; proje çubuğu taşınınca işleri de taşınır. Klavyede ← → bir gün taşır, Shift ile bitişi değiştirir. Mimara göre filtre, Tümü / 4 / 8 / 16 hafta görünümü, bugün çizgisi ve gecikme etiketi vardır. Proje kartı › Zaman Çizelgesi sekmesinde aynı görünüm tek proje için açılır.
- **Sıvı cam teması:** Yan yana (görünüm, sekme, durum çipi) ve alt alta (menü) seçimlerde vurgu yaylı bir hareketle yeni seçime kayar, hareket ederken esner ve berrak cama dönüşür. Düğmeler yaylı geri bildirim verir.
- **Menü ağacı:** Menünün üstündeki “İşleyiş Portal” başlığına tıklamak veya Alt+M (Ayarlar › Kısayollar'dan değiştirilebilir) tüm açık modülleri ve grupları kapatır.

### Firma Ekranı ve Firma Dönüşleri

- **Firma tarafı (`firma.html`):** Firma yalnızca kendisine atanmış görevleri görür; hakedişini kalem kalem girer, not, fotoğraf ve PDF ekler, işi tamamlayınca onaya gönderir. Kararı (onaylandı / düzeltme istendi) ve açıklamasını aynı ekranda görür. Telefon için tasarlanmıştır, açık ve koyu görünümü vardır.
- **Kurum tarafı:** Görev kartındaki *Firma Dönüşleri* sekmesinde yazışma ve dosyalar incelenir; *Görevi Onayla* veya *Düzeltme İste* ile karar verilir. Bekleyenler *Görevler › Firma Onayı Bekleyenler* listesinde ve bildirimlerdedir.
- **Hakediş tablosu:** Firma, görevin içindeki Excel benzeri tabloya hazır kalem (birim fiyat listesinden, yalnızca adet ve metraj girilir) veya elle kalem (bütün sütunlar) ekler. Tutar = adet × metraj × birim fiyat, metraj boşsa 1; toplam KDV hariçtir. Ok tuşları, Enter ve Tab ile gezilir, Excel'den kopyalanan satırlar yapıştırılır, yazılanlar kendiliğinden kaydedilir. Onaya gönderilince kilitlenir. Kurum aynı satırları görev kartının *Hakediş* sekmesinde görür, düzenler ve Excel'e aktarır; onaylanan toplam görevin hakediş tutarı olur.
- **Birim Fiyat Listesi:** *Talep Yönetimi › Tanımlar ve Raporlar* altında hazır kalemler yönetilir; elinizdeki fiyat listesi Excel'den yüklenebilir. Bir kalem tek firmaya özel tanımlanırsa yalnızca o firma görür. Fiyat değişikliği gönderilmiş ve onaylanmış hakedişleri etkilemez.
- **Firmaya gösterilmeyenler:** Kurumun hakediş tutarı alanı, başka firmaların fiyatları, değerlendirme, personel adları, yorumlar, ekler ve iç notlar, kontrol listesi, başka firmalar ve görevler. Görev başka firmaya yönlendirilince önceki firmanın erişimi kesilir, yeni firma önceki yazışmayı ve hakediş kalemlerini görmez.
- **Dosya güvenliği:** Yalnızca fotoğraf ve PDF kabul edilir; tür uzantıya göre değil içeriğe göre belirlenir. Fotoğraf yeniden kaydedilir, konum bilgisi silinir. Çalışan kod içeren PDF kabul edilmez.
- **Önemli:** Bu depodaki sürümde firma ekranı bir sunumdur; giriş doğrulanmaz ve kayıtlar tarayıcıdadır. Dış firmaların kullanımı için yetkinin sunucuda denetlendiği kurulum gerekir (`assets/js/ayar.js` › `kaynak: 'sunucu'`).

### Talep Sahipleri (Şube Kullanıcıları)

- Şube çalışanları (Yetkili, 2. Müdür, Müdür Yardımcısı, Müdür) yalnızca **Yeni Ürün** veya **Bakım / Onarım / Arıza** talebi açar ve kendi taleplerini izler; diğer modüller bu kullanıcılara kapalıdır.
- Çalışan kendi sayılarını görür; amir olanlar **Benim / Ekibim / Tümü** kapsamını seçer (ekip: kendisine bağlı personel). Aynı kapsam üst çubuktaki eksik veri ve gecikme sayaçlarında genel müdürlük kullanıcıları için de geçerlidir.

### E-posta Uyarıları

- Statüsü değişen kayıtlar ilgili kişilere, onay sırası gelen kayıtlar işlemi yapacak kişiye bildirilir; aynı kişiye tek mail gider, kısa sürede geri alınan değişiklik mail üretmez.
- E-posta servisi tanımlıysa otomatik gönderilir, değilse mailler *Diğer › E-posta Uyarıları* sayfasında hazır bekler. Bekleyenlere hatırlatma aynı sayfadan gönderilir.

### Yetkiler ve Kullanıcı Yönetimi

- **Kişiye Göre Yetki:** Gayrimenkul bilgileri, bina ve şube kartları, projeler ve zaman çizelgesi, fatura girişi, satın alma formu, iş emri ve görev işlemleri ayrı yetki alanlarıdır. Örneğin mimarlar gayrimenkul bilgilerini düzenleyemez (gayrimenkul ekibi düzenler).
- **Yetki İste:** Yetkisi olmayan kişi kilitli ekranda *Yetki İste* düğmesine basar; yetkinin süresini seçer (1 gün – 3 ay, belirli bir tarihe kadar veya süresiz). Talep yöneticinin bildirimlerine düşer. Yönetici izin verirken süreyi değiştirebilir ve kişinin değişikliklerinin onayına gelip gelmeyeceğini seçer. Onaylanınca ekran hemen düzenlenebilir olur, süre dolunca yetki kendiliğinden kapanır, kişiye sonuç bildirimi gelir.
- **Yetki İptali:** Yönetici, *Kullanıcılar ve Yetkiler › Yetki Talepleri › Sonuçlanan Talepler* listesinden verdiği yetkiyi *Yetkiyi İptal Et* ile hemen kapatır; kişiye bildirim gider.
- **Tedarikçi ve Firma Ekleme:** *Yeni Tedarikçi Ekleme* ve *Yeni Firma Ekleme* ayrı yetki alanlarıdır. Mimarlarda varsayılan olarak kapalıdır; düğmeye basınca *Yetki İste* çıkar. Mimarlar fatura girişi yapamaz ve bu yetkiyi isteyemez.
- **Değişiklik Onayları:** Onaya tabi yetkiyle yapılan değişiklikler hemen uygulanır ama *Kullanıcılar ve Yetkiler › Değişiklik Onayları* sekmesine düşer. Yönetici tek tek veya kişi bazında topluca onaylar; reddedilen değişiklik eski değerine döner.
- **Kullanıcılar ve Yetkiler Ekranı:** Yalnızca yöneticilere açıktır (menü altı ve Ayarlar). Kişi eklenir, düzenlenir, çıkarılır; her kişinin yetkileri tek tıkla açılıp kapatılır. Kişiye özel ayar yoksa rol, ekip ve disiplinden gelen varsayılan yetkiler geçerlidir.

### Proje Zaman Çizelgesi ve Tadilat Programı

- **Zaman Çizelgesi:** Proje kartında “şap atılacak” gibi kayıtlar tarihleriyle girilir. Proje numarasıyla eşleşen Kibele talepleri listelenir; tarihi girildiğinde çizelgede yerini alır.
- **Tadilat Programı Oluştur:** Hizmete başlamadan önceki son hafta sonu otomatik planlanır: Cuma mobilya, reklam, folyo, perde · Cumartesi elektrik, mekanik, kiralık kasa · Pazar BT ve inşaat ekibi · Pazar akşamı temizlik. Gün adları ve tarihleri değiştirilir, etaplı işler için özel tarihli gün eklenir, işler başka güne taşınır (fare veya dokunmatikle sürükle-bırak ya da seçim kutusu) ya da kaldırılır; düzen proje için hatırlanır.
- **Tadilat Maili:** BT, yöneticiler, mekanik, elektrik ve inşaat grupları, sipariş verilen firmalar ve inşaat firması alıcı olarak eklenir. Metin kurumsal altlığa göre hazırlanır: hizmete başlangıç tarihi, iş türü ve kapsamı; Şube, Elektrik, Mekanik, BT, Bankamatik, DHB, Reklam, Mobilya, Folyo, Perde, Kasa ve Yüklenici maddeleri tarihleriyle; İGYB Saha / Mimari / Elektrik / Mekanik / İnşaat ve yüklenici iletişim bilgileri; proje dosyası eki notu. Kopyalanabilir, e-posta uygulamasında açılabilir veya tanımlı e-posta servisiyle gönderilebilir.
- **Haftalık Tadilat Programı:** Her Pazartesi 12:30'da (gün, saat ve saklanacak hafta sayısı ayarlanabilir) proje listesinin görüntüsü alınır ve bir önceki haftayla karşılaştırılır. Etap veya hizmete başlama tarihi yeni girilenler sarı, değişenler turuncu işaretlenir; sınır tarihinden sonra hizmete başlayacaklar da listelenir. Renkli tablolu mail otomatik hazırlanır, yetkisi olanlar gönderir. Eski görüntüler otomatik silinir.
- **Hatırlatma:** Hizmete başlamaya 2 hafta ve 1 hafta kala “Tadilat programı mailini ilettiniz mi?” bildirimi gelir. *İlettim* hatırlatmayı bitirir; *Hayır* derseniz 1 hafta kala yeniden sorulur.

### Performans ve İş Yükü (yöneticiler)

- Çalışan başına aktif / toplam proje, tadilat sayısı, m², türe göre yük dağılımı, yük puanı ve kapasite doluluğu. Yük puanı = Tür katsayısı × m² çarpanı × Rol katsayısı; katsayılar ayarlanabilir. Varsayılan tür katsayıları: Kapsamlı Tadilat 2, Kısmi Tadilat 1, Revizyon 0,5, Bakım-Onarım 0,25, Arge 1, Satın Alma 0,15, Yeni Yer İnceleme / Değerlendirme 1. Eski “Tadilat” kayıtları Kapsamlı Tadilat; “Yeni Yer Değerlendirme” ve “İnceleme/Değerlendirme” kayıtları Yeni Yer İnceleme / Değerlendirme olarak açılır.
- **Yangın sonuç etiketleri:** Her yangın kaydında 2007 Sonucu ve 2026 Sonucu (Uygun / Uygun Değil / Veri Bekleniyor) alanları tutulur; kayıt değişince yeniden hesaplanır. Atölye, Excel, filtreler ve asistan bu alanları kullanır.
- **Asistan toplu sorular:** “Kaç kapsamlı tadilat projesi var?”, “2026 yönetmeliğine uygun olmayan şubeler kaç?”, “İstanbul'daki açık talepler kaç tane?”, “geciken görevler kaç” gibi sorular sayılır; koşullar, dağılım ve ilk kayıtlar bağlantılarıyla gösterilir.
- Yükler her hafta kaydedilir; önceki haftaya göre artış / azalış ve son 12 haftanın grafiği gösterilir. Kişiye tıklayınca projeleri açılır; Excel'e aktarılabilir.

### Depo Menkulleri

- Diğer › Otomatik Raporlama altında. TUTOM, ATOM ve Kule depolarındaki menkuller numaralarıyla listelenir; eklenir, düzenlenir, kaldırılır, Excel'e aktarılır.
- **Gönderme:** Seçilen menkuller herhangi bir şubenin Sabit Kıymetler raporuna veya başka depoya gönderilir. Şube kartının Sabit Kıymetler sekmesinden ve Sabit Kıymetler listesinden seçilenler başka şubeye ya da depoya aktarılır. Adedin bir kısmı gönderilebilir; maliyet ve birikmiş amortisman adede göre paylaşılır. İşlem tek adımda geri alınır, değişiklik geçmişine yazılır.
- **Fatura içeriği:** Faturaya menkul satırları girilir (elle veya eşleşen satın alma formundan) ve istenenler şubeye ya da depoya gönderilir; hangi adedin nereye gittiği faturada görünür.
- Seçilenler e-posta listesine toplanır; kaydedilecek şube seçilince destek hizmetlerine menkullerin şube demirbaş kayıtlarına aktarılmasını rica eden resmi mail hazırlanır (kopyala, e-posta uygulaması, servisle gönder).

### Menüden Ana Sayfaya Sabitleme

- Menüdeki bir sayfa ana sayfanın üzerine veya “Ana Sayfa” bağlantısına sürüklenir. Hızlı bırakılırsa en alta eklenir; 3 saniyeden uzun sürüklenirse ekleneceği yer önizleme olarak gösterilir. Dokunmatikte yarım saniye basılı tutup sürüklenir.

### Oturum

- Varsayılan 60 dakika işlem yapılmazsa sesli uyarı çıkar ve sekme yanıp söner; 1 dakika içinde uzatılmazsa taslaklar kaydedilip oturum kapanır. Yarım kalan kart düzenlemeleri geri yüklenebilir. Sekme kapatılıp bu süre içinde açılırsa otomatik giriş yapılır. Süre Ayarlar'dan değiştirilir veya kapatılır.

### Kayıt Kilidi ve Düzenleme Sırası

- Bir kaydı (şube, bina, proje kartı, fatura, firma, menkul, kişi, yangın envanteri, tadilat programı) *Düzenle* ile açan kişi kaydı kilitler; aynı anda başka biri düzenlemek isterse kimin düzenlediğini görür, salt okunur devam edebilir veya **Sıraya Gir** diyebilir.
- Kayıt boşaldığında (kaydet, vazgeç, pencere veya sekme kapatma) sıradaki kişiye bildirim gelir ve kayıt varsayılan olarak 3 dakika boyunca onun için ayrılır (süre yöneticilerce *Ayarlar › Yönetici Varsayılan Ayarları* bölümünden değiştirilebilir); açmazsa sıradakine geçer. Sağ alttaki *Sırada n kayıt* düğmesinden beklenen kayıtlar görülür ve sıradan çıkılabilir.
- **Yönetici Varsayılan Ayarları:** Yalnızca yöneticiler *Ayarlar* ekranından kilit rezerv süresini ve Tadilat Programı, Haftalık Tadilat Programı, Depo Menkulleri ve Otomatik Raporlama maillerinin varsayılan alıcı adreslerini düzenleyebilir.
- Varsayılan olarak aynı tarayıcıdaki sekmeler arasında çalışır; **Ayarlar › Kayıt kilitleri** bölümünden e-posta servisi (`RaporMail.gs`) üzerinden tüm kullanıcılar arasında paylaşılacak biçimde açılabilir.

### Şube Kartı: Planlar, Sabit Kıymetler, Yangın Yönetmeliği

- **Planlar:** Kat planları, tahliye planları ve erişilebilirlik planları PDF olarak yüklenir ve tarayıcıda görüntülenir.
- **Sabit Kıymetler:** Şubenin demirbaş raporu (kategori, adet, maliyet, net defter değeri) ve Excel çıktısı.
- **Yangın Yönetmeliği:** Envanter girilir; 2007 ve 2026 yönetmeliklerine göre 8 kriter grubunda Uygun / Uygun Değil, eksik sayısı, Md.141 muafiyeti ve madde dayanaklı sebepler otomatik hesaplanır. “Yangın Değerlendirme” Excel dosyası aynı başlıklarla içe aktarılabilir (başlık satırı otomatik bulunur).
- **Şube kullanıcıları** menüdeki Şube Bilgileri bölümünden kendi şubelerinin sabit kıymetlerini, reklam bilgilerini ve planlarını görür.

### Şube Fotoğrafları

- Şube kartında fotoğraf sekmesi: sürükle bırak veya telefonda kamera, bölümlere göre süzme, kapak seçimi, büyük görünüm. Fotoğraflar küçültülerek kullanıcının tarayıcısında saklanır.

### Excel ve Raporlar

- **Kibele Kalem Listesi:** Satın alma sihirbazında ve form kartında kalemler Excel'e aktarılır, Excel'den yüklenir (satır bazlı uyarılar ve önizlemeyle; mevcut kalemlerin yerine veya sonuna).
- **Rapor Karşılaştırma:** Aynı zamanlamadan üretilen raporlar otomatik tanınır; yeni raporun yanında öncekine göre eklenen, çıkan ve değişen kayıt sayısı görünür, *Öncekiyle Karşılaştır* hücre bazında farkları açar ve Excel'e aktarır.
- **Yeni Fatura Girişi:** Fatura açıklamasında Kibele numarası varsa kayıt anında forma, projeye, borç birimine ve sorumluya eşleşir.
- **Fatura Onay Akışı:** Sorumlu mimar / mühendis ilk verileri girer, kontrol eder ve gönderir (varsayılan: Muhasebe Birimi) → muhasebe son kontrolleri yapıp müdür yardımcısına gönderir → müdür yardımcısı onaylar ve fatura ödemeler servisine gider. Her adımda gönderilecek yer seçilebilir, istenirse herhangi bir kişiye notla gönderilir. Bekleyen faturalar herkesin *Aksiyon Bekleyen Faturalarım* listesinde; müdür yardımcıları ayrıca *Onayımı Bekleyen Faturalar* listesini görür.
- **Ekler ve Notlar:** Proje, şube, bina, gayrimenkul, görev, satın alma formu, fatura, talep ve diğer tüm kayıtlara not ve ek doküman eklenir (dosya başına 15 MB; dosyalar tarayıcıda saklanır, Excel yedeğine yalnızca liste girer). Notu ekleyen kişi ve yöneticiler notu silmeden düzenler; düzenleyen, tarih ve önceki metin notun altındaki tarihçede görünür. Görev yorumları ve yönetici notları da aynı şekilde düzenlenir.

### Asistan Komutları

- “*Ad Soyad*’a şu notu ilet: etap tarihlerini yarına kadar girin” (yöneticiler; son tarih ve öncelik cümleden okunur)
- “Bu hafta yüksek yağış alacak şubeler hangileri?”
- “Bana şu otomasyonu kur: ilk sütunda şube kodu, ikinci sütunda çalışma ruhsatı” (Atölye'de sütunlar alan kimlikleriyle kurulur, bağlı kayıtlar otomatik eşleşir)
- “X şubesi” denirse şube kartı, “X binası” denirse bina kartı kullanılır; şube ile bina arasında tekrar sorulmaz.

### Kişiselleştirme

- **Klavye Kısayolları:** Ayarlar'da mevcut kısayollar değiştirilebilir, kaldırılabilir; herhangi bir sayfaya yeni kısayol eklenebilir.
- **Ana Sayfa Kartları:** Her kart (özet kartları dahil) üzerine gelince taşınır, boyutlandırılır ve kaldırılır; büyüyen kartın yanındakiler otomatik alt satıra geçer.
- **Portal Asistanı:** Örnek sorular kişinin aktif işlerinden üretilir; düğmenin üzerinde 2 sn beklemek pencereyi açar, sayfaya çift tıklamak kapatır.

### Teknik

- **Çevrimdışı Çalışma (PWA):** `manifest.webmanifest` ve `sw.js` ile uygulama kurulabilir; internet kesildiğinde arayüz önbellekten açılır, veriler zaten tarayıcıdadır.
- **Sekmeler Arası Eşitleme ve Yeni Veri Uyarısı:** Portal birden fazla sekmede açıksa bir sekmede kaydedilen veri diğerlerine arka planda alınır; veriler birbirini ezmez. Açık sayfa 5, 15, 30 veya 60 dakikada bir (Ayarlar › Görünüm) kontrol edilir; o sayfayı ilgilendiren yeni veri varsa Yenile düğmeli bir uyarı çıkar. Yenilerken arama, filtre ve sayfa numarası korunur. Veriler tarayıcıda saklandığı için başka bilgisayarlardaki girişler ortak bir sunucu bağlanmadan görülemez.
- **IndexedDB Depolama:** Veri kümeleri ve hazır rapor dosyaları IndexedDB'de tutulur; localStorage yalnızca küçük tercihler için kullanılır.

## Gizlilik ve Güvenlik

- Tüm veriler yalnızca kullanıcının tarayıcısında (IndexedDB) saklanır; sunucuya yüklenmez.
- Dış bağlantılar yalnızca harita karoları (Esri, OpenStreetMap HOT) ile deprem ve hava durumu verileri (Kandilli, AFAD, EMSC, USGS, Open-Meteo) içindir; hava durumu için şubelerin bulunduğu il ve ilçe koordinatları sorulur. Yazı tipleri ve kitaplıklar siteyle birlikte gelir, dışarıdan betik yüklenmez.
- İçerik güvenlik kuralı (CSP) satır içi ve yabancı betikleri engeller; sayfa başka bir sitenin çerçevesi içinde açılmaz.
- Bu sürümde giriş doğrulanmaz ve yetkiler yalnızca arayüzde uygulanır. Gerçek yetki denetimi, portal kurum sunucusuna bağlandığında sunucuda yapılır.
- E-posta ile rapor gönderimi isteğe bağlıdır ve kullanıcının kendi Google Apps Script hesabı üzerinden çalışır (`apps-script/RaporMail.gs`, kurulum adımları dosyanın başındadır).
- Paylaşım, ortak Excel veri dosyası üzerinden yapılır; canlı bir sunucu yoktur.

## Dosya Yapısı

| Dosya | İçerik |
| --- | --- |
| `index.html` | Giriş noktası |
| `assets/css/app.css` | Tasarım sistemi (açık/koyu tema, duyarlı yerleşim, animasyonlar) |
| `assets/css/glass.css` | Cam görünüm katmanı |
| `firma.html`, `assets/firma/` | Dış firma ekranı (kurum içi portaldan bağımsız) |
| `assets/js/firma-donus.js`, `dosya.js` | Firma dönüşlerinin kurum tarafı, güvenli dosya hazırlığı |
| `assets/js/hakedis.js`, `assets/css/hakedis.css` | Hakediş tablosu: firma ekranı ve kurum tarafı ortak kullanır |
| `assets/js/hakedis-kurum.js` | Görev kartındaki Hakediş sekmesi ve birim fiyat listesi |
| `assets/demo/` | Örnek veri ve hızlı görünümler; tek başına kaldırılabilir ([OKUBENI](assets/demo/OKUBENI.md)) |
| `araclar/demo-kaldir.py` | Demo bölümünü kaldıran komut |
| `assets/js/ayar.js` | Veri kaynağı seçimi: yerel veya sunucu |
| `assets/js/sema.js` | Veri kümeleri ve alanlar |
| `assets/js/data.js` | Veri katmanı: kayıtlar, dizinler, değişiklik geçmişi, geri alma |
| `assets/js/depo.js` | Yerel depo (IndexedDB, parçalı kayıt) |
| `assets/js/kaynak-sunucu.js` | Sunucu kaynağı (yalnızca sunucu bağlıyken) |
| `assets/js/kimlik.js` | Girişi kimin doğrulayacağı |
| `assets/js/ui.js` | İkonlar, tablo, grafikler, pencereler, bildirimler, tur |
| `assets/js/pages.js` | Modül ağaçları, liste ve kart ekranları, raporlar, satın alma sihirbazı |
| `assets/js/app.js` | Kabuk, menü, yönlendirme, ana sayfa, ayarlar, otomasyonlar |
| `assets/js/afet.js` | Deprem ve hava durumu takibi |
| `assets/js/rapor.js` | Zamanlanmış Excel raporları |
| `assets/js/tadilat.js` | Haftalık tadilat programı (görüntü, karşılaştırma, mail) |
| `assets/js/menkul.js` | Depo menkulleri, şube / depo gönderimleri, fatura içeriği ve destek hizmetleri maili |
| `assets/js/perf.js` | Performans ve iş yükü (yöneticiler) |
| `assets/js/yangin.js` | Yangın yönetmeliği değerlendirme motoru ve şube paneli |
| `assets/js/excel.js`, `excel-worker.js` | Çok sekmeli Excel içe ve dışa aktarma |
| `assets/js/kurallar.js` | Eksik bilgi kuralları ve yönetici notları |
| `assets/js/atolye.js` | Atölye çalışma alanı |
| `assets/js/uyari.js` | E-posta uyarıları (statü değişikliği, bekleyen onay, hatırlatma) |
| `assets/js/arkaplan.js` | Hareketli arka plan (portalda topoğrafya; girişte ve istenirse ana sayfada mimari çizim) |
| `assets/js/oturum.js` | Oturum sonu uyarısı ve taslak koruma |
| `assets/js/ses.js` | Düğme, menü ve yazma sesleri (Ayarlar › Görünüm'den açılıp kapanır, varsayılan ses gücü %25) |
| `assets/js/yenile.js` | Açık sayfada yeni veri uyarısı |
| `assets/js/giris.js` | Giriş ekranı (animasyonlu şantiye sahnesi) |
| `assets/js/hareket.js`, `assets/css/hareket.css` | Dar menü önizlemesi, düğme ve pencere hareketleri, cam tema eklentileri |
| `assets/js/asistan.js` | Portal Asistanı (kayıt ve alan eşleştirmeli sohbet, komutlar) |
| `assets/js/yetki.js` | Kişiye göre yetkiler, yetki talepleri, kullanıcı yönetimi |
| `assets/js/kilit.js` | Kayıt kilidi ve düzenleme sırası (eşzamanlı düzenleme koruması) |
| `manifest.webmanifest`, `sw.js`, `assets/icon*` | Çevrimdışı çalışma (PWA) ve uygulama simgeleri |
| `assets/vendor/`, `assets/fonts/` | SheetJS, Leaflet, Inter ve Lexend ([lisanslar](assets/vendor/LISANSLAR.md)) |
| `apps-script/RaporMail.gs` | İsteğe bağlı e-posta ve kayıt kilidi servisi |

## Teknoloji

Saf HTML, CSS ve JavaScript. Çerçeve, paket yöneticisi veya derleme adımı yoktur; her statik barındırma hizmetinde çalışır.

## Lisans

Tüm hakları saklıdır. Kullanım koşulları için [LICENSE](LICENSE) dosyasına bakın. Yazılım "olduğu gibi" sunulur; hiçbir garanti verilmez ve kullanımdan doğan sonuçlardan geliştirici sorumlu tutulamaz.

Üçüncü taraf bileşenler ve lisansları: [assets/vendor/LISANSLAR.md](assets/vendor/LISANSLAR.md).
