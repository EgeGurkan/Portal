/* =========================================================
   Performans ve İş Yükü (yalnızca yöneticiler)
   Projelerdeki m² ve proje (tadilat) türüne göre çalışanlara düşen yük hesaplanır:
   Yük puanı = Tür katsayısı × m² çarpanı × Rol katsayısı   (m² çarpanı = en az 1, her “m² birimi” için 1)
   Katsayılar ayarlanabilir; her hafta yükler kaydedilir ve önceki haftayla karşılaştırılır.
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, fmtInt, fmtNum, fmtDate, badge, toast, modal, drawer } = UI;
  const LS = DB.LS;
  const TUR_DEF = { 'Kapsamlı Tadilat': 2, 'Kısmi Tadilat': 1, Revizyon: 0.5, 'Bakım-Onarım': 0.25, Arge: 1, 'Satın Alma': 0.15, 'Yeni Yer İnceleme / Değerlendirme': 1 };
  const ROL = [['mimar', 'Mimar', 1], ['insaatMuh', 'İnşaat Müh.', 0.6], ['elektrikMuh', 'Elektrik Müh.', 0.6], ['makinaMuh', 'Makine Müh.', 0.6], ['tekniker', 'Saha Teknikeri', 0.8]];
  const AKTIF = ['Devam Ediyor', 'Proje Tanımlandı', 'Beklemede'];
  const TUR_RENK = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)'];
  const cfg = () => { const c = LS.get('perf.ayar', {}) || {}; const ct = Object.fromEntries(Object.entries(c.tur || {}).filter(([k]) => !(DB.PROJE_TUR_ESKI || {})[k])); return { tur: { ...TUR_DEF, ...ct }, rol: { ...Object.fromEntries(ROL.map(([k, , v]) => [k, v])), ...(c.rol || {}) }, birim: Number(c.birim) || 200, kapasite: Number(c.kapasite) || 12 }; };
  const today = () => DB.iso(DB.TODAY);
  const turlar = () => [...new Set(DB.projeler.map((p) => p.tur).filter(Boolean))].sort((a, b) => (cfg().tur[b] || 0) - (cfg().tur[a] || 0));

  // Proje başına puan ve kişi bazında toplam
  function puan(p, c = cfg()) { return (c.tur[p.tur] == null ? 0.5 : c.tur[p.tur]) * Math.max(1, (Number(p.m2) || 0) / c.birim); }
  function compute({ kapsam = 'aktif', yil = '', rol = '', tur = '' } = {}) {
    const c = cfg(); const t = today();
    let P = DB.projeler.filter((p) => p.statu !== 'Proje İptal');
    if (kapsam === 'aktif') P = P.filter((p) => AKTIF.includes(p.statu));
    else if (kapsam === 'yil') P = P.filter((p) => String(p.baslangic || '').startsWith(yil));
    if (tur) P = P.filter((p) => p.tur === tur);
    const kisi = new Map();
    P.forEach((p) => {
      const pp = puan(p, c);
      ROL.forEach(([k, l]) => {
        if (rol && rol !== k) return; const ad = p[k]; if (!ad) return;
        const r = kisi.get(ad) || { ad, roller: new Set(), proje: 0, aktif: 0, tadilat: 0, m2: 0, yuk: 0, gec: 0, tamam: 0, turYuk: {}, projeler: [] };
        const y = pp * (c.rol[k] == null ? 1 : c.rol[k]);
        r.roller.add(l); r.yuk += y; r.turYuk[p.tur] = (r.turYuk[p.tur] || 0) + y;
        // Aynı projede birden çok rolü olan kişide proje ve m² bir kez sayılır; yük her rol için eklenir
        if (!r.projeler.some((x) => x.p === p)) {
          r.proje++; r.m2 += Number(p.m2) || 0; if (AKTIF.includes(p.statu)) r.aktif++; if (DB.isTadilat(p.tur)) r.tadilat++;
          if (p.statu === 'Proje Tamamlandı') r.tamam++; if (AKTIF.includes(p.statu) && p.hedefBitis && p.hedefBitis < t) r.gec++;
        }
        r.projeler.push({ p, rol: l, yuk: y });
        kisi.set(ad, r);
      });
    });
    const rows = [...kisi.values()].map((r) => {
      const u = DB.kullanicilar.find((x) => x.ad === r.ad) || {};
      return { ...r, roller: [...r.roller].join(', '), birim: u.ekip || u.birim || '', unvan: u.unvan || u.rol || '', yuk: Math.round(r.yuk * 10) / 10, m2: Math.round(r.m2), doluluk: Math.round((r.yuk / c.kapasite) * 100) };
    }).sort((a, b) => b.yuk - a.yuk);
    return { rows, P, c };
  }

  // Haftalık takip: her hafta (Pazartesi) aktif yükler kaydedilir; son 12 hafta saklanır
  const haftaBasi = () => { const d = new Date(DB.TODAY); while (d.getDay() !== 1) d.setDate(d.getDate() - 1); return DB.iso(d); };
  function kaydet() {
    const g = LS.get('perf.gecmis', []) || []; const hb = haftaBasi(); if (g.some((x) => x.hafta === hb)) return g;
    const { rows } = compute({ kapsam: 'aktif' }); g.push({ hafta: hb, yuk: Object.fromEntries(rows.map((r) => [r.ad, r.yuk])) });
    const out = g.sort((a, b) => (a.hafta < b.hafta ? -1 : 1)).slice(-12); LS.set('perf.gecmis', out); return out;
  }

  function ayarDialog(onDone) {
    const c = cfg(); const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn btn-ghost" data-def style="margin-right:auto">Varsayılana Dön</button><button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('save', 'sm')}Kaydet</button>`;
    const m = modal({ title: 'Yük Hesabı Katsayıları', icon: 'sliders', wide: true, body: `<p class="muted" style="margin-top:0">Yük puanı = <b>Tür katsayısı</b> × <b>m² çarpanı</b> × <b>Rol katsayısı</b>. m² çarpanı en az 1'dir ve her m² birimi için 1 artar (ör. birim 200 m² ise 600 m²'lik iş 3 kat yük getirir).</p>
      <div class="grid g-2" style="gap:16px"><div><b>Proje / tadilat türü</b>${turlar().map((t) => `<div class="field row-field"><label>${esc(t)}</label><input class="input" type="number" step="0.1" min="0" data-tur="${esc(t)}" value="${c.tur[t] == null ? 0.5 : c.tur[t]}"></div>`).join('')}</div>
      <div><b>Rol</b>${ROL.map(([k, l]) => `<div class="field row-field"><label>${l}</label><input class="input" type="number" step="0.1" min="0" data-rol="${k}" value="${c.rol[k]}"></div>`).join('')}
      <b style="display:block;margin-top:12px">Genel</b><div class="field row-field"><label>m² birimi</label><input class="input" type="number" min="10" step="10" id="pf_b" value="${c.birim}"></div><div class="field row-field"><label>Kişi başı kapasite (puan, %100)</label><input class="input" type="number" min="1" step="1" id="pf_k" value="${c.kapasite}"></div></div></div>`, foot });
    const q = (s) => m.el.querySelector(s);
    foot.querySelector('[data-def]').onclick = () => { LS.del('perf.ayar'); m.close(); toast('Katsayılar varsayılana döndü'); onDone(); };
    foot.querySelector('[data-ok]').onclick = () => {
      const tur = {}; m.el.querySelectorAll('[data-tur]').forEach((i) => { tur[i.dataset.tur] = Math.max(0, Number(i.value) || 0); });
      const rol = {}; m.el.querySelectorAll('[data-rol]').forEach((i) => { rol[i.dataset.rol] = Math.max(0, Number(i.value) || 0); });
      LS.set('perf.ayar', { tur, rol, birim: Math.max(1, Number(q('#pf_b').value) || 200), kapasite: Math.max(1, Number(q('#pf_k').value) || 12) }); m.close(); toast('Katsayılar kaydedildi'); onDone();
    };
  }

  function kisiDrawer(r) {
    const rows = r.projeler.slice().sort((a, b) => b.yuk - a.yuk);
    drawer({ title: esc(r.ad), icon: 'user', body: `<div class="grid g-2" style="margin-bottom:14px">${PAGES.kpi('Yük Puanı', fmtNum(r.yuk, 1), { ic: 'chart', foot: `Kapasitenin %${r.doluluk}'i` })}${PAGES.kpi('Toplam m²', fmtInt(r.m2), { ic: 'layers', foot: `${r.proje} proje · ${r.tadilat} tadilat` })}</div>
      <div class="mini-wrap"><table class="mini"><thead><tr><th>Proje</th><th>Tür</th><th>Rol</th><th class="right">m²</th><th>Statü</th><th class="right">Puan</th></tr></thead><tbody>${rows.map((x) => `<tr class="click" data-go="${esc(x.p.kod)}"><td><span class="cell-link">${esc(x.p.kod)}</span><br><small class="muted">${esc(x.p.ad)}</small></td><td>${esc(x.p.tur)}</td><td>${esc(x.rol)}</td><td class="right num">${fmtInt(Math.round(x.p.m2 || 0))}</td><td>${badge(x.p.statu)}</td><td class="right num">${fmtNum(x.yuk, 1)}</td></tr>`).join('')}</tbody></table></div>` })
      .el.addEventListener('click', (e) => { const t = e.target.closest('[data-go]'); if (t) location.hash = `#/r/proje/${t.dataset.go}`; });
  }

  function render(root, params = {}) {
    if (!APP.isYonetici()) { root.innerHTML = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'Performans ve İş Yükü' }])}<div class="empty card" style="padding:40px">${icon('lock', 'lg')}<h3>Bu ekran yöneticilere açıktır</h3><p class="muted">Performans ve iş yükü verileri yalnızca yönetici rollerindeki kullanıcılar tarafından görüntülenir.</p></div>`; return; }
    const gecmis = kaydet();
    const yillar = [...new Set(DB.projeler.map((p) => String(p.baslangic || '').slice(0, 4)).filter(Boolean))].sort().reverse();
    const st = { kapsam: params.kapsam || 'aktif', yil: params.yil || yillar[0] || '', rol: params.rol || '', tur: params.tur || '', q: '' };
    root.innerHTML = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'İnşaat Yönetimi' }, { label: 'Performans ve İş Yükü' }])}
      <div class="page-head"><div><h1>Performans ve İş Yükü</h1><div class="sub">Tadilat m²'si ve proje türüne göre çalışanlara düşen yük · yalnızca yöneticiler görür</div></div><div class="actions"><button class="btn" data-ayar>${icon('sliders', 'sm')}Katsayılar</button><button class="btn" data-xls>${icon('download', 'sm')}Excel'e Aktar</button></div></div>
      <div class="card" style="margin-bottom:16px"><div class="card-body pf-filters">
        <div class="field"><label>Kapsam</label><select class="select" data-f="kapsam"><option value="aktif">Aktif projeler</option><option value="yil">Başlangıç yılına göre</option><option value="tum">Tüm projeler</option></select></div>
        <div class="field" data-yilw><label>Yıl</label><select class="select" data-f="yil">${yillar.map((y) => `<option>${y}</option>`).join('')}</select></div>
        <div class="field"><label>Rol</label><select class="select" data-f="rol"><option value="">Tüm roller</option>${ROL.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
        <div class="field"><label>Proje Türü</label><select class="select" data-f="tur"><option value="">Tüm türler</option>${turlar().map((t) => `<option>${esc(t)}</option>`).join('')}</select></div>
        <div class="field"><label>Kişi Ara</label><input class="input" data-f="q" placeholder="Ad soyad"></div>
      </div></div><div data-body></div>`;
    root.querySelectorAll('[data-f]').forEach((i) => { i.value = st[i.dataset.f]; });
    const body = root.querySelector('[data-body]');
    let cur = null;
    function draw() {
      root.querySelector('[data-yilw]').style.display = st.kapsam === 'yil' ? '' : 'none';
      const { rows: all, P, c } = compute(st);
      const rows = st.q ? all.filter((r) => UI.norm(r.ad).includes(UI.norm(st.q))) : all; cur = rows;
      const T = turlar(); const top = Math.max(1, ...rows.map((r) => r.yuk));
      const ort = rows.length ? all.reduce((s, r) => s + r.yuk, 0) / all.length : 0;
      const asiri = all.filter((r) => r.doluluk > 100).length;
      const onceki = gecmis.length > 1 ? gecmis[gecmis.length - 2] : null;
      const tadM2 = P.filter((p) => DB.isTadilat(p.tur)).reduce((s, p) => s + (Number(p.m2) || 0), 0);
      body.innerHTML = `<div class="grid g-4" style="margin-bottom:16px">${PAGES.kpi('Projeler', fmtInt(P.length), { ic: 'crane', foot: `${P.filter((p) => DB.isTadilat(p.tur)).length} tadilat` })}${PAGES.kpi('Tadilat m²', fmtInt(Math.round(tadM2)), { ic: 'layers', foot: `Toplam ${fmtInt(Math.round(P.reduce((s, p) => s + (Number(p.m2) || 0), 0)))} m²` })}${PAGES.kpi('Kişi Başı Ortalama Yük', fmtNum(ort, 1), { ic: 'users', foot: `${all.length} çalışan · kapasite ${c.kapasite} puan` })}${PAGES.kpi('Kapasite Üstü', fmtInt(asiri), { ic: 'alert', tone: asiri ? 'danger' : 'success', foot: asiri ? 'Yükü %100\'ü aşan çalışan' : 'Herkes kapasite içinde' })}</div>
        <div class="card" style="margin-bottom:16px"><div class="card-head"><h3>${icon('chart')} Çalışan Bazında Yük</h3><div class="legend pf-legend">${T.map((t, i) => `<span><i style="background:${TUR_RENK[i % 8]}"></i>${esc(t)}</span>`).join('')}</div></div>
        <div class="mini-wrap"><table class="mini pf-table"><thead><tr><th>Çalışan</th><th>Rol</th><th class="right">Aktif / Toplam</th><th class="right">Tadilat</th><th class="right">m²</th><th style="min-width:200px">Türe Göre Yük</th><th class="right">Puan</th><th class="right">Doluluk</th><th class="right">Hafta Farkı</th><th class="right">Geciken</th></tr></thead><tbody>
        ${rows.map((r) => { const fark = onceki && onceki.yuk[r.ad] != null && st.kapsam === 'aktif' && !st.rol && !st.tur ? Math.round((r.yuk - onceki.yuk[r.ad]) * 10) / 10 : null; const dl = r.doluluk > 100 ? 'danger' : r.doluluk > 80 ? 'warning' : 'success';
          return `<tr class="click" data-kisi="${esc(r.ad)}"><td><b>${esc(r.ad)}</b>${r.unvan ? `<br><small class="muted">${esc(r.unvan)}</small>` : ''}</td><td>${esc(r.roller)}</td><td class="right num">${r.aktif} / ${r.proje}</td><td class="right num">${r.tadilat}</td><td class="right num">${fmtInt(r.m2)}</td>
          <td><div class="pf-bar" style="width:${Math.max(4, (r.yuk / top) * 100)}%">${T.map((t, i) => (r.turYuk[t] ? `<i style="width:${(r.turYuk[t] / Math.max(0.01, Object.values(r.turYuk).reduce((s, x) => s + x, 0))) * 100}%;background:${TUR_RENK[i % 8]}" title="${esc(t)}: ${fmtNum(r.turYuk[t], 1)} puan"></i>` : '')).join('')}</div></td>
          <td class="right num"><b>${fmtNum(r.yuk, 1)}</b></td><td class="right">${badge(`%${r.doluluk}`, dl)}</td><td class="right num">${fark == null ? '<span class="muted">—</span>' : fark === 0 ? '0' : `<span style="color:var(--${fark > 0 ? 'danger' : 'success'})">${fark > 0 ? '▲' : '▼'} ${fmtNum(Math.abs(fark), 1)}</span>`}</td><td class="right num">${r.gec ? `<span style="color:var(--danger);font-weight:600">${r.gec}</span>` : '0'}</td></tr>`; }).join('') || '<tr><td colspan="10" class="empty">Kayıt yok</td></tr>'}
        </tbody></table></div></div>
        <div class="grid g-2"><div data-c1></div><div data-c2></div></div>`;
      // Türe göre toplam yük ve haftalık takip grafiği
      const c1 = PAGES.card('Türe Göre Toplam Yük', UI.hbar(T.map((t, i) => ({ label: t, value: Math.round(all.reduce((s, r) => s + (r.turYuk[t] || 0), 0) * 10) / 10, color: TUR_RENK[i % 8], metric: 'Puan' })).filter((x) => x.value), { fmt: (v) => fmtNum(v, 1) }));
      body.querySelector('[data-c1]').appendChild(c1);
      const ilk5 = all.slice(0, 5).map((r) => r.ad);
      const c2 = PAGES.card('Haftalık Takip (en yüklü 5 kişi, aktif projeler)', gecmis.length > 1 ? UI.line(gecmis.map((g) => fmtDate(g.hafta).slice(0, 5)), ilk5.map((ad) => ({ name: ad, values: gecmis.map((g) => g.yuk[ad] || 0) }))) : `<p class="muted" style="margin:0">Takip her Pazartesi kaydedilir. İlk kayıt ${fmtDate(gecmis[0] ? gecmis[0].hafta : haftaBasi())} haftası; karşılaştırma gelecek hafta görünür.</p>`);
      body.querySelector('[data-c2]').appendChild(c2);
    }
    root.querySelector('.pf-filters').addEventListener('input', (e) => { const k = e.target.dataset.f; if (!k) return; st[k] = e.target.value; draw(); });
    body.addEventListener('click', (e) => { const t = e.target.closest('[data-kisi]'); if (t) kisiDrawer(cur.find((r) => r.ad === t.dataset.kisi)); });
    root.querySelector('[data-ayar]').onclick = () => ayarDialog(draw);
    root.querySelector('[data-xls]').onclick = () => UI.exportCSV('Performans ve İş Yükü', [{ key: 'ad', label: 'Çalışan' }, { key: 'unvan', label: 'Unvan' }, { key: 'roller', label: 'Rol' }, { key: 'aktif', label: 'Aktif Proje', type: 'int' }, { key: 'proje', label: 'Toplam Proje', type: 'int' }, { key: 'tadilat', label: 'Tadilat', type: 'int' }, { key: 'm2', label: 'Toplam m²', type: 'int' }, { key: 'yuk', label: 'Yük Puanı', type: 'num' }, { key: 'doluluk', label: 'Doluluk %', type: 'int' }, { key: 'gec', label: 'Geciken', type: 'int' }, { key: 'tamam', label: 'Tamamlanan', type: 'int' }], cur);
    draw();
  }
  window.PERF = { render, compute, puan };
})();
