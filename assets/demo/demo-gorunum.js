/* =========================================================
   DEMO BÖLÜMÜ · Hızlı görünümler, kullanıcı değiştirme ve şifresiz sunum girişi
   Yalnızca sunum içindir. Gerçek kullanıma geçerken bu klasör silinir: kaldırma adımları assets/demo/OKUBENI.md dosyasındadır.
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, toast, modal } = UI; const LS = DB.LS; const ME = DB.ME; const D = window.DEMO;
  // Hızlı görünümler: [anahtar, ad]
  const GORUNUM = [['calisan', 'Çalışan'], ['yonetici', 'Yönetici'], ['talep', 'Talep Sahibi'], ['firma', 'Firma']];
  D.GORUNUM = GORUNUM;
  const ad = (k) => (GORUNUM.find((x) => x[0] === k) || ['', k])[1];
  const eski = { mimar: 'calisan', mudyrd: 'yonetici' }; // önceki adlar

  function kisi(tur) {
    const U = DB.kullanicilar.filter((u) => u.aktif !== 'Pasif'); const ben = U.find((u) => String(u.sicil) === String(D.KISI.sicil));
    if (tur === 'calisan') return (ben && ben.disiplin === 'Mimar' && ben) || U.find((u) => u.disiplin === 'Mimar' && u.rol === 'Personel');
    // Yönetici görünümü: çalışanın bağlı olduğu müdür yardımcısı (faturaları onay için ona gelir)
    if (tur === 'yonetici') return (ben && ben.amirSicil && U.find((u) => String(u.sicil) === String(ben.amirSicil) && u.rol === 'Müdür Yardımcısı')) || U.find((u) => u.rol === 'Müdür Yardımcısı');
    // Talep sahibi: şube kadrosundan müdür yardımcısı (kendisine bağlı 2. müdür ve yetkilileri görür)
    if (tur === 'talep') return U.find((u) => u.tip === 'Şube' && u.unvan === 'Müdür Yardımcısı' && /^ataşehir\//i.test(String(u.birim).toLocaleLowerCase('tr-TR'))) || U.find((u) => u.tip === 'Şube' && u.unvan === 'Müdür Yardımcısı') || U.find((u) => u.tip === 'Şube');
    return null;
  }
  const simdiki = () => { if (ME.rol === 'Müdür Yardımcısı') return 'yonetici'; if (ME.tip === 'Şube') return 'talep'; if (ME.disiplin === 'Mimar' && ME.rol === 'Personel') return 'calisan'; return ''; };
  const gec = (u) => { LS.set('meSicil', String(u.sicil)); APP.applyUser(); APP.kabukYenile(); };

  D.hizli = (tur) => {
    tur = eski[tur] || tur; const l = ad(tur);
    if (tur === 'firma') { D.firmaAc(); return; }
    const u = kisi(tur);
    if (!u && tur === 'calisan') { LS.del('meSicil'); APP.applyUser(); APP.kabukYenile(); toast(`${l} görünümü: ${esc(ME.ad)}`); return; } // veri boş olsa da açılır
    if (!u) { toast(DB.kullanicilar.length ? `${l} görünümü için uygun bir kullanıcı bulunamadı. Veri dosyasındaki Kullanıcılar sekmesini kontrol edin.` : `${l} görünümü için kullanıcı listesi gerekiyor. Ayarlar › Deneme Verisi Oluştur ile örnek veri yükleyin veya veri dosyanızı geri yükleyin.`, { type: 'warn', ms: 7000 }); return; }
    gec(u); toast(`${l} görünümü: ${esc(u.ad)} (${esc(u.tip === 'Şube' ? `${u.unvan} · ${u.birim}` : u.rol)}${u.disiplin ? ` · ${esc(u.disiplin)}` : ''})`);
  };
  // Firma görünümü ayrı bir sayfadır: iç portalın hiçbir ekranı ve verisi orada bulunmaz
  D.firmaAc = async (no) => {
    const say = (f) => DB.gorevler.filter((g) => (g.firmaId ? String(g.firmaId) === String(f.id) : g.firma === f.ad) && ['Açık', 'Görev Onayda'].includes(g.statu)).length;
    const l = DB.firmalar.filter((f) => f.aktif !== 'Pasif' && f.disErisim === 'Açık').map((f) => [f, say(f)]).sort((a, b) => b[1] - a[1]); const f = no ? DB.get('firmalar', no) : l.length ? l[0][0] : null;
    if (!f) { toast('Firma görünümü için dış erişimi açık bir firma gerekiyor. Ayarlar › Deneme Verisi Oluştur ile örnek veri yükleyin.', { type: 'warn', ms: 7000 }); return; }
    await DB.flush(); try { sessionStorage.setItem('ip.firmaDemo', JSON.stringify({ id: String(f.id), zaman: Date.now() })); } catch (e) { /* yok say */ } location.href = 'firma.html';
  };

  function kullaniciDegistir() {
    if (!DB.kullanicilar.length) { toast('Kullanıcı listesi boş. Ayarlar › Deneme Verisi Oluştur’u kullanın veya veri dosyasındaki Kullanıcılar sekmesini doldurun.', { type: 'warn', ms: 6000 }); return; }
    const foot = document.createElement('div'); foot.style.display = 'contents'; foot.innerHTML = '<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>Geçiş Yap</button>';
    const m = modal({ title: 'Kullanıcı / Rol Değiştir', icon: 'users', body: `<p class="muted" style="margin-top:0">Sunum için: oturumdaki kullanıcıyı Kullanıcılar tablosundan seçin. Rol ve disiplin; not gönderme, eksik veri uyarıları ve otomasyon yetkilerini belirler.</p><div class="field"><label for="us">Kullanıcı</label><input class="input" id="us" value="${esc(ME.ad)}"></div>`, foot });
    const sec = UI.combo(m.el.querySelector('#us'), DB.kullanicilar.map((u) => ({ value: u.ad, label: u.ad, sub: `${u.sicil} · ${u.rol}${u.disiplin ? ` · ${u.disiplin}` : ''}` })));
    foot.querySelector('[data-ok]').onclick = () => { const u = DB.kullanicilar.find((x) => x.ad === sec.value()); if (!u) { toast('Listeden bir kullanıcı seçin', { type: 'error' }); return; } m.close(); gec(u); toast(`${esc(u.ad)} · ${esc(u.rol)} olarak devam ediliyor`); };
  }

  /* ---------------- Kullanıcı menüsündeki bölüm ---------------- */
  D.menuHtml = () => `<button class="dd-item" data-demo="kullanici">${icon('users', 'sm')}Kullanıcı / Rol Değiştir</button><div class="dd-label">Hızlı Görünüm (sunum için)</div><div class="quick-roles">${GORUNUM.map(([k, l]) => `<button class="chip ${simdiki() === k ? 'on' : ''}" data-qr="${k}">${l}</button>`).join('')}</div>`;
  D.menuBagla = (dd) => dd.addEventListener('click', (e) => { const q = e.target.closest('[data-qr]'); if (q) { UI.closeDropdown(); D.hizli(q.dataset.qr); return; } if (e.target.closest('[data-demo=kullanici]')) { UI.closeDropdown(); kullaniciDegistir(); } });

  /* ---------------- Ayarlar › Veri dosyası: deneme verisi ---------------- */
  D.dugmeHtml = () => `<button class="btn" data-demo-yukle title="Portalı kurgusal örnek veriyle doldurur">${icon('zap', 'sm')}Deneme Verisi Oluştur</button>`;
  D.yukle = async () => {
    const veri = JSON.parse(JSON.stringify(D.veri())); const foto = []; // örnek yazışmalardaki fotoğraflar çizilerek üretilir
    for (const m of veri.firmaMesaj.filter((x) => x.tur === 'dosya')) { const f = await ornekFoto(); if (f) { m.boyut = f.buf.byteLength; foto.push([`fd:${m.id}`, f]); } }
    await DB.replaceData(veri, { kaynak: 'Deneme verisi' }, { full: true }); for (const [k, v] of foto) await DB.KV.set(k, v); if (window.AFET) AFET.reset(); if (window.TADILAT) await tadilatGoruntuleri();
    EXCEL.resetCatalog(); APP.applyUser(); APP.autoMatch(); APP.refreshNav(); APP.rerender();
  };
  async function ornekFoto() {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 800; const g = c.getContext('2d'); if (!g) return null;
    const z = g.createLinearGradient(0, 0, 0, 800); z.addColorStop(0, '#dfe9f8'); z.addColorStop(1, '#b9cbe6'); g.fillStyle = z; g.fillRect(0, 0, 1200, 800); g.fillStyle = '#8b98ae'; g.fillRect(0, 610, 1200, 190);
    g.fillStyle = '#f7f9fc'; g.fillRect(250, 150, 700, 430); g.strokeStyle = '#1d3a72'; g.lineWidth = 12; g.strokeRect(250, 150, 700, 430); g.fillStyle = '#1d3a72'; g.fillRect(250, 150, 700, 84); g.fillStyle = '#fff'; g.font = '600 38px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.fillText('İş Bitimi · Örnek Fotoğraf', 600, 205);
    g.fillStyle = '#7fb4e8'; [330, 520, 710].forEach((x) => g.fillRect(x, 300, 150, 190)); g.strokeStyle = '#16a34a'; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(950, 640); g.lineTo(1000, 695); g.lineTo(1100, 575); g.stroke();
    const al = (k) => new Promise((r) => k.toBlob((b) => (b ? b.arrayBuffer().then(r) : r(null)), 'image/jpeg', 0.85)); const k = document.createElement('canvas'); k.width = 420; k.height = 280; k.getContext('2d').drawImage(c, 0, 0, 420, 280); const buf = await al(c), kucuk = await al(k); return buf && kucuk ? { buf, kucuk, type: 'image/jpeg' } : null;
  }
  // Haftalık tadilat programı için geçen ve bu Pazartesinin görüntüleri
  async function tadilatGoruntuleri() {
    const pzt = (geri) => { const d = new Date(DB.TODAY); while (d.getDay() !== 1) d.setDate(d.getDate() - 1); d.setDate(d.getDate() - geri); d.setHours(12, 30, 0, 0); return d; };
    const bu = { id: 'TSdemo2', tarih: pzt(0).toISOString(), oto: true, kisi: 'Sistem', rows: TADILAT.satirlar() };
    const kaydir = (iso, n) => { if (!iso) return ''; const d = new Date(`${iso}T12:00`); d.setDate(d.getDate() + n); return DB.iso(d); };
    const once = bu.rows.map((r) => ({ ...r })); const ileri = once.map((r) => ({ r })).filter(({ r }) => r.hizmeteBaslama && r.hizmeteBaslama >= DB.iso(DB.TODAY));
    ileri.forEach(({ r }, j) => { if (j % 4 === 0) r.hizmeteBaslama = ''; else if (j % 4 === 1) r.hizmeteBaslama = kaydir(r.hizmeteBaslama, -7); else if (j % 4 === 2 && r.etapTarihi) r.etapTarihi = kaydir(r.etapTarihi, 5); });
    if (ileri[3]) once.splice(once.indexOf(ileri[3].r), 1);
    await TADILAT.goruntuYaz([bu, { id: 'TSdemo1', tarih: pzt(7).toISOString(), oto: true, kisi: 'Sistem', rows: once }]); LS.set('tadilat.sonCalisma', bu.tarih); LS.del('tadilat.sonOzet');
  }

  /* ---------------- Sunum girişi: her kullanıcı adı ve şifre kabul edilir ---------------- */
  D.kimlik = {
    ad: 'demo',
    not: () => 'Demo sürümü: herhangi bir kullanıcı adı ve şifreyle giriş yapabilirsiniz. Veriler örnek amaçlıdır.',
    giris: async () => ({}), // kim olduğu değişmez: son seçilen görünüm sürer
    sifirla: async () => 'Sıfırlama bağlantısı gönderildi (demo)',
    cikis: async () => {}, acik: async () => null,
  };

  // Birim fiyat listesi olmayan eski örnek veriye liste bir kez eklenir
  window.addEventListener('db:yuklendi', () => { DEMO_KALEM.tamamla().then((l) => { if (!l || DB.birimFiyatlar.length) return; l.forEach((r) => DB.DS.birimFiyatlar.push(r)); DB.tazele(); if (document.getElementById('app')) APP.rerender(); }).catch(() => {}); });
  // Daha önce yüklenmiş örnek verideki örnek firmalara firma ekranı erişimi açılır (gerçek veriye dokunulmaz)
  window.addEventListener('db:yuklendi', () => {
    if (LS.get('demoTamam', 0) === 1 || !DB.subeler.length) return; LS.set('demoTamam', 1); if (!DB.firmalar.some((f) => !f.disErisim)) return;
    const adlar = new Map(D.veri().subeler.map((s) => [String(s.kod), s.ad])); if (!DB.subeler.every((s) => adlar.get(String(s.kod)) === s.ad)) return;
    DB.withSource('Otomasyon', () => DB.firmalar.forEach((f) => { if (!f.disErisim && /^FRM-[123]$/.test(f.id)) DB.update('firmalar', f.id, { disErisim: 'Açık' }); }));
  });
})();
