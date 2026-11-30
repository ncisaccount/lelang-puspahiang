/* LelangPro — modul konten portal, uploader foto, lot, pengaturan (dasbor internal) */
'use strict';

const TAB_DEF = {
  ringkas: ['📊', 'Ringkasan Sesi'], kunjungan: ['👁', 'Monitoring Pengunjung'], peserta: ['🧾', 'Verifikasi Peserta'], lot: ['🌳', 'Manajemen Lot Kebun'], log: ['🔔', 'Log Notifikasi'],
  berita: ['📰', 'Berita & Pengumuman'], banner: ['🖼', 'Banner Hero (Gambar Latar)'], jadwal: ['📅', 'Tahapan & Jadwal'], tata: ['📜', 'Tata Tertib'], galeri: ['📸', 'Galeri Kegiatan'], hero: ['✍️', 'Teks Hero Beranda'],
  profil: ['🏛', 'Profil Lembaga'], kontak: ['📍', 'Kontak & Alamat'], form: ['📝', 'Kolom Formulir'], template: ['✉️', 'Template Notifikasi'],
  sistem: ['⚙️', 'Gelombang & Pengaturan'], pengguna: ['👥', 'Pengguna & Peran']
};
function tabsUntuk() {
  const g = [['KONSOL PANITIA', ['ringkas', 'peserta', 'lot', 'kunjungan', 'log']], ['KONTEN PORTAL', isSA() ? ['berita', 'banner', 'jadwal', 'tata', 'galeri', 'hero', 'profil', 'kontak'] : ['berita', 'banner', 'jadwal', 'tata', 'galeri']]];
  if (isSA()) g.push(['PENGATURAN', ['form', 'template', 'sistem', 'pengguna']]);
  return g;
}

function renderPanitia() {
  if (!S.sesi) return renderLogin();
  $('#view').innerHTML = `<div class="app"><aside class="side">${tabsUntuk().map(g => `<div class="grp">${g[0]}</div>` + g[1].map(k => `<a data-t="${k}" class="${S.tab === k ? 'on' : ''}" onclick="gantiTab('${k}')">${TAB_DEF[k][0]} ${TAB_DEF[k][1]}</a>`).join('')).join('')}
  <div class="grp">AKUN</div><div class="sm" style="padding:6px 12px;color:#94a3b8">${esc(S.sesi.nama || S.sesi.email)}<br><b style="color:#fff">${isSA() ? 'Pejabat Lelang / Superadmin' : 'Panitia / Verifikator'}</b></div><a onclick="keluar()">↩ Keluar</a></aside>
  <section class="main"><div id="verBanner"></div><div id="panel"></div></section></div>`;
  perbaruiBannerVersi();
  gantiTab(S.tab, true); startPoll();
}

function gantiTab(t, awal) {
  if (!tabsUntuk().some(g => g[1].indexOf(t) >= 0)) t = 'ringkas';
  S.tab = t; S.seq++;
  $$('.side a[data-t]').forEach(a => a.classList.toggle('on', a.dataset.t === t));
  if (!$('#panel')) return;
  if (!awal) window.scrollTo(0, 0);
  try {
    if (CMS_UI[t]) return tabCMS(t);
    ({ ringkas: tabRingkas, peserta: tabPeserta, lot: tabLot, kunjungan: tabKunjungan, banner: tabBanner, log: tabLog, sistem: tabSistem, pengguna: tabPengguna })[t]();
  } catch (e) { toast('Gagal membuka menu: ' + e.message, 'e'); }
}
// true bila pengguna masih berada di tab yang sama (dipakai setelah await agar tidak menulis ke halaman lain)
const masihDi = (tab, seq) => S.route === '/panitia' && S.tab === tab && S.seq === seq;

// ============ Uploader foto (kompres di browser → Drive) ============
function kompres(file, maks) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      let w = im.naturalWidth, h = im.naturalHeight; const r = Math.min(1, maks / Math.max(w, h));
      w = Math.round(w * r); h = Math.round(h * r);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.82));
    };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Berkas “' + file.name + '” bukan gambar yang dapat dibaca (HEIC tidak didukung).')); };
    im.src = url;
  });
}
function upInit(ids, multi, tipe) { S.upCb = null; S.up = { items: (ids || []).filter(Boolean).map(id => ({ id: id, src: thumb(id, 360) })), multi: !!multi, tipe: tipe, busy: 0 }; }
function upHTML() {
  const m = S.up.multi;
  return `<div class="upz" id="upZ" ondragover="event.preventDefault();this.classList.add('on')" ondragleave="this.classList.remove('on')" ondrop="upDrop(event)">
  <input type="file" id="upF" accept="image/jpeg,image/png,image/webp" ${m ? 'multiple' : ''} hidden onchange="upPilih(this.files);this.value=''">
  <div style="font-size:28px">📷</div><b>${m ? 'Unggah beberapa foto sekaligus' : 'Unggah foto'}</b>
  <div class="sm mut">Seret ke sini atau <a href="javascript:void(0)" onclick="$('#upF').click()">pilih dari perangkat</a> · JPG / PNG / WebP · otomatis dikecilkan${m ? ' · maks. 10 foto' : ''}</div></div>
  <div class="upg" id="upG"></div><div class="sm mut" id="upS"></div>`;
}
function upRender() {
  const u = S.up;
  H('#upG', u.items.map((it, i) => `<div class="upi"><img src="${esc(it.src)}" alt="Foto ${i + 1}">${i === 0 && u.multi ? '<span class="badge b-ok upb">Sampul</span>' : ''}<div class="upa">${u.multi && i > 0 ? `<button type="button" onclick="upSampul(${i})">★ Sampul</button>` : ''}<button type="button" onclick="upHapus(${i})" aria-label="Hapus foto">✕</button></div></div>`).join(''));
  if (S.upCb) S.upCb();
  H('#upS', u.items.length ? u.items.length + ' foto' + (u.multi ? ' · foto pertama menjadi sampul & foto utama di halaman detail' : '') : 'Belum ada foto.');
}
function upDrop(e) { e.preventDefault(); $n('#upZ').classList.remove('on'); upPilih(e.dataTransfer.files); }
function upHapus(i) { S.up.items.splice(i, 1); upRender(); }
function upSampul(i) { const it = S.up.items.splice(i, 1)[0]; S.up.items.unshift(it); upRender(); }
async function upPilih(fl) {
  const u = S.up; let arr = Array.from(fl || []).filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name));
  if (!arr.length) return toast('Pilih berkas gambar (JPG / PNG / WebP).', 'e');
  if (u.multi) { const sisa = 10 - u.items.length; if (sisa <= 0) return toast('Maksimal 10 foto.', 'e'); arr = arr.slice(0, sisa); } else arr = arr.slice(0, 1);
  u.busy += arr.length; let n = 0;
  for (const f of arr) {
    n++; H('#upS', `<span class="spin"></span> Mengunggah ${n}/${arr.length}: ${esc(f.name)}…`);
    try {
      const data = await kompres(f, 1600);
      const j = await api('unggahFoto', { tipe: u.tipe, nama: f.name, base64: data.split(',')[1] });
      if (!j.success) { toast(j.message, 'e'); continue; }
      if (!u.multi) u.items = [];
      u.items.push({ id: j.data.id, src: data }); if (S.up === u) upRender();
    } catch (e) { toast(e.message, 'e'); } finally { u.busy--; }
  }
  if (S.up === u) upRender();
}
const upSiap = () => { if (S.up.busy > 0) { toast('Tunggu hingga unggahan foto selesai.', 'e'); return false; } return true; };

// ============ Modul konten generik (Sheets ⇄ dasbor) ============
const BOTH = '';
const CMS_UI = {
  berita: { judul: 'Berita & Pengumuman', info: 'Tampil di bagian “Berita Acara & Pengumuman” pada beranda. Status “draf” tidak ditampilkan ke publik.',
    kolom: [['gambar_id', 'Foto', 'foto'], ['judul', 'Judul'], ['tanggal', 'Tanggal', 'tgl'], ['status', 'Status', 'status']],
    form: [{ k: 'judul', l: 'Judul berita', req: 1 }, { k: 'tanggal', l: 'Tanggal terbit', t: 'date' }, { k: 'status', l: 'Status', t: 'select', o: ['terbit', 'draf'] }, { k: 'ringkasan', l: 'Ringkasan (tampil di kartu)', t: 'area' }, { k: 'isi', l: 'Isi lengkap', t: 'area', big: 1 }, { k: 'gambar_id', l: 'Foto sampul', t: 'foto', tipe: 'berita' }] },
  jadwal: { judul: 'Tahapan & Jadwal Lelang', info: 'Tampil sebagai “Lini Masa Tahapan Lelang Resmi”. Tahap yang tanggalnya mencakup hari ini otomatis disorot.',
    kolom: [['urutan', 'No'], ['tahapan', 'Tahapan'], ['tanggal_mulai', 'Mulai', 'tgl'], ['tanggal_selesai', 'Selesai', 'tgl'], ['lokasi_keterangan', 'Lokasi / keterangan'], ['aktif', 'Aktif', 'bool']],
    form: [{ k: 'tahapan', l: 'Nama tahapan', req: 1 }, { k: 'tanggal_mulai', l: 'Tanggal mulai', t: 'date' }, { k: 'tanggal_selesai', l: 'Tanggal selesai', t: 'date' }, { k: 'lokasi_keterangan', l: 'Lokasi / keterangan' }, { k: 'urutan', l: 'Nomor urut', t: 'num' }, { k: 'aktif', l: 'Tampilkan di portal', t: 'check', d: true }] },
  tata: { judul: 'Tata Tertib Lelang', info: 'Aturan yang tampil pada beranda (“Ketentuan Peserta”). Kategori bebas, mis. Syarat Peserta, Tata Cara, Ketentuan.',
    kolom: [['urutan', 'No'], ['kategori', 'Kategori'], ['judul_poin', 'Judul poin'], ['isi_aturan', 'Isi aturan'], ['aktif', 'Aktif', 'bool']],
    form: [{ k: 'kategori', l: 'Kategori', ph: 'Syarat Peserta / Tata Cara / Ketentuan' }, { k: 'judul_poin', l: 'Judul poin', req: 1 }, { k: 'isi_aturan', l: 'Isi aturan', t: 'area' }, { k: 'urutan', l: 'Nomor urut', t: 'num' }, { k: 'aktif', l: 'Tampilkan di portal', t: 'check', d: true }] },
  galeri: { judul: 'Galeri Kegiatan Lelang', info: 'Nomor urut = baris galeri di beranda. Nomor GANJIL (1, 3, …) berjalan kanan → kiri, nomor GENAP (2, 4, …) berjalan kiri → kanan. Foto dengan nomor urut yang sama berada di baris yang sama; saat menambah, boleh memilih banyak foto sekaligus.',
    kolom: [['gambar_id', 'Foto', 'foto'], ['judul', 'Keterangan'], ['urutan', 'Baris & arah', 'arah'], ['aktif', 'Aktif', 'bool']],
    form: [{ k: 'urutan', l: 'Nomor urut (baris galeri)', t: 'num', req: 1 }, { k: 'gambar_id', l: 'Foto kegiatan', t: 'fotos', tipe: 'berita' }, { k: 'judul', l: 'Keterangan foto (opsional)' }, { k: 'aktif', l: 'Tampilkan di portal', t: 'check', d: true }] },
  hero: { judul: 'Teks Hero Beranda', info: 'Judul besar, deskripsi, dan tombol di area hero. Gambar latar diatur di menu “Banner Hero (Gambar Latar)”. Yang aktif dengan nomor urut terkecil dipakai.',
    kolom: [['judul', 'Judul'], ['subjudul', 'Sub-judul'], ['cta_label', 'Tombol'], ['aktif', 'Aktif', 'bool']],
    form: [{ k: 'judul', l: 'Judul', req: 1 }, { k: 'subjudul', l: 'Sub-judul', t: 'area' }, { k: 'cta_label', l: 'Teks tombol' }, { k: 'cta_link', l: 'Tautan tombol', ph: '#katalog' }, { k: 'urutan', l: 'Nomor urut', t: 'num' }, { k: 'aktif', l: 'Aktif', t: 'check', d: true }] },
  profil: { judul: 'Profil Lembaga', info: 'Kartu “Landasan Hukum & Otoritas” di beranda. Satu baris pada kolom Dasar hukum = satu poin.',
    kolom: [['judul', 'Judul'], ['isi', 'Uraian']],
    form: [{ k: 'judul', l: 'Nama lembaga', req: 1 }, { k: 'isi', l: 'Uraian singkat', t: 'area' }, { k: 'visi_misi', l: 'Visi & misi', t: 'area' }, { k: 'dasar_hukum', l: 'Dasar hukum (satu baris = satu poin)', t: 'lines' }, { k: 'urutan', l: 'Nomor urut', t: 'num' }] },
  kontak: { judul: 'Kontak & Alamat Sekretariat', info: 'Dipakai pada bilah atas, kaki halaman, dan tombol WhatsApp. Nomor WA diawali 62, tanpa spasi/tanda +.',
    kolom: [['alamat', 'Alamat'], ['telepon', 'Telepon'], ['no_wa_admin', 'WhatsApp'], ['email', 'Email'], ['jam_layanan', 'Jam layanan']],
    form: [{ k: 'alamat', l: 'Alamat lengkap', t: 'area', req: 1 }, { k: 'telepon', l: 'Telepon' }, { k: 'no_wa_admin', l: 'WhatsApp sekretariat', ph: '6281234567890' }, { k: 'email', l: 'Email' }, { k: 'jam_layanan', l: 'Jam layanan' }, { k: 'lat', l: 'Latitude', t: 'num' }, { k: 'lng', l: 'Longitude', t: 'num' }] },
  form: { judul: 'Kolom Tambahan Formulir Pendaftaran', info: 'Kolom di luar identitas baku (nama, NIK, WA, email, alamat, tawaran). Berlaku untuk gelombang yang ID-nya diisi.',
    kolom: [['urutan', 'No'], ['gelombang_id', 'Gelombang'], ['label', 'Label'], ['tipe_field', 'Tipe'], ['wajib', 'Wajib', 'bool']],
    form: [{ k: 'gelombang_id', l: 'ID Gelombang', ph: 'GL-1', req: 0 }, { k: 'label', l: 'Label kolom', req: 1 }, { k: 'tipe_field', l: 'Tipe isian', t: 'select', o: ['teks', 'angka', 'paragraf'] }, { k: 'wajib', l: 'Wajib diisi', t: 'check' }, { k: 'urutan', l: 'Nomor urut', t: 'num' }, { k: 'bantuan_teks', l: 'Teks bantuan' }] },
  template: { judul: 'Template Notifikasi WhatsApp & Email', info: 'Pakai penampung: {nama} {token} {lot} {gelombang} {status} {penetapan} {catatan}. Event: pendaftaran, verifikasi, penetapan.',
    kolom: [['kanal', 'Kanal'], ['event', 'Event'], ['subjek', 'Subjek'], ['isi', 'Isi pesan']],
    form: [{ k: 'kanal', l: 'Kanal', t: 'select', o: ['wa', 'email'] }, { k: 'event', l: 'Event', t: 'select', o: ['pendaftaran', 'verifikasi', 'penetapan'] }, { k: 'subjek', l: 'Subjek (khusus email)' }, { k: 'isi', l: 'Isi pesan', t: 'area', big: 1 }] }
};

async function tabCMS(e) {
  const u = CMS_UI[e], seq = S.seq, P = $('#panel'); if (!P) return;
  P.innerHTML = `<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start;margin-bottom:12px"><div><h1 style="font-size:24px;margin:0">${u.judul}</h1><p class="sm mut" style="margin:4px 0 0;max-width:680px">${u.info}</p></div><button class="btn btn-p" onclick="dlgCMS('${e}')">+ Tambah</button></div><div class="card"><div class="tblwrap" id="cmsT"><div class="skel" style="height:140px"></div></div></div>`;
  try {
    const j = await api('cmsDaftar', { e: e });
    if (!masihDi(e, seq)) return;
    if (!j.success) return H('#cmsT', `<div class="note bad" style="margin:12px">${esc(j.message)}</div>`);
    S.cms[e] = j.data; isiCMS(e);
  } catch (x) { if (masihDi(e, seq)) toast(x.message, 'e'); }
}
function selCMS(kind, v) {
  if (kind === 'tgl') return v ? tgl(v) : '—';
  if (kind === 'bool') return v ? '✔' : '—';
  if (kind === 'arah') { const n = Number(v) || 0; return n ? `<b>Baris ${n}</b> <span class="mut sm">${n % 2 ? '← kanan ke kiri' : 'kiri ke kanan →'}</span>` : '<span class="mut">—</span>'; }
  if (kind === 'foto') return v ? `<img src="${thumb(v, 120)}" alt="" style="width:56px;height:40px;object-fit:cover;border-radius:6px;background:var(--subtle)" onerror="this.style.visibility='hidden'">` : '<span class="mut">—</span>';
  if (kind === 'status') return `<span class="badge ${v === 'terbit' ? 'b-ok' : 'b-wait'}">${esc(v)}</span>`;
  const t = String(v == null ? '' : v); return esc(t.length > 90 ? t.slice(0, 90) + '…' : t);
}
function isiCMS(e) {
  const u = CMS_UI[e], rows = S.cms[e] || [];
  H('#cmsT', `<table class="t" style="min-width:640px"><thead><tr>${u.kolom.map(k => `<th>${k[1]}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map(r => `<tr>${u.kolom.map(k => `<td>${selCMS(k[2], r[k[0]])}</td>`).join('')}<td style="white-space:nowrap">${r.dummy ? '<span class="badge b-info">simulasi</span> ' : ''}<button class="btn btn-g sm" onclick="dlgCMS('${e}','${esc(r.id)}')">Ubah</button> <button class="btn btn-d sm" onclick="hapusCMS('${e}','${esc(r.id)}')">Hapus</button></td></tr>`).join('') || `<tr><td colspan="${u.kolom.length + 1}" class="mut" style="text-align:center;padding:28px">Belum ada data. Klik “+ Tambah”.</td></tr>`}</tbody></table>`);
}
function campo(f, v) {
  const id = 'c_' + f.k, lab = `<label for="${id}">${f.l}${f.req ? ' *' : ''}</label>`, ph = f.ph ? ` placeholder="${esc(f.ph)}"` : '';
  if (f.t === 'fotos') { const edit = !!S.cmsEdit; upInit(v ? [v] : [], !edit, f.tipe || 'katalog'); return `<div class="field" style="grid-column:1/-1">${lab}${upHTML()}</div>`; }
  if (f.t === 'foto') { upInit(v ? [v] : [], false, f.tipe || 'katalog'); return `<div class="field" style="grid-column:1/-1">${lab}${upHTML()}</div>`; }
  if (f.t === 'check') return `<label style="display:flex;gap:8px;align-items:center;font-weight:600;font-size:13px;margin-top:6px"><input type="checkbox" id="${id}" style="width:18px;height:18px" ${(v === undefined ? f.d : v) ? 'checked' : ''}> ${f.l}</label>`;
  if (f.t === 'select') return `<div class="field">${lab}<select id="${id}">${f.o.map(o => `<option ${String(v) === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div>`;
  if (f.t === 'area' || f.t === 'lines') return `<div class="field" style="grid-column:1/-1">${lab}<textarea id="${id}" style="${f.big ? 'min-height:170px' : ''}">${esc(f.t === 'lines' ? String(v || '').split('|').join('\n') : (v || ''))}</textarea></div>`;
  return `<div class="field">${lab}<input id="${id}" type="${f.t === 'date' ? 'date' : f.t === 'num' ? 'number' : 'text'}" value="${esc(v == null ? '' : v)}"${ph}></div>`;
}
function dlgCMS(e, id) {
  const u = CMS_UI[e], r = (S.cms[e] || []).find(x => x.id === id) || {};
  const hariIni = new Date().toISOString().slice(0, 10);
  if (!id) { if (e === 'berita') r.tanggal = hariIni; if (e === 'form' && S.boot.gelombang) r.gelombang_id = S.boot.gelombang.id; if (e === 'template') r.kanal = 'wa'; if (e === 'galeri') r.urutan = (S.cms.galeri || []).reduce((m, x) => Math.max(m, Number(x.urutan) || 0), 0) + 1; }
  S.cmsEdit = id || '';
  upInit([], false, 'berita');
  modal(`<div class="mh"><h3>${id ? 'Ubah' : 'Tambah'} — ${u.judul}</h3><button class="iconbtn" onclick="tutupModal()" aria-label="Tutup">✕</button></div><div class="fgrid c2">${u.form.map(f => campo(f, r[f.k])).join('')}</div>
  <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px"><button class="btn btn-g" onclick="tutupModal()">Batal</button><button class="btn btn-s" id="bC" onclick="simpanCMS('${e}','${esc(id || '')}')">Simpan ke Database</button></div>`, true);
  if (u.form.some(f => f.t === 'foto' || f.t === 'fotos')) upRender();
}
async function simpanCMS(e, id) {
  if (!upSiap()) return;
  const u = CMS_UI[e], row = { id: id }, b = $('#bC');
  u.form.forEach(f => {
    const el = $('#c_' + f.k);
    if (f.t === 'foto' || f.t === 'fotos') row[f.k] = S.up.items[0] ? S.up.items[0].id : '';
    else if (f.t === 'check') row[f.k] = el ? el.checked : false;
    else if (el) row[f.k] = el.value;
  });
  btnBusy(b, true, 'Menyimpan…');
  try {
    if (e === 'galeri' && !id) {   // banyak foto → banyak entri galeri
      if (!S.up.items.length) { toast('Pilih minimal satu foto.', 'e'); return; }
      let ok = 0;
      for (const it of S.up.items) { const r = await api('cmsSimpan', { e: e, row: Object.assign({}, row, { gambar_id: it.id }) }); if (r.success) ok++; else toast(r.message, 'e'); }
      tutupModal(); toast(ok + ' foto ditambahkan ke galeri.', 'o'); muatBoot(true); if (S.route === '/panitia' && S.tab === e) tabCMS(e); return;
    }
    const j = await api('cmsSimpan', { e: e, row: row });
    if (!j.success) return toast(j.message, 'e');
    tutupModal(); toast(j.message, 'o'); muatBoot(true);
    if (S.route === '/panitia' && S.tab === e) tabCMS(e);
  } catch (x) { toast(x.message, 'e'); } finally { btnBusy(b, false); }
}
async function hapusCMS(e, id) {
  if (!confirm('Hapus data ini dari database?')) return;
  try { const j = await api('cmsHapus', { e: e, id: id }); toast(j.message, j.success ? 'o' : 'e'); if (j.success) { muatBoot(true); if (S.route === '/panitia' && S.tab === e) tabCMS(e); } } catch (x) { toast(x.message, 'e'); }
}

// ============ Manajemen Lot Kebun (multi-foto) ============
function tabLot() {
  const arr = (S.boot && S.boot.katalog) || [];
  $n('#panel').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px"><h1 style="font-size:24px;margin:0">Manajemen Lot Kebun</h1>${isSA() ? '<button class="btn btn-p" onclick="dlgLot()">+ Tambah Lot</button>' : '<span class="badge b-wait">Hanya Pejabat Lelang yang dapat mengubah katalog</span>'}</div>
  <div class="card"><div class="tblwrap"><table class="t"><thead><tr><th>Foto</th><th>Kode</th><th>Nama Kebun</th><th>Blok</th><th class="right">Pohon</th><th class="right">Nilai Limit</th><th>Status</th><th></th></tr></thead><tbody>${arr.map(l => { const g = l.galeri || []; return `<tr><td>${g[0] ? `<div style="position:relative;width:64px"><img src="${thumb(g[0], 160)}" alt="" style="width:64px;height:46px;object-fit:cover;border-radius:6px;background:var(--subtle)" onerror="this.style.visibility='hidden'"><span class="badge b-info" style="position:absolute;right:-4px;bottom:-6px;padding:1px 6px">${g.length}</span></div>` : '<span class="mut sm">tanpa foto</span>'}</td><td><b>${esc(l.kode_lot)}</b></td><td>${esc(l.nama_kebun)}</td><td>${esc(l.lokasi_blok)}</td><td class="num">${num(l.jumlah_pohon)}</td><td class="num">${rp(l.nilai_limit)}</td><td>${badgeLot(l.status_lot)}</td><td style="white-space:nowrap">${isSA() ? `<button class="btn btn-g sm" onclick="dlgLot('${esc(l.id)}')">Ubah</button> <button class="btn btn-d sm" onclick="hapusLot('${esc(l.id)}')">Hapus</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div></div>`;
}
function dlgLot(id) {
  const l = (S.boot.katalog || []).find(x => x.id === id) || { status_lot: 'Tersedia', galeri: [] };
  const f = (k, lbl, t, ph) => `<div class="field"><label for="l_${k}">${lbl}</label><input id="l_${k}" type="${t || 'text'}" value="${esc(l[k] == null ? '' : l[k])}"${ph ? ` placeholder="${esc(ph)}"` : ''}></div>`;
  upInit(l.galeri || [], true, 'katalog');
  modal(`<div class="mh"><h3>${id ? 'Ubah' : 'Tambah'} Lot Kebun</h3><button class="iconbtn" onclick="tutupModal()" aria-label="Tutup">✕</button></div>
  <div class="fgrid c2">${f('kode_lot', 'Kode lot', '', 'LOT-MG-07')}${f('nama_kebun', 'Nama kebun')}${f('lokasi_blok', 'Lokasi (Desa · Blok)', '', 'Pasir Eurih · Blok Kidul')}${f('luas_area', 'Luas (Ha)', 'number')}${f('jumlah_pohon', 'Jumlah pohon', 'number')}${f('estimasi_panen_kg', 'Estimasi panen (Kg)', 'number')}${f('nilai_limit', 'Nilai limit (Rp)', 'number')}${f('masa_kelola', 'Masa kelola')}
  <div class="field"><label for="l_status_lot">Status lot</label><select id="l_status_lot">${['Tersedia', 'Proses Penetapan', 'Terlelang'].map(x => `<option ${l.status_lot === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div></div>
  <div class="field" style="margin-top:10px"><label for="l_deskripsi">Deskripsi / uraian</label><textarea id="l_deskripsi">${esc(l.deskripsi || '')}</textarea></div>
  <div class="field" style="margin-top:10px"><label>Foto kebun (bisa banyak)</label>${upHTML()}</div>
  <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px"><button class="btn btn-g" onclick="tutupModal()">Batal</button><button class="btn btn-s" id="bL" onclick="simpanLot('${esc(id || '')}')">Simpan Lot</button></div>`, true);
  upRender();
}
async function simpanLot(id) {
  if (!upSiap()) return;
  const d = { id: id, galeri: S.up.items.map(x => x.id) };
  ['kode_lot', 'nama_kebun', 'lokasi_blok', 'luas_area', 'jumlah_pohon', 'estimasi_panen_kg', 'nilai_limit', 'masa_kelola', 'status_lot', 'deskripsi'].forEach(k => { d[k] = $n('#l_' + k).value; });
  const b = $('#bL'); btnBusy(b, true, 'Menyimpan…');
  try {
    const j = await api('simpanLot', d); if (!j.success) return toast(j.message, 'e');
    tutupModal(); toast(j.message, 'o'); await muatBoot(true);
    if (S.route === '/panitia' && S.tab === 'lot') tabLot();
  } catch (e) { toast(e.message, 'e'); } finally { btnBusy(b, false); }
}
async function hapusLot(id) {
  if (!confirm('Hapus lot ini secara permanen?')) return;
  try { const j = await api('hapusLot', { id: id }); if (!j.success) return toast(j.message, 'e'); toast(j.message, 'o'); await muatBoot(true); if (S.route === '/panitia' && S.tab === 'lot') tabLot(); } catch (e) { toast(e.message, 'e'); }
}

// ============ Gelombang & Pengaturan ============
async function tabSistem() {
  const seq = S.seq, p = (S.boot && S.boot.pengaturan) || {}, f = (id, l, v, t) => `<div class="field"><label for="${id}">${l}</label><input id="${id}" type="${t || 'text'}" value="${esc(v == null ? '' : v)}"></div>`;
  $n('#panel').innerHTML = `<h1 style="font-size:24px;margin:0 0 12px">Gelombang & Pengaturan Sistem</h1><div class="grid g2">
  <div class="card pad"><h3>Gelombang Pendaftaran</h3><p class="sm mut">Status publik saat ini: <b>${S.boot.gelombang ? 'DIBUKA — ' + esc(S.boot.gelombang.nama) : 'DITUTUP'}</b></p>
    <div class="field"><label for="gP">Pilih gelombang</label><select id="gP" onchange="isiGel(this.value)"><option value="">Memuat…</option></select></div>
    ${f('gN', 'Nama gelombang', '')}<div class="fgrid c2" style="margin-top:8px">${f('gB', 'Tanggal buka', '', 'date')}${f('gT', 'Tanggal tutup (sampai 23:59 WIB)', '', 'date')}</div>
    <div class="fgrid c2" style="margin-top:8px"><div class="field"><label for="gS">Mode</label><select id="gS"><option>BUKA</option><option>TUTUP</option><option>OTOMATIS</option></select></div>${f('gY', 'Tahun musim', new Date().getFullYear(), 'number')}</div>
    <button class="btn btn-s" style="margin-top:10px" onclick="simpanGel()">Simpan Gelombang</button></div>
  <div class="card pad"><h3>Keamanan & Integrasi</h3><div class="sm mut" id="rahStat">Memuat…</div><div class="field" style="margin-top:8px"><label for="rF">Token Fonnte (kosong = tidak berubah)</label><input id="rF" type="password" autocomplete="off" placeholder="Tempel token baru"></div><div class="field" style="margin-top:8px"><label for="rG">Google Client ID</label><input id="rG" placeholder="xxxx.apps.googleusercontent.com"></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn btn-s" onclick="simpanRah()">Simpan</button><button class="btn btn-g" onclick="uji('wa')">Uji WA</button><button class="btn btn-g" onclick="uji('email')">Uji Email</button></div></div>
  <div class="card pad"><h3>Identitas & Aturan Lelang</h3><div class="fgrid c2">${f('pL', 'Nama lembaga', p.nama_lembaga)}${f('pS', 'No. SK panitia', p.sk_panitia)}${f('pM', 'Label musim panen', p.musim)}${f('pH', 'Harga acuan manggis (Rp/Kg)', p.harga_acuan_kg, 'number')}${f('pC', 'Cara penawaran', p.cara_penawaran || 'OPEN BIDDING')}<div class="field" style="grid-column:1/-1"><label for="pD">Daftar calon peserta di beranda</label><select id="pD">${[['SAMAR', 'Samar — nama, alamat, nomor pendaftaran sebagian disembunyikan (disarankan)'], ['LENGKAP', 'Lengkap — nama & alamat tampil utuh (nomor pendaftaran tetap disamarkan)'], ['MATI', 'Sembunyikan — daftar tidak ditampilkan']].map(o => `<option value="${o[0]}" ${String(p.daftar_peserta_publik || 'SAMAR').toUpperCase() === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></div>
  <div class="field"><label for="pT">Statistik pengunjung di footer</label><select id="pT">${[['TAMPIL', 'Tampilkan'], ['SEMBUNYI', 'Sembunyikan']].map(o => `<option value="${o[0]}" ${String(p.statistik_publik || 'TAMPIL').toUpperCase() === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></div>
  <div class="field"><label for="pK">Angka awal total pengunjung</label><input id="pK" type="number" min="0" value="${esc(p.kunjungan_awal || 0)}"></div></div><button class="btn btn-s" style="margin-top:10px" onclick="simpanPeng()">Simpan</button></div>
  <div class="card pad" style="border-color:#EF4444"><h3 style="color:var(--bad)">⚠ Area Berbahaya</h3><p class="sm mut">Menghapus semua data simulasi (is_dummy = TRUE). Data asli tidak tersentuh.</p><button class="btn btn-d" onclick="hapusDummy()">Hapus Semua Data Dummy</button></div></div>`;
  try {
    const [g, r] = await Promise.all([api('daftarGelombang'), api('statusRahasia')]);
    if (!masihDi('sistem', seq)) return;
    if (g.success) { S.gels = g.data; H('#gP', S.gels.map(x => `<option value="${esc(x.id)}">${esc(x.nama_gelombang)} (${esc(x.status_manual)})</option>`).join('') + '<option value="">+ Gelombang baru</option>'); isiGel(S.gels.length ? S.gels[S.gels.length - 1].id : ''); $n('#gP').value = S.gels.length ? S.gels[S.gels.length - 1].id : ''; }
    if (r.success) { const d = r.data; H('#rahStat', `Fonnte: <b>${d.FONNTE_TOKEN.ada ? esc(d.FONNTE_TOKEN.samar) : 'belum diisi'}</b> · Client ID: <b>${d.GOOGLE_CLIENT_ID.ada ? 'terpasang' : 'belum'}</b>`); $n('#rG').value = d.GOOGLE_CLIENT_ID.nilai || ''; }
  } catch (e) { if (masihDi('sistem', seq)) toast(e.message, 'e'); }
}
function isiGel(id) {
  const g = (S.gels || []).find(x => x.id === id) || { nama_gelombang: '', tanggal_buka: '', tanggal_tutup: '', status_manual: 'BUKA', tahun_musim: new Date().getFullYear() };
  $n('#gN').value = g.nama_gelombang; $n('#gB').value = g.tanggal_buka; $n('#gT').value = g.tanggal_tutup; $n('#gS').value = g.status_manual; $n('#gY').value = g.tahun_musim;
}
async function simpanGel() {
  try {
    const j = await api('simpanGelombang', { id: $n('#gP').value, nama_gelombang: $n('#gN').value, tanggal_buka: $n('#gB').value, tanggal_tutup: $n('#gT').value, status_manual: $n('#gS').value, tahun_musim: $n('#gY').value });
    toast(j.message, j.success ? 'o' : 'e'); if (j.success) { muatBoot(true); if (S.route === '/panitia' && S.tab === 'sistem') tabSistem(); }
  } catch (e) { toast(e.message, 'e'); }
}
async function simpanPeng() {
  try {
    const j = await api('simpanPengaturan', { nama_lembaga: $n('#pL').value, sk_panitia: $n('#pS').value, musim: $n('#pM').value, harga_acuan_kg: $n('#pH').value, cara_penawaran: $n('#pC').value, daftar_peserta_publik: $n('#pD').value, statistik_publik: $n('#pT').value, kunjungan_awal: $n('#pK').value });
    toast(j.message, j.success ? 'o' : 'e'); if (j.success) muatBoot(true);
  } catch (e) { toast(e.message, 'e'); }
}


// ============ Monitoring Pengunjung ============
const KV_HAL = 15;
function tabKunjungan() {
  const P = $('#panel'); if (!P) return;
  S.kv = S.kv || { hari: 7, data: null, q: '', hal: 1 };
  P.innerHTML = `<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start;margin-bottom:12px"><div><h1 style="font-size:24px;margin:0">Monitoring Pengunjung Situs</h1><p class="sm mut" style="margin:4px 0 0;max-width:720px">Statistik anonim kunjungan portal publik: tanpa data pribadi dan tanpa cookie. Kunjungan staf yang sedang login dan pengguna dengan “Do Not Track” tidak dihitung.</p></div>
  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><div class="seg" id="kvSeg">${[7, 30, 90].map(h => `<button type="button" data-h="${h}" class="${S.kv.hari === h ? 'on' : ''}" onclick="kvHari(${h})">${h} hari</button>`).join('')}</div><button class="btn btn-g sm" type="button" onclick="kvMuat(true)">↻ Segarkan</button></div></div><div id="kvDiag" style="margin-bottom:12px"></div><div id="kvBody"><div class="skel" style="height:260px"></div></div>`;
  kvMuat(false); kvDiagnosa();
}
function kvHari(h) { S.kv.hari = h; S.kv.hal = 1; S.kv.data = null; $$('#kvSeg button').forEach(b => b.classList.toggle('on', +b.dataset.h === h)); H('#kvBody', '<div class="skel" style="height:260px"></div>'); kvMuat(false); }
async function kvMuat(paksa) {
  const seq = S.seq, h = S.kv.hari;
  try {
    const j = await api('statistikKunjungan', { hari: h });
    if (!masihDi('kunjungan', seq) || S.kv.hari !== h) return;
    if (!j.success) return H('#kvBody', `<div class="note bad">${esc(j.message)}</div>`);
    S.kv.data = j.data; if (paksa) toast('Data diperbarui', 'o'); kvIsi();
  } catch (e) { if (masihDi('kunjungan', seq)) H('#kvBody', `<div class="note bad">${esc(e.message)}</div>`); }
}
function kvBar(arr, tot) {
  if (!arr.length) return '<div class="mut sm">Belum ada data.</div>';
  const mx = Math.max(1, ...arr.map(x => x.n)), t = tot || arr.reduce((a, x) => a + x.n, 0) || 1;
  return arr.map(x => `<div class="mon-bar"><span title="${esc(x.k)}">${esc(x.k)}</span><div class="trk"><i style="width:${Math.max(3, x.n / mx * 100)}%"></i></div><span class="tnum right">${num(x.n)} <span class="mut">(${Math.round(x.n / t * 100)}%)</span></span></div>`).join('');
}
const kvNamaHal = h => h === '/' ? 'Beranda' : h === '/daftar' ? 'Formulir Pendaftaran' : h === '/status' ? 'Cek Status' : h.indexOf('/lot/') === 0 ? 'Detail Lot ' + h.slice(5) : h;
function kvIsi() {
  const d = S.kv.data; if (!d) return; const r = d.ringkas;
  const delta = (a, b) => { const x = a - b; return `<span style="color:${x >= 0 ? 'var(--ok)' : 'var(--bad)'};font-weight:700">${x >= 0 ? '▲' : '▼'} ${Math.abs(x)}</span> vs kemarin`; };
  const mx = Math.max(1, ...d.tren.map(x => x.tay)), langkah = Math.ceil(d.tren.length / 10);
  const pb = r.pengunjung ? Math.round(r.baru / r.pengunjung * 100) : 0;
  H('#kvBody', `<div class="grid g4" style="margin-bottom:14px">
    <div class="card kpi"><div class="t"><span class="live">Online sekarang</span></div><div class="n">${num(r.online)}</div><div class="sm mut">aktif dalam 5 menit terakhir</div></div>
    <div class="card kpi"><div class="t">Pengunjung unik</div><div class="n">${num(r.pengunjung)}</div><div class="sm mut">${pb}% baru · ${100 - pb}% kembali</div></div>
    <div class="card kpi"><div class="t">Tayangan halaman</div><div class="n">${num(r.tayangan)}</div><div class="sm">Hari ini ${num(r.hariIni.tay)} · ${delta(r.hariIni.tay, r.kemarin.tay)}</div></div>
    <div class="card kpi"><div class="t">Sesi kunjungan</div><div class="n">${num(r.sesi)}</div><div class="sm mut">rata-rata ${r.rataHalaman} halaman / sesi</div></div></div>
  <div class="card pad" style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>Tren ${d.hari} hari terakhir</b><span class="sm mut"><span style="color:var(--sky)">■</span> Tayangan &nbsp;<span style="color:var(--amber)">■</span> Pengunjung unik &nbsp;· Total sejak awal: <b class="tnum">${num(r.totalSemua)}</b> tayangan</span></div>
    <div class="mon-tr">${d.tren.map((x, i) => `<div title="${esc(x.tgl)}: ${x.tay} tayangan, ${x.peng} pengunjung"><span class="tnum" style="font-size:10px;color:var(--muted)">${x.tay || ''}</span><div style="display:flex;gap:1px;align-items:flex-end;width:100%;height:${Math.max(2, x.tay / mx * 120)}px"><i class="a" style="height:100%"></i><i class="b" style="height:${x.tay ? Math.max(3, x.peng / x.tay * 100) : 0}%"></i></div><small>${i % langkah === 0 ? esc(x.label) : ''}</small></div>`).join('')}</div></div>
  <div class="grid g3" style="margin-bottom:14px"><div class="card pad"><b>Halaman terpopuler</b><div style="margin-top:8px">${kvBar(d.halaman.map(x => ({ k: kvNamaHal(x.k), n: x.n })), r.tayangan)}</div></div>
    <div class="card pad"><b>Sumber kunjungan</b><div style="margin-top:8px">${kvBar(d.rujukan, r.tayangan)}</div></div>
    <div class="card pad"><b>Perangkat</b><div style="margin-top:8px">${kvBar(d.perangkat, r.tayangan)}</div></div>
    <div class="card pad"><b>Peramban</b><div style="margin-top:8px">${kvBar(d.peramban, r.tayangan)}</div></div>
    <div class="card pad"><b>Sistem operasi</b><div style="margin-top:8px">${kvBar(d.sistem, r.tayangan)}</div></div>
    <div class="card pad"><b>Zona waktu pengunjung</b> <span class="sm mut">(perkiraan wilayah)</span><div style="margin-top:8px">${kvBar(d.zona, r.tayangan)}</div></div></div>
  <div class="card pad" style="margin-bottom:14px"><b>Jam tersibuk</b> <span class="sm mut">(WIB, seluruh periode)</span><div class="mon-jam" style="margin-top:10px">${(() => { const m = Math.max(1, ...d.jam); return d.jam.map((n, i) => `<i title="Pukul ${i}.00 — ${n} tayangan" style="height:${Math.max(3, n / m * 100)}%"></i>`).join(''); })()}</div><div style="display:flex;justify-content:space-between" class="sm mut"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div></div>
  <div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:14px 16px;border-bottom:1px solid var(--border)"><div><b>Daftar Pengunjung</b> <span class="sm mut" id="kvInfo"></span></div><div class="sinput" style="flex:1 1 240px;max-width:320px"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">${ICO.search}</svg><input type="search" id="kvQ" placeholder="Cari sumber, perangkat, peramban…" value="${esc(S.kv.q)}" oninput="kvCari(this.value)" style="height:40px"></div></div>
    <div class="tblwrap" id="kvT"></div><div id="kvF" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 16px;border-top:1px solid var(--border)"></div></div>
  <p class="sm mut" style="margin-top:10px">Diperbarui ${tgl(d.diperbarui, 1)} (cache 2 menit). Apps Script tidak menerima alamat IP, sehingga lokasi hanya diperkirakan dari zona waktu browser. ID pengunjung adalah kode acak anonim per browser.${d.terpotong ? ' Statistik dihitung dari 30.000 kunjungan terakhir.' : ''} Data mentah lebih dari 90 hari diringkas otomatis ke sheet Kunjungan_Harian.</p>`);
  kvTabel();
}
function kvCari(v) { S.kv.q = String(v || '').toLowerCase().trim(); S.kv.hal = 1; kvTabel(); }
function kvHal(d) { S.kv.hal += d; kvTabel(); }
function kvTabel() {
  const d = S.kv.data; if (!d) return;
  const q = S.kv.q, rows = q ? d.sesi.filter(x => [x.rujukan, x.perangkat, x.peramban, x.sistem, x.zona, x.masuk, x.id].join(' ').toLowerCase().indexOf(q) >= 0) : d.sesi;
  const m = Math.max(1, Math.ceil(rows.length / KV_HAL)); S.kv.hal = Math.min(Math.max(1, S.kv.hal), m);
  const tampil = rows.slice((S.kv.hal - 1) * KV_HAL, S.kv.hal * KV_HAL), awal = (S.kv.hal - 1) * KV_HAL;
  H('#kvInfo', `· ${num(rows.length)} sesi terbaru`);
  H('#kvT', `<table class="t" style="min-width:860px"><thead><tr><th style="width:48px">No</th><th>Waktu terakhir</th><th>ID anonim</th><th>Perangkat</th><th>Peramban / OS</th><th>Zona waktu</th><th>Sumber</th><th class="right">Halaman</th><th>Status</th></tr></thead><tbody>${tampil.map((x, i) => `<tr><td class="tnum">${awal + i + 1}</td><td class="sm">${tgl(x.akhir, 1)}</td><td><code class="tnum">${esc(x.id)}</code></td><td>${esc(x.perangkat)}</td><td class="sm">${esc(x.peramban)} · ${esc(x.sistem)}</td><td class="sm">${esc(x.zona || '—')}</td><td class="sm">${esc(x.rujukan)}</td><td class="num" title="Masuk: ${esc(kvNamaHal(x.masuk))}">${x.n}</td><td><span class="badge ${x.baru ? 'b-ok' : 'b-info'}">${x.baru ? 'Baru' : 'Kembali'}</span></td></tr>`).join('') || '<tr><td colspan="9" class="mut" style="text-align:center;padding:26px">Belum ada kunjungan tercatat pada periode ini.</td></tr>'}</tbody></table>`);
  H('#kvF', `<span class="sm mut">Menampilkan ${rows.length ? awal + 1 : 0}–${Math.min(awal + KV_HAL, rows.length)} dari ${num(rows.length)}</span><div style="display:flex;gap:6px;align-items:center"><button type="button" class="btn btn-g sm" ${S.kv.hal <= 1 ? 'disabled' : ''} onclick="kvHal(-1)">Sebelumnya</button><span class="sm"><b>${S.kv.hal}</b> / ${m}</span><button type="button" class="btn btn-g sm" ${S.kv.hal >= m ? 'disabled' : ''} onclick="kvHal(1)">Berikutnya</button></div>`);
}


// ---------- Banner: backend Apps Script lebih lama dari yang dibutuhkan frontend ----------
function perbaruiBannerVersi() {
  const el = $('#verBanner'); if (!el) return;
  el.innerHTML = (S.beV && verCmp(S.beV, BE_MIN) < 0)
    ? `<div class="note bad" style="margin-bottom:14px"><b>Backend belum diperbarui.</b> Apps Script Anda masih versi <b>${esc(S.beV)}</b>, sedangkan tampilan ini memerlukan minimal <b>${esc(BE_MIN)}</b>. Fitur baru (mis. widget Statistik Pengunjung) belum akan berfungsi. Ganti berkas <code>Kode.gs</code> dan <code>Kunjungan.gs</code> (serta berkas lain yang berubah), lalu <b>Terapkan → Kelola deployment → ✏ → Versi baru</b>.</div>` : '';
}
async function kvDiagnosa() {
  const seq = S.seq;
  try {
    const j = await apiRaw('statistikPublik', {}, { noSession: true });
    if (!masihDi('kunjungan', seq)) return;
    H('#kvDiag', j.success
      ? `<div class="note ok sm"><b>Widget publik berfungsi.</b> Hari ini ${num(j.data.hariIni)} · Kemarin ${num(j.data.kemarin)} · Total ${num(j.data.total)} · Backend v${esc(S.beV || '?')}</div>`
      : `<div class="note bad sm"><b>Widget publik GAGAL:</b> ${esc(j.message || 'tidak diketahui')}. Backend v${esc(S.beV || '?')}. Pastikan <code>Kode.gs</code> &amp; <code>Kunjungan.gs</code> versi terbaru sudah ditempel dan deployment dibuat <b>Versi baru</b>.</div>`);
  } catch (e) { if (masihDi('kunjungan', seq)) H('#kvDiag', `<div class="note bad sm">Tidak dapat menghubungi backend: ${esc(e.message)}</div>`); }
}


// ============ Banner Hero (gambar latar landing page): CRUD ============
function heroMock(src, cap) {
  const h = (S.boot && S.boot.hero) || {}, p = (S.boot && S.boot.pengaturan) || {};
  return `<div class="hmock ${src ? 'has' : ''}">${src ? `<div class="hm-img" style="background-image:url('${esc(src)}')"></div>` : ''}<div class="hm-ov"></div><div class="hm-c"><span class="hm-tag">📣 ${esc(p.musim || 'Musim Panen')} · ${esc(p.sk_panitia || '')}</span><div class="hm-t">${esc(h.judul || 'Portal Resmi Lelang Kebun Manggis')}</div><div class="hm-s">${esc(String(h.subjudul || '').slice(0, 120))}</div><div class="hm-b"><span class="b1">${esc(h.cta_label || 'Lihat Katalog Lot')}</span><span class="b2">Cek Status Peserta</span></div></div>${cap ? `<span class="hm-cap">${esc(cap)}</span>` : ''}</div>`;
}
async function tabBanner() {
  const P = $('#panel'), seq = S.seq; if (!P) return;
  P.innerHTML = `<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start;margin-bottom:12px"><div><h1 style="font-size:24px;margin:0">Banner Hero (Gambar Latar)</h1><p class="sm mut" style="margin:4px 0 0;max-width:720px">Gambar latar area hero di landing page. Satu banner aktif = gambar tetap; lebih dari satu aktif = slider otomatis. Jika tidak ada banner aktif atau gambar gagal dimuat, hero memakai warna biru tua.</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn btn-g sm" href="${esc(location.href.split('#')[0])}#/" target="_blank" rel="noopener">↗ Lihat di Landing Page</a><button class="btn btn-p" type="button" onclick="dlgBanner()">+ Tambah Banner</button></div></div><div id="bnBody"><div class="skel" style="height:260px"></div></div>`;
  bnMuat(seq);
}
async function bnMuat(seq) {
  try {
    const j = await api('bannerDaftar');
    if (seq !== undefined && !masihDi('banner', seq)) return;
    if (!j.success) return H('#bnBody', `<div class="note bad">${esc(j.message)}</div>`);
    S.bn = j.data; bnIsi();
  } catch (e) { if (seq === undefined || masihDi('banner', seq)) H('#bnBody', `<div class="note bad">${esc(e.message)}</div>`); }
}
function bnIsi() {
  const d = S.bn; if (!d) return; const list = d.banner, aktif = list.filter(b => b.aktif);
  S.bnIdx = Math.min(S.bnIdx || 0, Math.max(0, aktif.length - 1));
  const pv = aktif[S.bnIdx];
  H('#bnBody', `<div class="grid g2" style="grid-template-columns:${innerWidth > 900 ? '1.5fr 1fr' : '1fr'};margin-bottom:16px">
    <div class="card pad"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px"><b>Pratinjau live (sama seperti di landing page)</b>${aktif.length > 1 ? `<span class="sm mut">Banner aktif ${S.bnIdx + 1}/${aktif.length} <button class="btn btn-g sm" type="button" onclick="bnPrev(-1)">‹</button> <button class="btn btn-g sm" type="button" onclick="bnPrev(1)">›</button></span>` : ''}</div>
      ${heroMock(pv ? thumb(pv.gambar_id, 1200) : '', pv ? pv.judul : '')}<div class="sm mut" style="margin-top:8px">${aktif.length ? (aktif.length > 1 ? `Slider: ${aktif.length} banner aktif, berganti tiap ${d.detik} detik.` : '1 banner aktif (gambar tetap).') : '<b style="color:var(--wait)">Tidak ada banner aktif</b>: hero memakai warna biru tua.'}</div></div>
    <div class="card pad"><b>Pengaturan slider</b>${isSA() ? `<div class="field" style="margin:10px 0"><label for="bnDetik">Pergantian tiap (detik, 3–30)</label><input id="bnDetik" type="number" min="3" max="30" value="${d.detik}"></div><button class="btn btn-s sm" type="button" onclick="bnSimpanDetik()">Simpan</button>` : `<p class="sm mut">Kecepatan: tiap ${d.detik} detik (diatur oleh Pejabat Lelang).</p>`}
      <p class="sm mut" style="margin-top:12px">Saran gambar: lanskap, minimal 1600×700 px. File dikecilkan otomatis di browser sebelum diunggah.</p></div></div>
    ${list.length ? `<div class="bn-grid">${list.map((b, i) => `<div class="bn-card ${b.aktif ? 'on' : ''}"><div class="bn-img"><img loading="lazy" src="${thumb(b.gambar_id, 640)}" alt="${esc(b.judul || 'Banner')}" onerror="this.style.visibility='hidden'"><span class="badge ${b.aktif ? 'b-ok' : 'b-wait'}">${b.aktif ? 'Aktif' : 'Nonaktif'}</span><span class="bn-no">#${i + 1}</span></div>
      <div class="bn-b"><b>${esc(b.judul || '(tanpa judul)')}</b><div class="sm mut">Diunggah ${esc(b.dibuat || '—')}</div>
      <div class="bn-act"><label class="sw"><input type="checkbox" ${b.aktif ? 'checked' : ''} onchange="bnToggle('${esc(b.id)}',this.checked)" aria-label="Aktifkan banner"> ${b.aktif ? 'Aktif' : 'Nonaktif'}</label><div class="bn-btns"><button type="button" class="btn btn-g sm" ${i === 0 ? 'disabled' : ''} onclick="bnGeser('${esc(b.id)}',-1)" aria-label="Naikkan urutan">▲</button><button type="button" class="btn btn-g sm" ${i === list.length - 1 ? 'disabled' : ''} onclick="bnGeser('${esc(b.id)}',1)" aria-label="Turunkan urutan">▼</button></div></div>
      <div class="bn-btns" style="margin-top:10px">${b.aktif && aktif.length === 1 ? '' : `<button type="button" class="btn btn-g sm" onclick="bnSolo('${esc(b.id)}')">Hanya ini yang aktif</button>`}<button type="button" class="btn btn-s sm" onclick="dlgBanner('${esc(b.id)}')">Ubah</button><button type="button" class="btn btn-d sm" onclick="dlgHapusBanner('${esc(b.id)}')">Hapus</button></div></div></div>`).join('')}</div>`
      : '<div class="card pad mut" style="text-align:center">Belum ada banner. Klik “+ Tambah Banner” untuk mengunggah gambar latar hero.</div>'}`);
}
function bnPrev(d) { const n = S.bn.banner.filter(b => b.aktif).length; S.bnIdx = (S.bnIdx + d + n) % n; bnIsi(); }
async function bnAksi(aksi, data, ok) {
  try { const j = await api(aksi, data); toast(j.message || (j.success ? 'Berhasil' : 'Gagal'), j.success ? 'o' : 'e'); if (j.success) { muatBoot(true); if (ok) ok(j); if (S.route === '/panitia' && S.tab === 'banner') bnMuat(); } else if (S.route === '/panitia' && S.tab === 'banner') bnMuat(); return j; }
  catch (e) { toast(e.message, 'e'); }
}
const bnToggle = (id, a) => bnAksi('bannerAktif', { id: id, aktif: a });
const bnSolo = id => bnAksi('bannerAktif', { id: id, solo: true });
const bnGeser = (id, d) => bnAksi('bannerUrut', { id: id, arah: d });
async function bnSimpanDetik() { const v = Math.min(30, Math.max(3, Number($n('#bnDetik').value) || 6)); const j = await api('simpanPengaturan', { banner_detik: v }); toast(j.success ? 'Kecepatan slider disimpan.' : j.message, j.success ? 'o' : 'e'); if (j.success) { muatBoot(true); bnMuat(); } }

function dlgBanner(id) {
  const b = ((S.bn && S.bn.banner) || []).find(x => x.id === id) || { aktif: true };
  upInit(b.gambar_id ? [b.gambar_id] : [], false, 'banner');
  S.bnAsli = b.gambar_id || '';
  if (S.up.items[0]) S.up.items[0].src = thumb(b.gambar_id, 1200);
  S.upCb = bnPrevDlg;
  modal(`<div class="mh"><h3>${id ? 'Ubah' : 'Tambah'} Banner Hero</h3><button class="iconbtn" onclick="tutupModal()" aria-label="Tutup">✕</button></div>
  <div class="field"><label for="bn_judul">Judul / keterangan banner (opsional)</label><input id="bn_judul" maxlength="150" value="${esc(b.judul || '')}" placeholder="mis. Panen manggis Blok Sukatani" oninput="bnPrevDlg()"></div>
  <label style="display:flex;gap:8px;align-items:center;font-weight:600;font-size:13px;margin:12px 0"><input type="checkbox" id="bn_aktif" style="width:18px;height:18px" ${b.aktif ? 'checked' : ''}> Aktifkan banner ini di landing page</label>
  <div class="field"><label>Gambar banner ${id ? '(unggah gambar baru untuk mengganti)' : '*'}</label>${upHTML()}</div>
  <div style="margin-top:14px"><b class="sm">Pratinjau live</b><div id="bnPrevDlg" style="margin-top:6px"></div></div>
  <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px"><button class="btn btn-g" onclick="tutupModal()">Batal</button><button class="btn btn-s" id="bBn" onclick="simpanBanner('${esc(id || '')}')">Simpan Banner</button></div>`, true);
  upRender(); bnPrevDlg();
}
function bnPrevDlg() { const it = S.up.items[0]; H('#bnPrevDlg', heroMock(it ? it.src : '', $n('#bn_judul').value)); }
async function simpanBanner(id) {
  if (!upSiap()) return;
  const gid = S.up.items[0] ? S.up.items[0].id : '';
  if (!id && !gid) return toast('Unggah gambar banner terlebih dahulu.', 'e');
  const b = $('#bBn'); btnBusy(b, true, 'Menyimpan…');
  try {
    const j = await api('bannerSimpan', { id: id, judul: $n('#bn_judul').value, aktif: $n('#bn_aktif').checked, gambar_id: gid });
    if (!j.success) return toast(j.message, 'e');
    S.upCb = null; tutupModal(); toast(j.message, 'o'); muatBoot(true); if (S.route === '/panitia' && S.tab === 'banner') bnMuat();
  } catch (e) { toast(e.message, 'e'); } finally { btnBusy(b, false); }
}
function dlgHapusBanner(id) {
  const list = S.bn.banner, b = list.find(x => x.id === id); if (!b) return;
  const lain = list.filter(x => x.aktif && x.id !== id).length;
  const peringatan = b.aktif ? (lain ? `Banner ini <b>sedang aktif</b>. Setelah dihapus, landing page memakai ${lain} banner aktif lainnya.` : 'Banner ini adalah <b>satu-satunya yang aktif</b>. Setelah dihapus, hero memakai warna biru tua sampai ada banner aktif baru.') : '';
  modal(`<div class="mh"><h3>Hapus banner?</h3><button class="iconbtn" onclick="tutupModal()" aria-label="Tutup">✕</button></div>
  <div style="display:flex;gap:12px;align-items:center"><img src="${thumb(b.gambar_id, 300)}" alt="" style="width:120px;aspect-ratio:16/8;object-fit:cover;border-radius:8px;background:var(--subtle)" onerror="this.style.visibility='hidden'"><div><b>${esc(b.judul || '(tanpa judul)')}</b><div class="sm mut">Diunggah ${esc(b.dibuat || '—')}</div></div></div>
  ${peringatan ? `<div class="note warn" style="margin-top:12px">${peringatan}</div>` : ''}<p class="sm mut" style="margin-top:12px">Data banner dan <b>file gambarnya di Google Drive</b> akan dihapus. Tindakan ini tidak dapat dibatalkan.</p>
  <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn btn-g" onclick="tutupModal()">Batal</button><button class="btn btn-d" id="bHapusBn" onclick="hapusBanner('${esc(id)}')">Ya, Hapus</button></div>`);
}
async function hapusBanner(id) {
  const b = $('#bHapusBn'); btnBusy(b, true, 'Menghapus…');
  try { const j = await api('bannerHapus', { id: id }); toast(j.message, j.success ? 'o' : 'e'); tutupModal(); muatBoot(true); if (S.route === '/panitia' && S.tab === 'banner') bnMuat(); }
  catch (e) { toast(e.message, 'e'); btnBusy(b, false); }
}
