/* LelangPro — modul konten portal, uploader foto, lot, pengaturan (dasbor internal) */
'use strict';

const TAB_DEF = {
  ringkas: ['📊', 'Ringkasan Sesi'], peserta: ['🧾', 'Verifikasi Peserta'], lot: ['🌳', 'Manajemen Lot Kebun'], log: ['🔔', 'Log Notifikasi'],
  berita: ['📰', 'Berita & Pengumuman'], jadwal: ['📅', 'Tahapan & Jadwal'], tata: ['📜', 'Tata Tertib'], galeri: ['📸', 'Galeri Kegiatan'], hero: ['🖼', 'Banner Beranda'],
  profil: ['🏛', 'Profil Lembaga'], kontak: ['📍', 'Kontak & Alamat'], form: ['📝', 'Kolom Formulir'], template: ['✉️', 'Template Notifikasi'],
  sistem: ['⚙️', 'Gelombang & Pengaturan'], pengguna: ['👥', 'Pengguna & Peran']
};
function tabsUntuk() {
  const g = [['KONSOL PANITIA', ['ringkas', 'peserta', 'lot', 'log']], ['KONTEN PORTAL', isSA() ? ['berita', 'jadwal', 'tata', 'galeri', 'hero', 'profil', 'kontak'] : ['berita', 'jadwal', 'tata', 'galeri']]];
  if (isSA()) g.push(['PENGATURAN', ['form', 'template', 'sistem', 'pengguna']]);
  return g;
}

function renderPanitia() {
  if (!S.sesi) return renderLogin();
  $('#view').innerHTML = `<div class="app"><aside class="side">${tabsUntuk().map(g => `<div class="grp">${g[0]}</div>` + g[1].map(k => `<a data-t="${k}" class="${S.tab === k ? 'on' : ''}" onclick="gantiTab('${k}')">${TAB_DEF[k][0]} ${TAB_DEF[k][1]}</a>`).join('')).join('')}
  <div class="grp">AKUN</div><div class="sm" style="padding:6px 12px;color:#94a3b8">${esc(S.sesi.nama || S.sesi.email)}<br><b style="color:#fff">${isSA() ? 'Pejabat Lelang / Superadmin' : 'Panitia / Verifikator'}</b></div><a onclick="keluar()">↩ Keluar</a></aside>
  <section class="main" id="panel"></section></div>`;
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
    ({ ringkas: tabRingkas, peserta: tabPeserta, lot: tabLot, log: tabLog, sistem: tabSistem, pengguna: tabPengguna })[t]();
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
function upInit(ids, multi, tipe) { S.up = { items: (ids || []).filter(Boolean).map(id => ({ id: id, src: thumb(id, 360) })), multi: !!multi, tipe: tipe, busy: 0 }; }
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
  hero: { judul: 'Banner Beranda (Hero)', info: 'Judul besar dan tombol di bagian paling atas beranda. Yang aktif dengan nomor urut terkecil dipakai.',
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
  <div class="card pad"><h3>Identitas & Aturan Lelang</h3><div class="fgrid c2">${f('pL', 'Nama lembaga', p.nama_lembaga)}${f('pS', 'No. SK panitia', p.sk_panitia)}${f('pM', 'Label musim panen', p.musim)}${f('pH', 'Harga acuan manggis (Rp/Kg)', p.harga_acuan_kg, 'number')}${f('pC', 'Cara penawaran', p.cara_penawaran || 'OPEN BIDDING')}</div><button class="btn btn-s" style="margin-top:10px" onclick="simpanPeng()">Simpan</button></div>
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
    const j = await api('simpanPengaturan', { nama_lembaga: $n('#pL').value, sk_panitia: $n('#pS').value, musim: $n('#pM').value, harga_acuan_kg: $n('#pH').value, cara_penawaran: $n('#pC').value });
    toast(j.message, j.success ? 'o' : 'e'); if (j.success) muatBoot(true);
  } catch (e) { toast(e.message, 'e'); }
}
