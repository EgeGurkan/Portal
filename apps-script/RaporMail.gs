/**
 * İşleyiş Portal · Otomatik raporlama e-posta servisi (Google Apps Script)
 *
 * Kurulum
 * 1. https://script.google.com adresinde yeni bir proje açın ve bu dosyanın içeriğini yapıştırın.
 * 2. (Zorunlu) Proje Ayarları › Komut dosyası özellikleri: RAPOR_TOKEN = uzun rastgele bir değer.
 *    Aynı değeri portaldaki Otomatik Raporlama › E-posta servisi › Güvenlik anahtarı alanına girin.
 * 3. Dağıt › Yeni dağıtım › Web uygulaması: "Yürütme: Ben", "Erişim: Herkes" › Dağıt.
 *    İlk dağıtımda Gmail ile e-posta gönderme izni istenir.
 * 4. Verilen https://script.google.com/macros/s/…/exec adresini portala girin.
 *
 * Güvenlik: RAPOR_TOKEN tanımlı değilse servis hiçbir isteği kabul etmez (adresi bilen herkesin e-posta göndermesini önler).
 * İsterseniz IZINLI_ALAN_ADLARI ile yalnızca belirli alan adlarına gönderime izin verin.
 * Aynı servis portaldaki kayıt kilitlerini de tüm kullanıcılar arasında paylaştırır (Ayarlar › Kayıt kilitleri).
 * Gmail hesapları günde yaklaşık 100 alıcıya (Workspace hesaplarında daha fazla) gönderebilir.
 */
var IZINLI_ALAN_ADLARI = []; // örn. ['ornek.com.tr']; boş bırakılırsa tüm alan adlarına izin verilir
var EN_FAZLA_ALICI = 20;

function doPost(e) {
  try {
    var b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var token = PropertiesService.getScriptProperties().getProperty('RAPOR_TOKEN');
    if (!token) return out_({ ok: false, error: 'RAPOR_TOKEN tanımlı değil: Apps Script › Proje Ayarları › Komut dosyası özellikleri bölümüne RAPOR_TOKEN ekleyin ve aynı anahtarı portalda Ayarlar › E-posta servisi alanına yazın' });
    if (!esit_(String(b.token || ''), token)) return out_({ ok: false, error: 'yetkisiz istek (güvenlik anahtarı hatalı)' });
    if (b.action === 'ping') return out_({ ok: true });
    if (b.action === 'kilit') return out_(kilit_(b)); // kayıt kilidi ve düzenleme sırası

    var to = String(b.to || '').split(/[,;\s]+/).filter(function (x) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x); });
    var izinli = IZINLI_ALAN_ADLARI.map(function (d) { return String(d).toLowerCase(); });
    if (izinli.length) to = to.filter(function (x) { return izinli.indexOf(x.split('@')[1].toLowerCase()) >= 0; });
    to = to.filter(function (x, i) { return to.indexOf(x) === i; });
    to = to.slice(0, EN_FAZLA_ALICI);
    if (!to.length) return out_({ ok: false, error: 'geçerli alıcı yok' });

    var opts = { name: 'İşleyiş Portal Raporlama' };
    if (b.b64) {
      if (String(b.b64).length > 28 * 1024 * 1024) return out_({ ok: false, error: 'ek dosya çok büyük (en fazla 20 MB)' });
      var mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'; // yalnızca Excel eki gönderilir
      opts.attachments = [Utilities.newBlob(Utilities.base64Decode(String(b.b64)), mime, String(b.filename || 'rapor.xlsx'))];
    }
    if (b.html) opts.htmlBody = String(b.html); // renkli tablo içeren mailler (haftalık tadilat programı)
    MailApp.sendEmail(to.join(','), String(b.subject || 'İşleyiş Portal raporu').slice(0, 250), String(b.body || ''), opts);
    return out_({ ok: true, sent: to.length, kalanKota: MailApp.getRemainingDailyQuota() });
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  }
}

// Sabit süreli karşılaştırma: anahtar tahmin edilmesin
function esit_(a, b) { if (a.length !== b.length) return false; var d = 0; for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

function doGet() { return out_({ ok: true, service: 'isleyis-portal-rapor-mail' }); }

/* ---------------- Kayıt kilidi ve düzenleme sırası (portal › Ayarlar › Kayıt kilitleri) ----------------
   Durum küçük bir JSON olarak betik önbelleğinde tutulur; LockService eşzamanlı istekleri sıraya koyar.
   Adım mantığı portaldaki assets/js/kilit.js › adim ile aynıdır. */
var KILIT_BAYAT = 150000, KILIT_REZ = 180000;
function kilit_(b) {
  var lock = LockService.getScriptLock(); lock.waitLock(8000);
  try {
    var cache = CacheService.getScriptCache();
    var S = null; try { S = JSON.parse(cache.get('kilit') || 'null'); } catch (e) { S = null; }
    var r = kilitAdim_(S, String(b.op || 'nabiz'), b.a || {}, Date.now());
    cache.put('kilit', JSON.stringify(r.S), 21600);
    return { ok: true, S: r.S, sonuc: r.sonuc };
  } finally { lock.releaseLock(); }
}
function kilitAdim_(S, op, a, now) {
  if (!S || !S.l) S = { l: {}, q: {} };
  var rez = Math.max(60000, Math.min(1800000, Number(a && a.rezMs) || KILIT_REZ));
  function promote(k) { var q = S.q[k] || []; delete S.l[k]; var nx = q.shift(); if (!q.length) delete S.q[k]; if (nx) S.l[k] = { tab: nx.tab, sicil: nx.sicil, ad: nx.ad, et: nx.et || '', since: now, ts: now, rez: true, until: now + rez }; }
  Object.keys(S.q).forEach(function (k) { S.q[k] = S.q[k].filter(function (x) { return now - x.ts < KILIT_BAYAT; }); if (!S.q[k].length) delete S.q[k]; });
  Object.keys(S.l).forEach(function (k) { var c = S.l[k]; if (c.rez ? c.until < now : now - c.ts > KILIT_BAYAT) promote(k); });
  Object.keys(S.q).forEach(function (k) { if (!S.l[k]) promote(k); });
  var m = a.me || {}, k = a.key, sonuc = { ok: true };
  // Kayıt anahtarı yalnızca güvenli karakterler; önbellek sınırı aşılmasın diye kilit / sıra sayısı sınırlı
  if (k != null && !/^\w+:[\w:.\-\u00C0-\u017F]{1,120}$/.test(String(k))) return { S: S, sonuc: { ok: false, error: 'geçersiz anahtar' } };
  if ((op === 'al' || op === 'sira') && Object.keys(S.l).length + Object.keys(S.q).length > 400) return { S: S, sonuc: { ok: false, error: 'kilit sınırı doldu' } };
  function qOut(kk) { if (S.q[kk]) { S.q[kk] = S.q[kk].filter(function (x) { return x.tab !== m.tab; }); if (!S.q[kk].length) delete S.q[kk]; } }
  if (op === 'al') {
    var c = S.l[k];
    if (!c || c.tab === m.tab) { S.l[k] = { tab: m.tab, sicil: m.sicil, ad: m.ad, et: a.et || '', since: c && c.tab === m.tab && !c.rez ? c.since : now, ts: now, rez: false }; qOut(k); }
    else sonuc = { ok: false };
  } else if (op === 'sira') {
    var q = S.q[k] || (S.q[k] = []); if (!q.some(function (x) { return x.tab === m.tab; })) q.push({ tab: m.tab, sicil: m.sicil, ad: m.ad, et: a.et || '', ts: now, at: now });
    if (!S.l[k]) promote(k);
  } else if (op === 'cik') { qOut(k); if (S.l[k] && S.l[k].rez && S.l[k].tab === m.tab) promote(k); }
  else if (op === 'birak') { if (S.l[k] && S.l[k].tab === m.tab) promote(k); }
  else if (op === 'hepsi') { Object.keys(S.q).forEach(qOut); Object.keys(S.l).forEach(function (kk) { if (S.l[kk] && S.l[kk].tab === m.tab) promote(kk); }); }
  else if (op === 'nabiz') { Object.keys(S.l).forEach(function (kk) { var x = S.l[kk]; if (x.tab === m.tab && !x.rez) x.ts = now; }); Object.keys(S.q).forEach(function (kk) { S.q[kk].forEach(function (x) { if (x.tab === m.tab) x.ts = now; }); }); }
  return { S: S, sonuc: sonuc };
}

function out_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
