/* =========================================================
   Arayüz sesleri (dosya gerektirmez, tarayıcıda üretilir)
   - Düğme sesi: düğme, sekme ve anahtarlara basınca kısa, tok bir "tık"; menüde fareyle veya klavyeyle başlıktan başlığa
     geçerken aynı sesin daha hafifi. Varsayılan açık.
   - Yazma sesi: yazı alanlarında çok kısık tuş sesi. Varsayılan kapalı.
   Tarayıcı kuralı: sayfa açıldıktan sonra ilk tıklama veya tuşa kadar ses çalınamaz.
   ========================================================= */
(function () {
  'use strict';
  const LS = DB.LS; const S = window.SES = { sayac: { bas: 0, gez: 0, yaz: 0 } };
  S.tikAcik = () => LS.get('sesTik', true) !== false; S.yazAcik = () => LS.get('sesYaz', false) === true;
  // Ses gücü: 0-100, varsayılan 25. Uyarı zili (oturum sonu) bu ayardan etkilenmez.
  S.guc = () => { const v = Number(LS.get('sesGuc', 25)); return Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 25; };
  // hz0 → hz1: hızla kalınlaşan gövde (tokluk); vur: ilk milisaniyedeki yumuşak temas; ses: güç %100 iken düzey
  const TUR = { bas: { hz0: 330, hz1: 135, sn: 0.05, son: 0.011, vur: 0.22, ses: 0.6 }, gez: { hz0: 300, hz1: 150, sn: 0.034, son: 0.007, vur: 0.14, ses: 0.24 }, yaz: { hz0: 250, hz1: 120, sn: 0.032, son: 0.0065, vur: 0.3, ses: 0.15 } };
  let ctx = null; const tampon = {};
  function kur(ad) {
    const t = TUR[ad], hiz = ctx.sampleRate, n = Math.ceil(t.sn * hiz); const b = ctx.createBuffer(1, n, hiz), d = b.getChannelData(0); let faz = 0, onceki = 0;
    for (let i = 0; i < n; i++) {
      const z = i / hiz; const hz = t.hz1 + (t.hz0 - t.hz1) * Math.exp(-z / 0.008); faz += (2 * Math.PI * hz) / hiz;
      onceki += 0.18 * (Math.random() * 2 - 1 - onceki); // süzülmüş gürültü: tiz çıtırtı yok
      const giris = Math.min(1, z / 0.0012), cikis = Math.min(1, (n - i) / (0.004 * hiz));
      d[i] = giris * cikis * (Math.sin(faz) * Math.exp(-z / t.son) + onceki * t.vur * 3 * Math.exp(-z / 0.003));
    }
    return b;
  }
  // Ses motoru ilk gerçek tıklama veya tuşla açılır
  function hazirla() { try { if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; ctx = new AC({ latencyHint: 'interactive' }); } if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return true; } catch (e) { return false; } }
  function cal(ad) {
    const guc = S.guc() / 100; if (document.hidden || !ctx || !guc) return; S.sayac[ad]++;
    try { const t = TUR[ad]; const k = ctx.createBufferSource(); k.buffer = tampon[ad] || (tampon[ad] = kur(ad)); k.playbackRate.value = ad === 'bas' ? 1 : 0.94 + Math.random() * 0.12; const g = ctx.createGain(); g.gain.value = S.sonDuzey = t.ses * guc; k.connect(g).connect(ctx.destination); k.start(); } catch (e) { /* ses çalınamadıysa işlem sürer */ }
  }
  S.cal = (ad) => { if (hazirla()) cal(ad); };

  /* ---------------- Düğmeler ---------------- */
  const DUGME = 'button, .btn, [role=button], [role=tab], summary, .chip, .nav-item, .nav-leaf, .nav-group-title, .dd-item, .palette-item, .combo-opt, .kcard, .switch, .check, .seg label, .quick a, .hero-tabs a, .bottom-nav a, input[type=checkbox], input[type=radio]';
  const dugme = (t) => { const b = t && t.closest && t.closest(DUGME); return b && !b.disabled && b.getAttribute('aria-disabled') !== 'true' ? b : null; };
  let son = 0; const bas = () => { const n = performance.now(); if (n - son < 70) return; son = n; cal('bas'); };
  window.addEventListener('pointerdown', (e) => { if (!e.isTrusted && !S.test) return; if (!S.tikAcik() && !S.yazAcik()) return; if (!hazirla()) return; if (e.pointerType === 'mouse' && e.button === 0 && S.tikAcik() && dugme(e.target)) bas(); }, true);
  // Dokunmatikte kaydırma ses çıkarmasın diye parmak kalkınca; klavyede Enter / Boşluk ile basınca (detail = 0)
  window.addEventListener('click', (e) => { if ((!e.isTrusted && !S.test) || !S.tikAcik() || !dugme(e.target)) return; if (e.pointerType === 'touch' || e.pointerType === 'pen' || (e.detail === 0 && performance.now() - tus < 400)) { if (hazirla()) bas(); } }, true);

  /* ---------------- Menüde gezinme ---------------- */
  const OGE = '.sidebar .nav-item, .sidebar .nav-leaf, .sidebar .nav-group-title, .rail-pop .nav-leaf';
  const kim = (it) => it.getAttribute('href') || it.dataset.mod || it.id || it.textContent.replace(/\d+/g, '').trim();
  let sonOge = '', x0 = -1, y0 = -1, tus = -1e9, teker = -1e9, sonGez = 0;
  const gez = (it, klavye) => { const k = kim(it); if (k === sonOge && !klavye) return; sonOge = k; const n = performance.now(); if (n - sonGez < 28 || n - son < 90) return; sonGez = n; cal('gez'); };
  window.addEventListener('wheel', () => { teker = performance.now(); }, { passive: true, capture: true });
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch' || !e.target.closest) return; const it = e.target.closest(OGE); const oynadi = e.clientX !== x0 || e.clientY !== y0; x0 = e.clientX; y0 = e.clientY;
    if (!it) { if (!e.target.closest('.sidebar, .rail-pop')) sonOge = ''; return; }
    if (!oynadi && performance.now() - teker > 250) { sonOge = kim(it); return; } // menü yeniden çizildi, fare durdu
    if (S.tikAcik()) gez(it);
  });
  window.addEventListener('keydown', (e) => { tus = performance.now(); if ((e.isTrusted || S.test) && (S.tikAcik() || S.yazAcik())) hazirla(); }, true);
  document.addEventListener('focusin', (e) => { if (performance.now() - tus > 120 || !S.tikAcik() || !e.target.closest) return; const it = e.target.closest(OGE); if (it) gez(it, true); });

  /* ---------------- Yazma ---------------- */
  let sonYaz = 0;
  document.addEventListener('input', (e) => {
    if ((!e.isTrusted && !S.test) || !S.yazAcik() || !/^(insert(Text|LineBreak|Paragraph|CompositionText)|deleteContent|deleteWord)/.test(e.inputType || '')) return;
    if (!e.target.matches || !e.target.matches('textarea, [contenteditable], input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])')) return;
    const n = performance.now(); if (n - sonYaz < 22) return; sonYaz = n; if (hazirla()) cal('yaz');
  }, true);
})();