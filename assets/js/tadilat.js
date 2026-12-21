/* =========================================================
   Haftalık Tadilat Programı
   "Haftalık Program" çalışma kitabının portaldaki karşılığı:
   - Her hafta (varsayılan Pazartesi 12:30) proje listesinin anlık görüntüsü alınır; ayarlanabilir
   - Son iki görüntü karşılaştırılır, proje koduna göre:
       • Etap veya hizmete başlama tarihi önceden boşken girilmişse  → EKLENEN TARİH (sarı)
       • Önceden dolu olup değişmişse                                   → DEĞİŞEN TARİH (turuncu)
       • Geçen hafta olmayan ve tarihi olan yeni proje                   → EKLENEN TARİH (sarı)
       • Değişmeyen ama hizmete başlaması sınır tarihinden sonra olan    → listede, renksiz
     Sıralama: sarı, turuncu, renksiz; sonra hizmete başlama tarihi
   - Mail otomatik hazırlanır; yetkisi olanlar gönderir (e-posta servisi tanımlıysa otomatik de gönderilebilir)
   - Görüntüler tarayıcıda (IndexedDB) tutulur; saklama süresinden eskiler otomatik silinir
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, fmtDate, fmtInt, toast, modal, confirmBox } = UI;
  const LS = DB.LS;
  const T = window.TADILAT = {};
  const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const DEF = { aktif: true, gun: 1, saat: '12:30', hafta: 2, kime: '', bilgi: '', otoGonder: false };
  const cfg = () => ({ ...DEF, ...LS.get('tadilat.program', {}) });
  T.cfg = cfg;
  const COLS = [['kod', 'Proje Kodu'], ['ad', 'Proje Adı'], ['binaAdi', 'Bina Adı'], ['kullaniciKodu', 'Kullanıcı Kodu'], ['kullanici', 'Kullanıcı'], ['tur', 'Proje Türü'], ['etapTarihi', 'Etap Tarihi'], ['hizmeteBaslama', 'Hizmete Başlama Tarihi'], ['mimar', 'Mimar']];
  const MAIL_COLS = COLS.slice(1); // çalışma kitabındaki gibi B–I sütunları
  const DATE_K = ['etapTarihi', 'hizmeteBaslama'];
  const SARI = '#FFEB3B', TURUNCU = '#FFA500';

  /* ---------------- Görüntüler (IndexedDB) ---------------- */
  let SN = null;
  const load = async () => { if (!SN) SN = (await DB.KV.get('tadilat.snaps')) || []; return SN; };
  const store = async (list) => { SN = list; await DB.KV.set('tadilat.snaps', list); };
  T.snapshots = load;
  const rowsNow = () => DB.projeler.map((p) => Object.fromEntries(COLS.map(([k]) => [k, p[k] == null ? '' : String(p[k])])));
  async function takeSnapshot(when = new Date(), { auto = false } = {}) {
    const list = (await load()).slice();
    const s = { id: 'TS' + when.getTime().toString(36), tarih: when.toISOString(), oto: auto, kisi: DB.ME.ad, rows: rowsNow() };
    list.unshift(s);
    const keep = Math.max(2, Number(cfg().hafta) || 2); // karşılaştırma için en az iki görüntü kalır
    await store(list.slice(0, keep));
    return s;
  }
  T.takeSnapshot = takeSnapshot;

  /* ---------------- Karşılaştırma ---------------- */
  function compare(oldS, newS, limit) {
    const prev = new Map((oldS ? oldS.rows : []).map((r) => [r.kod, r]));
    const out = [];
    newS.rows.forEach((r) => {
      const o = prev.get(r.kod); const mark = {};
      if (o) DATE_K.forEach((k) => { if ((r[k] || '') !== (o[k] || '')) mark[k] = o[k] ? 'degisen' : 'eklenen'; });
      else if (r.etapTarihi || r.hizmeteBaslama) DATE_K.forEach((k) => { if (r[k]) mark[k] = 'eklenen'; });
      const changed = Object.keys(mark).length > 0;
      if (changed || (r.hizmeteBaslama && r.hizmeteBaslama >= limit)) out.push({ r, o, mark, tip: !changed ? 'tarih' : Object.values(mark).includes('eklenen') ? 'eklenen' : 'degisen' });
    });
    const rank = { eklenen: 1, degisen: 2, tarih: 3 };
    return out.sort((a, b) => rank[a.tip] - rank[b.tip] || String(a.r.hizmeteBaslama || '9999').localeCompare(String(b.r.hizmeteBaslama || '9999')));
  }
  T.compare = compare;
  const cellBg = (m) => (m === 'eklenen' ? SARI : m === 'degisen' ? TURUNCU : '');
  const val = (k, v) => (DATE_K.includes(k) ? fmtDate(v) : v || '');
  function mailHtml(rows) {
    const legend = `<table border="0" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-top:15px"><tr><td style="background-color:${SARI};padding:5px 10px;border:1px solid #ffff00;font-family:Arial;font-size:11pt;font-weight:bold">EKLENEN TARİH</td></tr><tr><td style="background-color:#FF9800;padding:5px 10px;border:1px solid #ffc000;font-family:Arial;font-size:11pt;font-weight:bold">DEĞİŞEN TARİH</td></tr></table><br><br>`;
    const head = `<tr>${MAIL_COLS.map(([, l]) => `<th>${esc(l)}</th>`).join('')}</tr>`;
    const body = rows.map((x) => `<tr>${MAIL_COLS.map(([k]) => { const bg = cellBg(x.mark[k]); return `<td${bg ? ` style="background-color:${bg};font-weight:bold"` : ''}>${esc(val(k, x.r[k]))}</td>`; }).join('')}</tr>`).join('');
    return `Merhaba, <br><br> Haftalık tadilat programı listesi aşağıda bulunmaktadır. <br><br> Saygılarımla, <br><br>${legend}<table border="1" cellpadding="5" cellspacing="0" style="border-collapse:collapse;font-family:Calibri;font-size:11pt">${head}${body}</table>`;
  }
  function mailText(rows) {
    const L = ['Merhaba,', '', 'Haftalık tadilat programı listesi aşağıda bulunmaktadır.', '', 'Saygılarımla,', '', '[S] Eklenen tarih · [D] Değişen tarih', ''];
    rows.forEach((x) => L.push(MAIL_COLS.map(([k, l]) => `${l}: ${val(k, x.r[k]) || '—'}${x.mark[k] === 'eklenen' ? ' [S]' : x.mark[k] === 'degisen' ? ' [D]' : ''}`).join(' | ')));
    return L.join('\n');
  }
  const SUBJ = 'Tadilat Programı Eklenen-Değişen Tarihler';
  T.mailHtml = mailHtml;

  /* ---------------- Zamanlama ---------------- */
  function nextRun(from = new Date()) {
    const c = cfg(); const [hh, mm] = String(c.saat || '12:30').split(':').map(Number);
    const d = new Date(from); d.setSeconds(0, 0);
    for (let i = 0; i < 8; i++) { const x = new Date(d); x.setDate(d.getDate() + i); x.setHours(hh, mm, 0, 0); if (x.getDay() === +c.gun && x > from) return x; }
    return null;
  }
  T.nextRun = nextRun;
  // Bu haftanın planlı zamanı geçtiyse ve o zamandan beri görüntü alınmadıysa çalışır (portal kapalıyken kaçırılan çalışma telafi edilir)
  function dueNow() {
    const c = cfg(); if (!c.aktif) return null;
    const [hh, mm] = String(c.saat || '12:30').split(':').map(Number);
    const now = new Date(); const last = new Date(now); last.setHours(hh, mm, 0, 0);
    if (!(+c.gun >= 0 && +c.gun <= 6) || !Number.isFinite(hh) || !Number.isFinite(mm) || Number.isNaN(last.getTime())) return null;
    for (let i = 0; i < 9 && (last.getDay() !== +c.gun || last > now); i++) last.setDate(last.getDate() - 1);
    const son = LS.get('tadilat.sonCalisma', null);
    return !son || new Date(son) < last ? last : null;
  }
  let busy = false;
  async function tick() {
    if (busy || !DB.hasData() || !DB.projeler.length) return; const due = dueNow(); if (!due) return; busy = true;
    try {
      const s = await takeSnapshot(new Date(), { auto: true }); LS.set('tadilat.sonCalisma', new Date().toISOString());
      const list = await load(); const rows = list[1] ? compare(list[1], s, DB.iso(due)) : [];
      const ozet = { tarih: s.tarih, n: rows.length, eklenen: rows.filter((x) => x.tip === 'eklenen').length, degisen: rows.filter((x) => x.tip === 'degisen').length, gonderildi: '' };
      const c = cfg();
      if (c.otoGonder && c.kime && list[1] && (LS.get('rapor.mail', {}) || {}).url) {
        try { ozet.gonderildi = await RAPOR.sendMail([c.kime, c.bilgi].filter(Boolean).join(','), SUBJ, mailText(rows), undefined, undefined, mailHtml(rows)); } catch (e) { ozet.gonderildi = 'hata: ' + e.message; }
      }
      LS.set('tadilat.sonOzet', ozet);
      toast(`Haftalık tadilat programı hazırlandı: ${ozet.eklenen} eklenen, ${ozet.degisen} değişen tarih${ozet.gonderildi ? ` · e-posta ${esc(ozet.gonderildi)}` : ''}`, { action: 'Programı Aç', onAction: () => { location.hash = '#/tadilat-programi'; }, ms: 10000 });
      APP.refreshNav && APP.refreshNav();
    } catch (e) { console.error(e); } finally { busy = false; }
  }
  setTimeout(tick, 4000); setInterval(tick, 60e3);
  // Veri yokken veya programda hiç değişiklik yokken (0 eklenen, 0 değişen) bildirim gösterilmez
  T.notifications = () => { const o = LS.get('tadilat.sonOzet', null); if (!o || LS.get('tadilat.ozetGoruldu', '') === o.tarih) return []; if (!DB.hasData() || !DB.projeler.length || !(Number(o.eklenen) + Number(o.degisen))) return []; return [{ id: `tp-${o.tarih}`, tone: 'info', ic: 'calendar', text: `Haftalık tadilat programı hazır: <b>${o.eklenen}</b> eklenen, <b>${o.degisen}</b> değişen tarih`, sub: `${new Date(o.tarih).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}${o.gonderildi ? ` · e-posta ${esc(o.gonderildi)}` : ' · mail gönderilmeyi bekliyor'}`, route: '#/tadilat-programi', d: o.tarih.slice(0, 10) }]; };

  /* ---------------- Deneme verisi: geçen ve bu Pazartesi görüntüleri ---------------- */
  T.seedDemo = async () => {
    const mon = (back) => { const d = new Date(DB.TODAY); while (d.getDay() !== 1) d.setDate(d.getDate() - 1); d.setDate(d.getDate() - back); d.setHours(12, 30, 0, 0); return d; };
    const now = { id: 'TSdemo2', tarih: mon(0).toISOString(), oto: true, kisi: 'Sistem', rows: rowsNow() };
    // Geçen haftanın görüntüsü: birkaç projede tarih henüz girilmemiş veya farklıymış, bir proje henüz yokmuş
    const shift = (iso, n) => { if (!iso) return ''; const d = new Date(`${iso}T12:00`); d.setDate(d.getDate() + n); return DB.iso(d); };
    const prev = now.rows.map((r) => ({ ...r })); const act = prev.map((r, i) => ({ r, i })).filter(({ r }) => r.hizmeteBaslama && r.hizmeteBaslama >= DB.iso(DB.TODAY));
    act.forEach(({ r }, j) => { if (j % 4 === 0) r.hizmeteBaslama = ''; else if (j % 4 === 1) r.hizmeteBaslama = shift(r.hizmeteBaslama, -7); else if (j % 4 === 2 && r.etapTarihi) r.etapTarihi = shift(r.etapTarihi, 5); });
    if (act[3]) prev.splice(prev.indexOf(act[3].r), 1);
    const old = { id: 'TSdemo1', tarih: mon(7).toISOString(), oto: true, kisi: 'Sistem', rows: prev };
    await store([now, old]); LS.set('tadilat.sonCalisma', now.tarih); LS.del('tadilat.sonOzet');
  };

  /* ---------------- Sayfa ---------------- */
  const canSend = () => !window.YETKI || YETKI.can('insaat');
  let sel = null; // { yeni, eski, limit }
  T.render = async (root) => {
    root.innerHTML = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'İnşaat Yönetimi' }, { label: 'Tadilat Programı' }])}<div class="empty" style="padding:40px">Yükleniyor…</div>`;
    const list = await load(); const c = cfg(); const nr = nextRun();
    if (!sel || !list.some((s) => s.id === sel.yeni)) sel = { yeni: list[0] && list[0].id, eski: list[1] && list[1].id, limit: list[0] ? list[0].tarih.slice(0, 10) : DB.iso(DB.TODAY) };
    const yeni = list.find((s) => s.id === sel.yeni); const eski = list.find((s) => s.id === sel.eski);
    const rows = yeni ? compare(eski, yeni, sel.limit) : [];
    const when = (s) => new Date(s.tarih).toLocaleString('tr-TR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const opt = (id) => list.map((s) => `<option value="${esc(s.id)}" ${s.id === id ? 'selected' : ''}>${esc(when(s))}${s.oto ? ' · otomatik' : ` · ${esc(s.kisi)}`}</option>`).join('');
    const cnt = (t) => rows.filter((x) => x.tip === t).length;
    root.innerHTML = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'İnşaat Yönetimi' }, { label: 'Tadilat Programı' }])}
      <div class="page-head"><div><h1>Haftalık Tadilat Programı</h1><div class="sub">Her ${GUN[+c.gun]} ${esc(c.saat)}'da proje listesinin görüntüsü alınır, bir önceki haftayla karşılaştırılır ve mail hazırlanır. ${c.aktif ? `Sonraki: <b>${nr ? esc(`${nr.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' })} ${GUN[nr.getDay()]} ${String(nr.getHours()).padStart(2, '0')}:${String(nr.getMinutes()).padStart(2, '0')}`) : '—'}</b>` : '<b>Otomatik hazırlama kapalı.</b>'}</div></div>
        <div class="actions"><button class="btn" data-tp="ayar">${icon('sliders', 'sm')}Zamanlama ve Alıcılar</button><button class="btn" data-tp="snap">${icon('refresh', 'sm')}Şimdi Veri Al</button>${canSend() ? `<button class="btn btn-primary" data-tp="mail" ${rows.length ? '' : 'disabled'}>${icon('send', 'sm')}Mail Oluştur</button>` : ''}</div></div>
      <div class="card" style="margin-bottom:16px"><div class="card-body tp-sel"><div class="field"><label>Önceki görüntü</label><select class="select" data-tps="eski"><option value="">Yok (ilk hafta)</option>${opt(sel.eski)}</select></div><span class="tp-arrow">${icon('arrowRight')}</span><div class="field"><label>Yeni görüntü</label><select class="select" data-tps="yeni">${opt(sel.yeni) || '<option>Henüz veri alınmadı</option>'}</select></div><div class="field"><label>Hizmete başlama sınırı</label><input class="input" type="date" data-tps="limit" value="${esc(sel.limit)}"></div>
        <div class="tp-legend"><span class="tp-k" style="background:${SARI}"></span>Eklenen tarih · <b>${cnt('eklenen')}</b><span class="tp-k" style="background:${TURUNCU}"></span>Değişen tarih · <b>${cnt('degisen')}</b><span class="tp-k"></span>Sınırdan sonra · <b>${cnt('tarih')}</b></div></div></div>
      ${!list.length ? `<div class="empty card"><div class="ill">${icon('calendar', 'lg')}</div><b>Henüz veri alınmadı</b>“Şimdi Veri Al” ile ilk görüntüyü alın; bir hafta sonra otomatik alınan görüntüyle karşılaştırılır.</div>` : `<div class="card table-card"><div class="card-head"><h3>Program <span class="count-pill">${rows.length}</span></h3><div class="actions"><button class="btn btn-sm" data-tp="xlsx">${icon('download', 'sm')}Excel'e Aktar</button></div></div><div class="table-wrap"><table class="dt tp-table"><thead><tr>${COLS.map(([, l]) => `<th>${esc(l)}</th>`).join('')}</tr></thead><tbody>${rows.map((x) => `<tr data-kod="${esc(x.r.kod)}">${COLS.map(([k]) => { const bg = cellBg(x.mark[k]); const old = x.mark[k] && x.o ? (val(k, x.o[k]) ? `<small class="tp-old">${esc(val(k, x.o[k]))} →</small>` : '<small class="tp-new">yeni girildi</small>') : ''; return `<td${bg ? ` class="tp-mark" style="background:${bg}"` : ''}>${old}${k === 'kod' ? `<a href="#/r/proje/${esc(x.r.kod)}">${esc(x.r.kod)}</a>` : esc(val(k, x.r[k]))}</td>`; }).join('')}</tr>`).join('') || `<tr><td colspan="${COLS.length}" class="muted" style="text-align:center;padding:24px">Bu iki görüntü arasında değişen tarih veya sınırdan sonra hizmete başlayacak proje yok.</td></tr>`}</tbody></table></div></div>`}
      <div class="card" style="margin-top:16px"><div class="card-head"><h3>Saklanan Görüntüler <span class="count-pill">${list.length}</span></h3><span class="muted" style="font-size:12.5px">Son ${Math.max(2, +c.hafta || 2)} görüntü saklanır, eskiler otomatik silinir.</span></div><div class="card-body flush"><ul class="list-plain">${list.map((s) => `<li><span class="li-ic">${icon('calendar', 'sm')}</span><div class="li-t"><b>${esc(when(s))}</b><small>${fmtInt(s.rows.length)} proje · ${s.oto ? 'otomatik' : esc(s.kisi)}</small></div><button class="btn btn-sm btn-ghost" data-tpdel="${esc(s.id)}" title="Sil">${icon('trash', 'sm')}</button></li>`).join('') || '<li class="muted" style="padding:14px">Görüntü yok.</li>'}</ul></div></div>`;
    root.onchange = (e) => { const t = e.target.dataset.tps; if (!t) return; sel[t] = e.target.value; T.render(root); };
    root.onclick = async (e) => {
      const b = e.target.closest('[data-tp]'); const d = e.target.closest('[data-tpdel]');
      if (d && (await confirmBox('Görüntüyü Sil', 'Bu haftalık görüntü silinecek.', 'Sil', true))) { await store((await load()).filter((s) => s.id !== d.dataset.tpdel)); T.render(root); return; }
      if (!b) return; const a = b.dataset.tp;
      if (a === 'snap') { await takeSnapshot(new Date()); toast('Proje listesinin görüntüsü alındı'); sel = null; T.render(root); }
      if (a === 'ayar') settingsDialog(() => T.render(root));
      if (a === 'mail') mailDialog(rows);
      if (a === 'xlsx') { try { const u8 = await RAPOR.buildXlsx([{ name: 'Tadilat Programı', cols: COLS.map(([k, l]) => ({ label: l, w: k === 'ad' ? 50 : 18, type: DATE_K.includes(k) ? 'date' : 'text' })), rows: rows.map((x) => COLS.map(([k]) => x.r[k] || '')) }]); UI.download(`Tadilat_Programi_${DB.iso(new Date())}.xlsx`, new Blob([u8])); } catch (err) { toast(err.message, { type: 'error' }); } }
    };
  };
  function settingsDialog(onDone) {
    const c = cfg(); const isAdm = !window.YETKI || YETKI.isAdmin(); const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('save', 'sm')}Kaydet</button>`;
    const m = modal({ title: 'Tadilat Programı Zamanlaması', icon: 'calendar', body: `<label class="row" style="justify-content:space-between;margin-bottom:12px"><span><b>Otomatik hazırla</b><br><small class="muted">Belirlenen gün ve saatte görüntü alınır, karşılaştırılır ve mail hazırlanır.</small></span><span class="switch"><input type="checkbox" id="tp_a" ${c.aktif ? 'checked' : ''}><span></span></span></label>
      <div class="form-grid"><div class="field"><label for="tp_g">Gün</label><select class="select" id="tp_g">${GUN.map((g, i) => `<option value="${i}" ${+c.gun === i ? 'selected' : ''}>${g}</option>`).join('')}</select></div><div class="field"><label for="tp_s">Saat</label><input class="input" type="time" id="tp_s" value="${esc(c.saat)}"></div>
      <div class="field"><label for="tp_h">Saklanacak hafta sayısı</label><input class="input" type="number" min="2" max="52" id="tp_h" value="${esc(c.hafta)}"><small class="muted">Daha eski görüntüler otomatik silinir (en az 2).</small></div><div class="field"></div>
      <div class="field span-2"><label for="tp_k">Kime (varsayılan)</label><textarea class="textarea" id="tp_k" rows="2" placeholder="adres1@kurum.example; adres2@kurum.example" ${isAdm ? '' : 'disabled'}>${esc(c.kime)}</textarea>${isAdm ? '' : '<small class="muted">Varsayılan alıcılar yalnızca yöneticiler tarafından Ayarlar’dan düzenlenebilir.</small>'}</div>
      <div class="field span-2"><label for="tp_b">Bilgi (CC · varsayılan)</label><textarea class="textarea" id="tp_b" rows="2" ${isAdm ? '' : 'disabled'}>${esc(c.bilgi)}</textarea></div></div>
      <label class="check" style="margin-top:6px"><input type="checkbox" id="tp_o" ${c.otoGonder ? 'checked' : ''}> Hazırlanınca e-posta servisiyle otomatik gönder <small class="muted">(Otomatik Raporlama › E-posta servisi tanımlı olmalı)</small></label>`, foot });
    const q = (s) => m.el.querySelector(s);
    foot.querySelector('[data-ok]').onclick = () => { LS.set('tadilat.program', { aktif: q('#tp_a').checked, gun: +q('#tp_g').value, saat: q('#tp_s').value || '12:30', hafta: Math.max(2, Math.min(52, +q('#tp_h').value || 2)), kime: isAdm ? q('#tp_k').value.trim() : c.kime, bilgi: isAdm ? q('#tp_b').value.trim() : c.bilgi, otoGonder: q('#tp_o').checked }); m.close(); toast('Zamanlama kaydedildi'); onDone && onDone(); };
  }
  function mailDialog(rows) {
    if (!canSend()) { YETKI.deny('insaat'); return; }
    const c = cfg(); const html = mailHtml(rows); const svc = !!(LS.get('rapor.mail', {}) || {}).url;
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-m="copy">${icon('copy', 'sm')}Biçimli Kopyala (Outlook)</button><button class="btn" data-m="mailto">${icon('send', 'sm')}E-posta Uygulamasında Aç</button>${svc ? `<button class="btn btn-primary" data-m="svc">${icon('send', 'sm')}Gönder</button>` : ''}<button class="btn" data-close>Kapat</button>`;
    const m = modal({ title: 'Tadilat Programı Maili', icon: 'send', wide: true, body: `<div class="form-grid"><div class="field span-2"><label for="tm_k">Kime</label><input class="input" id="tm_k" value="${esc(c.kime)}"></div><div class="field span-2"><label for="tm_b">Bilgi (CC)</label><input class="input" id="tm_b" value="${esc(c.bilgi)}"></div><div class="field span-2"><label for="tm_s">Konu</label><input class="input" id="tm_s" value="${esc(SUBJ)}"></div></div><div class="tp-preview">${html}</div><p class="muted" style="font-size:12.5px;margin:8px 0 0">“Biçimli Kopyala” renkli tabloyu panoya alır; Outlook'ta yeni maile yapıştırabilirsiniz. E-posta uygulamasında açılan sürüm düz metindir.</p>`, foot });
    const q = (s) => m.el.querySelector(s);
    foot.onclick = async (e) => {
      const b = e.target.closest('[data-m]'); if (!b) return;
      if (b.dataset.m === 'copy') { try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([mailText(rows)], { type: 'text/plain' }) })]); toast('Renkli tablo panoya kopyalandı'); } catch (err) { UI.copyText(mailText(rows)); } }
      if (b.dataset.m === 'mailto') location.href = `mailto:${encodeURIComponent(q('#tm_k').value.replace(/\s*;\s*/g, ','))}?${q('#tm_b').value ? `cc=${encodeURIComponent(q('#tm_b').value.replace(/\s*;\s*/g, ','))}&` : ''}subject=${encodeURIComponent(q('#tm_s').value)}&body=${encodeURIComponent(mailText(rows))}`;
      if (b.dataset.m === 'svc') { const to = [q('#tm_k').value, q('#tm_b').value].filter(Boolean).join(','); if (!to.trim()) { toast('Alıcı girin', { type: 'error' }); return; } b.disabled = true; try { const st = await RAPOR.sendMail(to, q('#tm_s').value, mailText(rows), undefined, undefined, html); toast(`Tadilat programı maili ${esc(st)}`); const o = LS.get('tadilat.sonOzet', null); if (o) LS.set('tadilat.sonOzet', { ...o, gonderildi: st }); m.close(); } catch (err) { toast(err.message, { type: 'error', ms: 6000 }); } b.disabled = false; }
    };
  }
})();
