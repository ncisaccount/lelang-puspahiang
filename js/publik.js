/* LelangPro — halaman publik */
'use strict';

function lotFiltered() {
  const f = S.filter, q = f.q.toLowerCase();
  return (S.boot.katalog || []).filter(l =>
    (!f.wil || String(l.lokasi_blok).split('·')[0].trim() === f.wil) && (!f.status || l.status_lot === f.status) &&
    (!f.max || Number(l.nilai_limit) <= Number(f.max)) &&
    (!q || [l.kode_lot, l.nama_kebun, l.lokasi_blok].join(' ').toLowerCase().indexOf(q) >= 0));
}

function kartuLot(l) {
  const img = thumb((l.galeri && l.galeri[0]) || l.gambar_id, 700), siap = l.status_lot === 'Tersedia', pilih = S.pilih.indexOf(l.kode_lot) >= 0;
  return `<article class="card lot"><div class="media" style="cursor:pointer" onclick="go('/lot/${esc(l.kode_lot)}')">${img ? `<img loading="lazy" decoding="async" src="${img}" alt="${esc(l.nama_kebun)}" onerror="this.remove()">` : ''}
    <span class="chip">${badgeLot(l.status_lot)}</span><span class="cnt">${num(l.jumlah_pohon)} Pohon</span><span class="code">${esc(l.kode_lot)}</span></div>
    <div class="body"><div class="loc">${esc(l.lokasi_blok)}</div><h3>${esc(l.nama_kebun)}</h3>
    <div class="spec"><div>Luas<b>${num(l.luas_area)} Ha</b></div><div>Pohon<b>${num(l.jumlah_pohon)}</b></div><div>Est. Panen<b>${num(l.estimasi_panen_kg)} Kg</b></div></div>
    <div class="foot"><div><div class="sm mut">NILAI LIMIT</div><div class="money">${rp(l.nilai_limit)}</div></div></div>
    <div style="display:flex;gap:8px;margin-top:10px"><button class="btn btn-g sm" style="flex:1" onclick="go('/lot/${esc(l.kode_lot)}')">Detail & Foto</button>
    ${siap ? `<button class="btn btn-p sm" style="flex:1" onclick="pilihLot('${esc(l.kode_lot)}')">${pilih ? '✓ Terpilih' : 'Ajukan Minat'}</button>` : `<button class="btn btn-g sm" disabled style="flex:1">${esc(l.status_lot)}</button>`}</div></div></article>`;
}

function isiKatalog() {
  const arr = lotFiltered();
  $n('#katalogGrid').innerHTML = arr.length ? arr.map(kartuLot).join('') : '<div class="card pad mut" style="grid-column:1/-1;text-align:center">Tidak ada lot yang sesuai filter.</div>';
  $n('#katalogN').textContent = arr.length + ' lot ditemukan';
}
function setFilter(k, v) { S.filter[k] = v; isiKatalog(); }
function pilihLot(kode) {
  const i = S.pilih.indexOf(kode); if (i >= 0) S.pilih.splice(i, 1); else S.pilih.push(kode);
  if (S.pilih.length) { toast(S.pilih.length + ' lot dipilih. Lanjut ke formulir…', 'o'); setTimeout(() => go('/daftar'), 400); } else isiKatalog();
}

function renderBeranda() {
  const b = S.boot, h = b.hero || {}, st = b.statistik || {}, p = b.pengaturan || {}, pr = b.profil || {};
  const wil = b.wilayah || [], lots = b.katalog || [];
  $n('#view').innerHTML = `
  <section class="hero" id="hero"><div class="hero-bg" id="heroBg" aria-hidden="true">${(b.banner || []).map((x, i) => `<div class="hs" data-i="${i}" data-src="${esc(thumb(x.gambar_id, 1920))}" data-cap="${esc(x.judul || '')}"></div>`).join('')}</div><div class="hero-ov"></div><div class="wrap hero-in">
    <span class="tag">📣 ${esc(p.musim || 'Musim Panen')} · ${esc(p.sk_panitia || '')}</span>
    <h1>${esc(h.judul || 'Portal Resmi Lelang Kebun Manggis')}</h1><p>${esc(h.subjudul || '')}</p>
    <div class="acts"><button class="btn btn-p" onclick="go('/','katalog')">${esc(h.cta_label || 'Lihat Katalog Lot')}</button><button class="btn btn-g" style="background:rgba(255,255,255,.12);color:#fff;border-color:rgba(255,255,255,.4)" onclick="go('/status')">Cek Status Peserta</button></div>
  </div><div class="hero-cap" id="heroCap"></div><div class="hero-ctl" id="heroCtl"></div></section>
  <div class="wrap"><div class="search">
    <div class="field"><label>Wilayah Blok</label><select onchange="setFilter('wil',this.value)"><option value="">Semua Blok Kebun</option>${wil.map(w => `<option>${esc(w.desa)}</option>`).join('')}</select></div>
    <div class="field"><label>Status Lot</label><select onchange="setFilter('status',this.value)"><option value="">Semua Status</option><option>Tersedia</option><option>Proses Penetapan</option><option>Terlelang</option></select></div>
    <div class="field"><label>Maks. Nilai Limit</label><select onchange="setFilter('max',this.value)"><option value="">Semua Nilai Limit</option><option value="25000000">≤ Rp 25 juta</option><option value="35000000">≤ Rp 35 juta</option><option value="50000000">≤ Rp 50 juta</option></select></div>
    <div class="field"><label>Kata Kunci</label><input type="search" placeholder="Cari kode kebun, blok…" oninput="setFilter('q',this.value)"></div>
    <button class="btn btn-p" onclick="go('/','katalog')">Cari Lot Kebun</button></div></div>

  <section class="sec" id="wilayah"><div class="wrap"><div class="sec-h"><div><div class="eyebrow">Distribusi Wilayah Agrikultur</div><h2>Blok Wilayah Kebun Unggulan</h2></div></div>
    <div class="grid g6">${wil.slice(0, 6).map(w => `<div class="wil" onclick="S.filter.wil='${esc(w.desa)}';go('/','katalog');setTimeout(()=>{isiKatalog()},50)"><b>${esc(w.desa)}</b><span>${num(w.pohon)} pohon · ${w.lot} lot tersedia</span></div>`).join('')}</div></div></section>

  <section class="sec" id="katalog" style="padding-top:0"><div class="wrap"><div class="split"><div>
    <div class="sec-h"><div><div class="eyebrow">Katalog terbuka</div><h2>Daftar Lot Kebun Siap Lelang</h2></div><span class="mut sm" id="katalogN"></span></div>
    <div class="grid g2" id="katalogGrid"></div></div>
    <aside class="card pad" style="align-self:start"><div class="eyebrow">Standar mutu publik</div><h3 style="margin:4px 0 12px">Mengapa Memilih ${esc(p.nama_app || 'LelangPro')}?</h3>
      ${[['💲', 'Nilai Limit Transparan', 'Penetapan harga limit dasar dihitung objektif dari data hasil panen.'], ['📝', 'Tanpa Berkas & Tanpa Jaminan', 'Pendaftaran awal tidak perlu unggah dokumen, dan proses lelang tanpa uang jaminan.'], ['📐', 'Spesifikasi & Riwayat Terukur', 'Luas, jumlah pohon produktif, dan estimasi tonase tercantum jelas.'], ['🔔', 'Notifikasi WA & Email', 'Token dan status verifikasi dikirim otomatis ke kontak Anda.']]
        .map(x => `<div style="display:flex;gap:10px;margin-bottom:14px"><div style="font-size:20px">${x[0]}</div><div><b>${x[1]}</b><div class="sm mut">${x[2]}</div></div></div>`).join('')}</aside></div></div></section>

  <section class="sec" style="padding-top:0"><div class="wrap"><div class="calc"><div class="eyebrow" style="color:#7dd3fc">Kalkulator potensi panen</div><h2 style="font-size:26px;margin:4px 0 4px">Simulasi Margin & Estimasi Nilai Panen</h2><p class="sm" style="color:#94A3B8;margin:0 0 14px">Isi estimasi tonase, harga jual per Kg, dan nilai limit untuk melihat proyeksi margin.</p>
    <div class="grid g3"><div><label class="lbl">Estimasi Panen (Kg)</label><input id="cKg" type="number" inputmode="numeric" value="4200" oninput="hitungKalkulator()"></div><div><label class="lbl">Harga Jual per Kg (Rp)</label><input id="cHarga" type="number" inputmode="numeric" value="${Number(p.harga_acuan_kg) || 15000}" oninput="hitungKalkulator()"></div><div><label class="lbl">Nilai Limit Lot (Rp)</label><input id="cLimit" type="number" inputmode="numeric" value="32500000" oninput="hitungKalkulator()"></div></div>
    <div class="res" id="cHasil"></div></div></div></section>

  <section class="sec" id="tahapan"><div class="wrap"><div class="sec-h"><div><div class="eyebrow">Transparansi prosedur</div><h2>Lini Masa Tahapan Lelang Resmi</h2></div></div>
    <div class="steps">${(b.jadwal || []).map((j, i) => `<div class="step ${new Date() >= new Date(j.tanggal_mulai) && new Date() <= new Date(j.tanggal_selesai + 'T23:59:59') ? 'on' : ''}"><div class="no">${i + 1}</div><b>${esc(j.tahapan)}</b><div class="sm mut">${tgl(j.tanggal_mulai)} – ${tgl(j.tanggal_selesai)}</div><div class="sm mut">${esc(j.lokasi_keterangan)}</div></div>`).join('')}</div></div></section>

  ${bagianBawah(b)}`;
  isiKatalog(); hitungKalkulator(); initGaleri(); initHero();
}
function cekMini() { S.qStatus = $('#qMini').value; go('/status'); }

function hitungKalkulator() {
  const kg = +$('#cKg').value || 0, h = +$('#cHarga').value || 0, lim = +$('#cLimit').value || 0, kotor = kg * h, margin = kotor - lim, pct = lim ? margin / lim * 100 : 0;
  $n('#cHasil').innerHTML = `<div class="grid g3"><div><div class="lbl">Pendapatan kotor</div><div class="big tnum">${rp(kotor)}</div></div><div><div class="lbl">Nilai limit</div><div class="big tnum" style="color:#fff">${rp(lim)}</div></div><div><div class="lbl">Potensi margin</div><div class="big tnum" style="color:${margin >= 0 ? '#4ADE80' : '#F87171'}">${rp(margin)} <span style="font-size:13px">(${pct.toFixed(1)}%)</span></div></div></div><div class="sm" style="color:#94a3b8;margin-top:8px">*Belum memperhitungkan biaya operasional pemanenan dan transportasi.</div>`;
}

function detailLot(kode) { go('/lot/' + kode); }

// ---------- Halaman detail lot (galeri foto + info) ----------
function renderLot() {
  const b = S.boot, l = (b.katalog || []).find(x => x.kode_lot === S.kode), v = $('#view');
  if (!l) { v.innerHTML = '<div class="wrap sec"><div class="note bad">Lot tidak ditemukan atau sudah tidak ditayangkan.</div><p><button class="btn btn-s" onclick="go(\'/\')">← Kembali ke beranda</button></p></div>'; return; }
  const p = b.pengaturan || {}, g = b.gelombang, k = b.kontak || {}, pr = b.profil || {}, gal = l.galeri || [];
  const siap = l.status_lot === 'Tersedia' && !!g, harga = Number(p.harga_acuan_kg) || 15000;
  S.gal = { list: gal, i: 0 };
  const dl = (a, c) => `<div class="dl"><b>${a}</b><div>${c}</div></div>`;
  v.innerHTML = `<div class="wrap" style="padding-top:20px;padding-bottom:20px"><div class="lot-d">
  <div><div class="gal"><div class="gmain" onclick="lightbox()">${gal.length ? `<img id="gImg" src="${thumb(gal[0], 1400)}" alt="${esc(l.nama_kebun)}" onerror="this.style.visibility='hidden'">` : '<div class="gempty">🌿<br>Belum ada foto kebun</div>'}
    ${gal.length > 1 ? `<button class="gnav prev" aria-label="Foto sebelumnya" onclick="event.stopPropagation();galGeser(-1)">‹</button><button class="gnav next" aria-label="Foto berikutnya" onclick="event.stopPropagation();galGeser(1)">›</button>` : ''}
    ${gal.length ? `<span class="gcount" id="gCount">1 / ${gal.length}</span>` : ''}
    ${gal.length > 1 ? `<div class="gthumbs">${gal.map((id, i) => `<button type="button" class="gt ${i === 0 ? 'on' : ''}" aria-label="Foto ${i + 1}" onclick="event.stopPropagation();galPilih(${i})"><img loading="lazy" src="${thumb(id, 240)}" alt=""></button>`).join('')}</div>` : ''}</div></div></div>
  <div><nav class="crumb"><a onclick="go('/')">Beranda</a> › <a onclick="go('/','katalog')">Katalog</a> › <span>${esc(l.nama_kebun)}</span></nav>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin:-4px 0 6px"><button class="iconbtn" aria-label="Salin tautan lot" title="Salin tautan" onclick="salin(location.href)">🔗</button></div>
    <div class="eyebrow">${esc(l.lokasi_blok)}</div><h1 style="font-size:26px;line-height:34px;font-weight:600;margin:4px 0 16px">${esc(l.nama_kebun)}</h1>
    <div class="dls"><div class="dl" style="grid-column:1/-1"><b>Nilai Limit</b><div><span class="money">${rp(l.nilai_limit)}</span></div></div>
      ${dl('Penyelenggara', esc(p.nama_lembaga || ''))}${dl('Batas Akhir Penawaran', g && g.tutup ? tgl(g.tutup, 1) + ' WIB' : 'Pendaftaran ditutup')}
      ${dl('Cara Penawaran', esc(p.cara_penawaran || 'OPEN BIDDING'))}${dl('Status Lot', badgeLot(l.status_lot).replace('background:rgba(255,255,255,.9)', ''))}
      ${dl('Kode Lot', esc(l.kode_lot))}${dl('Masa Kelola', esc(l.masa_kelola || '-'))}</div>
    <button class="btn btn-s" style="width:100%;margin-top:18px;border-radius:8px;min-height:46px;font-size:15px;letter-spacing:.04em" ${siap ? '' : 'disabled'} onclick="ikuti('${esc(l.kode_lot)}')">${siap ? 'IKUTI LELANG' : (l.status_lot !== 'Tersedia' ? esc(l.status_lot).toUpperCase() : 'PENDAFTARAN DITUTUP')}</button>
    <div class="tabs" role="tablist"><button class="on" onclick="lotTab(0,this)">Uraian</button><button onclick="lotTab(1,this)">Spesifikasi & Simulasi</button><button onclick="lotTab(2,this)">Info Penyelenggara</button></div></div></div>
  <div class="card pad" style="margin-top:20px;background:var(--subtle)"><div class="lotp">
   <div class="grid g4" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">${dl('Jenis Objek', 'Hak garap panen kebun manggis')}${dl('Lokasi', esc(l.lokasi_blok))}${dl('Luas', num(l.luas_area) + ' Ha')}${dl('Uraian', esc(l.deskripsi || '-'))}</div></div>
   <div class="lotp hide"><div class="grid g4" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))">${dl('Pohon produktif', num(l.jumlah_pohon))}${dl('Estimasi panen', num(l.estimasi_panen_kg) + ' Kg')}${dl('Luas', num(l.luas_area) + ' Ha')}${dl('Nilai limit per Kg', rp(l.estimasi_panen_kg ? l.nilai_limit / l.estimasi_panen_kg : 0))}</div>
     <div class="card pad" style="margin-top:14px;max-width:460px"><b>Simulasi margin</b><div class="field" style="margin:8px 0"><label for="mHarga">Harga jual per Kg (Rp)</label><input id="mHarga" type="number" inputmode="numeric" value="${harga}" oninput="simLot(${Number(l.estimasi_panen_kg) || 0},${Number(l.nilai_limit) || 0})"></div><div id="mRes"></div></div></div>
   <div class="lotp hide"><div class="grid g4" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">${dl('Penyelenggara', esc(pr.judul || p.nama_lembaga || ''))}${dl('Dasar penugasan', esc(p.sk_panitia || '-'))}${dl('Alamat sekretariat', esc(k.alamat || '-'))}${dl('Kontak', esc([k.telepon, k.email].filter(Boolean).join(' · ') || '-') + (k.no_wa_admin ? `<br><a target="_blank" rel="noopener" href="https://wa.me/${esc(k.no_wa_admin)}">Hubungi via WhatsApp</a>` : ''))}</div></div></div></div>`;
  simLot(Number(l.estimasi_panen_kg) || 0, Number(l.nilai_limit) || 0);
}
function ikuti(kode) { if (S.pilih.indexOf(kode) < 0) S.pilih.push(kode); go('/daftar'); }
function lotTab(i, btn) { $$('.tabs button').forEach(b => b.classList.toggle('on', b === btn)); $$('.lotp').forEach((p, j) => p.classList.toggle('hide', j !== i)); }
function galPilih(i) {
  const G = S.gal; if (!G || !G.list.length) return; G.i = (i + G.list.length) % G.list.length;
  const im = $('#gImg'); if (im) im.src = thumb(G.list[G.i], 1400);
  $$('.gt').forEach((b, j) => b.classList.toggle('on', j === G.i)); const c = $('#gCount'); if (c) c.textContent = (G.i + 1) + ' / ' + G.list.length;
}
function galGeser(d) { galPilih((S.gal ? S.gal.i : 0) + d); }
function lightbox() {
  const G = S.gal; if (!G || !G.list.length) return;
  modal(`<div class="mh"><span class="sm mut">Foto ${G.i + 1} dari ${G.list.length}</span><button class="iconbtn" onclick="tutupModal()" aria-label="Tutup">✕</button></div><img src="${thumb(G.list[G.i], 2000)}" alt="" style="width:100%;max-height:78vh;object-fit:contain;border-radius:10px;background:#000">`, true);
}
function simLot(kg, lim) {
  const h = +$n('#mHarga').value || 0, k = kg * h, m = k - lim;
  $n('#mRes').innerHTML = `<div class="sm">Pendapatan kotor: <b class="tnum">${rp(k)}</b></div><div class="sm">Selisih vs nilai limit: <b class="tnum" style="color:${m >= 0 ? 'var(--ok)' : 'var(--bad)'}">${rp(m)} (${lim ? (m / lim * 100).toFixed(1) : 0}%)</b></div>`;
}

// ---------- Pendaftaran ----------
function renderDaftar() {
  const b = S.boot, g = b.gelombang, lots = (b.katalog || []).filter(l => l.status_lot === 'Tersedia');
  if (!g) { $n('#view').innerHTML = '<div class="wrap sec"><div class="note bad"><b>Pendaftaran lelang saat ini sedang DITUTUP.</b><br>Pantau pengumuman resmi untuk gelombang berikutnya.</div></div>'; return; }
  const extra = (b.formSchema || []).filter(f => ['Nama Lengkap', 'NIK', 'No. WhatsApp', 'Alamat Email', 'Estimasi Rencana Tawaran'].indexOf(f.label) < 0);
  $n('#view').innerHTML = `<div class="wrap sec"><div class="eyebrow">${esc(g.nama)}</div><h1 style="font-size:30px;margin:4px 0 6px">Formulir Pendaftaran Peserta Lelang</h1>
  <div class="note" style="margin:12px 0"><b>Kemudahan pendaftaran awal:</b> TIDAK ADA kewajiban unggah dokumen, dan proses lelang ini <b>tanpa uang jaminan</b>. Panitia akan memverifikasi data Anda terlebih dahulu.</div>
  <form id="fDaftar" onsubmit="kirimDaftar(event)" novalidate><div class="split"><div class="grid" style="gap:1.25rem">
  <div class="card pad"><div class="eyebrow">Tahap 1 dari 2</div><h3 style="margin:2px 0 10px">Pilih Lot Kebun yang Diikuti</h3><div class="pick">${lots.map(l => `<label class="${S.pilih.indexOf(l.kode_lot) >= 0 ? 'on' : ''}"><input type="checkbox" name="lot" value="${esc(l.kode_lot)}" ${S.pilih.indexOf(l.kode_lot) >= 0 ? 'checked' : ''} onchange="this.closest('label').classList.toggle('on',this.checked)"><div class="ph">${(l.galeri && l.galeri[0]) ? `<img loading="lazy" src="${thumb(l.galeri[0], 400)}" alt="" style="width:100%;height:100%;object-fit:cover" onerror="this.remove()">` : ''}</div><div class="in"><b class="sm">${esc(l.kode_lot)}</b> · ${esc(l.nama_kebun)}<div class="sm mut">${num(l.jumlah_pohon)} pohon · ${num(l.estimasi_panen_kg)} Kg</div><div class="sm"><b class="tnum" style="color:var(--sky)">${rp(l.nilai_limit)}</b></div></div></label>`).join('')}</div></div>
  <div class="card pad"><div class="eyebrow">Tahap 2 dari 2</div><h3 style="margin:2px 0 10px">Identitas & Profil Calon Peserta</h3><div class="fgrid c2">
    <div class="field"><label>Nama Lengkap / Perusahaan *</label><input name="nama" required maxlength="120" autocomplete="name" placeholder="Bambang Suryono / PT Agro Makmur"></div>
    <div class="field"><label>NIK (opsional, 16 digit)</label><input name="nik" inputmode="numeric" maxlength="16" placeholder="3206xxxxxxxxxxxx"></div>
    <div class="field"><label>No. WhatsApp Aktif *</label><input name="no_wa" required inputmode="tel" autocomplete="tel" placeholder="081234567890"></div>
    <div class="field"><label>Alamat Email *</label><input name="email" type="email" required autocomplete="email" placeholder="nama@perusahaan.com"></div></div>
    <div class="field" style="margin-top:1rem"><label>Alamat Domisili / Kantor Operasional *</label><textarea name="alamat" required maxlength="300"></textarea></div>
    <div class="fgrid c2" style="margin-top:1rem"><div class="field"><label>Estimasi Rencana Tawaran (Rp, opsional)</label><input name="nilai_penawaran" type="number" inputmode="numeric" placeholder="40000000"></div></div>
    ${extra.map(f => `<div class="field" style="margin-top:1rem"><label>${esc(f.label)}${boolSheet(f.wajib) ? ' *' : ''}</label>${f.tipe_field === 'paragraf' ? `<textarea data-j="${esc(f.label)}"></textarea>` : `<input data-j="${esc(f.label)}" type="${f.tipe_field === 'angka' ? 'number' : 'text'}">`}</div>`).join('')}
    <input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px;height:0;opacity:0" aria-hidden="true">
    <label style="display:flex;gap:8px;margin-top:1rem;font-size:13px"><input type="checkbox" name="setuju" style="width:18px;height:18px;margin-top:2px"> Saya menyatakan data yang diisikan adalah benar dan menyetujui seluruh ketentuan tata tertib lelang.</label>
    <button class="btn btn-p" id="btnDaftar" style="margin-top:1rem;width:100%" type="submit">Kirim Pendaftaran Sekarang</button></div></div>
  <aside id="hasilDaftar" class="card pad" style="align-self:start"><div class="eyebrow">Status pengajuan</div><p class="mut sm">Setelah formulir dikirim, token pendaftaran dan tanda terima akan tampil di sini.</p><div class="note warn sm">Tahapan: ① Verifikasi administratif (1×24 jam kerja) ② Aanwijzing/survei kebun ③ Bidding & penetapan pemenang.</div></aside></div></form></div>`;
}
const boolSheet = v => v === true || String(v).toUpperCase() === 'TRUE';

async function kirimDaftar(e) {
  e.preventDefault(); const f = e.target, btn = $('#btnDaftar');
  $$('.err', f).forEach(x => x.classList.remove('err'));
  const lot = $$('input[name=lot]:checked', f).map(x => x.value), v = n => f.elements[n].value.trim();
  const salah = [];
  if (!lot.length) salah.push('Pilih minimal satu lot kebun.');
  if (v('nama').length < 3) { salah.push('Nama lengkap wajib diisi.'); f.elements.nama.classList.add('err'); }
  if (!/^(\+?62|0)8[0-9]{7,12}$/.test(v('no_wa').replace(/[\s-]/g, ''))) { salah.push('Nomor WhatsApp tidak valid.'); f.elements.no_wa.classList.add('err'); }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('email'))) { salah.push('Email tidak valid.'); f.elements.email.classList.add('err'); }
  if (v('alamat').length < 5) { salah.push('Alamat wajib diisi.'); f.elements.alamat.classList.add('err'); }
  if (!f.elements.setuju.checked) salah.push('Centang pernyataan persetujuan.');
  if (salah.length) { toast(salah[0], 'e'); return; }
  const jawaban = {}; $$('[data-j]', f).forEach(x => { if (x.value.trim()) jawaban[x.dataset.j] = x.value.trim(); });
  btnBusy(btn, true, 'Mengirim…');
  try {
    const j = await api('daftarPeserta', { nama: v('nama'), nik: v('nik'), no_wa: v('no_wa'), email: v('email'), alamat: v('alamat'), nilai_penawaran: v('nilai_penawaran'), lot: lot, jawaban: jawaban, website: v('website') });
    if (!j.success) { toast(j.message, 'e'); return; }
    const d = j.data; S.pilih = []; S.lastReg = { token: d.token, bukti: v('email') };
    api('kurasNotif').catch(() => { }); // fire-and-forget: kirim WA/Email segera
    $n('#hasilDaftar').innerHTML = `<div class="eyebrow">Status pengajuan</div><div class="note ok" style="margin:8px 0"><b>✔ Pendaftaran berhasil dikirim!</b></div>
    <div class="token"><div class="sm" style="color:#94a3b8">TOKEN PENDAFTARAN RESMI</div><b id="tokVal">${esc(d.token)}</b><div style="margin-top:8px"><button type="button" class="btn btn-p sm" onclick="salin('${esc(d.token)}')">Salin Token</button></div></div>
    <p class="sm mut" style="margin:10px 0">Notifikasi dikirim ke WhatsApp & ${esc(d.email_samar)}. Simpan token untuk cek status.</p>
    <button type="button" class="btn btn-s" style="width:100%" id="btnTT" onclick="unduhTT('${esc(d.token)}','${esc(v('email'))}',this)">⬇ Unduh Tanda Terima (PDF)</button>
    <button type="button" class="btn btn-g" style="width:100%;margin-top:8px" onclick="S.qStatus='${esc(d.token)}';go('/status')">Cek Status Sekarang</button>`;
    f.reset(); $$('.pick label').forEach(x => x.classList.remove('on')); $('#hasilDaftar').scrollIntoView({ behavior: 'smooth', block: 'center' });
    muatBoot(true);
  } catch (err) { toast(err.message, 'e'); } finally { btnBusy(btn, false); }
}

function simpanBase64(nama, mime, b64) {
  const bin = atob(b64), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([arr], { type: mime })); a.download = nama; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
async function unduhTT(token, bukti, btn) {
  btnBusy(btn, true, 'Menyusun PDF…');
  try { const j = await api('unduhTandaTerima', { token: token, bukti: bukti }); if (!j.success) return toast(j.message, 'e'); simpanBase64(j.data.nama, j.data.mime, j.data.base64); toast('Tanda terima diunduh', 'o'); }
  catch (e) { toast(e.message, 'e'); } finally { btnBusy(btn, false); }
}

// ---------- Cek status ----------
function renderStatus() {
  $n('#view').innerHTML = `<div class="wrap sec" style="max-width:860px"><div class="eyebrow">Layanan mandiri transparan</div><h1 style="font-size:30px;margin:4px 0 12px">Cek Progres & Penetapan Peserta Lelang</h1>
  <div class="card pad"><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="qStatus" style="flex:1;min-width:220px" placeholder="LLG-2026-08492 atau email pendaftaran" value="${esc(S.qStatus || '')}" onkeydown="if(event.key==='Enter')cekStatus()"><button class="btn btn-s" id="btnCek" onclick="cekStatus()">Periksa Status</button></div></div><div id="hasilStatus" style="margin-top:16px"></div></div>`;
  if (S.qStatus) { cekStatus(); S.qStatus = ''; }
}
async function cekStatus() {
  const q = $('#qStatus').value.trim(), btn = $('#btnCek'); if (!q) return toast('Isi token atau email.', 'e');
  btnBusy(btn, true, 'Mencari…');
  try {
    const j = await api('cekStatus', { q: q });
    if (!j.success) { $n('#hasilStatus').innerHTML = `<div class="note bad">${esc(j.message)}</div>`; return; }
    $n('#hasilStatus').innerHTML = j.data.map(p => `<div class="card pad" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div><b>${esc(p.nama)}</b><div class="sm mut">Token: <b>${esc(p.token)}</b> · ${esc(p.email)} · ${tgl(p.tanggal_daftar, 1)}</div></div><div style="display:flex;gap:6px;flex-wrap:wrap">${badgeVerif(p.status_verifikasi)}${badgeTetap(p.status_penetapan)}</div></div>
    <div class="grid g3" style="margin:12px 0"><div class="note"><div class="sm">LOT DIPILIH</div><b>${p.lot.map(esc).join(', ')}</b></div><div class="note"><div class="sm">LIMIT GABUNGAN</div><b class="tnum">${rp(p.limit_gabungan)}</b></div><div class="note"><div class="sm">STATUS AKHIR</div><b>${esc(p.status_penetapan)}</b></div></div>
    ${p.catatan ? `<div class="note warn"><b>Catatan Verifikator:</b> ${esc(p.catatan)}</div>` : ''}
    <div style="margin-top:10px"><button class="btn btn-g sm" onclick="tanyaTT('${esc(p.token)}')">⬇ Unduh Tanda Terima</button></div></div>`).join('');
  } catch (e) { toast(e.message, 'e'); } finally { btnBusy(btn, false); }
}
function tanyaTT(token) {
  modal(`<div class="mh"><h3>Unduh Tanda Terima</h3><button class="iconbtn" onclick="tutupModal()">✕</button></div><p class="sm mut">Untuk keamanan, masukkan email atau nomor WhatsApp yang dipakai saat mendaftar.</p><div class="field"><input id="tBukti" placeholder="Email / No. WhatsApp"></div><div style="text-align:right;margin-top:12px"><button class="btn btn-s" onclick="const b=$('#tBukti').value;tutupModal();unduhTT('${esc(token)}',b,null)">Unduh PDF</button></div>`);
}


// ============ Beranda: tim, capaian, tata tertib (accordion), berita, galeri, cek status ============
const ICO = {
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  cube: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  edit: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M9 16l5-5 2 2-5 5H9z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.5 3.2-5.5 6.5-5.5s5.9 2 6.5 5.5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M16 14.6c2.6.2 4.7 1.9 5.5 4.9"/>',
  leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15"/><path d="M5 19c3-5 6-8 10-10"/>',
  tree: '<circle cx="12" cy="9" r="6"/><path d="M12 15v6M9 21h6"/>',
  lot: '<circle cx="12" cy="7" r="3.5"/><path d="M3 17l4-2h5l5 1.5M3 20l7 1 9-3a1.6 1.6 0 0 0-1.5-2.7"/>',
  sprout: '<path d="M12 21v-9"/><path d="M12 12C12 8 9 6 5 6c0 4 3 6 7 6zM12 14c0-3 2-5 6-5 0 3-2 5-6 5z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  chev: '<path d="M6 9l6 6 6-6"/>'
};
const ico = (n, c) => `<svg class="ico ${c || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n]}</svg>`;
function ikonTata(t, i) {
  const x = (String(t.judul_poin) + ' ' + String(t.kategori)).toLowerCase();
  return /asas|prinsip/.test(x) ? 'doc' : /kondisi|objek|as-is/.test(x) ? 'cube' : /patuh|tertib|larang|sanksi/.test(x) ? 'shield' : /daftar|verifikasi|syarat/.test(x) ? 'edit' : ['doc', 'cube', 'shield', 'edit'][i % 4];
}

function bagianBawah(b) {
  const p = b.pengaturan || {}, pr = b.profil || {}, st = b.statistik || {}, tt = b.tataTertib || [];
  const hukum = String(pr.dasar_hukum || '').split('|').filter(Boolean);
  const tim = `<div class="card pad"><div class="eyebrow">Landasan hukum & otoritas</div><h3 style="margin:4px 0 6px">${esc(pr.judul || 'Tim Pelaksana Lelang')}</h3>
    ${pr.isi ? `<p class="sm mut clamp3" style="margin:0 0 12px">${esc(pr.isi)}</p>` : ''}
    <div class="tim"><div class="tim-r hl"><span class="tim-i navy">${ico('users')}</span><div><b>${esc(pr.judul || p.nama_lembaga || '')}</b><small>${esc(p.sk_panitia || 'Tim pelaksana resmi')}</small></div></div>
    ${hukum.map((h, i) => `<div class="tim-r"><span class="tim-i green">${ico(i % 2 ? 'doc' : 'leaf')}</span><div><b>${esc(h)}</b><small>Landasan hukum</small></div></div>`).join('')}</div></div>`;
  const cap = [['lot', st.lotAktif, 'Lot kebun aktif'], ['tree', st.pohon, 'Pohon produktif'], ['sprout', Math.round((st.panenKg || 0) / 1000), 'Ton estimasi panen'], ['users', st.peserta, 'Calon peserta']];
  const mode = String((p.daftar_peserta_publik || 'SAMAR')).toUpperCase(), bukaPeserta = mode !== 'MATI';
  const capaian = `<section class="sec" id="capaian" style="padding-top:0"><div class="wrap"><div class="card pad stats"><div class="eyebrow" style="color:#7dd3fc">Transparansi data terbuka</div><h3 style="color:#fff;margin:4px 0 14px;font-size:20px">Capaian Agribisnis Terkini</h3>
    <div class="stg">${cap.map((c, i) => `<div class="stc ${i === 3 && bukaPeserta ? 'klik' : ''}" ${i === 3 && bukaPeserta ? 'role="button" tabindex="0" onclick="pesertaToggle(true)" onkeydown="if(event.key===\'Enter\')pesertaToggle(true)"' : ''}>${ico(c[0], 'stic')}<div class="stn tnum">${num(c[1])}</div><div class="stl">${c[2]}${i === 3 && bukaPeserta ? ' · <u>lihat rincian</u>' : ''}</div></div>`).join('')}</div>
    ${bukaPeserta ? `<button type="button" class="pp-btn" id="ppBtn" aria-expanded="false" onclick="pesertaToggle()"><span>Lihat Rincian Daftar Calon Peserta</span>${ico('chev')}</button>
    <div class="pp-wrap" id="ppWrap"><div><div class="pp"><div class="pp-h"><div><b>Rincian Daftar Calon Peserta</b><div class="sm mut" id="ppInfo">Memuat data…</div></div><div class="sinput pp-s"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">${ICO.search}</svg><input type="search" id="ppQ" placeholder="Cari nama, alamat, atau no. pendaftaran…" aria-label="Cari calon peserta" oninput="pesertaCari(this.value)"></div></div>
    <div class="tblwrap"><div id="ppT"></div></div><div class="pp-f" id="ppF"></div></div></div></div>` : ''}</div></div></section>`;
  const tata = `<div class="card pad"><div class="eyebrow">Tata tertib &</div><h3 style="margin:4px 0 8px">Ketentuan Peserta</h3>
    <div class="acc" id="tataAcc">${tt.map((t, i) => `<div class="acc-i ${i >= 4 ? 'extra hide' : ''}"><button type="button" class="acc-h" aria-expanded="false" onclick="accToggle(this)"><span class="acc-ic">${ico(ikonTata(t, i))}</span><span class="acc-t">${esc(t.judul_poin)}</span>${ico('chev', 'acc-chev')}</button><div class="acc-b"><div><p>${esc(t.isi_aturan)}</p></div></div></div>`).join('') || '<p class="sm mut">Belum ada tata tertib.</p>'}</div>
    ${tt.length ? '<button type="button" class="acc-all" id="tataBtn" onclick="tataSemua()">Lihat Semua Tata Tertib</button>' : ''}</div>`;

  const bs = b.berita || [], big = bs[0], kecil = bs.slice(1, 5);
  const berita = `<section class="sec" id="berita" style="padding-top:0"><div class="wrap split"><div><div class="sec-h"><div><div class="eyebrow">Publikasi terkini</div><h2>Berita Acara & Pengumuman</h2></div></div>
    ${bs.length ? `<div class="nwgrid">${kartuBerita(big, true)}<div class="nw-side">${kecil.length ? `<div class="nw-cards">${kecil.map(n => kartuBerita(n)).join('')}</div>` : ''}</div></div>` : `<div class="card pad mut">Belum ada pengumuman.</div>`}</div>
    <aside class="card pad stat" style="align-self:start"><span class="stat-ic">${ico('search')}</span><div class="eyebrow">Layanan mandiri</div><h3 style="margin:4px 0 12px;max-width:85%">Lacak Status Pendaftaran Lelang</h3>
    <div class="sinput">${ico('search')}<input id="qMini" aria-label="Token atau email pendaftaran" placeholder="LLG-2026-08492 atau email" onkeydown="if(event.key==='Enter')cekMini()"></div>
    <button type="button" class="btn btn-s sbtn" onclick="cekMini()">Cek Status</button></aside></div></section>`;
  return `<section class="sec" style="padding-top:0"><div class="wrap grid g2">${tim}${tata}</div></section>${capaian}${berita}${galeriSection(b)}`;
}

function kartuBerita(n, besar) {
  if (!n) return '';
  const ring = String(n.ringkasan || ''), isi = String(n.isi || ''), perlu = (isi && isi !== ring) || ring.length > 130;
  return `<article class="nw ${besar ? 'nw-big' : ''}">${n.gambar_id ? `<div class="nw-img"><img loading="lazy" decoding="async" src="${thumb(n.gambar_id, besar ? 900 : 500)}" alt="" onerror="this.parentNode.remove()"></div>` : ''}
    <div class="nw-b"><div class="sm mut">${tgl(n.tanggal)}</div><h3>${esc(n.judul)}</h3><p class="nw-s clamp${besar ? 3 : 3}">${esc(ring || isi)}</p>
    ${isi && isi !== ring ? `<div class="nw-x"><div><p class="pre">${esc(isi)}</p></div></div>` : ''}
    ${perlu ? `<button type="button" class="nw-btn" aria-expanded="false" onclick="nwToggle(this)"><span>${besar ? 'Baca Selengkapnya' : 'Selengkapnya'}</span>${ico('chev')}</button>` : ''}</div></article>`;
}
function nwToggle(btn) {
  const art = btn.closest('.nw'), buka = !art.classList.contains('open');
  art.classList.toggle('open', buka); btn.setAttribute('aria-expanded', buka);
  btn.firstElementChild.textContent = buka ? 'Tutup' : (art.classList.contains('nw-big') ? 'Baca Selengkapnya' : 'Selengkapnya');
}
function accToggle(btn) {
  const it = btn.closest('.acc-i'), buka = !it.classList.contains('open');
  it.classList.toggle('open', buka); btn.setAttribute('aria-expanded', buka);
}
function tataSemua() {
  const box = $('#tataAcc'), btn = $('#tataBtn'); if (!box) return;
  const buka = btn.dataset.buka !== '1'; btn.dataset.buka = buka ? '1' : '0';
  $$('.acc-i', box).forEach(i => { if (i.classList.contains('extra')) i.classList.toggle('hide', !buka); i.classList.toggle('open', buka); const h = $('.acc-h', i); if (h) h.setAttribute('aria-expanded', buka); });
  btn.textContent = buka ? 'Ringkas Tata Tertib' : 'Lihat Semua Tata Tertib';
}

// ---------- Galeri Kegiatan: satu baris (lane) per nomor urut; ganjil ← kanan ke kiri, genap kiri ke kanan → ----------
function galeriLanes(b) {
  const g = (b.galeri || []).map((x, i) => Object.assign({ _i: i }, x)), m = {};
  g.forEach(x => { const k = Number(x.urutan) || 0; (m[k] = m[k] || []).push(x); });
  return Object.keys(m).map(Number).sort((a, c) => a - c).map((k, idx) => ({ no: k || idx + 1, items: m[k] }));
}
function galeriSection(b) {
  const lanes = galeriLanes(b); if (!lanes.length) return '';
  return `<section class="sec gsec" id="galeri" style="padding-top:0"><div class="wrap"><div class="sec-h"><div><div class="eyebrow">Dokumentasi</div><h2>Galeri Kegiatan Lelang</h2></div></div>
  ${lanes.map((L, li) => { const rtl = L.no % 2 === 1; return `<div class="gl gl-lane" data-lane="${li}" data-dir="${rtl ? 'rtl' : 'ltr'}">
    <div class="gl-lh"><b>Galeri ${L.no}</b><span class="sm mut">${rtl ? '← bergerak ke kiri' : 'bergerak ke kanan →'}</span></div>
    <div class="gl-w"><button type="button" class="gl-nav l" aria-label="Geser galeri ${L.no} ke kiri" onclick="glGeser(${li},-1)">‹</button>
    <div class="gl-v"><div class="gl-t">${L.items.map(g => `<button type="button" class="gl-i" aria-label="${esc(g.judul || 'Foto kegiatan')}" onclick="glBuka(${g._i})"><img loading="lazy" decoding="async" src="${thumb(g.gambar_id, 520)}" alt="${esc(g.judul || '')}" onerror="this.style.visibility='hidden'">${g.judul ? `<span class="gl-c">${esc(g.judul)}</span>` : ''}</button>`).join('')}</div></div>
    <button type="button" class="gl-nav r" aria-label="Geser galeri ${L.no} ke kanan" onclick="glGeser(${li},1)">›</button></div><div class="gl-d"></div></div>`; }).join('')}</div></section>`;
}
function initGaleri() {
  S.gls = [];
  const lanes = $$('.gl-lane'); if (!lanes.length) return;
  const kurang = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  lanes.forEach(el => {
    const li = +el.dataset.lane, v = $('.gl-v', el), t = $('.gl-t', el), items = Array.from(t.children), n = items.length;
    if (!n) return;
    const gap = 12, w = items[0].offsetWidth + gap, setW = n * w; if (w <= gap) return;
    const copies = Math.max(3, Math.ceil(v.clientWidth / setW) + 2);
    for (let c = 1; c < copies; c++) items.forEach(i => t.appendChild(i.cloneNode(true)));
    const dots = n <= 10 ? n : 10;
    $n('.gl-d', el).innerHTML = Array.from({ length: dots }, (_, k) => `<button type="button" class="gl-dot" aria-label="Ke foto ${k + 1}" onclick="glKe(${li},${k})"></button>`).join('');
    const st = { el: el, v: v, n: n, w: w, setW: setW, dots: dots, dir: el.dataset.dir === 'rtl' ? 1 : -1, pause: 0, navUntil: 0, aktif: -1, pos: setW };
    v.scrollLeft = setW; S.gls[li] = st;
    v.addEventListener('pointerenter', () => { st.pause = Infinity; });
    v.addEventListener('pointerleave', () => { st.pause = performance.now() + 500; });
    v.addEventListener('touchstart', () => { st.pause = Infinity; }, { passive: true });
    v.addEventListener('touchend', () => { st.pause = performance.now() + 3000; }, { passive: true });
    v.addEventListener('wheel', () => { st.pause = performance.now() + 2500; }, { passive: true });
  });
  let last = performance.now(), cek = 0;
  function frame(now) {
    const hidup = S.gls.filter(g => g && g.v.isConnected); if (!hidup.length) return;
    const dt = Math.min(64, now - last); last = now;
    hidup.forEach(st => {
      const v = st.v, setW = st.setW;
      if (!kurang && now > st.pause) {
        st.pos += st.dir * dt * 0.04;
        if (st.pos >= 2 * setW) st.pos -= setW; else if (st.pos < setW) st.pos += setW;
        v.scrollLeft = st.pos;
      } else {
        const sl = v.scrollLeft; st.pos = sl;
        if (now > st.navUntil) { if (sl >= 2 * setW) { v.scrollLeft = sl - setW; st.pos = sl - setW; } else if (sl < setW) { v.scrollLeft = sl + setW; st.pos = sl + setW; } }
      }
      if (now - cek > 160) {
        const idx = Math.round(((((v.scrollLeft - setW) % setW) + setW) % setW) / st.w) % st.n, d = st.n <= 10 ? idx : Math.floor(idx * 10 / st.n);
        if (d !== st.aktif) { st.aktif = d; $$('.gl-dot', st.el).forEach((x, k) => x.classList.toggle('on', k === d)); }
      }
    });
    if (now - cek > 160) cek = now;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
function glGeser(li, d) {
  const g = S.gls && S.gls[li]; if (!g || !g.v.isConnected) return;
  const now = performance.now(); g.pause = now + 2500; g.navUntil = now + 900;
  g.v.scrollTo({ left: g.v.scrollLeft + d * g.w * 2, behavior: 'smooth' });
}
function glKe(li, k) {
  const g = S.gls && S.gls[li]; if (!g || !g.v.isConnected) return;
  const idx = g.dots === g.n ? k : Math.round(k * g.n / g.dots), now = performance.now();
  g.pause = now + 3000; g.navUntil = now + 900;
  g.v.scrollTo({ left: Math.floor(g.v.scrollLeft / g.setW) * g.setW + idx * g.w, behavior: 'smooth' });
}
function glBuka(i) {
  const g = (S.boot.galeri || [])[i]; if (!g) return;
  modal(`<div class="mh"><span class="sm mut">${esc(g.judul || 'Galeri kegiatan lelang')}</span><button class="iconbtn" onclick="tutupModal()" aria-label="Tutup">✕</button></div><img src="${thumb(g.gambar_id, 1800)}" alt="${esc(g.judul || '')}" style="width:100%;max-height:78vh;object-fit:contain;border-radius:10px;background:#000">`, true);
}


// ---------- Rincian daftar calon peserta (tabel: NO | NAMA | ALAMAT | NO. PENDAFTARAN | KET) ----------
const PP_HAL = 10;
function pesertaToggle(paksaBuka) {
  const wrap = $('#ppWrap'), btn = $('#ppBtn'); if (!wrap) return;
  const buka = paksaBuka === true ? true : !wrap.classList.contains('open');
  wrap.classList.toggle('open', buka); if (btn) { btn.setAttribute('aria-expanded', buka); btn.firstElementChild.textContent = buka ? 'Sembunyikan Rincian Daftar Calon Peserta' : 'Lihat Rincian Daftar Calon Peserta'; }
  if (buka) { if (!S.pp || !S.pp.rows) muatPesertaPublik(); else isiPesertaPublik(); if (paksaBuka === true && wrap.scrollIntoView) setTimeout(() => wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 120); }
}
async function muatPesertaPublik() {
  S.pp = S.pp || { rows: null, q: '', hal: 1 };
  H('#ppT', '<div class="skel" style="height:160px;margin:12px"></div>');
  try {
    const j = await api('daftarPesertaPublik');
    if (!j.success) return H('#ppT', `<div class="note bad" style="margin:12px">${esc(j.message)}</div>`);
    S.pp.rows = j.data.rows; S.pp.mode = j.data.mode; S.pp.hal = 1; isiPesertaPublik();
  } catch (e) { H('#ppT', `<div class="note bad" style="margin:12px">${esc(e.message)}</div>`); }
}
function pesertaCari(v) { if (!S.pp) return; S.pp.q = String(v || '').toLowerCase().trim(); S.pp.hal = 1; isiPesertaPublik(); }
function pesertaHal(d) { S.pp.hal += d; isiPesertaPublik(); }
function isiPesertaPublik() {
  const P = S.pp; if (!P || !P.rows) return;
  const rows = P.q ? P.rows.filter(r => (r.nama + ' ' + r.alamat + ' ' + r.token + ' ' + r.ket).toLowerCase().indexOf(P.q) >= 0) : P.rows;
  const m = Math.max(1, Math.ceil(rows.length / PP_HAL)); P.hal = Math.min(Math.max(1, P.hal), m);
  const tampil = rows.slice((P.hal - 1) * PP_HAL, P.hal * PP_HAL), nada = { ok: 'b-ok', wait: 'b-wait', bad: 'b-bad', info: 'b-info' };
  H('#ppInfo', `${num(P.rows.length)} calon peserta terdaftar${P.mode === 'SAMAR' ? ' · nama, alamat, dan nomor pendaftaran ditampilkan sebagian untuk menjaga privasi' : ''}`);
  H('#ppT', `<table class="t pp-t"><thead><tr><th style="width:56px">No</th><th>Nama</th><th>Alamat</th><th>No. Pendaftaran</th><th>Ket</th></tr></thead><tbody>${tampil.map(r => `<tr><td class="tnum">${r.no}</td><td><b>${esc(r.nama)}</b></td><td class="mut">${esc(r.alamat)}</td><td><code class="tnum">${esc(r.token)}</code></td><td><span class="badge ${nada[r.nada] || 'b-info'}">${esc(r.ket)}</span></td></tr>`).join('') || `<tr><td colspan="5" class="mut" style="text-align:center;padding:24px">${P.rows.length ? 'Tidak ada hasil yang cocok.' : 'Belum ada calon peserta terdaftar.'}</td></tr>`}</tbody></table>`);
  H('#ppF', `<span class="sm mut">Menampilkan ${rows.length ? (P.hal - 1) * PP_HAL + 1 : 0}–${Math.min(P.hal * PP_HAL, rows.length)} dari ${num(rows.length)}</span><div style="display:flex;gap:6px;align-items:center"><button type="button" class="btn btn-g sm" ${P.hal <= 1 ? 'disabled' : ''} onclick="pesertaHal(-1)">Sebelumnya</button><span class="sm"><b>${P.hal}</b> / ${m}</span><button type="button" class="btn btn-g sm" ${P.hal >= m ? 'disabled' : ''} onclick="pesertaHal(1)">Berikutnya</button></div>`);
}


// ---------- Hero: gambar latar dari Banner Hero (slider bila > 1 aktif; fallback biru tua) ----------
function initHero() {
  const hero = $('#hero'), bg = $('#heroBg'); if (!hero || !bg) return;
  const slides = $$('.hs', bg); if (!slides.length) return;
  const detik = Math.min(30, Math.max(3, Number((S.boot.pengaturan || {}).banner_detik) || 6));
  const kurang = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pending = slides.length, mulaiTampil = false, daftar = [], cur = 0, timer = null, jeda = false;
  const cap = $('#heroCap'), ctl = $('#heroCtl');
  function tampil(i) {
    if (!daftar.length) return; cur = (i + daftar.length) % daftar.length;
    daftar.forEach((s, k) => s.classList.toggle('on', k === cur));
    if (cap) cap.textContent = daftar[cur].dataset.cap || '';
    if (ctl) $$('button', ctl).forEach((d, k) => d.classList.toggle('on', k === cur));
  }
  function selesaiSatu() {
    pending--;
    const siap = slides.filter(s => s.isConnected && s.classList.contains('ok'));
    if (!mulaiTampil && siap.length) { mulaiTampil = true; hero.classList.add('has-img'); daftar = siap; tampil(0); }
    if (pending > 0) return;
    if (!siap.length) { hero.classList.remove('has-img'); bg.remove(); return; }             // semua gagal → biru tua solid
    daftar = siap.sort((a, b) => a.dataset.i - b.dataset.i); tampil(0);
    if (daftar.length > 1) {
      if (ctl) ctl.innerHTML = daftar.map((_, k) => `<button type="button" aria-label="Banner ${k + 1}" class="${k === 0 ? 'on' : ''}"></button>`).join('');
      if (ctl) $$('button', ctl).forEach((d, k) => d.addEventListener('click', () => { tampil(k); mulaiLagi(); }));
      hero.addEventListener('pointerenter', () => { jeda = true; }); hero.addEventListener('pointerleave', () => { jeda = false; });
      if (!kurang) mulaiLagi();
    }
  }
  function mulaiLagi() {
    clearInterval(timer);
    if (kurang) return;
    timer = setInterval(() => { if (!hero.isConnected) return clearInterval(timer); if (!jeda && document.visibilityState === 'visible') tampil(cur + 1); }, detik * 1000);
  }
  slides.forEach(sl => {
    const im = new Image();
    im.onload = () => { sl.style.backgroundImage = `url("${sl.dataset.src}")`; sl.classList.add('ok'); selesaiSatu(); };
    im.onerror = () => { sl.remove(); selesaiSatu(); };
    im.src = sl.dataset.src;
  });
}
