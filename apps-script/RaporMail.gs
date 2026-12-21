/**
 * İşleyiş Portal · Otomatik raporlama e-posta servisi (Google Apps Script)
 *
 * Kurulum
 * 1. https://script.google.com adresinde yeni bir proje açın ve bu dosyanın içeriğini yapıştırın.
 * 2. (Önerilir) Proje Ayarları › Komut dosyası özellikleri: RAPOR_TOKEN = uzun rastgele bir değer.
 *    Aynı değeri portaldaki Otomatik Raporlama › E-posta servisi › Güvenlik anahtarı alanına girin.
 * 3. Dağıt › Yeni dağıtım › Web uygulaması: "Yürütme: Ben", "Erişim: Herkes" › Dağıt.
 *    İlk dağıtımda Gmail ile e-posta gönderme izni istenir.
 * 4. Verilen https://script.google.com/macros/s/…/exec adresini portala girin.
 *
 * Güvenlik: Adresi bilen herkes istek gönderebileceği için RAPOR_TOKEN tanımlayın.
 * İsterseniz IZINLI_ALAN_ADLARI ile yalnızca belirli alan adlarına gönderime izin verin.
 * Gmail hesapları günde yaklaşık 100 alıcıya (Workspace hesaplarında daha fazla) gönderebilir.
 */
var IZINLI_ALAN_ADLARI = []; // örn. ['ornek.com.tr']; boş bırakılırsa tüm alan adlarına izin verilir
var EN_FAZLA_ALICI = 20;

function doPost(e) {
  try {
    var b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var token = PropertiesService.getScriptProperties().getProperty('RAPOR_TOKEN');
    if (token && b.token !== token) return out_({ ok: false, error: 'yetkisiz istek (güvenlik anahtarı hatalı)' });
    if (b.action === 'ping') return out_({ ok: true });

    var to = String(b.to || '').split(/[,;\s]+/).filter(function (x) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x); });
    if (IZINLI_ALAN_ADLARI.length) to = to.filter(function (x) { return IZINLI_ALAN_ADLARI.indexOf(x.split('@')[1].toLowerCase()) >= 0; });
    to = to.slice(0, EN_FAZLA_ALICI);
    if (!to.length) return out_({ ok: false, error: 'geçerli alıcı yok' });

    var opts = { name: 'İşleyiş Portal Raporlama' };
    if (b.b64) {
      var mime = b.mime || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      opts.attachments = [Utilities.newBlob(Utilities.base64Decode(String(b.b64)), mime, String(b.filename || 'rapor.xlsx'))];
    }
    if (b.html) opts.htmlBody = String(b.html); // renkli tablo içeren mailler (haftalık tadilat programı)
    MailApp.sendEmail(to.join(','), String(b.subject || 'İşleyiş Portal raporu').slice(0, 250), String(b.body || ''), opts);
    return out_({ ok: true, sent: to.length, kalanKota: MailApp.getRemainingDailyQuota() });
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  }
}

function doGet() { return out_({ ok: true, service: 'isleyis-portal-rapor-mail' }); }

function out_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
