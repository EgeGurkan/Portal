/* =========================================================
   Firma dönüşleri (kurum tarafı): firmanın görev için yazdığı notlar, eklediği dosyalar ve bizim kararlarımız
   Akış: görev firmaya atanır → firma kendi ekranından (firma.html) not / dosya ekleyip onaya gönderir → iş emri sahibi
   onaylar veya düzeltme ister → firma sonucu görür.
   - Buradaki yazışma firmaya açıktır. Görevin Yorumlar, Ekler ve Notlar sekmeleri firmaya hiçbir zaman gitmez.
   - Yazışma görev + firma ile bağlıdır: görev başka firmaya geçerse yeni firma öncekinin yazdıklarını görmez.
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, toast, badge, modal } = UI; const ME = DB.ME; const FD = window.FIRMADONUS = {};
  const simdi = () => new Date().toISOString(); const bugun = () => DB.iso(new Date());
  const nid = () => `FM${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const zaman = (z) => (z ? new Date(z).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
  const S = FD.DURUM = { bekliyor: 'Onay Bekliyor', duzeltme: 'Düzeltme İstendi', onay: 'Onaylandı' };

  /* ---------------- Görevin firması ve yazışması ---------------- */
  FD.firma = (g) => (g && (g.firmaId ? DB.get('firmalar', g.firmaId) : DB.grup('firmalar', 'ad', g.firma)[0])) || null;
  FD.erisim = (f) => !!f && f.disErisim === 'Açık' && f.aktif !== 'Pasif';
  FD.acik = (g) => FD.erisim(FD.firma(g));
  const sirala = (l) => l.slice().sort((a, b) => (a.zaman < b.zaman ? -1 : 1));
  FD.mesajlar = (g) => { const f = FD.firma(g); return f ? sirala(DB.grup('firmaMesaj', 'gorevNo', g.gorevNo).filter((m) => String(m.firmaId) === String(f.id))) : []; };
  FD.okunmamis = (g) => FD.mesajlar(g).filter((m) => m.yon === 'firma' && !m.okundu).length;
  FD.bekliyor = (g) => g.statu === 'Görev Onayda' && g.firmaDurum === S.bekliyor;
  FD.ekle = (g, { tur = 'not', karar = '', metin = '', dosya = null, id } = {}) => { const f = FD.firma(g); if (!f) return null; return DB.add('firmaMesaj', { id: id || nid(), gorevNo: String(g.gorevNo), firmaId: String(f.id), yon: 'kurum', tur, karar, metin, ad: dosya ? dosya.ad : '', boyut: dosya ? dosya.boyut : 0, mime: dosya ? dosya.mime : '', gonderen: ME.ad, sicil: String(ME.sicil), zaman: simdi(), okundu: '' }); };
  // Yeni atamada / yönlendirmede göreve yazılan alanlar
  FD.atama = (firma) => ({ firmaId: String((DB.grup('firmalar', 'ad', firma)[0] || {}).id || ''), firmaDurum: '', firmaGonderim: '', firmaKarar: '', hakedis: 0, hakedisKalem: [] });

  /* ---------------- Kararlar ---------------- */
  // Görev kapanınca firmaya yazılan alanlar (pano ve toplu işlemler de kullanır)
  FD.kapanis = (g) => ({ ...(g.firmaDurum || FD.acik(g) ? { firmaDurum: S.onay, firmaKarar: simdi() } : {}), ...((g.hakedisKalem || []).length && !(Number(g.hakedis) > 0) ? { hakedis: HAKEDIS.toplam(g.hakedisKalem) } : {}) });
  FD.onayYaz = (g, statu, not) => { const acik = FD.acik(g); DB.update('gorevler', g.gorevNo, { statu, tamamlanma: g.tamamlanma || bugun(), ...FD.kapanis(g) }); if (acik) FD.ekle(g, { tur: 'karar', karar: 'onaylandi', metin: not || '' }); };
  FD.onayla = (g, sonra) => PAGES.checklistDialog(g.gorevNo, 'Görev onayı', (not) => { FD.onayYaz(g, 'Kapalı', not); APP.undoToast(FD.acik(g) ? 'Görev onaylandı; firma kendi ekranında onayı görür' : 'Görev onaylandı ve kapatıldı', () => APP.rerender()); sonra(); }, { firmaNotu: FD.acik(g), ust: HAKEDISKURUM.ozetHtml(g) });
  FD.duzeltme = (g, sonra) => {
    const f = FD.firma(g); const foot = document.createElement('div'); foot.style.display = 'contents'; foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-danger" data-ok>${icon('undo', 'sm')}Düzeltme İste</button>`;
    const m = modal({ title: 'Düzeltme İste', icon: 'undo', foot, body: `<p class="muted" style="margin-top:0">${esc(g.gorevNo)} · ${esc(g.konu)}. Görev yeniden açılır; yazdığınız açıklamayı <b>${esc(f ? f.ad : g.firma)}</b> kendi ekranında görür.</p><div class="field"><label for="fd_n">Neyin düzeltilmesi gerekiyor? <span class="req">*</span></label><textarea class="textarea" id="fd_n" maxlength="${DOSYA.METIN}" style="min-height:120px" placeholder="Örn. Cephe tabelasının sol harfi yanmıyor, kontrol edip fotoğraf ekleyin."></textarea></div>` });
    const ta = m.el.querySelector('#fd_n'); ta.addEventListener('input', () => ta.classList.remove('invalid'));
    foot.querySelector('[data-ok]').onclick = () => { const v = ta.value.trim(); if (v.length < 5) { ta.classList.add('invalid'); ta.focus(); toast('Firmanın ne yapacağını bilmesi için kısa bir açıklama yazın', { type: 'error' }); return; }
      if (!DB.update('gorevler', g.gorevNo, { statu: 'Açık', tamamlanma: '', firmaDurum: S.duzeltme, firmaKarar: simdi() })) return; FD.ekle(g, { tur: 'karar', karar: 'duzeltme', metin: v }); m.close(); APP.undoToast('Düzeltme isteği firmaya iletildi', () => APP.rerender()); sonra(); };
  };

  /* ---------------- Dosya görüntüleme ---------------- */
  const al = async (m) => { const v = await DB.KV.get(`fd:${m.id}`); if (!v || !v.buf) { toast('Dosya bulunamadı. Başka bir bilgisayarda eklenmiş olabilir.', { type: 'warn', ms: 6000 }); return null; } const t = DOSYA.tur(v.buf); if (!t) { toast('Dosyanın içeriği türüyle uyuşmuyor, açılmadı', { type: 'error' }); return null; } return { buf: v.buf, kucuk: v.kucuk, tur: t }; };
  async function goster(m) {
    const v = await al(m); if (!v) return; const pdf = v.tur === 'application/pdf'; const url = URL.createObjectURL(new Blob([v.buf], { type: v.tur }));
    const l = modal({ title: esc(m.ad), icon: pdf ? 'file' : 'image', wide: true, body: `<div class="pdf-view">${pdf ? `<iframe src="${url}" title="${esc(m.ad)}"></iframe>` : `<img src="${url}" alt="${esc(m.ad)}">`}</div>`, onClose: () => setTimeout(() => URL.revokeObjectURL(url), 1000) }); l.el.classList.add('pdf-modal');
  }

  /* ---------------- Görev kartındaki sekme ---------------- */
  const KARAR = { gonderildi: ['İşi tamamladı ve onaya gönderdi', 'send', 'cur'], onaylandi: ['Onaylandı', 'check', 'done'], duzeltme: ['Düzeltme istendi', 'undo', 'bad'], hakedis: ['Hakediş kalemleri düzenlendi', 'receipt', ''] };
  function mesajHtml(m) {
    const firma = m.yon === 'firma'; const k = m.tur === 'karar' ? KARAR[m.karar] || [m.karar, 'info', ''] : null; const foto = /^image\//.test(m.mime || '');
    return `<li class="fd-m ${firma ? 'firma' : 'kurum'} ${k ? `karar ${k[2]}` : ''}" data-fm="${esc(m.id)}"><span class="fd-ic">${icon(k ? k[1] : m.tur === 'dosya' ? (foto ? 'image' : 'file') : firma ? 'truck' : 'user', 'sm')}</span><div class="fd-g"><div class="fd-b"><b>${esc(firma ? m.gonderen || 'Firma' : m.gonderen || 'Kurum')}</b><small>${firma ? 'Firma' : 'Kurum'} · ${esc(zaman(m.zaman))}${firma || !m.okundu ? '' : ' · firma gördü'}</small></div>${k ? `<p class="fd-k">${esc(k[0])}</p>` : ''}${m.metin ? `<p>${esc(m.metin)}</p>` : ''}${m.tur === 'dosya' ? `<div class="fd-d">${foto ? '<button type="button" class="fd-foto" data-fm-a="gor" aria-label="Fotoğrafı büyüt"><span class="skeleton"></span></button>' : ''}<div class="fd-dt"><b>${esc(m.ad)}</b><small class="muted">${esc(DOSYA.boyut(Number(m.boyut)))}</small></div><button type="button" class="icon-btn sm" data-fm-a="gor" title="Görüntüle" aria-label="Görüntüle">${icon('eye', 'sm')}</button><button type="button" class="icon-btn sm" data-fm-a="indir" title="İndir" aria-label="İndir">${icon('download', 'sm')}</button></div>` : ''}</div></li>`;
  }
  FD.sekme = (g, yenile) => { const f = FD.firma(g); if (!f && !DB.grup('firmaMesaj', 'gorevNo', g.gorevNo).length) return []; return [{ label: 'Firma Dönüşleri', count: FD.mesajlar(g).length, render: (h) => ciz(h, g, f, yenile) }]; };
  function ciz(h, g, f, yenile) {
    const izin = YETKI.can('talep'); const erisim = FD.erisim(f); const l = FD.mesajlar(g); const acik = ['Açık', 'Görev Onayda'].includes(g.statu); const once = sirala(DB.grup('firmaMesaj', 'gorevNo', g.gorevNo).filter((m) => !f || String(m.firmaId) !== String(f.id)));
    // Firmanın yazdıkları burada görülünce okundu sayılır
    if (izin && g.isEmriSahibi === ME.ad) l.forEach((m) => { if (m.yon === 'firma' && !m.okundu) DB.sessiz('firmaMesaj', m.id, { okundu: simdi() }); });
    const ozet = FD.bekliyor(g) ? `<div class="notice warning">${icon('clock', 'sm')}<span><b>${esc(f.ad)}</b> işi tamamladığını bildirdi${g.firmaGonderim ? ` (${esc(zaman(g.firmaGonderim))})` : ''}. İnceleyip sayfanın üstündeki düğmelerle onaylayın veya düzeltme isteyin. Hakediş: ${(g.hakedisKalem || []).length ? `<a href="#/r/gorev/${esc(encodeURIComponent(g.gorevNo))}?tab=hakedis">${esc(HAKEDIS.ozet(g.hakedisKalem))}</a>` : 'firma kalem girmedi'}.</span></div>` : g.firmaDurum === S.duzeltme && acik ? `<div class="notice danger">${icon('undo', 'sm')}<span>Düzeltme istendi; firmanın yeniden göndermesi bekleniyor.</span></div>` : '';
    h.innerHTML = '';
    const c = document.createElement('div'); c.className = 'card fd-card'; c.innerHTML = `<div class="card-head"><h3>${icon('truck')} Firma Dönüşleri <span class="count-pill">${l.length}</span></h3><div class="actions">${g.firmaDurum ? badge(g.firmaDurum) : ''}</div></div><div class="card-body">
      ${ozet}${!f ? '' : erisim ? '' : `<div class="notice">${icon('lock', 'sm')}<span><b>${esc(f.ad)}</b> için firma ekranı erişimi kapalı; firma bu görevi göremez.</span>${YETKI.isAdmin() ? '<button type="button" class="btn btn-sm" data-fd="ac">Erişimi Aç</button>' : '<small class="muted">Erişimi yönetici açar.</small>'}</div>`}
      ${l.length ? `<ul class="fd-liste">${l.map(mesajHtml).join('')}</ul>` : `<div class="empty" style="padding:26px 12px"><b>Henüz yazışma yok</b>${erisim ? 'Firmanın notları, fotoğrafları ve kararlarınız burada sırayla görünür.' : ''}</div>`}
      ${erisim && acik && izin ? `<div class="fd-yaz"><div class="field"><label for="fd_t">Firmaya mesaj</label><textarea class="textarea" id="fd_t" maxlength="${DOSYA.METIN}" placeholder="Yazın… (Ctrl + Enter ile gönder)"></textarea></div><div class="row"><label class="btn btn-sm">${icon('upload', 'sm')}Fotoğraf / PDF Ekle<input type="file" hidden multiple accept="${DOSYA.KABUL}" data-fd-dosya></label><span class="fd-uyari">${icon('eye', 'sm')}Bu bölümdeki her şeyi firma görür</span><span class="grow"></span><button type="button" class="btn btn-sm btn-primary" data-fd="gonder">${icon('send', 'sm')}Gönder</button></div></div>` : ''}
      ${once.length ? `<details class="nd-gec fd-once"><summary>${icon('history', 'sm')}<span>Önceki firma ile yazışma (${once.length}) · şimdiki firma göremez</span></summary><ul class="fd-liste">${once.map(mesajHtml).join('')}</ul></details>` : ''}</div>`;
    h.appendChild(c); c.querySelectorAll('.fd-foto').forEach(async (b) => { const m = DB.get('firmaMesaj', b.closest('[data-fm]').dataset.fm); const v = m && (await DB.KV.get(`fd:${m.id}`)); if (!v || !b.isConnected) { b.innerHTML = icon('image'); return; } const u = URL.createObjectURL(new Blob([v.kucuk || v.buf], { type: 'image/jpeg' })); const im = new Image(); im.alt = m.ad; im.onload = () => { b.replaceChildren(im); URL.revokeObjectURL(u); }; im.onerror = () => { URL.revokeObjectURL(u); b.innerHTML = icon('image'); }; im.src = u; });
    const ta = c.querySelector('#fd_t'); const gonder = () => { const v = ta.value.trim(); if (!v) { ta.classList.add('invalid'); ta.focus(); return; } if (!FD.ekle(g, { metin: v })) return; toast('Mesaj firmaya iletildi'); yenile(); };
    if (ta) { ta.addEventListener('input', () => ta.classList.remove('invalid')); ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); gonder(); } }); }
    c.addEventListener('change', async (e) => {
      if (!e.target.matches('[data-fd-dosya]')) return; const fs = [...e.target.files]; e.target.value = ''; let n = 0; c.classList.add('yukleniyor');
      for (const d of fs) { if (FD.mesajlar(g).filter((m) => m.tur === 'dosya' && m.yon === 'kurum').length >= DOSYA.ADET) { toast(`Bir göreve en fazla ${DOSYA.ADET} dosya eklenebilir`, { type: 'warn' }); break; } try { const x = await DOSYA.hazirla(d); const id = nid(); if (!(await DB.KV.set(`fd:${id}`, { buf: x.buf, kucuk: x.kucuk, type: x.mime }))) throw new Error(`${x.ad}: kaydedilemedi, depolama alanı dolu olabilir`); FD.ekle(g, { tur: 'dosya', dosya: x, id }); n++; } catch (er) { toast(esc(er.message), { type: 'warn', ms: 7000 }); } }
      c.classList.remove('yukleniyor'); if (n) { const y = ta ? ta.value : ''; toast(`${n} dosya firmaya iletildi`); yenile(); const t2 = document.getElementById('fd_t'); if (t2) t2.value = y; }
    });
    c.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-fm-a]'); if (a) { const m = DB.get('firmaMesaj', a.closest('[data-fm]').dataset.fm); if (!m) return; if (a.dataset.fmA === 'gor') goster(m); else { const v = await al(m); if (v) UI.download(DOSYA.adTemizle(m.ad, v.tur === 'application/pdf' ? 'pdf' : 'jpg'), new Blob([v.buf], { type: v.tur })); } return; }
      const b = e.target.closest('[data-fd]'); if (!b) return; if (!YETKI.can('talep')) { YETKI.deny('talep'); return; }       if (b.dataset.fd === 'gonder') gonder();
      if (b.dataset.fd === 'ac') { if (!(await UI.confirmBox('Firma Ekranı Erişimi', `<b>${esc(f.ad)}</b> kendisine atanmış bütün görevleri firma ekranında görebilecek. Firma, görevin hakediş kalemlerini kendisi girer; değerlendirme, yorum ve iç notlar gösterilmez.`, 'Erişimi Aç'))) return; DB.update('firmalar', f.id, { disErisim: 'Açık' }); APP.undoToast('Firma ekranı erişimi açıldı', () => APP.rerender()); yenile(); }
    });
  }

  /* ---------------- Firma kullanıcıları (yalnızca sunucu bağlıyken ve yöneticide) ---------------- */
  FD.kullaniciVar = () => !!(window.KAYNAK && KAYNAK.firmaKullanici) && YETKI.isAdmin();
  FD.kullanicilar = async (f) => {
    const S2 = KAYNAK.firmaKullanici; const m = modal({ title: `Firma Kullanıcıları · ${esc(f.ad)}`, icon: 'users', wide: true, body: '<div data-fk><span class="skeleton" style="display:block;height:120px"></span></div>', foot: '<button class="btn" data-close>Kapat</button>' }); const h = m.el.querySelector('[data-fk]');
    const dene = async (fn) => { try { return await fn(); } catch (e) { toast(esc(e.message), { type: 'error', ms: 7000 }); return null; } };
    const baglanti = (r) => { const b = document.createElement('div'); b.className = 'notice success'; b.style.marginBottom = '12px'; b.innerHTML = `${icon('link', 'sm')}<span><b>${esc(r.eposta)}</b> için şifre belirleme bağlantısı (${esc(r.saat)} saat geçerli, bir kez kullanılır, tekrar gösterilmez):<br><input class="input" readonly value="${esc(r.baglanti)}" style="margin-top:8px"></span>`; h.prepend(b); b.querySelector('input').onclick = (e) => e.target.select(); };
    const ciz2 = async () => {
      const l = await dene(() => S2.liste(f.id)); if (!l) return; h.innerHTML = `${l.length ? `<div class="mini-wrap"><table class="mini"><thead><tr><th>Ad Soyad</th><th>E-posta</th><th>Durum</th><th>Son Giriş</th><th></th></tr></thead><tbody>${l.map((x) => `<tr data-id="${esc(x.id)}"><td><b>${esc(x.ad)}</b></td><td>${esc(x.kullanici)}</td><td>${badge(x.aktif ? x.durum : 'Kapalı', x.aktif ? (x.durum === 'Hazır' ? 'success' : 'warning') : '')}</td><td>${esc(zaman(x.sonGiris)) || '—'}</td><td class="right nowrap"><button class="btn btn-sm" data-fi="davet">Yeni Bağlantı</button> <button class="btn btn-sm" data-fi="${x.aktif ? 'kapat' : 'ac'}">${x.aktif ? 'Kapat' : 'Aç'}</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Bu firmanın henüz kullanıcısı yok.</p>'}
        <div class="form-grid" style="margin-top:16px"><div class="field"><label for="fk_a">Ad soyad</label><input class="input" id="fk_a" maxlength="80"></div><div class="field"><label for="fk_e">E-posta</label><input class="input" id="fk_e" type="email" maxlength="120"></div></div><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn btn-primary" data-fi="yeni">${icon('plus', 'sm')}Kullanıcı Ekle ve Bağlantı Üret</button></div>`;
    };
    h.addEventListener('click', async (e) => { const b = e.target.closest('[data-fi]'); if (!b) return; b.disabled = true; const a = b.dataset.fi; const id = b.closest('[data-id]') && b.closest('[data-id]').dataset.id; const r = await dene(() => S2.islem(a === 'yeni' ? { islem: 'davet', firma: f.id, ad: h.querySelector('#fk_a').value, eposta: h.querySelector('#fk_e').value } : { islem: a, id })); b.disabled = false; if (!r) return; await ciz2(); if (r.baglanti) baglanti(r); });
    ciz2();
  };

  /* ---------------- Bildirimler: iş emri sahibine ---------------- */
  FD.bildirimler = () => {
    const out = []; if (!DB.firmaMesaj.length) return out;
    DB.grup('gorevler', 'isEmriSahibi', ME.ad).forEach((g) => {
      if (FD.bekliyor(g)) { out.push({ id: `fd-${g.gorevNo}-${g.firmaGonderim}`, tone: 'warning', ic: 'truck', text: `<b>${esc(g.firma)}</b> işi tamamladığını bildirdi, onayınızı bekliyor`, sub: `${esc(g.gorevNo)} · ${esc(g.konu)}${(g.hakedisKalem || []).length ? ` · Hakediş ${esc(UI.fmtMoney(HAKEDIS.toplam(g.hakedisKalem)))}` : ''}`, route: `#/r/gorev/${g.gorevNo}?tab=firma`, d: String(g.firmaGonderim || g.tarih).slice(0, 10) }); return; }
      const y = FD.mesajlar(g).filter((m) => m.yon === 'firma' && m.tur !== 'karar' && !m.okundu); if (y.length) { const s = y[y.length - 1]; out.push({ id: `fdm-${s.id}`, tone: 'info', ic: 'truck', text: `<b>${esc(g.firma)}</b> ${y.length > 1 ? `${y.length} yeni not / dosya` : s.tur === 'dosya' ? 'yeni dosya' : 'yeni not'} ekledi`, sub: `${esc(g.gorevNo)} · ${esc(g.konu)}`, route: `#/r/gorev/${g.gorevNo}?tab=firma`, d: s.zaman.slice(0, 10) }); }
    });
    return out.slice(0, 12);
  };
})();