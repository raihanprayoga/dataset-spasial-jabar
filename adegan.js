import * as THREE from './vendor/three/three.module.min.js';
import { createBuilding } from './bangunan.js';
import { createSectorModel } from './sektor3d.js';

const nf = new Intl.NumberFormat('id-ID');

const ORDE_COLORS = {
  1: 0x122b49, // Deep Midnight Navy
  2: 0x326396, // Royal Slate Blue
  3: 0x8bb2d6, // Crisp Sky Blue
  4: 0xe8f0f8  // Near-White Ice Blue
};

function parseRing2D(ringStr) {
  return ringStr.split(';').map(pair => {
    const [x, y] = pair.split(',').map(Number);
    return new THREE.Vector2(x, -y); // +y in 2D shape becomes -z (North) after rotateX(-PI/2)
  });
}

function pointInRing(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x, yi = pts[i].y;
    const xj = pts[j].x, yj = pts[j].y;
    const intersect = ((yi > py) !== (yj > py)) &&
      (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Sample N well-spaced interior positions strictly inside the actual polygon boundary
 * (excluding any enclave holes) using grid candidates + farthest-point selection.
 */
function samplePointsInsidePolygons(ringsData, count) {
  const polys = ringsData.map(r => {
    const outerStr = typeof r === 'string' ? r : r.outer;
    const outer = parseRing2D(outerStr);
    const holes = (r.holes || []).map(parseRing2D);
    return { outer, holes };
  }).filter(p => p.outer.length >= 3);

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of polys) {
    for (const pt of p.outer) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
  }

  const isInside = (x, y) => {
    for (const p of polys) {
      if (pointInRing(x, y, p.outer)) {
        let inHole = false;
        for (const h of p.holes) {
          if (pointInRing(x, y, h)) { inHole = true; break; }
        }
        if (!inHole) return true;
      }
    }
    return false;
  };

  // Build candidate grid inside bounding box
  const candidates = [];
  const steps = 26;
  const dx = (maxX - minX) / steps;
  const dy = (maxY - minY) / steps;
  for (let ix = 1; ix < steps; ix++) {
    for (let iy = 1; iy < steps; iy++) {
      const x = minX + ix * dx;
      const y = minY + iy * dy;
      if (isInside(x, y)) {
        // Prefer points with clearance from boundary
        const clear = isInside(x + dx * 0.45, y) && isInside(x - dx * 0.45, y) &&
                      isInside(x, y + dy * 0.45) && isInside(x, y - dy * 0.45);
        candidates.push({ x, y, clear });
      }
    }
  }

  const pool = candidates.filter(c => c.clear).length >= count
    ? candidates.filter(c => c.clear)
    : candidates;

  if (!pool.length) {
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    return Array.from({ length: count }, (_, i) => ({
      x: cx + ((i % 5) - 2) * 3,
      y: cy + (Math.floor(i / 5) - 0.5) * 3
    }));
  }

  // Pick first point closest to center, then greedy farthest-point sampling
  const midX = (minX + maxX) * 0.5;
  const midY = (minY + maxY) * 0.5;
  pool.sort((a, b) => Math.hypot(a.x - midX, a.y - midY) - Math.hypot(b.x - midX, b.y - midY));

  const chosen = [pool[0]];
  while (chosen.length < count && chosen.length < pool.length) {
    let best = null;
    let bestMinD = -1;
    for (const c of pool) {
      let minD = Infinity;
      for (const s of chosen) {
        const d = (c.x - s.x) ** 2 + (c.y - s.y) ** 2;
        if (d < minD) minD = d;
      }
      if (minD > bestMinD) {
        bestMinD = minD;
        best = c;
      }
    }
    if (!best) break;
    chosen.push(best);
  }

  // Sort left-to-right, top-to-bottom for orderly visual reading
  chosen.sort((a, b) => (Math.round(b.y / 6) - Math.round(a.y / 6)) || (a.x - b.x));
  return chosen;
}

const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeOutBack = t => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);

/** Cek apakah titik (koordinat dunia) ada di daratan wilayah. */
function makeLandTest(rings, cx, cz, scale) {
  const polys = rings.map(r => ({
    outer: parseRing2D(typeof r === 'string' ? r : r.outer),
    holes: (r.holes || []).map(parseRing2D)
  })).filter(p => p.outer.length >= 3);
  return (x, z) => {
    const px = x / scale + cx, py = -(z / scale + cz);
    return polys.some(p => pointInRing(px, py, p.outer) && !p.holes.some(h => pointInRing(px, py, h)));
  };
}

/**
 * Fast O(1) rasterized land mask + land-only curved road planner (~6ms instead of ~700ms!).
 * Evaluates point-in-polygon ONCE per cell on a 53x53 grid, then reuses the grid for
 * margin checks, Dijkstra routing, and O(1) tree placement!
 */
function buildLandGrid(isLand) {
  const CELL = 2.0, HALF = 26, N = HALF * 2 + 1;
  const land = new Uint8Array(N * N);
  for (let iz = 0; iz < N; iz++) {
    const z = (iz - HALF) * CELL;
    for (let ix = 0; ix < N; ix++) {
      const x = (ix - HALF) * CELL;
      if (isLand(x, z)) land[iz * N + ix] = 1;
    }
  }
  const fastIsLand = (x, z) => {
    const ix = Math.round(x / CELL + HALF);
    const iz = Math.round(z / CELL + HALF);
    if (ix < 0 || iz < 0 || ix >= N || iz >= N) return false;
    return land[iz * N + ix] === 1;
  };
  return { CELL, HALF, N, land, fastIsLand };
}

function planRoads(grid, pts) {
  const { CELL, HALF, N, land, fastIsLand } = grid;
  const pos = i => ({ x: (i % N - HALF) * CELL, z: (Math.floor(i / N) - HALF) * CELL });
  const cost = new Float32Array(N * N); // 0 = tidak bisa dilewati
  const isLandCell = (ix, iz) => ix >= 0 && iz >= 0 && ix < N && iz < N && land[iz * N + ix] === 1;

  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const i = iz * N + ix;
      if (!land[i]) continue;
      if (!isLandCell(ix + 1, iz) || !isLandCell(ix - 1, iz) || !isLandCell(ix, iz + 1) || !isLandCell(ix, iz - 1)) continue;
      const x = (ix - HALF) * CELL, z = (iz - HALF) * CELL;
      let c = 1 + 0.5 * (Math.sin(x * 0.19 + z * 0.07) + Math.sin(z * 0.23 - x * 0.05) + 2) / 2;
      if (!isLandCell(ix + 2, iz) || !isLandCell(ix - 2, iz) || !isLandCell(ix, iz + 2) || !isLandCell(ix, iz - 2)) c += 1.2;
      if (pts.some(p => Math.abs(p.x + 0.6 - x) < 5.6 && Math.abs(p.z - z) < 5.2)) c += 25;
      cost[i] = c;
    }
  }

  // gerbang = sel daratan terdekat di depan tiap gedung
  const gates = pts.map(p => {
    let best = -1, bd = Infinity;
    for (let i = 0; i < N * N; i++) {
      if (!cost[i]) continue;
      const q = pos(i), d = Math.hypot(q.x - p.x, q.z - (p.z + 5.8));
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  });

  const dijkstra = src => {
    const dist = new Float64Array(N * N).fill(Infinity), prev = new Int32Array(N * N).fill(-1);
    const heap = [[0, src]];
    dist[src] = 0;
    const push = e => {
      let i = heap.push(e) - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= e[0]) break;
        heap[i] = heap[p]; i = p;
      }
      heap[i] = e;
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        let i = 0;
        for (;;) {
          let c = i * 2 + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[c][0] >= last[0]) break;
          heap[i] = heap[c]; i = c;
        }
        heap[i] = last;
      }
      return top;
    };
    while (heap.length) {
      const [d, u] = pop();
      if (d > dist[u]) continue;
      const ux = u % N, uz = Math.floor(u / N);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const x = ux + dx, z = uz + dz;
        if ((!dx && !dz) || x < 0 || z < 0 || x >= N || z >= N) continue;
        const v = z * N + x;
        if (!cost[v]) continue;
        const nd = d + (dx && dz ? 1.414 : 1) * (cost[u] + cost[v]) / 2;
        if (nd < dist[v]) { dist[v] = nd; prev[v] = u; push([nd, v]); }
      }
    }
    return { dist, prev };
  };

  // pohon rentang minimum
  const trees = gates.map(g => g < 0 ? null : dijkstra(g));
  const todo = new Set(gates.map((_, i) => i).filter(i => gates[i] >= 0));
  const adj = new Map();
  const link = (a, b) => {
    if (!adj.has(a)) adj.set(a, new Set());
    adj.get(a).add(b);
  };
  while (todo.size) {
    const first = todo.values().next().value;
    todo.delete(first);
    const done = [first];
    for (;;) {
      let bu = -1, bv = -1, bd = Infinity;
      for (const u of done) for (const v of todo) {
        const d = trees[u].dist[gates[v]];
        if (d < bd) { bd = d; bu = u; bv = v; }
      }
      if (bv < 0) break;
      todo.delete(bv); done.push(bv);
      for (let c = gates[bv]; c !== gates[bu]; c = trees[bu].prev[c]) {
        const p = trees[bu].prev[c];
        link(c, p); link(p, c);
      }
    }
  }

  const isNode = i => adj.get(i).size !== 2 || gates.includes(i);
  const seen = new Set(), key = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`;
  const roads = [];
  for (const [start, next] of adj) {
    if (!isNode(start)) continue;
    for (let cur of next) {
      if (seen.has(key(start, cur))) continue;
      const chain = [start];
      let prev = start;
      seen.add(key(prev, cur));
      while (!isNode(cur)) {
        chain.push(cur);
        const n = [...adj.get(cur)].find(v => v !== prev);
        prev = cur; cur = n;
        seen.add(key(prev, cur));
      }
      chain.push(cur);

      const toV = i => { const q = pos(i); return new THREE.Vector3(q.x, 0, q.z); };
      const smooth = step => {
        const ids = chain.filter((_, i) => i % step === 0 && i < chain.length - Math.ceil(step / 2));
        if (!ids.length || ids[0] !== chain[0]) ids.unshift(chain[0]);
        if (ids[ids.length - 1] !== chain[chain.length - 1]) ids.push(chain[chain.length - 1]);
        const ptsV = ids.map(toV);
        if (ptsV.length < 2) return null;
        const curve = new THREE.CatmullRomCurve3(ptsV, false, 'centripetal');
        const len = curve.getLength();
        if (len < 0.01) return null;
        return { a: start, b: cur, len, points: curve.getSpacedPoints(Math.max(2, Math.ceil(len / 0.8))) };
      };
      let road = smooth(3) || smooth(1);
      if (road && road.points.some(p => !fastIsLand(p.x, p.z))) road = smooth(1);
      if (road) roads.push(road);
    }
  }
  return roads;
}

/** Pita datar mengikuti deretan titik. */
function ribbon(points, width, y, mat) {
  const v = [], idx = [];
  points.forEach((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const nx = (b.z - a.z) / l * width / 2, nz = -(b.x - a.x) / l * width / 2;
    v.push(p.x + nx, y, p.z + nz, p.x - nx, y, p.z - nz);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}

export class Adegan3D {
  constructor(canvas, labelLayer, callbacks) {
    this.canvas = canvas;
    this.labelLayer = labelLayer;
    this.cb = callbacks;

    // Administrative drill-down level: 1 (Jawa Barat — 27 Kab/Kota) | 2 (Detail Kab/Kota terisolasi)
    this.level = 1;
    this.mapMetric = 'skor';
    this.detailLens = 'gap';

    this.data = null;
    this.selectedWilayah = null;
    this.hoveredWilayah = null;
    this.selectedFasilitas = null;
    this.hoveredFasilitas = null;

    // Camera spherical orbit state (North = straight up, theta = 0, consistent across all levels!)
    this.camTarget = new THREE.Vector3(0, 0, 0);
    this.camGoalTarget = new THREE.Vector3(0, 0, 0);
    this.northTheta = 0.0;
    this.orbit = { theta: 0.0, phi: 0.74, radius: 340 };
    this.orbitGoal = { theta: 0.0, phi: 0.74, radius: 340 };
    this.dragging = false;
    this.dragMoved = false;
    this.lastPtr = { x: 0, y: 0 };
    this.lastFrameTime = performance.now();

    // Strictly separated administrative layers + cache for instant zero-delay transitions
    this.kabkotaLayer = new THREE.Group();
    this.detailLayer = new THREE.Group();
    this.kabkotaLayer.visible = true;
    this.detailLayer.visible = false;
    this.detailCache = new Map();
    this.demoDetailCache = new Map();
    this.ekoDetailCache = new Map();
    this.permDetailCache = new Map();
    this.detailScaleGoal = 1.0;
    this.isDemoTheme = false;
    this.isKecDetail = false;
    this.kecMeshes = [];
    this.hoveredKec = null;
    this.selectedKec = null;

    this.wilayahMeshes = [];
    this.fasMeshes = [];
    this.detailAnimators = [];
    this.gravityGroup = new THREE.Group();
    this.gravityEnabled = true;
    this.lastGravityKode = null;

    this.pinEls = [];
    this.calloutEl = null;
    this.pointerPx = { x: 0, y: 0 };
    this.tipEl = null;
    this.tipKey = '';

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-9, -9);
    this._initTooltip();

    this._initThree();
    this._initEvents();
    this._animate();
  }

  _initThree() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, 1, 3500);
    this._resize();
    this.orbit.radius = this.orbitGoal.radius = this._getRadiusForSpan(330, 340);

    // Warm studio lighting
    const hemi = new THREE.HemisphereLight(0xfffaf0, 0xc9c0b1, 1.05);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff5e4, 1.35);
    sun.position.set(160, 280, 150);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -280;
    sun.shadow.camera.right = 280;
    sun.shadow.camera.top = 280;
    sun.shadow.camera.bottom = -280;
    sun.shadow.camera.near = 20;
    sun.shadow.camera.far = 750;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0xd9e8ff, 0.45);
    fill.position.set(-180, 120, -140);
    this.scene.add(fill);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(1800, 1800),
      new THREE.ShadowMaterial({ opacity: 0.13 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.5;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.scene.add(this.kabkotaLayer);
    this.scene.add(this.detailLayer);
  }

  _getRadiusForSpan(worldWidth, desktopMin) {
    const aspect = this.camera ? this.camera.aspect : (window.innerWidth / Math.max(1, window.innerHeight));
    const tanHalfH = Math.tan(THREE.MathUtils.degToRad(36) * 0.5) * Math.max(0.35, aspect);
    return Math.max(desktopMin, Math.min(1450, (worldWidth * 0.56) / tanHalfH));
  }

  _resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.level === 1) {
      this.orbitGoal.radius = this._getRadiusForSpan(330, 340);
    } else {
      this.orbitGoal.radius = this._getRadiusForSpan(155, 165);
    }
  }

  _initEvents() {
    window.addEventListener('resize', () => this._resize());

    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.dragMoved = false;
      this.lastPtr = { x: e.clientX, y: e.clientY };
      this._hideTip();
    });

    window.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.pointerPx = { x: e.clientX - rect.left, y: e.clientY - rect.top };

      // pointer di atas panel/HUD: hover peta dimatikan agar tidak ada sorotan "hantu"
      if (!this.dragging && e.target !== this.canvas) {
        this._clearHover();
        return;
      }

      if (this.dragging) {
        const dx = e.clientX - this.lastPtr.x;
        const dy = e.clientY - this.lastPtr.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) this.dragMoved = true;
        this.orbitGoal.theta -= dx * 0.0055;
        this.orbitGoal.phi = THREE.MathUtils.clamp(this.orbitGoal.phi - dy * 0.0045, 0.32, 1.32);
        this.lastPtr = { x: e.clientX, y: e.clientY };
      } else {
        this._raycastHover();
      }
    });

    window.addEventListener('pointerup', () => {
      if (this.dragging && !this.dragMoved) {
        this._handleClick();
      }
      this.dragging = false;
    });

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const minR = this.level === 2 ? 75 : 130;
      const maxR = 1450;
      this.orbitGoal.radius = THREE.MathUtils.clamp(this.orbitGoal.radius + e.deltaY * 0.28, minR, maxR);
    }, { passive: false });
  }

  // ---- tooltip fasilitas (DOM) -------------------------------------------
  _initTooltip() {
    const el = document.createElement('div');
    el.className = 'fas-tip';
    el.setAttribute('role', 'tooltip');
    (this.canvas.parentElement || document.body).appendChild(el);
    this.tipEl = el;
  }

  _showTip(hitObj) {
    if (!this.tipEl) return;
    const { fMeta, stat } = hitObj.userData;
    const key = `${fMeta.kode}|${hitObj.userData.isDemo ? 'demo' : hitObj.userData.isEko ? 'eko' : this.detailLens}`;
    if (key !== this.tipKey) {
      this.tipKey = key;
      if (hitObj.userData.isEko) {
        const es = hitObj.userData.ekoStat;
        this.tipEl.innerHTML = `
          <div class="tip-head"><strong>${fMeta.nama}</strong><span class="tip-badge">${es.basis ? 'Basis' : 'Non-Basis'}</span></div>
          <div class="tip-grid">
            <div class="tip-cell"><span>PDRB 2025</span><b>Rp ${es.adhbT} T</b></div>
            <div class="tip-cell"><span>Kontribusi</span><b>${es.pct}%</b></div>
            <div class="tip-cell"><span>LQ</span><b>${es.lq}</b></div>
          </div>`;
      } else if (hitObj.userData.isDemo) {
        const dStat = hitObj.userData.demoStat;
        this.tipEl.innerHTML = `
          <div class="tip-head"><strong>${fMeta.nama}</strong><span class="tip-badge">${fMeta.kategori}</span></div>
          <div class="tip-grid" style="grid-template-columns:1fr 1fr">
            <div class="tip-cell"><span>${dStat.valLabel}</span><b>${dStat.valText}</b></div>
            <div class="tip-cell"><span>Posisi</span><b>${dStat.vsText}</b></div>
          </div>`;
      } else {
        const ok = stat.gap >= 0;
        const gap = stat.gap < 0 ? `-${nf.format(Math.abs(stat.gap))}` : nf.format(stat.gap);
        this.tipEl.innerHTML = `
          <div class="tip-head"><strong>${fMeta.nama}</strong><span class="tip-badge ${ok ? '' : 'bad'}">${ok ? 'Surplus SNI' : 'Defisit SNI'}</span></div>
          <div class="tip-grid">
            <div class="tip-cell"><span>Eksisting</span><b>${nf.format(stat.n)}</b></div>
            <div class="tip-cell"><span>Butuh SNI</span><b>${nf.format(stat.butuh)}</b></div>
            <div class="tip-cell"><span>Gap</span><b class="${ok ? '' : 'bad'}">${gap}</b></div>
          </div>`;
      }
    }
    this.tipTargetObj = hitObj.userData.bldg || hitObj.parent || hitObj;
    this._positionTipAboveTarget();
    this.tipEl.classList.add('show');
  }

  _positionTipAboveTarget() {
    if (!this.tipEl || !this.tipTargetObj) return;
    const box = new THREE.Box3().setFromObject(this.tipTargetObj);
    if (box.isEmpty()) return;
    const v = new THREE.Vector3();
    box.getCenter(v);
    v.y = box.max.y + 1.4;
    v.project(this.camera);
    const cw = this.canvas.clientWidth;
    const ch = this.canvas.clientHeight;
    const px = Math.max(150, Math.min(cw - 150, (v.x * 0.5 + 0.5) * cw));
    const py = Math.max(108, Math.min(ch - 92, (-v.y * 0.5 + 0.5) * ch));
    this.tipEl.style.left = `${px.toFixed(1)}px`;
    this.tipEl.style.top = `${py.toFixed(1)}px`;
  }

  _hideTip() {
    this.tipTargetObj = null;
    if (this.tipEl) this.tipEl.classList.remove('show');
  }

  _clearHover() {
    if (this.level === 1) {
      if (this.hoveredWilayah) {
        this.hoveredWilayah = null;
        for (const m of this.wilayahMeshes) this._refreshWilayahState(m);
      }
    } else if (this.hoveredFasilitas) {
      this.hoveredFasilitas = null;
      this._refreshFasHighlight();
    }
    this._hideTip();
  }

  loadData(data) {
    this.data = data;
    this._buildWestJavaLayer();
    this._initLabelElements();
  }

  _addPerimeterStroke(mesh, ringsData, topY, opacity = 0.9) {
    const borderMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity
    });
    const addLoop = (pts2d) => {
      const v3 = pts2d.map(p => new THREE.Vector3(p.x, topY, -p.y));
      const bGeo = new THREE.BufferGeometry().setFromPoints(v3);
      const loop = new THREE.LineLoop(bGeo, borderMat);
      loop.renderOrder = 2;
      mesh.add(loop);
    };
    for (const ringObj of ringsData) {
      const outerStr = typeof ringObj === 'string' ? ringObj : ringObj.outer;
      const oPts = parseRing2D(outerStr);
      if (oPts.length >= 3) addLoop(oPts);
      if (ringObj.holes && ringObj.holes.length) {
        for (const holeStr of ringObj.holes) {
          const hPts = parseRing2D(holeStr);
          if (hPts.length >= 3) addLoop(hPts);
        }
      }
    }
    return borderMat;
  }

  // =========================================================================
  // LEVEL 1: INDONESIA (PROVINCES LAYER)
  // =========================================================================
  _buildIndonesiaLayer() {
    while (this.provinsiLayer.children.length) this.provinsiLayer.remove(this.provinsiLayer.children[0]);
    this.provMeshes = [];

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(235, 242, 4, 72),
      new THREE.MeshStandardMaterial({ color: 0xe7e1d4, roughness: 0.92, metalness: 0.02 })
    );
    base.position.y = -2.2;
    base.receiveShadow = true;
    this.provinsiLayer.add(base);

    for (const p of (this.data.provinsi || [])) {
      const shapes = [];
      for (const ringStr of p.rings) {
        const pts = parseRing2D(ringStr);
        if (pts.length >= 3) shapes.push(new THREE.Shape(pts));
      }
      if (!shapes.length) continue;

      const geo = new THREE.ExtrudeGeometry(shapes, {
        depth: 1,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.2,
        bevelSegments: 2
      });
      geo.rotateX(-Math.PI / 2);

      const baseColor = new THREE.Color(p.has_detail ? 0xd9534f : 0xcfc7b8);
      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: p.has_detail ? 0.5 : 0.72,
        metalness: 0.04
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const targetH = p.has_detail ? 16 : 5.5;
      mesh.scale.y = targetH;

      const borderMat = this._addPerimeterStroke(mesh, p.rings, 1.048, p.has_detail ? 0.96 : 0.75);

      mesh.userData = {
        prov: p,
        baseColor: baseColor.clone(),
        targetScaleY: targetH,
        targetY: p.has_detail ? 1.2 : 0,
        borderMat
      };

      this.provinsiLayer.add(mesh);
      this.provMeshes.push(mesh);
    }
  }

  // =========================================================================
  // LEVEL 2: JAWA BARAT (27 KABUPATEN/KOTA LAYER)
  // =========================================================================
  _buildWestJavaLayer() {
    while (this.kabkotaLayer.children.length) this.kabkotaLayer.remove(this.kabkotaLayer.children[0]);
    this.wilayahMeshes = [];
    this.pinSprites = [];
    this.sectorSprites = [];
    this.capitalMarkers = [];
    this.kabkotaLayer.add(this.gravityGroup);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(205, 212, 4, 64),
      new THREE.MeshStandardMaterial({ color: 0xe7e1d4, roughness: 0.92, metalness: 0.02 })
    );
    base.position.y = -2.2;
    base.receiveShadow = true;
    this.kabkotaLayer.add(base);

    const maxSkor = Math.max(...this.data.wilayah.map(w => w.skor));

    for (const w of this.data.wilayah) {
      const shapes = [];
      for (const ringObj of w.rings) {
        const outerStr = typeof ringObj === 'string' ? ringObj : ringObj.outer;
        const pts = parseRing2D(outerStr);
        if (pts.length >= 3) {
          const shape = new THREE.Shape(pts);
          if (ringObj.holes && ringObj.holes.length) {
            for (const holeStr of ringObj.holes) {
              const hPts = parseRing2D(holeStr);
              if (hPts.length >= 3) shape.holes.push(new THREE.Path(hPts));
            }
          }
          shapes.push(shape);
        }
      }
      if (!shapes.length) continue;

      const geo = new THREE.ExtrudeGeometry(shapes, {
        depth: 1,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.14,
        bevelSegments: 2
      });
      geo.rotateX(-Math.PI / 2);

      const baseColor = new THREE.Color(ORDE_COLORS[w.orde] || 0x7c95b0);
      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.55,
        metalness: 0.05
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const hSkor = 4 + (w.skor / maxSkor) * 44;
      const hSni = 4 + (Math.min(w.pemenuhan, 140) / 140) * 44;

      mesh.scale.y = hSkor;
      const borderMat = this._addPerimeterStroke(mesh, w.rings, 1.036, 0.9);

      const edges = new THREE.EdgesGeometry(geo, 32);
      mesh.add(new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2 })
      ));

      mesh.userData = {
        wilayah: w,
        baseColor: baseColor.clone(),
        hSkor,
        hSni,
        targetScaleY: hSkor,
        targetY: 0,
        borderMat
      };

      this.kabkotaLayer.add(mesh);
      this.wilayahMeshes.push(mesh);

      // Cartographic capital marker (titik ibukota kab/kota) sitting cleanly on top of the polygon
      if (w.ibukota) {
        const capGrp = new THREE.Group();
        const isProvCap = w.kode === '3273'; // Kota Bandung (Ibukota Provinsi)
        const rOuter = isProvCap ? 2.1 : 1.35;
        const rInner = isProvCap ? 1.25 : 0.78;
        const ringM = new THREE.Mesh(
          new THREE.CylinderGeometry(rOuter, rOuter, 0.35, 16),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        const dotM = new THREE.Mesh(
          new THREE.CylinderGeometry(rInner, rInner, 0.48, 16),
          new THREE.MeshBasicMaterial({ color: isProvCap ? 0xd94848 : 0xf2b705 })
        );
        capGrp.add(ringM, dotM);
        capGrp.position.set(w.ibukota.x, hSkor + 0.35, w.ibukota.y);
        capGrp.userData = { mesh };
        this.kabkotaLayer.add(capGrp);
        this.capitalMarkers.push(capGrp);
      }

      // Attach crisp 3D sector icon badge (visible in Sektor Dominan mode)
      if (w.eko && w.eko.dom_kode) {
        const sBadge = this._createSectorIconSprite(w.eko.dom_kode);
        sBadge.position.set(w.cx, hSkor + 4.4, w.cy);
        sBadge.visible = false;
        sBadge.userData = { wilayah: w, mesh };
        this.kabkotaLayer.add(sBadge);
        this.sectorSprites.push(sBadge);
      }

      // Attach crisp 3D rank badge (1–5) directly onto the top of Top 5 polygons (zero DOM drag lag!)
      if (w.peringkat <= 5) {
        const badge = this._createRankSprite(w.peringkat);
        badge.position.set(w.cx, hSkor + 4.8, w.cy);
        badge.userData = { rank: w.peringkat, wilayah: w, mesh };
        this.kabkotaLayer.add(badge);
        this.pinSprites.push(badge);
      }
    }
  }

  _createSectorIconSprite(kode) {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const bg = kode === 'C' ? '#122b49' : kode === 'G' ? '#326396' : kode === 'A' ? '#4f7fa8' : '#7395b8';

    ctx.beginPath();
    ctx.arc(64, 64, 48, 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    if (kode === 'C') {
      // Factory icon (sawtooth roof + chimney)
      ctx.fillRect(36, 58, 56, 30);
      ctx.beginPath();
      ctx.moveTo(36, 58); ctx.lineTo(52, 46); ctx.lineTo(52, 58);
      ctx.lineTo(68, 46); ctx.lineTo(68, 58);
      ctx.lineTo(82, 46); ctx.lineTo(82, 58);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(76, 32, 12, 26);
    } else if (kode === 'G') {
      // Storefront / shop icon
      ctx.beginPath();
      ctx.moveTo(34, 54); ctx.lineTo(42, 38); ctx.lineTo(86, 38); ctx.lineTo(94, 54);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(40, 58, 48, 30);
      ctx.fillStyle = bg;
      ctx.fillRect(58, 68, 12, 20);
    } else if (kode === 'A') {
      // Leaf / agriculture icon
      ctx.beginPath();
      ctx.moveTo(42, 86);
      ctx.quadraticCurveTo(38, 42, 86, 38);
      ctx.quadraticCurveTo(88, 82, 42, 86);
      ctx.fill();
      ctx.strokeStyle = bg;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(44, 84); ctx.lineTo(74, 52); ctx.stroke();
    } else {
      // Services / office building icon
      ctx.fillRect(42, 36, 44, 52);
      ctx.fillStyle = bg;
      for (let r = 0; r < 3; r++) {
        for (let col = 0; col < 2; col++) {
          ctx.fillRect(50 + col * 18, 44 + r * 13, 10, 7);
        }
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(9.2, 9.2, 1);
    sp.renderOrder = 10;
    return sp;
  }

  _createRankSprite(num) {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    ctx.beginPath();
    ctx.arc(64, 64, 48, 0, Math.PI * 2);
    ctx.fillStyle = '#1b2430';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 54px Figtree, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), 64, 67);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(9.5, 9.5, 1);
    sp.renderOrder = 10;
    return sp;
  }

  // =========================================================================
  // LEVEL 2: ISOLATED KABUPATEN/KOTA + SPATIAL FACILITY LAYER (CACHED, ZERO DELAY)
  // =========================================================================
  _buildDetailLayer(w) {
    while (this.detailLayer.children.length) this.detailLayer.remove(this.detailLayer.children[0]);

    if (this.detailCache.has(w.kode)) {
      const cached = this.detailCache.get(w.kode);
      this.detailLayer.add(cached.root);
      this.fasMeshes = cached.fasMeshes;
      this.detailAnimators = cached.animators;
      for (const hit of this.fasMeshes) {
        hit.userData.plinth.scale.y = 0.1;
      }
      this.introT = 0;
      this.setDetailLens(this.detailLens);
      if (this.fasMeshes.length) this.selectFasilitas(this.fasMeshes[0].userData.fMeta.kode);
      return;
    }

    const root = new THREE.Group();
    const fasMeshes = [];
    const animators = [];

    const shapes = [];
    for (const ringObj of w.rings) {
      const outerStr = typeof ringObj === 'string' ? ringObj : ringObj.outer;
      const pts = parseRing2D(outerStr);
      if (pts.length >= 3) {
        const shape = new THREE.Shape(pts);
        if (ringObj.holes && ringObj.holes.length) {
          for (const holeStr of ringObj.holes) {
            const hPts = parseRing2D(holeStr);
            if (hPts.length >= 3) shape.holes.push(new THREE.Path(hPts));
          }
        }
        shapes.push(shape);
      }
    }

    const rawGeo = new THREE.ExtrudeGeometry(shapes, {
      depth: 1,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.12,
      bevelSegments: 2
    });
    rawGeo.rotateX(-Math.PI / 2);
    rawGeo.computeBoundingBox();

    const box = rawGeo.boundingBox;
    const rawCx = (box.min.x + box.max.x) * 0.5;
    const rawCz = (box.min.z + box.max.z) * 0.5;
    const rawSpan = Math.max(box.max.x - box.min.x, box.max.z - box.min.z, 1);
    const normScale = 96 / rawSpan;

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(64, 67, 2.4, 64),
      new THREE.MeshStandardMaterial({ color: 0xe7e1d4, roughness: 0.92, metalness: 0.02 })
    );
    disc.position.y = -1.4;
    disc.receiveShadow = true;
    root.add(disc);

    const slabH = 5.2;
    const landMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(ORDE_COLORS[w.orde] || 0x7c95b0).lerp(new THREE.Color(0xf6f1e7), 0.52),
      roughness: 0.72,
      metalness: 0.03
    });
    const landMesh = new THREE.Mesh(rawGeo, landMat);
    landMesh.position.set(-rawCx * normScale, 0, -rawCz * normScale);
    landMesh.scale.set(normScale, slabH, normScale);
    landMesh.castShadow = true;
    landMesh.receiveShadow = true;
    this._addPerimeterStroke(landMesh, w.rings, 1.065, 0.96);
    root.add(landMesh);

    // Use precomputed interior points from data.json (zero runtime lag!)
    const prePts = (w.fas_pts && w.fas_pts.length >= this.data.fasilitas.length)
      ? w.fas_pts.map(([x, y]) => ({ x, y }))
      : samplePointsInsidePolygons(w.rings, this.data.fasilitas.length).map(p => ({ x: p.x, y: -p.y }));
    const surfaceY = slabH * 1.06;

    const worldPts = this.data.fasilitas.map((_, idx) => {
      const pt = prePts[idx] || { x: rawCx, y: rawCz };
      return {
        x: (pt.x - rawCx) * normScale,
        z: (pt.y - rawCz) * normScale
      };
    });

    const isLand = makeLandTest(w.rings, rawCx, rawCz, normScale);
    const landGrid = buildLandGrid(isLand);

    // 1. Jalan berkelok di atas daratan — geser titik ruas ke depan bangunan agar base tidak menutupi jalan!
    const roadPts = worldPts.map((p) => {
      const cands = [
        { x: p.x, z: p.z + 5.6 },
        { x: p.x, z: p.z - 5.6 },
        { x: p.x + 5.6, z: p.z },
        { x: p.x - 5.6, z: p.z }
      ];
      return cands.find(c =>
        landGrid.fastIsLand(c.x, c.z) &&
        worldPts.every(o => Math.hypot(c.x - o.x, c.z - o.z) > 4.6)
      ) || p;
    });
    const roads = this._buildRoadNetwork(root, landGrid, roadPts, surfaceY);

    // 2. Mobil & motor yang berkeliling di jaringan jalan
    this._addAnimatedVehicles(root, roads, surfaceY + 0.14, animators);

    // 3. Pohon bergoyang (O(1) landGrid lookup!) dan awan
    this._addMiniatureTrees(root, worldPts, surfaceY, landGrid.fastIsLand, roads, animators);
    this._addClouds(root, animators);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(6.6, 7.3, 48),
      new THREE.MeshBasicMaterial({ color: 0x1b2430, transparent: true, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    root.add(ring);
    let pulse = 0;
    animators.push((dt) => {
      pulse = (pulse + dt * 0.8) % 1;
      const hit = fasMeshes.find(h => h.userData.fMeta.kode === this.selectedFasilitas);
      ring.visible = !!hit;
      if (!hit) return;
      const g = hit.userData.group.position;
      ring.position.set(g.x, surfaceY + 0.34, g.z);
      ring.scale.setScalar(1 + pulse * 0.25);
      ring.material.opacity = 0.7 * (1 - pulse);
    });

    // Compute adaptive site scale from pairwise spacing so narrow/small territories never crowd or overhang edges
    let minPair = Infinity;
    for (let i = 0; i < worldPts.length; i++) {
      for (let j = i + 1; j < worldPts.length; j++) {
        const d = Math.hypot(worldPts[i].x - worldPts[j].x, worldPts[i].z - worldPts[j].z);
        if (d < minPair) minPair = d;
      }
    }
    const siteScale = THREE.MathUtils.clamp(minPair / 16.5, 0.56, 0.88);

    // 4. Neutral stone courtyard pads + adaptive architectural buildings + sleek side data-gauge pillar
    const collarMat = new THREE.MeshStandardMaterial({ color: 0xfbf8f2, roughness: 0.6 });
    const stonePadMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd2, roughness: 0.88, metalness: 0.02 });
    const stoneTrimMat = new THREE.MeshStandardMaterial({ color: 0xcfc6b6, roughness: 0.9 });
    const sniTickMat = new THREE.MeshBasicMaterial({ color: 0x1b2430, transparent: true, opacity: 0.55 });

    this.data.fasilitas.forEach((fMeta, idx) => {
      const { x: wx, z: wz } = worldPts[idx];
      const stat = w.fasilitas[fMeta.kode];

      const group = new THREE.Group();
      group.position.set(wx, surfaceY, wz);
      group.scale.setScalar(siteScale);

      // Sleek minimalist flat architectural accent bar tucked cleanly at front edge
      const plinthGeo = new THREE.BoxGeometry(1, 0.14, 0.32);
      const plinthMat = new THREE.MeshStandardMaterial({ color: 0x2a9d6f, roughness: 0.35, metalness: 0.08 });
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.set(0, 0.28, 3.85);
      plinth.scale.x = 0.1;
      group.add(plinth);
      const sniRing = null;

      // Compact neutral architectural stone pad (never clips nearby roads)
      const pad = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.24, 7.6), stonePadMat);
      pad.position.set(0, 0.12, 0);
      pad.receiveShadow = true;
      group.add(pad);

      // Detailed miniature building + thin architectural terrace collar
      const bldg = new THREE.Group();
      const terrace = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.34, 6.8), collarMat);
      terrace.position.y = 0.17;
      terrace.receiveShadow = true;
      bldg.add(terrace);

      const archModel = this._createBuildingMesh(fMeta.ikon, fMeta.warna);
      archModel.scale.setScalar(0.72);
      archModel.position.y = 0.36;
      bldg.add(archModel);

      const flags = [], beacons = [];
      archModel.traverse(o => {
        if (o.userData.flag) flags.push(o);
        if (o.userData.beacon) beacons.push(o);
      });
      let ft = idx;
      animators.push((dt) => {
        ft += dt;
        for (const f of flags) {
          const a = Math.sin(ft * 4) * 0.35;
          f.rotation.y = a;
          f.position.x = f.userData.flag + Math.cos(a) * 0.6;
          f.position.z = f.userData.z - Math.sin(a) * 0.6;
        }
        for (const b of beacons) b.visible = Math.sin(ft * 9) > -0.2;
      });

      bldg.position.y = 0.26;
      group.add(bldg);

      // Bingkai sorot di lantai (muncul halus saat hover)
      const fo = new THREE.Shape();
      fo.moveTo(-5.6, -4.9); fo.lineTo(5.6, -4.9); fo.lineTo(5.6, 4.9); fo.lineTo(-5.6, 4.9); fo.closePath();
      const fi = new THREE.Path();
      fi.moveTo(-5.32, -4.62); fi.lineTo(-5.32, 4.62); fi.lineTo(5.32, 4.62); fi.lineTo(5.32, -4.62); fi.closePath();
      fo.holes.push(fi);
      const frameGeo = new THREE.ShapeGeometry(fo);
      frameGeo.rotateX(-Math.PI / 2);
      const frame = new THREE.Mesh(
        frameGeo,
        new THREE.MeshBasicMaterial({ color: 0x1e3a5f, transparent: true, opacity: 0, depthWrite: false })
      );
      frame.position.set(0.6, 0.3, 0);
      frame.renderOrder = 3;
      frame.visible = false;
      group.add(frame);

      // material standar milik gedung ini (untuk tint saat hover)
      const mats = new Set();
      archModel.traverse(o => {
        if (o.material && o.material.isMeshStandardMaterial) mats.add(o.material);
      });

      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(11.4, 13, 10.2),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.y = 6.6;
      hit.userData = { fMeta, stat, group, plinth, sniRing, bldg, frame, mats: [...mats], lift: 0 };
      group.add(hit);

      root.add(group);
      fasMeshes.push(hit);
    });

    this.detailCache.set(w.kode, { root, fasMeshes, animators });
    this.detailLayer.add(root);
    this.fasMeshes = fasMeshes;
    this.detailAnimators = animators;
    this.introT = 0;

    this.setDetailLens(this.detailLens);
    if (this.fasMeshes.length) {
      this.selectFasilitas(this.fasMeshes[0].userData.fMeta.kode);
    }
  }

  _buildRoadNetwork(root, landGrid, pts, y) {
    const roads = planRoads(landGrid, pts);
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.9, side: THREE.DoubleSide });
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x5c6670, roughness: 0.92, side: THREE.DoubleSide });
    const dashMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.8, side: THREE.DoubleSide });
    const disc = (p, r, h, mat) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(p.x, h, p.z);
      root.add(m);
    };
    for (const r of roads) {
      root.add(ribbon(r.points, 2.7, y + 0.04, curbMat));
      root.add(ribbon(r.points, 2.1, y + 0.1, roadMat));
      for (const p of [r.points[0], r.points[r.points.length - 1]]) {
        disc(p, 1.35, y + 0.035, curbMat);
        disc(p, 1.05, y + 0.105, roadMat);
      }
      for (let i = 2; i + 2 < r.points.length; i += 4) {
        root.add(ribbon(r.points.slice(i, i + 3), 0.16, y + 0.13, dashMat));
      }
    }
    return roads;
  }

  _addAnimatedVehicles(root, roads, y, animators) {
    if (!roads.length) return;
    const colors = [0xe65b50, 0xf2b705, 0x3b82c4, 0xfbf8f2, 0x2a9d6f, 0x1e3a5f, 0xd97742, 0x4c7ca8];
    const tyre = new THREE.MeshStandardMaterial({ color: 0x1b212a, roughness: 0.85 });
    const rim = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.5 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x26384d, roughness: 0.2, metalness: 0.3 });
    const bumper = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
    const cargoMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.6, metalness: 0.05 });
    const lamp = new THREE.MeshBasicMaterial({ color: 0xfff3b8 });
    const tail = new THREE.MeshBasicMaterial({ color: 0xe63946 });
    const longest = roads.slice().sort((a, b) => b.len - a.len);

    for (let i = 0; i < 8; i++) {
      const kind = i % 4 === 0 ? 'truck' : i % 4 === 1 ? 'car' : i % 4 === 2 ? 'motor' : 'bus';
      const car = new THREE.Group();
      const paint = new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.38, metalness: 0.12 });
      const box = (w, h, d, x, by, z, mat) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, by, z);
        m.castShadow = true;
        car.add(m);
      };
      const wheels = [];
      const wheel = (x, z, r = 0.23) => {
        const grp = new THREE.Group();
        const g = new THREE.CylinderGeometry(r, r, 0.17, 10);
        g.rotateZ(Math.PI / 2);
        grp.add(new THREE.Mesh(g, tyre));
        const h = new THREE.CylinderGeometry(r * 0.52, r * 0.52, 0.19, 8);
        h.rotateZ(Math.PI / 2);
        grp.add(new THREE.Mesh(h, rim));
        grp.position.set(x, r, z);
        car.add(grp);
        wheels.push(grp);
      };

      if (kind === 'truck') {
        // Detailed cargo truck (cab + windshield + cargo box + 6 wheels + headlights & taillights)
        box(1.08, 0.92, 1.75, 0, 0.78, -0.45, cargoMat);
        box(1.1, 0.1, 1.78, 0, 1.24, -0.45, paint);
        box(1.0, 0.72, 0.78, 0, 0.64, 0.85, paint);
        box(0.88, 0.34, 0.08, 0, 0.76, 1.24, glass);
        box(1.02, 0.14, 0.12, 0, 0.32, 1.24, bumper);
        for (const x of [-0.54, 0.54]) { wheel(x, 0.85, 0.25); wheel(x, -0.25, 0.25); wheel(x, -0.95, 0.25); }
        for (const x of [-0.34, 0.34]) { box(0.2, 0.14, 0.05, x, 0.45, 1.26, lamp); box(0.2, 0.12, 0.05, x, 0.42, -1.34, tail); }
      } else if (kind === 'bus') {
        // Sleek commuter bus / minibus
        box(1.06, 0.88, 2.45, 0, 0.68, 0, paint);
        box(1.08, 0.36, 2.25, 0, 0.84, 0.05, glass);
        box(0.72, 0.12, 1.2, 0, 1.18, -0.1, cargoMat);
        box(1.08, 0.14, 0.1, 0, 0.28, 1.22, bumper);
        for (const x of [-0.52, 0.52]) { wheel(x, 0.78, 0.24); wheel(x, -0.78, 0.24); }
        for (const x of [-0.34, 0.34]) { box(0.2, 0.14, 0.05, x, 0.42, 1.24, lamp); box(0.2, 0.14, 0.05, x, 0.44, -1.24, tail); }
      } else if (kind === 'motor') {
        // Detailed motorcycle + rider with helmet
        box(0.24, 0.28, 1.12, 0, 0.4, 0, paint);
        box(0.56, 0.06, 0.08, 0, 0.72, 0.36, bumper);
        box(0.18, 0.18, 0.06, 0, 0.66, 0.56, lamp);
        box(0.14, 0.1, 0.05, 0, 0.52, -0.56, tail);
        box(0.36, 0.5, 0.3, 0, 0.82, -0.08, glass);
        box(0.3, 0.3, 0.32, 0, 1.2, -0.02, paint);
        wheel(0, 0.46, 0.22); wheel(0, -0.46, 0.22);
      } else {
        // Detailed sedan / SUV
        box(1.0, 0.42, 1.92, 0, 0.46, 0, paint);
        box(1.02, 0.12, 0.12, 0, 0.28, 0.96, bumper);
        box(1.02, 0.12, 0.12, 0, 0.28, -0.96, bumper);
        box(0.86, 0.38, 1.05, 0, 0.84, -0.1, glass);
        box(0.82, 0.08, 0.88, 0, 1.06, -0.1, paint);
        for (const x of [-0.5, 0.5]) { wheel(x, 0.6, 0.22); wheel(x, -0.6, 0.22); }
        for (const x of [-0.3, 0.3]) { box(0.2, 0.13, 0.05, x, 0.48, 0.97, lamp); box(0.2, 0.12, 0.05, x, 0.48, -0.97, tail); }
      }
      root.add(car);

      let road = longest[i % longest.length];
      let dir = i % 2 ? -1 : 1;
      let s = road.len * ((i * 0.37) % 1);
      let heading = null;
      const speed = (kind === 'motor' ? 6.6 : kind === 'car' ? 5.4 : 4.2) + (i % 3) * 0.45;
      animators.push((dt) => {
        s += speed * dt;
        while (s > road.len) {
          // di ujung ruas, pilih ruas lanjutan; putar balik hanya di jalan buntu
          s -= road.len;
          const node = dir > 0 ? road.b : road.a;
          const options = roads.filter(r => r !== road && (r.a === node || r.b === node));
          if (options.length) road = options[Math.floor(Math.random() * options.length)];
          dir = road.a === node ? 1 : -1;
        }
        const pts = road.points;
        const f = (dir > 0 ? s / road.len : 1 - s / road.len) * (pts.length - 1);
        const k = Math.min(pts.length - 2, Math.floor(f));
        const a = pts[k], b = pts[k + 1];
        const want = Math.atan2((b.x - a.x) * dir, (b.z - a.z) * dir);
        if (heading === null) heading = want;
        heading += Math.atan2(Math.sin(want - heading), Math.cos(want - heading)) * Math.min(1, dt * 10);
        // lajur kiri, seperti di Indonesia
        car.position.set(
          THREE.MathUtils.lerp(a.x, b.x, f - k) + Math.cos(heading) * 0.5, y,
          THREE.MathUtils.lerp(a.z, b.z, f - k) - Math.sin(heading) * 0.5
        );
        car.rotation.y = heading;
        for (const wh of wheels) wh.rotation.x += speed * dt / 0.24;
      });
    }
  }

  _addMiniatureTrees(root, worldPts, y, isLand, roads, animators) {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5c3e, roughness: 0.9 });
    const leafMats = [0x4f9a65, 0x67b073, 0x3f8256].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }));
    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.28, 1.3, 6);
    const crownGeo = new THREE.DodecahedronGeometry(1, 0);
    const trees = [];
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    for (let n = 0; n < 1500 && trees.length < 70; n++) {
      const x = (rnd() - 0.5) * 100, z = (rnd() - 0.5) * 100;
      if (![[1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]].every(([dx, dz]) => isLand(x + dx, z + dz))) continue;
      if (worldPts.some(p => Math.abs(p.x + 0.9 - x) < 7.2 && Math.abs(p.z - z) < 6.6)) continue;
      if (roads.some(r => r.points.some(p => Math.hypot(p.x - x, p.z - z) < 2.6))) continue;
      if (trees.some(t => Math.hypot(t.position.x - x, t.position.z - z) < 2.8)) continue;

      const tree = new THREE.Group();
      tree.position.set(x, y, z);
      tree.scale.setScalar(0.7 + rnd() * 0.45);
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.65;
      const crown = new THREE.Mesh(crownGeo, leafMats[n % 3]);
      crown.position.y = 1.9;
      trunk.castShadow = crown.castShadow = true;
      tree.add(trunk, crown);
      root.add(tree);
      trees.push(tree);
    }

    let t = 0;
    animators.push((dt) => {
      t += dt;
      trees.forEach((tr, i) => { tr.rotation.z = Math.sin(t * 1.6 + i) * 0.05; });
    });
  }

  _addClouds(root, animators) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.8, depthWrite: false });
    const geo = new THREE.SphereGeometry(1, 10, 8);
    [[-45, 30, -32], [8, 34, -48], [40, 28, 14]].forEach(([x, y, z], i) => {
      const cloud = new THREE.Group();
      [[0, 0, 3.2], [2.8, -0.4, 2.3], [-2.7, -0.5, 2]].forEach(([ox, oy, r]) => {
        const puff = new THREE.Mesh(geo, mat);
        puff.position.set(ox, oy, 0);
        puff.scale.set(r, r * 0.65, r * 0.8);
        cloud.add(puff);
      });
      cloud.position.set(x, y, z);
      root.add(cloud);
      animators.push((dt) => {
        cloud.position.x += dt * (1.1 + i * 0.35);
        if (cloud.position.x > 70) cloud.position.x = -70;
      });
    });
  }

  _addStrollingPeople(bldgGroup, idx, animators) {
    const shirtColors = [0x3b82c4, 0xe65b50, 0xe09f3e, 0x2a9d6f, 0x7b61ff];
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf2c6a0, roughness: 0.7 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x2b3542, roughness: 0.8 });
    const legGeo = new THREE.BoxGeometry(0.12, 0.36, 0.12);
    legGeo.translate(0, -0.18, 0);

    for (let p = 0; p < 2; p++) {
      const person = new THREE.Group();
      const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColors[(idx + p * 2) % shirtColors.length], roughness: 0.6 });

      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.46, 6), shirtMat);
      torso.position.y = 0.59;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 8), skinMat);
      head.position.y = 1.0;
      const legs = [-0.09, 0.09].map(x => {
        const leg = new THREE.Mesh(legGeo, pants);
        leg.position.set(x, 0.38, 0);
        return leg;
      });
      person.add(torso, head, ...legs);
      person.position.set(0, 0.45, 4.3 * (p === 0 ? 1 : -1));
      bldgGroup.add(person);

      let t = idx * 0.7 + p * 2.1;
      const spd = 0.6 + p * 0.25;
      animators.push((dt) => {
        t += dt * spd;
        person.position.x = Math.sin(t) * 2.8;
        person.rotation.y = Math.cos(t) >= 0 ? Math.PI / 2 : -Math.PI / 2;
        const step = Math.sin(t * 9) * 0.6 * Math.min(1, Math.abs(Math.cos(t)) * 2);
        legs[0].rotation.x = step;
        legs[1].rotation.x = -step;
      });
    }
  }

  _createBuildingMesh(ikon, hexColor) {
    return createBuilding(ikon, hexColor);
  }

  // =========================================================================
  // LEVEL TRANSITIONS (TRUE LAYER ISOLATION, NORTH-UP ORIENTATION, ZERO DELAY)
  // =========================================================================
  showProvinceOverview() {
    this.level = 1;
    this.hoveredFasilitas = null;
    this._hideTip();

    this.kabkotaLayer.visible = true;
    this.detailLayer.visible = false;
    this.labelLayer.style.display = 'block';

    // Gentle immediate rise-in from 75% so it feels responsive & smooth
    for (const m of this.wilayahMeshes) {
      m.scale.y = Math.max(2, m.userData.targetScaleY * 0.72);
    }

    // Keep consistent North-up orientation (theta = 0)
    this.camGoalTarget.set(0, 0, 0);
    this.orbitGoal = { theta: this.northTheta, phi: 0.74, radius: this._getRadiusForSpan(345, 365) };
  }

  showKabKotaDemoDetail(w) {
    this.level = 2;
    this.selectedWilayah = w;
    this.hoveredWilayah = null;
    this.hoveredFasilitas = null;
    this._hideTip();

    this.kabkotaLayer.visible = false;
    this.detailLayer.visible = true;
    this.labelLayer.style.display = 'none';

    this._buildDemoDetailLayer(w);

    this.detailLayer.scale.setScalar(0.76);
    this.detailLayer.position.set(THREE.MathUtils.clamp(w.cx * 0.18, -22, 22), -4, THREE.MathUtils.clamp(w.cy * 0.18, -16, 16));
    this.detailScaleGoal = 1.0;

    this.camGoalTarget.set(0, 6, 0);
    this.orbitGoal = { theta: this.northTheta, phi: 0.78, radius: this._getRadiusForSpan(158, 170) };
  }

  _buildDemoDetailLayer(w) {
    while (this.detailLayer.children.length) this.detailLayer.remove(this.detailLayer.children[0]);

    if (this.demoDetailCache.has(w.kode)) {
      const cached = this.demoDetailCache.get(w.kode);
      this.detailLayer.add(cached.root);
      this.fasMeshes = cached.fasMeshes;
      this.detailAnimators = cached.animators;
      for (const hit of this.fasMeshes) hit.userData.plinth.scale.y = 0.1;
      this.introT = 0;
      if (this.fasMeshes.length) this.selectFasilitas(this.fasMeshes[0].userData.fMeta.kode);
      return;
    }

    const root = new THREE.Group();
    const fasMeshes = [];
    const animators = [];
    const d = w.demo || {};

    const shapes = [];
    for (const ringObj of w.rings) {
      const outerStr = typeof ringObj === 'string' ? ringObj : ringObj.outer;
      const pts = parseRing2D(outerStr);
      if (pts.length >= 3) {
        const shape = new THREE.Shape(pts);
        if (ringObj.holes && ringObj.holes.length) {
          for (const holeStr of ringObj.holes) {
            const hPts = parseRing2D(holeStr);
            if (hPts.length >= 3) shape.holes.push(new THREE.Path(hPts));
          }
        }
        shapes.push(shape);
      }
    }

    const rawGeo = new THREE.ExtrudeGeometry(shapes, {
      depth: 1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.12, bevelSegments: 2
    });
    rawGeo.rotateX(-Math.PI / 2);
    rawGeo.computeBoundingBox();

    const box = rawGeo.boundingBox;
    const rawCx = (box.min.x + box.max.x) * 0.5;
    const rawCz = (box.min.z + box.max.z) * 0.5;
    const rawSpan = Math.max(box.max.x - box.min.x, box.max.z - box.min.z, 1);
    const normScale = 96 / rawSpan;

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(64, 67, 2.4, 64),
      new THREE.MeshStandardMaterial({ color: 0xe3e7ec, roughness: 0.9, metalness: 0.03 })
    );
    disc.position.y = -1.4;
    disc.receiveShadow = true;
    root.add(disc);

    const slabH = 5.2;
    const landMat = new THREE.MeshStandardMaterial({
      color: 0xd4e0ec,
      roughness: 0.72,
      metalness: 0.04
    });
    const landMesh = new THREE.Mesh(rawGeo, landMat);
    landMesh.position.set(-rawCx * normScale, 0, -rawCz * normScale);
    landMesh.scale.set(normScale, slabH, normScale);
    landMesh.castShadow = true;
    landMesh.receiveShadow = true;
    this._addPerimeterStroke(landMesh, w.rings, 1.065, 0.96);
    root.add(landMesh);

    const surfaceY = slabH * 1.06;
    const prePts = (w.fas_pts && w.fas_pts.length >= 6)
      ? [w.fas_pts[0], w.fas_pts[2], w.fas_pts[4], w.fas_pts[6], w.fas_pts[8], w.fas_pts[9]].map(([x, y]) => ({ x, y }))
      : samplePointsInsidePolygons(w.rings, 6).map(p => ({ x: p.x, y: -p.y }));

    const fd = (v) => Number(v || 0).toFixed(1).replace('.', ',');

    const pillars = [
      {
        kode: 'kepadatan', nama: 'Kepadatan Penduduk', kategori: 'Distribusi Ruang', warna: '#1e3a5f',
        h: Math.max(2.6, Math.min(13.5, (Math.log10(Math.max(250, d.kepadatan || 500)) - 2.3) * 6.5)),
        refH: (Math.log10(1370) - 2.3) * 6.5,
        demoStat: { valLabel: 'Kepadatan', valText: `${nf.format(Math.round(d.kepadatan || 0))} jiwa/km²`, vsText: `Rata-rata Jabar: 1.370 jiwa/km²`, good: (d.kepadatan || 0) <= 2000 }
      },
      {
        kode: 'laju', nama: 'Laju Pertumbuhan', kategori: 'Dinamika Penduduk', warna: '#2d517b',
        h: Math.max(2.6, Math.min(13.5, 2.5 + Math.max(0, (d.laju || 0.8) - 0.5) * 10.5)),
        refH: 2.5 + (1.06 - 0.5) * 10.5,
        demoStat: { valLabel: 'Laju 2020–2025', valText: `+${fd(d.laju)}% / tahun`, vsText: `Rata-rata Jabar: +1,06% / tahun`, good: (d.laju || 0) <= 1.1 }
      },
      {
        kode: 'rasio_jk', nama: 'Komposisi Gender', kategori: 'Struktur Kelamin', warna: '#3c6491',
        h: Math.max(3.0, Math.min(13.0, 3.0 + Math.max(0, (d.rasio_jk || 101) - 99) * 1.45)),
        refH: 3.0 + (102.4 - 99) * 1.45,
        demoStat: { valLabel: 'Rasio JK', valText: `${fd(d.rasio_jk)} L / 100 P`, vsText: `L ${nf.format(d.laki || 0)} · P ${nf.format(d.perempuan || 0)}`, good: true }
      },
      {
        kode: 'kk', nama: 'Kepala Keluarga (KK)', kategori: 'Rumah Tangga', warna: '#4f7aa6',
        h: Math.max(2.8, Math.min(13.0, 2.8 + Math.max(0, (d.jiwa_per_kk || 2.8) - 2.4) * 8.5)),
        refH: 2.8 + (2.92 - 2.4) * 8.5,
        demoStat: { valLabel: 'Total KK', valText: `${nf.format(d.kk || 0)} KK`, vsText: `Rata-rata ${fd(d.jiwa_per_kk)} jiwa / KK`, good: true }
      },
      {
        kode: 'tpt', nama: 'Pengangguran (TPT)', kategori: 'Ketenagakerjaan', warna: '#355c87',
        h: Math.max(2.4, Math.min(13.5, 2.2 + Math.max(0, (d.tpt || 5) - 1.5) * 1.45)),
        refH: 2.2 + (6.77 - 1.5) * 1.45,
        demoStat: { valLabel: 'TPT 2025', valText: `${fd(d.tpt)}%`, vsText: `TPAK ${fd(d.tpak)}% · Jabar 6,8%`, good: (d.tpt || 0) <= 6.77 }
      },
      {
        kode: 'ipm', nama: 'IPM & UMK 2026', kategori: 'Pembangunan Manusia', warna: '#1e3a5f',
        h: Math.max(2.8, Math.min(13.8, 2.5 + Math.max(0, (w.ipm || 72) - 67) * 0.65)),
        refH: 2.5 + (75.9 - 67) * 0.65,
        demoStat: { valLabel: 'IPM 2025', valText: `${fd(w.ipm)} · UMK Rp ${fd((d.umk || 0) / 1e6)} Jt`, vsText: `Kemiskinan ${fd(w.miskin_pct)}%`, good: (w.ipm || 0) >= 75.9 }
      }
    ];

    const colGeo = new THREE.CylinderGeometry(1.65, 2.1, 1, 24);
    colGeo.translate(0, 0.5, 0);

    pillars.forEach((p, idx) => {
      const pt = prePts[idx] || { x: rawCx, y: rawCz };
      const wx = (pt.x - rawCx) * normScale;
      const wz = (pt.y - rawCz) * normScale;

      const node = new THREE.Group();
      node.position.set(wx, surfaceY, wz);

      const baseDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(3.8, 4.3, 0.45, 28),
        new THREE.MeshStandardMaterial({ color: 0xf7f9fc, roughness: 0.75, metalness: 0.05 })
      );
      baseDisc.position.y = 0.22;
      baseDisc.receiveShadow = true;
      baseDisc.castShadow = true;
      node.add(baseDisc);

      const frame = new THREE.Mesh(
        new THREE.RingGeometry(4.35, 4.95, 32),
        new THREE.MeshBasicMaterial({ color: 0x1e3a5f, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false })
      );
      frame.rotation.x = -Math.PI / 2;
      frame.position.y = 0.14;
      frame.visible = false;
      node.add(frame);

      const baseColor = new THREE.Color(p.warna);
      const plinthMat = new THREE.MeshStandardMaterial({ color: baseColor.clone(), roughness: 0.42, metalness: 0.12 });
      const plinth = new THREE.Mesh(colGeo, plinthMat);
      plinth.position.y = 0.44;
      plinth.scale.y = 0.1;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      node.add(plinth);

      const sniRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.55, 0.11, 10, 32),
        new THREE.MeshBasicMaterial({ color: 0x1b2430, transparent: true, opacity: 0.55 })
      );
      sniRing.rotation.x = Math.PI / 2;
      sniRing.position.y = 0.44 + p.refH;
      node.add(sniRing);

      const bldg = new THREE.Group();
      const finialMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.2 });
      const accentMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.35, metalness: 0.18 });
      const mats = [finialMat, accentMat];

      if (p.kode === 'rasio_jk') {
        const mBar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.2, 0.9), accentMat);
        mBar.position.set(-0.7, p.h + 1.5, 0);
        const fBar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.0, 0.9), new THREE.MeshStandardMaterial({ color: 0x7da0c4, roughness: 0.35 }));
        fBar.position.set(0.7, p.h + 1.4, 0);
        bldg.add(mBar, fBar);
      } else {
        const cap = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), finialMat);
        cap.position.y = p.h + 2.0;
        cap.castShadow = true;
        const halo = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.12, 8, 24), accentMat);
        halo.rotation.x = Math.PI / 2;
        halo.position.y = p.h + 1.1;
        bldg.add(cap, halo);
        animators.push((dt) => { cap.rotation.y += dt * 0.9; });
      }
      bldg.position.y = 0.3;
      node.add(bldg);

      const hit = new THREE.Mesh(
        new THREE.CylinderGeometry(4.4, 4.4, Math.max(10, p.h + 4.5), 14),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.y = Math.max(5, (p.h + 4.5) * 0.5);
      hit.userData = {
        isDemo: true,
        fMeta: { kode: p.kode, nama: p.nama, kategori: p.kategori, warna: p.warna },
        demoStat: p.demoStat,
        plinth,
        bldg,
        frame,
        sniRing,
        mats,
        targetH: p.h,
        baseColor,
        lift: 0
      };
      node.add(hit);
      fasMeshes.push(hit);
      root.add(node);
    });

    this._addClouds(root, animators);
    this.demoDetailCache.set(w.kode, { root, fasMeshes, animators });
    this.detailLayer.add(root);
    this.fasMeshes = fasMeshes;
    this.detailAnimators = animators;
    this.introT = 0;
    if (this.fasMeshes.length) this.selectFasilitas(this.fasMeshes[0].userData.fMeta.kode);
  }

  setThemeVisuals(isDemo) {
    this.isDemoTheme = isDemo;
    if (this.capitalMarkers) {
      this.capitalMarkers.forEach(c => { c.visible = !isDemo; });
    }
    if (this.gravityGroup) {
      this.gravityGroup.visible = !isDemo && this.gravityEnabled;
    }
  }

  showKabKotaKecamatanDetail(w, kecList) {
    this.level = 2;
    this.isKecDetail = true;
    this.selectedWilayah = w;
    this.hoveredWilayah = null;
    this.hoveredFasilitas = null;
    this.hoveredKec = null;
    this.selectedKec = null;
    this._hideTip();

    this.kabkotaLayer.visible = false;
    this.detailLayer.visible = true;
    this.labelLayer.style.display = 'none';

    this._buildKecamatanDetailLayer(w, kecList || []);

    this.detailLayer.scale.setScalar(0.76);
    this.detailLayer.position.set(THREE.MathUtils.clamp(w.cx * 0.18, -22, 22), -4, THREE.MathUtils.clamp(w.cy * 0.18, -16, 16));
    this.detailScaleGoal = 1.0;

    this.camGoalTarget.set(0, 4, 0);
    this.orbitGoal = { theta: this.northTheta, phi: 0.76, radius: this._getRadiusForSpan(156, 168) };
  }

  _buildKecamatanDetailLayer(w, kecList) {
    while (this.detailLayer.children.length) this.detailLayer.remove(this.detailLayer.children[0]);
    this.fasMeshes = [];
    this.detailAnimators = [];

    if (this.demoDetailCache.has(w.kode)) {
      const cached = this.demoDetailCache.get(w.kode);
      this.detailLayer.add(cached.root);
      this.kecMeshes = cached.kecMeshes;
      for (const m of this.kecMeshes) {
        m.scale.y = Math.max(1.5, m.userData.targetScaleY * 0.65);
        m.position.y = 0;
      }
      if (this.kecMeshes.length) this.selectKecamatan(this.kecMeshes[0].userData.kec.id);
      return;
    }

    const root = new THREE.Group();
    const kecMeshes = [];

    // Compute combined bounding box across all kecamatan rings to normalize to 96 world units
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const k of kecList) {
      for (const rStr of k.rings) {
        const pts = parseRing2D(rStr);
        for (const p of pts) {
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
      }
    }
    const rawCx = (minX + maxX) * 0.5;
    const rawCy = (minY + maxY) * 0.5;
    const rawSpan = Math.max(maxX - minX, maxY - minY, 1);
    const normScale = 96 / rawSpan;

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(64, 67, 2.4, 64),
      new THREE.MeshStandardMaterial({ color: 0xe3e7ec, roughness: 0.9, metalness: 0.03 })
    );
    disc.position.y = -1.4;
    disc.receiveShadow = true;
    root.add(disc);

    const hasPop = kecList.some(k => k.penduduk > 0);
    const maxMetric = Math.max(...kecList.map(k => hasPop ? (k.kepadatan || k.penduduk || 1) : (k.luas_km2 || 1)), 1);
    const totalLuas = Math.max(0.1, kecList.reduce((s, k) => s + (k.luas_km2 || 0), 0));
    const palette = [0x122b49, 0x326396, 0x8bb2d6, 0xe8f0f8];

    const kecGroup = new THREE.Group();
    kecGroup.position.set(-rawCx * normScale, 0, rawCy * normScale);
    root.add(kecGroup);

    kecList.forEach((k) => {
      const shapes = [];
      for (const rStr of k.rings) {
        const pts = parseRing2D(rStr);
        if (pts.length >= 3) shapes.push(new THREE.Shape(pts));
      }
      if (!shapes.length) return;

      const geo = new THREE.ExtrudeGeometry(shapes, {
        depth: 1,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.05,
        bevelSegments: 1
      });
      geo.rotateX(-Math.PI / 2);

      const val = hasPop ? (k.kepadatan || k.penduduk || 0) : (k.luas_km2 || 0);
      const ratio = val / maxMetric;
      const tier = ratio >= 0.72 ? 0 : ratio >= 0.42 ? 1 : ratio >= 0.18 ? 2 : 3;
      const baseColor = new THREE.Color(palette[tier]);
      const targetScaleY = hasPop ? (4.5 + ratio * 13.0) : (4.8 + ratio * 4.2);

      const mat = new THREE.MeshStandardMaterial({
        color: baseColor.clone(),
        roughness: 0.62,
        metalness: 0.05
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.scale.set(normScale, targetScaleY * 0.65, normScale);
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      // Crisp white kecamatan border stroke
      const borderMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
      for (const rStr of k.rings) {
        const pts = parseRing2D(rStr);
        if (pts.length >= 3) {
          const v3 = pts.map(p => new THREE.Vector3(p.x, 1.045, -p.y));
          const loop = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(v3), borderMat);
          loop.renderOrder = 3;
          mesh.add(loop);
        }
      }

      mesh.userData = {
        kec: k,
        totalLuas,
        baseColor,
        borderMat,
        targetScaleY,
        targetY: 0
      };
      kecGroup.add(mesh);
      kecMeshes.push(mesh);
    });

    this.demoDetailCache.set(w.kode, { root, kecMeshes });
    this.detailLayer.add(root);
    this.kecMeshes = kecMeshes;
    if (this.kecMeshes.length) this.selectKecamatan(this.kecMeshes[0].userData.kec.id);
  }

  selectKecamatan(id) {
    this.selectedKec = id;
    for (const m of this.kecMeshes) this._refreshKecState(m);
  }

  _refreshKecState(mesh) {
    const u = mesh.userData;
    const isSel = this.selectedKec === u.kec.id;
    const isHov = this.hoveredKec === u.kec.id;
    u.targetY = 0;
    u.liftScale = isSel ? (isHov ? 2.8 : 2.0) : (isHov ? 1.5 : 0);
    const c = u.baseColor.clone();
    if (isSel) c.offsetHSL(0, 0.08, 0.12);
    else if (isHov) c.offsetHSL(0, 0.04, 0.08);
    mesh.material.color.copy(c);
    mesh.material.emissive.setHex(isSel ? 0x22364d : isHov ? 0x162435 : 0x000000);
    if (u.borderMat) u.borderMat.opacity = isSel ? 1.0 : isHov ? 0.98 : 0.85;
  }

  _showKecTip(mesh) {
    if (!this.tipEl) return;
    const { kec, totalLuas } = mesh.userData;
    const key = `kec|${kec.id}`;
    if (key !== this.tipKey) {
      this.tipKey = key;
      const share = ((kec.luas_km2 / totalLuas) * 100).toFixed(1).replace('.', ',');
      const luasTxt = kec.luas_km2.toFixed(1).replace('.', ',');
      const popTxt = kec.penduduk ? `${nf.format(kec.penduduk)}` : '—';
      const kepTxt = kec.kepadatan ? `${nf.format(Math.round(kec.kepadatan))}/km²` : '—';
      this.tipEl.innerHTML = `
        <div class="tip-head"><strong>Kec. ${kec.nama}</strong><span class="tip-badge">${share}% luas</span></div>
        <div class="tip-grid">
          <div class="tip-cell"><span>Penduduk</span><b>${popTxt}</b></div>
          <div class="tip-cell"><span>Kepadatan</span><b>${kepTxt}</b></div>
          <div class="tip-cell"><span>Luas</span><b>${luasTxt} km²</b></div>
        </div>`;
    }
    this.tipTargetObj = mesh;
    this._positionTipAboveTarget();
    this.tipEl.classList.add('show');
  }

  showKabKotaEkoDetail(w) {
    this.level = 2;
    this.isKecDetail = false;
    this.selectedWilayah = w;
    this.hoveredWilayah = null;
    this.hoveredFasilitas = null;
    this.hoveredKec = null;
    this._hideTip();

    this.kabkotaLayer.visible = false;
    this.detailLayer.visible = true;
    this.labelLayer.style.display = 'none';

    this._buildEkoDetailLayer(w);

    this.detailLayer.scale.setScalar(0.76);
    this.detailLayer.position.set(THREE.MathUtils.clamp(w.cx * 0.18, -22, 22), -4, THREE.MathUtils.clamp(w.cy * 0.18, -16, 16));
    this.detailScaleGoal = 1.0;

    this.camGoalTarget.set(0, 6, 0);
    this.orbitGoal = { theta: this.northTheta, phi: 0.78, radius: this._getRadiusForSpan(158, 170) };
  }

  _buildEkoDetailLayer(w) {
    while (this.detailLayer.children.length) this.detailLayer.remove(this.detailLayer.children[0]);
    this.kecMeshes = [];

    if (this.ekoDetailCache.has(w.kode)) {
      const cached = this.ekoDetailCache.get(w.kode);
      this.detailLayer.add(cached.root);
      this.fasMeshes = cached.fasMeshes;
      this.detailAnimators = cached.animators;
      for (const hit of this.fasMeshes) hit.userData.plinth.scale.y = 0.1;
      this.introT = 0;
      if (this.fasMeshes.length) this.selectFasilitas(this.fasMeshes[0].userData.fMeta.kode);
      return;
    }

    const root = new THREE.Group();
    const fasMeshes = [];
    const animators = [];
    const eko = w.eko || {};
    const sekMetaMap = new Map((this.data.sektor || []).map(s => [s.kode, s]));

    // Build isolated North-up Kab/Kota slab
    const shapes = [];
    for (const ringObj of w.rings) {
      const outerStr = typeof ringObj === 'string' ? ringObj : ringObj.outer;
      const pts = parseRing2D(outerStr);
      if (pts.length >= 3) {
        const shape = new THREE.Shape(pts);
        if (ringObj.holes && ringObj.holes.length) {
          for (const holeStr of ringObj.holes) {
            const hPts = parseRing2D(holeStr);
            if (hPts.length >= 3) shape.holes.push(new THREE.Path(hPts));
          }
        }
        shapes.push(shape);
      }
    }

    const rawGeo = new THREE.ExtrudeGeometry(shapes, {
      depth: 1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.12, bevelSegments: 2
    });
    rawGeo.rotateX(-Math.PI / 2);
    rawGeo.computeBoundingBox();

    const box = rawGeo.boundingBox;
    const rawCx = (box.min.x + box.max.x) * 0.5;
    const rawCz = (box.min.z + box.max.z) * 0.5;
    const rawSpan = Math.max(box.max.x - box.min.x, box.max.z - box.min.z, 1);
    const normScale = 96 / rawSpan;

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(64, 67, 2.4, 64),
      new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.9, metalness: 0.03 })
    );
    disc.position.y = -1.4;
    disc.receiveShadow = true;
    root.add(disc);

    const slabH = 5.2;
    const landMesh = new THREE.Mesh(
      rawGeo,
      new THREE.MeshStandardMaterial({ color: 0xdfe6ee, roughness: 0.72, metalness: 0.04 })
    );
    landMesh.position.set(-rawCx * normScale, 0, -rawCz * normScale);
    landMesh.scale.set(normScale, slabH, normScale);
    landMesh.castShadow = true;
    landMesh.receiveShadow = true;
    this._addPerimeterStroke(landMesh, w.rings, 1.065, 0.96);
    root.add(landMesh);

    // Top 8 sectors (proportional pad radius & scale to % PDRB share!)
    const allSek = (eko.sektor || []).filter(s => s.adhb25 > 0);
    const top8 = allSek.slice(0, 8);
    const rest = allSek.slice(8);
    const items = [...top8];
    if (rest.length) {
      const restAdhb = rest.reduce((a, b) => a + b.adhb25, 0);
      const restPct = rest.reduce((a, b) => a + b.pct, 0);
      if (restPct >= 0.5) {
        items.push({
          kode: 'OTHER', adhb25: restAdhb, pct: restPct, lq: 0, basis: false,
          ss_cls: `${rest.length} sektor`, isOther: true
        });
      }
    }

    const surfaceY = slabH * 1.06;
    const prePts = (w.fas_pts && w.fas_pts.length >= items.length)
      ? w.fas_pts.slice(0, items.length).map(([x, y]) => ({ x, y }))
      : samplePointsInsidePolygons(w.rings, items.length).map(p => ({ x: p.x, y: -p.y }));

    // Sort interior points by distance from center so the #1 largest sector sits closest to center!
    prePts.sort((a, b) => Math.hypot(a.x - rawCx, a.y - rawCz) - Math.hypot(b.x - rawCx, b.y - rawCz));

    const worldPts = items.map((_, idx) => {
      const pt = prePts[idx] || { x: rawCx, y: rawCz };
      return { x: (pt.x - rawCx) * normScale, z: (pt.y - rawCz) * normScale };
    });

    // Add curved connecting roads routed cleanly IN FRONT of sector buildings (never underneath them!)
    const isLand = makeLandTest(w.rings, rawCx, rawCz, normScale);
    const landGrid = buildLandGrid(isLand);
    const roadPts = worldPts.map((p) => {
      const candidates = [
        { x: p.x, z: p.z + 5.2 },
        { x: p.x, z: p.z - 5.2 },
        { x: p.x + 5.2, z: p.z },
        { x: p.x - 5.2, z: p.z }
      ];
      const safe = candidates.find(c =>
        landGrid.fastIsLand(c.x, c.z) &&
        worldPts.every(other => Math.hypot(c.x - other.x, c.z - other.z) > 4.2)
      );
      return safe || p;
    });
    const roads = this._buildRoadNetwork(root, landGrid, roadPts, surfaceY);
    this._addAnimatedVehicles(root, roads, surfaceY + 0.14, animators);
    this._addMiniatureTrees(root, worldPts, surfaceY, landGrid.fastIsLand, roads, animators);

    const maxPct = Math.max(...items.map(s => s.pct), 1);
    // Compute pairwise spacing so proportional miniatures stay crisp & never collide
    let minPair = Infinity;
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = prePts[i], b = prePts[j];
        if (!a || !b) continue;
        const d = Math.hypot((a.x - b.x) * normScale, (a.y - b.y) * normScale);
        if (d < minPair) minPair = d;
      }
    }
    const baseCap = THREE.MathUtils.clamp(minPair / 11.5, 0.72, 1.25);

    const colGeo = new THREE.CylinderGeometry(0.85, 1.05, 1, 18);
    colGeo.translate(0, 0.5, 0);

    items.forEach((s, idx) => {
      const pt = prePts[idx] || { x: rawCx, y: rawCz };
      const wx = (pt.x - rawCx) * normScale;
      const wz = (pt.y - rawCz) * normScale;
      const meta = sekMetaMap.get(s.kode) || { nama: 'Sektor Lainnya', singkat: 'Lainnya', kelompok: 'Gabungan', warna: '#7c94ad' };

      // True proportional scaling by sqrt(% share): dominant sector is dramatically larger!
      const rel = Math.sqrt(Math.max(0.04, s.pct / maxPct));
      const mdlScale = (0.55 + rel * 1.55) * baseCap;
      const hitR = 3.2 + rel * 5.2;
      const gaugeH = 1.4 + (s.pct / maxPct) * 8.2;

      const node = new THREE.Group();
      node.position.set(wx, surfaceY, wz);

      // Subtle architectural square selection outline (appears cleanly ONLY on hover/select)
      const hw = hitR * 0.76;
      const sqO = new THREE.Shape();
      sqO.moveTo(-hw, -hw); sqO.lineTo(hw, -hw); sqO.lineTo(hw, hw); sqO.lineTo(-hw, hw); sqO.closePath();
      const sqI = new THREE.Path();
      const hi = hw - 0.28;
      sqI.moveTo(-hi, -hi); sqI.lineTo(-hi, hi); sqI.lineTo(hi, hi); sqI.lineTo(hi, -hi); sqI.closePath();
      sqO.holes.push(sqI);
      const fGeo = new THREE.ShapeGeometry(sqO);
      fGeo.rotateX(-Math.PI / 2);
      const frame = new THREE.Mesh(
        fGeo,
        new THREE.MeshBasicMaterial({ color: 0x122b49, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false })
      );
      frame.position.y = 0.1;
      frame.visible = false;
      node.add(frame);

      // Sleek minimalist flat ground indicator bar (replaces bulky round cylinder!)
      const baseColor = new THREE.Color(meta.warna);
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(1, 0.12, 0.3),
        new THREE.MeshStandardMaterial({ color: baseColor.clone(), roughness: 0.38, metalness: 0.1 })
      );
      plinth.position.set(0, 0.08, hw + 0.45);
      plinth.scale.x = 0.1;
      node.add(plinth);

      // Detailed living architectural sector miniature from modular sektor3d.js
      const { group: mdl, mats, animate: sekAnim } = createSectorModel(s.kode, meta.warna);
      mdl.scale.setScalar(mdlScale);
      const bldg = new THREE.Group();
      bldg.add(mdl);
      bldg.position.y = 0.05;
      node.add(bldg);
      if (sekAnim) animators.push(sekAnim);

      // Invisible hit box
      const hit = new THREE.Mesh(
        new THREE.CylinderGeometry(hitR, hitR, Math.max(8, gaugeH + 3), 14),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.y = Math.max(4, (gaugeH + 3) * 0.5);
      hit.userData = {
        isEko: true,
        fMeta: { kode: s.kode, nama: meta.nama, kategori: meta.kelompok, warna: meta.warna },
        ekoStat: {
          adhbT: (s.adhb25 / 1000).toFixed(2).replace('.', ','),
          pct: s.pct.toFixed(1).replace('.', ','),
          lq: (s.lq || 0).toFixed(2).replace('.', ','),
          basis: Boolean(s.basis),
          ssCls: s.ss_cls || '—'
        },
        plinth, bldg, frame, mats, targetH: gaugeH, baseColor, lift: 0
      };
      node.add(hit);
      fasMeshes.push(hit);
      root.add(node);
    });

    this._addClouds(root, animators);
    this.ekoDetailCache.set(w.kode, { root, fasMeshes, animators });
    this.detailLayer.add(root);
    this.fasMeshes = fasMeshes;
    this.detailAnimators = animators;
    this.introT = 0;
    if (this.fasMeshes.length) this.selectFasilitas(this.fasMeshes[0].userData.fMeta.kode);
  }

  showKabKotaPermDetail(w) {
    this.level = 2;
    this.isKecDetail = false;
    this.selectedWilayah = w;
    this.hoveredWilayah = null;
    this.hoveredFasilitas = null;
    this.hoveredKec = null;
    this._hideTip();

    this.kabkotaLayer.visible = false;
    this.detailLayer.visible = true;
    this.labelLayer.style.display = 'none';

    this._buildPermDetailLayer(w);

    this.detailLayer.scale.setScalar(0.76);
    this.detailLayer.position.set(THREE.MathUtils.clamp(w.cx * 0.18, -22, 22), -4, THREE.MathUtils.clamp(w.cy * 0.18, -16, 16));
    this.detailScaleGoal = 1.0;

    this.camGoalTarget.set(0, 6, 0);
    this.orbitGoal = { theta: this.northTheta, phi: 0.78, radius: this._getRadiusForSpan(158, 170) };
  }

  _createPermMiniModel(kode, hexColor, animators) {
    const g = new THREE.Group();
    const mk = (c, r = 0.62, m = 0.08) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    const mainM = mk(hexColor, 0.52, 0.1);
    const roofWarm = mk(0xa8573b, 0.72, 0.04);
    const wallM = mk(0xf6f3ec, 0.75, 0.03);
    const trimM = mk(0xd8d2c7, 0.78, 0.04);
    const darkM = mk(0x253242, 0.58, 0.16);
    const glassM = mk(0x7fb0d6, 0.18, 0.36);
    const waterM = mk(0x52a3d4, 0.15, 0.25);
    const greenM = mk(0x4f9462, 0.82, 0.02);
    const lawnM = mk(0x76b078, 0.88, 0.01);
    const woodM = mk(0x8c5e3a, 0.78, 0.04);
    const lampM = new THREE.MeshStandardMaterial({ color: 0xfff0c2, emissive: 0xffc966, emissiveIntensity: 0.7 });
    const box = (w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
    };
    const cyl = (rt, rb, h, x, y, z, mat, s = 14) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), mat);
      m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
    };

    if (kode === 'milik') {
      // Klaster 3 rumah tapak Indonesia detail: atap limasan/pelana, teras berkolom, jendela berbingkai, pagar & taman depan
      box(6.2, 0.12, 4.8, 0, 0.06, 0, lawnM);
      for (const [hx, hz, hs, rCol] of [[-1.7, -0.75, 1.0, roofWarm], [1.65, -0.8, 0.95, mainM], [0.0, 1.15, 0.92, roofWarm]]) {
        const hg = new THREE.Group();
        hg.position.set(hx, 0.12, hz);
        hg.scale.setScalar(hs);
        // Badan rumah + lis plint
        const hb = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; hg.add(o); };
        hb(2.3, 1.35, 1.8, 0, 0.68, 0, wallM);
        hb(2.36, 0.16, 1.86, 0, 0.08, 0, trimM);
        // Atap limasan bertingkat
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.88, 0.92, 4), rCol);
        roof.position.set(0, 1.82, 0); roof.rotation.y = Math.PI / 4; roof.castShadow = true; hg.add(roof);
        // Kanopi teras + 2 kolom depan
        hb(1.6, 0.1, 0.65, 0, 1.12, 1.18, rCol);
        hb(0.1, 1.1, 0.1, -0.7, 0.55, 1.42, wallM);
        hb(0.1, 1.1, 0.1, 0.7, 0.55, 1.42, wallM);
        // Pintu kayu + 2 jendela berbingkai
        hb(0.44, 0.82, 0.08, -0.25, 0.42, 0.92, woodM);
        hb(0.56, 0.48, 0.09, 0.48, 0.68, 0.92, darkM);
        hb(0.46, 0.38, 0.1, 0.48, 0.68, 0.93, glassM);
        // Lampu teras + pagar rendah
        hb(0.12, 0.14, 0.1, -0.58, 0.92, 0.94, lampM);
        hb(2.4, 0.28, 0.08, 0, 0.14, 1.65, trimM);
        g.add(hg);
      }
      // Pohon pekarangan
      for (const [tx, tz] of [[-2.75, 1.5], [2.65, 1.35]]) {
        cyl(0.08, 0.11, 0.55, tx, 0.36, tz, woodM, 6);
        const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), greenM);
        cr.position.set(tx, 0.95, tz); cr.castShadow = true; g.add(cr);
      }
    } else if (kode === 'backlog') {
      // Rusunawa / Hunian Vertikal Perkotaan detail: podium lobi, 5 lantai balkon, tangga luar, tandon atap & bangku taman
      box(4.6, 0.12, 3.8, 0, 0.06, 0, trimM);
      box(3.5, 0.95, 2.5, 0, 0.6, 0, trimM); // podium dasar
      box(3.3, 3.8, 2.25, 0, 2.95, -0.05, wallM); // tower rusun
      box(3.42, 0.28, 2.38, 0, 4.95, -0.05, mainM); // atap parapet
      // Kanopi lobi & pintu kaca
      box(1.5, 0.12, 0.75, 0, 0.95, 1.55, mainM);
      box(1.1, 0.75, 0.1, 0, 0.5, 1.26, glassM);
      // 4 lantai jendela + balkon berpagar
      for (let f = 0; f < 4; f++) {
        const fy = 1.45 + f * 0.88;
        box(3.38, 0.09, 0.34, 0, fy - 0.25, 1.18, trimM);
        box(3.38, 0.18, 0.05, 0, fy - 0.12, 1.33, darkM);
        for (let c = 0; c < 3; c++) {
          box(0.72, 0.48, 0.08, -1.0 + c * 1.0, fy + 0.05, 1.1, darkM);
          box(0.62, 0.38, 0.1, -1.0 + c * 1.0, fy + 0.05, 1.11, glassM);
        }
      }
      // Core tangga + tandon air atap + pergola
      box(0.72, 4.5, 0.5, 1.85, 2.5, -0.3, darkM);
      cyl(0.38, 0.38, 0.65, -0.95, 5.4, -0.35, waterM, 12);
      cyl(0.32, 0.32, 0.55, -0.15, 5.35, -0.35, waterM, 12);
    } else if (kode === 'air') {
      // Instalasi Pengolahan Air Minum (PDAM): menara air berkaki silang + bak klarifier air biru + rumah pompa
      box(5.4, 0.1, 4.2, 0, 0.05, 0, trimM);
      // 4 kaki menara + cincin pengaku
      for (const [lx, lz] of [[-1.7, -0.9], [-0.4, -0.9], [-1.7, 0.4], [-0.4, 0.4]]) {
        cyl(0.11, 0.15, 3.1, lx, 1.6, lz, darkM, 8);
      }
      box(1.45, 0.1, 1.45, -1.05, 1.5, -0.25, trimM);
      box(1.45, 0.1, 1.45, -1.05, 2.65, -0.25, trimM);
      // Tangki menara air + atap kerucut
      cyl(1.25, 1.05, 1.45, -1.05, 3.7, -0.25, mainM, 20);
      cyl(1.3, 1.3, 0.14, -1.05, 4.45, -0.25, wallM, 20);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.32, 0.55, 20), wallM);
      cap.position.set(-1.05, 4.78, -0.25); cap.castShadow = true; g.add(cap);
      // Bak klarifier bundar berair biru
      cyl(1.15, 1.2, 0.72, 1.35, 0.42, 0.7, wallM, 20);
      cyl(1.02, 1.02, 0.08, 1.35, 0.76, 0.7, waterM, 20);
      box(2.1, 0.08, 0.14, 1.35, 0.85, 0.7, darkM); // jembatan scraper
      // Rumah pompa kecil
      box(1.6, 1.15, 1.3, 1.35, 0.64, -1.0, wallM);
      box(1.7, 0.2, 1.4, 1.35, 1.28, -1.0, mainM);
      box(0.55, 0.42, 0.08, 1.35, 0.7, -0.33, glassM);
      // Pipa penghubung biru
      cyl(0.1, 0.1, 2.1, 0.15, 0.45, 0.45, mainM, 8).rotation.z = Math.PI / 2;
    } else if (kode === 'sanitasi') {
      // IPAL Komunal & Taman Biofilter Ramah Lingkungan: rumah kontrol + 2 kubah digester + kolam biofilter tanaman air
      box(5.4, 0.1, 4.2, 0, 0.05, 0, lawnM);
      // Rumah kontrol IPAL
      box(1.9, 1.35, 1.7, -1.45, 0.74, -0.75, wallM);
      const r2 = new THREE.Mesh(new THREE.ConeGeometry(1.48, 0.65, 4), mainM);
      r2.position.set(-1.45, 1.72, -0.75); r2.rotation.y = Math.PI / 4; r2.castShadow = true; g.add(r2);
      box(0.5, 0.7, 0.08, -1.45, 0.42, 0.12, darkM);
      // 2 Kubah biodigester
      for (const [dx, dz, dr] of [[0.9, -0.85, 0.88], [2.05, -0.25, 0.68]]) {
        cyl(dr, dr + 0.05, 0.85, dx, 0.5, dz, trimM, 18);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(dr, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), wallM);
        dome.position.set(dx, 0.92, dz); dome.castShadow = true; g.add(dome);
      }
      // Kolam biofilter wetland dengan tanaman hijau
      box(3.2, 0.32, 1.35, -0.1, 0.22, 1.05, trimM);
      box(2.96, 0.08, 1.12, -0.1, 0.36, 1.05, waterM);
      for (let i = 0; i < 6; i++) {
        cyl(0.03, 0.06, 0.42, -1.2 + i * 0.44, 0.55, 1.05 + (i % 2 ? 0.22 : -0.22), greenM, 5);
      }
    } else if (kode === 'taman') {
      // Taman Komunal & Pendopo RTH Warga (centerpiece ruang sosial permukiman!)
      cyl(4.2, 4.35, 0.14, 0, 0.07, 0, lawnM, 28);
      cyl(2.2, 2.25, 0.18, 0, 0.1, 0, trimM, 24);
      // Pendopo / Gazebo kayu Indonesia di tengah taman
      for (const [px, pz] of [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]]) {
        cyl(0.08, 0.1, 1.45, px, 0.85, pz, woodM, 8);
      }
      const gazRoof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.82, 4), roofWarm);
      gazRoof.position.set(0, 1.96, 0); gazRoof.rotation.y = Math.PI / 4; gazRoof.castShadow = true; g.add(gazRoof);
      // Bangku taman + lampu taman hangat
      for (const [bx, bz, ry] of [[0, 2.75, 0], [0, -2.75, 0], [2.75, 0, Math.PI / 2], [-2.75, 0, Math.PI / 2]]) {
        const bg = new THREE.Group();
        bg.position.set(bx, 0.14, bz); bg.rotation.y = ry;
        const seat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.36), woodM);
        seat.position.y = 0.24; bg.add(seat);
        const back = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.24, 0.08), woodM);
        back.position.set(0, 0.4, -0.16); bg.add(back);
        g.add(bg);
      }
      for (const [lx, lz] of [[-2.1, 2.1], [2.1, -2.1], [2.1, 2.1], [-2.1, -2.1]]) {
        cyl(0.05, 0.07, 1.4, lx, 0.8, lz, darkM, 6);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), lampM);
        bulb.position.set(lx, 1.56, lz); g.add(bulb);
      }
      // Pohon peneduh taman
      for (const [tx, tz] of [[-3.1, -1.2], [3.0, 1.4], [-1.3, 3.2], [1.4, -3.1]]) {
        cyl(0.11, 0.15, 0.8, tx, 0.5, tz, woodM, 6);
        const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), greenM);
        cr.position.set(tx, 1.28, tz); cr.castShadow = true; g.add(cr);
      }
    }

    return { group: g, mats: [mainM, roofWarm, wallM, trimM, darkM, glassM, waterM, greenM] };
  }

  _addSocializingResidents(root, centers, walkways, y, animators) {
    const shirtCols = [0x1e3a5f, 0x3b82c4, 0xe07a5f, 0x3d9970, 0xe2a829, 0x7b61ff, 0xc44d34];
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf0c29e, roughness: 0.72 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2a3441, roughness: 0.82 });
    const legGeo = new THREE.BoxGeometry(0.12, 0.38, 0.12);
    legGeo.translate(0, -0.19, 0);

    const makePerson = (ci) => {
      const p = new THREE.Group();
      const sMat = new THREE.MeshStandardMaterial({ color: shirtCols[ci % shirtCols.length], roughness: 0.6 });
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.48, 7), sMat);
      torso.position.y = 0.62; torso.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), skinMat);
      head.position.y = 1.02; head.castShadow = true;
      const l1 = new THREE.Mesh(legGeo, pantsMat); l1.position.set(-0.08, 0.38, 0);
      const l2 = new THREE.Mesh(legGeo, pantsMat); l2.position.set(0.08, 0.38, 0);
      p.add(torso, head, l1, l2);
      return { p, l1, l2 };
    };

    // 1. Kelompok warga bersosialisasi (ngobrol santai melingkar di taman & halaman permukiman)
    const chatters = [];
    centers.forEach((c, ci) => {
      const n = ci === 0 ? 4 : 2;
      const r = ci === 0 ? 1.55 : 2.9;
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * Math.PI * 2 + ci * 0.7;
        const { p } = makePerson(ci * 3 + k);
        p.position.set(c.x + Math.cos(ang) * r, y, c.z + Math.sin(ang) * r);
        p.rotation.y = Math.atan2(-Math.cos(ang), -Math.sin(ang));
        root.add(p);
        chatters.push({ p, baseY: y, baseRot: p.rotation.y, phase: ci * 1.4 + k * 1.9 });
      }
    });
    let ct = 0;
    animators.push((dt) => {
      ct += dt;
      for (const ch of chatters) {
        ch.p.position.y = ch.baseY + Math.abs(Math.sin(ct * 2.2 + ch.phase)) * 0.08;
        ch.p.rotation.y = ch.baseRot + Math.sin(ct * 1.3 + ch.phase) * 0.22;
      }
    });

    // 2. Pejalan kaki santai di jalur pedestrian antar-klaster permukiman (tanpa mobil!)
    if (!walkways.length) return;
    const longest = walkways.slice().sort((a, b) => b.len - a.len);
    for (let i = 0; i < 8; i++) {
      const { p, l1, l2 } = makePerson(i + 2);
      root.add(p);
      let path = longest[i % longest.length];
      let dir = i % 2 ? -1 : 1;
      let s = path.len * ((i * 0.29) % 1);
      const spd = 2.1 + (i % 3) * 0.35;
      let wt = i * 1.3;
      animators.push((dt) => {
        s += spd * dt;
        wt += dt * 7.5;
        while (s > path.len) {
          s -= path.len;
          const node = dir > 0 ? path.b : path.a;
          const opts = walkways.filter(r => r !== path && (r.a === node || r.b === node));
          if (opts.length) path = opts[Math.floor(Math.random() * opts.length)];
          dir = path.a === node ? 1 : -1;
        }
        const pts = path.points;
        const f = (dir > 0 ? s / path.len : 1 - s / path.len) * (pts.length - 1);
        const k = Math.min(pts.length - 2, Math.floor(f));
        const a = pts[k], b = pts[k + 1];
        const heading = Math.atan2((b.x - a.x) * dir, (b.z - a.z) * dir);
        p.position.set(
          THREE.MathUtils.lerp(a.x, b.x, f - k) + Math.cos(heading) * ((i % 2 ? 1 : -1) * 0.32),
          y,
          THREE.MathUtils.lerp(a.z, b.z, f - k) - Math.sin(heading) * ((i % 2 ? 1 : -1) * 0.32)
        );
        p.rotation.y = heading;
        const sw = Math.sin(wt) * 0.55;
        l1.rotation.x = sw;
        l2.rotation.x = -sw;
      });
    }
  }

  _buildPermDetailLayer(w) {
    while (this.detailLayer.children.length) this.detailLayer.remove(this.detailLayer.children[0]);
    this.kecMeshes = [];

    if (this.permDetailCache.has(w.kode)) {
      const cached = this.permDetailCache.get(w.kode);
      this.detailLayer.add(cached.root);
      this.fasMeshes = cached.fasMeshes;
      this.detailAnimators = cached.animators;
      this.introT = 0;
      if (this.fasMeshes.length) this.selectFasilitas(this.fasMeshes[0].userData.fMeta.kode);
      return;
    }

    const root = new THREE.Group();
    const fasMeshes = [];
    const animators = [];
    const pm = w.permukiman || {};

    const shapes = [];
    for (const ringObj of w.rings) {
      const outerStr = typeof ringObj === 'string' ? ringObj : ringObj.outer;
      const pts = parseRing2D(outerStr);
      if (pts.length >= 3) {
        const shape = new THREE.Shape(pts);
        if (ringObj.holes && ringObj.holes.length) {
          for (const holeStr of ringObj.holes) {
            const hPts = parseRing2D(holeStr);
            if (hPts.length >= 3) shape.holes.push(new THREE.Path(hPts));
          }
        }
        shapes.push(shape);
      }
    }

    const rawGeo = new THREE.ExtrudeGeometry(shapes, {
      depth: 1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.12, bevelSegments: 2
    });
    rawGeo.rotateX(-Math.PI / 2);
    rawGeo.computeBoundingBox();

    const box = rawGeo.boundingBox;
    const rawCx = (box.min.x + box.max.x) * 0.5;
    const rawCz = (box.min.z + box.max.z) * 0.5;
    const rawSpan = Math.max(box.max.x - box.min.x, box.max.z - box.min.z, 1);
    const normScale = 96 / rawSpan;

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(64, 67, 2.4, 64),
      new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.9, metalness: 0.02 })
    );
    disc.position.y = -1.4;
    disc.receiveShadow = true;
    root.add(disc);

    const slabH = 5.2;
    const landMesh = new THREE.Mesh(
      rawGeo,
      new THREE.MeshStandardMaterial({ color: 0xe3e8e2, roughness: 0.76, metalness: 0.02 })
    );
    landMesh.position.set(-rawCx * normScale, 0, -rawCz * normScale);
    landMesh.scale.set(normScale, slabH, normScale);
    landMesh.castShadow = true;
    landMesh.receiveShadow = true;
    this._addPerimeterStroke(landMesh, w.rings, 1.065, 0.96);
    root.add(landMesh);

    // Hanya 4 objek permukiman fisik yang autentik + 1 Taman Komunal RTH di tengah (tidak memaksakan statistik abstrak!)
    const items = [
      { kode: 'milik', nama: 'Hunian Milik Sendiri', kat: 'Perumahan', warna: '#122b49', valLabel: 'Milik Sendiri', valText: `${(pm.milik_sendiri_pct || 0).toFixed(1).replace('.', ',')}%`, vsText: `Luas ≥50m²: ${(pm.luas_ge50_pct || 0).toFixed(1).replace('.', ',')}%`, pct: pm.milik_sendiri_pct || 80 },
      { kode: 'backlog', nama: 'Backlog Hunian', kat: 'Perumahan', warna: '#326396', valLabel: 'Backlog', valText: `${(pm.backlog_pct || 0).toFixed(1).replace('.', ',')}%`, vsText: `${nf.format(pm.backlog_kk || 0)} KK`, pct: Math.min(100, (pm.backlog_pct || 15) * 2.2) },
      { kode: 'air', nama: 'Air Minum Layak', kat: 'Infrastruktur Dasar', warna: '#2c6da3', valLabel: 'Akses Layak', valText: `${(w.air_minum_pct || 0).toFixed(1).replace('.', ',')}%`, vsText: 'Rumah tangga (2025)', pct: w.air_minum_pct || 85 },
      { kode: 'sanitasi', nama: 'Sanitasi Layak', kat: 'Infrastruktur Dasar', warna: '#3b8265', valLabel: 'Akses Layak', valText: `${(w.sanitasi_pct || 0).toFixed(1).replace('.', ',')}%`, vsText: 'Rumah tangga (2025)', pct: w.sanitasi_pct || 75 }
    ];

    const surfaceY = slabH * 1.06;
    const prePts = (w.fas_pts && w.fas_pts.length >= 5)
      ? w.fas_pts.slice(0, 5).map(([x, y]) => ({ x, y }))
      : samplePointsInsidePolygons(w.rings, 5).map(p => ({ x: p.x, y: -p.y }));
    // Urutkan agar titik terdekat pusat menjadi Taman Komunal RTH warga
    prePts.sort((a, b) => Math.hypot(a.x - rawCx, a.y - rawCz) - Math.hypot(b.x - rawCx, b.y - rawCz));

    const parkPt = { x: (prePts[0].x - rawCx) * normScale, z: (prePts[0].y - rawCz) * normScale };
    const worldPts = items.map((_, idx) => {
      const pt = prePts[idx + 1] || prePts[0];
      return { x: (pt.x - rawCx) * normScale, z: (pt.y - rawCz) * normScale };
    });
    const allPts = [parkPt, ...worldPts];

    // Jalur pedestrian penghubung antar-klaster permukiman & taman komunal (TANPA mobil/truk!)
    const isLand = makeLandTest(w.rings, rawCx, rawCz, normScale);
    const landGrid = buildLandGrid(isLand);
    const walkPts = allPts.map((p) => {
      const cands = [{ x: p.x, z: p.z + 5.0 }, { x: p.x, z: p.z - 5.0 }, { x: p.x + 5.0, z: p.z }, { x: p.x - 5.0, z: p.z }];
      return cands.find(c => landGrid.fastIsLand(c.x, c.z) && allPts.every(o => Math.hypot(c.x - o.x, c.z - o.z) > 4.0)) || p;
    });
    const walkways = this._buildRoadNetwork(root, landGrid, walkPts, surfaceY);
    this._addMiniatureTrees(root, allPts, surfaceY, landGrid.fastIsLand, walkways, animators);
    this._addSocializingResidents(root, [parkPt, worldPts[0], worldPts[1]], walkways, surfaceY + 0.14, animators);

    // Taman Komunal & Pendopo RTH di pusat kawasan
    const { group: parkGrp } = this._createPermMiniModel('taman', '#4f9462', animators);
    parkGrp.position.set(parkPt.x, surfaceY + 0.04, parkPt.z);
    parkGrp.scale.setScalar(1.35);
    root.add(parkGrp);

    items.forEach((it, idx) => {
      const wp = worldPts[idx];
      const node = new THREE.Group();
      node.position.set(wp.x, surfaceY, wp.z);

      const rel = Math.max(0.35, it.pct / 100);
      const mdlScale = 1.05 + rel * 0.45;
      const hitR = 5.0 + rel * 1.8;

      const hw = hitR * 0.72;
      const sqO = new THREE.Shape();
      sqO.moveTo(-hw, -hw); sqO.lineTo(hw, -hw); sqO.lineTo(hw, hw); sqO.lineTo(-hw, hw); sqO.closePath();
      const sqI = new THREE.Path();
      const hi = hw - 0.24;
      sqI.moveTo(-hi, -hi); sqI.lineTo(-hi, hi); sqI.lineTo(hi, hi); sqI.lineTo(hi, -hi); sqI.closePath();
      sqO.holes.push(sqI);
      const fGeo = new THREE.ShapeGeometry(sqO);
      fGeo.rotateX(-Math.PI / 2);
      const frame = new THREE.Mesh(
        fGeo,
        new THREE.MeshBasicMaterial({ color: 0x122b49, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false })
      );
      frame.position.y = 0.1;
      frame.visible = false;
      node.add(frame);

      const baseColor = new THREE.Color(it.warna);
      const { group: mdl, mats } = this._createPermMiniModel(it.kode, it.warna, animators);
      mdl.scale.setScalar(mdlScale);
      const bldg = new THREE.Group();
      bldg.add(mdl);
      bldg.position.y = 0.05;
      node.add(bldg);

      const hit = new THREE.Mesh(
        new THREE.CylinderGeometry(hitR, hitR, 9, 14),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hit.position.y = 4.5;
      hit.userData = {
        isDemo: true,
        fMeta: { kode: it.kode, nama: it.nama, kategori: it.kat, warna: it.warna },
        demoStat: { valLabel: it.valLabel, valText: it.valText, vsText: it.vsText, good: true },
        plinth: null, bldg, frame, mats, baseColor, lift: 0
      };
      node.add(hit);
      fasMeshes.push(hit);
      root.add(node);
    });

    this._addClouds(root, animators);
    this.permDetailCache.set(w.kode, { root, fasMeshes, animators });
    this.detailLayer.add(root);
    this.fasMeshes = fasMeshes;
    this.detailAnimators = animators;
    this.introT = 0;
    if (this.fasMeshes.length) this.selectFasilitas(this.fasMeshes[0].userData.fMeta.kode);
  }

  showKabKotaDetail(w, lens = 'gap') {
    this.isKecDetail = false;
    this.level = 2;
    this.selectedWilayah = w;
    this.detailLens = lens;
    this.hoveredWilayah = null;
    this.hoveredFasilitas = null;
    this._hideTip();

    this.kabkotaLayer.visible = false;
    this.detailLayer.visible = true;
    this.labelLayer.style.display = 'none';

    this._buildDetailLayer(w);

    // Smooth resize-in transition directly from clicked region's relative map position (zero stutter!)
    this.detailLayer.scale.setScalar(0.76);
    this.detailLayer.position.set(THREE.MathUtils.clamp(w.cx * 0.18, -22, 22), -4, THREE.MathUtils.clamp(w.cy * 0.18, -16, 16));
    this.detailScaleGoal = 1.0;

    // Preserve exact North-up geographic orientation (theta = 0, same as Level 1!)
    this.camGoalTarget.set(0, 6, 0);
    this.orbitGoal = { theta: this.northTheta, phi: 0.78, radius: this._getRadiusForSpan(158, 170) };
  }

  // =========================================================================
  // INTERACTIVE STATE UPDATES
  // =========================================================================
  setMapMetric(metric) {
    this.mapMetric = metric;
    // Unified High-Contrast Slate Navy Monochrome Ramp (Deep Navy → Near-White Ice Blue)
    const N1 = 0x122b49, N2 = 0x326396, N3 = 0x8bb2d6, N4 = 0xe8f0f8;
    const RTRW_COL = { 'Sesuai': N1, 'Melebihi Peran': N2, 'Perlu Penguatan': N4 };
    const PRIO_COL = { 1: N1, 2: N2, 3: N3, 4: N4 };
    const KLASSEN_COL = { 1: N1, 2: N2, 3: N3, 4: N4 };

    for (const m of this.wilayahMeshes) {
      const u = m.userData;
      const w = u.wilayah;
      if (metric === 'pemenuhan') {
        u.targetScaleY = u.hSni;
        const pct = w.pemenuhan;
        u.baseColor.setHex(pct >= 115 ? N1 : pct >= 100 ? N2 : pct >= 85 ? N3 : N4);
      } else if (metric === 'rtrw') {
        // Strictly monotonic: darker Slate Navy = taller elevation (Sesuai > Melebihi Peran > Perlu Penguatan)
        const rtrwTier = w.rtrw_status === 'Sesuai' ? 3 : w.rtrw_status === 'Melebihi Peran' ? 2 : 1;
        u.targetScaleY = 7 + (rtrwTier - 1) * 12 + Math.min(4.5, (w.skor || 0) * 0.04);
        u.baseColor.setHex(RTRW_COL[w.rtrw_status] || N3);
      } else if (metric === 'prioritas') {
        u.targetScaleY = 6 + (5 - (w.prioritas || 4)) * 9;
        u.baseColor.setHex(PRIO_COL[w.prioritas] || N4);
      } else if (metric === 'klassen') {
        // Strictly monotonic: K1 (darkest) > K2 > K3 > K4 (lightest), subtle nuance by PDRB/kapita inside tier
        const kTier = 5 - (w.klassen || 4); // 4, 3, 2, 1
        const sub = Math.min(4.5, ((w.eko && w.eko.pdrb_kap_jt) || w.pdrb_kapita_jt || 20) * 0.025);
        u.targetScaleY = 6 + (kTier - 1) * 9.5 + sub;
        u.baseColor.setHex(KLASSEN_COL[w.klassen] || N3);
      } else if (metric === 'ipm') {
        const ipm = w.ipm || 72;
        u.targetScaleY = 5 + Math.max(0, ipm - 68) * 2.5;
        u.baseColor.setHex(ipm >= 80 ? N1 : ipm >= 76 ? N2 : ipm >= 73 ? N3 : N4);
      } else if (metric === 'kepadatan') {
        const kep = (w.demo && w.demo.kepadatan) || w.kepadatan || 500;
        u.targetScaleY = Math.max(6, Math.min(44, (Math.log10(Math.max(200, kep)) - 2.3) * 21));
        u.baseColor.setHex(kep >= 8000 ? N1 : kep >= 2000 ? N2 : kep >= 1000 ? N3 : N4);
      } else if (metric === 'laju') {
        const laju = (w.demo && w.demo.laju) || 0.9;
        u.targetScaleY = Math.max(6, Math.min(42, 6 + Math.max(0, laju - 0.55) * 38));
        u.baseColor.setHex(laju >= 1.25 ? N1 : laju >= 1.05 ? N2 : laju >= 0.85 ? N3 : N4);
      } else if (metric === 'rasio_jk') {
        const rjk = (w.demo && w.demo.rasio_jk) || 101;
        u.targetScaleY = Math.max(6, Math.min(40, 6 + Math.max(0, rjk - 99.5) * 5.8));
        u.baseColor.setHex(rjk >= 104 ? N1 : rjk >= 102.5 ? N2 : rjk >= 101 ? N3 : N4);
      } else if (metric === 'tpt') {
        const tpt = (w.demo && w.demo.tpt) || 5;
        u.targetScaleY = Math.max(6, Math.min(42, 5 + Math.max(0, tpt - 1.5) * 4.8));
        u.baseColor.setHex(tpt >= 7.8 ? N1 : tpt >= 6.8 ? N2 : tpt >= 5.5 ? N3 : N4);
      } else if (metric === 'umk') {
        const umkJt = ((w.demo && w.demo.umk) || 2500000) / 1e6;
        u.targetScaleY = Math.max(6, Math.min(42, 6 + Math.max(0, umkJt - 2.1) * 9.0));
        u.baseColor.setHex(umkJt >= 5.0 ? N1 : umkJt >= 3.8 ? N2 : umkJt >= 2.8 ? N3 : N4);
      } else if (metric === 'pdrb_adhb') {
        const t = (w.eko && w.eko.adhb25_t) || 20;
        u.targetScaleY = Math.max(6, Math.min(44, 5 + Math.sqrt(t) * 1.85));
        u.baseColor.setHex(t >= 200 ? N1 : t >= 100 ? N2 : t >= 50 ? N3 : N4);
      } else if (metric === 'pdrb_kap') {
        const k = (w.eko && w.eko.pdrb_kap_jt) || 30;
        u.targetScaleY = Math.max(6, Math.min(44, 5 + Math.min(k, 165) * 0.24));
        u.baseColor.setHex(k >= 100 ? N1 : k >= 60 ? N2 : k >= 35 ? N3 : N4);
      } else if (metric === 'laju_eko') {
        const g = (w.eko && w.eko.laju_25) || 4.5;
        u.targetScaleY = Math.max(6, Math.min(42, 6 + Math.max(0, g - 3.5) * 11.5));
        u.baseColor.setHex(g >= 5.5 ? N1 : g >= 5.0 ? N2 : g >= 4.5 ? N3 : N4);
      } else if (metric === 'dom_sektor') {
        // Strictly monotonic: Industri (darkest) > Perdagangan > Pertanian > Jasa/Lainnya, nuance by dom_pct
        const dom = (w.eko && w.eko.dom_kode) || 'C';
        const dTier = dom === 'C' ? 4 : dom === 'G' ? 3 : dom === 'A' ? 2 : 1;
        const sub = Math.min(4.5, ((w.eko && w.eko.dom_pct) || 20) * 0.055);
        u.targetScaleY = 6 + (dTier - 1) * 9.5 + sub;
        u.baseColor.setHex(dom === 'C' ? N1 : dom === 'G' ? N2 : dom === 'A' ? N3 : N4);
      } else if (metric === 'hunian') {
        const b = (w.permukiman && w.permukiman.backlog_pct) || 15;
        u.targetScaleY = Math.max(6, Math.min(42, 5 + b * 0.92));
        u.baseColor.setHex(b >= 28 ? N1 : b >= 18 ? N2 : b >= 12 ? N3 : N4);
      } else if (metric === 'air_minum') {
        const a = w.air_minum_pct || 85;
        u.targetScaleY = Math.max(6, Math.min(42, 5 + Math.max(0, a - 65) * 1.05));
        u.baseColor.setHex(a >= 95 ? N1 : a >= 90 ? N2 : a >= 85 ? N3 : N4);
      } else if (metric === 'sanitasi') {
        const s = w.sanitasi_pct || 75;
        u.targetScaleY = Math.max(6, Math.min(42, 5 + Math.max(0, s - 50) * 0.78));
        u.baseColor.setHex(s >= 90 ? N1 : s >= 80 ? N2 : s >= 70 ? N3 : N4);
      } else if (metric === 'panjang_jalan') {
        const j = (w.permukiman && w.permukiman.jalan_total) || 300;
        u.targetScaleY = Math.max(6, Math.min(44, 5 + Math.sqrt(j) * 0.56));
        u.baseColor.setHex(j >= 2000 ? N1 : j >= 1200 ? N2 : j >= 700 ? N3 : N4);
      } else if (metric === 'kondisi_jalan') {
        const m = (w.permukiman && w.permukiman.jalan_mantap_pct) || 75;
        u.targetScaleY = Math.max(6, Math.min(42, 5 + Math.max(0, m - 55) * 0.82));
        u.baseColor.setHex(m >= 92 ? N1 : m >= 85 ? N2 : m >= 75 ? N3 : N4);
      } else {
        u.targetScaleY = u.hSkor;
        u.baseColor.setHex(ORDE_COLORS[w.orde] || N4);
      }
      this._refreshWilayahState(m);
    }

    // Dynamically update Top-5 3D rank badges for ALL numeric/ranking modes & Sector Icon badges for dom_sektor
    const isDomSektor = metric === 'dom_sektor';
    const hideRanks = metric === 'rtrw' || isDomSektor;
    if (this.sectorSprites) {
      this.sectorSprites.forEach(sp => { sp.visible = isDomSektor; });
    }
    if (this.pinSprites && this.pinSprites.length) {
      if (hideRanks) {
        this.pinSprites.forEach(sp => { sp.visible = false; });
      } else {
        const scoreOf = (w) => {
          if (metric === 'pemenuhan') return w.pemenuhan || 0;
          if (metric === 'prioritas') return (5 - (w.prioritas || 4)) * 100000 + (w.kepadatan || 0);
          if (metric === 'klassen') return (w.eko && w.eko.pdrb_kap_jt) || w.pdrb_kapita_jt || 0;
          if (metric === 'ipm') return w.ipm || 0;
          if (metric === 'kepadatan') return (w.demo && w.demo.kepadatan) || 0;
          if (metric === 'laju') return (w.demo && w.demo.laju) || 0;
          if (metric === 'rasio_jk') return (w.demo && w.demo.rasio_jk) || 0;
          if (metric === 'tpt') return (w.demo && w.demo.tpt) || 0;
          if (metric === 'umk') return (w.demo && w.demo.umk) || 0;
          if (metric === 'pdrb_adhb') return (w.eko && w.eko.adhb25_t) || 0;
          if (metric === 'pdrb_kap') return (w.eko && w.eko.pdrb_kap_jt) || 0;
          if (metric === 'laju_eko') return (w.eko && w.eko.laju_25) || 0;
          if (metric === 'hunian') return (w.permukiman && w.permukiman.backlog_pct) || 0;
          if (metric === 'air_minum') return w.air_minum_pct || 0;
          if (metric === 'sanitasi') return w.sanitasi_pct || 0;
          if (metric === 'panjang_jalan') return (w.permukiman && w.permukiman.jalan_total) || 0;
          if (metric === 'kondisi_jalan') return (w.permukiman && w.permukiman.jalan_mantap_pct) || 0;
          return w.skor || 0;
        };
        const top5Meshes = [...this.wilayahMeshes]
          .sort((a, b) => scoreOf(b.userData.wilayah) - scoreOf(a.userData.wilayah))
          .slice(0, 5);
        const sortedPins = [...this.pinSprites].sort((a, b) => (a.userData.rank || 0) - (b.userData.rank || 0));
        sortedPins.forEach((sp, i) => {
          const targetM = top5Meshes[i];
          if (!targetM) { sp.visible = false; return; }
          const tw = targetM.userData.wilayah;
          sp.userData.wilayah = tw;
          sp.userData.mesh = targetM;
          sp.position.x = tw.cx;
          sp.position.z = tw.cy;
          sp.visible = true;
        });
      }
    }
  }

  setTopDown(on) {
    this.isTopDown = Boolean(on);
    this.orbitGoal.theta = this.northTheta;
    if (this.isTopDown) {
      this.orbitGoal.phi = 0.05;
      this.orbitGoal.radius = this.level === 1
        ? this._getRadiusForSpan(350, 380)
        : this._getRadiusForSpan(155, 168);
    } else {
      this.orbitGoal.phi = this.level === 1 ? 0.80 : 0.78;
      this.orbitGoal.radius = this.level === 1
        ? this._getRadiusForSpan(320, 355)
        : this._getRadiusForSpan(158, 170);
    }
  }

  snapNorth() {
    this.orbitGoal.theta = this.northTheta;
  }

  resetView() {
    this.isTopDown = false;
    this.orbitGoal.theta = this.northTheta;
    if (this.level === 1) {
      this.camGoalTarget.set(0, 0, 0);
      this.orbitGoal.phi = 0.74;
      this.orbitGoal.radius = this._getRadiusForSpan(345, 365);
    } else {
      this.camGoalTarget.set(0, 6, 0);
      this.orbitGoal.phi = 0.78;
      this.orbitGoal.radius = this._getRadiusForSpan(158, 170);
    }
  }

  setGravityVisible(on) {
    this.gravityEnabled = on;
    this.gravityGroup.visible = on;
    if (on) {
      this.lastGravityKode = null;
      this._updateGravityArcs(this.hoveredWilayah || this.selectedWilayah);
    }
  }

  _updateGravityArcs(w) {
    if (this.isDemoTheme || !this.gravityEnabled || this.level !== 1 || !w || !w.ibukota || !w.gravitasi_top3) {
      if (this.gravityGroup.children.length) {
        while (this.gravityGroup.children.length) this.gravityGroup.remove(this.gravityGroup.children[0]);
        this.lastGravityKode = null;
      }
      return;
    }
    if (this.lastGravityKode === w.kode) return;
    this.lastGravityKode = w.kode;
    while (this.gravityGroup.children.length) this.gravityGroup.remove(this.gravityGroup.children[0]);

    const srcMesh = this.wilayahMeshes.find(m => m.userData.wilayah.kode === w.kode);
    const srcY = srcMesh ? srcMesh.userData.targetScaleY + 5.0 : 18;
    const start = new THREE.Vector3(w.ibukota.x, srcY, w.ibukota.y);

    const arcColors = [0xf2b705, 0xf4a261, 0xffd166];
    const radii = [0.75, 0.5, 0.36];

    w.gravitasi_top3.forEach((link, idx) => {
      const dstMesh = this.wilayahMeshes.find(m => m.userData.wilayah.kode === link.kode);
      const dstY = dstMesh ? dstMesh.userData.targetScaleY + 2.2 : 14;
      const end = new THREE.Vector3(link.tx, dstY, link.ty);
      const dist = start.distanceTo(end);
      const mid = start.clone().lerp(end, 0.5);
      mid.y = Math.max(srcY, dstY) + Math.min(34, 10 + dist * 0.22);

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const tubeGeo = new THREE.TubeGeometry(curve, 24, radii[idx] || 0.4, 8, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: arcColors[idx] || 0xf2b705,
        transparent: true,
        opacity: idx === 0 ? 0.92 : idx === 1 ? 0.72 : 0.55
      });
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      tube.renderOrder = 6;
      this.gravityGroup.add(tube);
    });
  }

  selectWilayah(w) {
    this.selectedWilayah = w;
    for (const m of this.wilayahMeshes) {
      this._refreshWilayahState(m);
    }
    this._updateGravityArcs(w);
  }

  _refreshProvState(mesh) {
    const u = mesh.userData;
    const isHov = this.hoveredProv && u.prov.nama === this.hoveredProv.nama;
    u.targetY = u.prov.has_detail ? (isHov ? 4.2 : 1.2) : (isHov ? 2.4 : 0);
    const c = u.baseColor.clone();
    if (isHov) c.offsetHSL(0, 0.04, 0.08);
    mesh.material.color.copy(c);
    mesh.material.emissive.setHex(isHov ? 0x221710 : 0x000000);
    if (u.borderMat) u.borderMat.opacity = isHov ? 1.0 : (u.prov.has_detail ? 0.96 : 0.72);
  }

  _refreshWilayahState(mesh) {
    const u = mesh.userData;
    const isSel = this.selectedWilayah && u.wilayah.kode === this.selectedWilayah.kode;
    const isHov = this.hoveredWilayah && u.wilayah.kode === this.hoveredWilayah.kode;

    u.targetY = 0;
    u.liftScale = isSel ? (isHov ? 4.2 : 2.8) : (isHov ? 2.2 : 0);
    const c = u.baseColor.clone();
    if (isSel) c.offsetHSL(0, 0.08, 0.1);
    else if (isHov) c.offsetHSL(0, 0.04, 0.07);
    mesh.material.color.copy(c);
    mesh.material.emissive.setHex(isSel ? 0x2a1d12 : isHov ? 0x1a150e : 0x000000);
    if (u.borderMat) u.borderMat.opacity = isSel ? 1.0 : isHov ? 0.96 : 0.84;
  }

  setDetailLens(lens) {
    this.detailLens = lens;
    if (!this.fasMeshes.length) return;

    const maxSkor = Math.max(...this.fasMeshes.map(h => h.userData.stat.skor), 1);
    const maxLogN = Math.max(...this.fasMeshes.map(h => Math.log10(h.userData.stat.n + 1)), 1);
    const maxRasio = Math.max(...this.fasMeshes.map(h => Math.log10(h.userData.stat.rasio + 1)), 1);

    for (const hit of this.fasMeshes) {
      const { fMeta, stat, plinth } = hit.userData;
      let targetH = 3.5;
      let col = new THREE.Color(fMeta.warna);

      if (lens === 'gap') {
        const clamped = Math.min(stat.pct, 160);
        targetH = 1.2 + (clamped / 160) * 8.2;
        col.setHex(stat.gap >= 0 ? 0x2a9d6f : 0xd64545);
      } else if (lens === 'skor') {
        targetH = 1.2 + (stat.skor / maxSkor) * 8.2;
      } else if (lens === 'eksisting') {
        targetH = 1.2 + (Math.log10(stat.n + 1) / maxLogN) * 8.2;
      } else if (lens === 'rasio') {
        targetH = 1.2 + (Math.log10(stat.rasio + 1) / maxRasio) * 8.2;
      }

      hit.userData.targetH = targetH;
      hit.userData.baseColor = col.clone();
      plinth.material.color.copy(col);
      if (hit.userData.sniRing) hit.userData.sniRing.visible = (lens === 'gap');
    }
    this._refreshFasHighlight();
  }

  selectFasilitas(kode) {
    this.selectedFasilitas = kode;
    this._refreshFasHighlight();
  }

  _refreshFasHighlight() {
    for (const hit of this.fasMeshes) {
      const { fMeta, plinth, baseColor } = hit.userData;
      if (!baseColor) continue;
      const isSel = fMeta.kode === this.selectedFasilitas;
      const isHov = fMeta.kode === this.hoveredFasilitas;
      const c = baseColor.clone();
      if (isSel) c.offsetHSL(0, 0.08, 0.12);
      else if (isHov) c.offsetHSL(0, 0.04, 0.07);
      if (plinth) {
        plinth.material.color.copy(c);
        plinth.material.emissive.setHex(isSel ? 0x262015 : isHov ? 0x16120c : 0x000000);
      }
      // tint hangat hanya pada gedung yang sedang di-hover
      const tint = isHov ? 0x34260f : 0x000000;
      for (const m of hit.userData.mats || []) m.emissive.setHex(tint);
    }
  }

  // =========================================================================
  // RAYCASTING & LABELS
  // =========================================================================
  _raycastHover() {
    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.level === 1) {
      const hits = this.raycaster.intersectObjects(this.wilayahMeshes, false);
      const next = hits.length ? hits[0].object.userData.wilayah : null;
      if (next !== this.hoveredWilayah) {
        const prev = this.hoveredWilayah;
        this.hoveredWilayah = next;
        this.canvas.style.cursor = next ? 'pointer' : 'grab';
        for (const m of this.wilayahMeshes) {
          if ((prev && m.userData.wilayah.kode === prev.kode) || (next && m.userData.wilayah.kode === next.kode)) {
            this._refreshWilayahState(m);
          }
        }
        if (next && this.cb.onHoverWilayah) this.cb.onHoverWilayah(next);
        this._updateGravityArcs(next || this.selectedWilayah);
      }
    } else if (this.isKecDetail) {
      const hits = this.raycaster.intersectObjects(this.kecMeshes, false);
      const hitMesh = hits.length ? hits[0].object : null;
      const next = hitMesh ? hitMesh.userData.kec.id : null;
      if (next !== this.hoveredKec) {
        this.hoveredKec = next;
        this.canvas.style.cursor = next ? 'pointer' : 'grab';
        for (const m of this.kecMeshes) this._refreshKecState(m);
      }
      if (hitMesh) this._showKecTip(hitMesh);
      else this._hideTip();
    } else {
      const hits = this.raycaster.intersectObjects(this.fasMeshes, false);
      const hitObj = hits.length ? hits[0].object : null;
      const next = hitObj ? hitObj.userData.fMeta.kode : null;
      if (next !== this.hoveredFasilitas) {
        this.hoveredFasilitas = next;
        this.canvas.style.cursor = next ? 'pointer' : 'grab';
        this._refreshFasHighlight();
      }
      if (hitObj) this._showTip(hitObj);
      else this._hideTip();
    }
  }

  _handleClick() {
    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.level === 1) {
      const hits = this.raycaster.intersectObjects(this.wilayahMeshes, false);
      if (hits.length) {
        const w = hits[0].object.userData.wilayah;
        if (this.cb.onDrillDownWilayah) this.cb.onDrillDownWilayah(w);
      }
    } else if (this.isKecDetail) {
      const hits = this.raycaster.intersectObjects(this.kecMeshes, false);
      if (hits.length) {
        const kec = hits[0].object.userData.kec;
        this.selectKecamatan(kec.id);
        if (this.cb.onSelectKecamatan) this.cb.onSelectKecamatan(kec);
      }
    } else {
      const hits = this.raycaster.intersectObjects(this.fasMeshes, false);
      if (hits.length) {
        const fMeta = hits[0].object.userData.fMeta;
        if (this.cb.onSelectFasilitas) this.cb.onSelectFasilitas(fMeta.kode);
      }
    }
  }

  _initLabelElements() {
    this.labelLayer.innerHTML = '';
    this.pinEls = [];

    // Pins 1-5 are now rendered as GPU 3D sprites attached directly to the map polygons!
    this.calloutEl = document.createElement('div');
    this.calloutEl.className = 'pin-callout';
    this.labelLayer.appendChild(this.calloutEl);
  }

  _updateLabels() {
    if (!this.data || !this.calloutEl || this.level !== 1) return;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const v = new THREE.Vector3();

    const projectW = (wilayah, extraY) => {
      const mesh = this.wilayahMeshes.find(m => m.userData.wilayah.kode === wilayah.kode);
      const topY = mesh ? mesh.scale.y + mesh.position.y + extraY : 16;
      v.set(wilayah.cx, topY, wilayah.cy);
      v.project(this.camera);
      return {
        x: (v.x * 0.5 + 0.5) * w,
        y: (-v.y * 0.5 + 0.5) * h,
        visible: v.z < 1
      };
    };

    for (const p of this.pinEls) {
      const pos = projectW(p.wilayah, 4);
      p.el.style.left = `${pos.x}px`;
      p.el.style.top = `${pos.y}px`;
      p.el.style.opacity = pos.visible ? '1' : '0';
    }

    // Show floating callout ONLY when actively hovering a polygon (never stuck permanently!)
    const activeW = this.hoveredWilayah;
    if (activeW) {
      const pos = projectW(activeW, 8);
      let valTxt = `Skor ${activeW.skor.toFixed(1).replace('.', ',')}`;
      if (this.mapMetric === 'pemenuhan') valTxt = `SNI ${activeW.pemenuhan.toFixed(1).replace('.', ',')}%`;
      else if (this.mapMetric === 'rtrw') valTxt = `${activeW.rtrw} · ${activeW.rtrw_status}`;
      else if (this.mapMetric === 'prioritas') valTxt = `P${activeW.prioritas} · ${activeW.kepadatan.toLocaleString('id-ID')}/km²`;
      else if (this.mapMetric === 'klassen') valTxt = `K${activeW.klassen} · Rp ${activeW.pdrb_kapita_jt.toFixed(1).replace('.', ',')} Jt`;
      else if (this.mapMetric === 'ipm') valTxt = `IPM ${activeW.ipm.toFixed(2).replace('.', ',')} · Miskin ${activeW.miskin_pct.toFixed(1).replace('.', ',')}%`;
      else if (this.mapMetric === 'kepadatan' && activeW.demo) valTxt = `${Math.round(activeW.demo.kepadatan).toLocaleString('id-ID')} jiwa/km²`;
      else if (this.mapMetric === 'laju' && activeW.demo) valTxt = `Laju +${activeW.demo.laju.toFixed(2).replace('.', ',')}% / thn`;
      else if (this.mapMetric === 'rasio_jk' && activeW.demo) valTxt = `Rasio JK ${activeW.demo.rasio_jk.toFixed(1).replace('.', ',')}`;
      else if (this.mapMetric === 'tpt' && activeW.demo) valTxt = `TPT ${activeW.demo.tpt.toFixed(2).replace('.', ',')}% · TPAK ${activeW.demo.tpak.toFixed(1).replace('.', ',')}%`;
      else if (this.mapMetric === 'umk' && activeW.demo) valTxt = `UMK Rp ${activeW.demo.umk.toLocaleString('id-ID')}`;
      else if (this.mapMetric === 'pdrb_adhb' && activeW.eko) valTxt = `Rp ${activeW.eko.adhb25_t.toFixed(1).replace('.', ',')} T (${activeW.eko.share_jabar.toFixed(1).replace('.', ',')}%)`;
      else if (this.mapMetric === 'pdrb_kap' && activeW.eko) valTxt = `Rp ${activeW.eko.pdrb_kap_jt.toFixed(1).replace('.', ',')} Jt/jiwa`;
      else if (this.mapMetric === 'laju_eko' && activeW.eko) valTxt = `Tumbuh +${activeW.eko.laju_25.toFixed(2).replace('.', ',')}% (2025)`;
      else if (this.mapMetric === 'dom_sektor' && activeW.eko) valTxt = `${activeW.eko.dom_nama} (${activeW.eko.dom_pct.toFixed(1).replace('.', ',')}%)`;
      else if (this.mapMetric === 'hunian' && activeW.permukiman) valTxt = `Backlog ${activeW.permukiman.backlog_pct.toFixed(1).replace('.', ',')}% (${nf.format(activeW.permukiman.backlog_kk)} KK)`;
      else if (this.mapMetric === 'air_minum') valTxt = `Air Minum Layak ${activeW.air_minum_pct.toFixed(1).replace('.', ',')}%`;
      else if (this.mapMetric === 'sanitasi') valTxt = `Sanitasi Layak ${activeW.sanitasi_pct.toFixed(1).replace('.', ',')}%`;
      else if (this.mapMetric === 'panjang_jalan' && activeW.permukiman) valTxt = `${nf.format(Math.round(activeW.permukiman.jalan_total))} km (${activeW.permukiman.kepadatan_jalan.toFixed(2).replace('.', ',')} km/km²)`;
      else if (this.mapMetric === 'kondisi_jalan' && activeW.permukiman) valTxt = `Jalan Mantap ${activeW.permukiman.jalan_mantap_pct.toFixed(1).replace('.', ',')}%`;
      this.calloutEl.innerHTML = `${activeW.nama_lengkap || activeW.nama}<span>${valTxt}</span>`;
      this.calloutEl.style.left = `${pos.x}px`;
      this.calloutEl.style.top = `${pos.y}px`;
      this.calloutEl.style.opacity = pos.visible ? '1' : '0';
    } else {
      this.calloutEl.style.opacity = '0';
    }
  }

  _animate() {
    requestAnimationFrame(() => this._animate());

    const now = performance.now();
    const dt = Math.min((now - this.lastFrameTime) / 1000, 0.05);
    this.lastFrameTime = now;

    const camEase = 1 - Math.exp(-9.0 * dt);
    const meshEase = 1 - Math.exp(-12.5 * dt);

    this.orbit.theta += (this.orbitGoal.theta - this.orbit.theta) * camEase;
    this.orbit.phi += (this.orbitGoal.phi - this.orbit.phi) * camEase;
    this.orbit.radius += (this.orbitGoal.radius - this.orbit.radius) * camEase;
    this.camTarget.lerp(this.camGoalTarget, camEase);

    const { theta, phi, radius } = this.orbit;
    this.camera.position.set(
      this.camTarget.x + radius * Math.sin(phi) * Math.sin(theta),
      this.camTarget.y + radius * Math.cos(phi),
      this.camTarget.z + radius * Math.sin(phi) * Math.cos(theta)
    );
    this.camera.lookAt(this.camTarget);

    // Sync live compass needle with camera yaw (orbit.theta)
    if (!this.compassNeedle) this.compassNeedle = document.getElementById('compass-needle');
    if (this.compassNeedle) {
      const deg = (this.orbit.theta * 180) / Math.PI;
      this.compassNeedle.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    }

    if (this.level === 1) {
      for (const m of this.wilayahMeshes) {
        const u = m.userData;
        const goalH = u.targetScaleY + (u.liftScale || 0);
        m.scale.y += (goalH - m.scale.y) * meshEase;
        m.position.y = 0;
      }
      // Keep 3D rank sprites, sector icon sprites & capital dots locked seamlessly on top of their moving polygons
      for (const sp of (this.pinSprites || [])) {
        const m = sp.userData.mesh;
        sp.position.y = m.scale.y + m.position.y + 5.2;
      }
      for (const sp of (this.sectorSprites || [])) {
        if (!sp.visible) continue;
        const m = sp.userData.mesh;
        sp.position.y = m.scale.y + m.position.y + 4.8;
      }
      for (const cap of (this.capitalMarkers || [])) {
        const m = cap.userData.mesh;
        cap.position.y = m.scale.y * 1.03 + m.position.y + 0.32;
      }
      this._updateLabels();
    } else {
      const s = this.detailLayer.scale.x + (this.detailScaleGoal - this.detailLayer.scale.x) * camEase;
      this.detailLayer.scale.setScalar(s);
      this.detailLayer.position.multiplyScalar(1 - camEase);
      if (this.isKecDetail) {
        for (const m of this.kecMeshes) {
          const u = m.userData;
          const goalH = u.targetScaleY + (u.liftScale || 0);
          m.scale.y += (goalH - m.scale.y) * meshEase;
          m.position.y = 0;
        }
      } else {
        for (const hit of this.fasMeshes) {
          const u = hit.userData;
          if (u.targetH !== undefined && u.plinth) {
            const targetW = Math.min(7.5, Math.max(1.2, u.targetH * 0.75));
            u.plinth.scale.x += (targetW - u.plinth.scale.x) * meshEase;
            u.plinth.scale.y = 1;
          }
          const goal = u.fMeta.kode === this.hoveredFasilitas ? 1 : 0;
          u.lift += (goal - u.lift) * (1 - Math.exp(-11 * dt));
          u.bldg.position.y = 0.3 + u.lift * 0.9;
          if (u.frame) {
            u.frame.visible = u.lift > 0.02;
            u.frame.material.opacity = u.lift * 0.85;
          }
        }
        this.introT = REDUCED_MOTION ? 99 : (this.introT || 0) + dt;
        this.fasMeshes.forEach((hit, i) => {
          const t = THREE.MathUtils.clamp((this.introT - i * 0.09) / 0.55, 0, 1);
          hit.userData.bldg.scale.setScalar(Math.max(0.001, easeOutBack(t)));
        });
        for (const fn of this.detailAnimators) fn(REDUCED_MOTION ? 0 : dt);
      }
      if (this.tipTargetObj) this._positionTipAboveTarget();
    }

    this.renderer.render(this.scene, this.camera);
  }
}
