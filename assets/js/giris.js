/* =========================================================
   Giriş ekranı: sıvı gibi akan beyaz yüzey, kat kat yükselen bina ve çalışan kule vinç.
   Şifremi unuttum'a geçince yüzey karşı tarafa akar; girişte tüm ekranı kaplayıp portala açılır.
   Yüzeyin iki kenarı yaylarla bağlı noktalardan oluşur, her karede yumuşak bir eğriyle çizilir.
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, toast } = UI; const LS = DB.LS;
  const GIRIS = window.GIRIS = {};
  const RM = window.AZ_HAREKET;

  /* ---------------- Şantiye sahnesi ---------------- */
  const kat = (i) => {
    const y = 330 - i * 38; const w = [0, 1, 2, 3, 4].map((k) => `<rect class="gs-cam" style="--c:${(i * 5 + k * 3) % 11}" x="${166 + k * 30}" y="${y + 9}" width="17" height="19" rx="3"/>`).join('');
    return `<g class="gs-kat" style="--k:${i}"><rect x="152" y="${y}" width="164" height="38" fill="${i % 2 ? '#3f7fd6' : '#2f6cc0'}"/><rect x="146" y="${y - 3}" width="176" height="6" rx="3" fill="#dfe9fb"/>${w}</g>`;
  };
  const kafes = (x, y0, y1, w) => { let d = ''; for (let y = y0; y < y1; y += w) d += `M${x} ${y}l${w} ${w}M${x + w} ${y}l${-w} ${w}`; return d; };
  const kafesY = (y, x0, x1, h) => { let d = ''; for (let x = x0; x < x1; x += h) d += `M${x} ${y + h}l${h / 2} ${-h}l${h / 2} ${h}`; return d; };
  // Yürüyen canlılar: ayak noktası (0,0), sağa bakar; dıştaki g yerini, .gs-yol yürüyüşünü verir
  const kisi = (yelek, baret, ek = '', kol = 'M0-28l7 8') => `<g class="gs-adim"><path class="gs-bacak" d="M0-17V-1.500h3" stroke="#1d2f52"/><path class="gs-bacak ters" d="M0-17V-1.500h3" stroke="#2c4373"/><path d="M-6-32q0-3 3-3h6q3 0 3 3v14q0 2-2 2h-8q-2 0-2-2z" fill="${yelek}"/><path d="M-6-25h12" stroke="#fff" stroke-width="2.200"/><circle cx="1" cy="-40" r="5.200" fill="#f2c19b"/><path d="M-5.500-41a6.500 6 0 0 1 13 0h3v1.800h-16z" fill="${baret}"/><path d="${kol}" stroke="#f2c19b" stroke-width="3.600" stroke-linecap="round" fill="none"/>${ek}</g>`;
  const bacak4 = (r, y, xs) => xs.map((x, i) => `<path class="gs-pati ${i % 2 ? 'ters' : ''}" style="transform-origin:${x}px ${-y}px" d="M${x}-${y}V0" stroke="${r}" stroke-width="2.800" stroke-linecap="round"/>`).join('');
  const kopek = `<g class="gs-adim">${bacak4('#8a5a30', 9, [-9, -6, 6, 9])}<path class="gs-kuyruk" d="M-11-15q-7-3-7-9" stroke="#a86f3d" stroke-width="3" stroke-linecap="round" fill="none"/><rect x="-12" y="-18" width="24" height="10" rx="5" fill="#a86f3d"/><path d="M9-24q0-3 4-3h5q2 0 3 3l4 1.500q1.500 1 .5 3-1 2-4 2h-6l-4 6-4-4z" fill="#a86f3d"/><path d="M11-26q-4 2-3 9 4 0 5-7z" fill="#7a4c26"/><circle cx="17.500" cy="-22.500" r="1.100" fill="#26180c"/><circle cx="25.500" cy="-20.800" r="1.400" fill="#26180c"/><path d="M9-17l5 3" stroke="#d92d20" stroke-width="2.400"/></g>`;
  const kedi = `<g class="gs-adim">${bacak4('#4b5568', 7, [-7, -4.5, 4.5, 7])}<path class="gs-kuyruk" d="M-8-12q-6-1-5-9 1-4-2-6" stroke="#5d6880" stroke-width="2.400" stroke-linecap="round" fill="none"/><rect x="-9" y="-14" width="18" height="7.500" rx="3.800" fill="#5d6880"/><circle cx="10.500" cy="-15" r="4.600" fill="#5d6880"/><path d="M6.500-17.500l.8-5 3 2.600zM11-19.500l3-2.800.8 5z" fill="#5d6880"/><circle cx="12.500" cy="-15.500" r="1" fill="#ffd36b"/></g>`;
  const kus = (x, y, o) => `<g transform="translate(${x} ${y}) scale(${o})"><path class="gs-kanat" style="animation-delay:${-x / 40}s" d="M-10 0Q-5-8 0 0 5-8 10 0" stroke="#3b4f78" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>`;
  const yol = (cls, x, y, ic, sol) => `<g transform="translate(${x} ${y})"><g class="gs-yol ${cls}">${sol ? `<g transform="scale(-1 1)">${ic}</g>` : ic}</g></g>`;
  const SAHNE = `<svg class="gs" viewBox="0 0 520 470" aria-hidden="true">
    <defs><clipPath id="gsk"><circle cx="260" cy="232" r="198"/></clipPath><linearGradient id="gsg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe2ff"/><stop offset="1" stop-color="#f3f7ff"/></linearGradient></defs>
    <circle class="gs-daire" cx="260" cy="232" r="198" fill="url(#gsg)"/>
    <g clip-path="url(#gsk)">
      <circle class="gs-gunes" cx="150" cy="128" r="30" fill="#ffd36b"/>
      <g class="gs-bulut b1" fill="#fff"><circle cx="110" cy="190" r="14"/><circle cx="130" cy="182" r="19"/><circle cx="152" cy="191" r="13"/><rect x="100" y="190" width="62" height="14" rx="7"/></g>
      <g class="gs-bulut b2" fill="#fff"><circle cx="330" cy="96" r="11"/><circle cx="347" cy="89" r="15"/><circle cx="364" cy="97" r="10"/><rect x="322" y="96" width="50" height="11" rx="5"/></g>
      <g class="gs-sehir" fill="#b6cdf0"><rect x="70" y="270" width="44" height="130"/><rect x="118" y="232" width="34" height="170"/><rect x="330" y="250" width="40" height="150"/><rect x="376" y="212" width="38" height="190"/><rect x="418" y="286" width="46" height="120"/></g>
      <g class="gs-yol gs-suru">${kus(250, 74, 1)}${kus(226, 86, .8)}${kus(222, 64, .75)}${kus(200, 78, .6)}</g>
      <rect x="40" y="368" width="440" height="90" fill="#e4b77a"/><rect x="40" y="368" width="440" height="7" fill="#f3cd97"/>
    </g>
    <ellipse class="gs-zemin" cx="262" cy="384" rx="246" ry="15"/>
    <g class="gs-bina">${[0, 1, 2, 3, 4].map(kat).join('')}
      <g class="gs-kat gs-iskelet" style="--k:5" stroke="#8aa4cc" stroke-width="5" stroke-linecap="round"><path d="M160 173v-34M196 173v-34M234 173v-34M272 173v-34M308 173v-34M154 139h160"/><g stroke="#e88c30" stroke-width="2.5"><path d="M160 136v-11M196 136v-11M234 136v-11M272 136v-11M308 136v-11"/></g></g></g>
    <g class="gs-kat" style="--k:6"><g transform="translate(292 177)">${kisi('#e88c30', '#ffc53d', '<g class="gs-cekic"><path d="M2-27l12 1" stroke="#f2c19b" stroke-width="3.600" stroke-linecap="round"/><path d="M14-34v12" stroke="#7a4c26" stroke-width="2.200"/><rect x="10.500" y="-36" width="8" height="4" rx="1" fill="#5b6880"/></g>', 'M0-28l-5 8').replace('gs-adim', '')}</g></g>
    <g class="gs-vinc">
      <path d="M392 368V96M412 368V96" stroke="#f0a02c" stroke-width="5"/><path d="${kafes(392, 112, 360, 20)}" stroke="#f0a02c" stroke-width="2.6" fill="none"/><rect x="376" y="360" width="52" height="12" rx="3" fill="#5b6880"/>
      <g class="gs-kol"><path d="M402 52 196 92M402 52l68 40" stroke="#c27a14" stroke-width="2.4"/><path d="M392 96l10-46 10 46z" fill="#f0a02c"/><path d="M190 92h290M190 106h290" stroke="#f0a02c" stroke-width="4.5"/><path d="${kafesY(93, 194, 468, 13)}" stroke="#f0a02c" stroke-width="2" fill="none"/><rect x="446" y="100" width="32" height="28" rx="4" fill="#5b6880"/>
        <rect x="386" y="104" width="32" height="28" rx="5" fill="#fff" stroke="#f0a02c" stroke-width="4"/><rect x="391" y="110" width="14" height="13" rx="2" fill="#8fc0ff"/>
        <g class="gs-araba"><rect x="222" y="104" width="26" height="8" rx="3" fill="#3b4a66"/><g class="gs-salla"><path class="gs-halat" d="M235 112v44" stroke="#3b4a66" stroke-width="2"/><g class="gs-yuk"><circle cx="235" cy="156" r="3.500" fill="#3b4a66"/><g class="gs-tugla"><path d="M235 156l-24 12M235 156l24 12" stroke="#3b4a66" stroke-width="2"/><rect x="205" y="168" width="60" height="12" rx="3" fill="#e2683c"/><path d="M225 168v12M245 168v12" stroke="#fff" stroke-opacity=".6" stroke-width="2"/></g></g></g></g></g>
    </g>
    <g fill="#cf5a30"><rect x="311" y="357" width="28" height="11" rx="2"/><rect x="341" y="357" width="28" height="11" rx="2"/></g>
    <g transform="translate(300 374)">${kisi('#2fa36b', '#fff', '<path class="gs-salla2" d="M3-29l8-11" stroke="#f2c19b" stroke-width="3.600" stroke-linecap="round"/>', 'M0-28l-6 9').replace('gs-adim', '')}</g>
    ${yol('gs-y1', 260, 379, kisi('#f0a02c', '#ffc53d', '<rect x="-24" y="-36" width="50" height="4.500" rx="1.500" fill="#b9793e"/>', 'M2-27l5-7'))}
    ${yol('gs-y2', 260, 382, kisi('#2f6cc0', '#e2683c', '<path d="M4-22l12 6h18" stroke="#5b6880" stroke-width="2.600" fill="none"/><path d="M15-20h20l-5 12h-10z" fill="#ee6a2c"/><path d="M16-20q9-9 18 0z" fill="#8d97aa"/><circle class="gs-tek" cx="29" cy="-4" r="4.500" fill="none" stroke="#27324a" stroke-width="2.600" stroke-dasharray="5 2"/>', 'M0-27l6 6'), true)}
    ${yol('gs-y3', 260, 386, kedi)}
    <g transform="translate(76 10)"><g class="gs-koni"><path d="M352 384l9-30h6l9 30z" fill="#ee6a2c"/><path d="M356.500 370h15" stroke="#fff" stroke-width="5"/><rect x="346" y="382" width="36" height="6" rx="3" fill="#d95616"/></g></g>
    ${yol('gs-y4', 260, 393, kopek, true)}
    <g transform="translate(26 15)"><path class="gs-yigin" d="M22 384q12-24 26-24 13 0 24 24z" fill="#c98b4a"/><path class="gs-kum" d="M57 348q-7 4-8 34M62 350q-6 6-7 32M53 350q-8 6-10 32" stroke="#c98b4a" stroke-width="3" fill="none" stroke-linecap="round"/>
      <g class="gs-kamyon"><g class="gs-kasa"><path class="gs-kumyuk" d="M62 340c8-14 22-18 30-12 8-8 22-2 28 12z" fill="#c98b4a"/><rect x="60" y="338" width="62" height="24" rx="4" fill="#f0a02c"/><path d="M76 340v20M91 340v20M106 340v20" stroke="#c97f16" stroke-width="2.500"/></g><path d="M124 344h20l12 14v12h-32z" fill="#1d3a72"/><path d="M130 348h12l8 10h-20z" fill="#a9d0ff"/><rect x="56" y="362" width="102" height="7" rx="3" fill="#33415c"/><rect x="152" y="359" width="5" height="4" rx="1" fill="#ffd36b"/><g class="gs-teker"><circle cx="78" cy="372" r="11" fill="#27324a"/><path d="M78 365v14M71 372h14" stroke="#93a3bf" stroke-width="3"/></g><g class="gs-teker"><circle cx="138" cy="372" r="11" fill="#27324a"/><path d="M138 365v14M131 372h14" stroke="#93a3bf" stroke-width="3"/></g></g></g>
    <g class="gs-uc u1"><path d="M52 118a30 26 0 0 1 60 0z" fill="#ffc53d"/><path d="M76 94h12v24H76z" fill="#f0a81a"/><rect x="44" y="116" width="76" height="8" rx="4" fill="#f0a81a"/></g>
    <g class="gs-uc u2"><g transform="rotate(14 460 330)"><rect x="428" y="312" width="70" height="46" rx="5" fill="#2a78d6"/><path d="M436 322h26v26h-26zM468 322h22M468 332h22M468 342h14M449 322v12h13" stroke="#cfe2ff" stroke-width="2.4" fill="none"/></g></g>
    <g class="gs-uc u3"><g class="gs-disli"><circle cx="452" cy="80" r="17" fill="none" stroke="#8aa4cc" stroke-width="8"/><g stroke="#8aa4cc" stroke-width="7" stroke-linecap="round"><path d="M452 56v-3M452 107v-3M428 80h-3M479 80h-3M435 63l-2-2M471 99l-2-2M435 97l-2 2M471 61l-2 2"/></g></g></g>
    <g class="gs-uc u4"><rect x="22" y="256" width="34" height="15" rx="3" fill="#e2683c"/><rect x="40" y="273" width="34" height="15" rx="3" fill="#cf5a30"/><rect x="4" y="273" width="33" height="15" rx="3" fill="#cf5a30"/></g>
  </svg>`;

  /* ---------------- Sıvı yüzey ---------------- */
  const N = 9;
  function Sivi(kart, yol) {
    const yap = () => Array.from({ length: N }, () => ({ v: 0, h: 0 }));
    const s = { L: yap(), R: yap(), hedef: 'gel', t0: performance.now(), raf: 0, dik: false, w: 0, h: 0 };
    // Kenar hedefleri: ana eksendeki konum oranı (0–1); dalga genişliği ekrana göre
    const H = { bos: [-0.16, -0.12], gel: [-0.12, 0.56], unut: [0.44, 1.12], dolu: [-0.2, 1.2] };
    const olc = () => { const r = kart.getBoundingClientRect(); s.w = kart.clientWidth || r.width; s.h = kart.clientHeight || r.height; s.dik = kart.classList.contains('dik'); };
    const oran = () => { if (!s.dik) return H[s.hedef]; const ust = Math.min(0.5, (kart.querySelector('.gr-tanit').offsetHeight - 14) / Math.max(1, s.h)); return { bos: H.bos, gel: [-0.12, ust], unut: [1 - ust, 1.12], dolu: H.dolu }[s.hedef]; };
    const hedefle = (i, sag, t) => { const uz = s.dik ? s.h : s.w; const A = s.dik ? 13 : Math.min(40, s.w * 0.042); const o = oran()[sag ? 1 : 0]; const f = i / (N - 1); return uz * o + A * Math.sin(f * 5.4 + (sag ? 0.5 : 2.4) + Math.sin(t * 0.55) * 0.35) + A * 0.28 * Math.sin(f * 11 + t * 1.1); };
    const egri = (ps) => { let d = ''; for (let i = 0; i < ps.length - 1; i++) { const p0 = ps[i - 1] || ps[i], p1 = ps[i], p2 = ps[i + 1], p3 = ps[i + 2] || p2; d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`; } return d; };
    const ciz = () => {
      const enine = s.dik ? s.w : s.h; const p = (e, i) => { const a = -30 + (enine + 60) * (i / (N - 1)); return s.dik ? [a, e.v] : [e.v, a]; };
      const l = s.L.map(p), r = s.R.map(p).reverse();
      yol.setAttribute('d', `M${l[0][0].toFixed(1)} ${l[0][1].toFixed(1)}${egri(l)}L${r[0][0].toFixed(1)} ${r[0][1].toFixed(1)}${egri(r)}Z`);
    };
    const adim = (t) => {
      if (!yol.isConnected) return; const zaman = (t - s.t0) / 1000; const dt = Math.min(0.6, Math.max(0.001, (t - (s.son || t)) / 1000)); s.son = t; const kac = Math.max(2, Math.ceil(dt / 0.009));
      // Önce giden kenar sert, arkadan gelen yumuşak yayla bağlıdır: yüzey uzayıp toparlanır
      const sagaGit = s.hedef === 'unut' || s.hedef === 'dolu';
      [['L', false], ['R', true]].forEach(([k, sag]) => s[k].forEach((e, i) => {
        const on = sag === sagaGit; const geri = Math.sin((i / (N - 1)) * Math.PI); const K = (on ? 84 : 46) + geri * (on ? 44 : 24); const D = 2 * Math.sqrt(K) * 0.8;
        const hd = hedefle(i, sag, zaman); for (let q = 0; q < kac; q++) { const a = -K * (e.v - hd) - D * e.h; e.h += a * (dt / kac); e.v += e.h * (dt / kac); }
      }));
      ciz(); s.raf = requestAnimationFrame(adim);
    };
    const otur = () => { [['L', false], ['R', true]].forEach(([k, sag]) => s[k].forEach((e, i) => { e.v = hedefle(i, sag, 0); e.h = 0; })); ciz(); };
    olc(); const ilk = s.hedef; s.hedef = 'bos'; otur(); s.hedef = ilk;
    if (RM.matches) otur(); else s.raf = requestAnimationFrame(adim);
    return { git: (h) => { s.hedef = h; if (RM.matches) otur(); }, olc: () => { const once = s.dik; olc(); if (RM.matches || once !== s.dik) otur(); }, dur: () => cancelAnimationFrame(s.raf) };
  }

  /* ---------------- Şifre belirleme (sunucu kullanımında) ---------------- */
  function parolaBelirle(jeton, kullanici) {
    const foot = document.createElement('div'); foot.style.display = 'contents'; foot.innerHTML = '<button class="btn btn-primary" data-ok>Şifreyi Kaydet</button>'; const alan = (id, l) => `<div class="field"><label for="${id}">${l}</label><input class="input" type="password" id="${id}" autocomplete="new-password" maxlength="200"></div>`;
    const m = UI.modal({ title: 'Şifrenizi Belirleyin', icon: 'lock', foot, body: `<p class="muted" style="margin-top:0">En az 12 karakter kullanın. Birkaç kelimeyi yan yana yazmak hem güçlü hem kolay hatırlanır.</p><div class="stack">${alan('pb1', 'Yeni şifre')}${alan('pb2', 'Yeni şifre (tekrar)')}</div>` }); const a = m.el.querySelector('#pb1'), b = m.el.querySelector('#pb2'); a.focus(); m.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); if (e.target === a && !b.value) b.focus(); else foot.querySelector('[data-ok]').click(); } });
    foot.querySelector('[data-ok]').onclick = async (e) => {
      if (a.value.length < 12 || a.value !== b.value) { (a.value.length < 12 ? a : b).classList.add('invalid'); toast(a.value.length < 12 ? 'Şifre en az 12 karakter olmalı' : 'İki şifre aynı değil', { type: 'error' }); return; } const d = e.currentTarget; d.disabled = true;
      try { const r = await KIMLIK.s.parolaBelirle({ jeton, parola: a.value }); m.close(); kullanici.value = r.kullanici || ''; if (r.kodSir) UI.modal({ title: 'Doğrulama Uygulaması', icon: 'shield', body: `<p style="margin-top:0">Telefonunuzdaki doğrulama uygulamasına (Microsoft Authenticator, Google Authenticator gibi) şu anahtarla hesap ekleyin. Anahtar bir daha gösterilmez.</p><p class="num" style="font-size:18px;font-weight:700;letter-spacing:1px;overflow-wrap:anywhere;user-select:all">${esc(r.kodSir)}</p><p class="muted" style="margin-bottom:0">Girişte uygulamadaki 6 haneli kod istenecek.</p>`, foot: '<button class="btn btn-primary" data-close>Ekledim, Girişe Geç</button>' }); else toast('Şifreniz kaydedildi. Giriş yapabilirsiniz.'); } catch (er) { d.disabled = false; toast(esc(er.message), { type: 'error', ms: 7000 }); }
    };
  }

  /* ---------------- Ekran ---------------- */
  GIRIS.render = ({ marka, giris }) => {
    const otMsg = sessionStorage.getItem('ip.otMsg'); const hat = LS.get('sonKullanici', '') || '';
    const alan = (id, l, ic, tip, ac, ph, ek = '') => `<div class="gr-alan"><label for="${id}">${l}</label><div class="gr-gir">${icon(ic, 'sm')}<input id="${id}" type="${tip}" autocomplete="${ac}" placeholder="${ph}" required>${ek}</div></div>`;
    document.body.innerHTML = `<div class="login gr"><div class="gr-hava" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <main class="gr-kart"><svg class="gr-yuzey" aria-hidden="true"><path/></svg>
        <section class="gr-tanit"><div class="gr-marka"><span class="brand-mark" aria-hidden="true">${marka}</span><div><b>İşleyiş Portal</b><small>İnşaat ve Gayrimenkul Yönetimi</small></div></div><div class="gr-sahne">${SAHNE}</div><p class="gr-soz">İnşaat, gayrimenkul ve satın alma süreçleriniz tek yerde.</p></section>
        <form class="login-box gr-form gr-giris" novalidate><h1>Oturum Açın</h1><p class="sub">Kurumsal kullanıcı adınız veya sicil numaranızla giriş yapın.</p>
          ${alan('lu', 'Kullanıcı', 'user', 'text', 'username', 'Kullanıcı adı / sicil')}
          ${alan('lp', 'Şifre', 'lock', 'password', 'current-password', '••••••••', `<button type="button" class="gr-goz" id="pwT" aria-label="Şifreyi göster">${icon('eye', 'sm')}</button>`)}
          <div class="hide" id="lkA">${alan('lk', 'Doğrulama Kodu', 'shield', 'text', 'one-time-code', '6 haneli kod').replace(' required', ' inputmode="numeric" maxlength="6"')}</div>
          <div class="err hide" id="lerr" role="alert"></div>
          <div class="login-meta"><label class="check"><input type="checkbox" id="lr" ${hat ? 'checked' : ''}> Kullanıcı adımı hatırla</label><a href="#" id="forgot">Şifremi unuttum</a></div>
          <button class="gr-btn" type="submit"><span>Giriş Yap</span>${icon('arrowRight', 'sm')}</button>
          ${otMsg ? `<div class="gr-not">${icon('clock', 'sm')}<span>${esc(otMsg)} dakika hareketsizlik nedeniyle oturumunuz kapatıldı. Lütfen yeniden giriş yapın.${sessionStorage.getItem('ip.otTaslak') ? ' Taslaklarınız kaydedildi.' : ''}</span></div>` : ''}
          <div class="gr-not">${icon('info', 'sm')}<span>${esc(KIMLIK.s.not())}</span></div></form>
        <form class="gr-form gr-unut" novalidate inert><h1>Şifre Sıfırlama</h1><p class="sub">Kullanıcı adınızı girin; kayıtlı kurumsal e-posta adresinize sıfırlama bağlantısı gönderilecek.</p>
          ${alan('fu', 'Kullanıcı Adı / Sicil', 'user', 'text', 'username', 'Kullanıcı adı / sicil')}
          <button class="gr-btn" type="submit"><span>Bağlantı Gönder</span>${icon('send', 'sm')}</button><button type="button" class="gr-geri">${icon('arrowRight', 'sm')}Girişe Dön</button></form>
      </main></div>`;
    const $ = (s) => document.querySelector(s); const kart = $('.gr-kart'), f = $('.gr-giris'), g = $('.gr-unut'), u = $('#lu'), p = $('#lp'), fu = $('#fu'), err = $('#lerr');
    const boy = () => { const dik = innerWidth < 760 && innerHeight > innerWidth * 0.95; kart.classList.toggle('dik', dik); };
    boy(); const siv = Sivi(kart, $('.gr-yuzey path')); const ro = new ResizeObserver(() => { if (!kart.isConnected) { ro.disconnect(); return; } boy(); siv.olc(); }); ro.observe(kart); ro.observe(document.documentElement);
    requestAnimationFrame(() => requestAnimationFrame(() => kart.classList.add('hazir')));
    const gec = (unut) => { kart.classList.toggle('unut', unut); siv.git(unut ? 'unut' : 'gel'); f.inert = unut; g.inert = !unut; g.classList.remove('tamam'); const h = unut ? fu : u.value ? p : u; if (unut && !fu.value) fu.value = u.value.trim(); setTimeout(() => h.isConnected && h.focus({ preventScroll: true }), RM.matches ? 0 : 420); };
    const hata = (form, inp, t) => { inp.closest('.gr-gir').classList.add('invalid'); inp.focus(); if (t) { err.textContent = t; err.classList.remove('hide'); } form.classList.remove('salla'); void form.offsetWidth; form.classList.add('salla'); };
    document.querySelectorAll('.gr-gir input').forEach((i) => i.addEventListener('input', () => { i.closest('.gr-gir').classList.remove('invalid'); err.classList.add('hide'); }));
    $('#pwT').onclick = () => { p.type = p.type === 'password' ? 'text' : 'password'; $('#pwT').innerHTML = icon(p.type === 'password' ? 'eye' : 'eyeOff', 'sm'); $('#pwT').setAttribute('aria-label', p.type === 'password' ? 'Şifreyi göster' : 'Şifreyi gizle'); };
    $('#forgot').onclick = (e) => { e.preventDefault(); gec(true); };
    $('.gr-geri').onclick = () => gec(false);
    g.onsubmit = async (e) => {
      e.preventDefault(); if (!fu.value.trim()) { hata(g, fu); return; } const b = g.querySelector('.gr-btn'); if (b.classList.contains('ok') || b.hasAttribute('aria-busy')) return;
      b.setAttribute('aria-busy', 'true'); let m = ''; try { m = await KIMLIK.s.sifirla(fu.value.trim()); } catch (er) { if (b.isConnected) hata(g, fu); toast(esc(er.message || 'İstek gönderilemedi'), { type: 'error', ms: 7000 }); return; } finally { b.removeAttribute('aria-busy'); }
      b.classList.add('ok'); b.innerHTML = `${icon('check', 'sm')}<span>Gönderildi</span>`; toast(esc(m || 'Kullanıcı kayıtlıysa sıfırlama bağlantısı e-posta adresine gönderildi')); setTimeout(() => { if (!b.isConnected) return; b.classList.remove('ok'); b.innerHTML = `<span>Bağlantı Gönder</span>${icon('send', 'sm')}`; gec(false); }, 1700);
    };
    let gidiyor = false; const lk = $('#lk'), lkA = $('#lkA');
    f.onsubmit = async (e) => {
      e.preventDefault(); if (gidiyor) return; const bu = !u.value.trim(), bp = !p.value.trim();
      if (bu || bp) { hata(f, bu ? u : p, 'Kullanıcı adı ve şifre zorunludur.'); return; }
      const kodVar = !lkA.classList.contains('hide'); if (kodVar && !/^\d{6}$/.test(lk.value.trim())) { hata(f, lk, 'Doğrulama uygulamanızdaki 6 haneli kodu yazın.'); return; }
      gidiyor = true; const dg = f.querySelector('.gr-btn'); dg.setAttribute('aria-busy', 'true'); let o = null;
      try { o = await KIMLIK.s.giris({ kullanici: u.value.trim(), sifre: p.value, kod: kodVar ? lk.value.trim() : '' }); } catch (er) { gidiyor = false; hata(f, kodVar ? lk : p, er.message || 'Giriş yapılamadı. Yeniden deneyin.'); return; } finally { dg.removeAttribute('aria-busy'); }
      if (o && o.kodGerekli) { gidiyor = false; lkA.classList.remove('hide'); lk.focus(); return; }
      LS.set('sonKullanici', $('#lr').checked ? u.value.trim() : ''); sessionStorage.removeItem('ip.otMsg'); sessionStorage.removeItem('ip.otTaslak'); u.blur(); p.blur();
      const bitir = () => { siv.dur(); ro.disconnect(); giris(o); if (RM.matches) return; const d = document.createElement('div'); d.className = 'gr-perde'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = `<span class="brand-mark">${marka}</span>`; document.body.appendChild(d); setTimeout(() => d.remove(), 900); };
      if (RM.matches) { bitir(); return; } kart.classList.add('gidiyor'); siv.git('dolu'); setTimeout(bitir, 720);
    };
    // Sahne fareyi hafifçe izler
    if (!RM.matches && matchMedia('(hover: hover)').matches) kart.addEventListener('pointermove', (e) => { const r = kart.getBoundingClientRect(); kart.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3)); kart.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3)); });
    u.value = hat; (hat ? p : u).focus({ preventScroll: true });
    // Davet veya sıfırlama bağlantısıyla gelindiyse önce şifre belirlenir; bağlantı adres çubuğunda ve geçmişte kalmaz
    const dv = /^#davet=([\w-]{20,})$/.exec(location.hash); if (dv && KIMLIK.s.parolaBelirle) { history.replaceState(null, '', location.pathname); parolaBelirle(dv[1], u); }
  };
})();
