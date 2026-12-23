import * as THREE from './vendor/three/three.module.min.js';
import { createBuilding } from './bangunan.js';

const nf = new Intl.NumberFormat('id-ID');

const ORDE_COLORS = {
  1: 0x1e3a5f, // Slate Navy (Deep)
  2: 0x3c6491, // Steel Blue
  3: 0x6f94ba, // Muted Blue
  4: 0xb0c5db  // Mist Blue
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
    const key = `${fMeta.kode}|${hitObj.userData.isDemo ? 'demo' : this.detailLens}`;
    if (key !== this.tipKey) {
      this.tipKey = key;
      if (hitObj.userData.isDemo) {
        const dStat = hitObj.userData.demoStat;
        this.tipEl.innerHTML =
          `<strong>${fMeta.nama}</strong>` +
          `<span class="tip-cat"><i style="background:${fMeta.warna}"></i>${fMeta.kategori}</span>` +
          `<span class="tip-row">${dStat.valLabel} <b>${dStat.valText}</b></span>` +
          `<span class="tip-row ${dStat.good ? 'ok' : ''}">${dStat.vsText}</span>` +
          `<em>Klik untuk detail</em>`;
      } else {
        const ok = stat.gap >= 0;
        const gap = `${stat.gap >= 0 ? '+' : ''}${nf.format(stat.gap)}`;
        this.tipEl.innerHTML =
          `<strong>${fMeta.nama}</strong>` +
          `<span class="tip-cat"><i style="background:${fMeta.warna}"></i>${fMeta.kategori}</span>` +
          `<span class="tip-row">Eksisting <b>${nf.format(stat.n)}</b> · Butuh <b>${nf.format(stat.butuh)}</b></span>` +
          `<span class="tip-row ${ok ? 'ok' : 'bad'}">${ok ? 'Memenuhi' : 'Defisit'} SNI (${gap})</span>` +
          `<em>Klik untuk detail</em>`;
      }
    }
    const cw = this.canvas.clientWidth;
    const tw = this.tipEl.offsetWidth || 220;
    const th = this.tipEl.offsetHeight || 110;
    let x = this.pointerPx.x + 18;
    let y = this.pointerPx.y + 20;
    if (x + tw > cw - 8) x = this.pointerPx.x - tw - 18;
    if (y + th > this.canvas.clientHeight - 8) y = this.pointerPx.y - th - 14;
    this.tipEl.style.transform = `translate(${Math.max(8, x)}px, ${Math.max(8, y)}px)`;
    this.tipEl.classList.add('show');
  }

  _hideTip() {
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

      // Attach crisp 3D rank badge (1–5) directly onto the top of Top 5 polygons (zero DOM drag lag!)
      if (w.peringkat <= 5) {
        const badge = this._createRankSprite(w.peringkat);
        badge.position.set(w.cx, hSkor + 4.8, w.cy);
        badge.userData = { wilayah: w, mesh };
        this.kabkotaLayer.add(badge);
        this.pinSprites = this.pinSprites || [];
        this.pinSprites.push(badge);
      }
    }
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

    // 1. Jalan berkelok di atas daratan (instant via O(1) landGrid!)
    const roads = this._buildRoadNetwork(root, landGrid, worldPts, surfaceY);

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

      // Sleek rounded cylindrical data-gauge pillar standing beside the building (ONLY this carries diagram color!)
      const plinthGeo = new THREE.CylinderGeometry(0.72, 0.78, 1, 16);
      plinthGeo.translate(0, 0.5, 0);
      const plinthMat = new THREE.MeshStandardMaterial({ color: 0x2a9d6f, roughness: 0.38, metalness: 0.08 });
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.set(5.4, 0.32, 3.2);
      plinth.scale.y = 0.1;
      plinth.castShadow = true;
      group.add(plinth);

      // Clean gauge base ring & subtle 100%-SNI reference ring
      const gaugeBase = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.24, 16), stoneTrimMat);
      gaugeBase.position.set(5.4, 0.2, 3.2);
      group.add(gaugeBase);

      const sniRing = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.06, 8, 24), sniTickMat);
      sniRing.rotation.x = Math.PI / 2;
      sniRing.position.set(5.4, 0.32 + 1.2 + (100 / 160) * 8.2, 3.2); // exact 100% SNI mark
      group.add(sniRing);

      // Neutral architectural stone pad (NO loud diagram colors on the ground!)
      const pad = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.26, 9.4), stonePadMat);
      pad.position.set(0.6, 0.13, 0);
      pad.receiveShadow = true;
      group.add(pad);

      // Detailed miniature building + thin architectural terrace collar
      const bldg = new THREE.Group();
      const terrace = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.38, 8.4), collarMat);
      terrace.position.y = 0.19;
      terrace.receiveShadow = true;
      bldg.add(terrace);

      const archModel = this._createBuildingMesh(fMeta.ikon, fMeta.warna);
      archModel.scale.setScalar(0.72);
      archModel.position.y = 0.36;
      bldg.add(archModel);

      // 2 tiny animated people strolling near the building plaza
      this._addStrollingPeople(bldg, idx, animators);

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
    const colors = [0xe65b50, 0xf2b705, 0x3b82c4, 0xfbf8f2, 0x2a9d6f, 0x7b61ff];
    const tyre = new THREE.MeshStandardMaterial({ color: 0x1d232c, roughness: 0.8 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x2a3748, roughness: 0.3 });
    const lamp = new THREE.MeshBasicMaterial({ color: 0xfff1b0 });
    const longest = roads.slice().sort((a, b) => b.len - a.len);

    for (let i = 0; i < 7; i++) {
      const motor = i % 3 === 2;
      const car = new THREE.Group();
      const paint = new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.4 });
      const box = (w, h, d, x, by, z, mat) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, by, z);
        m.castShadow = true;
        car.add(m);
      };
      const wheels = [];
      const wheel = (x, z) => {
        const g = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 8);
        g.rotateZ(Math.PI / 2);
        const m = new THREE.Mesh(g, tyre);
        m.position.set(x, 0.24, z);
        car.add(m);
        wheels.push(m);
      };
      if (motor) {
        box(0.28, 0.3, 1.1, 0, 0.42, 0, paint);
        box(0.36, 0.55, 0.3, 0, 0.85, -0.1, glass);
        box(0.34, 0.3, 0.34, 0, 1.25, -0.05, paint);
        wheel(0, 0.55); wheel(0, -0.55);
      } else {
        box(0.95, 0.45, 1.85, 0, 0.5, 0, paint);
        box(0.84, 0.4, 0.95, 0, 0.92, -0.12, glass);
        box(0.86, 0.08, 0.8, 0, 1.15, -0.12, paint);
        for (const x of [-0.48, 0.48]) for (const z of [-0.6, 0.6]) wheel(x, z);
        for (const x of [-0.28, 0.28]) box(0.18, 0.14, 0.05, x, 0.52, 0.94, lamp);
      }
      root.add(car);

      let road = longest[i % longest.length];
      let dir = i % 2 ? -1 : 1;
      let s = road.len * ((i * 0.37) % 1);
      let heading = null;
      const speed = (motor ? 6.5 : 5) + (i % 3) * 0.6;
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
    this.orbitGoal = { theta: this.northTheta, phi: 0.74, radius: this._getRadiusForSpan(330, 340) };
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
    const palette = [0x1e3a5f, 0x3c6491, 0x6f94ba, 0xa8bfd6];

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
    u.targetY = isSel ? (isHov ? 3.2 : 2.2) : (isHov ? 1.8 : 0);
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
      const popLine = kec.penduduk
        ? `<span class="tip-row ok">Penduduk <b>${nf.format(kec.penduduk)} jiwa</b> (${nf.format(Math.round(kec.kepadatan || 0))}/km²)</span>`
        : `<span class="tip-row">Penduduk kecamatan: <b>siap diisi (CSV)</b></span>`;
      this.tipEl.innerHTML =
        `<strong>Kec. ${kec.nama}</strong>` +
        `<span class="tip-row">Luas <b>${luasTxt} km²</b> (${share}% wilayah)</span>` +
        popLine +
        `<em>Klik untuk detail kecamatan</em>`;
    }
    const cw = this.canvas.clientWidth;
    const tw = this.tipEl.offsetWidth || 220;
    const th = this.tipEl.offsetHeight || 100;
    let x = this.pointerPx.x + 18;
    let y = this.pointerPx.y + 20;
    if (x + tw > cw - 8) x = this.pointerPx.x - tw - 18;
    if (y + th > this.canvas.clientHeight - 8) y = this.pointerPx.y - th - 14;
    this.tipEl.style.transform = `translate(${Math.max(8, x)}px, ${Math.max(8, y)}px)`;
    this.tipEl.classList.add('show');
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
    // Unified Slate Navy Monochrome Ramp across ALL 6 map modes!
    const N1 = 0x1e3a5f, N2 = 0x3c6491, N3 = 0x6f94ba, N4 = 0xb0c5db;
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
        u.targetScaleY = u.hSkor;
        u.baseColor.setHex(RTRW_COL[w.rtrw_status] || N3);
      } else if (metric === 'prioritas') {
        u.targetScaleY = 6 + (5 - (w.prioritas || 4)) * 9;
        u.baseColor.setHex(PRIO_COL[w.prioritas] || N4);
      } else if (metric === 'klassen') {
        u.targetScaleY = 5 + Math.min(w.pdrb_kapita_jt || 30, 145) * 0.3;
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
      } else {
        u.targetScaleY = u.hSkor;
        u.baseColor.setHex(ORDE_COLORS[w.orde] || N4);
      }
      this._refreshWilayahState(m);
    }

    // Show Top-5 Sentralitas 3D badges only in Sentralitas mode
    if (this.pinSprites) {
      const showPins = metric === 'skor';
      this.pinSprites.forEach(sp => { sp.visible = showPins; });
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

    u.targetY = isSel ? (isHov ? 5.2 : 3.8) : (isHov ? 3.0 : 0);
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
      plinth.material.color.copy(c);
      plinth.material.emissive.setHex(isSel ? 0x262015 : isHov ? 0x16120c : 0x000000);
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

    if (this.level === 1) {
      for (const m of this.wilayahMeshes) {
        const u = m.userData;
        m.scale.y += (u.targetScaleY - m.scale.y) * meshEase;
        m.position.y += (u.targetY - m.position.y) * meshEase;
      }
      // Keep 3D rank sprites & capital dots locked seamlessly on top of their moving polygons
      for (const sp of (this.pinSprites || [])) {
        const m = sp.userData.mesh;
        sp.position.y = m.scale.y + m.position.y + 5.2;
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
          m.scale.y += (u.targetScaleY - m.scale.y) * meshEase;
          m.position.y += (u.targetY - m.position.y) * meshEase;
        }
      } else {
        for (const hit of this.fasMeshes) {
          const u = hit.userData;
          if (u.targetH !== undefined) {
            u.plinth.scale.y += (u.targetH - u.plinth.scale.y) * meshEase;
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
    }

    this.renderer.render(this.scene, this.camera);
  }
}
