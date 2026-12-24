/* =========================================================
   Hakediş (kurum tarafı): görev kartındaki Hakediş sekmesi, hakediş penceresi ve birim fiyat listesi
   - Tablonun kendisi firma ekranıyla ortaktır (hakedis.js). Firma kalemleri kendi ekranında girer; kurum aynı satırları görür ve düzenler.
   - Hazır kalemler Talep Yönetimi › Tanımlar ve Raporlar › Birim Fiyat Listesi ekranından yönetilir.
   - Görevin hakediş tutarı, kalem girildiyse kalemlerin toplamıdır; kalem yoksa tek tutar yazılabilir.
   ========================================================= */
(function () {
  'use strict';
  const { icon, esc, toast, modal, fmtMoney } = UI; const H = HAKEDIS; const HK = window.HAKEDISKURUM = {}; const bugun = () => DB.iso(new Date());
  const satirlar = (g) => g.hakedisKalem || []; const elleSay = (l) => l.filter((k) => !k.kalemId).length;
  HK.hazirlar = (g) => { const f = FIRMADONUS.firma(g); return H.gecerli(DB.birimFiyatlar, f ? f.id : ''); };
  const bildir = (m, tur) => toast(esc(m), tur === 'hata' ? { type: 'error' } : {});

  /* ---------------- Görev kartındaki sekme ---------------- */
  HK.sekme = (g, yenile) => ({ label: 'Hakediş', count: satirlar(g).length || null, render: (h) => ciz(h, g, yenile) });
  function ciz(h, g, yenile) {
    const l = satirlar(g); const acik = ['Açık', 'Görev Onayda'].includes(g.statu) && YETKI.can('talep'); const dis = FIRMADONUS.acik(g); const elle = elleSay(l); const tutar = Number(g.hakedis) || 0; const tl = H.toplam(l); const not = [];
    if (l.length && g.statu === 'Açık' && dis) not.push(['', 'edit', 'Firma bu kalemleri henüz onaya göndermedi; gönderene kadar değiştirebilir.']);
    if (elle && acik) not.push(['warning', 'alert', `<b>${elle} kalem</b> birim fiyat listesinde yok, fiyatı elle girilmiş. Onaylamadan önce kontrol edin.`]);
    if (l.length && tutar > 0 && Math.abs(tutar - tl) > 0.004) not.push(['warning', 'alert', g.statu === 'Açık' ? `Kayıtlı hakediş tutarı ${esc(fmtMoney(tutar))}; firma tabloyu yeniden gönderince güncellenir.` : `Kayıtlı hakediş tutarı ${esc(fmtMoney(tutar))}, kalemlerin toplamı ${esc(fmtMoney(tl))}. Düzenle ile tabloyu kaydederseniz tutar toplama eşitlenir.`]);
    const c = document.createElement('div'); c.className = 'card hak-card'; c.innerHTML = `<div class="card-head"><h3>${icon('receipt')} Hakediş${l.length ? ` <span class="count-pill">${l.length}</span>` : ''}</h3><div class="actions">${l.length ? `<button type="button" class="btn btn-sm" data-hk="xlsx">${icon('download', 'sm')}Excel'e Aktar</button>` : ''}${acik ? `<button type="button" class="btn btn-sm btn-primary" data-hk="duzenle">${icon('edit', 'sm')}${l.length || tutar ? 'Düzenle' : 'Hakediş Gir'}</button>` : ''}</div></div><div class="card-body">${not.map(([t, i, m]) => `<div class="notice ${t}" style="margin-bottom:12px">${icon(i, 'sm')}<span>${m}</span></div>`).join('')}<div data-hk-t></div></div>`;
    const t = c.querySelector('[data-hk-t]'); if (l.length) t.appendChild(H.tablo({ kalemler: l, duzenle: false }).el);
    else t.innerHTML = `<div class="empty" style="padding:26px 12px"><b>${tutar > 0 ? `Hakediş tutarı: ${esc(fmtMoney(tutar))}` : 'Henüz hakediş girilmedi'}</b>${tutar > 0 ? 'Bu görevde kalemler tek tek girilmemiş, yalnızca toplam tutar yazılmış.' : dis ? 'Firma kalemleri kendi ekranındaki tabloya girer; siz de buradan girebilirsiniz.' : 'Kalemleri hazır listeden seçerek veya elle yazarak girebilirsiniz.'}</div>`;
    c.addEventListener('click', (e) => { const b = e.target.closest('[data-hk]'); if (!b) return; if (b.dataset.hk === 'xlsx') UI.download(`hakedis-${g.gorevNo}.xlsx`, H.xlsx(l, `Hakediş ${g.gorevNo}`)); else HK.pencere(g.gorevNo, yenile); });
    h.innerHTML = ''; h.appendChild(c);
  }
  // Görev başka firmaya geçerken önceki firmanın hakedişi kaldırılır; dökümü yorumlarda (yalnızca kurum görür) kalır
  HK.var = (g) => satirlar(g).length > 0 || Number(g.hakedis) > 0;
  HK.devirNotu = (g) => { const l = satirlar(g); return `Görev başka firmaya yönlendirildi. ${g.firma} hakedişi kaldırıldı: ${l.length ? `${H.ozet(l)} (KDV hariç). Kalemler: ${l.map((k) => `${[k.kod, k.ad].filter(Boolean).join(' ')} (${H.yaz(k.adet, 'adet')} ${k.birim}${k.metraj === '' ? '' : ` × ${H.yaz(k.metraj, 'metraj')}`} × ${H.yaz(k.birimFiyat, 'para')} ₺)`).join('; ')}` : fmtMoney(Number(g.hakedis))}`.slice(0, 4000); };
  // Onay penceresinde gösterilen özet
  HK.ozetHtml = (g) => { const l = satirlar(g); const t = l.length ? H.toplam(l) : Number(g.hakedis) || 0; const e = elleSay(l); return `<div class="notice ${t > 0 ? '' : 'warning'}" style="margin-bottom:14px">${icon(t > 0 ? 'receipt' : 'alert', 'sm')}<span>${t > 0 ? `Onaylanacak hakediş: <b>${esc(fmtMoney(t))}</b>${l.length ? ` · ${l.length} kalem, KDV hariç${e ? ` · ${e} kalem birim fiyat listesinde yok` : ''}` : ''}` : 'Bu görevde hakediş girilmemiş. Onaylarsanız firmanın iş yükünde hakedişi bekleyen iş olarak kalır.'}</span></div>`; };

  /* ---------------- Hakediş penceresi ----------------
     Kapanış kontrol listesi yalnızca görev bu pencereden onaya gönderilecekse önce istenir. */
  HK.pencere = (no, onDone) => {
    const g = DB.get('gorevler', no); if (!g) return; if (!YETKI.can('talep')) { YETKI.deny('talep'); return; }
    if (g.statu === 'Açık' && !(g.kontrol && (g.kontrol.maddeler || []).length)) { PAGES.checklistDialog(no, 'Hakediş girişi', () => HK.pencere(no, onDone)); return; }
    KILIT.sar('gorevler', no, no, () => pencere(no, onDone));
  };
  function pencere(no, onDone) {
    const g = DB.get('gorevler', no); if (!g) return null; const ilk = satirlar(g).map((k) => ({ ...k })); const hazir = HK.hazirlar(g); const tk = `hakedis:${no}`; const taslak = OTURUM.taslak(tk); const tekTutar = !ilk.length && Number(g.hakedis) > 0 ? H.yaz(Number(g.hakedis), 'para') : '';
    const foot = document.createElement('div'); foot.style.display = 'contents'; foot.innerHTML = `<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${icon('check', 'sm')}Hakedişi Kaydet</button>`;
    let elle = tekTutar, degisti = false, bitti = false;
    const m = modal({ title: 'Hakediş Girişi', icon: 'receipt', wide: true, foot, onClose: () => { if (!degisti || bitti) return; taslakYaz(); toast('Kaydetmediğiniz hakediş taslak olarak saklandı; pencereyi yeniden açınca geri yükleyebilirsiniz', { ms: 6000 }); }, body: `<p class="muted" style="margin-top:0">${esc(g.firma)} · ${esc(g.konu)}</p>
      ${taslak ? `<div class="notice warning" data-hk-taslak style="margin-bottom:12px">${icon('edit', 'sm')}<span class="grow">Kaydedilmemiş bir hakediş taslağınız var (${new Date(taslak.zaman).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}).</span><button type="button" class="btn btn-sm btn-primary" data-t="geri">Geri Yükle</button><button type="button" class="btn btn-sm" data-t="sil">Sil</button></div>` : ''}<div data-hk-t></div>
      <div class="form-grid" style="margin-top:18px"><div class="field"><label for="hk">Hakediş tutarı (₺) <span class="req">*</span></label><input class="input" id="hk" inputmode="decimal" autocomplete="off" placeholder="örn. 12.500,00"><small class="muted" data-hk-not></small></div><div class="field"><label for="ht">Tamamlanma</label><input class="input" type="date" id="ht" value="${esc(g.tamamlanma || bugun())}" max="${bugun()}"></div><div class="field span-2"><label for="ha">Açıklama</label><textarea class="textarea" id="ha">${esc(g.aciklama || '')}</textarea></div></div>
      <div class="notice" style="margin-top:12px">${icon('info', 'sm')}<span>${g.statu === 'Açık' ? 'Hakediş girilen görev firmanın mevcut iş sayısından düşer ve görev onaya gönderilir.' : 'Değişiklik görevin hakediş tutarını günceller; görev onay bekler durumda kalır.'}${FIRMADONUS.acik(g) ? ' Firma, hakediş kalemlerini kendi ekranında görür; açıklama gösterilmez.' : ''}</span></div>` });
    m.el.classList.add('hk-genis'); const q = (s) => m.el.querySelector(s); const tI = q('#hk');
    const esitle = (l) => { const var0 = l.length > 0; if (var0 && !tI.readOnly) elle = tI.value; tI.readOnly = var0; tI.value = var0 ? H.yaz(H.toplam(l), 'para') : elle; tI.classList.remove('invalid'); q('[data-hk-not]').textContent = var0 ? 'Tablodaki kalemlerin toplamı (KDV hariç)' : 'Kalem girmeden yalnızca toplam tutar da yazabilirsiniz'; };
    const T = H.tablo({ kalemler: ilk, hazir, kilitAc: true, bildir, degisti: (l) => { degisti = true; esitle(l); } }); q('[data-hk-t]').appendChild(T.el); tI.value = tekTutar; esitle(ilk);
    const taslakYaz = () => OTURUM.taslakYaz(tk, { kalemler: T.oku(), tutar: tI.readOnly ? '' : tI.value, tarih: q('#ht').value, aciklama: q('#ha').value }); OTURUM.dinle(m.el, () => { if (!degisti) return false; taslakYaz(); return true; });
    m.el.addEventListener('input', (e) => { if (['hk', 'ht', 'ha'].includes(e.target.id)) { degisti = true; e.target.classList.remove('invalid'); } });
    const tn = q('[data-hk-taslak]'); if (tn) tn.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (!b) return; if (b.dataset.t === 'geri') { const v = taslak.vals; T.yaz(v.kalemler || []); esitle(T.oku()); if (!tI.readOnly) tI.value = v.tutar || ''; if (v.tarih) q('#ht').value = v.tarih; q('#ha').value = v.aciklama || ''; degisti = true; toast('Taslak geri yüklendi; kontrol edip kaydedin'); } else OTURUM.taslakSil(tk); tn.remove(); });
    foot.querySelector('[data-ok]').onclick = () => {
      const son = DB.get('gorevler', no); if (!son) return; const e = T.dogrula(); if (e.length) { bildir(`Hakediş tablosunda ${e[0].m}`, 'hata'); return; }
      const kayitli = satirlar(son); const l = T.oku(); const yeni = H.duzenle(H.birlestir(l, ilk.map((k) => k.id), kayitli, H.degisen(l, ilk)), hazir, kayitli, true); const v = yeni.length ? H.toplam(yeni) : H.sayi(tI.value);
      if (!(v > 0)) { tI.classList.add('invalid'); toast('Geçerli bir tutar girin', { type: 'error' }); if (!yeni.length) tI.focus(); return; }
      const fark = !H.ayni(yeni, kayitli); if (!DB.update('gorevler', no, { hakedisKalem: yeni, hakedis: v, tamamlanma: q('#ht').value || bugun(), aciklama: q('#ha').value.trim() || 'Hakediş girildi', statu: son.statu === 'Açık' ? 'Görev Onayda' : son.statu, baslangic: son.baslangic || son.tarih })) return;
      if (fark && FIRMADONUS.acik(son)) FIRMADONUS.ekle(son, { tur: 'karar', karar: 'hakedis', metin: yeni.length ? `Güncel hakediş: ${H.ozet(yeni)} (KDV hariç).` : 'Hakediş kalemleri kaldırıldı.' });
      bitti = true; OTURUM.taslakSil(tk); m.close(); APP.undoToast(`Hakediş kaydedildi · ${esc(son.firma)} mevcut işi: ${PAGES.firmLoad(son.firma)}`, onDone); if (onDone) onDone(); else APP.rerender();
    };
    return m;
  }

  /* ---------------- Birim fiyat listesi ---------------- */
  const norm = (v) => UI.norm(String(v == null ? '' : v).trim()); const firmaAd = (id) => (id ? (DB.get('firmalar', id) || {}).ad || id : ''); HK.firmaAd = firmaAd;
  HK.firmaBul = (ad) => { const n = norm(ad); if (!n || n === norm('Tüm firmalar')) return ''; const f = DB.firmalar.find((x) => norm(x.ad) === n || norm(x.id) === n); return f ? String(f.id) : null; };
  // Aynı firma için aynı kod veya (kod yoksa) aynı ad ve birim iki kez tanımlanamaz
  const ayniKalem = (o, haric) => DB.birimFiyatlar.find((x) => x.id !== haric && String(x.firmaId || '') === String(o.firmaId || '') && ((o.kod && norm(x.kod) === norm(o.kod)) || (norm(x.ad) === norm(o.ad) && norm(x.birim) === norm(o.birim))));
  HK.kalemPencere = (r, onDone) => (r ? KILIT.sar('birimFiyatlar', r.id, r.ad, () => kalemPencere(r, onDone)) : kalemPencere(null, onDone));
  function kalemPencere(r, onDone) {
    if (!YETKI.can('firma')) { YETKI.deny('firma'); return null; } const v = r || { kod: '', ad: '', kategori: '', birim: 'Adet', birimFiyat: '', firmaId: '', aktif: 'Aktif', aciklama: '' }; const kat = [...new Set(DB.birimFiyatlar.map((x) => x.kategori).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    const foot = document.createElement('div'); foot.style.display = 'contents'; foot.innerHTML = `${r ? `<button class="btn" data-t>${r.aktif === 'Pasif' ? 'Aktifleştir' : 'Pasifleştir'}</button><span class="grow"></span>` : ''}<button class="btn" data-close>Vazgeç</button><button class="btn btn-primary" data-ok>${r ? 'Kaydet' : `${icon('plus', 'sm')}Kalemi Ekle`}</button>`;
    const firmalar = DB.firmalar.filter((f) => f.aktif !== 'Pasif' || f.id === v.firmaId).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
    const m = modal({ title: r ? 'Kalemi Düzenle' : 'Yeni Hazır Kalem', icon: 'list', foot, body: `<div class="form-grid"><div class="field span-2"><label for="bf_ad">Kalem <span class="req">*</span></label><input class="input" id="bf_ad" maxlength="200" placeholder="Örn. Priz değişimi" value="${esc(v.ad)}"></div><div class="field"><label for="bf_kod">Kod / poz no</label><input class="input" id="bf_kod" maxlength="40" value="${esc(v.kod || '')}"></div><div class="field"><label for="bf_kat">Kategori</label><input class="input" id="bf_kat" maxlength="60" list="bf_katl" value="${esc(v.kategori || '')}"><datalist id="bf_katl">${kat.map((k) => `<option value="${esc(k)}">`).join('')}</datalist></div>
      <div class="field"><label for="bf_birim">Birim <span class="req">*</span></label><input class="input" id="bf_birim" maxlength="20" list="bf_birl" value="${esc(v.birim || '')}"><datalist id="bf_birl">${H.BIRIM.map((k) => `<option value="${esc(k)}">`).join('')}</datalist></div><div class="field"><label for="bf_fiyat">Birim fiyat (₺, KDV hariç) <span class="req">*</span></label><input class="input num" id="bf_fiyat" inputmode="decimal" autocomplete="off" placeholder="örn. 185,00" value="${esc(H.yaz(v.birimFiyat === '' ? '' : Number(v.birimFiyat), 'para'))}" style="text-align:right"></div>
      <div class="field span-2"><label for="bf_firma">Geçerli olduğu firma</label><select class="select" id="bf_firma"><option value="">Tüm firmalar</option>${firmalar.map((f) => `<option value="${esc(f.id)}" ${f.id === v.firmaId ? 'selected' : ''}>${esc(f.ad)}</option>`).join('')}</select><small class="muted">Bir firma seçerseniz kalemi ve fiyatını yalnızca o firma görür. Aynı koda sahip genel kalemin yerine geçer.</small></div><div class="field span-2"><label for="bf_ac">Açıklama</label><input class="input" id="bf_ac" maxlength="300" value="${esc(v.aciklama || '')}"><small class="muted">Kurum içi not; firmaya gösterilmez.</small></div></div>${r ? `<div class="notice" style="margin-top:12px">${icon('info', 'sm')}<span>Yeni fiyat, henüz onaya gönderilmemiş hakedişlere uygulanır. Gönderilmiş ve onaylanmış hakedişler değişmez.</span></div>` : ''}` });
    const q = (s) => m.el.querySelector(s); const son = () => { m.close(); if (onDone) onDone(); else APP.rerender(); }; const hata = (s, x) => { q(s).classList.add('invalid'); q(s).focus(); toast(x, { type: 'error' }); }; m.el.addEventListener('input', (e) => e.target.classList.remove('invalid'));
    const tg = foot.querySelector('[data-t]'); if (tg) tg.onclick = () => { DB.update('birimFiyatlar', r.id, { aktif: r.aktif === 'Pasif' ? 'Aktif' : 'Pasif' }); APP.undoToast(`<b>${esc(r.ad)}</b> ${r.aktif === 'Pasif' ? 'pasifleştirildi; firmalar artık seçemez' : 'yeniden kullanımda'}`, onDone); son(); };
    foot.querySelector('[data-ok]').onclick = () => {
      const o = { ad: q('#bf_ad').value.trim(), kod: q('#bf_kod').value.trim(), kategori: q('#bf_kat').value.trim(), birim: q('#bf_birim').value.trim(), birimFiyat: H.sayi(q('#bf_fiyat').value), firmaId: q('#bf_firma').value, aciklama: q('#bf_ac').value.trim() };
      if (o.ad.length < 2) { hata('#bf_ad', 'Kalem adı zorunludur'); return; } if (!o.birim) { hata('#bf_birim', 'Birim zorunludur'); return; } if (!(o.birimFiyat > 0) || o.birimFiyat > 1e9) { hata('#bf_fiyat', 'Geçerli bir birim fiyat girin'); return; } const a = ayniKalem(o, r && r.id); if (a) { hata(norm(a.kod) && norm(a.kod) === norm(o.kod) ? '#bf_kod' : '#bf_ad', `Bu kalem zaten tanımlı: ${esc([a.kod, a.ad].filter(Boolean).join(' · '))}`); return; }
      if (r) { DB.update('birimFiyatlar', r.id, { ...o, ...(Number(r.birimFiyat) === o.birimFiyat ? {} : { guncelleme: bugun() }) }); APP.undoToast(`<b>${esc(o.ad)}</b> güncellendi`, onDone); } else { DB.add('birimFiyatlar', { id: DB.nextKalemId(), aktif: 'Aktif', guncelleme: bugun(), ...o }); APP.undoToast(`<b>${esc(o.ad)}</b> birim fiyat listesine eklendi`, onDone); } son();
    };
    return m;
  }
  // Excel'den yükleme: "Kalem No" sütunu olmayan fiyat listeleri kod ve firmaya göre eşleşir, bulunmayanlar yeni kalem olur
  HK.iceAktar = {
    alan: 'kod', etiket: 'Kod',
    eslestir: (o) => { const x = DB.birimFiyatlar.find((k) => String(k.firmaId || '') === String(o.firmaId || '') && ((o.kod && norm(k.kod) === norm(o.kod)) || (!o.kod && norm(k.ad) === norm(o.ad) && norm(k.birim) === norm(o.birim || 'Adet')))); return x ? x.id : `yeni:${norm(o.firmaId)}|${norm(o.kod) || `${norm(o.ad)}|${norm(o.birim)}`}`; },
    denetle: (o, eski) => (!eski && !o.ad ? 'kalem adı boş' : !eski && !(o.birimFiyat > 0) ? 'birim fiyat boş veya sıfır' : o.birimFiyat !== '' && o.birimFiyat != null && !(o.birimFiyat > 0) ? 'birim fiyat sıfırdan büyük olmalı' : ''),
    tamamla: (o) => { const e = DB.get('birimFiyatlar', o.id); if (e) return { ...o, ...(o.birimFiyat !== '' && o.birimFiyat != null && Number(o.birimFiyat) !== Number(e.birimFiyat) ? { guncelleme: bugun() } : {}) }; return { kod: '', kategori: '', firmaId: '', aciklama: '', ...o, birim: o.birim || 'Adet', aktif: o.aktif || 'Aktif', guncelleme: o.guncelleme || bugun(), id: String(o.id).startsWith('yeni:') ? DB.nextKalemId() : o.id }; },
  };
})();
