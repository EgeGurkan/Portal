/* =========================================================
   Güvenli dosya hazırlığı: firma ekranı ve kurum içi Firma Dönüşleri sekmesi aynı kuralları kullanır
   - Dosyanın uzantısına değil içeriğine bakılır; yalnızca fotoğraf ve PDF kabul edilir.
   - Fotoğraf yeniden çizilip kaydedilir: konum ve cihaz gibi gizli bilgiler silinir, boyut küçülür.
   - Betik, gömülü dosya veya program başlatma komutu içeren PDF geri çevrilir.
   Sunucu aynı denetimi yeniden yapar; buradaki denetim hatayı yüklemeden önce göstermek içindir.
   ========================================================= */
(function () {
  'use strict';
  const MB = 1024 * 1024;
  const D = window.DOSYA = { KABUL: 'image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf,.jpg,.jpeg,.png,.webp,.heic,.pdf', PDF_MAX: 10 * MB, FOTO_MAX: 40 * MB, ADET: 20, METIN: 2000 };
  const bayt = (buf, n) => new Uint8Array(buf, 0, Math.min(n, buf.byteLength));
  const yazi = (u, a, b) => String.fromCharCode(...u.subarray(a, b));
  // İçeriğin ilk baytlarına göre tür; tanınmıyorsa null
  D.tur = (buf) => {
    const u = bayt(buf, 32); if (u.length < 12) return null;
    if (yazi(u, 0, 5) === '%PDF-') return 'application/pdf';
    if (u[0] === 0xff && u[1] === 0xd8 && u[2] === 0xff) return 'image/jpeg';
    if (u[0] === 0x89 && yazi(u, 1, 4) === 'PNG' && u[4] === 0x0d && u[5] === 0x0a) return 'image/png';
    if (yazi(u, 0, 4) === 'RIFF' && yazi(u, 8, 12) === 'WEBP') return 'image/webp';
    if (yazi(u, 4, 8) === 'ftyp' && /^(hei[cxms]|hev[cx]|mif1|msf1)$/.test(yazi(u, 8, 12))) return 'image/heic';
    return null;
  };
  // Klasör yolu, gizli denetim karakterleri ve yazı yönünü çeviren işaretler dosya adından temizlenir; uzantı gerçek türe göre yazılır
  D.adTemizle = (ad, uz) => {
    let s = String(ad || '').normalize('NFC').split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>:"|?*`]/g, ' ').replace(/\s+/g, ' ').replace(/^[.\s]+|[.\s]+$/g, '');
    s = s.replace(/\.[^.]{1,5}$/, '').replace(/[.\s]+$/, '').slice(0, 80) || 'dosya'; return uz ? `${s}.${uz}` : s;
  };
  // Açıldığında çok büyüyen (belleği dolduran) görüntüler açılmadan elenir
  function olcu(buf, tur) {
    const v = new DataView(buf); try {
      if (tur === 'image/png') return v.getUint32(16) * v.getUint32(20);
      if (tur === 'image/jpeg') { let i = 2; while (i < v.byteLength - 9) { if (v.getUint8(i) !== 0xff) { i++; continue; } const m = v.getUint8(i + 1); if (m === 0xff) { i++; continue; } if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return v.getUint16(i + 5) * v.getUint16(i + 7); if (m === 0xd8 || (m >= 0xd0 && m <= 0xd9)) { i += 2; continue; } i += 2 + v.getUint16(i + 2); } }
    } catch (e) { /* ölçü okunamadı: açarken yeniden bakılır */ } return 0;
  }
  const jpeg = (c, q) => new Promise((r) => c.toBlob(r, 'image/jpeg', q));
  async function foto(buf, tur) {
    if (olcu(buf, tur) > 80e6) return null; const bm = await createImageBitmap(new Blob([buf], { type: tur }), { imageOrientation: 'from-image' }).catch(() => null); if (!bm || bm.width * bm.height > 80e6) return null;
    const ciz = (en) => { const o = Math.min(1, en / Math.max(bm.width, bm.height)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bm.width * o)); c.height = Math.max(1, Math.round(bm.height * o)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(bm, 0, 0, c.width, c.height); return c; };
    const b = await jpeg(ciz(1920), 0.85), k = await jpeg(ciz(420), 0.78); if (bm.close) bm.close(); return b && k ? { buf: await b.arrayBuffer(), kucuk: await k.arrayBuffer() } : null;
  }
  D.pdfEtkin = (buf) => { const u = new Uint8Array(buf); const re = /\/(JavaScript|Launch|EmbeddedFiles?|RichMedia|SubmitForm|ImportData)\b/; for (let i = 0; i < u.length; i += 65536) if (re.test(String.fromCharCode.apply(null, u.subarray(i, Math.min(u.length, i + 65536 + 24))))) return true; return false; };
  // → { ad, mime, boyut, buf, kucuk }; uygun değilse kullanıcıya gösterilecek mesajla hata verir
  D.hazirla = async (f) => {
    const ad = D.adTemizle(f.name); if (!f.size) throw new Error(`${ad}: dosya boş`); if (f.size > D.FOTO_MAX) throw new Error(`${ad}: dosya çok büyük (fotoğraf en fazla 40 MB, PDF en fazla 10 MB)`);
    const buf = await f.arrayBuffer(); const tur = D.tur(buf);
    if (tur === 'application/pdf') {
      if (f.size > D.PDF_MAX) throw new Error(`${ad}: PDF en fazla 10 MB olabilir`); if (D.pdfEtkin(buf)) throw new Error(`${ad}: içinde çalışan kod veya gömülü dosya olduğu için kabul edilmedi. PDF’i “Yazdır › PDF olarak kaydet” ile yeniden oluşturup ekleyin.`);
      return { ad: D.adTemizle(f.name, 'pdf'), mime: tur, boyut: buf.byteLength, buf, kucuk: null };
    }
    if (!tur) throw new Error(`${ad}: yalnızca fotoğraf (JPG, PNG, WebP) ve PDF eklenebilir`);
    const r = await foto(buf, tur); if (!r) throw new Error(`${ad}: fotoğraf açılamadı. JPG olarak kaydedip yeniden deneyin.`);
    return { ad: D.adTemizle(f.name, 'jpg'), mime: 'image/jpeg', boyut: r.buf.byteLength, buf: r.buf, kucuk: r.kucuk };
  };
  D.boyut = (n) => (n > MB ? `${(n / MB).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round((n || 0) / 1024))} KB`);
})();