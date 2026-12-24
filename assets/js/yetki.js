/* =========================================================
   Kişiye göre yetkiler ve kullanıcı yönetimi
   - Her kişinin düzenleyebileceği alanlar (gayrimenkul, bina/şube, proje, fatura girişi, satın alma, görev işlemleri)
   - Varsayılan yetkiler rol, ekip ve disiplinden gelir; yönetici kişiye özel açar / kapatır
   - Yetkisi olmayan kişi "Yetki İste" ile talep açar; yöneticinin bildirimlerinde İzin Ver / Reddet çıkar
   - Yöneticiler kişi ekler, düzenler ve çıkarır (Kullanıcılar ve Yetkiler ekranı, Ayarlar'dan da açılır)
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, fmtDate, fmtInt, toast, modal, confirmBox } = UI;
  const Y = window.YETKI = {};
  const TODAY = () => DB.iso(DB.TODAY);

  const AREAS = [
    { id: 'gayrimenkul', l: 'Gayrimenkul Bilgileri', d: 'Gayrimenkul kartları, kira / tapu bilgileri, vergi, beyanname, DASK, kat-bölüm kullanımları', ic: 'building' },
    { id: 'binaSube', l: 'Bina ve Şube Kartları', d: 'Bina ve şube kartlarındaki mimari ve teknik alanlar', ic: 'store' },
    { id: 'insaat', l: 'Projeler ve Zaman Çizelgesi', d: 'Proje bilgileri, ekip, tarihler, zaman çizelgesi ve tadilat maili', ic: 'crane' },
    { id: 'fatura', l: 'Fatura Girişi', d: 'Faturanın ilk verilerini girme / düzenleme, Excel ile içe aktarma ve Kibele eşleştirmesi', ic: 'receipt' },
    { id: 'satinalma', l: 'Satın Alma Formu', d: 'Kibele satın alma talebi oluşturma ve kalem listesi yükleme', ic: 'cart' },
    { id: 'tedarikci', l: 'Yeni Tedarikçi Ekleme', d: 'Satın alma tedarikçi listesine yeni tedarikçi ekleme ve Excel ile içe aktarma', ic: 'truck' },
    { id: 'talep', l: 'İş Emri ve Görev İşlemleri', d: 'Firmaya görev atama, görev onayı, hakediş ve talep kapatma', ic: 'wrench' },
    { id: 'firma', l: 'Firma ve Birim Fiyat Ekleme', d: 'Görev atanabilen firmalara yeni firma, birim fiyat listesine yeni hakediş kalemi ekleme ve Excel ile içe aktarma', ic: 'truck' },
  ];
  const AREA = Object.fromEntries(AREAS.map((a) => [a.id, a]));
  const DS_AREA = { firmaMesaj: 'talep', gayrimenkuller: 'gayrimenkul', dask: 'gayrimenkul', vergi: 'gayrimenkul', tasinmaz: 'gayrimenkul', bolumler: 'gayrimenkul', beyanlar: 'gayrimenkul', binalar: 'binaSube', subeler: 'binaSube', reklam: 'binaSube', lokasyon: 'binaSube', projeler: 'insaat', faturalar: 'fatura', satinAlma: 'satinalma', tedarikciler: 'tedarikci', talepler: 'talep', isEmirleri: 'talep', gorevler: 'talep', firmalar: 'firma', birimFiyatlar: 'firma', yangin: 'binaSube', sabitKiymet: 'binaSube', menkuller: 'binaSube' };
  Y.AREAS = AREAS; Y.AREA = AREA; Y.DS_AREA = DS_AREA;

  const isAdminRole = (u) => !!u && DB.YONETICI_ROLLER.includes(u.rol);
  // Varsayılan yetkiler: yöneticiler her şey; gayrimenkul ekibi gayrimenkul + bina/şube; muhasebe fatura girişi;
  // mimar ve mühendisler bina/şube, proje, satın alma ve görev; teknikerler görev; şube kullanıcıları yalnızca talep açar
  function defaults(u) {
    if (!u) return [];
    if (isAdminRole(u)) return AREAS.map((a) => a.id);
    if (u.tip === 'Şube') return [];
    const ekip = UI.norm(u.ekip || ''); const unvan = UI.norm(u.unvan || '');
    if (/gayrimenkul|emlak/.test(ekip) || /gayrimenkul/.test(unvan)) return ['gayrimenkul', 'binaSube', 'satinalma', 'tedarikci'];
    if (/muhasebe|finans/.test(ekip) || /muhasebe/.test(unvan)) return ['fatura'];
    if (/tekniker/.test(unvan)) return ['talep'];
    // Mimarlar yeni tedarikçi / firma ekleyemez ve fatura girişi yapamaz (fatura girişi istenemez de); mühendisler ekleyebilir
    if (u.disiplin === 'Mimar') return ['binaSube', 'insaat', 'satinalma', 'talep'];
    if (u.disiplin) return ['binaSube', 'insaat', 'fatura', 'satinalma', 'tedarikci', 'talep', 'firma'];
    return ['satinalma', 'talep'];
  }
  // Kişiye özel liste: kullanıcı kaydındaki "yetkiler" alanı (virgülle ayrılmış; "-" hiç yetki yok). Boşsa varsayılan.
  const custom = (u) => u && typeof u.yetkiler === 'string' && u.yetkiler.trim() !== '';
  // Kalıcı yetkiler (rol varsayılanı veya kişiye özel liste)
  function base(u) {
    if (!u) return [];
    if (isAdminRole(u)) return AREAS.map((a) => a.id); // yönetici rolleri her zaman tüm alanlarda yetkili
    if (!custom(u)) return defaults(u);
    return u.yetkiler.split(/[,;\s]+/).map((x) => x.trim()).filter((x) => AREA[x]);
  }
  /* ---------------- Süreli yetkiler ----------------
     Talep süresiyle onaylanan yetki "bitis" tarihine kadar (dahil) geçerlidir, sonra kendiliğinden kapanır.
     Süresiz ama değişiklikleri onaya tabi yetkiler de bu yolla tutulur (bitis = SURESIZ). */
  const SURESIZ = '9999-12-31';
  const SURELER = [[1, '1 gün'], [7, '1 hafta'], [30, '1 ay'], [0, 'Süresiz'], [-1, 'Belirli bir tarihe kadar']];
  const sureLbl = (g, tarih) => { g = Number(g) || 0; if (g === -1) return tarih ? `${fmtDate(tarih)} tarihine kadar` : 'Belirli bir tarihe kadar'; const s = SURELER.find((x) => x[0] === g); return s ? s[1] : `${g} gün`; };
  const bitisLbl = (t) => (!t.bitis ? 'Süresiz' : t.bitis === SURESIZ ? 'Süresiz' : `${fmtDate(t.bitis)} tarihine kadar`);
  const aktifSureli = (t) => t.durum === 'Onaylandı' && !!t.bitis && t.bitis >= TODAY();
  const suresiDoldu = (t) => t.durum === 'Onaylandı' && !!t.bitis && t.bitis < TODAY();
  const denetimVar = (t) => t.denetim === true || t.denetim === 'Evet';
  const sureliOf = (sicil) => DB.yetkiTalepleri.filter((t) => String(t.sicil) === String(sicil) && aktifSureli(t));
  function of(u) {
    if (!u) return [];
    const l = base(u); const s = u.sicil != null ? sureliOf(u.sicil).map((t) => t.alan).filter((a) => AREA[a] && !l.includes(a)) : [];
    return s.length ? l.concat(s) : l;
  }
  Y.of = of; Y.base = base; Y.defaults = defaults; Y.isCustom = custom; Y.sureliOf = sureliOf;
  const meU = () => DB.kullanicilar.find((u) => String(u.sicil) === String(DB.ME.sicil)) || null;
  Y.me = meU;
  Y.isAdmin = () => DB.YONETICI_ROLLER.includes(DB.ME.rol);
  // Kullanıcı listesi yoksa (veri yüklenmemiş) kilit uygulanmaz; listede olmayan oturum kullanıcısı rolüne göre değerlendirilir
  const meOrRole = () => meU() || { sicil: DB.ME.sicil, rol: DB.ME.rol, disiplin: DB.ME.disiplin, tip: DB.ME.tip, ekip: DB.ME.ekip, unvan: DB.ME.unvan };
  Y.can = (area) => {
    if (!area || !AREA[area]) return true;
    if (!DB.kullanicilar.length) return true;
    return of(meOrRole()).includes(area);
  };
  Y.canDs = (ds) => Y.can(DS_AREA[ds]);
  // Oturumdaki kişinin bu veri kümesindeki değişiklikleri yönetici onayına mı düşer? (onaya tabi süreli yetkinin numarası)
  Y.denetimli = (ds) => {
    const area = DS_AREA[ds]; if (!area || !DB.yetkiTalepleri || Y.isAdmin()) return null;
    const u = meOrRole(); if (base(u).includes(area)) return null;
    const t = sureliOf(DB.ME.sicil).find((x) => x.alan === area && denetimVar(x));
    return t ? t.id : null;
  };

  /* ---------------- Yetki iste ---------------- */
  const pendingOf = (sicil, area) => DB.yetkiTalepleri.find((t) => String(t.sicil) === String(sicil) && t.alan === area && t.durum === 'Bekliyor');
  const nextId = () => DB.siradaki('yetkiTalepleri', () => `YT-${DB.yetkiTalepleri.reduce((m, t) => Math.max(m, +String(t.id).split('-')[1] || 0), 0) + 1}`);
  // İstenemeyen yetkiler: mimarlar fatura girişi yapamaz ve bu yetkiyi isteyemez (yönetici yine de elle verebilir)
  const NOREQ = { fatura: (u) => u && u.disiplin === 'Mimar' };
  Y.canRequest = (area) => { const f = NOREQ[area]; return !(f && f(meOrRole())); };
  const noReqTxt = (area) => (area === 'fatura' ? 'Mimarlar fatura girişi yapamaz; bu yetki talep edilemez.' : 'Bu yetki talep edilemez.');
  function requestDialog(area, onDone) {
    const a = AREA[area]; if (!a) return;
    if (!Y.canRequest(area)) { toast(noReqTxt(area), { type: 'warn', ms: 6000 }); return; }
    const ex = pendingOf(DB.ME.sicil, area);
    if (ex) { toast(`“${esc(a.l)}” için yetki talebiniz ${fmtDate(ex.tarih)} tarihinden beri yönetici onayında`, { type: 'warn', ms: 6000 }); return; }
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('send', 'sm')}Yetki İste</button>`;
    const m = modal({ title: 'Yetki İste', icon: 'key', body: `<div class="notice" style="margin-bottom:12px">${icon('lock', 'sm')}<span><b>${esc(a.l)}</b> yetkiniz yok. ${esc(a.d)}.</span></div>${sureFields('yt', 7, '')}<div class="field" style="margin-top:12px"><label for="yt_g">Gerekçe <small class="muted">(isteğe bağlı)</small></label><textarea class="textarea" id="yt_g" placeholder="Örn. sorumlu olduğum şubelerin kira bilgilerini güncellemem gerekiyor"></textarea></div><p class="muted" style="font-size:12.5px;margin:8px 0 0">Talebiniz yöneticilerin bildirimlerine düşer; izin verildiğinde size bildirim gelir ve ekran hemen düzenlenebilir olur. Süre dolunca yetki kendiliğinden kapanır.</p>`, foot });
    bindSure(m.el, 'yt');
    foot.querySelector('[data-ok]').onclick = () => {
      const s = readSure(m.el, 'yt'); if (!s) return;
      DB.add('yetkiTalepleri', { id: nextId(), sicil: String(DB.ME.sicil), ad: DB.ME.ad, alan: area, gerekce: m.el.querySelector('#yt_g').value.trim(), tarih: TODAY(), durum: 'Bekliyor', karar: '', kararVeren: '', kararTarihi: '', sureGun: s.sureGun, bitisIstek: s.bitisIstek, bitis: '', denetim: '' });
      m.close(); toast(`<b>${esc(a.l)}</b> için ${esc(sureLbl(s.sureGun, s.bitisIstek).toLocaleLowerCase('tr-TR'))} yetki talebiniz yöneticilere iletildi`); APP.refreshNav && APP.refreshNav(); onDone && onDone();
    };
  }
  // Süre seçimi: hazır süreler + belirli bir tarihe kadar
  function sureFields(p, g, tarih) {
    return `<div class="form-grid"><div class="field"><label for="${p}_s">Yetki süresi <span class="req">*</span></label><select class="select" id="${p}_s">${SURELER.map(([v, l]) => `<option value="${v}" ${Number(g) === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div><div class="field" data-${p}-t ${Number(g) === -1 ? '' : 'style="display:none"'}><label for="${p}_t">Bitiş tarihi <small class="muted">(bu gün dahil)</small></label><input class="input" type="date" id="${p}_t" min="${TODAY()}" value="${esc(tarih || DB.ahead(7))}"></div></div>`;
  }
  function bindSure(el, p) { const s = el.querySelector(`#${p}_s`); s.onchange = () => { el.querySelector(`[data-${p}-t]`).style.display = s.value === '-1' ? '' : 'none'; }; }
  function readSure(el, p) {
    const g = Number(el.querySelector(`#${p}_s`).value); const ti = el.querySelector(`#${p}_t`);
    if (g === -1 && (!ti.value || ti.value < TODAY())) { ti.classList.add('invalid'); toast('Bugün veya sonrası için bir bitiş tarihi seçin', { type: 'error' }); return null; }
    return { sureGun: g, bitisIstek: g === -1 ? ti.value : '' };
  }
  Y.request = requestDialog;
  // Yetkisiz işlem denemesi: açıklama + Yetki İste
  Y.deny = (area) => {
    const a = AREA[area]; if (!a) return;
    const p = pendingOf(DB.ME.sicil, area); const rq = Y.canRequest(area);
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-close>Kapat</button>${p || !rq ? '' : `<button class="btn btn-primary" data-ok>${icon('key', 'sm')}Yetki İste</button>`}`;
    const m = modal({ title: 'Bu İşlem İçin Yetkiniz Yok', icon: 'lock', body: `<p style="margin-top:0"><b>${esc(a.l)}</b>: ${esc(a.d)}.</p><p class="muted" style="margin-bottom:0">${p ? `Bu alan için ${fmtDate(p.tarih)} tarihli yetki talebiniz yönetici onayında.` : !rq ? esc(noReqTxt(area)) : 'Yöneticinizden bu alan için yetki isteyebilirsiniz.'}</p>`, foot });
    const ok = foot.querySelector('[data-ok]'); if (ok) ok.onclick = () => { m.close(); requestDialog(area); };
  };
  // Yetkiliyse işlemi çalıştırır, değilse yetki iste penceresini açar
  Y.guard = (area, fn) => { if (Y.can(area)) { if (fn) fn(); return true; } Y.deny(area); return false; };
  Y.lockHtml = (area, txt) => { const p = pendingOf(DB.ME.sicil, area); return `<span class="muted lock-note">${icon('lock', 'sm')} ${esc(txt || `${(AREA[area] || {}).l || 'Bu alan'} için düzenleme yetkiniz yok`)}</span>${p ? '<span class="badge warning plain">Talebiniz Onayda</span>' : !Y.canRequest(area) ? `<span class="badge plain" title="${esc(noReqTxt(area))}">Talep Edilemez</span>` : `<button class="btn" type="button" data-yetki-iste="${esc(area)}">${icon('key', 'sm')}Yetki İste</button>`}`; };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-yetki-iste]'); if (b) { e.preventDefault(); e.stopPropagation(); requestDialog(b.dataset.yetkiIste, () => APP.rerender && APP.rerender()); } });

  /* ---------------- Karar: izin ver / reddet ---------------- */
  // opts: { sureGun, bitisIstek, denetim } — verilmezse talepteki süre kullanılır, değişiklikler doğrudan geçerli olur
  function decide(id, ok, not = '', opts = {}) {
    const t = DB.get('yetkiTalepleri', id); if (!t || t.durum !== 'Bekliyor') return false;
    if (!Y.isAdmin()) { toast('Yetki taleplerini yalnızca yöneticiler sonuçlandırabilir', { type: 'error' }); return false; }
    const g = Number(opts.sureGun != null ? opts.sureGun : t.sureGun) || 0; const tarih = opts.bitisIstek != null ? opts.bitisIstek : t.bitisIstek; const den = !!opts.denetim;
    const bitis = !ok ? '' : g > 0 ? DB.ahead(g - 1) : g === -1 ? tarih || TODAY() : den ? SURESIZ : '';
    DB.update('yetkiTalepleri', id, { durum: ok ? 'Onaylandı' : 'Reddedildi', karar: not, kararVeren: DB.ME.ad, kararTarihi: TODAY(), ...(ok ? { sureGun: g, bitisIstek: g === -1 ? tarih : '', bitis, denetim: den ? 'Evet' : 'Hayır' } : {}) });
    // Süresiz ve onaya tabi olmayan yetki kalıcı listeye yazılır; diğerleri talep kaydından süreli olarak okunur
    if (ok && !bitis) { const u = DB.get('kullanicilar', t.sicil); if (u) { const l = new Set(base(u)); l.add(t.alan); DB.update('kullanicilar', u.sicil, { yetkiler: [...l].join(',') }); } }
    toast(ok ? `<b>${esc(t.ad)}</b> kişisine “${esc((AREA[t.alan] || {}).l || t.alan)}” yetkisi verildi · ${esc(bitisLbl({ bitis }))}${den ? ' · değişiklikler onayınıza gelecek' : ''}` : `<b>${esc(t.ad)}</b> kişisinin yetki talebi reddedildi`, ok ? {} : { type: 'warn' });
    return true;
  }
  Y.decide = decide;
  // Verilen yetkinin hâlâ geçerli olup olmadığı (süreli ise süresi dolmamış; kalıcı ise kişinin listesinde duruyor)
  const grantActive = (t) => { if (t.durum !== 'Onaylandı') return false; if (t.bitis) return aktifSureli(t); const u = DB.get('kullanicilar', t.sicil); return !!u && base(u).includes(t.alan); };
  Y.grantActive = grantActive;
  // Yöneticinin verdiği yetkiyi iptal etmesi: süreli yetki dünden itibaren biter, kalıcı yetki kişinin listesinden çıkar
  function revoke(id, not = '') {
    const t = DB.get('yetkiTalepleri', id); if (!t || !grantActive(t)) return false;
    if (!Y.isAdmin()) { toast('Yetkileri yalnızca yöneticiler iptal edebilir', { type: 'error' }); return false; }
    if (!t.bitis) { const u = DB.get('kullanicilar', t.sicil); if (u) { const l = new Set(base(u)); l.delete(t.alan); DB.update('kullanicilar', u.sicil, { yetkiler: l.size ? [...l].join(',') : '-' }); } }
    DB.update('yetkiTalepleri', id, { durum: 'İptal Edildi', bitis: t.bitis ? DB.ahead(-1) : '', karar: not || `${DB.ME.ad} tarafından iptal edildi`, kararVeren: DB.ME.ad, kararTarihi: TODAY() });
    toast(`<b>${esc(t.ad)}</b> kişisinin “${esc((AREA[t.alan] || {}).l || t.alan)}” yetkisi iptal edildi`, { type: 'warn' });
    return true;
  }
  Y.revoke = revoke;
  // İzin verme penceresi: süre değiştirilebilir, değişikliklerin onaya gelip gelmeyeceği seçilir
  function approveDialog(id, onDone) {
    const t = DB.get('yetkiTalepleri', id); if (!t || t.durum !== 'Bekliyor') return;
    const a = AREA[t.alan] || { l: t.alan, d: '' };
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn btn-danger" data-no>${icon('x', 'sm')}Reddet</button><span class="grow"></span><button class="btn" data-close>Vazgeç</button><button class="btn btn-success" data-ok>${icon('check', 'sm')}İzin Ver</button>`;
    const g0 = t.sureGun === '' || t.sureGun == null ? 0 : Number(t.sureGun);
    const m = modal({ title: 'Yetki Talebi', icon: 'key', body: `<div class="notice" style="margin-bottom:12px">${icon('user', 'sm')}<span><b>${esc(t.ad)}</b> <small class="muted">(Sicil ${esc(t.sicil)})</small> · <b>${esc(a.l)}</b> yetkisini <b>${esc(sureLbl(g0, t.bitisIstek).toLocaleLowerCase('tr-TR'))}</b> istiyor${t.gerekce ? `<br><span class="muted">“${esc(t.gerekce)}”</span>` : ''}</span></div>
      ${sureFields('ya', g0, t.bitisIstek)}
      <div class="field" style="margin-top:12px"><label>Bu kişinin değişiklikleri</label>
        <label class="check" data-notc style="margin:6px 0"><input type="radio" name="ya_d" value="0" checked> <span><b>Doğrudan geçerli olsun</b><br><small class="muted">Yaptığı değişiklikler hemen kaydedilir, onayınıza gelmez.</small></span></label>
        <label class="check" data-notc style="margin:6px 0"><input type="radio" name="ya_d" value="1"> <span><b>Onayıma gelsin</b><br><small class="muted">Değişiklikler hemen görünür ama “Değişiklik Onayları”na düşer; reddederseniz eski değerine döner.</small></span></label></div>
      <div class="field"><label for="ya_n">Not <small class="muted">(isteğe bağlı, kişiye iletilir)</small></label><input class="input" id="ya_n"></div>`, foot });
    bindSure(m.el, 'ya');
    const done = () => { m.close(); APP.refreshNav && APP.refreshNav(); onDone ? onDone() : APP.rerender && APP.rerender(); };
    foot.querySelector('[data-no]').onclick = () => { decide(id, false, m.el.querySelector('#ya_n').value.trim()); done(); };
    foot.querySelector('[data-ok]').onclick = () => { const s = readSure(m.el, 'ya'); if (!s) return; decide(id, true, m.el.querySelector('#ya_n').value.trim(), { ...s, denetim: m.el.querySelector('[name="ya_d"]:checked').value === '1' }); done(); };
  }
  Y.approveDialog = approveDialog;
  Y.pending = () => DB.yetkiTalepleri.filter((t) => t.durum === 'Bekliyor');

  /* ---------------- Değişiklik onayları ---------------- */
  Y.pendingChanges = () => (DB.degisiklikler || []).filter((e) => e.onay === 'Bekliyor');
  const parseHam = (e) => { try { return JSON.parse(e.ham); } catch (_) { return e.eski; } };
  const svv = (v) => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));
  function judge(eid, ok) {
    const e = (DB.degisiklikler || []).find((x) => x.id === eid); if (!e || e.onay !== 'Bekliyor') return 'yok';
    if (!ok) {
      const r = DB.get(e.ds, e.kayit);
      if (e.alan === '(kayıt)' && e.yeni === 'Eklendi') { if (r && !DB.remove(e.ds, e.kayit)) return 'kilitli'; DB.degisiklikler.filter((x) => x !== e && x.onay === 'Bekliyor' && x.ds === e.ds && x.kayit === e.kayit).forEach((x) => DB.update('degisiklikler', x.id, { onay: 'Reddedildi', onayVeren: DB.ME.ad, onayTarihi: TODAY() })); }
      else if (e.alan === '(kayıt)' && e.yeni === 'Silindi') { if (!r) { const old = parseHam(e); if (old && typeof old === 'object') DB.add(e.ds, old); else return 'degismis'; } }
      else { if (!r) return 'degismis'; if (svv(r[e.alan]).slice(0, 500) !== e.yeni) return 'degismis'; const v = parseHam(e); if (!DB.update(e.ds, e.kayit, { [e.alan]: v === undefined ? null : v })) return 'kilitli'; }
    }
    DB.update('degisiklikler', eid, { onay: ok ? 'Onaylandı' : 'Reddedildi', onayVeren: DB.ME.ad, onayTarihi: TODAY() });
    return 'ok';
  }
  function judgeMany(ids, ok) {
    if (!Y.isAdmin()) { toast('Değişiklikleri yalnızca yöneticiler onaylayabilir', { type: 'error' }); return; }
    // Reddederken yeniden eskiye doğru geri al (aynı alanın art arda değişiklikleri doğru sırayla döner)
    const list = ids.map((i) => DB.degisiklikler.find((x) => x.id === i)).filter(Boolean).sort((a, b) => (a.zaman < b.zaman ? 1 : -1));
    const res = list.map((e) => judge(e.id, ok)); const n = res.filter((x) => x === 'ok').length; const bad = res.length - n;
    if (n) toast(`${n} değişiklik ${ok ? 'onaylandı' : 'reddedildi ve eski haline döndürüldü'}`, ok ? {} : { type: 'warn' });
    if (bad) toast(`${bad} değişiklik geri alınamadı: kayıt sonradan değişmiş, silinmiş veya şu an başkası düzenliyor. Kaydı kontrol edip onaylayabilirsiniz.`, { type: 'warn', ms: 8000 });
  }
  Y.judgeChanges = judgeMany;
  // Bildirimler: yöneticiye bekleyen talepler (İzin Ver / Reddet); talep sahibine sonuç
  Y.notifications = () => {
    const out = [];
    if (Y.isAdmin()) {
      Y.pending().slice(0, 8).forEach((t) => out.push({ id: `yt-${t.id}`, tone: 'info', ic: 'key', text: `<b>${esc(t.ad)}</b> “${esc((AREA[t.alan] || {}).l || t.alan)}” yetkisini ${esc(sureLbl(t.sureGun, t.bitisIstek).toLocaleLowerCase('tr-TR'))} istiyor`, sub: `${t.gerekce ? `${esc(t.gerekce.slice(0, 90))} · ` : ''}${fmtDate(t.tarih)}`, route: '#/yetkiler', d: t.tarih, acts: [['ok', 'İzin Ver…', 'btn-success'], ['no', 'Reddet', 'btn-danger']], act: (k) => (k === 'ok' ? approveDialog(t.id) : decide(t.id, false)) }));
      const byP = {}; Y.pendingChanges().forEach((e) => { (byP[e.sicil] = byP[e.sicil] || []).push(e); });
      Object.values(byP).forEach((l) => out.push({ id: `yd-${l[0].sicil}-${l.length}-${l[0].id}`, tone: 'warning', ic: 'edit', text: `<b>${esc(l[0].kim)}</b> ${l.length} değişikliği onayınızı bekliyor`, sub: `Süreli yetkiyle yapıldı · son ${fmtDate(String(l[0].zaman).slice(0, 10))}`, route: '#/yetkiler?tab=degisiklikler', d: String(l[0].zaman).slice(0, 10) }));
    }
    DB.yetkiTalepleri.filter((t) => String(t.sicil) === String(DB.ME.sicil) && t.durum !== 'Bekliyor' && t.kararTarihi >= DB.ahead(-14)).forEach((t) => out.push({ id: `ytk-${t.id}-${t.durum}`, tone: t.durum === 'Onaylandı' ? 'success' : 'danger', ic: t.durum === 'Onaylandı' ? 'checkCircle' : 'xCircle', text: t.durum === 'İptal Edildi' ? `“${esc((AREA[t.alan] || {}).l || t.alan)}” yetkiniz yönetici tarafından <b>iptal edildi</b>` : `“${esc((AREA[t.alan] || {}).l || t.alan)}” yetki talebiniz <b>${t.durum === 'Onaylandı' ? 'onaylandı' : 'reddedildi'}</b>`, sub: `${esc(t.kararVeren)} · ${fmtDate(t.kararTarihi)}${t.durum === 'Onaylandı' ? ` · ${esc(bitisLbl(t))}${denetimVar(t) ? ' · değişiklikleriniz yönetici onayına düşer' : ''}` : ''}${t.karar ? ` · ${esc(t.karar)}` : ''}`, route: '#/', d: t.kararTarihi }));
    const red = (DB.degisiklikler || []).filter((e) => e.onay === 'Reddedildi' && String(e.sicil) === String(DB.ME.sicil) && e.onayTarihi >= DB.ahead(-14));
    if (red.length) out.push({ id: `ydr-${red.length}-${red[0].id}`, tone: 'danger', ic: 'xCircle', text: `${red.length} değişikliğiniz yönetici tarafından <b>reddedildi</b> ve eski haline döndürüldü`, sub: `${esc(red[0].onayVeren)} · ${fmtDate(red[0].onayTarihi)}`, route: '#/', d: red[0].onayTarihi });
    return out;
  };

  /* ---------------- Kişi ekle / düzenle ---------------- */
  const nextSicil = () => String(DB.kullanicilar.reduce((m, u) => Math.max(m, Number(u.sicil) || 0), 204600) + 7);
  function userDialog(u0, onDone) { if (u0 && window.KILIT) return KILIT.sar('kullanicilar', u0.sicil, u0.ad, () => userDialog0(u0, onDone)); return userDialog0(u0, onDone); }
  function userDialog0(u0, onDone) {
    const u = u0 || { sicil: nextSicil(), ad: '', rol: 'Personel', disiplin: '', unvan: '', birim: DB.ME.birim, ekip: '', telefon: '', eposta: '', aktif: 'Aktif', amirSicil: '', tip: '', subeKod: '', yetkiler: '' };
    const amirler = DB.kullanicilar.filter((x) => x.tip !== 'Şube' && String(x.sicil) !== String(u.sicil));
    const foot = document.createElement('div'); foot.style.display = 'contents';
    foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('save', 'sm')}${u0 ? 'Kaydet' : 'Kişiyi Ekle'}</button>`;
    const opt = (list, v, empty) => (empty ? `<option value="">${esc(empty)}</option>` : '') + list.map((x) => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
    const m = modal({ title: u0 ? `Kişiyi Düzenle · ${esc(u.ad)}` : 'Kişi Ekle', icon: 'users', wide: true, body: `<div class="form-grid">
      <div class="field"><label for="ku_ad">Ad Soyad <span class="req">*</span></label><input class="input" id="ku_ad" value="${esc(u.ad)}"></div>
      <div class="field"><label for="ku_si">Sicil <span class="req">*</span></label><input class="input" id="ku_si" value="${esc(u.sicil)}" ${u0 ? 'disabled' : ''}></div>
      <div class="field"><label for="ku_rol">Rol</label><select class="select" id="ku_rol">${opt(DB.ROLLER, u.rol)}</select></div>
      <div class="field"><label for="ku_un">Unvan</label><input class="input" id="ku_un" value="${esc(u.unvan || '')}" placeholder="Örn. Mimar, Muhasebe Uzmanı, Tekniker" list="ku_unl"><datalist id="ku_unl">${['Mimar', 'İnşaat Mühendisi', 'Makine/Mekanik Mühendisi', 'Elektrik Mühendisi', 'Gayrimenkul Uzmanı', 'Muhasebe Uzmanı', 'Tekniker', 'Müdür Yardımcısı', 'Birim Müdürü', 'Bölüm Müdürü', 'Yetkili', '2. Müdür', 'Müdür'].map((x) => `<option value="${esc(x)}">`).join('')}</datalist></div>
      <div class="field"><label for="ku_dis">Disiplin</label><select class="select" id="ku_dis">${opt(DB.DISIPLINLER, u.disiplin, 'Yok')}</select></div>
      <div class="field"><label for="ku_ek">Ekip</label><input class="input" id="ku_ek" value="${esc(u.ekip || '')}" placeholder="Örn. Mimarlık, Gayrimenkul, Muhasebe, Saha" list="ku_ekl"><datalist id="ku_ekl">${[...new Set(DB.kullanicilar.filter((x) => x.tip !== 'Şube').map((x) => x.ekip).filter(Boolean))].map((x) => `<option value="${esc(x)}">`).join('')}</datalist></div>
      <div class="field"><label for="ku_bi">Birim</label><input class="input" id="ku_bi" value="${esc(u.birim || '')}"></div>
      <div class="field"><label for="ku_am">Bağlı Olduğu Amir</label><select class="select" id="ku_am"><option value="">Yok</option>${amirler.filter((x) => DB.YONETICI_ROLLER.includes(x.rol) || String(u.amirSicil) === String(x.sicil)).map((x) => `<option value="${esc(x.sicil)}" ${String(u.amirSicil) === String(x.sicil) ? 'selected' : ''}>${esc(x.ad)} · ${esc(x.rol)}</option>`).join('')}</select></div>
      <div class="field"><label for="ku_tel">Telefon</label><input class="input" id="ku_tel" value="${esc(u.telefon || '')}" placeholder="0 5xx xxx xx xx"></div>
      <div class="field"><label for="ku_ep">E-posta</label><input class="input" id="ku_ep" type="email" value="${esc(u.eposta || '')}"></div>
      <div class="field"><label for="ku_ak">Durum</label><select class="select" id="ku_ak">${opt(['Aktif', 'Pasif'], u.aktif || 'Aktif')}</select></div>
      <div class="field"><label for="ku_sk">Şube Kodu <small class="muted">(şube personeli için)</small></label><input class="input" id="ku_sk" value="${esc(u.subeKod || '')}"></div>
    </div>`, foot });
    const q = (s) => m.el.querySelector(s);
    foot.querySelector('[data-ok]').onclick = () => {
      const ad = q('#ku_ad').value.trim(); const sicil = q('#ku_si').value.trim();
      if (ad.length < 3) { q('#ku_ad').classList.add('invalid'); toast('Ad soyad girin', { type: 'error' }); return; }
      if (!u0 && (!sicil || DB.get('kullanicilar', sicil))) { q('#ku_si').classList.add('invalid'); toast('Bu sicil numarası kullanılıyor veya boş', { type: 'error' }); return; }
      const rol = q('#ku_rol').value; const subeKod = q('#ku_sk').value.trim();
      const rec = { ad, rol, unvan: q('#ku_un').value.trim(), disiplin: q('#ku_dis').value, ekip: q('#ku_ek').value.trim(), birim: q('#ku_bi').value.trim(), amirSicil: q('#ku_am').value, telefon: q('#ku_tel').value.trim(), eposta: q('#ku_ep').value.trim(), aktif: q('#ku_ak').value, subeKod, tip: rol === 'Şube Personeli' || subeKod ? 'Şube' : '' };
      if (u0) { DB.update('kullanicilar', u.sicil, rec); APP.undoToast(`<b>${esc(ad)}</b> güncellendi`, onDone); }
      else { DB.add('kullanicilar', { sicil, ...rec, yetkiler: '' }); APP.undoToast(`<b>${esc(ad)}</b> eklendi · varsayılan yetkileri: ${esc(defaults({ ...rec }).map((x) => AREA[x].l).join(', ') || 'yok')}`, onDone); }
      m.close(); onDone && onDone();
    };
  }
  Y.userDialog = userDialog;

  /* ---------------- Kullanıcılar ve Yetkiler ekranı (yalnızca yöneticiler) ---------------- */
  let tab = 'talepler'; let q = ''; let showSube = false;
  Y.renderPage = (root, params = {}) => {
    if (params.tab) tab = params.tab;
    if (!Y.isAdmin()) { root.innerHTML = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'Kullanıcılar ve Yetkiler' }])}<div class="empty card" style="padding:70px 20px"><div class="ill">${icon('lock', 'lg')}</div><b>Bu Ekran Yalnızca Yöneticilere Açık</b>Kişi ekleme, çıkarma ve yetki ayarları yönetici rolündeki kullanıcılar içindir. Yetkiniz olmayan bir ekranda “Yetki İste” düğmesini kullanabilirsiniz.<div style="margin-top:16px"><a class="btn" href="#/">Ana Sayfaya Dön</a></div></div>`; return; }
    const pend = Y.pending(); const done = DB.yetkiTalepleri.filter((t) => t.durum !== 'Bekliyor').sort((a, b) => (a.kararTarihi < b.kararTarihi ? 1 : -1));
    const users = DB.kullanicilar.filter((u) => (showSube || u.tip !== 'Şube') && (!q || UI.norm(`${u.ad} ${u.sicil} ${u.rol} ${u.unvan} ${u.ekip} ${u.disiplin}`).includes(UI.norm(q))));
    const head = `${PAGES.crumbs([{ label: 'Ana Sayfa', href: '#/' }, { label: 'Ayarlar', href: '#/ayarlar' }, { label: 'Kullanıcılar ve Yetkiler' }])}
      <div class="page-head"><div><h1>Kullanıcılar ve Yetkiler</h1><div class="sub">Kişi ekleyin, çıkarın ve her kişinin hangi alanları düzenleyebileceğini belirleyin. Yetkisi olmayanlar ilgili ekranda “Yetki İste” ile talep açar.</div></div><div class="actions"><button class="btn btn-primary" data-y="add">${icon('plus', 'sm')}Kişi Ekle</button></div></div>
      <div class="seg" style="margin-bottom:14px" data-ytabs>${[['talepler', `Yetki Talepleri (${pend.length})`], ['degisiklikler', `Değişiklik Onayları (${Y.pendingChanges().length})`],['kisiler', `Kişiler ve Yetkiler (${DB.kullanicilar.filter((u) => u.tip !== 'Şube').length})`], ['alanlar', 'Yetki Alanları']].map(([v, l]) => `<label><input type="radio" name="ytab" value="${v}" ${tab === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
    let body = '';
    if (tab === 'talepler') {
      body = `<div class="card" style="margin-bottom:16px"><div class="card-head"><h3>${icon('key')} Onay Bekleyen Talepler <span class="count-pill">${pend.length}</span></h3></div><div class="card-body flush">${pend.length ? `<div class="mini-wrap"><table class="mini"><thead><tr><th>Kişi</th><th>İstenen Yetki</th><th>Süre</th><th>Gerekçe</th><th>Tarih</th><th class="right"></th></tr></thead><tbody>${pend.map((t) => `<tr><td><b>${esc(t.ad)}</b><br><small class="muted">Sicil ${esc(t.sicil)}</small></td><td>${esc((AREA[t.alan] || {}).l || t.alan)}</td><td class="nowrap">${esc(sureLbl(t.sureGun, t.bitisIstek))}</td><td class="muted">${esc(t.gerekce || '—')}</td><td class="nowrap">${fmtDate(t.tarih)}</td><td class="right nowrap"><button class="btn btn-sm btn-danger" data-y="no" data-id="${esc(t.id)}">${icon('x', 'sm')}Reddet</button> <button class="btn btn-sm btn-success" data-y="ok" data-id="${esc(t.id)}">${icon('check', 'sm')}İzin Ver…</button></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty" style="padding:28px"><div class="ill">${icon('checkCircle', 'lg')}</div><b>Bekleyen Yetki Talebi Yok</b>Kişiler yetkileri olmayan bir ekranda “Yetki İste” düğmesine bastığında talep burada ve bildirimlerinizde görünür.</div>`}</div></div>
        <div class="card"><div class="card-head"><h3>Sonuçlanan Talepler <span class="count-pill">${done.length}</span></h3></div><div class="card-body flush">${done.length ? `<div class="mini-wrap"><table class="mini"><thead><tr><th>Kişi</th><th>Yetki</th><th>Karar</th><th>Süre ve Değişiklikler</th><th>Karar Veren</th><th>Tarih</th><th class="right"></th></tr></thead><tbody>${done.slice(0, 40).map((t) => `<tr><td>${esc(t.ad)}</td><td>${esc((AREA[t.alan] || {}).l || t.alan)}</td><td>${suresiDoldu(t) ? UI.badge('Süresi Doldu', 'neutral') : t.durum === 'İptal Edildi' ? UI.badge('İptal Edildi', 'neutral') : UI.badge(t.durum, t.durum === 'Onaylandı' ? 'success' : 'danger')}</td><td class="muted">${t.durum === 'Onaylandı' ? `${esc(bitisLbl(t))}${denetimVar(t) ? ' · onaya tabi' : t.denetim ? ' · doğrudan' : ''}` : '—'}</td><td>${esc(t.kararVeren)}</td><td class="nowrap">${fmtDate(t.kararTarihi)}</td><td class="right nowrap">${grantActive(t) ? `<button class="btn btn-sm btn-danger" data-y="rv" data-id="${esc(t.id)}" title="Verilen yetkiyi hemen geri al">${icon('x', 'sm')}Yetkiyi İptal Et</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted" style="margin:0;padding:16px">Henüz sonuçlanan talep yok.</p>'}</div></div>`;
    } else if (tab === 'degisiklikler') {
      const byP = {}; Y.pendingChanges().forEach((e) => { (byP[e.sicil] = byP[e.sicil] || []).push(e); });
      const dsl = (e) => `${esc((AREA[DS_AREA[e.ds]] || {}).l || e.ds)}<br><small class="muted">${esc(e.ds)} · ${esc(e.kayit)}</small>`;
      const val = (v) => `<span class="yd-val">${esc(String(v || '—').slice(0, 120))}</span>`;
      const fl = (ds, k) => { if (k === '(kayıt)') return 'Kayıt'; const C = (window.PAGES && PAGES.COLS) || {}; const c = (C[ds] || []).find((x) => x.key === k) || Object.values(C).flat().find((x) => x.key === k); return c ? c.label : k; };
      const zaman = (z) => esc(new Date(z).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }));
      const recent = (DB.degisiklikler || []).filter((e) => e.onay && e.onay !== 'Bekliyor').slice(0, 30);
      const ids = (l) => esc(l.map((e) => e.id).join(','));
      body = (Object.keys(byP).length ? Object.values(byP).map((l) => `<div class="card" style="margin-bottom:16px"><div class="card-head" style="flex-wrap:wrap;gap:8px"><h3>${icon('edit')} ${esc(l[0].kim)} <span class="count-pill">${l.length}</span></h3><span class="grow"></span><button class="btn btn-sm btn-danger" data-y="cno" data-ids="${ids(l)}">${icon('undo', 'sm')}Tümünü Reddet</button><button class="btn btn-sm btn-success" data-y="cok" data-ids="${ids(l)}">${icon('check', 'sm')}Tümünü Onayla</button></div><div class="card-body flush"><div class="mini-wrap"><table class="mini"><thead><tr><th>Kayıt</th><th>Alan</th><th>Eski → Yeni</th><th>Zaman</th><th class="right"></th></tr></thead><tbody>${l.map((e) => `<tr><td>${dsl(e)}</td><td>${esc(fl(e.ds, e.alan))}</td><td>${val(e.eski)} → <b>${val(e.yeni)}</b></td><td class="nowrap">${zaman(e.zaman)}</td><td class="right nowrap"><button class="btn btn-sm btn-danger" data-y="cno" data-ids="${esc(e.id)}" title="Reddet ve eski değere döndür">${icon('undo', 'sm')}Reddet</button> <button class="btn btn-sm btn-success" data-y="cok" data-ids="${esc(e.id)}">${icon('check', 'sm')}Onayla</button></td></tr>`).join('')}</tbody></table></div></div></div>`).join('')
        : `<div class="card" style="margin-bottom:16px"><div class="empty" style="padding:28px"><div class="ill">${icon('checkCircle', 'lg')}</div><b>Onay Bekleyen Değişiklik Yok</b>Yetki verirken “Onayıma gelsin” seçtiğiniz kişilerin değişiklikleri burada toplanır. Değişiklikler hemen uygulanır; reddettiğiniz değişiklik eski değerine döner.</div></div>`)
        + `<div class="card"><div class="card-head"><h3>Son Sonuçlananlar <span class="count-pill">${recent.length}</span></h3></div><div class="card-body flush">${recent.length ? `<div class="mini-wrap"><table class="mini"><thead><tr><th>Kişi</th><th>Kayıt</th><th>Alan</th><th>Eski → Yeni</th><th>Karar</th><th>Karar Veren</th></tr></thead><tbody>${recent.map((e) => `<tr><td>${esc(e.kim)}</td><td>${dsl(e)}</td><td>${esc(fl(e.ds, e.alan))}</td><td>${val(e.eski)} → ${val(e.yeni)}</td><td>${UI.badge(e.onay, e.onay === 'Onaylandı' ? 'success' : 'danger')}</td><td class="nowrap">${esc(e.onayVeren || '')} · ${fmtDate(e.onayTarihi)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted" style="margin:0;padding:16px">Henüz sonuçlanan değişiklik yok.</p>'}</div></div>`;
    } else if (tab === 'kisiler') {
      body = `<div class="card"><div class="card-head" style="flex-wrap:wrap;gap:10px"><div class="input-icon" style="width:min(320px,100%)">${icon('search', 'sm')}<input class="input" data-yq placeholder="Kişi, rol, ekip ara…" value="${esc(q)}"></div><label class="check" style="margin:0"><input type="checkbox" data-ysube ${showSube ? 'checked' : ''}> Şube kullanıcılarını da göster</label><span class="grow"></span><small class="muted">İşaret değişince hemen kaydedilir · <span class="badge violet plain">Özel</span> kişiye özel ayarlanmış</small></div>
        <div class="card-body flush"><div class="mini-wrap yetki-wrap"><table class="mini yetki-table"><thead><tr><th>Kişi</th>${AREAS.map((a) => `<th class="center" title="${esc(a.d)}">${icon(a.ic, 'sm')}<br>${esc(a.l)}</th>`).join('')}<th class="right"></th></tr></thead><tbody>${users.slice(0, 300).map((u) => { const l = of(u); const adm = isAdminRole(u); return `<tr data-sicil="${esc(u.sicil)}" class="${u.aktif === 'Pasif' ? 'muted' : ''}"><td><b>${esc(u.ad)}</b>${custom(u) ? ' <span class="badge violet plain">Özel</span>' : ''}${u.aktif === 'Pasif' ? ' <span class="badge plain">Pasif</span>' : ''}<br><small class="muted">${esc(u.sicil)} · ${esc(u.rol)}${u.unvan && u.unvan !== u.rol ? ` · ${esc(u.unvan)}` : ''}${u.ekip ? ` · ${esc(u.ekip)}` : ''}</small></td>${AREAS.map((a) => { const ts = !adm && !base(u).includes(a.id) ? sureliOf(u.sicil).find((x) => x.alan === a.id) : null; return `<td class="center"><label class="switch sm" title="${adm ? 'Yönetici rolü tüm alanlarda yetkilidir' : esc(a.l)}"><input type="checkbox" data-ya="${esc(a.id)}" ${l.includes(a.id) ? 'checked' : ''} ${adm ? 'disabled' : ''}><span></span></label>${ts ? `<small class="yt-sureli" title="Süreli yetki: ${esc(bitisLbl(ts))}${denetimVar(ts) ? ' · değişiklikleri onayınıza gelir' : ''}">${icon('clock', 'sm')}${ts.bitis === SURESIZ ? '∞' : esc(fmtDate(ts.bitis).slice(0, 5))}${denetimVar(ts) ? ' ✓' : ''}</small>` : ''}</td>`; }).join('')}<td class="right nowrap">${custom(u) && !adm ? `<button class="icon-btn sm" data-y="def" title="Rolün varsayılan yetkilerine dön">${icon('undo', 'sm')}</button>` : ''}<button class="icon-btn sm" data-y="edit" title="Kişiyi düzenle">${icon('edit', 'sm')}</button>${String(u.sicil) === String(DB.ME.sicil) ? '' : `<button class="icon-btn sm" data-y="del" title="Kişiyi çıkar">${icon('trash', 'sm')}</button>`}</td></tr>`; }).join('') || `<tr><td colspan="${AREAS.length + 2}" class="muted" style="text-align:center;padding:22px">Kişi bulunamadı</td></tr>`}</tbody></table></div>${users.length > 300 ? `<p class="muted" style="padding:10px 14px;margin:0">İlk 300 kişi gösteriliyor; aramayla daraltın.</p>` : ''}</div></div>`;
    } else {
      body = `<div class="grid g-2">${AREAS.map((a) => { const n = DB.kullanicilar.filter((u) => u.tip !== 'Şube' && u.aktif !== 'Pasif' && of(u).includes(a.id)).length; return `<div class="card"><div class="card-body row" style="gap:12px;align-items:flex-start"><span class="kpi-icon" style="width:38px;height:38px;border-radius:10px;display:grid;place-items:center;background:var(--primary-50);color:var(--primary);flex:none">${icon(a.ic)}</span><div><b>${esc(a.l)}</b><p class="muted" style="margin:4px 0 6px;font-size:13px">${esc(a.d)}</p><span class="tag">${fmtInt(n)} yetkili kişi</span></div></div></div>`; }).join('')}</div>
        <div class="card" style="margin-top:16px"><div class="card-head"><h3>Varsayılan Yetkiler</h3></div><div class="card-body"><ul class="checklist">${['Yönetici, Müdür Yardımcısı, Birim ve Bölüm Müdürleri: tüm alanlar', 'Gayrimenkul ekibi: gayrimenkul bilgileri, bina ve şube kartları, satın alma', 'Muhasebe birimi: fatura girişi ve muhasebe kontrolü', 'Mimar ve mühendisler: bina ve şube kartları, projeler, fatura ilk veri girişi, satın alma, görev işlemleri (gayrimenkul bilgileri hariç)', 'Teknikerler: görev işlemleri', 'Şube kullanıcıları: yalnızca talep açar'].map((x) => `<li class="ok">${icon('checkCircle', 'sm')}${esc(x)}</li>`).join('')}</ul><p class="muted" style="font-size:12.5px;margin:8px 0 0">Kişiye özel değişiklik yapıldığında o kişi için varsayılan yerine özel liste geçerli olur; “Varsayılana Dön” ile geri alınır.</p></div></div>`;
    }
    root.innerHTML = head + body;
    const rr = () => APP.rerender();
    root.querySelector('[data-ytabs]').onchange = (e) => { tab = e.target.value; rr(); };
    const qi = root.querySelector('[data-yq]'); if (qi) { let d; qi.oninput = () => { clearTimeout(d); d = setTimeout(() => { q = qi.value; rr(); setTimeout(() => { const n = document.querySelector('[data-yq]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 0); }, 250); }; }
    const sb = root.querySelector('[data-ysube]'); if (sb) sb.onchange = () => { showSube = sb.checked; rr(); };
    root.addEventListener('change', (e) => {
      const c = e.target.closest('[data-ya]'); if (!c) return; const tr = c.closest('[data-sicil]'); const u = DB.get('kullanicilar', tr.dataset.sicil); if (!u) return;
      const l = new Set(base(u)); if (c.checked) l.add(c.dataset.ya); else l.delete(c.dataset.ya);
      // Kapatılan alandaki süreli yetkiler de dünden itibaren sona ermiş sayılır
      if (!c.checked) sureliOf(u.sicil).filter((x) => x.alan === c.dataset.ya).forEach((x) => DB.update('yetkiTalepleri', x.id, { bitis: DB.ahead(-1), karar: `${x.karar ? `${x.karar} · ` : ''}${DB.ME.ad} tarafından sonlandırıldı` }));
      DB.update('kullanicilar', u.sicil, { yetkiler: l.size ? [...l].join(',') : '-' });
      toast(`${esc(u.ad)}: “${esc(AREA[c.dataset.ya].l)}” ${c.checked ? 'açıldı' : 'kapatıldı'}`);
      const td = tr.querySelector('td'); if (td && !td.querySelector('.badge.violet')) td.querySelector('b').insertAdjacentHTML('afterend', ' <span class="badge violet plain">Özel</span>');
      const son = tr.lastElementChild; if (son && !son.querySelector('[data-y=def]')) son.insertAdjacentHTML('afterbegin', `<button class="icon-btn sm" data-y="def" title="Rolün varsayılan yetkilerine dön">${icon('undo', 'sm')}</button>`);
    });
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-y]'); if (!b) return; const a = b.dataset.y;
      if (a === 'add') { userDialog(null, rr); return; }
      if (a === 'ok') { approveDialog(b.dataset.id, rr); return; }
      if (a === 'no') { decide(b.dataset.id, false); rr(); APP.refreshNav(); return; }
      if (a === 'rv') { const t = DB.get('yetkiTalepleri', b.dataset.id); if (t && (await confirmBox('Yetkiyi İptal Et', `<b>${esc(t.ad)}</b> kişisinin “${esc((AREA[t.alan] || {}).l || t.alan)}” yetkisi hemen kapatılacak. Kişiye bildirim gider; gerekirse yeniden yetki isteyebilir.`, 'İptal Et', true))) { revoke(t.id); rr(); APP.refreshNav(); } return; }
      if (a === 'cok' || a === 'cno') { if (a === 'cno' && b.dataset.ids.includes(',') && !(await confirmBox('Değişiklikleri Reddet', 'Bu kişinin onay bekleyen değişikliklerinin hepsi eski değerlerine döndürülecek.', 'Tümünü Reddet', true))) return; judgeMany(b.dataset.ids.split(','), a === 'cok'); rr(); APP.refreshNav(); return; }
      const tr = b.closest('[data-sicil]'); const u = tr && DB.get('kullanicilar', tr.dataset.sicil); if (!u) return;
      if (a === 'edit') userDialog(u, rr);
      if (a === 'def') { DB.update('kullanicilar', u.sicil, { yetkiler: '' }); toast(`${esc(u.ad)} varsayılan yetkilere döndü`); rr(); }
      if (a === 'del' && (await confirmBox('Kişiyi Çıkar', `<b>${esc(u.ad)}</b> (${esc(u.sicil)}) kullanıcı listesinden çıkarılacak. Kayıtlardaki adı silinmez; Geri Al ile geri getirebilirsiniz.`, 'Çıkar', true))) { DB.remove('kullanicilar', u.sicil); APP.undoToast(`${esc(u.ad)} kullanıcı listesinden çıkarıldı`, rr); rr(); }
    });
  };
})();
