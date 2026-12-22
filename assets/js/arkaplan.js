/* =========================================================
   Hareketli arka plan (WebGL)
   - Portal açıkken arkada yavaşça akan topoğrafya: eş yükselti eğrileri.
   - Giriş ekranında kartın dışında fare (veya parmak) geçtiği yerde duman gibi açılan mimari çizim (blueprint) belirir; birkaç saniyede kapanır.
   - Çizim her açılışta ve belirli aralıklarla değişir: görünüşler, planlar, kesitler ve detaylar rastgele dizilir.
   - Kendiliğinden, rastgele yerlerde küçük izler de belirir (aynı anda en çok 3).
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
  function cizim(w, h, tohum, sira) {
    const c = document.createElement('canvas'); const o = Math.min(1.5, Math.min(2, window.devicePixelRatio || 1), 2560 / Math.max(w, h)); c.width = Math.round(w * o); c.height = Math.round(h * o); const g = c.getContext('2d'); g.scale(o, o);
    const r = () => { tohum = (tohum * 16807) % 2147483647; return tohum / 2147483647; }; const ara = (a, b) => a + (b - a) * r();
    const cz = (a, ps, kapa, lw = 1) => { g.globalAlpha = a; g.lineWidth = lw; g.beginPath(); ps.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (kapa) g.closePath(); g.stroke(); };
    const yaz = (s, x, y, a = 0.75, aci = 0) => { g.save(); g.globalAlpha = a; g.translate(x, y); g.rotate(aci); g.fillText(s, 0, 0); g.restore(); };
    const kutu = (a, x, y, en, b, lw) => cz(a, [[x, y], [x + en, y], [x + en, y + b], [x, y + b]], true, lw); const yay = (a, x, y, q, b, s, lw = 1) => { g.globalAlpha = a; g.lineWidth = lw; g.beginPath(); g.arc(x, y, q, b, s); g.stroke(); };
    g.strokeStyle = g.fillStyle = '#fff'; g.font = '500 10px Lexend, Inter, sans-serif'; g.textAlign = 'center';
    for (let x = 0; x < w; x += 24) cz(x % 120 ? 0.1 : 0.22, [[x, 0], [x, h]]); for (let y = 0; y < h; y += 24) cz(y % 120 ? 0.1 : 0.22, [[0, y], [w, y]]);
    const olcu = (x1, x2, y, bol = 6) => { cz(0.6, [[x1, y], [x2, y]]); [x1, x2].forEach((x) => { cz(0.6, [[x, y - 7], [x, y + 7]]); cz(0.8, [[x - 4, y + 4], [x + 4, y - 4]], false, 1.4); }); yaz(`${((x2 - x1) / bol).toFixed(2).replace('.', ',')} m`, (x1 + x2) / 2, y - 5); };
    const z = Math.round(h * ara(0.6, 0.66)); // zemin kotu
    // Torbadan çeker: hepsi kullanılmadan aynı çizim yeniden gelmez
    const torba = (l) => { let t = [], sonu = null; return () => { if (!t.length) { t = l.slice(); for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; } if (t[t.length - 1] === sonu) t.unshift(t.pop()); } return (sonu = t.pop()); }; };
    const tipSec = torba([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    // Yollar ve ana kirişler
    [[0.94, 0.5, 0.2, 0.42], [0.99, 0.62, 0.3, 0.5]].forEach(([a, b, d, e]) => { [0, 7, 16].forEach((k) => { g.globalAlpha = 0.34; g.lineWidth = 1; g.beginPath(); g.moveTo(-20, h * a + k); g.bezierCurveTo(w * 0.35, h * b + k, w * 0.6, h * a + k, w + 20, h * d + k + h * e * 0.2); g.stroke(); }); });
    // Görünüşler
    let x = -20, n = 0; while (x < w + 40) {
      const tip = tipSec(); const en = tip === 7 ? ara(300, 420) : tip === 8 ? ara(170, 230) : tip === 6 ? ara(110, 170) : ara(74, 168), by = h * (tip === 6 ? ara(0.14, 0.2) : tip === 8 ? ara(0.17, 0.24) : tip === 7 ? ara(0.3, 0.42) : ara(0.26, 0.56)), y = z - by; const kat = 15;
      if (tip === 1) { const u = en * 0.24; cz(0.9, [[x, z], [x + u, y], [x + en - u, y], [x + en, z]], false, 1.6); for (let k = z - kat; k > y; k -= kat) { const p = (z - k) / by; cz(0.38, [[x + u * p, k], [x + en - u * p, k]]); } for (let i = 1; i < 5; i++) cz(0.4, [[x + (en / 5) * i, z], [x + u + ((en - 2 * u) / 5) * i, y]]); cz(0.9, [[x + en / 2, y], [x + en / 2, y - 46]], false, 1.4); for (let k = z - 45; k > y + 45; k -= 90) cz(0.5, [[x + u * ((z - k) / by), k], [x + en - u * ((z - k - 90) / by), k - 90]]); }
      else if (tip === 3) { cz(0.9, [[x, z], [x, y + en / 2]], false, 1.6); cz(0.9, [[x + en, z], [x + en, y + en / 2]], false, 1.6); yay(0.9, x + en / 2, y + en / 2, en / 2, Math.PI, 0, 1.6); yay(0.5, x + en / 2, y + en / 2, en / 2 - 8, Math.PI, 0); for (let k = z - kat; k > y + en / 2; k -= kat) cz(0.4, [[x, k], [x + en, k]]); for (let i = 1; i < 6; i++) cz(0.3, [[x + (en / 6) * i, z], [x + (en / 6) * i, y + en / 2]]); }
      else if (tip === 4) { const ks = 26; for (let k = z; k > y; k -= ks) { cz(0.75, [[x - 4, k], [x + en + 4, k]], false, 1.4); for (let i = 0; i <= 4; i++) cz(0.6, [[x + (en / 4) * i, k], [x + (en / 4) * i, k - ks]]); if ((k / ks | 0) % 2) cz(0.4, [[x, k], [x + en / 4, k - ks], [x + en / 4, k], [x, k - ks]]); }
        const vx = x + en + 20, vy = Math.max(26, y - 74); [0, 12].forEach((d) => cz(0.85, [[vx + d, z], [vx + d, vy]], false, 1.4)); for (let k = z; k > vy + 12; k -= 12) cz(0.45, [[vx, k], [vx + 12, k - 12]]); [0, 9].forEach((d) => cz(0.85, [[vx - en - 34, vy + d], [vx + 62, vy + d]], false, 1.3)); for (let k = vx - en - 34; k < vx + 56; k += 10) cz(0.4, [[k, vy + 9], [k + 5, vy], [k + 10, vy + 9]]); cz(0.7, [[vx - en - 20, vy], [vx + 6, vy - 34], [vx + 54, vy]]); cz(0.8, [[vx - en, vy + 9], [vx - en, vy + 52]]); kutu(0.8, vx - en - 16, vy + 52, 32, 8); x += 74; }
      else if (tip === 6) { const d = z - by * 0.6; kutu(0.9, x, d, en, z - d, 1.6); cz(0.9, [[x - 12, d], [x + en / 2, y], [x + en + 12, d]], true, 1.6); for (let i = 1; i < 6; i++) cz(0.35, [[x - 12 + ((en + 24) / 12) * i, d - ((d - y) / 6) * i], [x + en + 12 - ((en + 24) / 12) * i, d - ((d - y) / 6) * i]]); kutu(0.8, x + en * 0.7, y - 4, 12, (d - y) * 0.45); kutu(0.8, x + en * 0.42, z - 38, 20, 38, 1.3); [0.12, 0.74].forEach((k) => { kutu(0.7, x + en * k, d + 16, 22, 22); cz(0.5, [[x + en * k + 11, d + 16], [x + en * k + 11, d + 38]]); cz(0.5, [[x + en * k, d + 27], [x + en * k + 22, d + 27]]); }); const ax = x + en + 22; cz(0.7, [[ax, z], [ax, z - 34]], false, 1.3); [[0, 46, 15], [-10, 36, 11], [10, 37, 11]].forEach(([a, b, q]) => yay(0.6, ax + a, z - b, q, 0, 7)); x += 30; }
      else if (tip === 7) { const t = z - by * 0.24, k1 = x + en * 0.24, k2 = x + en * 0.76; [0, 5].forEach((d) => cz(0.85, [[x, t + d], [x + en, t + d]], false, 1.4)); [k1, k2].forEach((k) => { [-5, 5].forEach((d) => cz(0.9, [[k + d, z], [k + d, y]], false, 1.5)); for (let q = y + 14; q < t; q += 26) cz(0.5, [[k - 5, q], [k + 5, q + 13], [k - 5, q + 26]]); }); const kab = (u) => (u < 0.24 ? t - (t - y) * (u / 0.24) ** 1.7 : u > 0.76 ? t - (t - y) * ((1 - u) / 0.24) ** 1.7 : y + (t - y - 12) * (1 - ((u - 0.5) / 0.26) ** 2)); const eg = []; for (let i = 0; i <= 60; i++) eg.push([x + (en * i) / 60, kab(i / 60)]); cz(0.9, eg, false, 1.5); for (let i = 1; i < 40; i++) cz(0.38, [[x + (en * i) / 40, kab(i / 40)], [x + (en * i) / 40, t]]); for (let q = z - 4; q > t + 14; q -= 9) cz(0.22, [[k1 + 12, q], [k2 - 12, q]]); }
      else if (tip === 8) { const d = y + by * 0.3; cz(0.9, [[x - 8, d], [x + en / 2, y], [x + en + 8, d]], true, 1.6); cz(0.5, [[x + 14, d - 6], [x + en / 2, y + 12], [x + en - 14, d - 6]], true); yay(0.6, x + en / 2, d - (d - y) * 0.36, Math.min(12, (d - y) * 0.2), 0, 7); kutu(0.85, x - 4, d, en + 8, 12, 1.3); const nk = 6; for (let i = 0; i < nk; i++) { const k = x + 8 + ((en - 28) / (nk - 1)) * i; kutu(0.75, k, d + 18, 12, z - d - 36); kutu(0.6, k - 3, d + 12, 18, 6); kutu(0.6, k - 3, z - 18, 18, 6); [4, 8].forEach((q) => cz(0.35, [[k + q, d + 18], [k + q, z - 18]])); } [[0, 12], [6, 6], [12, 0]].forEach(([d2, q]) => cz(0.7, [[x - d2, z - q], [x + en + d2, z - q]])); }
      else if (tip === 9) { const nk = Math.max(6, Math.floor(by / 14)); const sol = [], sag = []; for (let i = 0; i <= nk; i++) { const u = i / nk, g2 = (en / 2) * (1 - 0.35 * u), m = x + en / 2 + Math.sin(u * 5) * en * 0.1; sol.push([m - g2, z - by * u]); sag.push([m + g2, z - by * u]); cz(0.42, [sol[i], sag[i]]); if (i) { cz(0.34, [sol[i - 1], sag[i]]); if (i % 2) cz(0.24, [sag[i - 1], sol[i]]); } } cz(0.9, sol, false, 1.6); cz(0.9, sag, false, 1.6); cz(0.9, [sol[nk], sag[nk]], false, 1.6); }
      else { const kd = tip === 2 ? [[0, 1], [0.14, 0.72], [0.28, 0.42]] : [[0, 1]]; kd.forEach(([a, o2], i) => { const x1 = x + en * a, e1 = en * (1 - 2 * a), u = z - by * (1 - (i ? 0 : 0)) * (i ? [0, 0.8, 1][i] : kd.length > 1 ? 0.55 : 1), al = i ? z - by * [0.55, 0.8][i - 1] : z; kutu(0.9, x1, u, e1, al - u, 1.6); for (let k = al - kat; k > u + 4; k -= kat) { cz(0.42, [[x1, k], [x1 + e1, k]]); if (tip !== 5) for (let q = x1 + 8; q < x1 + e1 - 8; q += 13) kutu(0.3, q, k + 4, 7, 7); } if (tip === 5) for (let q = x1 + 9; q < x1 + e1; q += 9) cz(0.32, [[q, al], [q, u]]); }); }
      if (n % 2 === 0) olcu(x, x + en, Math.max(18, y - (tip === 1 ? 60 : 18))); if (n % 3 === 0) { const ky = z - by; cz(0.6, [[x - 16, ky], [x - 2, ky]]); cz(0.7, [[x - 14, ky], [x - 9, ky - 7], [x - 4, ky]], true); yaz(`+${(by / 6).toFixed(2).replace('.', ',')}`, x - 14, ky - 11, 0.65); }
      x += en + ara(16, 40); n++;
    }
    // Zemin, temel ve kazıklar
    cz(0.95, [[0, z], [w, z]], false, 2); for (let q = -10; q < w; q += 13) cz(0.35, [[q, z + 13], [q + 13, z]]); for (let q = 40; q < w; q += 92) { kutu(0.55, q, z + 14, 26, 7); cz(0.45, [[q + 7, z + 21], [q + 7, z + 44]]); cz(0.45, [[q + 19, z + 21], [q + 19, z + 44]]); }
    // Alt bölüm: her biri farklı plan, kesit veya detay
    const py = z + 78, pb = Math.max(110, h - py - 46);
    const duvar = (x1, y1, x2, y2) => { const d = Math.abs(x2 - x1) > Math.abs(y2 - y1) ? [0, 4] : [4, 0]; cz(0.8, [[x1, y1], [x2, y2]], false, 1.3); cz(0.6, [[x1 + d[0], y1 + d[1]], [x2 + d[0], y2 + d[1]]]); };
    const kapi = (x, y, q, a) => { yay(0.6, x, y, q, a, a + Math.PI / 2); cz(0.6, [[x, y], [x + Math.cos(a) * q, y + Math.sin(a) * q]]); };
    const agac = (x, y, q) => { yay(0.6, x, y, q, 0, 7); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; cz(0.4, [[x, y], [x + Math.cos(a) * q * 0.8, y + Math.sin(a) * q * 0.8]]); } };
    const tara = (a, x, y, en, b, ad = 9) => { g.save(); g.beginPath(); g.rect(x, y, en, b); g.clip(); for (let q = -b; q < en; q += ad) cz(a, [[x + q, y + b], [x + q + b, y]]); g.restore(); };
    const oval = (a, x, y, rx, ry) => { g.globalAlpha = a; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.stroke(); };
    const PLAN = [
      ['ŞUBE KAT PLANI', 400, (px, pw) => {
        const kol = [0, 0.26, 0.5, 0.74, 1], sat = [0, 0.46, 1];
      [0, 5].forEach((d) => kutu(0.9, px + d, py + d, pw - 2 * d, pb - 2 * d, 1.5)); kol.slice(1, 4).forEach((k, i) => { const wx = px + pw * k; [0, 4].forEach((d) => { cz(0.75, [[wx + d, py + 5], [wx + d, py + pb * 0.46 - (i === 1 ? 0 : 24)]]); cz(0.75, [[wx + d, py + pb * 0.62], [wx + d, py + pb - 5]]); }); yay(0.6, wx, py + pb * 0.46 - 24, 24, 0, Math.PI / 2); cz(0.6, [[wx, py + pb * 0.46 - 24], [wx + 24, py + pb * 0.46 - 24]]); });
      [0.46, 0.62].forEach((k) => cz(0.7, [[px + 5, py + pb * k], [px + pw * 0.26 - 26, py + pb * k]])); [0.46, 0.62].forEach((k) => cz(0.7, [[px + pw * 0.26, py + pb * k], [px + pw - 5, py + pb * k]]));
      for (let i = 0; i < 9; i++) cz(0.55, [[px + pw * 0.52 + i * 9, py + pb * 0.62], [px + pw * 0.52 + i * 9, py + pb - 5]]); cz(0.6, [[px + pw * 0.52, py + pb * 0.81], [px + pw * 0.52 + 72, py + pb * 0.81]]);
      kol.forEach((k, i) => { const kx = px + pw * k; g.setLineDash([9, 4, 2, 4]); cz(0.4, [[kx, py - 20], [kx, py + pb + 10]]); g.setLineDash([]); yay(0.8, kx, py - 29, 9, 0, 7); yaz('ABCDE'[i], kx, py - 25.5, 0.9); sat.forEach((s2) => { g.globalAlpha = 0.8; g.fillRect(kx - 3, py + pb * s2 - 3, 6, 6); }); });
      yaz('ŞUBE HOLÜ', px + pw * 0.38, py + pb * 0.26); yaz('OFİS', px + pw * 0.13, py + pb * 0.26); yaz('ARŞİV', px + pw * 0.87, py + pb * 0.26); yaz('KASA', px + pw * 0.13, py + pb * 0.84);
      }],
      ['KONUT PLANI', 380, (px, pw) => { const X = (k) => px + pw * k, Y = (k) => py + pb * k; [0, 5].forEach((d) => kutu(0.9, px + d, py + d, pw - 2 * d, pb - 2 * d, 1.5)); duvar(X(0.55), Y(0), X(0.55), Y(0.38)); duvar(X(0.55), Y(0.52), X(0.55), Y(1)); duvar(X(0.55), Y(0.56), X(1), Y(0.56)); duvar(X(0), Y(0.66), X(0.36), Y(0.66)); duvar(X(0.36), Y(0.66), X(0.36), Y(1)); duvar(X(0.8), Y(0.56), X(0.8), Y(1)); kapi(X(0.55), Y(0.38), pb * 0.13, 0); kapi(X(0.36), Y(0.66), pb * 0.13, 0);
        kutu(0.7, X(0.66), Y(0.12), pw * 0.2, pb * 0.3); cz(0.5, [[X(0.66), Y(0.22)], [X(0.86), Y(0.22)]]); [0.675, 0.77].forEach((k) => kutu(0.5, X(k), Y(0.14), pw * 0.075, pb * 0.06)); kutu(0.6, X(0.06), Y(0.1), pw * 0.2, pb * 0.1); kutu(0.6, X(0.06), Y(0.2), pw * 0.06, pb * 0.22); oval(0.6, X(0.36), Y(0.36), pw * 0.055, pb * 0.1); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; kutu(0.45, X(0.36) + Math.cos(a) * pw * 0.082 - 5, Y(0.36) + Math.sin(a) * pb * 0.16 - 5, 10, 10); }
        [0, 1, 2, 3].forEach((i) => yay(0.6, X(0.06) + (i % 2) * 13, Y(0.76) + (i >> 1) * 13, 4.5, 0, 7)); kutu(0.6, X(0.03), Y(0.71), pw * 0.24, pb * 0.13); kutu(0.7, X(0.83), Y(0.62), pw * 0.13, pb * 0.13); oval(0.5, X(0.895), Y(0.685), pw * 0.045, pb * 0.045); yay(0.6, X(0.87), Y(0.88), 7, 0, 7); yaz('SALON', X(0.41), Y(0.13)); yaz('YATAK ODASI', X(0.76), Y(0.5)); yaz('MUTFAK', X(0.2), Y(0.93)); yaz('BANYO', X(0.9), Y(0.82)); yaz('ÇALIŞMA', X(0.68), Y(0.8)); }],
      ['OTOPARK PLANI', 420, (px, pw) => { kutu(0.9, px, py, pw, pb, 1.5); const nk = 9, g1 = pw / nk, d = pb * 0.32; [[0, 1], [1, -1]].forEach(([k, yn]) => { const y0 = py + pb * k; for (let i = 1; i < nk; i++) cz(0.7, [[px + g1 * i, y0], [px + g1 * i, y0 + yn * d]]); for (let i = 0; i < nk; i++) { if (r() < 0.38) { yaz(String(i + 1 + k * nk).padStart(2, '0'), px + g1 * (i + 0.5), y0 + yn * d * 0.5 + 3, 0.6); continue; } const ax = px + g1 * i + g1 * 0.2, ae = g1 * 0.6, ay = Math.min(y0, y0 + yn * d) + d * 0.12, ab = d * 0.76; kutu(0.65, ax, ay, ae, ab); kutu(0.45, ax + 3, ay + ab * 0.25, ae - 6, ab * 0.42); cz(0.4, [[ax, ay + ab * 0.16], [ax + ae, ay + ab * 0.16]]); } });
        g.setLineDash([12, 8]); cz(0.55, [[px + 10, py + pb / 2], [px + pw - 10, py + pb / 2]]); g.setLineDash([]); [0.25, 0.7].forEach((k) => { const ox = px + pw * k; cz(0.8, [[ox, py + pb * 0.42], [ox + 34, py + pb * 0.42]], false, 1.4); cz(0.8, [[ox + 26, py + pb * 0.42 - 5], [ox + 34, py + pb * 0.42], [ox + 26, py + pb * 0.42 + 5]]); cz(0.8, [[ox + 34, py + pb * 0.58], [ox, py + pb * 0.58]], false, 1.4); cz(0.8, [[ox + 8, py + pb * 0.58 - 5], [ox, py + pb * 0.58], [ox + 8, py + pb * 0.58 + 5]]); }); }],
      ['A–A KESİTİ', 340, (px, pw) => { const nk = Math.max(3, Math.min(5, Math.round(pb / 62))), kb = (pb * 0.84) / nk, t = py + pb * 0.16; cz(0.9, [[px - 10, t], [px + pw / 2, py], [px + pw + 10, t]], false, 1.6); for (let i = 1; i < 7; i++) cz(0.45, [[px + (pw / 7) * i, t], [px + (pw / 7) * i, t - (t - py) * (1 - Math.abs(i / 3.5 - 1))]]); [px, px + pw].forEach((q) => { cz(0.9, [[q, t], [q, py + pb]], false, 1.6); });
        for (let i = 0; i <= nk; i++) { const k = t + kb * i; kutu(0.75, px, k - 3, pw, 6); tara(0.4, px, k - 3, pw, 6, 7); if (i === nk) break; const m = px + pw * 0.56; cz(0.6, [[m, k + 3], [m, k + kb - 3]]); const bs = 9, bx = pw * 0.28; const ps = [[m + 10 + (i % 2 ? bx : 0), k + kb - 3]]; for (let q = 1; q <= bs; q++) { const yn = i % 2 ? -1 : 1; ps.push([ps[ps.length - 1][0], k + kb - 3 - ((kb - 3) * q) / bs]); ps.push([ps[0][0] + (yn * bx * q) / bs, ps[ps.length - 1][1]]); } cz(0.75, ps); [0.1, 0.32].forEach((q) => { kutu(0.5, px + pw * q, k + kb * 0.62, pw * 0.13, kb * 0.05); cz(0.45, [[px + pw * (q + 0.02), k + kb * 0.67], [px + pw * (q + 0.02), k + kb - 3]]); cz(0.45, [[px + pw * (q + 0.11), k + kb * 0.67], [px + pw * (q + 0.11), k + kb - 3]]); }); yaz(`+${((nk - 1 - i) * 3.2).toFixed(2).replace('.', ',')}`, px - 24, k + kb, 0.7); } }],
      ['VAZİYET PLANI', 420, (px, pw) => { const X = (k) => px + pw * k, Y = (k) => py + pb * k; g.setLineDash([14, 5, 3, 5]); kutu(0.7, px, py, pw, pb, 1.3); g.setLineDash([]); g.save(); g.beginPath(); g.rect(px, py, pw, pb); g.clip(); for (let i = 1; i < 8; i++) oval(0.26, X(0.92), Y(0.05), pw * 0.09 * i, pb * 0.15 * i); [0, 26].forEach((d) => { g.globalAlpha = 0.75; g.lineWidth = 1.2; g.beginPath(); g.moveTo(X(-0.02), Y(0.78) + d); g.bezierCurveTo(X(0.3), Y(0.6) + d, X(0.6), Y(1) + d, X(1.02), Y(0.7) + d); g.stroke(); }); g.restore();
        [[0.08, 0.12, 0.2, 0.34], [0.36, 0.1, 0.12, 0.42], [0.58, 0.3, 0.26, 0.22]].forEach(([a, b, e, f], i) => { kutu(0.9, X(a), Y(b), pw * e, pb * f, 1.5); tara(0.4, X(a), Y(b), pw * e, pb * f); yaz('ABC'[i] + ' BLOK', X(a + e / 2), Y(b + f) + 13, 0.8); }); for (let i = 0; i < 9; i++) agac(X(0.05 + i * 0.112), Y(i % 2 ? 0.7 : 0.68) + ara(-4, 4), ara(6, 11)); }],
      ['DÖNER MERDİVEN DETAYI', 260, (px, pw) => { const q = Math.min(pw / 2, pb / 2) - 4, cx = px + pw / 2, cy = py + pb / 2, bas = ara(0, 6); [q, q - 6, q * 0.24, q * 0.18].forEach((k, i) => yay(i ? 0.6 : 0.9, cx, cy, k, 0, 7, i ? 1 : 1.5)); for (let i = 0; i < 20; i++) { const a = bas + (i / 20) * Math.PI * 1.75; cz(0.7, [[cx + Math.cos(a) * q * 0.24, cy + Math.sin(a) * q * 0.24], [cx + Math.cos(a) * (q - 6), cy + Math.sin(a) * (q - 6)]]); if (i % 3 === 0) yaz(String(i + 1), cx + Math.cos(a + 0.13) * q * 0.8, cy + Math.sin(a + 0.13) * q * 0.8 + 3, 0.7); } g.setLineDash([6, 4]); yay(0.6, cx, cy, q * 0.6, bas, bas + Math.PI * 1.7); g.setLineDash([]); cz(0.4, [[cx - q - 14, cy], [cx + q + 14, cy]]); cz(0.4, [[cx, cy - q - 10], [cx, cy + q + 10]]); }],
      ['ÇATI MAKASI DETAYI', 440, (px, pw) => { const t = py + pb * 0.72, u = py + pb * 0.12, nk = 10; cz(0.9, [[px, t], [px + pw / 2, u], [px + pw, t]], true, 1.6); cz(0.6, [[px + 14, t - 6], [px + pw / 2, u + 10], [px + pw - 14, t - 6]], true); const ust = (i) => t - (t - u) * (1 - Math.abs(i / (nk / 2) - 1)); for (let i = 1; i < nk; i++) { const k = px + (pw / nk) * i; cz(0.7, [[k, t], [k, ust(i)]]); const yn = i < nk / 2 ? 1 : -1; if (i !== nk / 2) cz(0.6, [[k, t], [k + (yn * pw) / nk, ust(i + yn)]]); yay(0.8, k, t, 3.5, 0, 7); yay(0.8, k, ust(i), 3.5, 0, 7); } [px, px + pw].forEach((k) => { cz(0.8, [[k, t], [k - 9, t + 15], [k + 9, t + 15]], true); tara(0.5, k - 14, t + 15, 28, 7, 6); }); yaz('%33', px + pw * 0.2, py + pb * 0.4, 0.8, -Math.atan2(t - u, pw / 2)); }],
      ['KONFERANS SALONU', 340, (px, pw) => { kutu(0.9, px, py, pw, pb, 1.5); const cx = px + pw / 2, cy = py + pb * 0.04, R0 = Math.min(pw * 0.48, pb * 0.9); cz(0.8, [[cx - pw * 0.2, py + pb * 0.1], [cx + pw * 0.2, py + pb * 0.1], [cx + pw * 0.15, py + pb * 0.22], [cx - pw * 0.15, py + pb * 0.22]], true, 1.4); yaz('SAHNE', cx, py + pb * 0.18); for (let q = R0 * 0.38; q <= R0; q += Math.max(13, R0 * 0.1)) { yay(0.4, cx, cy, q, 0.35, Math.PI - 0.35); const nk = Math.floor((q * 2.4) / 13); for (let i = 0; i < nk; i++) { const a = 0.38 + ((Math.PI - 0.76) * i) / Math.max(1, nk - 1); if (Math.abs(a - Math.PI / 2) < 7 / q) continue; yay(0.65, cx + Math.cos(a) * (q - 5), cy + Math.sin(a) * (q - 5), 3.4, 0, 7); } } }],
      ['KOLON VE TEMEL DETAYI', 260, (px, pw) => { const X = (k) => px + pw * k, Y = (k) => py + pb * k; kutu(0.9, X(0.38), Y(0), pw * 0.24, pb * 0.62, 1.5); cz(0.9, [[X(0.38), Y(0.62)], [X(0.05), Y(0.76)], [X(0.05), Y(0.92)], [X(0.95), Y(0.92)], [X(0.95), Y(0.76)], [X(0.62), Y(0.62)]], false, 1.5); [0.41, 0.47, 0.53, 0.59].forEach((k) => cz(0.7, [[X(k), Y(0)], [X(k), Y(0.86)], [X(k) + (k < 0.5 ? -14 : 14), Y(0.86)]], false, 1.3)); for (let q = 0.05; q < 0.6; q += 0.07) cz(0.5, [[X(0.395), Y(q)], [X(0.605), Y(q)]]); for (let i = 0; i < 11; i++) yay(0.7, X(0.1 + i * 0.08), Y(0.885), 2.6, 0, 7); tara(0.32, X(0), Y(0.92), pw, pb * 0.08, 10); cz(0.6, [[X(0.6), Y(0.2)], [X(0.76), Y(0.12)], [X(0.98), Y(0.12)]]); yaz('Ø16 / 20', X(0.87), Y(0.12) - 5, 0.85); cz(0.6, [[X(0.41), Y(0.4)], [X(0.24), Y(0.34)], [X(0.02), Y(0.34)]]); yaz('C30/37', X(0.13), Y(0.34) - 5, 0.85); }],
      ['ÇALIŞMA ALANI YERLEŞİMİ', 400, (px, pw) => { const X = (k) => px + pw * k, Y = (k) => py + pb * k; [0, 5].forEach((d) => kutu(0.9, px + d, py + d, pw - 2 * d, pb - 2 * d, 1.5)); duvar(X(0.68), Y(0), X(0.68), Y(0.34)); duvar(X(0.68), Y(0.5), X(0.68), Y(1)); kapi(X(0.68), Y(0.34), pb * 0.14, 0); oval(0.8, X(0.84), Y(0.5), pw * 0.07, pb * 0.26); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; yay(0.6, X(0.84) + Math.cos(a) * pw * 0.1, Y(0.5) + Math.sin(a) * pb * 0.35, 5, 0, 7); } for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const mx = X(0.07 + a * 0.2), my = Y(0.1 + b * 0.3), e = pw * 0.14, f = pb * 0.08; kutu(0.75, mx, my, e, f); kutu(0.75, mx, my + f, e, f); [0.28, 0.72].forEach((k) => { yay(0.55, mx + e * k, my - 7, 4.5, 0, 7); yay(0.55, mx + e * k, my + 2 * f + 7, 4.5, 0, 7); kutu(0.45, mx + e * k - 6, my + 3, 12, 4); }); } yaz('TOPLANTI', X(0.84), Y(0.5) + 3); yaz('AÇIK OFİS', X(0.34), Y(0.96)); }],
    ];
    let ps = 0; const sr = sira || PLAN.map((_, i) => i); const planSec = () => sr[ps++ % sr.length]; let px = ara(20, 70); while (px < w - 90) {
      const [ad, en0, ciz] = PLAN[planSec()]; const pw = en0 * ara(0.9, 1.08); ciz(px, pw); olcu(px, px + pw, py + pb + 22, 24); yaz(ad, px + pw / 2, py + pb + 38, 0.95);
      if (r() < 0.4) { const cx = px + pw + 66, cy = py + pb * 0.5; [40, 33, 8].forEach((q) => yay(0.6, cx, cy, q, 0, 7)); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; cz(0.45, [[cx + Math.cos(a) * 33, cy + Math.sin(a) * 33], [cx + Math.cos(a) * (i % 6 ? 37 : 46), cy + Math.sin(a) * (i % 6 ? 37 : 46)]]); } cz(0.8, [[cx, cy - 30], [cx + 6, cy], [cx - 6, cy]], true); yaz('K', cx, cy - 50, 0.9); px += 116; }
      px += pw + ara(54, 86);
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
  let tohum = 0, planT = 0, sira = null;
  /* Her girişte başka bir birleşim: 10 çizimden ekrana sığacak kadarı seçilir. Son gösterilen birleşimler (bu tarayıcıda) tekrarlanmaz
     ve bir öncekiyle ortak çizim olabildiğince azdır. */
  function birlestir() {
    const k = Math.max(1, Math.min(6, Math.round(W / 480))); const an = (l) => l.slice(0, k).sort((a, b) => a - b).join(''); let gec = DB.LS.get('bpSon', []); if (!Array.isArray(gec)) gec = [];
    const yakin = new Set(gec.slice(0, k === 1 ? 6 : 24)); const son0 = new Set(String(gec[0] || '').split('')); let iyi = null, puan = 1e9;
    for (let d = 0; d < 40; d++) { const l = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]; for (let i = 9; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } const ortak = l.slice(0, k).filter((x) => son0.has(String(x))).length; const p = (yakin.has(an(l)) ? 100 : 0) + Math.max(0, ortak - Math.floor(k / 3)) + Math.random() * 0.5; if (p < puan) { puan = p; iyi = l; } }
    DB.LS.set('bpSon', [an(iyi)].concat(gec).slice(0, 24)); AP.birlesim = an(iyi); return iyi;
  }
  function plan(yeni) { const k = `${W}x${H}`; if (cizimVar === k && !yeni) return; if (yeni || !tohum) { tohum = 1 + Math.floor(Math.random() * 2147483000); planT = performance.now(); sira = birlestir(); } cizimVar = k; AP.tohum = tohum; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tB); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cizim(W, H, tohum, sira)); }

  /* ---------------- Fırça: farenin izi ---------------- */
  let son = null, farede = -1e9, canli = 0; // canli: izin kaç ms daha sürdüğü
  function firca(x, y, guc = 0.5, on = son, cap = 1) {
    const s = mk.width / W, q = Math.max(95, Math.min(190, W * 0.085)) * cap; const p0 = on && Math.hypot(x - on[0], y - on[1]) < 420 ? on : [x, y]; const n = Math.max(1, Math.min(14, Math.ceil(Math.hypot(x - p0[0], y - p0[1]) / 34)));
    mg.globalCompositeOperation = 'lighter';
    for (let i = 1; i <= n; i++) { const a = p0[0] + ((x - p0[0]) * i) / n, b = p0[1] + ((y - p0[1]) * i) / n; const g = mg.createRadialGradient(a * s, b * s, 0, a * s, b * s, q * s); g.addColorStop(0, `rgba(255,255,255,${guc})`); g.addColorStop(0.55, `rgba(255,255,255,${guc * 0.5})`); g.addColorStop(1, 'rgba(255,255,255,0)'); mg.fillStyle = g; mg.fillRect((a - q) * s, (b - q) * s, 2 * q * s, 2 * q * s); }
    if (cap === 1) son = [x, y]; canli = 6500;
  }
  /* ---------------- Kendiliğinden gezen küçük izler: rastgele yer, yön ve aralık; aynı anda en çok 3 ----------------
     Bir iz, bıraktığı çizim solana kadar yerini tutar. Pencere arkadayken veya 5 dakikadır hareket yokken yenisi başlamaz. */
  const IZ_EN_COK = 3, SOLMA = 2600, YENI_CIZIM = 75000; const izler = AP.izler = []; let izSira = 0;
  const bosYer = () => { let p = [0, 0]; for (let i = 0; i < 6; i++) { p = [W * (0.04 + Math.random() * 0.92), H * (0.06 + Math.random() * 0.88)]; const e = document.elementFromPoint(p[0], p[1]); if (!e || !e.closest('.card, .sidebar, .topbar, .gr-kart, .as-panel, .nt-panel')) break; } return p; };
  function gezdir(z, dt) {
    for (let i = izler.length - 1; i >= 0; i--) if (z > izler[i].bit + SOLMA) izler.splice(i, 1);
    const etkin = document.hasFocus() && performance.now() - hareket < 300000; const degis = z - planT > YENI_CIZIM;
    if (degis && !izler.some((k) => z < k.bit) && z - farede > 4000) { canli = Math.min(canli, 2200); if (canli <= 0) { izler.length = 0; plan(true); } } // izler solunca yeni çizime geçilir
    else if (etkin && !degis && !tanitim && z > izSira && izler.length < IZ_EN_COK) { const [x, y] = bosYer(); izler.push({ x, y, aci: Math.random() * 6.283, don: (Math.random() - 0.5) * 2.4, dal: Math.random() * 6.283, hiz: 130 + Math.random() * 170, cap: 0.42 + Math.random() * 0.2, bas: z, bit: z + 1300 + Math.random() * 1900 }); izSira = z + 500 + Math.random() * 2600; }
    izler.forEach((k) => { if (z >= k.bit) return; const on = [k.x, k.y], sn = dt / 1000; k.aci += (k.don + Math.sin((z - k.bas) / 420 + k.dal) * 1.6) * sn; k.x += Math.cos(k.aci) * k.hiz * sn; k.y += Math.sin(k.aci) * k.hiz * sn; if (k.x < 0 || k.x > W) k.aci = Math.PI - k.aci; if (k.y < 0 || k.y > H) k.aci = -k.aci; k.x = Math.max(0, Math.min(W, k.x)); k.y = Math.max(0, Math.min(H, k.y)); firca(k.x, k.y, 0.012 * dt * Math.min(1, (z - k.bas) / 350, (k.bit - z) / 350 + 0.15), on, k.cap); });
  }
  AP.firca = firca; AP.cizim = cizim; AP.yenile = () => { if (cv) { bos = false; tanitildi = false; if (!evde()) sil(); uyan(); } };
  const iz = (x, y, hedef) => { if (!cv || !W || AZ_HAREKET.matches || !evde()) return; if (hedef && hedef.closest && hedef.closest('.gr-kart')) { son = null; return; } // giriş kartının üzerinde çalışmaz
    plan(); firca(x, y); tanitim = 0; farede = performance.now(); uyan(); };
  window.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') iz(e.clientX, e.clientY, e.target); }, { passive: true }); window.addEventListener('touchmove', (e) => { const p = e.touches[0]; if (p) iz(p.clientX, p.clientY, document.elementFromPoint(p.clientX, p.clientY)); }, { passive: true }); window.addEventListener('touchstart', (e) => { son = null; const p = e.touches[0]; if (p) iz(p.clientX, p.clientY, document.elementFromPoint(p.clientX, p.clientY)); }, { passive: true });
  document.addEventListener('pointerleave', () => { son = null; });
  // Ana sayfa açılınca çizim bir kez kendiliğinden belirip kaybolur
  let tanitim = 0, tanitildi = false;

  /* ---------------- Çizim döngüsü: sakinken saniyede ~20 kare, iz varken tam hız ---------------- */
  let hareket = 0, tema = ''; ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((t) => window.addEventListener(t, () => { const n = performance.now(), dur = n - hareket > 120000; hareket = n; if (dur && cv) uyan(); }, { passive: true, capture: true })); ['focus', 'hashchange'].forEach((t) => window.addEventListener(t, () => { if (cv) uyan(); }));
  let onceki = 0, evdeydi = false, solT = 0, bekle = 0, raf = 0, yavas = 0, mod = '', bos = false;
  const sil = () => { mg.globalCompositeOperation = 'source-over'; mg.fillStyle = '#000'; mg.fillRect(0, 0, mk.width, mk.height); canli = 0; tanitim = 0; son = null; izler.length = 0; };
  function kare(z) {
    raf = 0; if (izler.length && !tanitim && z - farede > 1500 && z - onceki < 29) { raf = requestAnimationFrame(kare); return; } const giris = girisMi(), app = !!document.getElementById('app'), sakin = AZ_HAREKET.matches; const goster = (app || giris) && !sakin;
    kok.classList.toggle('arkaplan-var', goster); kok.classList.toggle('arkaplan-giris', goster && giris); kok.classList.toggle('blueprint-acik', goster && app && acik());
    if (!goster || document.hidden) { if (W && !goster) { sil(); mod = ''; } if (!document.hidden) zamanla(1500); return; } // gizli sekmede durur; görünür olunca uyanır
    // Pencere odakta değilken veya 2 dakikadır hareket yokken son kare ekranda kalır, yeniden çizilmez (işlemci ve pil)
    if (!giris && mod === 'portal' && canli <= 0 && !tanitim && W === innerWidth && H === innerHeight && tema === kok.dataset.theme && evde() === evdeydi && (!document.hasFocus() || performance.now() - hareket > 120000)) { zamanla(1000); return; } tema = kok.dataset.theme;
    if (W !== innerWidth || H !== innerHeight || !W) { boyut(); bos = false; } const koyu = kok.dataset.theme === 'dark'; const m = giris ? 'giris' : 'portal'; if (mod !== m) { mod = m; tanitildi = false; evdeydi = false; bos = false; sil(); }
    const dt = Math.min(120, z - (onceki || z)); onceki = z; const ev = evde();
    if (ev && !evdeydi && W) { if (canli > 0) sil(); plan(true); } if (!ev) izler.length = 0; evdeydi = ev; // ekrana her dönüşte başka bir çizim
    if (ev && !tanitildi) { tanitildi = true; tanitim = z + 700; plan(); son = null; } if (tanitim && ev && z > tanitim) { const p = (z - tanitim) / 1900; if (p >= 1) { tanitim = 0; son = null; } else firca(W * (1.02 - p * 0.95), H * (0.2 + 0.13 * Math.sin(p * 7)), 0.42); }
    if (ev) gezdir(z, dt);
    // Giriş ekranında iz yokken çizilecek bir şey yoktur: boş kare bir kez çizilir, fare gelene kadar beklenir
    if (giris && canli <= 0 && !tanitim) { if (bos) { zamanla(700); return; } bos = true; } else bos = false;
    if (canli > 0) { if (!ev) canli = Math.min(canli, 700); canli -= dt; mg.globalCompositeOperation = 'source-over'; const sn = canli <= 0; mg.fillStyle = `rgba(0,0,0,${sn ? 1 : Math.max(0.006, 1 - Math.exp(-dt / (ev ? 1500 : 220)))})`; mg.fillRect(0, 0, mk.width, mk.height);
      if (!sn && z - solT > 40) { solT = z; mg.globalCompositeOperation = 'difference'; mg.fillStyle = 'rgb(1,1,1)'; mg.fillRect(0, 0, mk.width, mk.height); } } // 8 bit yuvarlamada takılan soluk izler de silinir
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