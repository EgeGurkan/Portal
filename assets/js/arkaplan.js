/* =========================================================
   Hareketli arka plan (WebGL)
   - Portal açıkken arkada yavaşça akan topoğrafya: eş yükselti eğrileri.
   - Giriş ekranında kartın dışında fare (veya parmak) geçtiği yerde duman gibi açılan mimari çizim (blueprint) belirir; birkaç saniyede kapanır.
   - Aynı etki portalın ana sayfasında Ayarlar › Görünüm'den açılır (varsayılan kapalı).
   - "Animasyonları azalt" açıksa arka plan tümüyle kalkar. Sekme arkadayken ve yazdırırken çizmez. WebGL yoksa eski zemin kalır.
   ========================================================= */
(function () {
  'use strict';
  const kok = document.documentElement; const AP = window.ARKAPLAN = { kare: 0 };
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `#extension GL_OES_standard_derivatives : enable
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 R;uniform float o,t,aL;uniform vec3 cL,cB,cI;uniform float aB,aI;uniform sampler2D M,B;
float h2(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n2(p)*.62+n2(p*2.03+7.1)*.27+n2(p*4.1+3.7)*.11;}
void main(){
  vec2 uv=gl_FragCoord.xy/R;uv.y=1.-uv.y;vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/o;
  vec2 q=p/430.;vec2 w=vec2(n2(q*.7+t*.020),n2(q*.7-t*.017+5.2));
  float v=fb(q+w*.75+vec2(t*.010,-t*.006))*17.;float f=max(fwidth(v),.0001);
  float l=1.-smoothstep(.35,1.35,abs(fract(v-.5)-.5)/f);float v5=v/5.;float k=1.-smoothstep(.6,1.9,abs(fract(v5-.5)-.5)/max(fwidth(v5),.0001));
  float topo=clamp(l*.55+k*.75,0.,1.)*aL;
  float s=fb(p/95.+vec2(t*.10,-t*.07));vec2 sap=(vec2(n2(p/60.+t*.22),n2(p/60.-t*.19+9.))-.5)*36./(R/o);
  float ham=texture2D(M,uv+sap).r;float m=smoothstep(.30,.62,ham+(s-.5)*.42*step(.004,ham));
  float c=texture2D(B,uv).a;float kn=m*(1.-m)*4.;
  float ab=m*aB;vec3 col=cB*ab;float al=ab;
  float tt=topo*(1.-m*.92);col=cL*tt+col*(1.-tt);al=tt+al*(1.-tt);
  float i=clamp(c*m*aI+kn*.10*aI,0.,1.);col=cI*i+col*(1.-i);al=i+al*(1.-i);
  gl_FragColor=vec4(col,al);}`;
  let cv, gl, U, tM, tB, mk, mg, dpr = 1, W = 0, H = 0, kalite = 1; const T0 = performance.now() - Math.random() * 60000;

  /* ---------------- Mimari çizim (vektör çizgiler) ---------------- */
  function cizim(w, h) {
    const c = document.createElement('canvas'); const o = Math.min(1.5, Math.min(2, window.devicePixelRatio || 1), 2560 / Math.max(w, h)); c.width = Math.round(w * o); c.height = Math.round(h * o); const g = c.getContext('2d'); g.scale(o, o);
    let tohum = 7; const r = () => { tohum = (tohum * 16807) % 2147483647; return tohum / 2147483647; }; const ara = (a, b) => a + (b - a) * r();
    const cz = (a, ps, kapa, lw = 1) => { g.globalAlpha = a; g.lineWidth = lw; g.beginPath(); ps.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (kapa) g.closePath(); g.stroke(); };
    const yaz = (s, x, y, a = 0.75, aci = 0) => { g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(aci); g.fillText(s, 0, 0); g.restore(); };
    const kutu = (a, x, y, en, b, lw) => cz(a, [[x, y], [x + en, y], [x + en, y + b], [x, y + b]], true, lw); const yay = (a, x, y, q, b, s, lw = 1) => { g.globalAlpha = a; g.lineWidth = lw; g.beginPath(); g.arc(x, y, q, b, s); g.stroke(); };
    g.strokeStyle = g.fillStyle = '#fff'; g.font = '500 10px Lexend, Inter, sans-serif'; g.textAlign = 'center';
    for (let x = 0; x < w; x += 24) cz(x % 120 ? 0.1 : 0.22, [[x, 0], [x, h]]); for (let y = 0; y < h; y += 24) cz(y % 120 ? 0.1 : 0.22, [[0, y], [w, y]]);
    const olcu = (x1, x2, y) => { cz(0.6, [[x1, y], [x2, y]]); [x1, x2].forEach((x) => { cz(0.6, [[x, y - 7], [x, y + 7]]); cz(0.8, [[x - 4, y + 4], [x + 4, y - 4]], false, 1.4); }); yaz(`${((x2 - x1) / 6).toFixed(2).replace('.', ',')} m`, (x1 + x2) / 2, y - 5); };
    const z = Math.round(h * 0.64); // zemin kotu
    // Yollar ve ana kirişler
    [[0.94, 0.5, 0.2, 0.42], [0.99, 0.62, 0.3, 0.5]].forEach(([a, b, d, e]) => { [0, 7, 16].forEach((k) => { g.globalAlpha = 0.34; g.lineWidth = 1; g.beginPath(); g.moveTo(-20, h * a + k); g.bezierCurveTo(w * 0.35, h * b + k, w * 0.6, h * a + k, w + 20, h * d + k + h * e * 0.2); g.stroke(); }); });
    // Görünüşler
    let x = -20, n = 0; while (x < w + 40) {
      const en = ara(74, 168), by = h * ara(0.26, 0.56), y = z - by, tip = n % 6; const kat = 15;
      if (tip === 1) { const u = en * 0.24; cz(0.9, [[x, z], [x + u, y], [x + en - u, y], [x + en, z]], false, 1.6); for (let k = z - kat; k > y; k -= kat) { const p = (z - k) / by; cz(0.38, [[x + u * p, k], [x + en - u * p, k]]); } for (let i = 1; i < 5; i++) cz(0.4, [[x + (en / 5) * i, z], [x + u + ((en - 2 * u) / 5) * i, y]]); cz(0.9, [[x + en / 2, y], [x + en / 2, y - 46]], false, 1.4); for (let k = z - 45; k > y + 45; k -= 90) cz(0.5, [[x + u * ((z - k) / by), k], [x + en - u * ((z - k - 90) / by), k - 90]]); }
      else if (tip === 3) { cz(0.9, [[x, z], [x, y + en / 2]], false, 1.6); cz(0.9, [[x + en, z], [x + en, y + en / 2]], false, 1.6); yay(0.9, x + en / 2, y + en / 2, en / 2, Math.PI, 0, 1.6); yay(0.5, x + en / 2, y + en / 2, en / 2 - 8, Math.PI, 0); for (let k = z - kat; k > y + en / 2; k -= kat) cz(0.4, [[x, k], [x + en, k]]); for (let i = 1; i < 6; i++) cz(0.3, [[x + (en / 6) * i, z], [x + (en / 6) * i, y + en / 2]]); }
      else if (tip === 4) { const ks = 26; for (let k = z; k > y; k -= ks) { cz(0.75, [[x - 4, k], [x + en + 4, k]], false, 1.4); for (let i = 0; i <= 4; i++) cz(0.6, [[x + (en / 4) * i, k], [x + (en / 4) * i, k - ks]]); if ((k / ks | 0) % 2) cz(0.4, [[x, k], [x + en / 4, k - ks], [x + en / 4, k], [x, k - ks]]); }
        const vx = x + en + 20, vy = Math.max(26, y - 74); [0, 12].forEach((d) => cz(0.85, [[vx + d, z], [vx + d, vy]], false, 1.4)); for (let k = z; k > vy + 12; k -= 12) cz(0.45, [[vx, k], [vx + 12, k - 12]]); [0, 9].forEach((d) => cz(0.85, [[vx - en - 34, vy + d], [vx + 62, vy + d]], false, 1.3)); for (let k = vx - en - 34; k < vx + 56; k += 10) cz(0.4, [[k, vy + 9], [k + 5, vy], [k + 10, vy + 9]]); cz(0.7, [[vx - en - 20, vy], [vx + 6, vy - 34], [vx + 54, vy]]); cz(0.8, [[vx - en, vy + 9], [vx - en, vy + 52]]); kutu(0.8, vx - en - 16, vy + 52, 32, 8); x += 74; }
      else { const kd = tip === 2 ? [[0, 1], [0.14, 0.72], [0.28, 0.42]] : [[0, 1]]; kd.forEach(([a, o2], i) => { const x1 = x + en * a, e1 = en * (1 - 2 * a), u = z - by * (1 - (i ? 0 : 0)) * (i ? [0, 0.8, 1][i] : kd.length > 1 ? 0.55 : 1), al = i ? z - by * [0.55, 0.8][i - 1] : z; kutu(0.9, x1, u, e1, al - u, 1.6); for (let k = al - kat; k > u + 4; k -= kat) { cz(0.42, [[x1, k], [x1 + e1, k]]); if (tip !== 5) for (let q = x1 + 8; q < x1 + e1 - 8; q += 13) kutu(0.3, q, k + 4, 7, 7); } if (tip === 5) for (let q = x1 + 9; q < x1 + e1; q += 9) cz(0.32, [[q, al], [q, u]]); }); }
      if (n % 2 === 0) olcu(x, x + (tip === 4 ? en : en), Math.max(18, y - (tip === 1 ? 60 : 18))); if (n % 3 === 0) { const ky = z - by; cz(0.6, [[x - 16, ky], [x - 2, ky]]); cz(0.7, [[x - 14, ky], [x - 9, ky - 7], [x - 4, ky]], true); yaz(`+${(by / 6).toFixed(2).replace('.', ',')}`, x - 14, ky - 11, 0.65); }
      x += en + ara(16, 40); n++;
    }
    // Zemin, temel ve kazıklar
    cz(0.95, [[0, z], [w, z]], false, 2); for (let q = -10; q < w; q += 13) cz(0.35, [[q, z + 13], [q + 13, z]]); for (let q = 40; q < w; q += 92) { kutu(0.55, q, z + 14, 26, 7); cz(0.45, [[q + 7, z + 21], [q + 7, z + 44]]); cz(0.45, [[q + 19, z + 21], [q + 19, z + 44]]); }
    // Kat planları
    const py = z + 78, pb = Math.max(110, h - py - 46); for (let px = 60; px < w - 160; px += 520) {
      const pw = 400; const kol = [0, 0.26, 0.5, 0.74, 1], sat = [0, 0.46, 1];
      [0, 5].forEach((d) => kutu(0.9, px + d, py + d, pw - 2 * d, pb - 2 * d, 1.5)); kol.slice(1, 4).forEach((k, i) => { const wx = px + pw * k; [0, 4].forEach((d) => { cz(0.75, [[wx + d, py + 5], [wx + d, py + pb * 0.46 - (i === 1 ? 0 : 24)]]); cz(0.75, [[wx + d, py + pb * 0.62], [wx + d, py + pb - 5]]); }); yay(0.6, wx, py + pb * 0.46 - 24, 24, 0, Math.PI / 2); cz(0.6, [[wx, py + pb * 0.46 - 24], [wx + 24, py + pb * 0.46 - 24]]); });
      [0.46, 0.62].forEach((k) => cz(0.7, [[px + 5, py + pb * k], [px + pw * 0.26 - 26, py + pb * k]])); [0.46, 0.62].forEach((k) => cz(0.7, [[px + pw * 0.26, py + pb * k], [px + pw - 5, py + pb * k]]));
      for (let i = 0; i < 9; i++) cz(0.55, [[px + pw * 0.52 + i * 9, py + pb * 0.62], [px + pw * 0.52 + i * 9, py + pb - 5]]); cz(0.6, [[px + pw * 0.52, py + pb * 0.81], [px + pw * 0.52 + 72, py + pb * 0.81]]);
      kol.forEach((k, i) => { const kx = px + pw * k; g.setLineDash([9, 4, 2, 4]); cz(0.4, [[kx, py - 20], [kx, py + pb + 10]]); g.setLineDash([]); yay(0.8, kx, py - 29, 9, 0, 7); yaz('ABCDE'[i], kx, py - 25.5, 0.9); sat.forEach((s2) => { g.globalAlpha = 0.8; g.fillRect(kx - 3, py + pb * s2 - 3, 6, 6); }); });
      yaz('ŞUBE HOLÜ', px + pw * 0.38, py + pb * 0.26); yaz('OFİS', px + pw * 0.13, py + pb * 0.26); yaz('ARŞİV', px + pw * 0.87, py + pb * 0.26); yaz('KASA', px + pw * 0.13, py + pb * 0.84); olcu(px, px + pw, py + pb + 22);
      const cx = px + pw + 62, cy = py + pb * 0.5; [40, 33, 8].forEach((q) => yay(0.6, cx, cy, q, 0, 7)); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; cz(0.45, [[cx + Math.cos(a) * 33, cy + Math.sin(a) * 33], [cx + Math.cos(a) * (i % 6 ? 37 : 46), cy + Math.sin(a) * (i % 6 ? 37 : 46)]]); } cz(0.8, [[cx, cy - 30], [cx + 6, cy], [cx - 6, cy]], true); yaz('K', cx, cy - 50, 0.9);
    }
    return c;
  }

  /* ---------------- Kurulum ---------------- */
  const doku = (n) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, x); [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b)); return x; };
  function kur() {
    cv = document.createElement('canvas'); cv.id = 'arkaplan'; cv.setAttribute('aria-hidden', 'true');
    gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl || !gl.getExtension('OES_standard_derivatives')) return false;
    const derle = (tur, k) => { const s = gl.createShader(tur); gl.shaderSource(s, k); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, derle(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, derle(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('program'); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    U = Object.fromEntries(['R', 'o', 't', 'aL', 'cL', 'cB', 'cI', 'aB', 'aI', 'M', 'B'].map((n) => [n, gl.getUniformLocation(pr, n)])); mk = document.createElement('canvas'); mg = mk.getContext('2d', { willReadFrequently: true }); tM = doku(0); tB = doku(1); gl.uniform1i(U.M, 0); gl.uniform1i(U.B, 1);
    kok.appendChild(cv); kok.classList.add('arkaplan-var'); return true;
  }
  let cizimVar = '';
  function boyut() {
    W = innerWidth; H = innerHeight; dpr = Math.min(1.5, window.devicePixelRatio || 1) * kalite; const cw = Math.max(1, Math.round(W * dpr)), ch = Math.max(1, Math.round(H * dpr)); if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; gl.viewport(0, 0, cw, ch); }
    const mw = Math.max(8, Math.round(W / 9)), mh = Math.max(8, Math.round(H / 9)); if (mk.width !== mw || mk.height !== mh) { mk.width = mw; mk.height = mh; mg.fillStyle = '#000'; mg.fillRect(0, 0, mw, mh); }
  }
  const girisMi = () => !!document.querySelector('.login.gr'); const acik = () => DB.LS.get('blueprint', false) === true;
  // Çizimin çıkabileceği ekran: giriş ekranı veya (ayar açıksa) ana sayfa
  const evde = () => girisMi() || (acik() && /^(#\/?)?(\?.*)?$/.test(location.hash) && !!document.querySelector('#app'));
  function plan() { const k = `${W}x${H}`; if (cizimVar === k) return; cizimVar = k; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tB); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cizim(W, H)); }

  /* ---------------- Fırça: farenin izi ---------------- */
  let son = null, canli = 0; // canli: izin kaç ms daha sürdüğü
  function firca(x, y, guc = 0.5) {
    const s = mk.width / W, q = Math.max(95, Math.min(190, W * 0.085)); const p0 = son && Math.hypot(x - son[0], y - son[1]) < 420 ? son : [x, y]; const n = Math.max(1, Math.min(14, Math.ceil(Math.hypot(x - p0[0], y - p0[1]) / 34)));
    mg.globalCompositeOperation = 'lighter';
    for (let i = 1; i <= n; i++) { const a = p0[0] + ((x - p0[0]) * i) / n, b = p0[1] + ((y - p0[1]) * i) / n; const g = mg.createRadialGradient(a * s, b * s, 0, a * s, b * s, q * s); g.addColorStop(0, `rgba(255,255,255,${guc})`); g.addColorStop(0.55, `rgba(255,255,255,${guc * 0.5})`); g.addColorStop(1, 'rgba(255,255,255,0)'); mg.fillStyle = g; mg.fillRect((a - q) * s, (b - q) * s, 2 * q * s, 2 * q * s); }
    son = [x, y]; canli = 6500;
  }
  AP.firca = firca; AP.yenile = () => { if (cv) { bos = false; tanitildi = false; if (!evde()) sil(); uyan(); } };
  const iz = (x, y, hedef) => { if (!cv || !W || AZ_HAREKET.matches || !evde()) return; if (hedef && hedef.closest && hedef.closest('.gr-kart')) { son = null; return; } // giriş kartının üzerinde çalışmaz
    plan(); firca(x, y); tanitim = 0; uyan(); };
  window.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') iz(e.clientX, e.clientY, e.target); }, { passive: true }); window.addEventListener('touchmove', (e) => { const p = e.touches[0]; if (p) iz(p.clientX, p.clientY, document.elementFromPoint(p.clientX, p.clientY)); }, { passive: true }); window.addEventListener('touchstart', (e) => { son = null; const p = e.touches[0]; if (p) iz(p.clientX, p.clientY, document.elementFromPoint(p.clientX, p.clientY)); }, { passive: true });
  document.addEventListener('pointerleave', () => { son = null; });
  // Ana sayfa açılınca çizim bir kez kendiliğinden belirip kaybolur
  let tanitim = 0, tanitildi = false;

  /* ---------------- Çizim döngüsü: sakinken saniyede ~20 kare, iz varken tam hız ---------------- */
  let hareket = 0, tema = ''; ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((t) => window.addEventListener(t, () => { const n = performance.now(), dur = n - hareket > 120000; hareket = n; if (dur && cv) uyan(); }, { passive: true, capture: true })); window.addEventListener('focus', () => { if (cv) uyan(); });
  let onceki = 0, bekle = 0, raf = 0, yavas = 0, mod = '', bos = false;
  const sil = () => { mg.globalCompositeOperation = 'source-over'; mg.fillStyle = '#000'; mg.fillRect(0, 0, mk.width, mk.height); canli = 0; tanitim = 0; son = null; };
  function kare(z) {
    raf = 0; const giris = girisMi(), app = !!document.getElementById('app'), sakin = AZ_HAREKET.matches; const goster = (app || giris) && !sakin;
    kok.classList.toggle('arkaplan-var', goster); kok.classList.toggle('arkaplan-giris', goster && giris); kok.classList.toggle('blueprint-acik', goster && app && acik());
    if (!goster || document.hidden) { if (W && !goster) { sil(); mod = ''; } if (!document.hidden) zamanla(1500); return; } // gizli sekmede durur; görünür olunca uyanır
    // Pencere odakta değilken veya 2 dakikadır hareket yokken son kare ekranda kalır, yeniden çizilmez (işlemci ve pil)
    if (!giris && mod === 'portal' && canli <= 0 && !tanitim && W === innerWidth && H === innerHeight && tema === kok.dataset.theme && (!document.hasFocus() || performance.now() - hareket > 120000)) { zamanla(1000); return; } tema = kok.dataset.theme;
    if (W !== innerWidth || H !== innerHeight || !W) { boyut(); bos = false; } const koyu = kok.dataset.theme === 'dark'; const m = giris ? 'giris' : 'portal'; if (mod !== m) { mod = m; tanitildi = false; bos = false; sil(); }
    const dt = Math.min(120, z - (onceki || z)); onceki = z; const ev = evde();
    if (ev && !tanitildi) { tanitildi = true; tanitim = z + 700; plan(); son = null; } if (tanitim && ev && z > tanitim) { const p = (z - tanitim) / 1900; if (p >= 1) { tanitim = 0; son = null; } else firca(W * (1.02 - p * 0.95), H * (0.2 + 0.13 * Math.sin(p * 7)), 0.42); }
    // Giriş ekranında iz yokken çizilecek bir şey yoktur: boş kare bir kez çizilir, fare gelene kadar beklenir
    if (giris && canli <= 0 && !tanitim) { if (bos) { zamanla(700); return; } bos = true; } else bos = false;
    if (canli > 0) { if (!ev) canli = Math.min(canli, 700); canli -= dt; mg.globalCompositeOperation = 'source-over'; const sn = canli <= 0; mg.fillStyle = `rgba(0,0,0,${sn ? 1 : Math.max(0.006, 1 - Math.exp(-dt / (ev ? 1500 : 220)))})`; mg.fillRect(0, 0, mk.width, mk.height); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tM); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mk);
    gl.uniform2f(U.R, cv.width, cv.height); gl.uniform1f(U.o, dpr); gl.uniform1f(U.t, (z - T0) / 1000);
    if (koyu) { gl.uniform3f(U.cL, 0.62, 0.72, 0.9); gl.uniform1f(U.aL, 0.085); gl.uniform3f(U.cB, 0.035, 0.13, 0.36); gl.uniform3f(U.cI, 0.82, 0.9, 1); gl.uniform1f(U.aB, 0.86); gl.uniform1f(U.aI, 0.85); } else { gl.uniform3f(U.cL, 0.2, 0.3, 0.48); gl.uniform1f(U.aL, 0.085); gl.uniform3f(U.cB, 0.83, 0.9, 1); gl.uniform3f(U.cI, 0.09, 0.32, 0.72); gl.uniform1f(U.aB, 0.9); gl.uniform1f(U.aI, 0.72); }
    if (giris) { gl.uniform1f(U.aL, 0); gl.uniform3f(U.cB, koyu ? 0.02 : 0.03, koyu ? 0.08 : 0.15, koyu ? 0.22 : 0.42); gl.uniform3f(U.cI, 0.86, 0.93, 1); gl.uniform1f(U.aB, 0.72); gl.uniform1f(U.aI, 0.8); }
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3); AP.kare++;
    // Zayıf cihazda çözünürlük kademeli düşer
    if (canli > 0 && dt > 48) { if (++yavas > 45 && kalite > 0.5) { kalite *= 0.75; yavas = 0; boyut(); } } else if (yavas) yavas--;
    if (canli > 0 || tanitim) raf = requestAnimationFrame(kare); else zamanla(66);
  }
  const zamanla = (ms) => { clearTimeout(bekle); bekle = setTimeout(() => { bekle = 0; if (!raf) raf = requestAnimationFrame(kare); }, ms); };
  const uyan = () => { if (raf) return; clearTimeout(bekle); bekle = 0; raf = requestAnimationFrame(kare); };
  try { if (kur()) { boyut(); uyan(); cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); clearTimeout(bekle); raf = -1; cv.remove(); cv = null; kok.classList.remove('arkaplan-var'); }); document.addEventListener('visibilitychange', () => { if (!document.hidden && cv) uyan(); }); } else cv = null; } catch (e) { console.warn('Arka plan kapalı:', e.message); if (cv) cv.remove(); cv = null; kok.classList.remove('arkaplan-var'); }
})();