import { Adegan3D } from './adegan.js';

const ORDE_ROMAN = { 1: 'Orde I', 2: 'Orde II', 3: 'Orde III', 4: 'Orde IV' };
const ORDE_BG = { 1: '#1e3a5f', 2: '#3c6491', 3: '#6f94ba', 4: '#8ca9c9' };

const RTRW_INFO = {
  PKN: '<strong>PKN · Pusat Kegiatan Nasional</strong>Kawasan perkotaan yang berfungsi melayani kegiatan skala internasional, nasional, atau beberapa provinsi.',
  PKW: '<strong>PKW · Pusat Kegiatan Wilayah</strong>Kawasan perkotaan yang berfungsi melayani kegiatan skala provinsi atau beberapa kabupaten/kota.',
  PKL: '<strong>PKL · Pusat Kegiatan Lokal</strong>Kawasan perkotaan yang berfungsi melayani kegiatan skala kabupaten/kota atau beberapa kecamatan.'
};

const LENS_HINTS = {
  gap: 'Surplus / Defisit SNI',
  skor: 'Skor Sentralitas',
  eksisting: 'Jumlah Eksisting',
  rasio: 'Per 100rb Jiwa'
};

const FOOT_LENS = {
  gap: '<span class="foot-leg"><i class="foot-dot" style="background:#d64545"></i>Defisit (&lt;100% SNI)</span><span class="foot-leg"><i class="foot-dot" style="background:#2a9d6f"></i>Surplus (≥100% SNI)</span><span class="foot-muted">Posisi simbol agregat tingkat Kab/Kota</span>',
  skor: 'Tinggi pilar = Kontribusi Skor Sentralitas Marshall · Posisi simbol agregat tingkat Kab/Kota',
  eksisting: 'Tinggi pilar = Jumlah Unit Eksisting (skala logaritmik) · Posisi simbol agregat tingkat Kab/Kota',
  rasio: 'Tinggi pilar = Kepadatan Fasilitas per 100.000 Jiwa · Posisi simbol agregat tingkat Kab/Kota'
};

const FAS_DESC = {
  rs: 'Fasilitas rujukan pelayanan kesehatan: rawat inap, gawat darurat, dan layanan spesialis. Jumlah mencakup rumah sakit umum dan khusus.',
  puskesmas: 'Pusat pelayanan kesehatan dasar tingkat kecamatan: pemeriksaan umum, KIA, imunisasi, dan upaya kesehatan masyarakat.',
  klinik: 'Indikator keterjangkauan layanan kesehatan: jumlah desa/kelurahan yang memiliki poliklinik (BPS, Podes).',
  apotek: 'Indikator akses obat: jumlah desa/kelurahan yang memiliki apotek (BPS, Podes).',
  sd: 'Pendidikan dasar (SD dan Madrasah Ibtidaiyah); melayani skala lingkungan permukiman.',
  smp: 'Pendidikan menengah pertama (SMP dan Madrasah Tsanawiyah); melayani skala kelurahan hingga kecamatan.',
  sma: 'Pendidikan menengah atas (SMA, SMK, dan Madrasah Aliyah); melayani skala kecamatan hingga kota.',
  pt: 'Pendidikan tinggi di bawah Kemendikbud dan Kemenag; fasilitas skala kota/regional dengan jangkauan lintas kabupaten.',
  koperasi: 'Lembaga ekonomi kerakyatan (KUD dan non-KUD) sebagai penggerak perdagangan dan simpan pinjam skala lokal.',
  hotel: 'Hotel dan akomodasi (bintang dan non-bintang): indikator fungsi jasa pariwisata dan perdagangan wilayah.'
};

const fmtInt = (n) => new Intl.NumberFormat('id-ID').format(Math.round(n));
const fmtDec = (n) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n);
const tri = (val) => val < 0 ? '<span class="txt-neg">-</span>' : '';
const fmtTriDec = (val, suf = '') => val < 0
  ? `<span class="txt-neg">-${fmtDec(Math.abs(val))}${suf}</span>`
  : `${fmtDec(val)}${suf}`;
const fmtTriInt = (val, suf = '') => val < 0
  ? `<span class="txt-neg">-${fmtInt(Math.abs(val))}${suf}</span>`
  : `${fmtInt(val)}${suf}`;

// Consistent filled/solid SVG icon library (zero outline/stroke)
const ICONS = {
  users: '<path d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 8a7 7 0 0114 0H3zm13.2-7.5a2.5 2.5 0 10-1.1-4.8 4.48 4.48 0 01.7 4.6c.1.1.3.1.4.2zm1.8 7.5a5 5 0 00-2.6-4.4 8.9 8.9 0 011.6 4.4h1z"/>',
  grid: '<path d="M3 3h6v6H3V3zm8 0h6v6h-6V3zM3 11h6v6H3v-6zm8 0h6v6h-6v-6z"/>',
  wallet: '<path d="M3 5a2 2 0 012-2h10a2 2 0 012 2v1H5a1 1 0 000 2h13a1 1 0 011 1v6a2 2 0 01-2 2H5a2 2 0 01-2-2V5zm12 6.5a1.5 1.5 0 100 3 1.5 1.5 0 000-3z"/>',
  briefcase: '<path d="M7 4a2 2 0 012-2h2a2 2 0 012 2v1h3a2 2 0 012 2v3H2V7a2 2 0 012-2h3V4zm2 1h2V4H9v1zm-7 6h16v5a2 2 0 01-2 2H4a2 2 0 01-2-2v-5zm7 1v2h2v-2H9z"/>',
  trending: '<path d="M12 4h5v5l-1.9-1.9-4.3 4.3-2.8-2.8L3.7 13l-1.4-1.4L8 5.9l2.8 2.8 2.9-2.9L12 4zM3 16h14v2H3v-2z"/>',
  scale: '<path d="M10 2a1 1 0 011 1v1h5v2h-1.2l2.1 5a3 3 0 01-5.8 0L13.2 6H11v10h4v2H5v-2h4V6H6.8l2.1 5a3 3 0 01-5.8 0l2.1-5H4V4h5V3a1 1 0 011-1z"/>',
  map: '<path d="M7.5 3.1L2 5.4v11.5l5.5-2.3 5 2.3L18 14.6V3.1l-5.5 2.3-5-2.3zM9 5.9l2 .9v7.3l-2-.9V5.9z"/>',
  trophy: '<path d="M6 3h8v2h3v2a3 3 0 01-3 3h-.3A4.01 4.01 0 0111 12.9V15h3v2H6v-2h3v-2.1A4.01 4.01 0 016.3 10H6a3 3 0 01-3-3V5h3V3zm-1 4a1 1 0 001 1V6H5v1zm10-1v2a1 1 0 001-1V6h-1z"/>',
  chart: '<path d="M3 16h14v2H3v-2zm1-2V9h3v5H4zm4.5 0V4h3v10h-3zm4.5 0V7h3v7h-3z"/>',
  home: '<path d="M10 2.5L2 9h2.5v8h4v-5h3v5h4V9H18l-8-6.5z"/>',
  building: '<path d="M4 3a1 1 0 011-1h6a1 1 0 011 1v4h3a1 1 0 011 1v9H3V3h1zm2 2v2h2V5H6zm0 4v2h2V9H6zm0 4v2h2v-2H6zm6-3v2h2v-2h-2zm0 4v2h2v-2h-2z"/>',
  clock: '<path d="M10 2a8 8 0 100 16 8 8 0 000-16zm1 8.4l3 1.8-.9 1.5L9 11.4V6h2v4.4z"/>',
  star: '<path d="M10 2.3l2.4 4.9 5.4.8-3.9 3.8.9 5.4L10 14.7l-4.8 2.5.9-5.4L2.2 8l5.4-.8L10 2.3z"/>',
  target: '<path d="M10 2a8 8 0 100 16 8 8 0 000-16zm0 3a5 5 0 110 10 5 5 0 010-10zm0 3a2 2 0 100 4 2 2 0 000-4z"/>',
  factory: '<path d="M2 17V9l5 3V9l5 3V4h3v8l3-2v7H2zm4-2h2v-2H6v2zm4 0h2v-2h-2v2zm4 0h2v-2h-2v2z"/>',
  shop: '<path d="M3 7l1.5-4h11L17 7v2a2 2 0 01-2 2h-.5a2 2 0 01-1.5-.7A2 2 0 0111.5 11h-3A2 2 0 017 10.3 2 2 0 015.5 11H5a2 2 0 01-2-2V7zm1 6h12v5H4v-5zm4 1v3h4v-3H8z"/>',
  leaf: '<path d="M16.5 3.5C11 3.5 5 6.5 4 14c-.1.7.4 1.3 1.1 1.4 6.5.8 11.4-3.2 11.4-11.9zM6 15.5l6.5-6.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  mine: '<path d="M3 16l5-9 3 5 2-3 4 7H3z"/>',
  bolt: '<path d="M11 2L4 11h5l-1 7 8-9h-5l0-7z"/>',
  drop: '<path d="M10 2.5C10 2.5 4.5 8.8 4.5 12.5a5.5 5.5 0 0011 0C15.5 8.8 10 2.5 10 2.5z"/>',
  crane: '<path d="M4 17V4h12v2H9v11H4zm8-10h5l-2 4h-1v3h-2v-3h-1l1-4z"/>',
  truck: '<path d="M2 6a1 1 0 011-1h9v8H2V6zm11 2h3l2 3v2h-5V8zM5.5 14a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm9 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3z"/>',
  bed: '<path d="M2 7h2v4h12a2 2 0 012 2v4h-2v-2H4v2H2V7zm3.5 2a1.5 1.5 0 113 0 1.5 1.5 0 01-3 0z"/>',
  wifi: '<path d="M10 14a2 2 0 100 4 2 2 0 000-4zm-4.2-2.2a6 6 0 018.4 0l-1.4 1.4a4 4 0 00-5.6 0l-1.4-1.4zm-2.8-2.8a10 10 0 0114 0l-1.4 1.4a8 8 0 00-11.2 0L3 9z"/>',
  bank: '<path d="M10 2L2 6v2h16V6l-8-4zM4 10v5h2v-5H4zm5 0v5h2v-5H9zm5 0v5h2v-5h-2zM2 16v2h16v-2H2z"/>',
  grad: '<path d="M10 3L1 7.5 10 12l7-3.5V14h2V7.5L10 3zm-5 7.5V14c0 1.7 2.2 3 5 3s5-1.3 5-3v-3.5l-5 2.5-5-2.5z"/>',
  med: '<path d="M8 3h4v5h5v4h-5v5H8v-5H3V8h5V3z"/>',
  pill: '<path d="M13.6 3.4a4 4 0 015.6 5.6l-6.6 6.6a4 4 0 01-5.6-5.6l6.6-6.6zm-2.2 5L9.2 10.6l2.8 2.8 2.2-2.2-2.8-2.8z"/>',
  book: '<path d="M3 4a2 2 0 012-2h5v15H5a2 2 0 01-2-2V4zm8-2h4a2 2 0 012 2v11a2 2 0 01-2 2h-4V2z"/>'
};
const ico = (name) => `<svg class="ico" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">${ICONS[name] || ''}</svg>`;
const SEK_ICON_MAP = {
  A: 'leaf', B: 'mine', C: 'factory', D: 'bolt', E: 'drop', F: 'crane',
  G: 'shop', H: 'truck', I: 'bed', J: 'wifi', K: 'bank', L: 'home',
  'M,N': 'briefcase', O: 'bank', P: 'grad', Q: 'med', 'R,S,T,U': 'star'
};
const FAS_ICON_MAP = {
  rs: 'med', puskesmas: 'med', klinik: 'med', apotek: 'pill',
  sd: 'book', smp: 'book', sma: 'grad', pt: 'grad',
  koperasi: 'shop', hotel: 'bed'
};
const sekIco = (kode) => ico(SEK_ICON_MAP[kode] || 'building');
const fasIco = (kode) => ico(FAS_ICON_MAP[kode] || 'building');

let DATA = null;
let KEC_DATA = null;
let selectedKecId = null;
let currentLevel = 1; // 1 = Jawa Barat (27 Kab/Kota), 2 = Detail Kab/Kota terisolasi
let activeTheme = 'sentralitas'; // 'sentralitas' | 'kependudukan' | 'perekonomian' | 'permukiman'
let activeMapMetric = 'skor';
const themeMetric = { sentralitas: 'skor', kependudukan: 'kepadatan', perekonomian: 'pdrb_adhb', permukiman: 'hunian' };
let selectedW = null;
let selectedSekKode = 'C';
let activeLens = 'gap';
let selectedFas = 'rs';
let listMode = 'top5'; // 'top5' | 'all'
let searchQuery = '';
let kecSearchQuery = '';

const viewJabar = document.getElementById('view-jabar');
const viewDetail = document.getElementById('view-detail');

const adegan = new Adegan3D(
  document.getElementById('kanvas'),
  document.getElementById('label-layer'),
  {
    onHoverWilayah: (w) => {
      if (currentLevel === 1) {
        selectedW = w;
        updateWilayahPreviewCard(w);
      }
    },
    onDrillDownWilayah: (w) => goToDetail(w),
    onSelectFasilitas: (kode) => {
      if (activeTheme === 'perekonomian') selectSektorItem(kode);
      else if (activeTheme === 'permukiman') selectPermIndicator(kode);
      else selectFasilitas(kode);
    },
    onSelectKecamatan: (kec) => selectKecamatanItem(kec)
  }
);

const OVERVIEW_FOOT = {
  sentralitas: 'Drag untuk putar · Scroll untuk zoom · Klik kabupaten/kota untuk membuka diorama 10 fasilitas publik',
  kependudukan: 'Drag untuk putar · Scroll untuk zoom · Klik kabupaten/kota untuk membuka peta 627 kecamatan & piramida penduduk',
  perekonomian: 'Drag untuk putar · Scroll untuk zoom · Klik kabupaten/kota untuk membuka diorama 17 sektor PDRB',
  permukiman: 'Drag untuk putar · Scroll untuk zoom · Klik kabupaten/kota untuk membuka diorama permukiman & infrastruktur jalan'
};

const THEME_SOURCES = {
  sentralitas: 'Sumber: BPS Jabar Dalam Angka 2026 & Perda RTRW Prov. Jabar No. 9/2022',
  kependudukan: 'Sumber: BPS Dalam Angka 2026 (Provinsi & 27 Kab/Kota Jawa Barat)',
  perekonomian: 'Sumber: BPS Provinsi Jawa Barat — PDRB 17 Lapangan Usaha (2021–2025)',
  permukiman: 'Sumber: BPS Jabar Dalam Angka 2026 (Perumahan & Infrastruktur Jalan)'
};

async function init() {
  const statusEl = document.getElementById('app-status');
  const statusTxt = document.getElementById('app-status-text');
  const spinnerEl = document.getElementById('app-spinner');
  const retryBtn = document.getElementById('btn-retry-load');
  if (retryBtn) retryBtn.addEventListener('click', () => location.reload());

  try {
    const res = await fetch('./data.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    DATA = await res.json();
  } catch (err) {
    if (spinnerEl) spinnerEl.classList.add('hidden');
    if (statusTxt) statusTxt.textContent = 'Gagal memuat data spasial. Periksa koneksi lalu coba lagi.';
    if (retryBtn) retryBtn.classList.remove('hidden');
    return;
  }

  adegan.loadData(DATA);

  document.getElementById('kpi-wilayah').textContent = `${DATA.meta.jumlah_wilayah} Kab/Kota`;
  document.getElementById('kpi-penduduk').textContent = `${fmtInt(DATA.meta.total_penduduk)} Jiwa`;
  document.getElementById('kpi-sni').textContent = `${fmtDec(DATA.meta.rata_pemenuhan)}%`;
  if (statusEl) statusEl.classList.add('hidden');

  renderTop5();
  bindControls();

  selectedW = DATA.wilayah[0];
  updateWilayahPreviewCard(selectedW);
  applyRouteFromHash();
}

function applyRouteFromHash() {
  const raw = decodeURIComponent((location.hash || '').replace(/^#/, '')).trim();
  if (!raw || raw.toLowerCase() === 'jawa barat') {
    goToOverview(false);
    return;
  }
  const parts = raw.split('/').map(s => s.trim()).filter(Boolean);
  const targetName = parts[parts.length - 1].toLowerCase();
  const match = DATA.wilayah.find(w =>
    w.nama.toLowerCase() === targetName ||
    (w.nama_lengkap && w.nama_lengkap.toLowerCase() === targetName)
  );
  if (match) {
    goToDetail(match, false);
  } else {
    goToOverview(false);
  }
}

// =========================================================================
// LEVEL NAVIGATION (JAWA BARAT <-> DETAIL KAB/KOTA TERISOLASI)
// =========================================================================
function goToOverview(updateHash = true) {
  currentLevel = 1;
  viewJabar.classList.remove('hidden');
  viewDetail.classList.add('hidden');

  if (!selectedW) selectedW = DATA.wilayah[0];
  adegan.showProvinceOverview();
  adegan.selectWilayah(selectedW);
  updateWilayahPreviewCard(selectedW);
  updateBreadcrumb();
  document.getElementById('foot-left').textContent =
    OVERVIEW_FOOT[activeTheme] || OVERVIEW_FOOT.sentralitas;

  if (updateHash && location.hash) {
    history.pushState(null, '', location.pathname);
  }
}

async function ensureKecData() {
  if (KEC_DATA) return KEC_DATA;
  try {
    const res = await fetch('./kecamatan.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    KEC_DATA = await res.json();
  } catch (err) {
    KEC_DATA = {};
  }
  return KEC_DATA;
}

async function goToDetail(w, updateHash = true) {
  currentLevel = 2;
  selectedW = w;
  viewJabar.classList.add('hidden');
  viewDetail.classList.remove('hidden');

  const fullName = w.nama_lengkap || w.nama;
  const ordeEl = document.getElementById('det-orde');
  const rtrwWrap = document.getElementById('det-rtrw-wrap');
  const demoMetaBox = document.getElementById('det-demo-meta');
  const kecBadge = document.getElementById('det-kec-badge');
  const depBadge = document.getElementById('det-dep-badge');
  const rtrwEl = document.getElementById('det-rtrw');
  const detTip = document.getElementById('det-rtrw-tip');
  const lensTabs = document.getElementById('det-lens-tabs');
  const leftTitle = document.getElementById('det-left-title');
  const detSub = document.getElementById('det-sub');
  document.getElementById('det-nama').textContent = fullName;

  if (activeTheme === 'kependudukan') {
    const d = w.demo || {};
    const kepRank = getDemoRank(w, 'kepadatan');
    ordeEl.textContent = kepRank <= 5 ? 'Sangat Padat' : kepRank <= 13 ? 'Padat' : 'Moderat';
    ordeEl.style.background = kepRank <= 5 ? '#1e3a5f' : kepRank <= 13 ? '#3c6491' : '#6f94ba';
    const kecBadge = document.getElementById('det-kec-badge');
    const depBadge = document.getElementById('det-dep-badge');
    const depSub = document.getElementById('det-dep-sub');
    if (rtrwWrap) rtrwWrap.classList.add('hidden');
    if (demoMetaBox) demoMetaBox.classList.remove('hidden');
    if (depBadge) depBadge.textContent = d.dep_total ? `${fmtDec(d.dep_total)}%` : '—';
    if (depSub) depSub.textContent = d.dep_total ? (d.dep_total < 50 ? 'Bonus Demografi' : 'Transisi') : '—';
    document.getElementById('det-kec-lbl').innerHTML = `${ico('map')} Kecamatan`;
    const kecSub = document.getElementById('det-kec-sub');
    if (kecSub) kecSub.textContent = 'unit wilayah';
    document.getElementById('det-dep-lbl').innerHTML = `${ico('scale')} Ketergantungan`;
    const depIco = document.getElementById('det-dep-icon');
    if (depIco) depIco.setAttribute('aria-label', 'Pengertian Rasio Ketergantungan');
    const depTip = document.getElementById('det-dep-tip');
    if (depTip) depTip.innerHTML = '<strong>Rasio Ketergantungan</strong>Perbandingan penduduk usia non-produktif (0–14 &amp; 65+ th) per 100 penduduk usia produktif (15–64 th). Nilai di bawah 50% menandakan fase bonus demografi.';
    const pirBtnIco = document.getElementById('det-pir-btn-ico');
    if (pirBtnIco) pirBtnIco.innerHTML = ico('chart');

    const pirCard = document.getElementById('mini-piramida-card');
    if (pirCard) pirCard.classList.remove('hidden');
    viewDetail.classList.add('is-kec-mode');
    const kecSearchWrap = document.getElementById('kec-search-wrap');
    if (kecSearchWrap) kecSearchWrap.classList.remove('hidden');
    const kecInput = document.getElementById('kec-search');
    if (kecInput) kecInput.value = '';
    kecSearchQuery = '';
    renderMiniPyramid(w);

    detSub.classList.add('cols-5');
    detSub.innerHTML = `
      <div class="det-mcell"><span class="ico-lbl">${ico('users')} Penduduk (Jiwa)</span><strong>${fmtInt(w.penduduk)}</strong></div>
      <div class="det-mcell"><span class="ico-lbl">${ico('grid')} Kepadatan</span><strong>${fmtInt(d.kepadatan)}/km²</strong></div>
      <div class="det-mcell"><span class="ico-lbl">${ico('wallet')} UMK 2026</span><strong>Rp ${fmtInt(d.umk || 0)}</strong></div>
      <div class="det-mcell"><span class="ico-lbl">${ico('briefcase')} TPT 2025</span><strong>${fmtDec(d.tpt)}%</strong></div>
      <div class="det-mcell"><span class="ico-lbl">${ico('trending')} TPAK 2025</span><strong>${fmtDec(d.tpak)}%</strong></div>
    `;
    if (lensTabs) lensTabs.classList.add('hidden');

    const allKec = await ensureKecData();
    const kecList = allKec[w.kode] || [];
    if (kecBadge) kecBadge.textContent = `${kecList.length}`;
    if (leftTitle) leftTitle.textContent = `Daftar ${kecList.length} Kecamatan`;

    adegan.showKabKotaKecamatanDetail(w, kecList);
    renderKecamatanList(w, kecList);
    if (kecList.length) selectKecamatanItem(kecList[0], kecList);
    document.getElementById('foot-left').textContent =
      'Batas administratif kecamatan · Arahkan kursor atau klik kecamatan untuk melihat detail luas & kepadatan';
  } else if (activeTheme === 'perekonomian') {
    const eko = w.eko || {};
    const kCol = { 1: '#1e3a5f', 2: '#3c6491', 3: '#6f94ba', 4: '#8ca9c9' };
    ordeEl.textContent = `Klassen K${w.klassen || 4}`;
    ordeEl.style.background = kCol[w.klassen] || '#3c6491';
    if (rtrwWrap) rtrwWrap.classList.add('hidden');
    if (demoMetaBox) demoMetaBox.classList.remove('hidden');
    const pirCard = document.getElementById('mini-piramida-card');
    if (pirCard) pirCard.classList.add('hidden');
    viewDetail.classList.remove('is-kec-mode');

    const kecSearchWrap = document.getElementById('kec-search-wrap');
    if (kecSearchWrap) kecSearchWrap.classList.remove('hidden');
    const kecInput = document.getElementById('kec-search');
    if (kecInput) { kecInput.value = ''; kecInput.placeholder = 'Cari sektor lapangan usaha...'; kecInput.setAttribute('aria-label', 'Cari sektor lapangan usaha'); }
    kecSearchQuery = '';

    document.getElementById('det-kec-lbl').innerHTML = `${ico('target')} Spesialisasi (IS)`;
    if (kecBadge) kecBadge.textContent = (eko.indeks_spesialisasi || 0).toFixed(2).replace('.', ',');
    const kecSub = document.getElementById('det-kec-sub');
    if (kecSub) kecSub.textContent = 'skala 0–1 (vs Jabar)';
    document.getElementById('det-dep-lbl').innerHTML = `${ico('trending')} Daya Saing (D)`;
    const ssD = eko.ss_d || 0;
    const ssDT = (ssD / 1000);
    if (depBadge) depBadge.innerHTML = fmtTriDec(ssDT, ' T');
    const depSub = document.getElementById('det-dep-sub');
    if (depSub) depSub.textContent = ssD >= 0 ? 'Kompetitif (21–25)' : 'Perlu Penguatan';
    const depIcoE = document.getElementById('det-dep-icon');
    if (depIcoE) depIcoE.setAttribute('aria-label', 'Pengertian Shift-Share Daya Saing Lokal');
    const depTip = document.getElementById('det-dep-tip');
    if (depTip) depTip.innerHTML = '<strong>Shift-Share Daya Saing Lokal (D)</strong>Komponen keunggulan kompetitif daerah periode 2021–2025 (ADHK). Nilai positif menandakan sektor lokal tumbuh lebih cepat dari rata-rata Provinsi Jawa Barat.';

    detSub.classList.add('cols-5');
    detSub.innerHTML = `
      <div class="det-mcell"><span class="ico-lbl">${ico('wallet')} PDRB ADHB</span><strong>Rp ${fmtDec(eko.adhb25_t || 0)} T</strong></div>
      <div class="det-mcell"><span class="ico-lbl">${ico('users')} PDRB/Kapita</span><strong>Rp ${fmtDec(eko.pdrb_kap_jt || 0)} Jt</strong></div>
      <div class="det-mcell"><span class="ico-lbl">${ico('trending')} Laju 2025</span><strong>${fmtTriDec(eko.laju_25 || 0, '%')}</strong></div>
      <div class="det-mcell"><span class="ico-lbl">${ico('building')} Dominan</span><strong>${eko.dom_nama || '—'} (${fmtDec(eko.dom_pct || 0)}%)</strong></div>
      <div class="det-mcell"><span class="ico-lbl">${ico('star')} Sektor Basis</span><strong>${eko.basis_count || 0} / 17</strong></div>
    `;
    if (lensTabs) lensTabs.classList.add('hidden');
    if (leftTitle) leftTitle.textContent = '17 Lapangan Usaha';

    adegan.showKabKotaEkoDetail(w);
    renderSektorList(w);
    const firstSek = (eko.sektor && eko.sektor[0]) ? eko.sektor[0].kode : 'C';
    selectSektorItem(firstSek);
    document.getElementById('foot-left').textContent =
      'Ukuran diorama proporsional terhadap kontribusi % PDRB 2025 · Klik model sektor atau daftar di kiri untuk analisis LQ & Shift-Share';
  } else if (activeTheme === 'permukiman') {
    const pm = w.permukiman || {};
    const mantap = pm.jalan_mantap_pct || 80;
    ordeEl.textContent = mantap >= 90 ? 'Jalan Sangat Mantap' : mantap >= 80 ? 'Jalan Mantap' : 'Perlu Perbaikan';
    ordeEl.style.background = mantap >= 90 ? '#122b49' : mantap >= 80 ? '#326396' : '#6f94ba';
    if (rtrwWrap) rtrwWrap.classList.add('hidden');
    if (demoMetaBox) demoMetaBox.classList.remove('hidden');
    const pirCard = document.getElementById('mini-piramida-card');
    if (pirCard) pirCard.classList.add('hidden');
    viewDetail.classList.remove('is-kec-mode');
    const kecSearchWrap = document.getElementById('kec-search-wrap');
    if (kecSearchWrap) kecSearchWrap.classList.add('hidden');

    document.getElementById('det-kec-lbl').innerHTML = `${ico('map')} Kepadatan Jalan`;
    if (kecBadge) kecBadge.textContent = `${fmtDec(pm.kepadatan_jalan || 0)}`;
    const kecSub = document.getElementById('det-kec-sub');
    if (kecSub) kecSub.textContent = 'km / km² wilayah';
    document.getElementById('det-dep-lbl').innerHTML = `${ico('trending')} Jalan Mantap`;
    if (depBadge) depBadge.textContent = `${fmtDec(mantap)}%`;
    const depSub = document.getElementById('det-dep-sub');
    if (depSub) depSub.textContent = `Aspal ${fmtDec(pm.jalan_aspal_pct || 0)}%`;
    const depIcoP = document.getElementById('det-dep-icon');
    if (depIcoP) depIcoP.setAttribute('aria-label', 'Pengertian Kemantapan Jalan');
    const depTipP = document.getElementById('det-dep-tip');
    if (depTipP) depTipP.innerHTML = '<strong>Kemantapan Jalan</strong>Persentase panjang jalan kondisi Baik dan Sedang terhadap total jalan Provinsi &amp; Kab/Kota (BPS 2026).';

    detSub.classList.add('cols-5');
    detSub.innerHTML = `
      <div class="det-mcell"><span class="ico-lbl">${ico('home')} Milik Sendiri</span><strong>${fmtDec(pm.milik_sendiri_pct || 0)}%</strong></div>
      <div class="det-mcell"><span class="ico-lbl">${ico('users')} Backlog</span><strong>${fmtInt(pm.backlog_kk || 0)} KK</strong></div>
      <div class="det-mcell"><span class="ico-lbl">${ico('drop')} Air Minum</span><strong>${fmtDec(w.air_minum_pct || 0)}%</strong></div>
      <div class="det-mcell"><span class="ico-lbl">${ico('building')} Sanitasi</span><strong>${fmtDec(w.sanitasi_pct || 0)}%</strong></div>
      <div class="det-mcell"><span class="ico-lbl">${ico('map')} Total Jalan</span><strong>${fmtInt(pm.jalan_total || 0)} km</strong></div>
    `;
    if (lensTabs) lensTabs.classList.add('hidden');
    if (leftTitle) leftTitle.textContent = '6 Indikator Permukiman';

    adegan.showKabKotaPermDetail(w);
    renderPermDetailList(w);
    selectPermIndicator('milik');
    document.getElementById('foot-left').textContent =
      'Diorama 3D Permukiman & Infrastruktur Jalan · Klik model 3D atau daftar di kiri untuk rincian perumahan & kewenangan jalan';
  } else {
    ordeEl.textContent = ORDE_ROMAN[w.orde] || `Orde ${w.orde}`;
    ordeEl.style.background = ORDE_BG[w.orde] || '#7c95b0';
    if (rtrwWrap) rtrwWrap.classList.remove('hidden');
    if (demoMetaBox) demoMetaBox.classList.add('hidden');
    const pirCard = document.getElementById('mini-piramida-card');
    if (pirCard) pirCard.classList.add('hidden');
    viewDetail.classList.remove('is-kec-mode');
    const kecSearchWrap = document.getElementById('kec-search-wrap');
    if (kecSearchWrap) kecSearchWrap.classList.add('hidden');
    rtrwEl.textContent = `RTRW: ${w.rtrw}`;
    if (detTip) detTip.innerHTML = RTRW_INFO[w.rtrw] || '';
    detSub.classList.remove('cols-5');
    detSub.innerHTML = `
      <div class="det-mcell"><span>Penduduk (Jiwa)</span><strong>${fmtInt(w.penduduk)}</strong></div>
      <div class="det-mcell"><span>Luas</span><strong>${fmtDec(w.luas_km2)} km²</strong></div>
      <div class="det-mcell"><span>Sentralitas</span><strong>${fmtDec(w.skor)} (#${w.peringkat})</strong></div>
      <div class="det-mcell"><span>Pemenuhan SNI</span><strong>${fmtDec(w.pemenuhan)}%</strong></div>
    `;
    if (lensTabs) lensTabs.classList.remove('hidden');
    if (leftTitle) leftTitle.textContent = '10 Fasilitas Publik';

    document.getElementById('fas-lbl-1').innerHTML = `${ico('building')} Eksisting`;
    document.getElementById('fas-sub-1').textContent = 'unit tersedia';
    document.getElementById('fas-lbl-2').innerHTML = `${ico('target')} Kebutuhan SNI`;
    document.getElementById('fas-sub-2').textContent = 'unit ideal';
    document.getElementById('fas-lbl-3').innerHTML = `${ico('scale')} Gap Fasilitas`;
    document.getElementById('fas-lbl-4').innerHTML = `${ico('star')} Skor Marshall`;

    adegan.showKabKotaDetail(w, activeLens);
    renderFasilitasList();
    selectFasilitas('rs');
    document.getElementById('foot-left').innerHTML = FOOT_LENS[activeLens];
  }

  updateBreadcrumb();

  if (updateHash) {
    const targetHash = `#${encodeURIComponent(fullName)}`;
    if (location.hash !== targetHash) history.pushState(null, '', targetHash);
  }
}

function updateBreadcrumb() {
  const bc = document.getElementById('breadcrumb');
  const btnReset = document.getElementById('btn-reset-root');
  const btnGrav = document.getElementById('btn-gravity-toggle');

  if (btnReset) btnReset.disabled = false;
  if (btnGrav) btnGrav.classList.toggle('hidden', currentLevel !== 1 || activeTheme !== 'sentralitas');
  bc.innerHTML = '';

  const addCrumb = (label, isActive, onClick) => {
    const b = document.createElement('button');
    b.className = `crumb-btn ${isActive ? 'active' : ''}`;
    b.textContent = label;
    if (isActive) {
      b.disabled = true;
    } else {
      b.addEventListener('click', onClick);
    }
    bc.appendChild(b);
  };

  addCrumb('Jawa Barat', currentLevel === 1, () => goToOverview());
  if (currentLevel === 2 && selectedW) {
    const sep = document.createElement('span');
    sep.className = 'crumb-sep';
    sep.textContent = '›';
    bc.appendChild(sep);
    addCrumb(selectedW.nama_lengkap || selectedW.nama, true, null);
  }
}

// =========================================================================
// LEVEL 1: TOP 5 & ALL 27 KAB/KOTA LIST + PREVIEW CARD
// =========================================================================
function getDemoRank(w, field) {
  const sorted = [...DATA.wilayah].sort((a, b) => ((b.demo && b.demo[field]) || 0) - ((a.demo && a.demo[field]) || 0));
  return sorted.findIndex(x => x.kode === w.kode) + 1;
}

function getPendudukRank(w) {
  const sorted = [...DATA.wilayah].sort((a, b) => b.penduduk - a.penduduk);
  return sorted.findIndex(x => x.kode === w.kode) + 1;
}

function renderTop5() {
  const ol = document.getElementById('list-top5');
  const titleEl = document.getElementById('left-list-title');
  const searchWrap = document.getElementById('wilayah-search-wrap');
  ol.innerHTML = '';

  const DEMO_TITLES = {
    kepadatan: 'Top 5 Terpadat',
    laju: 'Top 5 Laju Tumbuh',
    rasio_jk: 'Top 5 Rasio Kelamin',
    tpt: 'Top 5 TPT Tertinggi',
    umk: 'Top 5 UMK 2026',
    ipm: 'Top 5 IPM Tertinggi'
  };

  const EKO_TITLES = {
    pdrb_adhb: 'Top 5 PDRB Terbesar',
    pdrb_kap: 'Top 5 PDRB / Kapita',
    laju_eko: 'Top 5 Laju Ekonomi',
    dom_sektor: 'Top 5 Skala Ekonomi',
    klassen: 'Top 5 PDRB / Kapita'
  };

  const PERM_TITLES = {
    hunian: 'Top 5 Backlog Hunian',
    air_minum: 'Top 5 Air Minum Layak',
    sanitasi: 'Top 5 Sanitasi Layak',
    panjang_jalan: 'Top 5 Jalan Terpanjang',
    kondisi_jalan: 'Top 5 Jalan Mantap'
  };

  let ranked = [...DATA.wilayah];
  if (activeTheme === 'kependudukan') {
    const field = activeMapMetric;
    if (field === 'ipm') {
      ranked.sort((a, b) => (b.ipm || 0) - (a.ipm || 0));
    } else {
      ranked.sort((a, b) => ((b.demo && b.demo[field]) || 0) - ((a.demo && a.demo[field]) || 0));
    }
  } else if (activeTheme === 'perekonomian') {
    const m = activeMapMetric;
    if (m === 'pdrb_kap' || m === 'klassen') ranked.sort((a, b) => ((b.eko && b.eko.pdrb_kap_jt) || 0) - ((a.eko && a.eko.pdrb_kap_jt) || 0));
    else if (m === 'laju_eko') ranked.sort((a, b) => ((b.eko && b.eko.laju_25) || 0) - ((a.eko && a.eko.laju_25) || 0));
    else ranked.sort((a, b) => ((b.eko && b.eko.adhb25_t) || 0) - ((a.eko && a.eko.adhb25_t) || 0));
  } else if (activeTheme === 'permukiman') {
    const m = activeMapMetric;
    if (m === 'air_minum') ranked.sort((a, b) => (b.air_minum_pct || 0) - (a.air_minum_pct || 0));
    else if (m === 'sanitasi') ranked.sort((a, b) => (b.sanitasi_pct || 0) - (a.sanitasi_pct || 0));
    else if (m === 'panjang_jalan') ranked.sort((a, b) => ((b.permukiman && b.permukiman.jalan_total) || 0) - ((a.permukiman && a.permukiman.jalan_total) || 0));
    else if (m === 'kondisi_jalan') ranked.sort((a, b) => ((b.permukiman && b.permukiman.jalan_mantap_pct) || 0) - ((a.permukiman && a.permukiman.jalan_mantap_pct) || 0));
    else ranked.sort((a, b) => ((b.permukiman && b.permukiman.backlog_pct) || 0) - ((a.permukiman && a.permukiman.backlog_pct) || 0));
  }
  const rankMap = new Map(ranked.map((w, i) => [w.kode, i + 1]));

  // Official BPS order (3201..3279) for 'Daftar 27 Kab/Kota'; ranked Top 5 for 'Top 5'
  let pool = listMode === 'all'
    ? [...DATA.wilayah].sort((a, b) => a.kode.localeCompare(b.kode))
    : ranked;

  let items = listMode === 'all' ? pool : pool.slice(0, 5);
  if (listMode === 'all' && searchQuery) {
    const q = searchQuery.toLowerCase();
    items = items.filter(w =>
      (w.nama_lengkap || w.nama).toLowerCase().includes(q) ||
      (w.ibukota && w.ibukota.nama.toLowerCase().includes(q))
    );
  }

  if (titleEl) {
    titleEl.textContent = listMode === 'all'
      ? 'Daftar 27 Kab/Kota'
      : (activeTheme === 'kependudukan'
        ? (DEMO_TITLES[activeMapMetric] || 'Top 5 Kependudukan')
        : activeTheme === 'perekonomian'
          ? (EKO_TITLES[activeMapMetric] || 'Top 5 Perekonomian')
          : activeTheme === 'permukiman'
            ? (PERM_TITLES[activeMapMetric] || 'Top 5 Permukiman')
            : 'Top 5 Pusat Pelayanan');
  }
  if (searchWrap) searchWrap.classList.toggle('hidden', listMode !== 'all');
  ol.classList.toggle('scrollable', listMode === 'all');

  if (!items.length) {
    ol.innerHTML = '<li class="muted" style="padding:10px;text-align:center">Wilayah tidak ditemukan</li>';
    return;
  }

  items.forEach((w, idx) => {
    const tierRank = (activeTheme === 'kependudukan' || activeTheme === 'perekonomian' || activeTheme === 'permukiman') ? (rankMap.get(w.kode) || 27) : w.peringkat;
    const displayNum = listMode === 'all' ? (pool.findIndex(x => x.kode === w.kode) + 1) : tierRank;
    const d = w.demo || {};
    const eko = w.eko || {};
    const pm = w.permukiman || {};
    let rightTop = fmtDec(w.skor);
    let rightSub = `SNI ${fmtDec(w.pemenuhan)}%`;
    let badgeBg = ORDE_BG[w.orde] || '#1e3a5f';

    if (activeTheme === 'permukiman') {
      badgeBg = tierRank <= 5 ? '#122b49' : tierRank <= 12 ? '#326396' : tierRank <= 20 ? '#6f94ba' : '#8ca9c9';
      if (activeMapMetric === 'air_minum') {
        rightTop = `${fmtDec(w.air_minum_pct || 0)}%`;
        rightSub = `Sanitasi ${fmtDec(w.sanitasi_pct || 0)}%`;
      } else if (activeMapMetric === 'sanitasi') {
        rightTop = `${fmtDec(w.sanitasi_pct || 0)}%`;
        rightSub = `Air ${fmtDec(w.air_minum_pct || 0)}%`;
      } else if (activeMapMetric === 'panjang_jalan') {
        rightTop = `${fmtInt(pm.jalan_total || 0)} km`;
        rightSub = `<span class="rank-pill">${fmtDec(pm.kepadatan_jalan || 0)}</span><span>km/km²</span>`;
      } else if (activeMapMetric === 'kondisi_jalan') {
        rightTop = `${fmtDec(pm.jalan_mantap_pct || 0)}%`;
        rightSub = `Aspal ${fmtDec(pm.jalan_aspal_pct || 0)}%`;
      } else {
        rightTop = `${fmtDec(pm.backlog_pct || 0)}%`;
        rightSub = `<span class="ico-lbl">${ico('home')}${fmtInt(pm.backlog_kk || 0)} KK</span>`;
      }
    } else if (activeTheme === 'perekonomian') {
      badgeBg = tierRank <= 5 ? '#122b49' : tierRank <= 12 ? '#326396' : tierRank <= 20 ? '#6f94ba' : '#8ca9c9';
      if (activeMapMetric === 'pdrb_kap') {
        rightTop = `Rp ${fmtDec(eko.pdrb_kap_jt || 0)} Jt`;
        rightSub = `ADHB Rp ${fmtDec(eko.adhb25_t || 0)} T`;
      } else if (activeMapMetric === 'laju_eko') {
        rightTop = fmtTriDec(eko.laju_25 || 0, '%');
        rightSub = `CAGR ${fmtTriDec(eko.cagr_21_25 || 0, '%')}`;
      } else if (activeMapMetric === 'dom_sektor') {
        rightTop = `${sekIco(eko.dom_kode)} ${eko.dom_nama || '—'}`;
        rightSub = `<span class="rank-pill">${fmtDec(eko.dom_pct || 0)}%</span><span>Rp ${fmtDec(eko.adhb25_t || 0)} T</span>`;
      } else if (activeMapMetric === 'klassen') {
        rightTop = `Kuadran ${w.klassen || 4}`;
        rightSub = `<span class="rank-pill">${fmtTriDec(eko.laju_25 || 0, '%')}</span><span>Rp ${fmtDec(eko.pdrb_kap_jt || 0)} Jt</span>`;
      } else {
        rightTop = `Rp ${fmtDec(eko.adhb25_t || 0)} T`;
        rightSub = `<span class="rank-pill" title="Kontribusi terhadap PDRB Provinsi Jawa Barat">${fmtDec(eko.share_jabar || 0)}%</span>`;
      }
    } else if (activeTheme === 'kependudukan') {
      badgeBg = tierRank <= 5 ? '#122b49' : tierRank <= 12 ? '#326396' : tierRank <= 20 ? '#6f94ba' : '#8ca9c9';
      if (activeMapMetric === 'kepadatan') {
        rightTop = `${fmtInt(d.kepadatan)}/km²`;
        rightSub = `<span class="rank-pill">${fmtDec(d.dist_pct)}%</span><span class="ico-lbl">${ico('users')}${fmtDec(w.penduduk / 1e6)} Jt</span>`;
      } else if (activeMapMetric === 'laju') {
        rightTop = fmtTriDec(d.laju || 0, '%');
        rightSub = `Dist. ${fmtDec(d.dist_pct)}%`;
      } else if (activeMapMetric === 'rasio_jk') {
        rightTop = fmtDec(d.rasio_jk);
        rightSub = `${fmtInt(d.kk)} KK`;
      } else if (activeMapMetric === 'tpt') {
        rightTop = `${fmtDec(d.tpt)}%`;
        rightSub = `TPAK ${fmtDec(d.tpak)}%`;
      } else if (activeMapMetric === 'umk') {
        rightTop = `Rp ${fmtDec((d.umk || 0) / 1e6)} Jt`;
        rightSub = `TPT ${fmtDec(d.tpt)}%`;
      } else if (activeMapMetric === 'ipm') {
        rightTop = fmtDec(w.ipm || 0);
        rightSub = `Miskin ${fmtDec(w.miskin_pct || 0)}%`;
      }
    }

    const li = document.createElement('li');
    li.className = `rank-item ${selectedW && selectedW.kode === w.kode ? 'active' : ''}`;
    li.dataset.kode = w.kode;
    li.innerHTML = `
      <div class="rank-left">
        <span class="rank-num" style="background:${badgeBg}" title="Peringkat #${tierRank}">${displayNum}</span>
        <span class="rank-name">${w.nama_lengkap || w.nama}</span>
      </div>
      <div class="rank-right">
        <span class="rank-skor">${rightTop}</span>
        <span class="rank-sni">${rightSub}</span>
      </div>
    `;
    li.addEventListener('mouseenter', () => {
      if (currentLevel === 1) {
        selectedW = w;
        adegan.selectWilayah(w);
        updateWilayahPreviewCard(w);
      }
    });
    li.addEventListener('click', () => goToDetail(w));
    ol.appendChild(li);
  });
}

function updateWilayahPreviewCard(w) {
  document.querySelectorAll('.rank-item').forEach(el => {
    el.classList.toggle('active', el.dataset.kode === w.kode);
  });

  const fullName = w.nama_lengkap || w.nama;
  const ordeEl = document.getElementById('sel-orde');
  const selRtrwWrap = document.getElementById('sel-rtrw-wrap');
  if (activeTheme === 'kependudukan') {
    const kepRank = getDemoRank(w, 'kepadatan');
    ordeEl.textContent = kepRank <= 5 ? 'Sangat Padat' : kepRank <= 13 ? 'Padat' : 'Moderat';
    ordeEl.style.background = kepRank <= 5 ? '#1e3a5f' : kepRank <= 13 ? '#3c6491' : '#6f94ba';
    if (selRtrwWrap) selRtrwWrap.classList.add('hidden');
  } else if (activeTheme === 'perekonomian') {
    const kCol = { 1: '#1e3a5f', 2: '#3c6491', 3: '#6f94ba', 4: '#8ca9c9' };
    ordeEl.textContent = `Klassen K${w.klassen || 4}`;
    ordeEl.style.background = kCol[w.klassen] || '#3c6491';
    if (selRtrwWrap) selRtrwWrap.classList.add('hidden');
  } else if (activeTheme === 'permukiman') {
    const pm = w.permukiman || {};
    const mantap = pm.jalan_mantap_pct || 80;
    ordeEl.textContent = mantap >= 90 ? 'Jalan Sangat Mantap' : mantap >= 80 ? 'Jalan Mantap' : 'Perlu Perbaikan';
    ordeEl.style.background = mantap >= 90 ? '#122b49' : mantap >= 80 ? '#326396' : '#6f94ba';
    if (selRtrwWrap) selRtrwWrap.classList.add('hidden');
  } else {
    ordeEl.textContent = ORDE_ROMAN[w.orde] || `Orde ${w.orde}`;
    ordeEl.style.background = ORDE_BG[w.orde] || '#7c95b0';
    if (selRtrwWrap) selRtrwWrap.classList.remove('hidden');
  }

  document.getElementById('sel-rtrw').textContent = `RTRW: ${w.rtrw}`;
  const selTip = document.getElementById('sel-rtrw-tip');
  if (selTip) selTip.innerHTML = RTRW_INFO[w.rtrw] || '';
  document.getElementById('sel-nama').textContent = fullName;
  const capTxt = (activeTheme === 'sentralitas' && w.ibukota) ? `Ibu kota: ${w.ibukota.nama} · ` : '';
  document.getElementById('sel-meta').textContent =
    `${capTxt}${fmtInt(w.penduduk)} jiwa · ${fmtDec(w.luas_km2)} km²`;

  document.getElementById('sel-skor').textContent = fmtDec(w.skor);
  document.getElementById('sel-rank').textContent = `#${w.peringkat} dari ${DATA.meta.jumlah_wilayah}`;
  document.getElementById('sel-sni').textContent = `${fmtDec(w.pemenuhan)}%`;
  document.getElementById('sel-defisit').textContent =
    w.defisit_jenis === 0 ? 'Semua jenis terpenuhi' : `${w.defisit_jenis} dari 10 jenis defisit`;

  const fill = document.getElementById('sel-bar-fill');
  const clamped = Math.min(w.pemenuhan, 150);
  fill.style.width = `${(clamped / 150) * 100}%`;
  fill.style.background = w.pemenuhan >= 100 ? '#1e3a5f' : w.pemenuhan >= 85 ? '#3c6491' : '#6f94ba';
  document.getElementById('sel-bar-txt').textContent = `${fmtDec(w.pemenuhan)}% vs 100% ideal`;

  const socioEl = document.getElementById('sel-socio');
  if (socioEl && w.ipm) {
    socioEl.innerHTML = `
      <div class="socio-chip"><span>IPM &amp; Miskin</span><strong>${fmtDec(w.ipm)}</strong><small>Miskin ${fmtDec(w.miskin_pct)}%</small></div>
      <div class="socio-chip"><span>PDRB / Kapita</span><strong>Rp ${fmtDec(w.pdrb_kapita_jt)} Jt</strong><small>Tumbuh +${fmtDec(w.laju_pdrb)}%</small></div>
      <div class="socio-chip"><span>Air &amp; Sanitasi</span><strong>${fmtDec(w.air_minum_pct)}%</strong><small>Sanitasi ${fmtDec(w.sanitasi_pct)}%</small></div>
      <div class="socio-chip"><span>Tenaga Dokter</span><strong>${fmtInt(w.dokter)}</strong><small>${fmtDec(w.dokter_10k)} / 10rb jiwa</small></div>
    `;
  }

  let worst = null;
  let best = null;
  for (const f of DATA.fasilitas) {
    const st = w.fasilitas[f.kode];
    if (!worst || st.pct < worst.st.pct) worst = { f, st };
    if (!best || st.skor > best.st.skor) best = { f, st };
  }
  const g1 = w.gravitasi_top3 && w.gravitasi_top3[0];
  const prioShort = (w.prioritas_label || '').replace('Prioritas ', 'P');
  const kvRows = [
    ['Kesesuaian RTRW', w.rtrw_status || 'Sesuai'],
    ['Prioritas', prioShort || '—'],
    ['Sentralitas Utama', best.f.nama],
    ['SNI Terendah', `${worst.f.nama} (${fmtDec(worst.st.pct)}%)`],
    ...(g1 ? [['Gravitasi #1', `${g1.nama} · ${fmtDec(g1.jarak_km)} km`]] : [])
  ];
  document.getElementById('sel-highlight').innerHTML = kvRows
    .map(([k, v]) => `<div class="kv-row"><span class="kv-k">${k}</span><span class="kv-v">${v}</span></div>`)
    .join('');

  document.getElementById('btn-open-detail').textContent = `Buka ${fullName} →`;

  // Also populate Kependudukan right card body
  const d = w.demo || {};
  const dpEl = document.getElementById('demo-penduduk');
  if (dpEl && d.laki) {
    const kepRank = getDemoRank(w, 'kepadatan');
    const popRank = getPendudukRank(w);
    const tptRank = getDemoRank(w, 'tpt');
    const umkRank = getDemoRank(w, 'umk');
    const totSex = Math.max(1, d.laki + d.perempuan);
    const pctL = (d.laki / totSex) * 100;
    const pctP = 100 - pctL;

    dpEl.textContent = fmtInt(w.penduduk);
    document.getElementById('demo-dist').textContent = `${fmtDec(d.dist_pct)}% dari Jabar (#${popRank})`;
    document.getElementById('demo-kepadatan').textContent = `${fmtInt(d.kepadatan)}/km²`;
    document.getElementById('demo-kep-rank').textContent = `#${kepRank} terpadat dari 27`;

    const sexTitle = document.getElementById('demo-sex-title');
    if (sexTitle) sexTitle.innerHTML = `${ico('users')} Sex Ratio (L / 100 P)`;
    document.getElementById('demo-rjk-txt').textContent = fmtDec(d.rasio_jk);
    document.getElementById('demo-bar-m').style.width = `${pctL.toFixed(1)}%`;
    document.getElementById('demo-bar-f').style.width = `${pctP.toFixed(1)}%`;
    document.getElementById('demo-laki-num').textContent = fmtInt(d.laki);
    document.getElementById('demo-laki-pct').textContent = `${fmtDec(pctL)}%`;
    document.getElementById('demo-perem-num').textContent = fmtInt(d.perempuan);
    document.getElementById('demo-perem-pct').textContent = `${fmtDec(pctP)}%`;

    document.getElementById('demo-chips').innerHTML = `
      <div class="socio-chip"><span class="ico-lbl">${ico('trending')} Laju Tumbuh</span><strong>+${fmtDec(d.laju)}%</strong><small>per tahun (2020–2025)</small></div>
      <div class="socio-chip"><span class="ico-lbl">${ico('home')} Kepala Keluarga</span><strong>${fmtInt(d.kk)}</strong><small>${fmtDec(d.jiwa_per_kk)} jiwa / KK</small></div>
      <div class="pair-chip">
        <div class="pair-chip-item"><span class="ico-lbl">${ico('briefcase')} TPT 2025</span><strong>${fmtDec(d.tpt)}%</strong></div>
        <div class="pair-chip-sep" aria-hidden="true"></div>
        <div class="pair-chip-item"><span class="ico-lbl">${ico('trending')} TPAK 2025</span><strong>${fmtDec(d.tpak)}%</strong></div>
      </div>
      <div class="socio-chip" style="grid-column: span 2"><span class="ico-lbl">${ico('wallet')} UMK 2026</span><strong>Rp ${fmtInt(d.umk)}</strong><small>Peringkat #${umkRank} tertinggi dari 27 Kab/Kota</small></div>
    `;

    const cleanBonus = (d.status_bonus || '').replace(/Window of Opportunity/i, 'Bonus Demografi');
    const demoKv = [
      ['Rasio Ketergantungan', d.dep_total ? `${fmtDec(d.dep_total)}% (${d.tipe_piramida || 'Stasioner'})` : '—'],
      ['Usia Produktif (15–64)', d.pct_produktif ? `${fmtDec(d.pct_produktif)}% · Lansia ${fmtDec(d.pct_lansia)}%` : '—'],
      ['Indeks Penuaan', d.indeks_penuaan ? `${fmtDec(d.indeks_penuaan)}${cleanBonus ? ` (${cleanBonus})` : ''}` : '—'],
      ['Peringkat UMK 2026', `#${umkRank} tertinggi`]
    ];
    document.getElementById('demo-highlight').innerHTML = demoKv
      .map(([k, v]) => `<div class="kv-row"><span class="kv-k">${k}</span><span class="kv-v">${v}</span></div>`)
      .join('');
    const btnDemoDet = document.getElementById('btn-open-demo-detail');
    if (btnDemoDet) btnDemoDet.textContent = `Buka Peta Kecamatan ${fullName} →`;
    const btnPir = document.getElementById('btn-open-piramida');
    if (btnPir) btnPir.textContent = `Piramida ${w.nama} ↗`;
  }

  // Also populate Perekonomian right card body
  const eko = w.eko || {};
  const ekoAdhbEl = document.getElementById('eko-adhb');
  if (ekoAdhbEl && eko.adhb25_t) {
    const adhbRank = [...DATA.wilayah].sort((a, b) => ((b.eko && b.eko.adhb25_t) || 0) - ((a.eko && a.eko.adhb25_t) || 0)).findIndex(x => x.kode === w.kode) + 1;
    document.getElementById('eko-lbl-1').innerHTML = `${ico('wallet')} PDRB ADHB 2025`;
    document.getElementById('eko-lbl-2').innerHTML = `${ico('users')} PDRB / Kapita`;
    ekoAdhbEl.textContent = `Rp ${fmtDec(eko.adhb25_t)} T`;
    document.getElementById('eko-share').textContent = `${fmtDec(eko.share_jabar)}% Jabar (#${adhbRank})`;
    document.getElementById('eko-kap').textContent = `Rp ${fmtDec(eko.pdrb_kap_jt)} Jt`;
    document.getElementById('eko-laju').innerHTML = `Laju 2025 ${fmtTriDec(eko.laju_25 || 0, '%')}`;

    document.getElementById('eko-dom-txt').textContent = `${eko.dom_nama} (${fmtDec(eko.dom_pct)}%)`;
    document.getElementById('eko-3sec-bar').innerHTML = `
      <div class="age-seg-muda" style="width:${eko.primer_pct}%"></div>
      <div class="age-seg-prod" style="width:${eko.sekunder_pct}%"></div>
      <div class="age-seg-lansia" style="width:${eko.tersier_pct}%"></div>
    `;
    document.getElementById('eko-3sec-leg').innerHTML = `
      <span>Primer <b>${fmtDec(eko.primer_pct)}%</b></span>
      <span>Sekunder <b>${fmtDec(eko.sekunder_pct)}%</b></span>
      <span>Tersier <b>${fmtDec(eko.tersier_pct)}%</b></span>
    `;

    const ssDT = (eko.ss_d || 0) / 1000;
    document.getElementById('eko-chips').innerHTML = `
      <div class="socio-chip"><span class="ico-lbl">${ico('star')} Basis &amp; Unggulan</span><strong>${eko.basis_count} / 17</strong><small>${eko.unggulan_count || 0} unggulan (SLQ &amp; DLQ &gt; 1)</small></div>
      <div class="socio-chip"><span class="ico-lbl">${ico('scale')} Diversifikasi (HHI)</span><strong>${(eko.hhi || 0).toFixed(2).replace('.', ',')}</strong><small>${eko.hhi_status || 'Sedang'}</small></div>
      <div class="socio-chip"><span class="ico-lbl">${ico('trending')} Daya Saing (D)</span><strong>${fmtTriDec(ssDT, ' T')}</strong><small>Shift-Share 2021–2025</small></div>
      <div class="socio-chip"><span class="ico-lbl">${ico('target')} Spesialisasi (IS)</span><strong>${(eko.indeks_spesialisasi || 0).toFixed(2).replace('.', ',')}</strong><small>0 = mirip Jabar</small></div>
    `;

    const ssNT = (eko.ss_n || 0) / 1000;
    const ssPT = (eko.ss_p || 0) / 1000;
    const ekoKv = [
      ['Tipologi Klassen', (w.klassen_label || '').replace('Kuadran ', 'K')],
      ['CAGR 2021–2025', `${fmtTriDec(eko.cagr_21_25 || 0, '%')} / tahun`],
      ['Provincial Share (N)', `${tri(ssNT)}Rp ${fmtDec(Math.abs(ssNT))} T`],
      ['Bauran Industri (P)', `${tri(ssPT)}Rp ${fmtDec(Math.abs(ssPT))} T`]
    ];
    document.getElementById('eko-highlight').innerHTML = ekoKv
      .map(([k, v]) => `<div class="kv-row"><span class="kv-k">${k}</span><span class="kv-v">${v}</span></div>`)
      .join('');
    const btnEkoDet = document.getElementById('btn-open-eko-detail');
    if (btnEkoDet) btnEkoDet.textContent = `Buka Diorama Sektor ${fullName} →`;
    const btnEkoMod = document.getElementById('btn-open-eko-modal');
    if (btnEkoMod) btnEkoMod.textContent = `Analisis Ekonomi ${w.nama} ↗`;
  }

  // Also populate Permukiman & Jalan right card body
  const pm = w.permukiman || {};
  const permMilikEl = document.getElementById('perm-milik');
  if (permMilikEl && pm.jalan_total !== undefined) {
    document.getElementById('perm-lbl-1').innerHTML = `${ico('home')} Milik Sendiri`;
    document.getElementById('perm-lbl-2').innerHTML = `${ico('map')} Panjang Jalan`;
    permMilikEl.textContent = `${fmtDec(pm.milik_sendiri_pct || 0)}%`;
    document.getElementById('perm-backlog').textContent = `Backlog ${fmtInt(pm.backlog_kk || 0)} KK (${fmtDec(pm.backlog_pct || 0)}%)`;
    document.getElementById('perm-jalan').textContent = `${fmtInt(pm.jalan_total || 0)} km`;
    document.getElementById('perm-kep-jalan').textContent = `Kepadatan ${fmtDec(pm.kepadatan_jalan || 0)} km/km²`;

    const jTot = Math.max(0.1, pm.jalan_total || 1);
    const pNas = ((pm.jalan_nasional || 0) / jTot) * 100;
    const pProv = ((pm.jalan_provinsi || 0) / jTot) * 100;
    const pKab = Math.max(0, 100 - pNas - pProv);
    document.getElementById('perm-jtot-txt').textContent = `${fmtInt(pm.jalan_total || 0)} km`;
    document.getElementById('perm-jalan-bar').innerHTML = `
      <div class="age-seg-prod" style="width:${pNas.toFixed(1)}%"></div>
      <div class="age-seg-muda" style="width:${pProv.toFixed(1)}%"></div>
      <div class="age-seg-lansia" style="width:${pKab.toFixed(1)}%"></div>
    `;
    document.getElementById('perm-jalan-leg').innerHTML = `
      <span>Nas <b>${fmtDec(pm.jalan_nasional || 0)}</b></span>
      <span>Prov <b>${fmtDec(pm.jalan_provinsi || 0)}</b></span>
      <span>Kab/Kota <b>${fmtInt(pm.jalan_kabkot || 0)} km</b></span>
    `;

    document.getElementById('perm-chips').innerHTML = `
      <div class="socio-chip"><span class="ico-lbl">${ico('drop')} Air Minum Layak</span><strong>${fmtDec(w.air_minum_pct || 0)}%</strong><small>rumah tangga (2025)</small></div>
      <div class="socio-chip"><span class="ico-lbl">${ico('building')} Sanitasi Layak</span><strong>${fmtDec(w.sanitasi_pct || 0)}%</strong><small>rumah tangga (2025)</small></div>
      <div class="socio-chip"><span class="ico-lbl">${ico('grid')} Luas ≥ 50 m²</span><strong>${fmtDec(pm.luas_ge50_pct || 0)}%</strong><small>≤19 m²: ${fmtDec(pm.luas_le19 || 0)}%</small></div>
      <div class="socio-chip"><span class="ico-lbl">${ico('trending')} Jalan Mantap</span><strong>${fmtDec(pm.jalan_mantap_pct || 0)}%</strong><small>Aspal ${fmtDec(pm.jalan_aspal_pct || 0)}%</small></div>
    `;

    const permKv = [
      ['Jalan Nasional', `${fmtDec(pm.jalan_nasional || 0)} km`],
      ['Jalan Provinsi', `${fmtDec(pm.jalan_provinsi || 0)} km`],
      ['Jalan Kab/Kota', `${fmtInt(pm.jalan_kabkot || 0)} km`],
      ['Rusak & Rusak Berat', `${fmtDec((pm.jalan_rusak || 0) + (pm.jalan_rusak_berat || 0))} km`]
    ];
    document.getElementById('perm-highlight').innerHTML = permKv
      .map(([k, v]) => `<div class="kv-row"><span class="kv-k">${k}</span><span class="kv-v">${v}</span></div>`)
      .join('');
    const btnPerm = document.getElementById('btn-open-perm-modal');
    if (btnPerm) btnPerm.textContent = `Buka Diorama Permukiman ${w.nama} →`;
  }
}

function getPermIndicators(w) {
  const pm = w.permukiman || {};
  const pmProv = (DATA && DATA.meta && DATA.meta.permukiman) || {};
  const provMilik = pmProv.milik_sendiri_pct || 83.64;
  const provAir = pmProv.air_minum_pct || 95.6;
  const provSan = pmProv.sanitasi_pct || 75.2;
  const provMantap = pmProv.jalan_mantap_pct || 84.8;
  const diffLbl = (v, ref) => {
    const d = v - ref;
    return d >= 0 ? `+${fmtDec(d)}% di atas Jabar` : `${fmtDec(Math.abs(d))}% di bawah Jabar`;
  };
  return [
    {
      kode: 'milik', ikon: 'home', nama: 'Hunian Milik Sendiri', kategori: 'Perumahan', warna: '#122b49',
      valShort: `${fmtDec(pm.milik_sendiri_pct || 0)}%`, barPct: pm.milik_sendiri_pct || 0,
      status: diffLbl(pm.milik_sendiri_pct || 0, provMilik),
      refLine: `Status kepemilikan & distribusi luas lantai rumah (rata-rata Jabar ${fmtDec(provMilik)}%)`,
      s1: ['Milik Sendiri', `${fmtDec(pm.milik_sendiri_pct || 0)}%`, 'rumah tangga'],
      s2: ['Kontrak / Sewa', `${fmtDec(pm.kontrak_sewa_pct || 0)}%`, `Lainnya ${fmtDec(pm.lainnya_milik_pct || 0)}%`],
      s3: ['Luas ≥ 50 m²', `${fmtDec(pm.luas_ge50_pct || 0)}%`, `150+ m²: ${fmtDec(pm.luas_150p || 0)}%`],
      s4: ['Luas ≤ 19 m²', `${fmtDec(pm.luas_le19 || 0)}%`, `20–49 m²: ${fmtDec(pm.luas_20_49 || 0)}%`],
      kv: [
        ['Luas ≤ 19 m²', `${fmtDec(pm.luas_le19 || 0)}%`],
        ['Luas 20–49 m²', `${fmtDec(pm.luas_20_49 || 0)}%`],
        ['Luas 50–99 m²', `${fmtDec(pm.luas_50_99 || 0)}%`],
        ['Luas ≥ 100 m²', `${fmtDec((pm.luas_100_149 || 0) + (pm.luas_150p || 0))}%`]
      ]
    },
    {
      kode: 'backlog', ikon: 'users', nama: 'Backlog Hunian', kategori: 'Perumahan', warna: '#326396',
      valShort: `${fmtDec(pm.backlog_pct || 0)}%`, barPct: Math.min(100, (pm.backlog_pct || 0) * 2.2),
      status: diffLbl(pm.backlog_pct || 0, 100 - provMilik),
      refLine: `Estimasi kebutuhan rumah (KK belum menempati rumah milik sendiri)`,
      s1: ['Backlog (%)', `${fmtDec(pm.backlog_pct || 0)}%`, 'belum milik sendiri'],
      s2: ['Estimasi KK', `${fmtInt(pm.backlog_kk || 0)}`, `dari ${fmtInt(pm.kk || 0)} KK`],
      s3: ['Kontrak / Sewa', `${fmtDec(pm.kontrak_sewa_pct || 0)}%`, 'rumah tangga'],
      s4: ['Bebas Sewa/Lain', `${fmtDec(pm.lainnya_milik_pct || 0)}%`, 'menumpang/dinas'],
      kv: [
        ['Total Kepala Keluarga', `${fmtInt(pm.kk || 0)} KK`],
        ['Estimasi Backlog', `${fmtInt(pm.backlog_kk || 0)} KK`],
        ['Rata-rata Backlog Jabar', `${fmtDec(100 - provMilik)}%`]
      ]
    },
    {
      kode: 'air', ikon: 'drop', nama: 'Air Minum Layak', kategori: 'Infrastruktur Dasar', warna: '#2c6da3',
      valShort: `${fmtDec(w.air_minum_pct || 0)}%`, barPct: w.air_minum_pct || 0,
      status: diffLbl(w.air_minum_pct || 0, provAir),
      refLine: `Persentase rumah tangga dengan akses sumber air minum layak (Jabar ${fmtDec(provAir)}%)`,
      s1: ['Air Layak 2025', `${fmtDec(w.air_minum_pct || 0)}%`, 'rumah tangga'],
      s2: ['Gap ke 100%', `${fmtDec(Math.max(0, 100 - (w.air_minum_pct || 0)))}%`, 'belum terlayani'],
      s3: ['Sanitasi Layak', `${fmtDec(w.sanitasi_pct || 0)}%`, 'rumah tangga'],
      s4: ['Penduduk', `${fmtDec(w.penduduk / 1e6)} Jt`, `${fmtInt(pm.kk || 0)} KK`],
      kv: [
        ['Akses Air Minum Layak', `${fmtDec(w.air_minum_pct || 0)}%`],
        ['Rata-rata Provinsi Jabar', `${fmtDec(provAir)}%`]
      ]
    },
    {
      kode: 'sanitasi', ikon: 'building', nama: 'Sanitasi Layak', kategori: 'Infrastruktur Dasar', warna: '#3b8265',
      valShort: `${fmtDec(w.sanitasi_pct || 0)}%`, barPct: w.sanitasi_pct || 0,
      status: diffLbl(w.sanitasi_pct || 0, provSan),
      refLine: `Persentase rumah tangga dengan akses fasilitas sanitasi layak (Jabar ${fmtDec(provSan)}%)`,
      s1: ['Sanitasi 2025', `${fmtDec(w.sanitasi_pct || 0)}%`, 'rumah tangga'],
      s2: ['Gap ke 100%', `${fmtDec(Math.max(0, 100 - (w.sanitasi_pct || 0)))}%`, 'belum layak'],
      s3: ['Air Minum', `${fmtDec(w.air_minum_pct || 0)}%`, 'rumah tangga'],
      s4: ['Kepadatan', `${fmtInt(w.kepadatan || 0)}`, 'jiwa / km²'],
      kv: [
        ['Akses Sanitasi Layak', `${fmtDec(w.sanitasi_pct || 0)}%`],
        ['Rata-rata Provinsi Jabar', `${fmtDec(provSan)}%`]
      ]
    },
    {
      kode: 'jalan', ikon: 'map', nama: 'Jaringan Jalan', kategori: 'Transportasi', warna: '#1e3a5f',
      valShort: `${fmtInt(pm.jalan_total || 0)} km`, barPct: Math.min(100, ((pm.jalan_total || 0) / 2500) * 100),
      status: `${fmtDec(pm.kepadatan_jalan || 0)} km/km²`,
      refLine: `Panjang jalan menurut tingkat kewenangan pemerintahan (non-tol)`,
      s1: ['Total Jalan', `${fmtInt(pm.jalan_total || 0)} km`, 'non-tol (2025*)'],
      s2: ['Jalan Nasional', `${fmtDec(pm.jalan_nasional || 0)} km`, 'kewenangan Pusat'],
      s3: ['Jalan Provinsi', `${fmtDec(pm.jalan_provinsi || 0)} km`, 'kewenangan Jabar'],
      s4: ['Jalan Kab/Kota', `${fmtInt(pm.jalan_kabkot || 0)} km`, `${fmtDec(pm.kepadatan_jalan || 0)} km/km²`],
      kv: [
        ['Jalan Nasional', `${fmtDec(pm.jalan_nasional || 0)} km`],
        ['Jalan Provinsi', `${fmtDec(pm.jalan_provinsi || 0)} km`],
        ['Jalan Kab/Kota', `${fmtInt(pm.jalan_kabkot || 0)} km`],
        ['Rasio / 10rb Jiwa', `${fmtDec(pm.jalan_per_10rb || 0)} km`]
      ]
    },
    {
      kode: 'kondisi', ikon: 'trending', nama: 'Kondisi Jalan Mantap', kategori: 'Transportasi', warna: '#5279a3',
      valShort: `${fmtDec(pm.jalan_mantap_pct || 0)}%`, barPct: pm.jalan_mantap_pct || 0,
      status: diffLbl(pm.jalan_mantap_pct || 0, provMantap),
      refLine: `Kondisi & jenis permukaan jalan Provinsi + Kab/Kota (Jabar ${fmtDec(provMantap)}%)`,
      s1: ['Jalan Mantap', `${fmtDec(pm.jalan_mantap_pct || 0)}%`, 'Baik + Sedang'],
      s2: ['Jalan Beraspal', `${fmtDec(pm.jalan_aspal_pct || 0)}%`, `${fmtInt(pm.jalan_aspal || 0)} km`],
      s3: ['Kondisi Baik', `${fmtInt(pm.jalan_baik || 0)} km`, `Sedang ${fmtInt(pm.jalan_sedang || 0)} km`],
      s4: ['Rusak & Berat', `${fmtDec((pm.jalan_rusak || 0) + (pm.jalan_rusak_berat || 0))} km`, `Berat ${fmtDec(pm.jalan_rusak_berat || 0)} km`],
      kv: [
        ['Baik', `${fmtDec(pm.jalan_baik || 0)} km`],
        ['Sedang', `${fmtDec(pm.jalan_sedang || 0)} km`],
        ['Rusak', `${fmtDec(pm.jalan_rusak || 0)} km`],
        ['Rusak Berat', `${fmtDec(pm.jalan_rusak_berat || 0)} km`]
      ]
    }
  ];
}

function renderPermDetailList(w) {
  const ul = document.getElementById('list-fasilitas');
  ul.innerHTML = '';
  document.getElementById('det-lens-hint').textContent = 'Hunian, Air, Sanitasi & Jalan';
  const items = getPermIndicators(w);
  for (const it of items) {
    const li = document.createElement('li');
    li.className = `fas-item ${it.kode === selectedFas ? 'active' : ''}`;
    li.dataset.kode = it.kode;
    li.innerHTML = `
      <div class="fas-top">
        <span class="fas-left">
          <span class="fas-ico-wrap" style="color:${it.warna}">${ico(it.ikon)}</span>
          <span class="fas-name">${it.nama}</span>
        </span>
        <span class="fas-val">${it.valShort}</span>
      </div>
      <div class="fas-bar-track">
        <div class="fas-bar-fill" style="width:${Math.min(100, it.barPct).toFixed(1)}%;background:${it.warna}"></div>
      </div>
    `;
    li.addEventListener('click', () => selectPermIndicator(it.kode));
    ul.appendChild(li);
  }
}

function selectPermIndicator(kode) {
  selectedFas = kode;
  adegan.selectFasilitas(kode);
  document.querySelectorAll('.fas-item').forEach(el => {
    el.classList.toggle('active', el.dataset.kode === kode);
  });
  const it = getPermIndicators(selectedW).find(x => x.kode === kode);
  if (!it) return;

  document.getElementById('fas-kat').textContent = it.kategori;
  const stBadge = document.getElementById('fas-status');
  stBadge.textContent = it.status;
  stBadge.className = 'status-badge badge-surplus';

  document.getElementById('fas-nama').textContent = it.nama;
  document.getElementById('fas-sni-ref').textContent = it.refLine;

  document.getElementById('fas-lbl-1').innerHTML = `${ico(it.ikon)} ${it.s1[0]}`;
  document.getElementById('fas-eks').textContent = it.s1[1];
  document.getElementById('fas-sub-1').textContent = it.s1[2];

  document.getElementById('fas-lbl-2').innerHTML = `${ico('target')} ${it.s2[0]}`;
  document.getElementById('fas-butuh').textContent = it.s2[1];
  document.getElementById('fas-sub-2').textContent = it.s2[2];

  document.getElementById('fas-lbl-3').innerHTML = `${ico('chart')} ${it.s3[0]}`;
  document.getElementById('fas-gap').textContent = it.s3[1];
  document.getElementById('fas-pct').textContent = it.s3[2];

  document.getElementById('fas-lbl-4').innerHTML = `${ico('scale')} ${it.s4[0]}`;
  document.getElementById('fas-skor').textContent = it.s4[1];
  document.getElementById('fas-rasio').textContent = it.s4[2];

  document.getElementById('fas-desc').innerHTML = `
    <div class="highlight-row" style="margin:0">
      ${it.kv.map(([k, v]) => `<div class="kv-row"><span class="kv-k">${k}</span><span class="kv-v">${v}</span></div>`).join('')}
    </div>
  `;
  document.getElementById('fas-note').textContent =
    'Klik model 3D di peta atau daftar 6 indikator permukiman di kiri untuk melihat rincian lainnya.';
}

function renderSektorList(w) {
  const ul = document.getElementById('list-fasilitas');
  ul.innerHTML = '';
  document.getElementById('det-lens-hint').textContent = 'Kontribusi PDRB ADHB 2025 & LQ';

  const sekMetaMap = new Map((DATA.sektor || []).map(s => [s.kode, s]));
  const allSek = (w.eko && w.eko.sektor) ? w.eko.sektor : [];
  const maxPct = Math.max(...allSek.map(s => s.pct), 1);
  const q = kecSearchQuery.toLowerCase();
  const visible = q
    ? allSek.filter(s => {
      const m = sekMetaMap.get(s.kode) || {};
      return (m.nama || '').toLowerCase().includes(q) || (m.singkat || '').toLowerCase().includes(q) || s.kode.toLowerCase().includes(q);
    })
    : allSek;

  if (!visible.length) {
    ul.innerHTML = '<li class="muted" style="padding:12px;text-align:center">Sektor tidak ditemukan</li>';
    return;
  }

  for (const s of visible) {
    const m = sekMetaMap.get(s.kode) || { nama: s.kode, singkat: s.kode, warna: '#3c6491' };
    const barPct = Math.min(100, (s.pct / maxPct) * 100);
    const valTxt = `Rp ${fmtDec(s.adhb25 / 1000)} T · ${fmtDec(s.pct)}%`;
    const li = document.createElement('li');
    li.className = `fas-item ${s.kode === selectedSekKode ? 'active' : ''}`;
    li.dataset.kode = s.kode;
    li.innerHTML = `
      <div class="fas-top">
        <span class="fas-left">
          <span class="fas-ico-wrap" style="color:${m.warna}">${sekIco(s.kode)}</span>
          <span class="fas-name">${s.kode} · ${m.singkat}</span>
        </span>
        <span class="fas-val">${valTxt}</span>
      </div>
      <div class="fas-bar-track">
        <div class="fas-bar-fill" style="width:${barPct.toFixed(1)}%;background:${s.basis ? '#122b49' : '#8bb2d6'}"></div>
      </div>
    `;
    li.addEventListener('click', () => selectSektorItem(s.kode));
    ul.appendChild(li);
  }
}

function selectSektorItem(kode) {
  if (!selectedW || !selectedW.eko) return;
  const allSek = selectedW.eko.sektor || [];
  let s = allSek.find(x => x.kode === kode);
  if (!s && kode === 'OTHER') s = allSek[8] || allSek[0];
  if (!s) return;

  selectedSekKode = s.kode;
  adegan.selectFasilitas(s.kode);
  document.querySelectorAll('.fas-item').forEach(el => {
    el.classList.toggle('active', el.dataset.kode === s.kode);
  });

  const sekMetaMap = new Map((DATA.sektor || []).map(x => [x.kode, x]));
  const m = sekMetaMap.get(s.kode) || { nama: s.kode, singkat: s.kode, kelompok: 'Ekonomi' };
  const rankIdx = allSek.findIndex(x => x.kode === s.kode) + 1;

  document.getElementById('fas-kat').textContent = `Sektor ${s.kode} · ${m.kelompok}`;
  const stBadge = document.getElementById('fas-status');
  const slqCls = s.slq_dlq || (s.basis ? 'Andalan' : 'Tertinggal');
  stBadge.textContent = slqCls;
  stBadge.className = `status-badge ${slqCls === 'Unggulan' || slqCls === 'Andalan' ? 'badge-surplus' : ''}`;

  document.getElementById('fas-nama').textContent = m.nama;
  document.getElementById('fas-sni-ref').textContent = `Kontributor #${rankIdx} dari 17 sektor di ${selectedW.nama_lengkap}`;

  document.getElementById('fas-lbl-1').innerHTML = `${ico('wallet')} PDRB ADHB 2025`;
  document.getElementById('fas-eks').textContent = `Rp ${fmtDec(s.adhb25 / 1000)} T`;
  document.getElementById('fas-sub-1').textContent = `${fmtDec(s.pct)}% dari PDRB`;

  document.getElementById('fas-lbl-2').innerHTML = `${ico('star')} SLQ &amp; DLQ`;
  document.getElementById('fas-butuh').textContent = s.lq.toFixed(2).replace('.', ',');
  document.getElementById('fas-sub-2').textContent = `DLQ ${(s.dlq ?? 1).toFixed(2).replace('.', ',')} · ${slqCls}`;

  document.getElementById('fas-lbl-3').innerHTML = `${ico('trending')} Tumbuh 21–25`;
  document.getElementById('fas-gap').innerHTML = fmtTriDec(s.growth_21_25 || 0, '%');
  document.getElementById('fas-pct').textContent = `ADHK Rp ${fmtDec(s.adhk25 / 1000)} T`;

  document.getElementById('fas-lbl-4').innerHTML = `${ico('target')} Daya Saing (D)`;
  document.getElementById('fas-skor').innerHTML = fmtTriInt(s.ss_d || 0, ' M');
  document.getElementById('fas-rasio').textContent = `${s.ss_cls}`;

  document.getElementById('fas-desc').innerHTML = `
    <div class="highlight-row" style="margin:0">
      <div class="kv-row"><span class="kv-k">Matriks SLQ × DLQ</span><span class="kv-v">${slqCls} (${s.lq.toFixed(2).replace('.', ',')} · ${(s.dlq ?? 1).toFixed(2).replace('.', ',')})</span></div>
      <div class="kv-row"><span class="kv-k">Provincial Share (N)</span><span class="kv-v">${tri(s.ss_n)}Rp ${fmtInt(Math.abs(s.ss_n))} M</span></div>
      <div class="kv-row"><span class="kv-k">Bauran Industri (P)</span><span class="kv-v">${tri(s.ss_p)}Rp ${fmtInt(Math.abs(s.ss_p))} M</span></div>
      <div class="kv-row"><span class="kv-k">Daya Saing Lokal (D)</span><span class="kv-v">${tri(s.ss_d)}Rp ${fmtInt(Math.abs(s.ss_d))} M</span></div>
    </div>
  `;
  document.getElementById('fas-note').textContent =
    'Klik model 3D sektor atau daftar 17 lapangan usaha di kiri untuk berpindah.';
}

function renderKecamatanList(w, kecList) {
  const ul = document.getElementById('list-fasilitas');
  ul.innerHTML = '';
  const hasPop = kecList.some(k => k.penduduk > 0);
  document.getElementById('det-lens-hint').textContent = hasPop
    ? 'Sebaran Penduduk per Kecamatan'
    : 'Batas Administratif & Luas (km²)';

  const sorted = [...kecList].sort((a, b) => hasPop
    ? ((b.penduduk || 0) - (a.penduduk || 0))
    : ((b.luas_km2 || 0) - (a.luas_km2 || 0))
  );
  const totPopKec = Math.max(1, sorted.reduce((s, x) => s + (x.penduduk || 0), 0));
  const totLuasKec = Math.max(0.1, sorted.reduce((s, x) => s + (x.luas_km2 || 0), 0));
  const maxVal = Math.max(...sorted.map(k => hasPop ? (k.penduduk || 1) : (k.luas_km2 || 1)), 1);

  const q = kecSearchQuery.toLowerCase();
  const visible = q ? sorted.filter(k => k.nama.toLowerCase().includes(q)) : sorted;

  if (!visible.length) {
    ul.innerHTML = '<li class="muted" style="padding:12px;text-align:center">Kecamatan tidak ditemukan</li>';
    return;
  }

  for (const k of visible) {
    const val = hasPop ? (k.penduduk || 0) : (k.luas_km2 || 0);
    const barPct = Math.min(100, (val / maxVal) * 100);
    const sharePct = hasPop ? ((k.penduduk || 0) / totPopKec) * 100 : ((k.luas_km2 || 0) / totLuasKec) * 100;
    const valTxt = hasPop ? `${fmtInt(k.penduduk)} · ${fmtDec(sharePct)}%` : `${fmtDec(k.luas_km2)} km² · ${fmtDec(sharePct)}%`;
    const li = document.createElement('li');
    li.className = `fas-item ${k.id === selectedKecId ? 'active' : ''}`;
    li.dataset.kode = k.id;
    li.innerHTML = `
      <div class="fas-top">
        <span class="fas-left">
          <i class="fas-dot" style="background:#3c6491"></i>
          <span class="fas-name">Kec. ${k.nama}</span>
        </span>
        <span class="fas-val">${valTxt}</span>
      </div>
      <div class="fas-bar-track">
        <div class="fas-bar-fill" style="width:${barPct.toFixed(1)}%;background:#1e3a5f"></div>
      </div>
    `;
    li.addEventListener('mouseenter', () => adegan.selectKecamatan(k.id));
    li.addEventListener('click', () => selectKecamatanItem(k, kecList));
    ul.appendChild(li);
  }
}

function selectKecamatanItem(kec, kecListArg) {
  if (!kec || !selectedW) return;
  selectedKecId = kec.id;
  adegan.selectKecamatan(kec.id);

  document.querySelectorAll('.fas-item').forEach(el => {
    el.classList.toggle('active', el.dataset.kode === kec.id);
  });

  const kecList = kecListArg || (KEC_DATA && KEC_DATA[selectedW.kode]) || [];
  const totLuas = Math.max(0.1, kecList.reduce((s, x) => s + (x.luas_km2 || 0), 0));
  const totPopKec = Math.max(1, kecList.reduce((s, x) => s + (x.penduduk || 0), 0));
  const luasPct = (kec.luas_km2 / totLuas) * 100;
  const popShare = kec.penduduk ? (kec.penduduk / totPopKec) * 100 : 0;
  const popRank = [...kecList].sort((a, b) => (b.penduduk || 0) - (a.penduduk || 0)).findIndex(x => x.id === kec.id) + 1;
  const kepRank = [...kecList].sort((a, b) => (b.kepadatan || 0) - (a.kepadatan || 0)).findIndex(x => x.id === kec.id) + 1;
  const luasRank = [...kecList].sort((a, b) => (b.luas_km2 || 0) - (a.luas_km2 || 0)).findIndex(x => x.id === kec.id) + 1;

  document.getElementById('fas-kat').textContent = `Kode ${kec.id}`;
  const stBadge = document.getElementById('fas-status');
  const densTier = (kec.kepadatan || 0) >= 8000 ? 'Sangat Padat' : (kec.kepadatan || 0) >= 2000 ? 'Padat' : (kec.kepadatan || 0) >= 800 ? 'Sedang' : 'Landai';
  stBadge.textContent = densTier;
  stBadge.className = 'status-badge badge-surplus';

  document.getElementById('fas-nama').textContent = `Kec. ${kec.nama}`;
  document.getElementById('fas-sni-ref').textContent = `${selectedW.nama_lengkap || selectedW.nama}`;

  document.getElementById('fas-lbl-1').innerHTML = `${ico('users')} Penduduk`;
  document.getElementById('fas-eks').textContent = kec.penduduk ? fmtInt(kec.penduduk) : '—';
  document.getElementById('fas-sub-1').textContent = `${fmtDec(popShare)}% dari total`;

  document.getElementById('fas-lbl-2').innerHTML = `${ico('grid')} Kepadatan`;
  document.getElementById('fas-butuh').textContent = kec.kepadatan ? fmtInt(kec.kepadatan) : '—';
  document.getElementById('fas-sub-2').textContent = 'jiwa / km²';

  document.getElementById('fas-lbl-3').innerHTML = `${ico('map')} Luas Wilayah`;
  document.getElementById('fas-gap').textContent = `${fmtDec(kec.luas_km2)}`;
  document.getElementById('fas-pct').textContent = `km² (${fmtDec(luasPct)}% luas)`;

  document.getElementById('fas-lbl-4').innerHTML = `${ico('trophy')} Peringkat Penduduk`;
  document.getElementById('fas-skor').textContent = `#${popRank}`;
  document.getElementById('fas-rasio').textContent = `dari ${kecList.length} kecamatan`;

  document.getElementById('fas-desc').innerHTML = `
    <div class="highlight-row" style="margin:0">
      <div class="kv-row"><span class="kv-k">Peringkat Kepadatan</span><span class="kv-v">#${kepRank} dari ${kecList.length}</span></div>
      <div class="kv-row"><span class="kv-k">Peringkat Luas</span><span class="kv-v">#${luasRank} dari ${kecList.length}</span></div>
    </div>
  `;

  document.getElementById('fas-note').textContent =
    'Klik kecamatan di peta 3D atau daftar kiri untuk berpindah.';
}

function getDemoIndicators(w) {
  const d = w.demo || {};
  const dm = (DATA && DATA.meta && DATA.meta.kependudukan) || {};
  const ipmRank = [...DATA.wilayah].sort((a, b) => (b.ipm || 0) - (a.ipm || 0)).findIndex(x => x.kode === w.kode) + 1;
  const kepRank = getDemoRank(w, 'kepadatan');
  const lajuRank = getDemoRank(w, 'laju');
  const rjkRank = getDemoRank(w, 'rasio_jk');
  const kkRank = getDemoRank(w, 'kk');
  const tptRank = getDemoRank(w, 'tpt');
  const umkRank = getDemoRank(w, 'umk');
  const totSex = Math.max(1, (d.laki || 0) + (d.perempuan || 0));
  const pctL = ((d.laki || 0) / totSex) * 100;

  return [
    {
      kode: 'kepadatan', nama: 'Kepadatan Penduduk', kategori: 'Distribusi Ruang', warna: '#1e3a5f',
      valShort: `${fmtInt(d.kepadatan)}/km²`,
      barPct: Math.min(100, (Math.log10(Math.max(250, d.kepadatan || 500)) - 2.3) / 2.0 * 100),
      refPct: ((Math.log10(1370) - 2.3) / 2.0) * 100,
      status: d.kepadatan >= 8000 ? 'Sangat Padat' : d.kepadatan >= 2000 ? 'Padat' : 'Moderat',
      statusOk: d.kepadatan < 8000,
      refLine: `Perbandingan terhadap rata-rata Provinsi Jawa Barat (1.370 jiwa/km²)`,
      s1: ['Kepadatan Wilayah', `${fmtInt(d.kepadatan)}`, 'jiwa per km²'],
      s2: ['Rata-rata Jabar', '1.370', 'jiwa per km²'],
      s3: ['Peringkat Kepadatan', `#${kepRank}`, 'dari 27 Kab/Kota'],
      s4: ['Porsi Penduduk', `${fmtDec(d.dist_pct)}%`, `${fmtInt(w.penduduk)} jiwa`],
      desc: d.kepadatan >= 4000
        ? 'Kepadatan sangat tinggi mencirikan kawasan perkotaan intensif yang membutuhkan pengendalian intensitas pemanfaatan ruang, transportasi massal, dan penyediaan RTH.'
        : 'Kepadatan moderat hingga rendah memberi ruang pengembangan kawasan permukiman dan aktivitas ekonomi baru secara lebih terencana.'
    },
    {
      kode: 'laju', nama: 'Laju Pertumbuhan', kategori: 'Dinamika Penduduk', warna: '#2d517b',
      valShort: `+${fmtDec(d.laju)}%/thn`,
      barPct: Math.min(100, ((d.laju || 0) / 1.6) * 100),
      refPct: (1.06 / 1.6) * 100,
      status: d.laju >= 1.2 ? 'Tumbuh Cepat' : d.laju >= 0.9 ? 'Moderat' : 'Landai',
      statusOk: d.laju <= 1.2,
      refLine: `Laju pertumbuhan tahunan 2020–2025 vs rata-rata Jawa Barat (+1,06%/thn)`,
      s1: ['Laju Wilayah', `+${fmtDec(d.laju)}%`, 'per tahun (2020–2025)'],
      s2: ['Rata-rata Jabar', '+1,06%', 'per tahun'],
      s3: ['Selisih vs Jabar', `${d.laju >= 1.06 ? '+' : ''}${fmtDec(d.laju - 1.06)}%`, `#${lajuRank} tercepat`],
      s4: ['Distribusi Jabar', `${fmtDec(d.dist_pct)}%`, `${fmtInt(w.penduduk)} jiwa`],
      desc: d.laju >= 1.15
        ? 'Pertumbuhan penduduk lebih cepat dari rata-rata provinsi (umumnya didorong migrasi masuk dan aglomerasi industri/suburban), sehingga proyeksi kebutuhan hunian & fasilitas publik harus antisipatif.'
        : 'Pertumbuhan penduduk relatif terkendali sehingga perencanaan layanan dasar dapat difokuskan pada peningkatan kualitas dan pemerataan.'
    },
    {
      kode: 'rasio_jk', nama: 'Komposisi Gender', kategori: 'Struktur Kelamin', warna: '#3c6491',
      valShort: `${fmtDec(d.rasio_jk)}`,
      barPct: Math.min(100, Math.max(15, ((d.rasio_jk - 98) / 8) * 100)),
      refPct: ((102.4 - 98) / 8) * 100,
      status: d.rasio_jk >= 103 ? 'Dominan Laki-laki' : 'Seimbang',
      statusOk: true,
      refLine: `Jumlah penduduk laki-laki per 100 perempuan (Jawa Barat: 102,4)`,
      s1: ['Laki-laki', fmtInt(d.laki), `${fmtDec(pctL)}% populasi`],
      s2: ['Perempuan', fmtInt(d.perempuan), `${fmtDec(100 - pctL)}% populasi`],
      s3: ['Rasio Jenis Kelamin', fmtDec(d.rasio_jk), `#${rjkRank} dari 27`],
      s4: ['Rata-rata Jabar', '102,4', 'L per 100 P'],
      desc: 'Rasio jenis kelamin di atas 100 menunjukkan jumlah penduduk laki-laki lebih besar dibanding perempuan; berguna untuk perencanaan layanan kesehatan ibu-anak, pendidikan, dan pasar tenaga kerja.'
    },
    {
      kode: 'kk', nama: 'Kepala Keluarga (KK)', kategori: 'Rumah Tangga', warna: '#4f7aa6',
      valShort: `${fmtInt(d.kk)} KK`,
      barPct: Math.min(100, ((d.jiwa_per_kk || 2.8) / 3.6) * 100),
      refPct: ((dm.jiwa_per_kk || 2.92) / 3.6) * 100,
      status: `${fmtDec(d.jiwa_per_kk)} jiwa/KK`,
      statusOk: true,
      refLine: `Basis perhitungan kebutuhan unit perumahan, air bersih, dan sanitasi rumah tangga`,
      s1: ['Jumlah KK', fmtInt(d.kk), 'rumah tangga (2025)'],
      s2: ['Ukuran Rumah Tangga', fmtDec(d.jiwa_per_kk), 'jiwa per KK'],
      s3: ['Rata-rata Jabar', fmtDec(dm.jiwa_per_kk || 2.92), 'jiwa per KK'],
      s4: ['Peringkat KK', `#${kkRank}`, 'terbanyak di Jabar'],
      desc: 'Jumlah Kepala Keluarga menjadi acuan langsung dalam perhitungan backlog perumahan, sambungan air minum layak, pengelolaan sampah domestik, dan prasarana lingkungan permukiman.'
    },
    {
      kode: 'tpt', nama: 'Pengangguran (TPT)', kategori: 'Ketenagakerjaan', warna: '#355c87',
      valShort: `${fmtDec(d.tpt)}%`,
      barPct: Math.min(100, ((d.tpt || 0) / 10) * 100),
      refPct: (6.77 / 10) * 100,
      status: d.tpt > 6.77 ? 'Di Atas Jabar' : 'Di Bawah Jabar',
      statusOk: d.tpt <= 6.77,
      refLine: `Tingkat Pengangguran Terbuka (Agustus 2025) vs Jawa Barat (6,77%)`,
      s1: ['TPT 2025', `${fmtDec(d.tpt)}%`, `#${tptRank} tertinggi`],
      s2: ['TPT Jawa Barat', '6,77%', 'Sakernas Agt 2025'],
      s3: ['TPAK 2025', `${fmtDec(d.tpak)}%`, `Jabar 67,0%`],
      s4: ['Selisih TPT', `${d.tpt >= 6.77 ? '+' : ''}${fmtDec(d.tpt - 6.77)}%`, 'vs rata-rata Jabar'],
      desc: d.tpt > 6.77
        ? 'TPT di atas rata-rata provinsi menandakan tingginya persaingan pasar kerja atau ketidakcocokan keterampilan (skill mismatch), sering ditemui di koridor industri & perkotaan dengan migrasi pencari kerja tinggi.'
        : 'TPT relatif lebih rendah dari rata-rata provinsi, mencerminkan penyerapan tenaga kerja lokal (termasuk sektor informal/pertanian/jasa) yang cukup baik.'
    },
    {
      kode: 'ipm', nama: 'IPM & UMK 2026', kategori: 'Pembangunan Manusia', warna: '#1e3a5f',
      valShort: `IPM ${fmtDec(w.ipm)}`,
      barPct: Math.min(100, Math.max(10, ((w.ipm - 65) / 20) * 100)),
      refPct: ((75.9 - 65) / 20) * 100,
      status: w.ipm >= 80 ? 'Sangat Tinggi' : w.ipm >= 76 ? 'Tinggi' : 'Menengah',
      statusOk: w.ipm >= 75.9,
      refLine: `Indeks Pembangunan Manusia 2025, Kemiskinan & Upah Minimum 2026`,
      s1: ['IPM 2025', fmtDec(w.ipm), `#${ipmRank} dari 27`],
      s2: ['UMK 2026', `Rp ${fmtDec(d.umk / 1e6)} Jt`, `Rp ${fmtInt(d.umk)} (#${umkRank})`],
      s3: ['Kemiskinan', `${fmtDec(w.miskin_pct)}%`, 'penduduk miskin'],
      s4: ['Air & Sanitasi', `${fmtDec(w.air_minum_pct)}%`, `Sanitasi ${fmtDec(w.sanitasi_pct)}%`],
      desc: 'IPM merangkum capaian kesehatan, pendidikan, dan standar hidup penduduk. Disandingkan dengan UMK 2026 dan tingkat kemiskinan, indikator ini memetakan kualitas SDM dan daya beli wilayah.'
    }
  ];
}

function renderDemoDetailList(w) {
  const ul = document.getElementById('list-fasilitas');
  ul.innerHTML = '';
  document.getElementById('det-lens-hint').textContent = 'vs Rata-rata Provinsi Jabar';

  const items = getDemoIndicators(w);
  for (const it of items) {
    const li = document.createElement('li');
    li.className = `fas-item ${it.kode === selectedFas ? 'active' : ''}`;
    li.dataset.kode = it.kode;
    li.innerHTML = `
      <div class="fas-top">
        <span class="fas-left">
          <i class="fas-dot" style="background:${it.warna}"></i>
          <span class="fas-name">${it.nama}</span>
        </span>
        <span class="fas-val">${it.valShort}</span>
      </div>
      <div class="fas-bar-track">
        <div class="fas-bar-fill" style="width:${it.barPct.toFixed(1)}%;background:${it.warna}"></div>
        <span class="fas-bar-sni-mark" style="left:${it.refPct.toFixed(1)}%" title="Rata-rata Provinsi Jawa Barat"></span>
      </div>
    `;
    li.addEventListener('click', () => selectDemoIndicator(it.kode));
    ul.appendChild(li);
  }
}

function selectDemoIndicator(kode) {
  selectedFas = kode;
  adegan.selectFasilitas(kode);

  document.querySelectorAll('.fas-item').forEach(el => {
    el.classList.toggle('active', el.dataset.kode === kode);
  });

  const it = getDemoIndicators(selectedW).find(x => x.kode === kode);
  if (!it) return;

  document.getElementById('fas-kat').textContent = it.kategori;
  const stBadge = document.getElementById('fas-status');
  stBadge.textContent = it.status;
  stBadge.className = `status-badge ${it.statusOk ? 'badge-surplus' : 'badge-defisit'}`;

  document.getElementById('fas-nama').textContent = it.nama;
  document.getElementById('fas-sni-ref').textContent = it.refLine;

  document.getElementById('fas-lbl-1').textContent = it.s1[0];
  document.getElementById('fas-eks').textContent = it.s1[1];
  document.getElementById('fas-sub-1').textContent = it.s1[2];

  document.getElementById('fas-lbl-2').textContent = it.s2[0];
  document.getElementById('fas-butuh').textContent = it.s2[1];
  document.getElementById('fas-sub-2').textContent = it.s2[2];

  document.getElementById('fas-lbl-3').textContent = it.s3[0];
  document.getElementById('fas-gap').textContent = it.s3[1];
  document.getElementById('fas-pct').textContent = it.s3[2];

  document.getElementById('fas-lbl-4').textContent = it.s4[0];
  document.getElementById('fas-skor').textContent = it.s4[1];
  document.getElementById('fas-rasio').textContent = it.s4[2];

  document.getElementById('fas-desc').textContent = it.desc;
  document.getElementById('fas-note').textContent =
    'Klik menara 3D pada peta wilayah atau daftar indikator di kiri untuk melihat rincian demografi lainnya.';
}

// =========================================================================
// LEVEL 2: 10 FACILITIES LIST & DETAIL CARD
// =========================================================================
function renderFasilitasList() {
  const ul = document.getElementById('list-fasilitas');
  ul.innerHTML = '';
  document.getElementById('det-lens-hint').textContent = LENS_HINTS[activeLens];

  const maxSkor = Math.max(...DATA.fasilitas.map(f => selectedW.fasilitas[f.kode].skor), 1);
  const maxLogN = Math.max(...DATA.fasilitas.map(f => Math.log10(selectedW.fasilitas[f.kode].n + 1)), 1);
  const maxRasio = Math.max(...DATA.fasilitas.map(f => Math.log10(selectedW.fasilitas[f.kode].rasio + 1)), 1);

  for (const f of DATA.fasilitas) {
    const st = selectedW.fasilitas[f.kode];
    let valHtml = '';
    let barPct = 0;
    let barCol = '#1e3a5f';
    let showSniMark = false;

    if (activeLens === 'gap') {
      const cls = st.gap >= 0 ? 'txt-surplus' : 'txt-defisit';
      valHtml = `<span class="fas-val ${cls}">${tri(st.gap)}${fmtInt(Math.abs(st.gap))} (${fmtDec(st.pct)}%)</span>`;
      barPct = Math.min(100, (Math.min(st.pct, 160) / 160) * 100);
      barCol = st.gap >= 0 ? '#1e3a5f' : '#7c95b0';
      showSniMark = true;
    } else if (activeLens === 'skor') {
      valHtml = `<span class="fas-val">${fmtDec(st.skor)}</span>`;
      barPct = Math.min(100, (st.skor / maxSkor) * 100);
      barCol = '#1e3a5f';
    } else if (activeLens === 'eksisting') {
      valHtml = `<span class="fas-val">${fmtInt(st.n)} unit</span>`;
      barPct = Math.min(100, (Math.log10(st.n + 1) / maxLogN) * 100);
      barCol = '#3c6491';
    } else {
      valHtml = `<span class="fas-val">${fmtDec(st.rasio)}</span>`;
      barPct = Math.min(100, (Math.log10(st.rasio + 1) / maxRasio) * 100);
      barCol = '#3c6491';
    }

    const li = document.createElement('li');
    li.className = `fas-item ${f.kode === selectedFas ? 'active' : ''}`;
    li.dataset.kode = f.kode;
    li.innerHTML = `
      <div class="fas-top">
        <span class="fas-left">
          <span class="fas-ico-wrap" style="color:${f.warna}">${fasIco(f.kode)}</span>
          <span class="fas-name">${f.nama}</span>
        </span>
        ${valHtml}
      </div>
      <div class="fas-bar-track">
        <div class="fas-bar-fill" style="width:${barPct.toFixed(1)}%;background:${barCol}"></div>
        ${showSniMark ? '<span class="fas-bar-sni-mark" title="Target Ideal SNI 100%"></span>' : ''}
      </div>
    `;
    li.addEventListener('click', () => selectFasilitas(f.kode));
    ul.appendChild(li);
  }
}

function selectFasilitas(kode) {
  selectedFas = kode;
  adegan.selectFasilitas(kode);

  document.querySelectorAll('.fas-item').forEach(el => {
    el.classList.toggle('active', el.dataset.kode === kode);
  });

  const f = DATA.fasilitas.find(x => x.kode === kode);
  const st = selectedW.fasilitas[kode];
  const fullName = selectedW.nama_lengkap || selectedW.nama;

  document.getElementById('fas-kat').textContent = f.kategori;
  const stBadge = document.getElementById('fas-status');
  if (st.gap >= 0) {
    stBadge.textContent = 'Memenuhi / Surplus';
    stBadge.className = 'status-badge status-surplus';
  } else {
    stBadge.textContent = 'Defisit SNI';
    stBadge.className = 'status-badge status-defisit';
  }

  document.getElementById('fas-nama').textContent = f.nama;
  document.getElementById('fas-sni-ref').textContent = `Standar SNI 03-1733-2004: 1 unit per ${fmtInt(f.sni)} jiwa`;

  document.getElementById('fas-eks').textContent = fmtInt(st.n);
  document.getElementById('fas-butuh').textContent = fmtInt(st.butuh);

  const gapEl = document.getElementById('fas-gap');
  gapEl.innerHTML = fmtTriInt(st.gap);
  gapEl.className = `stat-num ${st.gap >= 0 ? 'txt-surplus' : 'txt-defisit'}`;

  document.getElementById('fas-pct').textContent = `${fmtDec(st.pct)}% terpenuhi`;
  document.getElementById('fas-skor').textContent = fmtDec(st.skor);
  document.getElementById('fas-rasio').textContent = `${fmtDec(st.rasio)} / 100rb jiwa`;

  const note = st.gap >= 0
    ? `${fullName} memiliki surplus ${fmtInt(st.gap)} unit ${f.nama} di atas ambang penduduk pendukung SNI, berpotensi melayani wilayah sekitar (hinterland).`
    : `${fullName} masih membutuhkan sekitar ${fmtInt(Math.abs(st.gap))} unit ${f.nama} tambahan untuk mencapai standar pelayanan ideal SNI.`;
  document.getElementById('fas-note').textContent = note;
  document.getElementById('fas-desc').textContent = FAS_DESC[kode] || '';
}

function bindControls() {
  document.getElementById('btn-open-detail').addEventListener('click', () => {
    if (selectedW) goToDetail(selectedW);
  });

  document.querySelectorAll('.mini-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.mini-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      listMode = tab.dataset.listMode;
      renderTop5();
    });
  });

  const searchInput = document.getElementById('wilayah-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim();
      renderTop5();
    });
  }

  const kecSearchInput = document.getElementById('kec-search');
  if (kecSearchInput) {
    kecSearchInput.addEventListener('input', (e) => {
      kecSearchQuery = e.target.value.trim();
      if (activeTheme === 'perekonomian' && selectedW) {
        renderSektorList(selectedW);
      } else if (selectedW && KEC_DATA && KEC_DATA[selectedW.kode]) {
        renderKecamatanList(selectedW, KEC_DATA[selectedW.kode]);
      }
    });
  }

  // Collapsible left & right panels (mobile/tablet starts with left drawer closed so map stays wide open!)
  const isCompact = window.innerWidth <= 768;
  const panelHidden = { left: isCompact, right: false };
  const syncSidePanels = () => {
    document.querySelectorAll('.panel-left').forEach(p => p.classList.toggle('panel-hidden', panelHidden.left));
    document.querySelectorAll('.panel-right').forEach(p => p.classList.toggle('panel-hidden', panelHidden.right));
    document.querySelectorAll('.right-col-stack').forEach(p => p.classList.toggle('panel-hidden', panelHidden.right));
    document.getElementById('reopen-left').classList.toggle('hidden', !panelHidden.left);
    document.getElementById('reopen-right').classList.toggle('hidden', !panelHidden.right);
  };
  syncSidePanels();
  document.querySelectorAll('.panel-hide-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      panelHidden[btn.dataset.toggleSide] = true;
      syncSidePanels();
    });
  });
  document.getElementById('reopen-left').addEventListener('click', () => { panelHidden.left = false; syncSidePanels(); });
  document.getElementById('reopen-right').addEventListener('click', () => { panelHidden.right = false; syncSidePanels(); });

  // Tap/click support for info-icon tooltips (especially for touch & keyboard users)
  document.addEventListener('click', (e) => {
    const icon = e.target.closest('.info-icon');
    document.querySelectorAll('.info-icon.open').forEach(el => {
      if (el !== icon) el.classList.remove('open');
    });
    if (icon) {
      e.stopPropagation();
      icon.classList.toggle('open');
    }
  });

  document.getElementById('btn-back-level').addEventListener('click', () => {
    if (currentLevel === 2) goToOverview();
  });

  const btnReset = document.getElementById('btn-reset-root');
  const btnView2d = document.getElementById('btn-view-2d');
  const sync2dBtn = (is2d) => {
    if (!btnView2d) return;
    btnView2d.textContent = is2d ? '◈ 3D' : '⊞ 2D';
    btnView2d.classList.toggle('active-pill', is2d);
    btnView2d.title = is2d
      ? 'Kembalikan sudut pandang peta 3D miring'
      : 'Ubah sudut pandang peta ke tampilan datar 2D dari atas';
  };
  if (btnView2d) {
    btnView2d.addEventListener('click', () => {
      const next = !adegan.isTopDown;
      adegan.setTopDown(next);
      sync2dBtn(next);
    });
  }
  const btnCompass = document.getElementById('map-compass');
  if (btnCompass) {
    btnCompass.addEventListener('click', () => adegan.snapNorth());
  }
  if (btnReset) {
    btnReset.disabled = false;
    btnReset.title = 'Reset sudut pandang & zoom kamera';
    btnReset.addEventListener('click', () => {
      adegan.resetView();
      sync2dBtn(false);
    });
  }

  const btnGrav = document.getElementById('btn-gravity-toggle');
  if (btnGrav) {
    btnGrav.addEventListener('click', () => {
      const next = !adegan.gravityEnabled;
      adegan.setGravityVisible(next);
      btnGrav.textContent = next ? 'Gravitasi: ON' : 'Gravitasi: OFF';
      btnGrav.classList.toggle('active-pill', next);
    });
  }

  const modal = document.getElementById('pwk-modal');
  const openSummaryModal = async (forceMode = null, scopeRegion = null) => {
    const mode = forceMode || activeTheme;
    const isDemo = mode === 'kependudukan';
    const isEko = mode === 'perekonomian';
    const isPerm = mode === 'permukiman';
    document.getElementById('pwk-modal-grid').classList.toggle('hidden', isDemo || isEko || isPerm);
    document.getElementById('demo-modal-grid').classList.toggle('hidden', !isDemo);
    const ekoGrid = document.getElementById('eko-modal-grid');
    if (ekoGrid) ekoGrid.classList.toggle('hidden', !isEko);
    const permGrid = document.getElementById('perm-modal-grid');
    if (permGrid) permGrid.classList.toggle('hidden', !isPerm);

    if (isDemo) {
      const targetW = scopeRegion || (currentLevel === 2 ? selectedW : null);
      if (targetW) await ensureKecData();
      renderDemoModal(targetW);
    } else if (isEko) {
      const targetW = scopeRegion || (currentLevel === 2 ? selectedW : null);
      renderEkoModal(targetW);
    } else if (isPerm) {
      const targetW = scopeRegion || null;
      renderPermModal(targetW);
    } else {
      document.getElementById('pwk-modal-title').textContent = 'Ringkasan Struktur Wilayah Jawa Barat';
      document.getElementById('pwk-modal-sub').textContent = 'Sintesis Skalogram Marshall, Rank-Size Rule (Zipf), Kesesuaian RTRW Perda 9/2022, Prioritas Intervensi & Model Gravitasi.';
      renderPwkModal();
    }
    modal.classList.remove('hidden');
  };

  document.getElementById('btn-pwk-modal').addEventListener('click', () => openSummaryModal(null, null));
  const btnDemoDetail = document.getElementById('btn-open-demo-detail');
  if (btnDemoDetail) btnDemoDetail.addEventListener('click', () => { if (selectedW) goToDetail(selectedW); });
  const btnPiramida = document.getElementById('btn-open-piramida');
  if (btnPiramida) btnPiramida.addEventListener('click', () => openSummaryModal('kependudukan', selectedW));
  const btnEkoDetail = document.getElementById('btn-open-eko-detail');
  if (btnEkoDetail) btnEkoDetail.addEventListener('click', () => { if (selectedW) goToDetail(selectedW); });
  const btnEkoModal = document.getElementById('btn-open-eko-modal');
  if (btnEkoModal) btnEkoModal.addEventListener('click', () => openSummaryModal('perekonomian', selectedW));
  const btnPermModal = document.getElementById('btn-open-perm-modal');
  if (btnPermModal) btnPermModal.addEventListener('click', () => { if (selectedW) goToDetail(selectedW); });
  document.getElementById('btn-close-pwk').addEventListener('click', () => modal.classList.add('hidden'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.add('hidden');
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.classList.contains('hidden')) {
      modal.classList.add('hidden');
    }
  });

  const applyMapMetric = (m) => {
    activeMapMetric = m;
    themeMetric[activeTheme] = m;
    adegan.setMapMetric(m);

    const activeGroup = activeTheme === 'kependudukan'
      ? document.getElementById('mode-kependudukan')
      : activeTheme === 'perekonomian'
        ? document.getElementById('mode-perekonomian')
        : activeTheme === 'permukiman'
          ? document.getElementById('mode-permukiman')
          : document.getElementById('mode-sentralitas');
    activeGroup.querySelectorAll('.toggle-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mapMetric === m);
    });

    const legTitle = document.getElementById('legend-title');
    const legGrid = document.getElementById('legend-grid');
    if (m === 'pemenuhan') {
      legTitle.textContent = 'Status Pemenuhan SNI';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ 115% Surplus</span>
        <span class="leg-item"><i class="dot orde-2"></i>100–114% Ideal</span>
        <span class="leg-item"><i class="dot orde-3"></i>85–99% Sedang</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 85% Defisit</span>
      `;
    } else if (m === 'rtrw') {
      legTitle.textContent = 'Kesesuaian RTRW (Perda 9/2022)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>Sesuai</span>
        <span class="leg-item"><i class="dot orde-2"></i>Melebihi Peran</span>
        <span class="leg-item"><i class="dot orde-4"></i>Perlu Penguatan</span>
      `;
    } else if (m === 'prioritas') {
      legTitle.textContent = 'Prioritas Intervensi';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>P1 · Mendesak</span>
        <span class="leg-item"><i class="dot orde-2"></i>P2 · Pemerataan</span>
        <span class="leg-item"><i class="dot orde-3"></i>P3 · Optimalisasi</span>
        <span class="leg-item"><i class="dot orde-4"></i>P4 · Terkendali</span>
      `;
    } else if (m === 'klassen') {
      legTitle.textContent = 'Tipologi Klassen (PDRB 2025)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>K1 · Maju Cepat</span>
        <span class="leg-item"><i class="dot orde-2"></i>K2 · Maju Tertekan</span>
        <span class="leg-item"><i class="dot orde-3"></i>K3 · Berkembang</span>
        <span class="leg-item"><i class="dot orde-4"></i>K4 · Tertinggal</span>
      `;
    } else if (m === 'ipm') {
      legTitle.textContent = 'Indeks Pembangunan Manusia (2025)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ 80 (Sangat Tinggi)</span>
        <span class="leg-item"><i class="dot orde-2"></i>76–79,9 (Tinggi)</span>
        <span class="leg-item"><i class="dot orde-3"></i>73–75,9 (Menengah+)</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 73 (Menengah)</span>
      `;
    } else if (m === 'kepadatan') {
      legTitle.textContent = 'Kepadatan Penduduk (Jiwa/km²)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ 8.000</span>
        <span class="leg-item"><i class="dot orde-2"></i>2.000–7.999</span>
        <span class="leg-item"><i class="dot orde-3"></i>1.000–1.999</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 1.000</span>
      `;
    } else if (m === 'laju') {
      legTitle.textContent = 'Laju Pertumbuhan (%/Tahun)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ 1,25%</span>
        <span class="leg-item"><i class="dot orde-2"></i>1,05–1,24%</span>
        <span class="leg-item"><i class="dot orde-3"></i>0,85–1,04%</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 0,85%</span>
      `;
    } else if (m === 'rasio_jk') {
      legTitle.textContent = 'Rasio Jenis Kelamin (L / 100 P)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ 104,0</span>
        <span class="leg-item"><i class="dot orde-2"></i>102,5–103,9</span>
        <span class="leg-item"><i class="dot orde-3"></i>101,0–102,4</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 101,0</span>
      `;
    } else if (m === 'tpt') {
      legTitle.textContent = 'Pengangguran Terbuka (TPT 2025)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ 7,8%</span>
        <span class="leg-item"><i class="dot orde-2"></i>6,8–7,7%</span>
        <span class="leg-item"><i class="dot orde-3"></i>5,5–6,7%</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 5,5%</span>
      `;
    } else if (m === 'umk') {
      legTitle.textContent = 'UMK Provinsi Jawa Barat (2026)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ Rp 5,0 Jt</span>
        <span class="leg-item"><i class="dot orde-2"></i>Rp 3,8–4,9 Jt</span>
        <span class="leg-item"><i class="dot orde-3"></i>Rp 2,8–3,7 Jt</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; Rp 2,8 Jt</span>
      `;
    } else if (m === 'pdrb_adhb') {
      legTitle.textContent = 'PDRB ADHB 2025 (Rp Triliun)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ Rp 200 T</span>
        <span class="leg-item"><i class="dot orde-2"></i>Rp 100–199 T</span>
        <span class="leg-item"><i class="dot orde-3"></i>Rp 50–99 T</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; Rp 50 T</span>
      `;
    } else if (m === 'pdrb_kap') {
      legTitle.textContent = 'PDRB / Kapita 2025 (Rp Juta)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ Rp 100 Jt</span>
        <span class="leg-item"><i class="dot orde-2"></i>Rp 60–99 Jt</span>
        <span class="leg-item"><i class="dot orde-3"></i>Rp 35–59 Jt</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; Rp 35 Jt</span>
      `;
    } else if (m === 'laju_eko') {
      legTitle.textContent = 'Laju Pertumbuhan Ekonomi 2025';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ 5,5% Cepat</span>
        <span class="leg-item"><i class="dot orde-2"></i>5,0–5,4% Tinggi</span>
        <span class="leg-item"><i class="dot orde-3"></i>4,5–4,9% Sedang</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 4,5% Moderat</span>
      `;
    } else if (m === 'dom_sektor') {
      legTitle.textContent = 'Sektor Ekonomi Dominan (2025)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>${ico('factory')} Industri (C)</span>
        <span class="leg-item"><i class="dot orde-2"></i>${ico('shop')} Perdagangan (G)</span>
        <span class="leg-item"><i class="dot orde-3"></i>${ico('leaf')} Pertanian (A)</span>
        <span class="leg-item"><i class="dot orde-4"></i>${ico('building')} Jasa / Lainnya</span>
      `;
    } else if (m === 'hunian') {
      legTitle.textContent = 'Backlog Kepemilikan Rumah (%)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ 28%</span>
        <span class="leg-item"><i class="dot orde-2"></i>18–27,9%</span>
        <span class="leg-item"><i class="dot orde-3"></i>12–17,9%</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 12%</span>
      `;
    } else if (m === 'air_minum') {
      legTitle.textContent = 'Akses Air Minum Layak (%)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ 95%</span>
        <span class="leg-item"><i class="dot orde-2"></i>90–94,9%</span>
        <span class="leg-item"><i class="dot orde-3"></i>85–89,9%</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 85%</span>
      `;
    } else if (m === 'sanitasi') {
      legTitle.textContent = 'Akses Sanitasi Layak (%)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ 90%</span>
        <span class="leg-item"><i class="dot orde-2"></i>80–89,9%</span>
        <span class="leg-item"><i class="dot orde-3"></i>70–79,9%</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 70%</span>
      `;
    } else if (m === 'panjang_jalan') {
      legTitle.textContent = 'Total Panjang Jalan (km)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ 2.000 km</span>
        <span class="leg-item"><i class="dot orde-2"></i>1.200–1.999</span>
        <span class="leg-item"><i class="dot orde-3"></i>700–1.199</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 700 km</span>
      `;
    } else if (m === 'kondisi_jalan') {
      legTitle.textContent = 'Kondisi Jalan Mantap (%)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ 92%</span>
        <span class="leg-item"><i class="dot orde-2"></i>85–91,9%</span>
        <span class="leg-item"><i class="dot orde-3"></i>75–84,9%</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 75%</span>
      `;
    } else {
      legTitle.textContent = 'Hirarki Pusat Pelayanan';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>Orde I</span>
        <span class="leg-item"><i class="dot orde-2"></i>Orde II</span>
        <span class="leg-item"><i class="dot orde-3"></i>Orde III</span>
        <span class="leg-item"><i class="dot orde-4"></i>Orde IV</span>
      `;
    }

    if (activeTheme === 'kependudukan' || activeTheme === 'perekonomian' || activeTheme === 'permukiman') renderTop5();
  };

  const setTheme = (theme) => {
    activeTheme = theme;
    const isDemo = theme === 'kependudukan';
    const isEko = theme === 'perekonomian';
    const isPerm = theme === 'permukiman';
    const isSent = theme === 'sentralitas';

    document.querySelectorAll('.theme-btn').forEach(b => {
      const on = b.dataset.theme === theme;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });

    document.getElementById('mode-sentralitas').classList.toggle('hidden', !isSent);
    document.getElementById('mode-kependudukan').classList.toggle('hidden', !isDemo);
    const modeEko = document.getElementById('mode-perekonomian');
    if (modeEko) modeEko.classList.toggle('hidden', !isEko);
    const modePerm = document.getElementById('mode-permukiman');
    if (modePerm) modePerm.classList.toggle('hidden', !isPerm);

    document.getElementById('card-body-sentralitas').classList.toggle('hidden', !isSent);
    document.getElementById('card-body-kependudukan').classList.toggle('hidden', !isDemo);
    const bodyEko = document.getElementById('card-body-perekonomian');
    if (bodyEko) bodyEko.classList.toggle('hidden', !isEko);
    const bodyPerm = document.getElementById('card-body-permukiman');
    if (bodyPerm) bodyPerm.classList.toggle('hidden', !isPerm);

    const ctaSent = document.getElementById('cta-sentralitas');
    if (ctaSent) ctaSent.classList.toggle('hidden', !isSent);
    const ctaDemo = document.getElementById('cta-kependudukan');
    if (ctaDemo) ctaDemo.classList.toggle('hidden', !isDemo);
    const ctaEko = document.getElementById('cta-perekonomian');
    if (ctaEko) ctaEko.classList.toggle('hidden', !isEko);
    const ctaPerm = document.getElementById('cta-permukiman');
    if (ctaPerm) ctaPerm.classList.toggle('hidden', !isPerm);

    if (currentLevel === 1) {
      document.getElementById('foot-left').textContent =
        OVERVIEW_FOOT[theme] || OVERVIEW_FOOT.sentralitas;
    }
    const footR = document.getElementById('foot-right');
    if (footR) footR.textContent = THEME_SOURCES[theme] || THEME_SOURCES.sentralitas;

    const btnGrav = document.getElementById('btn-gravity-toggle');
    if (btnGrav) btnGrav.classList.toggle('hidden', currentLevel !== 1 || !isSent);
    adegan.setThemeVisuals(!isSent);

    const dm = (DATA && DATA.meta && DATA.meta.kependudukan) || {};
    const em = (DATA && DATA.meta && DATA.meta.perekonomian) || {};
    const pm = (DATA && DATA.meta && DATA.meta.permukiman) || {};
    const kpiDiv3 = document.getElementById('kpi-div-3');
    const kpiCell3 = document.getElementById('kpi-cell-3');
    if (isDemo) {
      document.getElementById('header-subtitle').textContent =
        'Kepadatan, laju pertumbuhan, komposisi gender, kepala keluarga, TPT, TPAK, dan UMK 27 kabupaten/kota.';
      document.getElementById('kpi-lbl-1').innerHTML = `${ico('users')} Penduduk Jabar`;
      document.getElementById('kpi-wilayah').textContent = fmtInt(DATA.meta.total_penduduk);
      document.getElementById('kpi-penduduk').textContent = `Kepadatan ${fmtInt(dm.kepadatan_jabar || 1370)} jiwa/km²`;
      document.getElementById('kpi-lbl-2').innerHTML = `${ico('briefcase')} TPT 2025`;
      document.getElementById('kpi-sni').textContent = `${fmtDec(dm.tpt_jabar || 6.77)}%`;
      document.getElementById('kpi-sub-2').textContent = `Pengangguran Terbuka`;
      if (kpiDiv3) kpiDiv3.classList.remove('hidden');
      if (kpiCell3) kpiCell3.classList.remove('hidden');
      document.getElementById('kpi-lbl-3').innerHTML = `${ico('trending')} TPAK 2025`;
      document.getElementById('kpi-val-3').textContent = `${fmtDec(dm.tpak_jabar || 66.99)}%`;
      document.getElementById('kpi-sub-3').textContent = `Partisipasi Angkatan Kerja`;
      document.getElementById('btn-pwk-modal').textContent = 'Demografi ↗';
    } else if (isEko) {
      document.getElementById('header-subtitle').textContent =
        'PDRB 17 lapangan usaha (2021–2025), Location Quotient (LQ), Shift-Share, dan Tipologi Klassen 27 kabupaten/kota.';
      document.getElementById('kpi-lbl-1').innerHTML = `${ico('wallet')} PDRB Jabar 2025`;
      document.getElementById('kpi-wilayah').textContent = `Rp ${fmtDec(em.adhb25_t || 3038.7)} T`;
      document.getElementById('kpi-penduduk').textContent = `ADHK Rp ${fmtDec(em.adhk25_t || 1845.3)} T`;
      document.getElementById('kpi-lbl-2').innerHTML = `${ico('users')} PDRB / Kapita`;
      document.getElementById('kpi-sni').textContent = `Rp ${fmtDec(em.pdrb_kap_jt || 59.9)} Jt`;
      document.getElementById('kpi-sub-2').textContent = `Rata-rata Provinsi`;
      if (kpiDiv3) kpiDiv3.classList.remove('hidden');
      if (kpiCell3) kpiCell3.classList.remove('hidden');
      document.getElementById('kpi-lbl-3').innerHTML = `${ico('trending')} Tumbuh 21–25`;
      document.getElementById('kpi-val-3').innerHTML = fmtTriDec(em.growth_21_25_pct || 22.4, '%');
      document.getElementById('kpi-sub-3').innerHTML = `CAGR ${fmtTriDec(em.cagr_21_25_pct || 5.2, '%')} / thn`;
      document.getElementById('btn-pwk-modal').textContent = 'Ekonomi ↗';
    } else if (isPerm) {
      document.getElementById('header-subtitle').textContent =
        'Kepemilikan & backlog hunian, luas lantai, akses air minum, sanitasi layak, serta panjang & kondisi jalan 27 kabupaten/kota.';
      document.getElementById('kpi-lbl-1').innerHTML = `${ico('home')} Backlog Hunian`;
      document.getElementById('kpi-wilayah').textContent = `${fmtDec((pm.backlog_kk_total || 2763674) / 1e6)} Jt KK`;
      document.getElementById('kpi-penduduk').textContent = `Milik Sendiri ${fmtDec(pm.milik_sendiri_pct || 83.6)}%`;
      document.getElementById('kpi-lbl-2').innerHTML = `${ico('map')} Panjang Jalan`;
      document.getElementById('kpi-sni').textContent = `${fmtInt(pm.jalan_total || 32085)} km`;
      document.getElementById('kpi-sub-2').textContent = `Nas ${fmtInt(pm.jalan_nasional || 1717)} · Prov ${fmtInt(pm.jalan_provinsi || 2285)}`;
      if (kpiDiv3) kpiDiv3.classList.remove('hidden');
      if (kpiCell3) kpiCell3.classList.remove('hidden');
      document.getElementById('kpi-lbl-3').innerHTML = `${ico('trending')} Jalan Mantap`;
      document.getElementById('kpi-val-3').textContent = `${fmtDec(pm.jalan_mantap_pct || 84.8)}%`;
      document.getElementById('kpi-sub-3').textContent = `Beraspal ${fmtDec(pm.jalan_aspal_pct || 63.0)}%`;
      document.getElementById('btn-pwk-modal').textContent = 'Permukiman ↗';
    } else {
      document.getElementById('header-subtitle').textContent =
        'Struktur ruang, sentralitas fasilitas, kesesuaian RTRW, dan prioritas layanan 27 kabupaten/kota.';
      document.getElementById('kpi-lbl-1').innerHTML = `${ico('map')} Lingkup Wilayah`;
      document.getElementById('kpi-wilayah').textContent = `${DATA.meta.jumlah_wilayah} Kab/Kota`;
      document.getElementById('kpi-penduduk').textContent = `${fmtInt(DATA.meta.total_penduduk)} Jiwa`;
      document.getElementById('kpi-lbl-2').innerHTML = `${ico('building')} Rata-rata SNI`;
      document.getElementById('kpi-sni').textContent = `${fmtDec(DATA.meta.rata_pemenuhan)}%`;
      document.getElementById('kpi-sub-2').textContent = '10 Fasilitas Utama';
      if (kpiDiv3) kpiDiv3.classList.add('hidden');
      if (kpiCell3) kpiCell3.classList.add('hidden');
      document.getElementById('btn-pwk-modal').textContent = 'Ringkasan Spasial ↗';
    }

    applyMapMetric(themeMetric[theme]);
    renderTop5();
    if (selectedW) updateWilayahPreviewCard(selectedW);
  };

  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.addEventListener('click', () => setTheme(btn.dataset.theme));
  });

  document.querySelectorAll('.toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => applyMapMetric(btn.dataset.mapMetric));
  });

  document.querySelectorAll('.lens-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.lens-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeLens = btn.dataset.lens;
      adegan.setDetailLens(activeLens);
      renderFasilitasList();
      if (currentLevel === 2) {
        document.getElementById('foot-left').innerHTML = FOOT_LENS[activeLens];
      }
    });
  });

  window.addEventListener('hashchange', () => applyRouteFromHash());
}

function renderPwkModal() {
  if (!DATA || !DATA.meta) return;
  const meta = DATA.meta;

  // 1. Interactive Zipf Rank-Size SVG chart with crosshair, smooth draw-in & dark-glass tooltip
  const rs = meta.rank_size || [];
  const W = 760, H = 195, padL = 40, padR = 18, padT = 22, padB = 28;
  const maxVal = Math.max(...rs.map(d => Math.max(d.aktual, d.zipf)), 105);
  const xOf = (r) => padL + ((r - 1) / Math.max(1, rs.length - 1)) * (W - padL - padR);
  const yOf = (v) => H - padB - (v / maxVal) * (H - padT - padB);

  const pathAktual = rs.map((d, i) => `${i === 0 ? 'M' : 'L'}${xOf(d.rank).toFixed(1)},${yOf(d.aktual).toFixed(1)}`).join(' ');
  const areaAktual = rs.length
    ? `${pathAktual} L${xOf(rs[rs.length - 1].rank).toFixed(1)},${(H - padB).toFixed(1)} L${xOf(1).toFixed(1)},${(H - padB).toFixed(1)} Z`
    : '';
  const pathZipf = rs.map((d, i) => `${i === 0 ? 'M' : 'L'}${xOf(d.rank).toFixed(1)},${yOf(d.zipf).toFixed(1)}`).join(' ');

  const yTicks = [0, 25, 50, 75, 100].map(v => `
    <line x1="${padL}" y1="${yOf(v).toFixed(1)}" x2="${W - padR}" y2="${yOf(v).toFixed(1)}" stroke="#ece7dc" stroke-dasharray="3 3" />
    <text x="${padL - 7}" y="${(yOf(v) + 3.5).toFixed(1)}" text-anchor="end" font-size="10" fill="#7c8794">${v}</text>
  `).join('');

  const dots = rs.map(d => `
    <circle cx="${xOf(d.rank).toFixed(1)}" cy="${yOf(d.aktual).toFixed(1)}" r="3.4" fill="#1e3a5f" stroke="#fff" stroke-width="1.4" />
  `).join('');

  const chartBox = document.getElementById('zipf-chart');
  chartBox.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" id="zipf-svg">
      <defs>
        <linearGradient id="zipfFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1e3a5f" stop-opacity="0.18" />
          <stop offset="100%" stop-color="#1e3a5f" stop-opacity="0.01" />
        </linearGradient>
      </defs>
      ${yTicks}
      <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#cfc8ba" />
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H - padB}" stroke="#cfc8ba" />
      <path d="${areaAktual}" fill="url(#zipfFill)" />
      <path d="${pathZipf}" fill="none" stroke="#c25941" stroke-width="2" stroke-dasharray="5 4" />
      <path d="${pathAktual}" fill="none" stroke="#1e3a5f" stroke-width="2.6" class="zipf-line-anim" />
      ${dots}
      <line id="zipf-guide" x1="0" y1="${padT}" x2="0" y2="${H - padB}" stroke="#1e3a5f" stroke-opacity="0.28" stroke-dasharray="3 3" visibility="hidden" />
      <circle id="zipf-dot-z" cx="0" cy="0" r="4.5" fill="#c25941" stroke="#fff" stroke-width="1.8" visibility="hidden" />
      <circle id="zipf-dot-a" cx="0" cy="0" r="6.2" fill="#1e3a5f" stroke="#fff" stroke-width="2.4" visibility="hidden" />
      <text x="${padL + 10}" y="${padT - 6}" font-size="11" fill="#1e3a5f" font-weight="700">— Aktual (Skor Marshall)</text>
      <text x="${padL + 172}" y="${padT - 6}" font-size="11" fill="#c25941" font-weight="700">--- Ideal Zipf (C₁/r)</text>
      <text x="${W / 2}" y="${H - 5}" text-anchor="middle" font-size="10.5" fill="#5d6a79">Peringkat Wilayah (#1 s.d. #27 Kab/Kota · Arahkan kursor atau klik titik)</text>
    </svg>
    <div id="zipf-tooltip" class="zipf-tooltip"></div>
  `;

  // Wire smooth interactive hover crosshair + click-to-focus on the Zipf chart
  const svgEl = document.getElementById('zipf-svg');
  const guideEl = document.getElementById('zipf-guide');
  const dotA = document.getElementById('zipf-dot-a');
  const dotZ = document.getElementById('zipf-dot-z');
  const tipEl = document.getElementById('zipf-tooltip');
  let activeZipfIdx = -1;

  const updateZipfHover = (e) => {
    const rect = svgEl.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const idx = Math.max(0, Math.min(rs.length - 1, Math.round(((relX - padL) / (W - padL - padR)) * (rs.length - 1))));
    const d = rs[idx];
    if (!d) return;
    activeZipfIdx = idx;

    const cx = xOf(d.rank);
    const cyA = yOf(d.aktual);
    const cyZ = yOf(d.zipf);

    guideEl.setAttribute('x1', cx); guideEl.setAttribute('x2', cx); guideEl.setAttribute('visibility', 'visible');
    dotA.setAttribute('cx', cx); dotA.setAttribute('cy', cyA); dotA.setAttribute('visibility', 'visible');
    dotZ.setAttribute('cx', cx); dotZ.setAttribute('cy', cyZ); dotZ.setAttribute('visibility', 'visible');

    const diff = d.aktual - d.zipf;
    const diffSign = diff >= 0 ? '+' : '';
    const fullW = DATA.wilayah.find(w => w.peringkat === d.rank);
    const labelName = fullW ? fullW.nama_lengkap : d.nama;

    tipEl.innerHTML = `
      <strong>#${d.rank} ${labelName}</strong>
      <div class="zt-row"><span>Skor Aktual</span><b>${fmtDec(d.aktual)}</b></div>
      <div class="zt-row"><span>Ideal Zipf</span><b>${fmtDec(d.zipf)}</b></div>
      <div class="zt-row"><span>Selisih</span><span class="${diff >= 0 ? 'zt-pos' : 'zt-neg'}">${diffSign}${fmtDec(diff)}</span></div>
      <em>Klik untuk sorot di peta</em>
    `;

    const px = (cx / W) * rect.width;
    const py = (cyA / H) * rect.height;
    const clampedX = Math.max(96, Math.min(rect.width - 96, px));
    tipEl.style.left = `${clampedX}px`;
    tipEl.style.top = `${Math.max(12, py)}px`;
    tipEl.classList.add('show');
  };

  svgEl.addEventListener('mousemove', updateZipfHover);
  svgEl.addEventListener('mouseleave', () => {
    guideEl.setAttribute('visibility', 'hidden');
    dotA.setAttribute('visibility', 'hidden');
    dotZ.setAttribute('visibility', 'hidden');
    tipEl.classList.remove('show');
    activeZipfIdx = -1;
  });
  svgEl.addEventListener('click', () => {
    if (activeZipfIdx < 0) return;
    const d = rs[activeZipfIdx];
    const target = DATA.wilayah.find(w => w.peringkat === d.rank);
    if (target) {
      document.getElementById('pwk-modal').classList.add('hidden');
      if (currentLevel !== 1) goToOverview();
      selectedW = target;
      adegan.selectWilayah(target);
      updateWilayahPreviewCard(target);
    }
  });

  document.getElementById('pwk-primacy-badge').textContent = `Primacy 2-Kota: ${fmtDec(meta.primacy_2)} · 4-Kota: ${fmtDec(meta.primacy_4)}`;
  document.getElementById('pwk-zipf-note').innerHTML =
    meta.primacy_2 < 2.0
      ? `<strong>Keterangan:</strong> Garis biru (aktual) dibandingkan garis merah putus-putus (ideal Zipf). Nilai Primacy 2-kota sebesar <strong>${fmtDec(meta.primacy_2)}</strong> (&lt; 2,0) menunjukkan struktur pusat pelayanan Jawa Barat bersifat <strong>polisentris</strong>—tidak bergantung pada satu kota tunggal, melainkan ditopang bersama oleh kutub Bodebek dan Bandung Raya.`
      : `<strong>Keterangan:</strong> Nilai Indeks Primacy <strong>${fmtDec(meta.primacy_2)}</strong> menunjukkan konsentrasi tinggi pada satu pusat pelayanan utama.`;

  const renderGroup = (containerId, intro, groups) => {
    const el = document.getElementById(containerId);
    el.innerHTML = `<p class="pwk-explain">${intro}</p>` + groups.map(({ lbl, col, items }) => {
      const chips = items.length
        ? items.map(w => `<button class="pwk-chip" data-kode="${w.kode}" title="Klik untuk melihat ${w.nama_lengkap} di peta">${w.nama}</button>`).join('')
        : '<span class="muted" style="font-size:10.5px">Tidak ada wilayah pada kategori ini</span>';
      return `
        <div class="pwk-mgroup">
          <div class="pwk-mrow">
            <span style="min-width:128px;font-weight:700">${lbl}</span>
            <div class="pwk-mbar"><div class="pwk-mfill" style="width:${(items.length / total) * 100}%;background:${col}"></div></div>
            <strong style="min-width:44px;text-align:right">${items.length} wil.</strong>
          </div>
          <div class="pwk-chips">${chips}</div>
        </div>
      `;
    }).join('');

    el.querySelectorAll('.pwk-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = DATA.wilayah.find(x => x.kode === btn.dataset.kode);
        if (target) {
          document.getElementById('pwk-modal').classList.add('hidden');
          if (currentLevel !== 1) goToOverview();
          selectedW = target;
          adegan.selectWilayah(target);
          updateWilayahPreviewCard(target);
        }
      });
    });
  };

  // 2. RTRW Conformity bars + clickable region chips (Unified Slate Navy)
  const total = meta.jumlah_wilayah || 27;
  renderGroup(
    'pwk-rtrw-bars',
    'Membandingkan peran di Perda RTRW 9/2022 (PKN/PKW/PKL) vs Orde fasilitas eksisting. Klik nama wilayah untuk menyorot di peta:',
    [
      { lbl: 'Sesuai Perda 9/2022', col: '#1e3a5f', items: DATA.wilayah.filter(w => w.rtrw_status === 'Sesuai') },
      { lbl: 'Melebihi Peran', col: '#3c6491', items: DATA.wilayah.filter(w => w.rtrw_status === 'Melebihi Peran') },
      { lbl: 'Perlu Penguatan', col: '#8ca9c9', items: DATA.wilayah.filter(w => w.rtrw_status === 'Perlu Penguatan') }
    ]
  );

  // 3. Service Priority bars + clickable region chips (Unified Slate Navy)
  renderGroup(
    'pwk-prio-bars',
    `Gabungan kepadatan penduduk (median ${fmtInt(meta.median_kepadatan)}/km²) & pemenuhan SNI 100%. Klik wilayah untuk menyorot di peta:`,
    [
      { lbl: 'P1 · Mendesak (Padat & Defisit)', col: '#1e3a5f', items: DATA.wilayah.filter(w => w.prioritas === 1) },
      { lbl: 'P2 · Pemerataan (Longgar & Defisit)', col: '#3c6491', items: DATA.wilayah.filter(w => w.prioritas === 2) },
      { lbl: 'P3 · Optimalisasi (Padat & Ideal)', col: '#6f94ba', items: DATA.wilayah.filter(w => w.prioritas === 3) },
      { lbl: 'P4 · Terkendali (Longgar & Ideal)', col: '#b0c5db', items: DATA.wilayah.filter(w => w.prioritas === 4) }
    ]
  );

  // 4. Top 5 Gravity Corridors
  const cor = meta.top_koridor || [];
  document.getElementById('pwk-corridors').innerHTML = cor.map((c, i) => `
    <li>
      <span><strong>#${i + 1}</strong> ${c.a} ↔ ${c.b}</span>
      <span class="muted">${fmtDec(c.jarak_km)} km</span>
    </li>
  `).join('');
}

function renderMiniPyramid(w) {
  const wrap = document.getElementById('mini-pir-svg-wrap');
  const titleEl = document.getElementById('mini-pir-title');
  const tipeEl = document.getElementById('mini-pir-tipe');
  const barEl = document.getElementById('mini-age-bar');
  const legEl = document.getElementById('mini-age-leg');
  if (!wrap || !w || !w.demo || !w.demo.piramida || !w.demo.piramida.length) return;

  const d = w.demo;
  const pir = [...d.piramida].reverse();
  const totPop = Math.max(1, (d.laki || 0) + (d.perempuan || 0));
  if (titleEl) titleEl.innerHTML = `${ico('chart')} Piramida Penduduk`;
  if (tipeEl) tipeEl.textContent = d.tipe_piramida || 'Stasioner';

  const W = 280, H = 148, midX = W / 2, gap = 22, maxBarW = 113;
  const maxVal = Math.max(...pir.map(r => Math.max(r.laki, r.perempuan)), 1);
  const rowH = (H - 2) / pir.length;

  const bars = pir.map((r, i) => {
    const y = 1 + i * rowH;
    const h = Math.max(5.2, rowH - 2.0);
    const wL = (r.laki / maxVal) * maxBarW;
    const wP = (r.perempuan / maxVal) * maxBarW;
    return `
      <g class="mini-pir-row" data-idx="${i}">
        <rect class="mini-pir-bg" x="0" y="${y.toFixed(1)}" width="${W}" height="${rowH.toFixed(1)}" rx="2" fill="transparent" />
        <rect x="${(midX - gap - wL).toFixed(1)}" y="${(y + 1.0).toFixed(1)}" width="${wL.toFixed(1)}" height="${h.toFixed(1)}" rx="1.4" fill="#1e3a5f" />
        <rect x="${(midX + gap).toFixed(1)}" y="${(y + 1.0).toFixed(1)}" width="${wP.toFixed(1)}" height="${h.toFixed(1)}" rx="1.4" fill="#6f94ba" />
        <text x="${midX}" y="${(y + h * 0.88 + 0.5).toFixed(1)}" text-anchor="middle" font-size="7.4" font-weight="700" fill="#445266">${r.kelompok}</text>
      </g>
    `;
  }).join('');

  wrap.innerHTML = `
    <div class="mini-pir-legend">
      <span><i style="background:#1e3a5f"></i>Laki-laki (${fmtInt(d.laki)})</span>
      <span><i style="background:#6f94ba"></i>Perempuan (${fmtInt(d.perempuan)})</span>
    </div>
    <svg viewBox="0 0 ${W} ${H}" aria-label="Piramida Penduduk ${w.nama_lengkap}">${bars}</svg>
    <div class="mini-pir-tip" id="mini-pir-tip"></div>
  `;

  const tip = document.getElementById('mini-pir-tip');
  const card = document.getElementById('mini-piramida-card');
  wrap.querySelectorAll('.mini-pir-row').forEach(g => {
    g.addEventListener('mouseenter', (e) => {
      const r = pir[Number(g.dataset.idx)];
      if (!r || !tip || !card) return;
      const pct = ((r.total / totPop) * 100);
      tip.innerHTML = `
        <strong>Usia ${r.kelompok} tahun</strong>
        <div class="zt-row"><span>Laki-laki</span><b>${fmtInt(r.laki)}</b></div>
        <div class="zt-row"><span>Perempuan</span><b>${fmtInt(r.perempuan)}</b></div>
        <div class="zt-row"><span>Total</span><b>${fmtInt(r.total)} (${fmtDec(pct)}%)</b></div>
      `;
      const rowRect = g.getBoundingClientRect();
      const wrapRect = wrap.getBoundingClientRect();
      const topPx = Math.max(0, Math.min(wrapRect.height - 92, rowRect.top - wrapRect.top - 10));
      tip.style.top = `${topPx}px`;
      tip.classList.add('show');
    });
    g.addEventListener('mouseleave', () => {
      if (tip) tip.classList.remove('show');
    });
  });

  if (barEl) {
    barEl.innerHTML = `
      <div class="age-seg-muda" style="width:${d.pct_muda}%"></div>
      <div class="age-seg-prod" style="width:${d.pct_produktif}%"></div>
      <div class="age-seg-lansia" style="width:${d.pct_lansia}%"></div>
    `;
  }
  if (legEl) {
    legEl.innerHTML = `
      <span>Muda <b>${fmtDec(d.pct_muda)}%</b></span>
      <span>Produktif <b>${fmtDec(d.pct_produktif)}%</b></span>
      <span>Lansia <b>${fmtDec(d.pct_lansia)}%</b></span>
    `;
  }
}

function renderDemoModal(scopeW = null) {
  if (!DATA || !DATA.meta || !DATA.meta.kependudukan) return;
  const dm = DATA.meta.kependudukan;
  const useRegion = Boolean(scopeW && scopeW.demo && scopeW.demo.piramida && scopeW.demo.piramida.length);
  const src = useRegion ? scopeW.demo : dm;
  const regionName = useRegion ? (scopeW.nama_lengkap || scopeW.nama) : 'Provinsi Jawa Barat';
  const pir = [...(src.piramida || [])].reverse(); // 75+ at top, 0-4 at bottom

  const totLaki = useRegion ? src.laki : dm.total_laki;
  const totPerem = useRegion ? src.perempuan : dm.total_perempuan;
  const depTot = useRegion ? src.dep_total : dm.rasio_ketergantungan;
  const pctMuda = useRegion ? src.pct_muda : dm.usia_muda_pct;
  const pctProd = useRegion ? src.pct_produktif : dm.usia_produktif_pct;
  const pctLansia = useRegion ? src.pct_lansia : dm.usia_lansia_pct;

  document.getElementById('pwk-modal-title').textContent = `Profil Demografi ${regionName}`;
  document.getElementById('pwk-modal-sub').textContent = useRegion
    ? `Piramida Penduduk 16 Kelompok Umur (BPS 2026), Rasio Ketergantungan, Struktur Usia & Sebaran Kecamatan ${regionName}.`
    : 'Piramida Penduduk 2025, Rasio Ketergantungan, Kepadatan, Pengangguran Terbuka (TPT) & UMK 2026 Provinsi Jawa Barat.';
  document.getElementById('demo-pir-title').textContent = `Piramida Penduduk ${regionName} (2025)`;
  document.getElementById('demo-dep-badge').textContent =
    `Rasio Ketergantungan: ${fmtDec(depTot)}% · Usia Produktif ${fmtDec(pctProd)}%`;

  // 1. Interactive Population Pyramid SVG
  const W = 760, H = 264, padT = 22, padB = 22, midX = W / 2, gapMid = 34, maxBarW = 285;
  const maxVal = Math.max(...pir.map(d => Math.max(d.laki, d.perempuan)), 100);
  const rowH = (H - padT - padB) / Math.max(1, pir.length);

  const rowsSvg = pir.map((d, i) => {
    const y = padT + i * rowH;
    const h = Math.max(6, rowH - 3.2);
    const wL = (d.laki / maxVal) * maxBarW;
    const wP = (d.perempuan / maxVal) * maxBarW;
    const xL = midX - gapMid - wL;
    const xR = midX + gapMid;
    return `
      <g class="pir-row" data-idx="${i}" style="cursor:pointer">
        <rect x="20" y="${y.toFixed(1)}" width="${W - 40}" height="${rowH.toFixed(1)}" fill="transparent" />
        <rect x="${xL.toFixed(1)}" y="${(y + 1.2).toFixed(1)}" width="${wL.toFixed(1)}" height="${h.toFixed(1)}" rx="2.5" fill="#1e3a5f" />
        <rect x="${xR.toFixed(1)}" y="${(y + 1.2).toFixed(1)}" width="${wP.toFixed(1)}" height="${h.toFixed(1)}" rx="2.5" fill="#6f94ba" />
        <text x="${midX}" y="${(y + h * 0.85).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#445266">${d.kelompok}</text>
      </g>
    `;
  }).join('');

  const chartBox = document.getElementById('piramida-chart');
  chartBox.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" id="piramida-svg">
      <text x="${midX - gapMid - 8}" y="14" text-anchor="end" font-size="11" font-weight="700" fill="#1e3a5f">← Laki-laki (${fmtInt(totLaki)})</text>
      <text x="${midX}" y="14" text-anchor="middle" font-size="10" font-weight="700" fill="#5d6a79">Usia</text>
      <text x="${midX + gapMid + 8}" y="14" text-anchor="start" font-size="11" font-weight="700" fill="#3c6491">Perempuan (${fmtInt(totPerem)}) →</text>
      ${rowsSvg}
      <text x="${W / 2}" y="${H - 5}" text-anchor="middle" font-size="10" fill="#5d6a79">Arahkan kursor pada kelompok umur untuk melihat rincian jiwa</text>
    </svg>
    <div id="pir-tooltip" class="zipf-tooltip"></div>
  `;

  const svg = document.getElementById('piramida-svg');
  const tip = document.getElementById('pir-tooltip');
  const totPop = Math.max(1, totLaki + totPerem);
  svg.querySelectorAll('.pir-row').forEach(g => {
    g.addEventListener('mousemove', (e) => {
      const d = pir[Number(g.dataset.idx)];
      const rect = svg.getBoundingClientRect();
      tip.innerHTML = `
        <strong>Usia ${d.kelompok} tahun</strong>
        <div class="zt-row"><span>Laki-laki</span><b>${fmtInt(d.laki)}</b></div>
        <div class="zt-row"><span>Perempuan</span><b>${fmtInt(d.perempuan)}</b></div>
        <div class="zt-row"><span>Total</span><b>${fmtInt(d.total)} (${fmtDec((d.total / totPop) * 100)}%)</b></div>
      `;
      const px = Math.max(96, Math.min(rect.width - 96, e.clientX - rect.left));
      const py = Math.max(20, e.clientY - rect.top);
      tip.style.left = `${px}px`;
      tip.style.top = `${py}px`;
      tip.classList.add('show');
    });
    g.addEventListener('mouseleave', () => tip.classList.remove('show'));
  });

  const depMudaVal = useRegion ? fmtDec(src.dep_muda) : fmtDec(((dm.usia_muda_pct || 23.1) / Math.max(1, dm.usia_produktif_pct || 69.8)) * 100);
  const depTuaVal = useRegion ? fmtDec(src.dep_tua) : fmtDec(((dm.usia_lansia_pct || 7.2) / Math.max(1, dm.usia_produktif_pct || 69.8)) * 100);
  const ageingVal = useRegion ? fmtDec(src.indeks_penuaan) : fmtDec(((dm.usia_lansia_pct || 7.2) / Math.max(1, dm.usia_muda_pct || 23.1)) * 100);
  const tipePir = useRegion ? (src.tipe_piramida || 'Stasioner') : 'Stasioner';
  const bonusLbl = (useRegion ? (src.status_bonus || 'Bonus Demografi') : 'Bonus Demografi').replace(/Window of Opportunity/i, 'Bonus Demografi');

  document.getElementById('demo-piramida-note').innerHTML = `
    <div class="age-sum-head">
      <span class="age-sum-title">${ico('chart')} Struktur Usia ${regionName}</span>
      <div class="age-sum-badges">
        <span class="age-badge">${tipePir}</span>
        <span class="age-badge age-badge-soft">${bonusLbl}</span>
      </div>
    </div>
    <div class="age-stack-bar" role="img" aria-label="Proporsi Usia Muda ${fmtDec(pctMuda)}%, Produktif ${fmtDec(pctProd)}%, Lansia ${fmtDec(pctLansia)}%">
      <div class="age-seg-muda" style="width:${pctMuda}%"></div>
      <div class="age-seg-prod" style="width:${pctProd}%"></div>
      <div class="age-seg-lansia" style="width:${pctLansia}%"></div>
    </div>
    <div class="age-legend-row">
      <div class="age-leg-item"><i class="age-dot" style="background:#6f94ba"></i><div><span>Usia Muda (0–14 th)</span><strong>${fmtDec(pctMuda)}%</strong></div></div>
      <div class="age-leg-item"><i class="age-dot" style="background:#1e3a5f"></i><div><span>Produktif (15–64 th)</span><strong>${fmtDec(pctProd)}%</strong></div></div>
      <div class="age-leg-item"><i class="age-dot" style="background:#a8bfd6"></i><div><span>Lansia (65+ th)</span><strong>${fmtDec(pctLansia)}%</strong></div></div>
    </div>
    <div class="age-subgrid">
      <div class="age-subcell"><span>${ico('users')} Dep. Muda</span><strong>${depMudaVal}%</strong></div>
      <div class="age-subcell"><span>${ico('clock')} Dep. Tua</span><strong>${depTuaVal}%</strong></div>
      <div class="age-subcell"><span>${ico('scale')} Indeks Penuaan</span><strong>${ageingVal}</strong></div>
    </div>
  `;

  const padEl = document.getElementById('demo-top-padat');
  const umkEl = document.getElementById('demo-top-umk');
  const tptEl = document.getElementById('demo-tpt-groups');

  if (useRegion && KEC_DATA && KEC_DATA[scopeW.kode]) {
    const kecList = KEC_DATA[scopeW.kode];
    document.getElementById('demo-box-1-title').textContent = `Top 5 Kecamatan Penduduk Terbanyak`;
    document.getElementById('demo-box-2-title').textContent = `Top 5 Kecamatan Terpadat (Jiwa/km²)`;
    document.getElementById('demo-box-3-title').textContent = `Ringkasan Analisis Demografi ${regionName}`;

    const topPop = [...kecList].filter(k => k.penduduk).sort((a, b) => b.penduduk - a.penduduk).slice(0, 5);
    const maxP = topPop[0]?.penduduk || 1;
    padEl.innerHTML = topPop.map(k => `
      <div class="pwk-mrow">
        <button class="pwk-chip" data-kec="${k.id}" style="min-width:118px;text-align:left">${k.nama}</button>
        <div class="pwk-mbar"><div class="pwk-mfill" style="width:${((k.penduduk / maxP) * 100).toFixed(1)}%;background:#1e3a5f"></div></div>
        <strong style="min-width:78px;text-align:right">${fmtInt(k.penduduk)}</strong>
      </div>
    `).join('');

    const topKep = [...kecList].filter(k => k.kepadatan).sort((a, b) => b.kepadatan - a.kepadatan).slice(0, 5);
    const maxK = topKep[0]?.kepadatan || 1;
    umkEl.innerHTML = topKep.map(k => `
      <div class="pwk-mrow">
        <button class="pwk-chip" data-kec="${k.id}" style="min-width:118px;text-align:left">${k.nama}</button>
        <div class="pwk-mbar"><div class="pwk-mfill" style="width:${((k.kepadatan / maxK) * 100).toFixed(1)}%;background:#3c6491"></div></div>
        <strong style="min-width:78px;text-align:right">${fmtInt(k.kepadatan)}/km²</strong>
      </div>
    `).join('');

    [padEl, umkEl].forEach(box => {
      box.querySelectorAll('.pwk-chip').forEach(btn => {
        btn.addEventListener('click', () => {
          const targetK = kecList.find(x => x.id === btn.dataset.kec);
          if (targetK) {
            document.getElementById('pwk-modal').classList.add('hidden');
            if (currentLevel === 2) selectKecamatanItem(targetK, kecList);
            else goToDetail(scopeW);
          }
        });
      });
    });

    tptEl.innerHTML = `
      <div class="stat-grid" style="grid-template-columns:repeat(4,1fr);margin:0">
        <div class="stat-box"><span class="stat-lbl">Usia Muda (0–14)</span><strong class="stat-num stat-num-sm">${fmtInt(src.usia_muda)}</strong><span class="stat-sub">${fmtDec(src.pct_muda)}% · Dep ${fmtDec(src.dep_muda)}%</span></div>
        <div class="stat-box"><span class="stat-lbl">Produktif (15–64)</span><strong class="stat-num stat-num-sm">${fmtInt(src.usia_produktif)}</strong><span class="stat-sub">${fmtDec(src.pct_produktif)}% populasi</span></div>
        <div class="stat-box"><span class="stat-lbl">Lansia (65+)</span><strong class="stat-num stat-num-sm">${fmtInt(src.usia_lansia)}</strong><span class="stat-sub">${fmtDec(src.pct_lansia)}% · Ageing ${fmtDec(src.indeks_penuaan)}</span></div>
        <div class="stat-box"><span class="stat-lbl">Status &amp; Tipe</span><strong class="stat-num stat-num-sm">${src.tipe_piramida}</strong><span class="stat-sub">${bonusLbl}</span></div>
      </div>
      <div style="margin-top:10px;display:flex;justify-content:flex-end">
        <button class="nav-pill" id="btn-switch-prov-pir">Lihat Perbandingan Provinsi Jawa Barat →</button>
      </div>
    `;
    document.getElementById('btn-switch-prov-pir').addEventListener('click', () => renderDemoModal(null));
    return;
  }

  document.getElementById('demo-box-1-title').textContent = 'Top 5 Wilayah Terpadat (Jiwa/km²)';
  document.getElementById('demo-box-2-title').textContent = 'Top 5 UMK Tertinggi 2026';
  document.getElementById('demo-box-3-title').textContent = 'Profil Pengangguran Terbuka (TPT 2025)';

  const wireChipFocus = (container) => {
    container.querySelectorAll('.pwk-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = DATA.wilayah.find(x => x.kode === btn.dataset.kode);
        if (target) {
          document.getElementById('pwk-modal').classList.add('hidden');
          if (currentLevel !== 1) goToOverview();
          selectedW = target;
          adegan.selectWilayah(target);
          updateWilayahPreviewCard(target);
        }
      });
    });
  };

  // 2. Top 5 Kepadatan
  const topPadat = [...DATA.wilayah].sort((a, b) => (b.demo?.kepadatan || 0) - (a.demo?.kepadatan || 0)).slice(0, 5);
  const maxKep = topPadat[0]?.demo?.kepadatan || 15000;
  padEl.innerHTML = topPadat.map(w => `
    <div class="pwk-mrow">
      <button class="pwk-chip" data-kode="${w.kode}" style="min-width:118px;text-align:left">${w.nama}</button>
      <div class="pwk-mbar"><div class="pwk-mfill" style="width:${((w.demo.kepadatan / maxKep) * 100).toFixed(1)}%;background:#1e3a5f"></div></div>
      <strong style="min-width:74px;text-align:right">${fmtInt(w.demo.kepadatan)}</strong>
    </div>
  `).join('');
  wireChipFocus(padEl);

  // 3. Top 5 UMK 2026
  const topUmk = [...DATA.wilayah].sort((a, b) => (b.demo?.umk || 0) - (a.demo?.umk || 0)).slice(0, 5);
  const maxUmk = topUmk[0]?.demo?.umk || 6000000;
  umkEl.innerHTML = topUmk.map(w => `
    <div class="pwk-mrow">
      <button class="pwk-chip" data-kode="${w.kode}" style="min-width:118px;text-align:left">${w.nama}</button>
      <div class="pwk-mbar"><div class="pwk-mfill" style="width:${((w.demo.umk / maxUmk) * 100).toFixed(1)}%;background:#3c6491"></div></div>
      <strong style="min-width:78px;text-align:right">Rp ${fmtDec(w.demo.umk / 1e6)} Jt</strong>
    </div>
  `).join('');
  wireChipFocus(umkEl);

  // 4. Profil TPT 2025 groups
  const tptGroups = [
    { lbl: 'TPT Tinggi (≥ 7,8%)', col: '#1e3a5f', items: DATA.wilayah.filter(w => (w.demo?.tpt || 0) >= 7.8) },
    { lbl: 'Di Atas Rata-rata (6,8–7,7%)', col: '#3c6491', items: DATA.wilayah.filter(w => (w.demo?.tpt || 0) >= 6.8 && (w.demo?.tpt || 0) < 7.8) },
    { lbl: 'Menengah (5,5–6,7%)', col: '#6f94ba', items: DATA.wilayah.filter(w => (w.demo?.tpt || 0) >= 5.5 && (w.demo?.tpt || 0) < 6.8) },
    { lbl: 'Rendah (< 5,5%)', col: '#b0c5db', items: DATA.wilayah.filter(w => (w.demo?.tpt || 0) < 5.5) }
  ];
  tptEl.innerHTML = `<p class="pwk-explain">Rata-rata TPT Jawa Barat (Agustus 2025): <strong>${fmtDec(dm.tpt_jabar)}%</strong>. Klik wilayah untuk menyorot di peta:</p>` +
    tptGroups.map(({ lbl, col, items }) => `
      <div class="pwk-mgroup">
        <div class="pwk-mrow">
          <span style="min-width:165px;font-weight:700">${lbl}</span>
          <div class="pwk-mbar"><div class="pwk-mfill" style="width:${(items.length / 27) * 100}%;background:${col}"></div></div>
          <strong style="min-width:44px;text-align:right">${items.length} wil.</strong>
        </div>
        <div class="pwk-chips">${items.map(w => `<button class="pwk-chip" data-kode="${w.kode}">${w.nama} (${fmtDec(w.demo.tpt)}%)</button>`).join('')}</div>
      </div>
    `).join('');
  wireChipFocus(tptEl);
}

function renderEkoModal(scopeW = null) {
  if (!DATA || !DATA.meta || !DATA.meta.perekonomian) return;
  const em = DATA.meta.perekonomian;
  const useRegion = Boolean(scopeW && scopeW.eko && scopeW.eko.sektor);
  const regionName = useRegion ? (scopeW.nama_lengkap || scopeW.nama) : 'Provinsi Jawa Barat';
  const sekMetaMap = new Map((DATA.sektor || []).map(s => [s.kode, s]));

  document.getElementById('pwk-modal-title').textContent = `Analisis Ekonomi ${regionName}`;
  document.getElementById('pwk-modal-sub').textContent = useRegion
    ? `Proporsi 17 Lapangan Usaha PDRB 2025, SLQ × DLQ, HHI, Shift-Share 2021–2025 & Ketimpangan Wilayah Jawa Barat.`
    : `Indeks Williamson, Gini Spasial, Entropi Theil, Kurva Lorenz, Struktur 17 Sektor PDRB & Tipologi Klassen 2025.`;
  document.getElementById('eko-modal-chart-title').textContent = `Proporsi Sektor PDRB 2025 — ${regionName}`;
  document.getElementById('eko-modal-badge').textContent = useRegion
    ? `ADHB Rp ${fmtDec(scopeW.eko.adhb25_t)} T · HHI ${(scopeW.eko.hhi || 0).toFixed(2).replace('.', ',')} · ${scopeW.eko.unggulan_count || 0} Unggulan`
    : `ADHB Rp ${fmtDec(em.adhb25_t)} T · Tumbuh +${fmtDec(em.growth_21_25_pct)}% (21–25)`;

  // 0. Regional Inequality Indices (Williamson, Spatial Gini, Theil) + Interactive Lorenz Curve
  const vwEl = document.getElementById('eko-vw-val');
  if (vwEl) {
    vwEl.textContent = (em.williamson || 0).toFixed(3).replace('.', ',');
    document.getElementById('eko-vw-sub').textContent = em.williamson_status || '—';
    document.getElementById('eko-gini-val').textContent = (em.spatial_gini || 0).toFixed(3).replace('.', ',');
    document.getElementById('eko-gini-sub').textContent = em.gini_status || '—';
    document.getElementById('eko-theil-val').textContent = (em.theil || 0).toFixed(3).replace('.', ',');
    document.getElementById('eko-ineq-badge').textContent = `27 Kab/Kota · Basis PDRB ADHB & Penduduk 2025`;

    const lor = em.lorenz || [];
    const lBox = document.getElementById('lorenz-chart');
    if (lBox && lor.length > 2) {
      const LW = 760, LH = 195, pL = 44, pR = 20, pT = 20, pB = 28;
      const xL = (v) => pL + (v / 100) * (LW - pL - pR);
      const yL = (v) => LH - pB - (v / 100) * (LH - pT - pB);
      const pathLor = lor.map((pt, i) => `${i === 0 ? 'M' : 'L'}${xL(pt.x).toFixed(1)},${yL(pt.y).toFixed(1)}`).join(' ');
      const areaGap = `${pathLor} L${xL(0).toFixed(1)},${yL(0).toFixed(1)} Z`;
      const ticks = [0, 25, 50, 75, 100].map(v => `
        <line x1="${pL}" y1="${yL(v).toFixed(1)}" x2="${LW - pR}" y2="${yL(v).toFixed(1)}" stroke="#ece7dc" stroke-dasharray="3 3" />
        <text x="${pL - 7}" y="${(yL(v) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#7c8794">${v}%</text>
        <text x="${xL(v).toFixed(1)}" y="${LH - pB + 12}" text-anchor="middle" font-size="9.5" fill="#7c8794">${v}%</text>
      `).join('');
      const dots = lor.slice(1).map(pt => `
        <circle cx="${xL(pt.x).toFixed(1)}" cy="${yL(pt.y).toFixed(1)}" r="3.2" fill="#1e3a5f" stroke="#fff" stroke-width="1.3" />
      `).join('');

      lBox.innerHTML = `
        <svg viewBox="0 0 ${LW} ${LH}" id="lorenz-svg">
          <defs>
            <linearGradient id="lorenzFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#1e3a5f" stop-opacity="0.22" />
              <stop offset="100%" stop-color="#1e3a5f" stop-opacity="0.06" />
            </linearGradient>
          </defs>
          ${ticks}
          <line x1="${pL}" y1="${LH - pB}" x2="${LW - pR}" y2="${LH - pB}" stroke="#cfc8ba" />
          <line x1="${pL}" y1="${pT}" x2="${pL}" y2="${LH - pB}" stroke="#cfc8ba" />
          <path d="${areaGap}" fill="url(#lorenzFill)" />
          <line x1="${xL(0).toFixed(1)}" y1="${yL(0).toFixed(1)}" x2="${xL(100).toFixed(1)}" y2="${yL(100).toFixed(1)}" stroke="#94a3b8" stroke-width="1.8" stroke-dasharray="5 4" />
          <path d="${pathLor}" fill="none" stroke="#1e3a5f" stroke-width="2.6" class="zipf-line-anim" />
          ${dots}
          <line id="lor-guide" x1="0" y1="${pT}" x2="0" y2="${LH - pB}" stroke="#1e3a5f" stroke-opacity="0.28" stroke-dasharray="3 3" visibility="hidden" />
          <circle id="lor-dot" cx="0" cy="0" r="5.8" fill="#1e3a5f" stroke="#fff" stroke-width="2.2" visibility="hidden" />
          <text x="${pL + 10}" y="${pT - 6}" font-size="10.5" fill="#1e3a5f" font-weight="700">— Kurva Lorenz Spasial (G = ${(em.spatial_gini || 0).toFixed(3).replace('.', ',')})</text>
          <text x="${pL + 235}" y="${pT - 6}" font-size="10.5" fill="#64748b" font-weight="700">--- Garis Pemerataan Sempurna (45°)</text>
          <text x="${LW / 2}" y="${LH - 2}" text-anchor="middle" font-size="10" fill="#5d6a79">Kumulatif % Penduduk (diurutkan dari PDRB/Kapita terendah → tertinggi · Arahkan kursor / klik)</text>
        </svg>
        <div id="lorenz-tooltip" class="zipf-tooltip"></div>
      `;

      const svgL = document.getElementById('lorenz-svg');
      const guideL = document.getElementById('lor-guide');
      const dotL = document.getElementById('lor-dot');
      const tipL = document.getElementById('lorenz-tooltip');
      let activeLorIdx = -1;

      svgL.addEventListener('mousemove', (e) => {
        const rect = svgL.getBoundingClientRect();
        const relX = ((e.clientX - rect.left) / rect.width) * LW;
        const pctX = Math.max(0, Math.min(100, ((relX - pL) / (LW - pL - pR)) * 100));
        let bestIdx = 1, bestDist = 999;
        for (let i = 1; i < lor.length; i++) {
          const dist = Math.abs(lor[i].x - pctX);
          if (dist < bestDist) { bestDist = dist; bestIdx = i; }
        }
        const pt = lor[bestIdx];
        if (!pt) return;
        activeLorIdx = bestIdx;
        const cx = xL(pt.x), cy = yL(pt.y);
        guideL.setAttribute('x1', cx); guideL.setAttribute('x2', cx); guideL.setAttribute('visibility', 'visible');
        dotL.setAttribute('cx', cx); dotL.setAttribute('cy', cy); dotL.setAttribute('visibility', 'visible');
        tipL.innerHTML = `
          <strong>${pt.nama}</strong>
          <div class="zt-row"><span>PDRB / Kapita</span><b>Rp ${fmtDec(pt.kap || 0)} Jt</b></div>
          <div class="zt-row"><span>Kum. Penduduk</span><b>${fmtDec(pt.x)}%</b></div>
          <div class="zt-row"><span>Kum. PDRB</span><b>${fmtDec(pt.y)}%</b></div>
          <em>Klik untuk sorot di peta</em>
        `;
        const px = Math.max(96, Math.min(rect.width - 96, (cx / LW) * rect.width));
        const py = Math.max(12, (cy / LH) * rect.height);
        tipL.style.left = `${px}px`;
        tipL.style.top = `${py}px`;
        tipL.classList.add('show');
      });
      svgL.addEventListener('mouseleave', () => {
        guideL.setAttribute('visibility', 'hidden');
        dotL.setAttribute('visibility', 'hidden');
        tipL.classList.remove('show');
        activeLorIdx = -1;
      });
      svgL.addEventListener('click', () => {
        if (activeLorIdx < 1) return;
        const pt = lor[activeLorIdx];
        const target = DATA.wilayah.find(w => w.nama === pt.nama);
        if (target) {
          document.getElementById('pwk-modal').classList.add('hidden');
          if (currentLevel !== 1) goToOverview();
          selectedW = target;
          adegan.selectWilayah(target);
          updateWilayahPreviewCard(target);
        }
      });

      document.getElementById('eko-lorenz-note').innerHTML =
        `<strong>Keterangan:</strong> Nilai Indeks Williamson sebesar <strong>${(em.williamson || 0).toFixed(3).replace('.', ',')}</strong> (${em.williamson_status}) mencerminkan konsentrasi PDRB tinggi pada koridor industri Bekasi–Karawang dan Kota Bandung dibandingkan wilayah selatan Jawa Barat, sedangkan Gini Spasial sebesar <strong>${(em.spatial_gini || 0).toFixed(3).replace('.', ',')}</strong> (${em.gini_status}) dan Entropi Theil <strong>${(em.theil || 0).toFixed(3).replace('.', ',')}</strong>.`;
    }
  }

  const rawList = useRegion
    ? scopeW.eko.sektor
    : [...(em.sektor_prov || [])].sort((a, b) => b.adhb25 - a.adhb25);
  const top10 = rawList.slice(0, 10);
  const maxPct = Math.max(...top10.map(s => s.pct), 1);

  document.getElementById('eko-sektor-bars').innerHTML = top10.map(s => {
    const m = sekMetaMap.get(s.kode) || { singkat: s.kode, warna: '#1e3a5f' };
    const lqBadge = useRegion ? ` · LQ ${s.lq.toFixed(2).replace('.', ',')} · ${s.slq_dlq || ''}` : '';
    return `
      <div class="pwk-mrow">
        <span style="min-width:142px;font-weight:700">${s.kode} · ${m.singkat}</span>
        <div class="pwk-mbar"><div class="pwk-mfill" style="width:${((s.pct / maxPct) * 100).toFixed(1)}%;background:${m.warna}"></div></div>
        <strong style="min-width:168px;text-align:right">${fmtDec(s.pct)}% (Rp ${fmtDec(s.adhb25 / 1000)} T)${lqBadge}</strong>
      </div>
    `;
  }).join('') + (useRegion ? `<div style="margin-top:8px;display:flex;justify-content:flex-end"><button class="nav-pill" id="btn-switch-prov-eko">Lihat Provinsi Jawa Barat →</button></div>` : '');

  const btnSw = document.getElementById('btn-switch-prov-eko');
  if (btnSw) btnSw.addEventListener('click', () => renderEkoModal(null));

  const wireChipFocus = (container) => {
    container.querySelectorAll('.pwk-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = DATA.wilayah.find(x => x.kode === btn.dataset.kode);
        if (target) {
          document.getElementById('pwk-modal').classList.add('hidden');
          if (currentLevel !== 1) goToOverview();
          selectedW = target;
          adegan.selectWilayah(target);
          updateWilayahPreviewCard(target);
        }
      });
    });
  };

  // Top 5 PDRB ADHB
  const topAdhb = [...DATA.wilayah].sort((a, b) => (b.eko?.adhb25_t || 0) - (a.eko?.adhb25_t || 0)).slice(0, 5);
  const maxT = topAdhb[0]?.eko?.adhb25_t || 450;
  const adhbBox = document.getElementById('eko-top-adhb');
  adhbBox.innerHTML = topAdhb.map(w => `
    <div class="pwk-mrow">
      <button class="pwk-chip" data-kode="${w.kode}" style="min-width:118px;text-align:left">${w.nama}</button>
      <div class="pwk-mbar"><div class="pwk-mfill" style="width:${((w.eko.adhb25_t / maxT) * 100).toFixed(1)}%;background:#1e3a5f"></div></div>
      <strong style="min-width:74px;text-align:right">Rp ${fmtDec(w.eko.adhb25_t)} T</strong>
    </div>
  `).join('');
  wireChipFocus(adhbBox);

  // Top 5 PDRB / Kapita
  const topKap = [...DATA.wilayah].sort((a, b) => (b.eko?.pdrb_kap_jt || 0) - (a.eko?.pdrb_kap_jt || 0)).slice(0, 5);
  const maxK = topKap[0]?.eko?.pdrb_kap_jt || 150;
  const kapBox = document.getElementById('eko-top-kap');
  kapBox.innerHTML = topKap.map(w => `
    <div class="pwk-mrow">
      <button class="pwk-chip" data-kode="${w.kode}" style="min-width:118px;text-align:left">${w.nama}</button>
      <div class="pwk-mbar"><div class="pwk-mfill" style="width:${((w.eko.pdrb_kap_jt / maxK) * 100).toFixed(1)}%;background:#3c6491"></div></div>
      <strong style="min-width:74px;text-align:right">Rp ${fmtDec(w.eko.pdrb_kap_jt)} Jt</strong>
    </div>
  `).join('');
  wireChipFocus(kapBox);

  // Tipologi Klassen 4 Kuadran
  const klBox = document.getElementById('eko-klassen-bars');
  const klGroups = [
    { lbl: 'K1 · Maju & Tumbuh Cepat', col: '#1e3a5f', items: DATA.wilayah.filter(w => w.klassen === 1) },
    { lbl: 'K2 · Maju Tertekan', col: '#3c6491', items: DATA.wilayah.filter(w => w.klassen === 2) },
    { lbl: 'K3 · Berkembang Cepat', col: '#6f94ba', items: DATA.wilayah.filter(w => w.klassen === 3) },
    { lbl: 'K4 · Relatif Tertinggal', col: '#b0c5db', items: DATA.wilayah.filter(w => w.klassen === 4) }
  ];
  klBox.innerHTML = `<p class="pwk-explain">Klasifikasi PDRB/Kapita (rata-rata Rp ${fmtDec(DATA.meta.avg_pdrb_kapita_jt || 57)} Jt) vs Laju Pertumbuhan (rata-rata ${fmtDec(DATA.meta.avg_laju_pdrb || 5.47)}%). Klik wilayah untuk sorot di peta:</p>` +
    klGroups.map(({ lbl, col, items }) => `
      <div class="pwk-mgroup">
        <div class="pwk-mrow">
          <span style="min-width:155px;font-weight:700">${lbl}</span>
          <div class="pwk-mbar"><div class="pwk-mfill" style="width:${(items.length / 27) * 100}%;background:${col}"></div></div>
          <strong style="min-width:44px;text-align:right">${items.length} wil.</strong>
        </div>
        <div class="pwk-chips">${items.length ? items.map(w => `<button class="pwk-chip" data-kode="${w.kode}">${w.nama}</button>`).join('') : '<span class="muted" style="font-size:10.5px">Tidak ada wilayah</span>'}</div>
      </div>
    `).join('');
  wireChipFocus(klBox);
}

function renderPermModal(scopeW = null) {
  if (!DATA || !DATA.meta || !DATA.meta.permukiman) return;
  const pmProv = DATA.meta.permukiman;
  const useRegion = Boolean(scopeW && scopeW.permukiman);
  const pm = useRegion ? scopeW.permukiman : pmProv;
  const regionName = useRegion ? (scopeW.nama_lengkap || scopeW.nama) : 'Provinsi Jawa Barat';

  document.getElementById('pwk-modal-title').textContent = `Permukiman & Infrastruktur Jalan — ${regionName}`;
  document.getElementById('pwk-modal-sub').textContent =
    'Kepemilikan & backlog hunian (KK), distribusi luas lantai rumah (m²), air minum, sanitasi, serta panjang & kondisi jalan (BPS 2026).';
  document.getElementById('perm-modal-chart-title').textContent = useRegion
    ? `Profil Hunian & Jalan — ${regionName}`
    : 'Struktur Kewenangan Jalan & Hunian Provinsi Jawa Barat (2025)';
  document.getElementById('perm-modal-badge').textContent = useRegion
    ? `Backlog ${fmtInt(pm.backlog_kk)} KK (${fmtDec(pm.backlog_pct)}%) · Jalan ${fmtInt(pm.jalan_total)} km`
    : `Total Jalan ${fmtInt(pmProv.jalan_total)} km · Mantap ${fmtDec(pmProv.jalan_mantap_pct)}%`;

  const barsEl = document.getElementById('perm-detail-bars');
  const jTot = Math.max(0.1, pm.jalan_total || 1);
  const rows = [
    { lbl: 'Jalan Nasional', pct: ((pm.jalan_nasional || 0) / jTot) * 100, txt: `${fmtDec(pm.jalan_nasional || 0)} km (${fmtDec(((pm.jalan_nasional || 0) / jTot) * 100)}%)`, col: '#122b49' },
    { lbl: 'Jalan Provinsi', pct: ((pm.jalan_provinsi || 0) / jTot) * 100, txt: `${fmtDec(pm.jalan_provinsi || 0)} km (${fmtDec(((pm.jalan_provinsi || 0) / jTot) * 100)}%)`, col: '#326396' },
    { lbl: 'Jalan Kab/Kota', pct: ((pm.jalan_kabkot || 0) / jTot) * 100, txt: `${fmtInt(pm.jalan_kabkot || 0)} km (${fmtDec(((pm.jalan_kabkot || 0) / jTot) * 100)}%)`, col: '#8bb2d6' },
    { lbl: 'Milik Sendiri', pct: pm.milik_sendiri_pct || 0, txt: `${fmtDec(pm.milik_sendiri_pct || 0)}% rumah tangga`, col: '#122b49' },
    { lbl: 'Akses Air Minum Layak', pct: useRegion ? scopeW.air_minum_pct : pmProv.air_minum_pct, txt: `${fmtDec(useRegion ? scopeW.air_minum_pct : pmProv.air_minum_pct)}%`, col: '#326396' },
    { lbl: 'Akses Sanitasi Layak', pct: useRegion ? scopeW.sanitasi_pct : pmProv.sanitasi_pct, txt: `${fmtDec(useRegion ? scopeW.sanitasi_pct : pmProv.sanitasi_pct)}%`, col: '#6f94ba' }
  ];
  barsEl.innerHTML = rows.map(r => `
    <div class="pwk-mrow">
      <span style="min-width:155px;font-weight:700">${r.lbl}</span>
      <div class="pwk-mbar"><div class="pwk-mfill" style="width:${Math.min(100, r.pct).toFixed(1)}%;background:${r.col}"></div></div>
      <strong style="min-width:135px;text-align:right">${r.txt}</strong>
    </div>
  `).join('') + (useRegion ? `<div style="margin-top:8px;display:flex;justify-content:flex-end"><button class="nav-pill" id="btn-switch-prov-perm">Lihat Provinsi Jawa Barat →</button></div>` : '');

  const btnSw = document.getElementById('btn-switch-prov-perm');
  if (btnSw) btnSw.addEventListener('click', () => renderPermModal(null));

  const wireChipFocus = (container) => {
    container.querySelectorAll('.pwk-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = DATA.wilayah.find(x => x.kode === btn.dataset.kode);
        if (target) {
          document.getElementById('pwk-modal').classList.add('hidden');
          if (currentLevel !== 1) goToOverview();
          selectedW = target;
          adegan.selectWilayah(target);
          updateWilayahPreviewCard(target);
        }
      });
    });
  };

  const topB = [...DATA.wilayah].sort((a, b) => (b.permukiman?.backlog_pct || 0) - (a.permukiman?.backlog_pct || 0)).slice(0, 5);
  const maxB = topB[0]?.permukiman?.backlog_pct || 45;
  const bBox = document.getElementById('perm-top-backlog');
  bBox.innerHTML = topB.map(w => `
    <div class="pwk-mrow">
      <button class="pwk-chip" data-kode="${w.kode}" style="min-width:118px;text-align:left">${w.nama}</button>
      <div class="pwk-mbar"><div class="pwk-mfill" style="width:${((w.permukiman.backlog_pct / maxB) * 100).toFixed(1)}%;background:#122b49"></div></div>
      <strong style="min-width:64px;text-align:right">${fmtDec(w.permukiman.backlog_pct)}%</strong>
    </div>
  `).join('');
  wireChipFocus(bBox);

  const topJ = [...DATA.wilayah].sort((a, b) => (b.permukiman?.jalan_total || 0) - (a.permukiman?.jalan_total || 0)).slice(0, 5);
  const maxJ = topJ[0]?.permukiman?.jalan_total || 4500;
  const jBox = document.getElementById('perm-top-jalan');
  jBox.innerHTML = topJ.map(w => `
    <div class="pwk-mrow">
      <button class="pwk-chip" data-kode="${w.kode}" style="min-width:118px;text-align:left">${w.nama}</button>
      <div class="pwk-mbar"><div class="pwk-mfill" style="width:${((w.permukiman.jalan_total / maxJ) * 100).toFixed(1)}%;background:#326396"></div></div>
      <strong style="min-width:74px;text-align:right">${fmtInt(w.permukiman.jalan_total)} km</strong>
    </div>
  `).join('');
  wireChipFocus(jBox);

  const mBox = document.getElementById('perm-mantap-bars');
  const mGroups = [
    { lbl: 'Sangat Mantap (≥ 92%)', col: '#122b49', items: DATA.wilayah.filter(w => (w.permukiman?.jalan_mantap_pct || 0) >= 92) },
    { lbl: 'Mantap (85–91,9%)', col: '#326396', items: DATA.wilayah.filter(w => (w.permukiman?.jalan_mantap_pct || 0) >= 85 && (w.permukiman?.jalan_mantap_pct || 0) < 92) },
    { lbl: 'Cukup (75–84,9%)', col: '#8bb2d6', items: DATA.wilayah.filter(w => (w.permukiman?.jalan_mantap_pct || 0) >= 75 && (w.permukiman?.jalan_mantap_pct || 0) < 85) },
    { lbl: 'Perlu Perbaikan (< 75%)', col: '#c7d9eb', items: DATA.wilayah.filter(w => (w.permukiman?.jalan_mantap_pct || 0) < 75) }
  ];
  mBox.innerHTML = `<p class="pwk-explain">Rata-rata kemantapan jalan (Baik + Sedang) Provinsi Jawa Barat: <strong>${fmtDec(pmProv.jalan_mantap_pct)}%</strong>. Klik wilayah untuk menyorot di peta:</p>` +
    mGroups.map(({ lbl, col, items }) => `
      <div class="pwk-mgroup">
        <div class="pwk-mrow">
          <span style="min-width:155px;font-weight:700">${lbl}</span>
          <div class="pwk-mbar"><div class="pwk-mfill" style="width:${(items.length / 27) * 100}%;background:${col}"></div></div>
          <strong style="min-width:44px;text-align:right">${items.length} wil.</strong>
        </div>
        <div class="pwk-chips">${items.map(w => `<button class="pwk-chip" data-kode="${w.kode}">${w.nama} (${fmtDec(w.permukiman.jalan_mantap_pct)}%)</button>`).join('')}</div>
      </div>
    `).join('');
  wireChipFocus(mBox);
}

init();
