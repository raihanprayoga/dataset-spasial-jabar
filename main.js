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
  gap: 'Merah = Defisit (<100% SNI) · Hijau = Memenuhi/Surplus (≥100% SNI) · Posisi simbol bersifat agregat tingkat Kab/Kota',
  skor: 'Tinggi simbol = Kontribusi Skor Sentralitas Marshall · Posisi simbol bersifat agregat tingkat Kab/Kota',
  eksisting: 'Tinggi simbol = Jumlah Unit Eksisting (skala logaritmik) · Posisi simbol bersifat agregat tingkat Kab/Kota',
  rasio: 'Tinggi simbol = Kepadatan Fasilitas per 100.000 Jiwa · Posisi simbol bersifat agregat tingkat Kab/Kota'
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
  target: '<path d="M10 2a8 8 0 100 16 8 8 0 000-16zm0 3a5 5 0 110 10 5 5 0 010-10zm0 3a2 2 0 100 4 2 2 0 000-4z"/>'
};
const ico = (name) => `<svg class="ico" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">${ICONS[name] || ''}</svg>`;

let DATA = null;
let KEC_DATA = null;
let selectedKecId = null;
let currentLevel = 1; // 1 = Jawa Barat (27 Kab/Kota), 2 = Detail Kab/Kota terisolasi
let activeTheme = 'sentralitas'; // 'sentralitas' | 'kependudukan'
let activeMapMetric = 'skor';
const themeMetric = { sentralitas: 'skor', kependudukan: 'kepadatan' };
let selectedW = null;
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
    onSelectFasilitas: (kode) => selectFasilitas(kode),
    onSelectKecamatan: (kec) => selectKecamatanItem(kec)
  }
);

async function init() {
  const res = await fetch('./data.json');
  DATA = await res.json();

  adegan.loadData(DATA);

  document.getElementById('kpi-wilayah').textContent = `${DATA.meta.jumlah_wilayah} Kab/Kota`;
  document.getElementById('kpi-penduduk').textContent = `${fmtInt(DATA.meta.total_penduduk)} Jiwa`;
  document.getElementById('kpi-sni').textContent = `${fmtDec(DATA.meta.rata_pemenuhan)}%`;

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
    'Drag untuk putar · Scroll untuk zoom · Klik kabupaten/kota untuk membuka detail fasilitas';

  if (updateHash && location.hash) {
    history.pushState(null, '', location.pathname);
  }
}

async function ensureKecData() {
  if (KEC_DATA) return KEC_DATA;
  const res = await fetch('./kecamatan.json');
  KEC_DATA = await res.json();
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
    document.getElementById('det-dep-lbl').innerHTML = `${ico('scale')} Ketergantungan`;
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

    document.getElementById('fas-lbl-1').textContent = 'Eksisting';
    document.getElementById('fas-sub-1').textContent = 'unit tersedia';
    document.getElementById('fas-lbl-2').textContent = 'Kebutuhan SNI';
    document.getElementById('fas-sub-2').textContent = 'unit ideal';
    document.getElementById('fas-lbl-3').textContent = 'Gap Fasilitas';
    document.getElementById('fas-lbl-4').textContent = 'Skor Marshall';

    adegan.showKabKotaDetail(w, activeLens);
    renderFasilitasList();
    selectFasilitas('rs');
    document.getElementById('foot-left').textContent = FOOT_LENS[activeLens];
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

  if (btnReset) btnReset.disabled = currentLevel === 1;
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

  let ranked = [...DATA.wilayah];
  if (activeTheme === 'kependudukan') {
    const field = activeMapMetric;
    if (field === 'ipm') {
      ranked.sort((a, b) => (b.ipm || 0) - (a.ipm || 0));
    } else {
      ranked.sort((a, b) => ((b.demo && b.demo[field]) || 0) - ((a.demo && a.demo[field]) || 0));
    }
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
      ? 'Daftar 27 Kab/Kota (Urutan BPS)'
      : (activeTheme === 'kependudukan' ? (DEMO_TITLES[activeMapMetric] || 'Top 5 Kependudukan') : 'Top 5 Pusat Pelayanan');
  }
  if (searchWrap) searchWrap.classList.toggle('hidden', listMode !== 'all');
  ol.classList.toggle('scrollable', listMode === 'all');

  if (!items.length) {
    ol.innerHTML = '<li class="muted" style="padding:10px;text-align:center">Wilayah tidak ditemukan</li>';
    return;
  }

  items.forEach((w, idx) => {
    const tierRank = activeTheme === 'kependudukan' ? (rankMap.get(w.kode) || 27) : w.peringkat;
    const displayNum = listMode === 'all' ? (pool.findIndex(x => x.kode === w.kode) + 1) : tierRank;
    const d = w.demo || {};
    let rightTop = fmtDec(w.skor);
    let rightSub = `SNI ${fmtDec(w.pemenuhan)}%`;
    let badgeBg = ORDE_BG[w.orde] || '#1e3a5f';

    if (activeTheme === 'kependudukan') {
      badgeBg = tierRank <= 5 ? '#1e3a5f' : tierRank <= 12 ? '#3c6491' : tierRank <= 20 ? '#6f94ba' : '#8ca9c9';
      if (activeMapMetric === 'kepadatan') {
        rightTop = `${fmtInt(d.kepadatan)}/km²`;
        rightSub = `${fmtInt(w.penduduk)} · ${fmtDec(d.dist_pct)}%`;
      } else if (activeMapMetric === 'laju') {
        rightTop = `+${fmtDec(d.laju)}%`;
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

    document.getElementById('demo-rjk-txt').textContent = `Rasio JK ${fmtDec(d.rasio_jk)}`;
    document.getElementById('demo-bar-m').style.width = `${pctL.toFixed(1)}%`;
    document.getElementById('demo-bar-f').style.width = `${pctP.toFixed(1)}%`;
    document.getElementById('demo-laki-lbl').textContent = `L: ${fmtInt(d.laki)} (${fmtDec(pctL)}%)`;
    document.getElementById('demo-perem-lbl').textContent = `P: ${fmtInt(d.perempuan)} (${fmtDec(pctP)}%)`;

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

    const demoKv = [
      ['Rasio Ketergantungan', d.dep_total ? `${fmtDec(d.dep_total)}% (${d.tipe_piramida || 'Stasioner'})` : '—'],
      ['Usia Produktif (15–64)', d.pct_produktif ? `${fmtDec(d.pct_produktif)}% · Lansia ${fmtDec(d.pct_lansia)}%` : '—'],
      ['Indeks Penuaan', d.indeks_penuaan ? `${fmtDec(d.indeks_penuaan)} · ${d.status_bonus || ''}` : '—'],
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
      const sign = st.gap >= 0 ? '+' : '';
      valHtml = `<span class="fas-val ${cls}">${sign}${fmtInt(st.gap)} (${fmtDec(st.pct)}%)</span>`;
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
          <i class="fas-dot" style="background:${f.warna}"></i>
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
  gapEl.textContent = `${st.gap >= 0 ? '+' : ''}${fmtInt(st.gap)}`;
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
      if (selectedW && KEC_DATA && KEC_DATA[selectedW.kode]) {
        renderKecamatanList(selectedW, KEC_DATA[selectedW.kode]);
      }
    });
  }

  // Collapsible left & right panels (applies smoothly across both Level 1 & Level 2)
  const panelHidden = { left: false, right: false };
  const syncSidePanels = () => {
    document.querySelectorAll('.panel-left').forEach(p => p.classList.toggle('panel-hidden', panelHidden.left));
    document.querySelectorAll('.panel-right').forEach(p => p.classList.toggle('panel-hidden', panelHidden.right));
    document.getElementById('reopen-left').classList.toggle('hidden', !panelHidden.left);
    document.getElementById('reopen-right').classList.toggle('hidden', !panelHidden.right);
  };
  document.querySelectorAll('.panel-hide-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      panelHidden[btn.dataset.toggleSide] = true;
      syncSidePanels();
    });
  });
  document.getElementById('reopen-left').addEventListener('click', () => { panelHidden.left = false; syncSidePanels(); });
  document.getElementById('reopen-right').addEventListener('click', () => { panelHidden.right = false; syncSidePanels(); });

  document.getElementById('btn-back-level').addEventListener('click', () => {
    if (currentLevel === 2) goToOverview();
  });

  document.getElementById('btn-reset-root').addEventListener('click', () => goToOverview());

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
  const openSummaryModal = async (forceDemo = false, scopeRegion = null) => {
    const isDemo = forceDemo || activeTheme === 'kependudukan';
    document.getElementById('pwk-modal-grid').classList.toggle('hidden', isDemo);
    document.getElementById('demo-modal-grid').classList.toggle('hidden', !isDemo);
    if (isDemo) {
      const targetW = scopeRegion || (currentLevel === 2 ? selectedW : null);
      if (targetW) await ensureKecData();
      renderDemoModal(targetW);
    } else {
      document.getElementById('pwk-modal-title').textContent = 'Ringkasan Struktur Wilayah Jawa Barat';
      document.getElementById('pwk-modal-sub').textContent = 'Sintesis Skalogram Marshall, Rank-Size Rule (Zipf), Kesesuaian RTRW Perda 9/2022, Prioritas Intervensi & Model Gravitasi.';
      renderPwkModal();
    }
    modal.classList.remove('hidden');
  };

  document.getElementById('btn-pwk-modal').addEventListener('click', () => openSummaryModal(false, null));
  const btnDemoDetail = document.getElementById('btn-open-demo-detail');
  if (btnDemoDetail) btnDemoDetail.addEventListener('click', () => { if (selectedW) goToDetail(selectedW); });
  const btnPiramida = document.getElementById('btn-open-piramida');
  if (btnPiramida) btnPiramida.addEventListener('click', () => openSummaryModal(true, selectedW));
  document.getElementById('btn-close-pwk').addEventListener('click', () => modal.classList.add('hidden'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.add('hidden');
  });

  const applyMapMetric = (m) => {
    activeMapMetric = m;
    themeMetric[activeTheme] = m;
    adegan.setMapMetric(m);

    const activeGroup = activeTheme === 'kependudukan'
      ? document.getElementById('mode-kependudukan')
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
        <span class="leg-item"><i class="dot orde-1"></i>≥ 80 Sangat Tinggi</span>
        <span class="leg-item"><i class="dot orde-2"></i>76–79,9 Tinggi</span>
        <span class="leg-item"><i class="dot orde-3"></i>73–75,9 Menengah+</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 73 Menengah</span>
      `;
    } else if (m === 'kepadatan') {
      legTitle.textContent = 'Kepadatan Penduduk (Jiwa/km²)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ 8.000 Sangat Padat</span>
        <span class="leg-item"><i class="dot orde-2"></i>2.000–7.999 Padat</span>
        <span class="leg-item"><i class="dot orde-3"></i>1.000–1.999 Sedang</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 1.000 Rendah</span>
      `;
    } else if (m === 'laju') {
      legTitle.textContent = 'Laju Pertumbuhan (%/Tahun)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ 1,25% Cepat</span>
        <span class="leg-item"><i class="dot orde-2"></i>1,05–1,24% Tinggi</span>
        <span class="leg-item"><i class="dot orde-3"></i>0,85–1,04% Sedang</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 0,85% Lambat</span>
      `;
    } else if (m === 'rasio_jk') {
      legTitle.textContent = 'Rasio Jenis Kelamin (L / 100 P)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ 104,0 Dominan L</span>
        <span class="leg-item"><i class="dot orde-2"></i>102,5–103,9 Tinggi</span>
        <span class="leg-item"><i class="dot orde-3"></i>101,0–102,4 Seimbang+</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 101,0 Seimbang</span>
      `;
    } else if (m === 'tpt') {
      legTitle.textContent = 'Pengangguran Terbuka (TPT 2025)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ 7,8% Tinggi</span>
        <span class="leg-item"><i class="dot orde-2"></i>6,8–7,7% Atas Rata2</span>
        <span class="leg-item"><i class="dot orde-3"></i>5,5–6,7% Menengah</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; 5,5% Rendah</span>
      `;
    } else if (m === 'umk') {
      legTitle.textContent = 'UMK Provinsi Jawa Barat (2026)';
      legGrid.innerHTML = `
        <span class="leg-item"><i class="dot orde-1"></i>≥ Rp 5,0 Jt</span>
        <span class="leg-item"><i class="dot orde-2"></i>Rp 3,8–4,9 Jt</span>
        <span class="leg-item"><i class="dot orde-3"></i>Rp 2,8–3,7 Jt</span>
        <span class="leg-item"><i class="dot orde-4"></i>&lt; Rp 2,8 Jt</span>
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

    if (activeTheme === 'kependudukan') renderTop5();
  };

  const setTheme = (theme) => {
    activeTheme = theme;
    const isDemo = theme === 'kependudukan';

    document.querySelectorAll('.theme-btn').forEach(b => {
      const on = b.dataset.theme === theme;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });

    document.getElementById('mode-sentralitas').classList.toggle('hidden', isDemo);
    document.getElementById('mode-kependudukan').classList.toggle('hidden', !isDemo);
    document.getElementById('card-body-sentralitas').classList.toggle('hidden', isDemo);
    document.getElementById('card-body-kependudukan').classList.toggle('hidden', !isDemo);

    const btnGrav = document.getElementById('btn-gravity-toggle');
    if (btnGrav) btnGrav.classList.toggle('hidden', isDemo);
    adegan.setThemeVisuals(isDemo);

    const dm = (DATA && DATA.meta && DATA.meta.kependudukan) || {};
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
    } else {
      document.getElementById('header-subtitle').textContent =
        'Struktur ruang, sentralitas fasilitas, sosial-ekonomi, dan perekonomian 27 kabupaten/kota.';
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
        document.getElementById('foot-left').textContent = FOOT_LENS[activeLens];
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

  // 3b. Tipologi Klassen (PDRB 2025, Unified Slate Navy)
  renderGroup(
    'pwk-klassen-bars',
    `Klasifikasi PDRB/Kapita (rata-rata Rp ${fmtDec(meta.avg_pdrb_kapita_jt || 57)} Jt) vs Laju Pertumbuhan (rata-rata ${fmtDec(meta.avg_laju_pdrb || 5.47)}%):`,
    [
      { lbl: 'K1 · Maju & Tumbuh Cepat', col: '#1e3a5f', items: DATA.wilayah.filter(w => w.klassen === 1) },
      { lbl: 'K2 · Maju Tertekan', col: '#3c6491', items: DATA.wilayah.filter(w => w.klassen === 2) },
      { lbl: 'K3 · Berkembang Cepat', col: '#6f94ba', items: DATA.wilayah.filter(w => w.klassen === 3) },
      { lbl: 'K4 · Relatif Tertinggal', col: '#b0c5db', items: DATA.wilayah.filter(w => w.klassen === 4) }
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
  const bonusLbl = useRegion ? (src.status_bonus || 'Window of Opportunity') : 'Window of Opportunity';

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
        <div class="stat-box"><span class="stat-lbl">Status &amp; Tipe</span><strong class="stat-num stat-num-sm">${src.tipe_piramida}</strong><span class="stat-sub">${src.status_bonus}</span></div>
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

init();
