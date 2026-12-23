import { Adegan3D } from './adegan.js';

const ORDE_ROMAN = { 1: 'Orde I', 2: 'Orde II', 3: 'Orde III', 4: 'Orde IV' };
const ORDE_BG = { 1: '#1e3a5f', 2: '#3c6491', 3: '#6f94ba', 4: '#8ca9c9' };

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

let DATA = null;
let currentLevel = 1; // 1 = Jawa Barat (27 Kab/Kota), 2 = Detail Kab/Kota terisolasi
let selectedW = null;
let activeLens = 'gap';
let selectedFas = 'rs';
let listMode = 'top5'; // 'top5' | 'all'
let searchQuery = '';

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
    onSelectFasilitas: (kode) => selectFasilitas(kode)
  }
);

async function init() {
  const res = await fetch('./data.json');
  DATA = await res.json();

  adegan.loadData(DATA);

  document.getElementById('kpi-wilayah').textContent = `${DATA.meta.jumlah_wilayah} Kab/Kota`;
  document.getElementById('kpi-penduduk').textContent = `${fmtDec(DATA.meta.total_penduduk / 1e6)} Juta Jiwa`;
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

function goToDetail(w, updateHash = true) {
  currentLevel = 2;
  selectedW = w;
  viewJabar.classList.add('hidden');
  viewDetail.classList.remove('hidden');

  const fullName = w.nama_lengkap || w.nama;
  const ordeEl = document.getElementById('det-orde');
  ordeEl.textContent = ORDE_ROMAN[w.orde] || `Orde ${w.orde}`;
  ordeEl.style.background = ORDE_BG[w.orde] || '#7c95b0';
  document.getElementById('det-rtrw').textContent = `RTRW: ${w.rtrw}`;
  document.getElementById('det-nama').textContent = fullName;
  document.getElementById('det-sub').textContent =
    `Penduduk ${fmtInt(w.penduduk)} jiwa · Luas ${fmtDec(w.luas_km2)} km² · Skor Sentralitas ${fmtDec(w.skor)} (#${w.peringkat}) · Pemenuhan SNI ${fmtDec(w.pemenuhan)}%.`;

  adegan.showKabKotaDetail(w, activeLens);
  renderFasilitasList();
  selectFasilitas('rs');
  updateBreadcrumb();
  document.getElementById('foot-left').textContent = FOOT_LENS[activeLens];

  if (updateHash) {
    const targetHash = `#${encodeURIComponent(fullName)}`;
    if (location.hash !== targetHash) history.pushState(null, '', targetHash);
  }
}

function updateBreadcrumb() {
  const bc = document.getElementById('breadcrumb');
  const btnBack = document.getElementById('btn-back-level');
  const btnReset = document.getElementById('btn-reset-root');

  btnBack.disabled = currentLevel === 1;
  btnReset.disabled = currentLevel === 1;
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
function renderTop5() {
  const ol = document.getElementById('list-top5');
  const titleEl = document.getElementById('left-list-title');
  const searchWrap = document.getElementById('wilayah-search-wrap');
  ol.innerHTML = '';

  let items = listMode === 'all' ? DATA.wilayah : DATA.wilayah.slice(0, 5);
  if (listMode === 'all' && searchQuery) {
    const q = searchQuery.toLowerCase();
    items = items.filter(w =>
      (w.nama_lengkap || w.nama).toLowerCase().includes(q) ||
      (w.ibukota && w.ibukota.nama.toLowerCase().includes(q))
    );
  }

  if (titleEl) titleEl.textContent = listMode === 'all' ? 'Daftar 27 Kab/Kota' : 'Top 5 Pusat Pelayanan';
  if (searchWrap) searchWrap.classList.toggle('hidden', listMode !== 'all');
  ol.classList.toggle('scrollable', listMode === 'all');

  if (!items.length) {
    ol.innerHTML = '<li class="muted" style="padding:10px;text-align:center">Wilayah tidak ditemukan</li>';
    return;
  }

  items.forEach((w) => {
    const li = document.createElement('li');
    li.className = `rank-item ${selectedW && selectedW.kode === w.kode ? 'active' : ''}`;
    li.dataset.kode = w.kode;
    li.innerHTML = `
      <div class="rank-left">
        <span class="rank-num" style="background:${ORDE_BG[w.orde] || '#1e3a5f'}">${w.peringkat}</span>
        <span class="rank-name">${w.nama_lengkap || w.nama}</span>
      </div>
      <div class="rank-right">
        <span class="rank-skor">${fmtDec(w.skor)}</span>
        <span class="rank-sni">SNI ${fmtDec(w.pemenuhan)}%</span>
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
  ordeEl.textContent = ORDE_ROMAN[w.orde] || `Orde ${w.orde}`;
  ordeEl.style.background = ORDE_BG[w.orde] || '#7c95b0';

  document.getElementById('sel-rtrw').textContent = `RTRW: ${w.rtrw}`;
  document.getElementById('sel-nama').textContent = fullName;
  const capTxt = w.ibukota ? `Ibu kota: ${w.ibukota.nama} · ` : '';
  document.getElementById('sel-meta').textContent =
    `${capTxt}${fmtDec(w.penduduk / 1e6)} Juta Jiwa · ${fmtInt(w.luas_km2)} km²`;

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
}

// =========================================================================
// LEVEL 2: 10 FACILITIES LIST & DETAIL CARD
// =========================================================================
function renderFasilitasList() {
  const ul = document.getElementById('list-fasilitas');
  ul.innerHTML = '';
  document.getElementById('det-lens-hint').textContent = LENS_HINTS[activeLens];

  for (const f of DATA.fasilitas) {
    const st = selectedW.fasilitas[f.kode];
    let valHtml = '';
    if (activeLens === 'gap') {
      const cls = st.gap >= 0 ? 'txt-surplus' : 'txt-defisit';
      const sign = st.gap >= 0 ? '+' : '';
      valHtml = `<span class="fas-val ${cls}">${sign}${fmtInt(st.gap)} (${fmtDec(st.pct)}%)</span>`;
    } else if (activeLens === 'skor') {
      valHtml = `<span class="fas-val">${fmtDec(st.skor)}</span>`;
    } else if (activeLens === 'eksisting') {
      valHtml = `<span class="fas-val">${fmtInt(st.n)} unit</span>`;
    } else {
      valHtml = `<span class="fas-val">${fmtDec(st.rasio)}</span>`;
    }

    const li = document.createElement('li');
    li.className = `fas-item ${f.kode === selectedFas ? 'active' : ''}`;
    li.dataset.kode = f.kode;
    li.innerHTML = `
      <span class="fas-left">
        <i class="fas-dot" style="background:${f.warna}"></i>
        ${f.nama}
      </span>
      ${valHtml}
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
  document.getElementById('btn-pwk-modal').addEventListener('click', () => {
    renderPwkModal();
    modal.classList.remove('hidden');
  });
  document.getElementById('btn-close-pwk').addEventListener('click', () => modal.classList.add('hidden'));
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.add('hidden');
  });

  document.querySelectorAll('.toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const m = btn.dataset.mapMetric;
      adegan.setMapMetric(m);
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
      } else {
        legTitle.textContent = 'Hirarki Pusat Pelayanan';
        legGrid.innerHTML = `
          <span class="leg-item"><i class="dot orde-1"></i>Orde I</span>
          <span class="leg-item"><i class="dot orde-2"></i>Orde II</span>
          <span class="leg-item"><i class="dot orde-3"></i>Orde III</span>
          <span class="leg-item"><i class="dot orde-4"></i>Orde IV</span>
        `;
      }
    });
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

init();
