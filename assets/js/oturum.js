/* =========================================================
   Oturum sonu uyarısı ve taslak koruma
   - Hareketsizlik süresi dolunca 1 dakikalık geri sayım penceresi açılır, sesli uyarı verir, sekme başlığı ve simgesi yanıp söner.
   - "Oturum Süresini Uzat" basılmazsa yarım kalan işler taslak olarak kaydedilir ve giriş ekranına dönülür.
   - Yarım kalan kart düzenlemeleri "kart taslağı" olarak saklanır; kart yeniden açılınca geri yüklenebilir.
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc } = UI; const LS = DB.LS; const OT = window.OTURUM = {}; const EK = 60000; OT.EK = EK;

  /* ---------------- Zamanlayıcı: arka plandaki sekmede de saniyesinde çalışır ---------------- */
  let isci = null, yedek = 0;
  function tempo(ms, fn) {
    if (fn) {
      const yedekKur = () => { isci = null; clearInterval(yedek); yedek = setInterval(fn, 1000); };
      try { const u = URL.createObjectURL(new Blob(['let t=0;onmessage=(e)=>{clearInterval(t);t=setInterval(()=>postMessage(0),e.data)}'], { type: 'text/javascript' })); isci = new Worker(u); isci.onmessage = fn; isci.onerror = yedekKur; setTimeout(() => URL.revokeObjectURL(u), 10000); } catch (e) { yedekKur(); }
    }
    if (isci) isci.postMessage(ms);
  }

  /* ---------------- Ses: iki notalı zil (dosya gerektirmez) ---------------- */
  let ses = null;
  OT.cal = (acil) => {
    try { // birkaç sekme açıksa yalnızca biri çalar
      const n = Date.now(); if (n - (Number(localStorage.getItem('ip.otSes')) || 0) < 800) return false; localStorage.setItem('ip.otSes', String(n));
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false; ses = ses || new AC(); if (ses.state === 'suspended') ses.resume().catch(() => {});
      (acil ? [[988, 0], [988, 0.16]] : [[880, 0], [1175, 0.2], [880, 0.4]]).forEach(([hz, g]) => { const o = ses.createOscillator(), k = ses.createGain(); const t = ses.currentTime + 0.02 + g; o.type = 'sine'; o.frequency.value = hz; k.gain.setValueAtTime(0.0001, t); k.gain.exponentialRampToValueAtTime(0.28, t + 0.02); k.gain.exponentialRampToValueAtTime(0.0001, t + 0.34); o.connect(k).connect(ses.destination); o.start(t); o.stop(t + 0.36); });
      if (navigator.vibrate) navigator.vibrate(acil ? 120 : [180, 90, 180]); return true;
    } catch (e) { return false; }
  };

  /* ---------------- Sekme başlığı ve simgesi ---------------- */
  const KIRMIZI = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#d92d20"/><path d="M16 7v11M16 23.500v.500" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>')}`;
  let baslik = '', simge = null, yanik = false;
  function sekme(sn) {
    if (!document.title.startsWith('⚠')) baslik = document.title; yanik = !yanik; const l = document.querySelector('link[rel=icon]'); if (l && !simge) simge = l.getAttribute('href');
    document.title = yanik ? `⚠ (${sn}) Oturum kapanıyor` : '⚠ İşleyiş Portal'; if (l) l.setAttribute('href', yanik ? KIRMIZI : simge);
  }
  function sekmeEski() { if (baslik && document.title.startsWith('⚠')) document.title = baslik; const l = document.querySelector('link[rel=icon]'); if (l && simge) l.setAttribute('href', simge); simge = null; baslik = ''; }

  /* ---------------- Uyarı penceresi ---------------- */
  let el = null, onceki = null, sonSn = -1, A = null;
  const tus = (e) => { if (!el) return; if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); const b = [...el.querySelectorAll('button')]; b[(b.indexOf(document.activeElement) + (e.shiftKey ? b.length - 1 : 1) + b.length) % b.length].focus(); return; } if ((e.key === 'Enter' || e.key === ' ') && el.contains(document.activeElement)) { e.stopPropagation(); return; } e.preventDefault(); e.stopPropagation(); };
  function ac() {
    onceki = document.activeElement; el = document.createElement('div'); el.className = 'ot-perde';
    el.innerHTML = `<div class="ot-kutu" role="alertdialog" aria-modal="true" aria-labelledby="ot_b" aria-describedby="ot_a"><div class="ot-halka"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle class="ot-dolu" cx="60" cy="60" r="52" pathLength="100"/></svg><b class="num" data-sn>60</b></div><h2 id="ot_b">Oturumunuz kapatılmak üzere</h2><p id="ot_a">Bir süredir işlem yapmadınız. Devam etmek için süreyi uzatın; uzatmazsanız taslaklarınız kaydedilir ve giriş sayfasına yönlendirilirsiniz.</p><button type="button" class="btn btn-primary" data-ot="uzat">${icon('clock', 'sm')}Oturum Süresini Uzat</button><button type="button" class="btn btn-ghost" data-ot="kapat">Şimdi Kapat</button></div>`;
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-ot]'); if (!b) return; if (b.dataset.ot === 'uzat') { A.uzat(); OT.gizle(); UI.toast('Oturum süreniz uzatıldı'); } else A.kapat(true); });
    document.body.appendChild(el); window.addEventListener('keydown', tus, true); el.querySelector('[data-ot=uzat]').focus({ preventScroll: true }); tempo(1000);
  }
  function goster(ms) {
    if (!el || !el.isConnected) { el = null; ac(); } const sn = Math.max(0, Math.ceil(ms / 1000)); if (sn === sonSn) return;
    const ilk = sonSn < 0; sonSn = sn; el.querySelector('[data-sn]').textContent = sn; el.querySelector('.ot-dolu').style.strokeDashoffset = String(100 - Math.min(100, (ms / EK) * 100)); el.classList.toggle('acil', sn <= 10); sekme(sn);
    if (ilk || sn % 10 === 0 || sn <= 5) OT.cal(sn <= 5);
  }
  OT.acik = () => !!el;
  OT.gizle = () => { if (!el) return; window.removeEventListener('keydown', tus, true); el.remove(); el = null; sonSn = -1; sekmeEski(); tempo(5000); if (onceki && onceki.isConnected && onceki.focus) onceki.focus({ preventScroll: true }); onceki = null; };
  // A: { gecen(): son hareketten beri ms (oturum yoksa null), sinir(): ms (0 = kapalı), uzat(), kapat(elle), yok() }
  OT.kontrol = () => {
    if (!A || !document.getElementById('app')) { OT.gizle(); return; } const g = A.gecen(); if (g == null) { OT.gizle(); A.yok(); return; }
    const s = A.sinir(); if (!s || g < s) { OT.gizle(); return; } if (g >= s + EK) { A.kapat(false); return; } goster(s + EK - g);
  };
  OT.basla = (a) => { A = a; tempo(5000, OT.kontrol); document.addEventListener('visibilitychange', () => { if (!document.hidden) OT.kontrol(); }); };

  /* ---------------- Taslakları kaydet ----------------
     Açık ekranlar "oturum:kaydet" olayını dinler, yarım kalanı kaydeder ve sayıyı artırır. */
  OT.kaydet = () => { const d = { n: 0 }; window.dispatchEvent(new CustomEvent('oturum:kaydet', { detail: d })); return d.n; };
  // host sayfadan kalkınca dinleyici kendiliğinden silinir
  OT.dinle = (host, fn) => { const h = (e) => { if (!host.isConnected) { window.removeEventListener('oturum:kaydet', h); return; } try { if (fn()) e.detail.n++; } catch (x) { console.error(x); } }; window.addEventListener('oturum:kaydet', h); };
  const KT = 'kartTaslak'; const hep = () => LS.get(KT, {}) || {}; const ank = (k) => `${DB.ME.sicil}|${k}`;
  OT.taslak = (k) => hep()[ank(k)] || null;
  OT.taslakYaz = (k, vals) => { const l = hep(); l[ank(k)] = { vals, zaman: Date.now() }; LS.set(KT, Object.fromEntries(Object.entries(l).sort((a, b) => b[1].zaman - a[1].zaman).slice(0, 30))); };
  OT.taslakSil = (k) => { const l = hep(); if (!(ank(k) in l)) return; delete l[ank(k)]; LS.set(KT, l); };
  // Yalnızca değişen alanlar saklanır
  OT.fark = (vals, rec) => Object.fromEntries(Object.entries(vals).filter(([k, v]) => String(v == null ? '' : v) !== String(rec[k] == null ? '' : rec[k]) && !(v === false && !rec[k])));
  OT.notHtml = (k, attr) => { const t = OT.taslak(k); return t ? `<div class="notice warning ot-taslak">${icon('edit', 'sm')}<span class="grow">Oturum kapanırken kaydedilen <b>${Object.keys(t.vals).length} değişiklik</b> var (${new Date(t.zaman).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}).</span><button type="button" class="btn btn-sm btn-primary" ${attr}="tgeri">Geri Yükle</button><button type="button" class="btn btn-sm" ${attr}="tsil">Sil</button></div>` : ''; };
  OT.doldur = (root, attr, vals) => Object.entries(vals).forEach(([k, v]) => root.querySelectorAll(`[${attr}="${CSS.escape(k)}"]`).forEach((i) => { if (i.type === 'radio') i.checked = i.value === String(v); else if (i.type === 'checkbox') i.checked = !!v; else i.value = v; i.dispatchEvent(new Event('change', { bubbles: true })); }));
})();