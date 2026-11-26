/* LelangPro — dasbor internal (Panitia / Pejabat Lelang) */
'use strict';
let _poll = null, _lastAct = Date.now();
['click', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, () => { _lastAct = Date.now(); }, { passive: true }));
function stopPoll() { if (_poll) { clearTimeout(_poll); _poll = null; } }
function startPoll() {
  stopPoll();
  const tick = async () => {
    const diam = Date.now() - _lastAct > 120000;                 // 15–30 dtk aktif → 60 dtk saat diam
    if (document.visibilityState === 'visible' && S.sesi && S.route === '/panitia' && (S.tab === 'ringkas' || S.tab === 'peserta')) { try { await muatDash(true); } catch (e) { /* abaikan */ } }
    _poll = setTimeout(tick, diam ? 60000 : 30000);
  };
  _poll = setTimeout(tick, 30000);
}
const isSA = () => S.sesi && S.sesi.role === 'superadmin';

// ---------- Login ----------
function renderPanitia() {
  if (!S.sesi) return renderLogin();
  const t = [['ringkas', '📊', 'Ringkasan Sesi'], ['peserta', '🧾', 'Verifikasi Peserta'], ['lot', '🌳', 'Manajemen Lot Kebun'], ['log', '🔔', 'Log Notifikasi']];
  if (isSA()) t.push(['sistem', '⚙️', 'Gelombang & Pengaturan'], ['pengguna', '👥', 'Pengguna & Peran']);
  $('#view').innerHTML = `<div class="app"><aside class="side"><div class="grp">KONSOL PANITIA</div>${t.map(x => `<a data-t="${x[0]}" class="${S.tab === x[0] ? 'on' : ''}" onclick="gantiTab('${x[0]}')">${x[1]} ${x[2]}</a>`).join('')}<div class="grp">AKUN</div>
  <div class="sm" style="padding:6px 12px;color:#94a3b8">${esc(S.sesi.nama || S.sesi.email)}<br><b style="color:#fff">${isSA() ? 'Pejabat Lelang / Superadmin' : 'Panitia / Verifikator'}</b></div><a onclick="keluar()">↩ Keluar</a></aside>
  <section class="main" id="panel"><div class="skel" style="height:240px"></div></section></div>`;
  gantiTab(S.tab, true); startPoll();
}

function renderLogin() {
  const cid = S.boot && S.boot.pengaturan && S.boot.pengaturan.google_client_id;
  $('#view').innerHTML = `<div class="wrap"><div class="card pad login"><div class="eyebrow">Akses internal</div><h2 style="margin:4px 0 6px">Masuk Portal Panitia</h2><p class="sm mut">Khusus Panitia / Verifikator dan Pejabat Lelang yang akunnya terdaftar.</p>
  ${cid ? '<div id="gBtn" style="min-height:44px;display:flex;justify-content:center;margin:12px 0"></div>' : '<div class="note warn sm" style="margin:12px 0">Login Google belum dikonfigurasi (GOOGLE_CLIENT_ID). Gunakan akses darurat.</div>'}
  <div class="divider">atau akses darurat</div>
  <form onsubmit="loginDarurat(event)"><div class="field"><label>Nama pengguna</label><input name="u" autocomplete="username" required></div><div class="field" style="margin-top:10px"><label>Kata sandi</label><input name="p" type="password" autocomplete="current-password" required></div><button class="btn btn-s" id="btnLg" style="width:100%;margin-top:14px">Masuk</button></form></div></div>`;
  if (cid) muatGIS(cid);
}
function muatGIS(cid) {
  const init = () => { try { google.accounts.id.initialize({ client_id: cid, callback: r => loginGoogle(r.credential) }); google.accounts.id.renderButton($('#gBtn'), { theme: 'outline', size: 'large', text: 'signin_with', width: 320 }); } catch (e) { /* GIS gagal */ } };
  if (window.google && google.accounts) return init();
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = init; document.head.appendChild(s);
}
function setSesi(d) { S.sesi = { session: d.session, email: d.email, nama: d.nama, role: d.role, exp: d.exp }; ss.set('lp_sesi', JSON.stringify(S.sesi)); S.tab = 'ringkas'; S.dash = null; toast('Selamat datang, ' + d.nama, 'o'); render(); }
async function loginGoogle(cred) { try { const j = await api('loginGoogle', { credential: cred }, { noSession: true }); if (!j.success) return toast(j.message, 'e'); setSesi(j.data); } catch (e) { toast(e.message, 'e'); } }
async function loginDarurat(e) {
  e.preventDefault(); const f = e.target, b = $('#btnLg'); btnBusy(b, true, 'Memeriksa…');
  try { const j = await api('loginDarurat', { user: f.u.value, pass: f.p.value }, { noSession: true }); if (!j.success) return toast(j.message, 'e'); setSesi(j.data); } catch (x) { toast(x.message, 'e'); } finally { btnBusy(b, false); }
}

// ---------- Tab & data (batch 1 eksekusi server) ----------
function gantiTab(t, awal) {
  S.tab = t; $$('.side a[data-t]').forEach(a => a.classList.toggle('on', a.dataset.t === t));
  if (!awal) window.scrollTo(0, 0);
  ({ ringkas: tabRingkas, peserta: tabPeserta, lot: tabLot, log: tabLog, sistem: tabSistem, pengguna: tabPengguna })[t]();
}
async function muatDash(diam) {
  const ses = S.sesi.session, q = S.pq || { hal: 1, per: 10 };
  const j = await api('batch', null, { calls: [{ action: 'dasbor', session: ses }, { action: 'daftarPesertaAdmin', data: q, session: ses }] });
  if (!j.success) throw new Error(j.message);
  const [a, b] = j.data;
  if (a.code === 'SESI' || b.code === 'SESI') { keluar(true); return; }
  if (a.success) S.dash = a.data; if (b.success) S.pes = b.data;
  if (diam) { if (S.tab === 'ringkas') tabRingkas(true); else if (S.tab === 'peserta') isiTabelPeserta(); }
}

function tabRingkas(tanpaLoading) {
  const P = $('#panel'); if (!P) return;
  if (!S.dash) { if (!tanpaLoading) P.innerHTML = '<div class="skel" style="height:300px"></div>'; muatDash(false).then(() => { if (S.tab === 'ringkas') tabRingkas(true); }).catch(e => toast(e.message, 'e')); return; }
  const d = S.dash, k = d.komposisi, tot = Math.max(1, k.Terverifikasi + k.Menunggu + k.Pemenang + k.TMS), maks = Math.max(1, ...d.tren.map(x => x.n));
  const c = [['#16a34a', 'Terverifikasi', k.Terverifikasi], ['#d97706', 'Menunggu Review', k.Menunggu], ['#2563eb', 'Ditetapkan Menang', k.Pemenang], ['#dc2626', 'TMS / Tidak Lolos', k.TMS]];
  let a = 0; const conic = c.map(x => { const s = a, e = a + x[2] / tot * 100; a = e; return `${x[0]} ${s}% ${e}%`; }).join(',');
  P.innerHTML = `<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start"><div><div class="eyebrow">Console panitia & pejabat lelang</div><h1 style="font-size:26px;margin:2px 0">Dasbor Operasional Lelang Kebun Manggis</h1><p class="sm mut">Sinkronisasi otomatis tiap 30 detik saat tab aktif.</p></div>
  ${isSA() ? '<button class="btn btn-ok" id="btnXls" onclick="unduhXlsx(this)">⬇ Unduh Laporan Excel (.xlsx)</button>' : ''}</div>
  <div class="grid g4" style="margin:16px 0">${[['Total Peserta Terdaftar', d.total], ['Menunggu Verifikasi', d.menunggu], ['Terverifikasi Lapangan', d.terverifikasi], ['Ditetapkan Pemenang', d.pemenang]].map(x => `<div class="card kpi"><div class="t">${x[0]}</div><div class="n">${num(x[1])}</div></div>`).join('')}</div>
  <div class="grid g2" style="grid-template-columns:${innerWidth > 900 ? '1.4fr 1fr' : '1fr'}"><div class="card pad"><b>Tren Pendaftaran Harian (7 hari)</b><div class="bars">${d.tren.map(x => `<div><span class="tnum">${x.n}</span><i style="height:${Math.max(3, x.n / maks * 100)}%"></i>${esc(x.hari)}</div>`).join('')}</div></div>
  <div class="card pad"><b>Komposisi Status Peserta</b><div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-top:12px"><div class="donut" style="background:conic-gradient(${conic})"><span><div>${d.total}<small>TOTAL</small></div></span></div><div class="legend">${c.map(x => `<div><i style="background:${x[0]}"></i>${x[1]} <b class="tnum">${x[2]}</b></div>`).join('')}</div></div></div></div>`;
}

// ---------- Peserta ----------
function tabPeserta() {
  const P = $('#panel'); S.pq = S.pq || { hal: 1, per: 10, q: '', status_verifikasi: '', status_penetapan: '', lot: '' };
  const lots = (S.boot && S.boot.katalog || []).map(l => l.kode_lot);
  P.innerHTML = `<h1 style="font-size:24px;margin:0 0 12px">Daftar Peserta Lelang & Verifikasi Panitia</h1><div class="card pad" style="margin-bottom:12px"><div class="grid g4"><input placeholder="Cari token, nama, atau no. HP…" value="${esc(S.pq.q)}" oninput="cariPeserta('q',this.value)">
  <select onchange="cariPeserta('status_verifikasi',this.value)"><option value="">Status Verifikasi: Semua</option>${STATUS_V.map(x => `<option ${S.pq.status_verifikasi === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
  <select onchange="cariPeserta('status_penetapan',this.value)"><option value="">Status Penetapan: Semua</option>${['Menunggu', 'Pemenang', 'Cadangan', 'Gugur'].map(x => `<option ${S.pq.status_penetapan === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
  <select onchange="cariPeserta('lot',this.value)"><option value="">Semua Lot</option>${lots.map(x => `<option ${S.pq.lot === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div></div>
  <div class="card"><div class="tblwrap" id="tblP"></div><div id="pagP" style="display:flex;justify-content:space-between;align-items:center;padding:12px;flex-wrap:wrap;gap:8px"></div></div>`;
  if (S.pes) isiTabelPeserta(); else muatPeserta();
}
const STATUS_V = ['Baru', 'Terverifikasi', 'Perlu Perbaikan', 'Tidak Memenuhi Syarat'];
let _tq = null;
function cariPeserta(k, v) { S.pq[k] = v; S.pq.hal = 1; clearTimeout(_tq); _tq = setTimeout(muatPeserta, k === 'q' ? 300 : 0); }
async function muatPeserta() {
  try { const j = await api('daftarPesertaAdmin', S.pq); if (j.success) { S.pes = j.data; isiTabelPeserta(); } else toast(j.message, 'e'); } catch (e) { toast(e.message, 'e'); }
}
function isiTabelPeserta() {
  const T = $('#tblP'); if (!T || !S.pes) return; const d = S.pes;
  T.innerHTML = `<table class="t"><thead><tr><th>Token & Tgl</th><th>Peserta & Kontak</th><th>Lot Target</th><th class="right">Estimasi Tawaran</th><th>Verifikasi</th><th>Penetapan</th><th>Tindakan</th></tr></thead><tbody>${d.rows.map(r => `<tr>
  <td><b class="tnum sm">${esc(r.token)}</b><div class="sm mut">${tgl(r.tanggal_daftar, 1)}</div></td><td><b>${esc(r.nama)}</b><div class="sm" style="color:var(--ok)">${esc(r.no_wa)}</div><div class="sm mut">${esc(r.email)}</div></td>
  <td><b class="sm" style="color:var(--sky)">${r.lot.map(esc).join(', ')}</b><div class="sm mut">${esc(r.lot_nama)}</div></td><td class="num">${rp(r.nilai_penawaran)}<div class="sm mut" style="font-weight:400">Jaminan: ${rp(r.jaminan)}</div></td>
  <td>${badgeVerif(r.status_verifikasi)}</td><td>${badgeTetap(r.status_penetapan)}</td>
  <td style="white-space:nowrap"><button class="btn btn-g sm" onclick="dlgVerif('${r.id}')">Verifikasi</button> ${isSA() ? `<button class="btn btn-s sm" onclick="dlgTetap('${r.id}')">Tetapkan</button>` : ''} ${r.status_penetapan === 'Pemenang' ? `<button class="btn btn-p sm" onclick="dlgBAL('${r.id}')">Berita Acara</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="7" class="mut" style="text-align:center;padding:24px">Tidak ada data.</td></tr>'}</tbody></table>`;
  const m = Math.max(1, Math.ceil(d.total / d.per));
  $('#pagP').innerHTML = `<span class="sm mut">Menampilkan ${d.rows.length} dari ${d.total} berkas</span><div style="display:flex;gap:6px"><button class="btn btn-g sm" ${d.hal <= 1 ? 'disabled' : ''} onclick="S.pq.hal--;muatPeserta()">Sebelumnya</button><span class="btn sm" style="background:var(--navy);color:#fff">${d.hal}/${m}</span><button class="btn btn-g sm" ${d.hal >= m ? 'disabled' : ''} onclick="S.pq.hal++;muatPeserta()">Berikutnya</button></div>`;
}
const cariRow = id => (S.pes && S.pes.rows.find(r => r.id === id)) || {};

function dlgVerif(id) {
  const r = cariRow(id);
  modal(`<div class="mh"><div><h3>Verifikasi Peserta</h3><div class="sm mut">${esc(r.token)} · ${esc(r.nama)}</div></div><button class="iconbtn" onclick="tutupModal()">✕</button></div>
  <div class="field"><label>Status verifikasi</label><select id="vS">${STATUS_V.map(x => `<option ${r.status_verifikasi === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
  <div class="field" style="margin-top:10px"><label>Catatan untuk peserta</label><textarea id="vC" maxlength="500">${esc(r.catatan || '')}</textarea></div>
  <label style="display:flex;gap:8px;margin-top:10px;font-size:13px"><input type="checkbox" id="vN" checked style="width:18px;height:18px"> Kirim notifikasi WhatsApp & Email</label>
  <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn btn-g" onclick="tutupModal()">Batal</button><button class="btn btn-s" id="bV" onclick="simpanVerif('${id}')">Simpan</button></div>`);
}
async function simpanVerif(id) {
  const b = $('#bV'); btnBusy(b, true, 'Menyimpan…');
  try { const j = await api('ubahVerifikasi', { id: id, status: $('#vS').value, catatan: $('#vC').value, notifikasi: $('#vN').checked }); if (!j.success) return toast(j.message, 'e'); tutupModal(); toast(j.message, 'o'); await muatDash(true); await muatPeserta(); } catch (e) { toast(e.message, 'e'); } finally { btnBusy(b, false); }
}
function dlgTetap(id) {
  const r = cariRow(id), op = [['Pemenang', 'Ditetapkan Pemenang Utama', 'Hak garap kebun manggis penuh'], ['Cadangan', 'Pemenang Cadangan', 'Menggantikan bila pemenang wanprestasi'], ['Menunggu', 'Menunggu', 'Belum ditetapkan'], ['Gugur', 'Gugurkan / Diskualifikasi', 'Hak penetapan dibatalkan']];
  modal(`<div class="mh"><div><span class="badge b-info">HAK AKSES KHUSUS: PEJABAT LELANG</span><h3 style="margin-top:6px">Penetapan Status Akhir</h3><div class="sm mut">${esc(r.token)} · ${esc(r.nama)} · ${r.lot ? r.lot.map(esc).join(', ') : ''}</div></div><button class="iconbtn" onclick="tutupModal()">✕</button></div>
  <div class="note ok sm" style="margin-bottom:10px">Penawaran: <b class="tnum">${rp(r.nilai_penawaran)}</b> · Nilai limit: ${rp(r.nilai_limit)} · Verifikasi: ${esc(r.status_verifikasi)}</div>
  <div class="radios" id="tRad">${op.map(o => `<label class="${r.status_penetapan === o[0] ? 'on' : ''}"><input type="radio" name="tS" value="${o[0]}" ${r.status_penetapan === o[0] ? 'checked' : ''} onchange="$$('#tRad label').forEach(l=>l.classList.remove('on'));this.closest('label').classList.add('on')"><span><b class="sm">${o[1]}</b><br><span class="sm mut">${o[2]}</span></span></label>`).join('')}</div>
  <div class="field" style="margin-top:12px"><label>Catatan resmi keputusan Pejabat Lelang</label><textarea id="tC" maxlength="500"></textarea></div>
  <label style="display:flex;gap:8px;margin-top:10px;font-size:13px"><input type="checkbox" id="tN" checked style="width:18px;height:18px"> Kirim hasil penetapan via WhatsApp & Email, dan kunci lot menjadi “Terlelang”</label>
  <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px"><button class="btn btn-g" onclick="tutupModal()">Batal</button><button class="btn btn-s" id="bT" onclick="simpanTetap('${id}')">Sahkan & Tetapkan</button></div>`);
}
async function simpanTetap(id) {
  const v = ($('input[name=tS]:checked') || {}).value; if (!v) return toast('Pilih status penetapan.', 'e');
  if (!confirm('Simpan penetapan "' + v + '"? Tindakan ini dicatat di Audit Log.')) return;
  const b = $('#bT'); btnBusy(b, true, 'Menyimpan…');
  try { const j = await api('tetapkanPemenang', { id: id, status: v, catatan: $('#tC').value, notifikasi: $('#tN').checked, kunciLot: $('#tN').checked }); if (!j.success) return toast(j.message, 'e'); tutupModal(); toast(j.message, 'o'); muatBoot(true); await muatDash(true); await muatPeserta(); } catch (e) { toast(e.message, 'e'); } finally { btnBusy(b, false); }
}
async function dlgBAL(id) {
  try {
    const j = await api('beritaAcara', { id: id }); if (!j.success) return toast(j.message, 'e'); const d = j.data, w = d.pemenang;
    modal(`<div class="mh no-print"><h3>Salinan Berita Acara Lelang</h3><div style="display:flex;gap:6px"><button class="btn btn-s sm" onclick="window.print()">🖨 Cetak / Simpan PDF</button><button class="iconbtn" onclick="tutupModal()">✕</button></div></div>
    <div class="bal"><div style="text-align:center"><div style="font-size:12px;letter-spacing:1px">PEMERINTAH KABUPATEN TASIKMALAYA · KECAMATAN PUSPAHIANG</div><h2 style="margin:4px 0">${esc(d.lembaga)}</h2></div><hr>
    <h3 style="text-align:center;margin:10px 0 0">BERITA ACARA PENETAPAN PEMENANG LELANG</h3><div style="text-align:center;margin-bottom:10px">Nomor: <b>${esc(d.nomor)}</b><br><i style="font-size:12px">Berdasarkan ${esc(d.sk)}</i></div>
    <p>Pada ${esc(d.tanggal)}, bertempat di Sekretariat Tim Pelaksana Lelang Puspahiang, telah ditetapkan pemenang lelang hak garap panen komoditas manggis rakyat sebagai berikut:</p>
    <table><tr><th>Kode Lot</th><th>Nama Kebun</th><th>Lokasi</th><th>Nilai Limit</th></tr>${d.lot.map(l => `<tr><td>${esc(l.kode_lot)}</td><td>${esc(l.nama_kebun)}</td><td>${esc(l.lokasi_blok)}</td><td style="text-align:right">${rp(l.nilai_limit)}</td></tr>`).join('')}</table>
    <p><b>Pemenang Utama:</b> ${esc(w.nama)} (Token ${esc(w.token)})<br><b>Nilai penawaran disahkan:</b> ${rp(w.nilai)}<br><b>Uang jaminan (20%):</b> ${rp(w.jaminan)} · <b>Sisa pelunasan:</b> ${rp(w.sisa)}</p>
    <p><b>Pemenang Cadangan:</b> ${d.cadangan.length ? d.cadangan.map(c => esc(c.nama) + ' (' + esc(c.token) + ', ' + rp(c.nilai) + ')').join('; ') : '—'}</p>
    <p style="font-size:12px">Pemenang wajib memanen dengan peralatan standar hortikultura tanpa merusak pohon. Panitia berhak melakukan inspeksi berkala selama masa panen.</p></div>`, true);
  } catch (e) { toast(e.message, 'e'); }
}
async function unduhXlsx(b) { btnBusy(b, true, 'Menyusun Excel…'); try { const j = await api('ekspor', {}); if (!j.success) return toast(j.message, 'e'); simpanBase64(j.data.nama, j.data.mime, j.data.base64); toast('Laporan diunduh', 'o'); } catch (e) { toast(e.message, 'e'); } finally { btnBusy(b, false); } }

// ---------- Lot ----------
function tabLot() {
  const arr = (S.boot && S.boot.katalog) || [];
  $('#panel').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px"><h1 style="font-size:24px;margin:0">Manajemen Lot Kebun</h1>${isSA() ? '<button class="btn btn-p" onclick="dlgLot()">+ Tambah Lot</button>' : '<span class="badge b-wait">Hanya Pejabat Lelang yang dapat mengubah katalog</span>'}</div>
  <div class="card"><div class="tblwrap"><table class="t"><thead><tr><th>Kode</th><th>Nama Kebun</th><th>Blok</th><th class="right">Pohon</th><th class="right">Nilai Limit</th><th>Status</th><th></th></tr></thead><tbody>${arr.map(l => `<tr><td><b>${esc(l.kode_lot)}</b></td><td>${esc(l.nama_kebun)}</td><td>${esc(l.lokasi_blok)}</td><td class="num">${num(l.jumlah_pohon)}</td><td class="num">${rp(l.nilai_limit)}</td><td>${badgeLot(l.status_lot)}</td><td>${isSA() ? `<button class="btn btn-g sm" onclick="dlgLot('${esc(l.id)}')">Ubah</button> <button class="btn btn-d sm" onclick="hapusLot('${esc(l.id)}')">Hapus</button>` : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
}
function dlgLot(id) {
  const l = (S.boot.katalog || []).find(x => x.id === id) || { status_lot: 'Tersedia' }, f = (k, lbl, t) => `<div class="field"><label>${lbl}</label><input id="l_${k}" type="${t || 'text'}" value="${esc(l[k] || '')}"></div>`;
  modal(`<div class="mh"><h3>${id ? 'Ubah' : 'Tambah'} Lot Kebun</h3><button class="iconbtn" onclick="tutupModal()">✕</button></div><div class="fgrid c2">${f('kode_lot', 'Kode Lot')}${f('nama_kebun', 'Nama Kebun')}${f('lokasi_blok', 'Lokasi (Desa · Blok)')}${f('luas_area', 'Luas (Ha)', 'number')}${f('jumlah_pohon', 'Jumlah Pohon', 'number')}${f('estimasi_panen_kg', 'Estimasi Panen (Kg)', 'number')}${f('nilai_limit', 'Nilai Limit (Rp)', 'number')}${f('masa_kelola', 'Masa Kelola')}${f('gambar_id', 'ID File Foto Google Drive')}<div class="field"><label>Status</label><select id="l_status_lot">${['Tersedia', 'Proses Penetapan', 'Terlelang'].map(x => `<option ${l.status_lot === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div></div><div class="field" style="margin-top:10px"><label>Deskripsi</label><textarea id="l_deskripsi">${esc(l.deskripsi || '')}</textarea></div>
  <div style="text-align:right;margin-top:14px"><button class="btn btn-s" id="bL" onclick="simpanLot('${esc(id || '')}')">Simpan</button></div>`);
}
async function simpanLot(id) {
  const d = { id: id }; ['kode_lot', 'nama_kebun', 'lokasi_blok', 'luas_area', 'jumlah_pohon', 'estimasi_panen_kg', 'nilai_limit', 'masa_kelola', 'gambar_id', 'status_lot', 'deskripsi'].forEach(k => { d[k] = $('#l_' + k).value; });
  const b = $('#bL'); btnBusy(b, true);
  try { const j = await api('simpanLot', d); if (!j.success) return toast(j.message, 'e'); tutupModal(); toast(j.message, 'o'); await muatBoot(true); tabLot(); } catch (e) { toast(e.message, 'e'); } finally { btnBusy(b, false); }
}
async function hapusLot(id) { if (!confirm('Hapus lot ini secara permanen?')) return; try { const j = await api('hapusLot', { id: id }); if (!j.success) return toast(j.message, 'e'); toast(j.message, 'o'); await muatBoot(true); tabLot(); } catch (e) { toast(e.message, 'e'); } }

// ---------- Log, Sistem, Pengguna ----------
async function tabLog() {
  $('#panel').innerHTML = '<h1 style="font-size:24px;margin:0 0 12px">Log Pengiriman Notifikasi</h1><div class="card"><div class="tblwrap" id="tblL"><div class="skel" style="height:160px"></div></div></div>';
  try { const j = await api('logNotifikasi'); if (!j.success) return toast(j.message, 'e'); $('#tblL').innerHTML = `<table class="t"><thead><tr><th>Waktu</th><th>Kanal</th><th>Status</th><th>Percobaan</th><th>Galat</th></tr></thead><tbody>${j.data.map(r => `<tr><td>${tgl(r.waktu, 1)}</td><td>${esc(r.kanal)}</td><td><span class="badge ${r.status === 'TERKIRIM' ? 'b-ok' : r.status === 'GAGAL' ? 'b-bad' : 'b-wait'}">${esc(r.status)}</span></td><td>${esc(r.percobaan_ke)}</td><td class="sm mut">${esc(r.pesan_error)}</td></tr>`).join('') || '<tr><td colspan="5" class="mut">Belum ada log.</td></tr>'}</tbody></table>`; } catch (e) { toast(e.message, 'e'); }
}
async function tabSistem() {
  const p = (S.boot && S.boot.pengaturan) || {};
  $('#panel').innerHTML = `<h1 style="font-size:24px;margin:0 0 12px">Gelombang & Pengaturan Sistem</h1><div class="grid g2">
  <div class="card pad"><h3>Gelombang Pendaftaran</h3><p class="sm mut">Status saat ini: <b>${S.boot.gelombang ? 'DIBUKA — ' + esc(S.boot.gelombang.nama) : 'DITUTUP'}</b></p><div class="field"><label>Nama gelombang</label><input id="gN" value="${esc(S.boot.gelombang ? S.boot.gelombang.nama : 'Gelombang Utama')}"></div><div class="fgrid c2" style="margin-top:8px"><div class="field"><label>Buka</label><input id="gB" type="date"></div><div class="field"><label>Tutup</label><input id="gT" type="date"></div></div><div class="field" style="margin-top:8px"><label>Mode</label><select id="gS"><option>BUKA</option><option>TUTUP</option><option>OTOMATIS</option></select></div><button class="btn btn-s" style="margin-top:10px" onclick="simpanGel()">Simpan Gelombang</button></div>
  <div class="card pad"><h3>Keamanan & Integrasi</h3><div class="sm mut" id="rahStat">Memuat…</div><div class="field" style="margin-top:8px"><label>Token Fonnte (kosong = tidak berubah)</label><input id="rF" type="password" autocomplete="off" placeholder="Tempel token baru"></div><div class="field" style="margin-top:8px"><label>Google Client ID</label><input id="rG" placeholder="xxxx.apps.googleusercontent.com"></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn btn-s" onclick="simpanRah()">Simpan</button><button class="btn btn-g" onclick="uji('wa')">Uji WA</button><button class="btn btn-g" onclick="uji('email')">Uji Email</button></div></div>
  <div class="card pad"><h3>Identitas Aplikasi</h3><div class="field"><label>Nama lembaga</label><input id="pL" value="${esc(p.nama_lembaga)}"></div><div class="field" style="margin-top:8px"><label>Harga acuan manggis (Rp/Kg)</label><input id="pH" type="number" value="${esc(p.harga_acuan_kg)}"></div><button class="btn btn-s" style="margin-top:10px" onclick="simpanPeng()">Simpan</button></div>
  <div class="card pad" style="border-color:#EF4444"><h3 style="color:var(--bad)">⚠ Area Berbahaya</h3><p class="sm mut">Menghapus semua data simulasi (is_dummy = TRUE). Data asli tidak tersentuh.</p><button class="btn btn-d" onclick="hapusDummy()">Hapus Semua Data Dummy</button></div></div>`;
  try { const j = await api('statusRahasia'); if (j.success) { const d = j.data; $('#rahStat').innerHTML = `Fonnte: <b>${d.FONNTE_TOKEN.ada ? esc(d.FONNTE_TOKEN.samar) : 'belum diisi'}</b> · Client ID: <b>${d.GOOGLE_CLIENT_ID.ada ? 'terpasang' : 'belum'}</b>`; $('#rG').value = d.GOOGLE_CLIENT_ID.nilai || ''; } } catch (e) { /* abaikan */ }
}
async function simpanGel() { try { const j = await api('simpanGelombang', { id: S.boot.gelombang ? S.boot.gelombang.id : '', nama_gelombang: $('#gN').value, tanggal_buka: $('#gB').value, tanggal_tutup: $('#gT').value, status_manual: $('#gS').value }); toast(j.message, j.success ? 'o' : 'e'); if (j.success) muatBoot(true); } catch (e) { toast(e.message, 'e'); } }
async function simpanRah() { try { const j = await api('simpanRahasia', { FONNTE_TOKEN: $('#rF').value, GOOGLE_CLIENT_ID: $('#rG').value }); toast(j.message, j.success ? 'o' : 'e'); if (j.success) { $('#rF').value = ''; tabSistem(); } } catch (e) { toast(e.message, 'e'); } }
async function uji(k) { const t = prompt(k === 'wa' ? 'Nomor WhatsApp tujuan uji:' : 'Email tujuan uji:'); if (!t) return; try { const j = await api('ujiKirim', { kanal: k, tujuan: t }); toast(j.message, j.success ? 'o' : 'e'); } catch (e) { toast(e.message, 'e'); } }
async function simpanPeng() { try { const j = await api('simpanPengaturan', { nama_lembaga: $('#pL').value, harga_acuan_kg: $('#pH').value }); toast(j.message, j.success ? 'o' : 'e'); if (j.success) muatBoot(true); } catch (e) { toast(e.message, 'e'); } }
async function hapusDummy() { const k = prompt('Ketik HAPUS untuk menghapus seluruh data simulasi:'); if (k !== 'HAPUS') return; try { const j = await api('hapusDummy', { konfirmasi: k }); toast(j.message, j.success ? 'o' : 'e'); if (j.success) { S.dash = null; S.pes = null; muatBoot(true); } } catch (e) { toast(e.message, 'e'); } }

async function tabPengguna() {
  $('#panel').innerHTML = '<h1 style="font-size:24px;margin:0 0 12px">Pengguna & Peran</h1><div class="card pad" style="margin-bottom:12px"><div class="fgrid c2"><input id="uE" placeholder="email@gmail.com"><input id="uN" placeholder="Nama"></div><div style="display:flex;gap:8px;margin-top:10px"><select id="uR" style="max-width:220px"><option value="verifikator">Panitia / Verifikator</option><option value="superadmin">Pejabat Lelang / Superadmin</option></select><button class="btn btn-s" onclick="simpanUser()">Tambah / Perbarui</button></div></div><div class="card"><div class="tblwrap" id="tblU"></div></div>';
  try { const j = await api('daftarPengguna'); if (j.success) $('#tblU').innerHTML = `<table class="t"><thead><tr><th>Email</th><th>Nama</th><th>Peran</th><th>Aktif</th><th>Login terakhir</th></tr></thead><tbody>${j.data.map(u => `<tr><td>${esc(u.email)}</td><td>${esc(u.nama)}</td><td>${esc(u.role)}</td><td>${boolSheet(u.aktif) ? '✔' : '—'}</td><td>${tgl(u.login_terakhir, 1)}</td></tr>`).join('')}</tbody></table>`; } catch (e) { toast(e.message, 'e'); }
}
async function simpanUser() { try { const j = await api('simpanPengguna', { email: $('#uE').value, nama: $('#uN').value, role: $('#uR').value }); toast(j.message, j.success ? 'o' : 'e'); if (j.success) tabPengguna(); } catch (e) { toast(e.message, 'e'); } }
