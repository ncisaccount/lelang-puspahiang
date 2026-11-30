/* LelangPro — core SPA: API (gas-pro-api) + SWR/dedup (gas-scale-turbo) */
'use strict';
const GAS_URL = (window.APP_CONFIG || {}).GAS_URL;
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
// $n: elemen cadangan bila target sudah hilang (mis. pengguna pindah menu saat data masih dimuat) → tidak error
const $n = (s, r) => $(s, r) || document.createElement('div');
const H = (s, html) => { const e = $(s); if (e) e.innerHTML = html; return e; };
const S = { cms: {}, seq: 0, up: { items: [], multi: false, tipe: 'katalog', busy: 0 }, boot: null, sesi: null, filter: { wil: '', status: '', max: '', q: '' }, pilih: [], dash: null, tab: 'ringkas' };

// ---------- util ----------
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rp = n => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
const num = n => (Number(n) || 0).toLocaleString('id-ID');
const tgl = (v, jam) => { if (!v) return '-'; const d = new Date(v); if (isNaN(d)) return esc(v); return d.toLocaleString('id-ID', jam ? { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: 'short', year: 'numeric' }); };
const thumb = (id, w) => id ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w' + (w || 700) : '';
const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* abaikan */ } }, del(k) { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } } };
const ss = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* abaikan */ } }, del(k) { try { sessionStorage.removeItem(k); } catch (e) { /* abaikan */ } } };

function badgeVerif(s) { const m = { 'Terverifikasi': 'b-ok', 'Baru': 'b-wait', 'Perlu Perbaikan': 'b-wait', 'Tidak Memenuhi Syarat': 'b-bad' }; return `<span class="badge ${m[s] || 'b-info'}">${esc(s === 'Baru' ? 'Baru (Perlu Review)' : s)}</span>`; }
function badgeTetap(s) { const m = { 'Pemenang': 'b-info', 'Cadangan': 'b-info', 'Menunggu': 'b-wait', 'Gugur': 'b-bad' }; return `<span class="badge ${m[s] || 'b-info'}">${esc(s)}</span>`; }
function badgeLot(s) { const m = { 'Tersedia': 'b-ok', 'Proses Penetapan': 'b-wait', 'Terlelang': 'b-info' }; return `<span class="badge ${m[s] || 'b-info'}" style="background:rgba(255,255,255,.9)">${esc(s)}</span>`; }

function toast(msg, tipe) {
  const el = document.createElement('div'); el.className = 'tst ' + (tipe || ''); el.textContent = msg;
  $('#toast').appendChild(el); setTimeout(() => el.remove(), tipe === 'e' ? 6000 : 3500);
}
function modal(html, wide) {
  $('#modalRoot').innerHTML = `<div class="ovl" onmousedown="if(event.target===this)tutupModal()"><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div></div>`;
  document.body.style.overflow = 'hidden';
}
function tutupModal() { $('#modalRoot').innerHTML = ''; document.body.style.overflow = ''; }
document.addEventListener('keydown', e => { if (e.key === 'Escape') tutupModal(); });
async function salin(teks) {
  try { await navigator.clipboard.writeText(teks); toast('Tersalin: ' + teks, 'o'); }
  catch (e) { const t = document.createElement('textarea'); t.value = teks; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); toast('Tersalin', 'o'); } catch (x) { toast('Salin manual: ' + teks); } t.remove(); }
}
function toggleTema() { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; ls.set('lp_tema', t); }
function btnBusy(b, on, teks) { if (!b) return; if (on) { b.dataset.t = b.innerHTML; b.disabled = true; b.innerHTML = '<span class="spin"></span> ' + (teks || 'Memproses…'); } else { b.disabled = false; if (b.dataset.t) b.innerHTML = b.dataset.t; } }

// ---------- API (POST text/plain agar bebas preflight CORS) ----------
const _inflight = {}; let _epoch = 0;
async function apiRaw(action, data, extra) {
  if (!GAS_URL || GAS_URL.indexOf('GANTI_') === 0) throw new Error('GAS_URL belum diisi di js/config.js');
  const body = Object.assign({ action: action, data: data || {} }, extra || {});
  if (S.sesi && !(extra && extra.noSession)) body.session = S.sesi.session;
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 45000);
  try {
    const r = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl.signal });
    const j = await r.json();
    if (j && j.v) { S.beV = j.v; if (typeof perbaruiBannerVersi === 'function') perbaruiBannerVersi(); }
    if (j.code === 'SESI') { keluar(true); throw new Error(j.message); }
    return j;
  } catch (e) { throw new Error(e.name === 'AbortError' ? 'Server terlalu lama merespons. Coba lagi.' : (e.message || 'Koneksi gagal')); }
  finally { clearTimeout(to); }
}
// read (boot/daftar/dasbor/log...) memakai dedup in-flight; write menaikkan epoch
function api(action, data, opts) {
  const baca = /^(boot|dasbor|daftar|log|status)/i.test(action);
  if (!baca) { _epoch++; return apiRaw(action, data, opts); }
  const k = _epoch + '|' + action + '|' + JSON.stringify(data || {});
  if (_inflight[k]) return _inflight[k];
  const p = apiRaw(action, data, opts); _inflight[k] = p;
  p.then(() => delete _inflight[k], () => delete _inflight[k]);
  return p;
}

// ---------- Data publik: stale-while-revalidate ----------
async function muatBoot(paksa) {
  const cache = ls.get('lp_boot');
  if (cache && !S.boot) { try { S.boot = JSON.parse(cache); } catch (e) { /* abaikan */ } }
  const tua = !S.boot || Date.now() - (S.boot._t || 0) > 60000;
  if (!tua && !paksa) return;
  try {
    const j = await api('boot');
    if (j.success) {
      const baru = j.data; baru._t = Date.now();
      const beda = !S.boot || JSON.stringify(Object.assign({}, S.boot, { _t: 0, waktuServer: 0 })) !== JSON.stringify(Object.assign({}, baru, { _t: 0, waktuServer: 0 }));
      S.boot = baru; ls.set('lp_boot', JSON.stringify(baru));
      if (beda) { isiChrome(); if (['/', '/daftar', '/lot'].indexOf(S.route) >= 0) render(); }
    }
  } catch (e) { if (!S.boot) toast(e.message, 'e'); }
}

// ---------- Widget Statistik Pengunjung (footer) ----------
const FE_VERSI = '1.7.0', BE_MIN = '1.7.0';
const verCmp = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
function statPubHTML() {
  const d = S.statPub, v = k => d ? num(d[k]) : (S.statPubGagal ? '—' : '…');
  return `<div class="sp" title="Dihitung sebagai pengunjung unik per hari"><div class="sp-h"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 20V12M11 20V5M17 20v-5"/></svg><span>Statistik Pengunjung</span></div>
    <div class="sp-b"><div class="sp-r"><span>Hari ini</span><b class="tnum">: ${v('hariIni')}</b></div><div class="sp-r"><span>Kemarin</span><b class="tnum">: ${v('kemarin')}</b></div><div class="sp-r"><span>Total Pengunjung</span><b class="tnum">: ${v('total')}</b></div></div></div>`;
}
function widgetStatPublik() {
  const p = (S.boot && S.boot.pengaturan) || {};
  if (String(p.statistik_publik || '').toUpperCase() === 'SEMBUNYI') return '';
  return `<div id="statPub">${statPubHTML()}</div>`;
}
async function muatStatPublik() {
  if (S.statPubTs && Date.now() - S.statPubTs < 300000) return;
  S.statPubTs = Date.now();
  try {
    const j = await apiRaw('statistikPublik', {}, { noSession: true });
    if (j.success) { S.statPub = j.data; S.statPubGagal = ''; S.statPubCoba = 0; ls.set('lp_statpub', JSON.stringify(j.data)); H('#statPub', statPubHTML()); } else gagalStatPublik(j.message);
  } catch (e) { gagalStatPublik(e.message); }
}
function gagalStatPublik(pesan) {
  S.statPubTs = 0; S.statPubGagal = pesan || 'gagal'; H('#statPub', statPubHTML());
  if (window.console) console.warn('[LelangPro] Widget statistik gagal dimuat:', pesan);
  S.statPubCoba = (S.statPubCoba || 0) + 1;                                  // coba lagi 3x: 15 dtk, 45 dtk, 2 mnt
  if (S.statPubCoba <= 3) setTimeout(muatStatPublik, [15000, 45000, 120000][S.statPubCoba - 1]);
}

function isiChrome() {
  const b = S.boot; if (!b) return;
  const p = b.pengaturan || {}, k = b.kontak || {};
  $('#brandName').innerHTML = esc(p.nama_app || 'LelangPro') + '<small>' + esc((p.nama_lembaga || 'PUSPAHIANG').toUpperCase().replace('TIM PELAKSANA LELANG ', '')) + '</small>';
  $('#tbAlamat').textContent = k.alamat ? 'Sekretariat: ' + k.alamat.split(',').slice(0, 2).join(',') : '';
  $('#tbGel').textContent = b.gelombang ? '● Gelombang lelang dibuka' : '● Pendaftaran ditutup';
  document.title = (p.nama_app || 'LelangPro') + ' — ' + (p.nama_lembaga || '');
  $('#footer').innerHTML = `<div class="wrap grid g3 fg4"><div><h4>${esc(p.nama_app || 'LelangPro')} — ${esc(p.nama_lembaga || '')}</h4><p class="sm">Portal resmi lelang komoditas kebun manggis rakyat.</p>${k.no_wa_admin ? `<a class="btn btn-p sm" target="_blank" rel="noopener" href="https://wa.me/${esc(k.no_wa_admin)}">WhatsApp Sekretariat</a>` : ''}</div>
  <div><h4>Navigasi Cepat</h4><a onclick="go('/')">Beranda</a><a onclick="go('/daftar')">Daftar Lelang</a><a onclick="go('/status')">Cek Status</a><a onclick="go('/panitia')">Portal Panitia</a></div>
  <div><h4>Sekretariat & Jam Layanan</h4><p class="sm">${esc(k.alamat || '')}<br>${esc(k.jam_layanan || '')}<br>${esc(k.email || '')}</p></div>${widgetStatPublik()}</div>
  <div class="wrap sm foot-c"><span>© ${new Date().getFullYear()} ${esc(p.nama_lembaga || '')}. Sistem Informasi Terpadu Hortikultura.</span><span class="dev">Dikembangkan oleh: <b>@nciskrisyadi</b></span></div>
  <div class="wrap sm foot-p">Situs ini mencatat statistik kunjungan secara anonim (tanpa data pribadi).</div></div>`;
}

// ---------- Router (hash) ----------
function go(path, anchor) {
  document.getElementById('menu').classList.remove('open');
  if (S.route === path && anchor) { const el = document.getElementById(anchor); if (el) el.scrollIntoView({ behavior: 'smooth' }); return; }
  S._anchor = anchor || null;
  if (location.hash !== '#' + path) location.hash = '#' + path; else rute();
}
// ---------- Pencatatan kunjungan anonim (tanpa cookie, tanpa data pribadi) ----------
function acakId_(awalan) { const a = new Uint8Array(12); (window.crypto || window.msCrypto).getRandomValues(a); return awalan + Array.from(a, b => b.toString(36).padStart(2, '0')).join('').slice(0, 20); }
function catatKunjunganKlien(path) {
  try {
    if (S.sesi || navigator.doNotTrack === '1' || window.doNotTrack === '1') return;   // staf login & pengguna DNT tidak dihitung
    if (!GAS_URL || GAS_URL.indexOf('GANTI_') === 0) return;
    let vid = ls.get('lp_vid'), baru = false; if (!vid) { vid = acakId_('v'); ls.set('lp_vid', vid); baru = true; }
    let sid = ss.get('lp_sid'), awal = false; if (!sid) { sid = acakId_('s'); ss.set('lp_sid', sid); awal = true; }
    let rec = {}; try { rec = JSON.parse(ss.get('lp_kv') || '{}'); } catch (e) { rec = {}; }
    if (rec[path] && Date.now() - rec[path] < 60000) return;                          // cegah hitung ganda saat muat ulang cepat
    rec[path] = Date.now(); ss.set('lp_kv', JSON.stringify(rec));
    const ua = navigator.userAgent || '';
    const perangkat = /iPad|Tablet|(Android(?!.*Mobile))/i.test(ua) ? 'tablet' : /Mobi|Android|iPhone|iPod/i.test(ua) ? 'mobile' : 'desktop';
    const peramban = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Lainnya';
    const sistem = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Lainnya';
    let rujukan = ''; if (awal && document.referrer) { try { const u = new URL(document.referrer); if (u.hostname !== location.hostname) rujukan = u.hostname; } catch (e) { /* abaikan */ } }
    let zona = ''; try { zona = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* abaikan */ }
    const body = JSON.stringify({ action: 'catatKunjungan', data: { vid: vid, sid: sid, halaman: path, rujukan: rujukan, perangkat: perangkat, peramban: peramban, sistem: sistem, bahasa: navigator.language || '', layar: screen.width + 'x' + screen.height, zona: zona, baru: baru } });
    setTimeout(() => { try { fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body, keepalive: true }).catch(() => { }); } catch (e) { /* abaikan */ } }, 1500);
  } catch (e) { /* pelacakan tidak boleh mengganggu aplikasi */ }
}
function rute() {
  const p = (location.hash || '#/').slice(1) || '/';
  if (p.indexOf('/lot/') === 0) { S.route = '/lot'; S.kode = decodeURIComponent(p.slice(5)); }
  else S.route = ['/', '/daftar', '/status', '/panitia'].indexOf(p) >= 0 ? p : '/';
  $$('.menu a[data-r]').forEach(a => a.classList.toggle('on', a.dataset.r === S.route));
  render();
  if (S.route !== '/panitia') muatStatPublik();
  if (S.route !== '/panitia') catatKunjunganKlien(S.route === '/lot' ? '/lot/' + S.kode : S.route);
  if (S._anchor) { const el = document.getElementById(S._anchor); if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 30); S._anchor = null; } else window.scrollTo(0, 0);
}
function render() {
  const v = $('#view');
  if (S.route !== '/panitia') stopPoll();
  if (!S.boot && S.route !== '/panitia') { v.innerHTML = '<div class="wrap" style="padding:40px 1rem"><div class="skel" style="height:320px"></div><div class="grid g3" style="margin-top:16px"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div></div>'; return; }
  ({ '/': renderBeranda, '/daftar': renderDaftar, '/status': renderStatus, '/panitia': renderPanitia, '/lot': renderLot })[S.route]();
  $('#footer').classList.toggle('hide', S.route === '/panitia' && !!S.sesi);
}

function keluar(auto) {
  S.sesi = null; ss.del('lp_sesi'); stopPoll();
  if (auto) toast('Sesi berakhir, silakan masuk kembali.', 'e');
  if (S.route === '/panitia') render();
}

window.addEventListener('hashchange', rute);
window.addEventListener('DOMContentLoaded', () => {
  try { S.sesi = JSON.parse(ss.get('lp_sesi') || 'null'); if (S.sesi && S.sesi.exp < Date.now()) S.sesi = null; } catch (e) { S.sesi = null; }
  const c = ls.get('lp_boot'); if (c) { try { S.boot = JSON.parse(c); isiChrome(); } catch (e) { /* abaikan */ } }
  try { S.statPub = JSON.parse(ls.get('lp_statpub') || 'null'); } catch (e) { S.statPub = null; }
  rute();            // render instan dari cache lokal
  muatBoot(true);    // revalidasi di latar belakang
  setTimeout(muatStatPublik, 400);
});
