/* =========================================================
   Depo Menkulleri: TUTOM, ATOM ve Kule depolarındaki menkuller
   Liste · ekle / kaldır · seçilileri e-posta listesine ekle · destek hizmetlerine
   “ilgili menkullerin şubeye kaydedilmesi” maili (kopyala, e-posta uygulaması, servisle gönder)
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, fmtInt, fmtDate, badge, toast, modal, confirmBox } = UI;
  const LS = DB.LS;
  const DEPOLAR = ['TUTOM', 'ATOM', 'Kule'];
  const DEPO_AD = { TUTOM: 'TUTOM Deposu', ATOM: 'ATOM Deposu', Kule: 'Kule Deposu' };
  const KATEGORI = ['Mobilya', 'Bilgi İşlem', 'Bankacılık Ekipmanı', 'Güvenlik', 'Elektrik', 'Mekanik', 'Reklam / Tabela', 'Diğer'];
  const DURUM = ['Depoda', 'Şubeye Gönderildi', 'Kayıt Talep Edildi', 'Hurda'];
  const sepet = () => LS.get('menkul.sepet', []) || [];
  const setSepet = (l) => LS.set('menkul.sepet', [...new Set(l)]);
  const cfg = () => ({ kime: 'destek.hizmetleri@kurum.example', bilgi: '', ...(LS.get('menkul.mail', {}) || {}) });
  const yetki = () => !window.YETKI || YETKI.can('binaSube');
  const list = () => DB.menkuller || [];

  function ekleDialog(onDone, rec) { if (!yetki()) { YETKI.deny('binaSube'); return; } if (rec && window.KILIT) return KILIT.sar('menkuller', rec.menkulNo, `${rec.menkulNo} · ${rec.ad}`, () => ekleDialog0(onDone, rec)); return ekleDialog0(onDone, rec); }
  function ekleDialog0(onDone, rec) {
    if (!yetki()) { YETKI.deny('binaSube'); return; }
    const r = rec || { menkulNo: '', ad: '', kategori: 'Mobilya', depo: 'TUTOM', adet: 1, konum: '', durum: 'Depoda', not: '' };
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('save', 'sm')}${rec ? 'Kaydet' : 'Menkul Ekle'}</button>`;
    const m = modal({ title: rec ? 'Menkulü Düzenle' : 'Menkul Ekle', icon: 'box', wide: true, body: `<div class="form-grid">
      <div class="field"><label for="mk_no">Menkul No <span class="req">*</span></label><input class="input" id="mk_no" value="${esc(r.menkulNo)}" ${rec ? 'readonly' : ''} placeholder="Örn. 2026001234"></div>
      <div class="field"><label for="mk_d">Depo <span class="req">*</span></label><select class="select" id="mk_d">${DEPOLAR.map((d) => `<option value="${d}" ${d === r.depo ? 'selected' : ''}>${DEPO_AD[d]}</option>`).join('')}</select></div>
      <div class="field span-2"><label for="mk_a">Menkul Adı / Tanımı <span class="req">*</span></label><input class="input" id="mk_a" value="${esc(r.ad)}" placeholder="Örn. Gişe bankosu, 3 kişilik bekleme koltuğu"></div>
      <div class="field"><label for="mk_k">Kategori</label><select class="select" id="mk_k">${KATEGORI.map((k) => `<option ${k === r.kategori ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
      <div class="field"><label for="mk_n">Adet</label><input class="input" type="number" min="1" id="mk_n" value="${esc(r.adet)}"></div>
      <div class="field"><label for="mk_r">Depo İçi Konum</label><input class="input" id="mk_r" value="${esc(r.konum)}" placeholder="Örn. Raf B-12"></div>
      <div class="field"><label for="mk_s">Durum</label><select class="select" id="mk_s">${DURUM.map((k) => `<option ${k === r.durum ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
      <div class="field span-2"><label for="mk_t">Not</label><textarea class="textarea" id="mk_t">${esc(r.not || '')}</textarea></div></div>`, foot });
    const q = (s) => m.el.querySelector(s);
    foot.querySelector('[data-ok]').onclick = () => {
      const o = { ...r, menkulNo: q('#mk_no').value.trim(), depo: q('#mk_d').value, ad: q('#mk_a').value.trim(), kategori: q('#mk_k').value, adet: Number(q('#mk_n').value) || 1, konum: q('#mk_r').value.trim(), durum: q('#mk_s').value, not: q('#mk_t').value.trim() };
      if (!o.menkulNo) { q('#mk_no').classList.add('invalid'); toast('Menkul numarasını girin', { type: 'error' }); return; }
      if (!o.ad) { q('#mk_a').classList.add('invalid'); toast('Menkul adını girin', { type: 'error' }); return; }
      if (!rec && DB.get('menkuller', o.menkulNo)) { q('#mk_no').classList.add('invalid'); toast('Bu menkul numarası zaten kayıtlı', { type: 'error' }); return; }
      if (rec) DB.update('menkuller', o.menkulNo, o); else DB.add('menkuller', { ...o, eklenme: DB.iso(DB.TODAY), ekleyen: DB.ME.ad });
      m.close(); APP.undoToast(rec ? 'Menkul güncellendi' : `<b>${esc(o.menkulNo)}</b> ${esc(DEPO_AD[o.depo])} listesine eklendi`, () => APP.rerender()); onDone();
    };
  }

  // Destek hizmetlerine gönderilecek profesyonel mail
  function mailMetni(xs, sube) {
    const depolar = [...new Set(xs.map((x) => x.depo))];
    const subeTxt = sube ? `${sube.ad} (${sube.kod})` : '[Şube adı ve kodu]';
    const konu = `Depo Menkullerinin ${sube ? sube.ad : 'Şube'} Kayıtlarına Aktarılması Hk.`;
    const L = [];
    L.push('Sayın Destek Hizmetleri Yetkilileri,', '');
    L.push(`Kurumumuza ait ${depolar.join(', ').replace(/, ([^,]*)$/, ' ve $1')} ${depolar.length > 1 ? 'depolarında' : 'deposunda'} bulunan ve aşağıda menkul numaraları ile tanımları belirtilen ${xs.length} kalem menkul, ${subeTxt} bünyesinde kullanılmak üzere ilgili şubeye tahsis edilmiştir.`, '');
    L.push('İlgili menkullerin depo kayıtlarından düşülerek şubenin demirbaş (sabit kıymet) kayıtlarına aktarılması hususunda gereğinin yapılmasını rica ederiz.', '');
    xs.forEach((x, i) => L.push(`${i + 1}. Menkul No: ${x.menkulNo} · ${x.ad} · Adet: ${x.adet || 1} · ${DEPO_AD[x.depo] || x.depo}${x.konum ? ` (${x.konum})` : ''}`));
    L.push('', `Toplam: ${xs.length} kalem, ${fmtInt(xs.reduce((s, x) => s + (Number(x.adet) || 1), 0))} adet`, '');
    L.push('Kayıt işlemlerinin tamamlanmasının ardından tarafımıza bilgi verilmesini rica eder, iyi çalışmalar dileriz.', '', 'Saygılarımızla,', DB.ME.ad, [DB.ME.unvan, DB.ME.birim].filter(Boolean).join(' · '));
    return { konu, govde: L.join('\n') };
  }

  function mailDialog(onDone) {
    const xs = sepet().map((no) => DB.get('menkuller', no)).filter(Boolean);
    if (!xs.length) { toast('E-posta listesi boş. Önce menkul seçip “Seçilileri E-postaya Ekle”ye basın.', { type: 'warn' }); return; }
    const c = cfg(); let sube = null;
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn btn-ghost" data-copy style="margin-right:auto">${icon('copy', 'sm')}Kopyala</button><a class="btn" data-mailto>${icon('mail', 'sm')}E-posta Uygulamasında Aç</a><button class="btn btn-primary" data-send>${icon('send', 'sm')}Gönder</button>`;
    const m = modal({ title: 'Destek Hizmetlerine Menkul Kayıt Maili', icon: 'mail', wide: true, body: `<div class="form-grid">
      <div class="field"><label for="mm_k">Kime</label><input class="input" id="mm_k" value="${esc(c.kime)}"></div>
      <div class="field"><label for="mm_b">Bilgi (CC)</label><input class="input" id="mm_b" value="${esc(c.bilgi)}" placeholder="isteğe bağlı"></div>
      <div class="field span-2"><label for="mm_s">Kaydedilecek Şube <span class="req">*</span></label><input class="input" id="mm_s" list="mm_sl" placeholder="Şube adı veya kodu yazın"><datalist id="mm_sl">${DB.subeler.filter((s) => s.aktif !== false).map((s) => `<option value="${esc(s.kod)} · ${esc(s.ad)}">`).join('')}</datalist></div>
      <div class="field span-2"><label for="mm_c">Konu</label><input class="input" id="mm_c"></div>
      <div class="field span-2"><label for="mm_g">Metin</label><textarea class="textarea" id="mm_g" style="min-height:300px;font-family:inherit"></textarea></div></div>
      <label class="check" style="margin-top:6px"><input type="checkbox" id="mm_x" checked> Gönderince menkullerin durumunu “Kayıt Talep Edildi” yap ve e-posta listesini boşalt</label>`, foot });
    const q = (s) => m.el.querySelector(s);
    const fill = () => { const t = mailMetni(xs, sube); q('#mm_c').value = t.konu; q('#mm_g').value = t.govde; mt(); };
    const mt = () => { foot.querySelector('[data-mailto]').href = `mailto:${encodeURIComponent(q('#mm_k').value)}?${q('#mm_b').value ? `cc=${encodeURIComponent(q('#mm_b').value)}&` : ''}subject=${encodeURIComponent(q('#mm_c').value)}&body=${encodeURIComponent(q('#mm_g').value)}`; };
    q('#mm_s').oninput = () => { const v = q('#mm_s').value; const kod = v.split(' · ')[0].trim(); sube = DB.get('subeler', kod) || DB.subeler.find((s) => UI.norm(s.ad) === UI.norm(v)) || null; fill(); };
    m.el.addEventListener('input', (e) => { if (e.target.id !== 'mm_s') mt(); });
    fill();
    const bitti = (msg) => {
      if (window.YETKI && YETKI.isAdmin()) LS.set('menkul.mail', { kime: q('#mm_k').value.trim(), bilgi: q('#mm_b').value.trim() });
      if (q('#mm_x').checked) { xs.forEach((x) => DB.update('menkuller', x.menkulNo, { durum: 'Kayıt Talep Edildi', subeKod: sube ? sube.kod : x.subeKod || '', subeAdi: sube ? sube.ad : x.subeAdi || '', talepTarihi: DB.iso(DB.TODAY) })); setSepet([]); }
      m.close(); toast(msg); onDone();
    };
    foot.querySelector('[data-copy]').onclick = () => { UI.copyText(`Konu: ${q('#mm_c').value}\n\n${q('#mm_g').value}`); toast('Mail metni kopyalandı'); };
    foot.querySelector('[data-mailto]').addEventListener('click', (e) => { if (!sube) { e.preventDefault(); toast('Önce kaydedilecek şubeyi seçin', { type: 'warn' }); return; } setTimeout(() => bitti('E-posta uygulamasında açıldı'), 300); });
    foot.querySelector('[data-send]').onclick = async () => {
      if (!sube) { q('#mm_s').classList.add('invalid'); toast('Kaydedilecek şubeyi seçin', { type: 'error' }); return; }
      if (!q('#mm_k').value.trim()) { q('#mm_k').classList.add('invalid'); return; }
      if (!window.RAPOR || !(LS.get('rapor.mail', {}) || {}).url) { toast('E-posta servisi tanımlı değil. “E-posta Uygulamasında Aç” veya “Kopyala” ile gönderin; servis Otomatik Raporlama › E-posta Ayarları’ndan tanımlanır.', { type: 'warn', ms: 8000 }); return; }
      try { await RAPOR.sendMail([q('#mm_k').value.trim(), q('#mm_b').value.trim()].filter(Boolean).join(','), q('#mm_c').value, q('#mm_g').value); bitti('Mail destek hizmetlerine gönderildi'); } catch (e) { toast('Gönderilemedi: ' + esc(e.message), { type: 'error' }); }
    };
  }

  function render(root, params = {}) {
    const st = { depo: params.depo || '', q: '', durum: '', sel: new Set() };
    root.innerHTML = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'Otomatik Raporlama', href: '#/raporlar' }, { label: 'Depo Menkulleri' }])}
      <div class="page-head"><div><h1>Depo Menkulleri</h1><div class="sub">TUTOM, ATOM ve Kule depolarındaki menkuller · seçilenler destek hizmetlerine şubeye kayıt talebiyle e-postalanır</div></div><div class="actions"><button class="btn" data-xls>${icon('download', 'sm')}Excel'e Aktar</button><button class="btn btn-primary" data-add>${icon('plus', 'sm')}Menkul Ekle</button></div></div>
      <div class="mk-layout"><div class="mk-main">
        <div class="card" style="margin-bottom:12px"><div class="card-body mk-filters"><div class="seg" data-depo>${['', ...DEPOLAR].map((d) => `<label><input type="radio" name="mkd" value="${d}" ${d === st.depo ? 'checked' : ''}><span>${d ? DEPO_AD[d] : 'Tüm Depolar'} <b class="num" data-dc="${d}"></b></span></label>`).join('')}</div>
          <select class="select" data-durum style="max-width:200px"><option value="">Tüm durumlar</option>${DURUM.map((d) => `<option>${d}</option>`).join('')}</select>
          <input class="input" data-q placeholder="Menkul no, ad veya konum ara" style="max-width:260px"></div></div>
        <div class="card"><div class="card-head"><h3>${icon('box')} Menkuller <span class="count-pill" data-n></span></h3><div class="actions"><span class="muted" data-seln style="font-size:12.5px"></span><button class="btn btn-sm" data-toMail disabled>${icon('mail', 'sm')}Seçilileri E-postaya Ekle</button><button class="btn btn-sm btn-danger" data-del disabled>${icon('trash', 'sm')}Seçilileri Kaldır</button></div></div><div data-tbl></div></div>
      </div><aside class="card mk-basket" data-basket></aside></div>`;
    const q = (s) => root.querySelector(s);
    const rows = () => list().filter((x) => (!st.depo || x.depo === st.depo) && (!st.durum || x.durum === st.durum) && (!st.q || UI.norm(`${x.menkulNo} ${x.ad} ${x.konum} ${x.kategori}`).includes(UI.norm(st.q)))).sort((a, b) => (a.depo === b.depo ? (a.menkulNo < b.menkulNo ? -1 : 1) : DEPOLAR.indexOf(a.depo) - DEPOLAR.indexOf(b.depo)));
    function drawBasket() {
      const xs = sepet().map((no) => DB.get('menkuller', no)).filter(Boolean);
      q('[data-basket]').innerHTML = `<div class="card-head"><h3>${icon('mail')} E-posta Listesi <span class="count-pill">${xs.length}</span></h3></div><div class="card-body">${xs.length ? `<ul class="mk-blist">${xs.map((x) => `<li><div><b>${esc(x.menkulNo)}</b><small class="muted">${esc(x.ad)} · ${esc(DEPO_AD[x.depo] || x.depo)}</small></div><button class="icon-btn sm" data-brm="${esc(x.menkulNo)}" title="Listeden çıkar">${icon('x', 'sm')}</button></li>`).join('')}</ul><div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn btn-primary" data-mail>${icon('send', 'sm')}Mail Oluştur</button><button class="btn btn-ghost" data-bclr>Listeyi Boşalt</button></div>` : '<p class="muted" style="margin:0">Listeden menkul seçip “Seçilileri E-postaya Ekle”ye basın. Burada toplanan menkuller için destek hizmetlerine şubeye kayıt maili hazırlanır.</p>'}</div>`;
    }
    function draw() {
      const xs = rows(); const inB = new Set(sepet());
      DEPOLAR.concat('').forEach((d) => { const e = q(`[data-dc="${d}"]`); if (e) e.textContent = fmtInt(list().filter((x) => !d || x.depo === d).length); });
      q('[data-n]').textContent = fmtInt(xs.length);
      st.sel.forEach((no) => { if (!xs.some((x) => x.menkulNo === no)) st.sel.delete(no); });
      q('[data-tbl]').innerHTML = `<div class="mini-wrap"><table class="mini mk-table"><thead><tr><th style="width:36px"><input type="checkbox" data-all ${xs.length && xs.every((x) => st.sel.has(x.menkulNo)) ? 'checked' : ''} aria-label="Tümünü seç"></th><th>Menkul No</th><th>Menkul</th><th>Kategori</th><th>Depo</th><th>Konum</th><th class="right">Adet</th><th>Durum</th><th>Şube</th><th></th></tr></thead><tbody>${xs.slice(0, 500).map((x) => `<tr class="${st.sel.has(x.menkulNo) ? 'sel' : ''}"><td><input type="checkbox" data-s="${esc(x.menkulNo)}" ${st.sel.has(x.menkulNo) ? 'checked' : ''}></td><td class="num"><b>${esc(x.menkulNo)}</b>${inB.has(x.menkulNo) ? ` <span title="E-posta listesinde">${icon('mail', 'sm')}</span>` : ''}</td><td>${esc(x.ad)}</td><td>${esc(x.kategori)}</td><td><span class="tag">${esc(DEPO_AD[x.depo] || x.depo)}</span></td><td>${esc(x.konum || '')}</td><td class="right num">${fmtInt(x.adet || 1)}</td><td>${badge(x.durum, x.durum === 'Depoda' ? 'info' : x.durum === 'Kayıt Talep Edildi' ? 'warning' : x.durum === 'Hurda' ? 'danger' : 'success')}</td><td>${esc(x.subeAdi || '')}</td><td><button class="icon-btn sm" data-ed="${esc(x.menkulNo)}" title="Düzenle">${icon('edit', 'sm')}</button></td></tr>`).join('') || '<tr><td colspan="10" class="empty">Kayıt yok</td></tr>'}</tbody></table></div>`;
      const n = st.sel.size; q('[data-seln]').textContent = n ? `${n} seçili` : ''; q('[data-toMail]').disabled = !n; q('[data-del]').disabled = !n;
      drawBasket();
    }
    q('[data-depo]').onchange = (e) => { st.depo = e.target.value; st.sel.clear(); draw(); };
    q('[data-durum]').onchange = (e) => { st.durum = e.target.value; draw(); };
    q('[data-q]').oninput = (e) => { st.q = e.target.value; draw(); };
    root.addEventListener('change', (e) => {
      if (e.target.matches('[data-all]')) { rows().forEach((x) => (e.target.checked ? st.sel.add(x.menkulNo) : st.sel.delete(x.menkulNo))); draw(); }
      else if (e.target.dataset.s) { e.target.checked ? st.sel.add(e.target.dataset.s) : st.sel.delete(e.target.dataset.s); draw(); }
    });
    root.addEventListener('click', async (e) => {
      const ed = e.target.closest('[data-ed]'); if (ed) { ekleDialog(draw, DB.get('menkuller', ed.dataset.ed)); return; }
      const br = e.target.closest('[data-brm]'); if (br) { setSepet(sepet().filter((x) => x !== br.dataset.brm)); draw(); return; }
      if (e.target.closest('[data-bclr]')) { setSepet([]); draw(); return; }
      if (e.target.closest('[data-mail]')) { mailDialog(draw); return; }
      if (e.target.closest('[data-toMail]')) { const add = [...st.sel]; setSepet(sepet().concat(add)); toast(`${add.length} menkul e-posta listesine eklendi`); st.sel.clear(); draw(); return; }
      if (e.target.closest('[data-del]')) {
        if (!yetki()) { YETKI.deny('binaSube'); return; }
        const ids = [...st.sel]; if (!(await confirmBox('Menkulleri Kaldır', `<b>${ids.length}</b> menkul depo listesinden kaldırılacak. Geri Al ile geri getirebilirsiniz.`, 'Kaldır', true))) return;
        ids.forEach((no) => DB.remove('menkuller', no)); setSepet(sepet().filter((x) => !ids.includes(x))); st.sel.clear(); APP.undoToast(`${ids.length} menkul kaldırıldı`, () => APP.rerender()); draw();
      }
    });
    q('[data-add]').onclick = () => ekleDialog(draw);
    q('[data-xls]').onclick = () => UI.exportCSV('Depo Menkulleri', [{ key: 'menkulNo', label: 'Menkul No' }, { key: 'ad', label: 'Menkul' }, { key: 'kategori', label: 'Kategori' }, { key: 'depo', label: 'Depo' }, { key: 'konum', label: 'Konum' }, { key: 'adet', label: 'Adet', type: 'int' }, { key: 'durum', label: 'Durum' }, { key: 'subeAdi', label: 'Şube' }, { key: 'eklenme', label: 'Eklenme', type: 'date' }], rows());
    draw();
  }
  window.MENKUL = { render, mailMetni, DEPOLAR, DEPO_AD };
})();
