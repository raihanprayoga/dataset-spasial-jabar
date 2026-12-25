import * as THREE from './vendor/three/three.module.min.js';

/**
 * Miniatur bangunan fasilitas publik (prosedural, tanpa aset eksternal).
 * Konvensi: sisi depan menghadap +z, alas di y = 0, jejak maksimal sekitar ±6 unit.
 * Bendera memakai userData.flag / userData.z dan lampu ambulans memakai userData.beacon
 * agar bisa dianimasikan oleh adegan.js.
 */

const boxCache = new Map();
function boxGeo(w, h, d) {
  const key = `${w}|${h}|${d}`;
  let g = boxCache.get(key);
  if (!g) {
    g = new THREE.BoxGeometry(w, h, d);
    boxCache.set(key, g);
  }
  return g;
}

const signCache = new Map();
function signTexture(text, bg, fg) {
  const key = `${text}|${bg}|${fg}`;
  if (signCache.has(key)) return signCache.get(key);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fg;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.globalAlpha = 1;
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 72;
  const setFont = () => { ctx.font = `800 ${size}px Figtree, "Segoe UI", Arial, sans-serif`; };
  setFont();
  while (ctx.measureText(text).width > 440 && size > 28) {
    size -= 4;
    setFont();
  }
  ctx.fillText(text, 256, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  signCache.set(key, tex);
  return tex;
}

export function createBuilding(ikon, hexColor) {
  const g = new THREE.Group();

  const std = (color, rough = 0.6, metal = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });

  const M = {
    wall: std(0xfbf8f2, 0.6),
    warm: std(0xf1e6d2, 0.65),
    stone: std(0xd9d2c4, 0.85),
    pave: std(0xe4ddcf, 0.9),
    accent: std(hexColor, 0.42),
    glass: std(0x3b536b, 0.22, 0.25),
    glassL: std(0x8fb8d4, 0.2, 0.2),
    dark: std(0x2b3542, 0.5),
    red: std(0xd94848, 0.38),
    green: std(0x2a9d6f, 0.4),
    leaf: std(0x4f9a65, 0.8),
    roof: std(0xb9573b, 0.7),
    metal: std(0x9aa5b1, 0.5, 0.3),
    wood: std(0x8a6a4a, 0.85),
    white: std(0xffffff, 0.55),
    blue: std(0x3b82c4, 0.45),
    yellow: std(0xf2b705, 0.5),
    orange: std(0xe58a3a, 0.5),
    water: std(0x58b4d8, 0.15, 0.1)
  };

  // ---------------------------------------------------------------- helpers
  const box = (w, h, d, x, y, z, mat, shadow = true) => {
    const m = new THREE.Mesh(boxGeo(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };

  const cyl = (rt, rb, h, seg, x, y, z, mat, shadow = true) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };

  const bush = (x, y, z, r, mat = M.leaf) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
    m.position.set(x, y, z);
    m.scale.y = 0.8;
    m.castShadow = true;
    g.add(m);
    return m;
  };

  // deretan jendela + ambang bawah; axis 'z' = dinding depan/belakang, 'x' = dinding samping
  const windowRow = (n, span, y, fixed, axis, mat = M.glass, ww = 0.85, wh = 1.0, center = 0, dir = 1) => {
    const step = n > 1 ? span / (n - 1) : 0;
    for (let i = 0; i < n; i++) {
      const o = center + (i - (n - 1) / 2) * step;
      if (axis === 'z') {
        box(ww, wh, 0.16, o, y, fixed + dir * 0.04, mat, false);
        box(ww + 0.24, 0.09, 0.26, o, y - wh / 2 - 0.04, fixed + dir * 0.1, M.white, false);
        box(ww + 0.12, 0.07, 0.2, o, y + wh / 2 + 0.035, fixed + dir * 0.07, M.white, false);
        box(0.045, wh, 0.04, o, y, fixed + dir * 0.135, M.white, false);
        box(ww, 0.045, 0.04, o, y + wh * 0.15, fixed + dir * 0.135, M.white, false);
      } else {
        box(0.16, wh, ww, fixed + dir * 0.04, y, o, mat, false);
        box(0.26, 0.09, ww + 0.24, fixed + dir * 0.1, y - wh / 2 - 0.04, o, M.white, false);
        box(0.2, 0.07, ww + 0.12, fixed + dir * 0.07, y + wh / 2 + 0.035, o, M.white, false);
        box(0.04, wh, 0.045, fixed + dir * 0.135, y, o, M.white, false);
      }
    }
  };

  // atap pelana. ridgeAlongX=false: punggung atap sejajar z (segitiga menghadap depan, w = lebar x, d = panjang z)
  // ridgeAlongX=true: punggung atap sejajar x (w = lebar z, d = panjang x)
  const gable = (w, d, rise, x, y, z, mat, ridgeAlongX = false, over = 0.45) => {
    const hw = w / 2 + over;
    const dd = d + over * 2;
    const s = new THREE.Shape();
    s.moveTo(-hw, 0);
    s.lineTo(hw, 0);
    s.lineTo(0, rise);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: dd, bevelEnabled: false });
    geo.translate(0, 0, -dd / 2);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (ridgeAlongX) m.rotation.y = Math.PI / 2;
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
    // bubungan dan lisplang (anak atap, ikut rotasinya)
    const trim = (tw, th, td, px, py, pz, rz = 0) => {
      const t = new THREE.Mesh(boxGeo(tw, th, td), M.dark);
      t.position.set(px, py, pz);
      t.rotation.z = rz;
      m.add(t);
    };
    trim(0.18, 0.12, dd + 0.06, 0, rise, 0);
    const len = Math.hypot(hw, rise);
    const ang = Math.atan2(rise, hw);
    for (const end of [-dd / 2, dd / 2]) {
      trim(len, 0.1, 0.08, -hw / 2, rise / 2, end, ang);
      trim(len, 0.1, 0.08, hw / 2, rise / 2, end, -ang);
    }
    return m;
  };

  const columnsX = (xs, z, h, r, mat, y0 = 0) => {
    xs.forEach(x => {
      cyl(r, r, h, 14, x, y0 + h / 2, z, mat);
      box(r * 2.8, 0.14, r * 2.8, x, y0 + 0.07, z, M.stone);
      box(r * 2.8, 0.12, r * 2.8, x, y0 + h - 0.06, z, M.white);
    });
  };

  const steps = (w, n, x, zFront, y0 = 0, rise = 0.2, run = 0.5) => {
    for (let k = 0; k < n; k++) {
      const h = rise * (n - k);
      box(w, h, run, x, y0 + h / 2, zFront + run * (k + 0.5), M.stone);
    }
  };

  const sign = (text, w, h, x, y, z, bg, fg) => {
    box(w + 0.16, h + 0.16, 0.12, x, y, z - 0.07, M.dark, false);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: signTexture(text, bg, fg) })
    );
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };

  const awning = (width, n, x, y, z, depth, matA, matB, tilt = 0.28) => {
    const w = width / n;
    for (let i = 0; i < n; i++) {
      const mat = i % 2 ? matB : matA;
      const px = x - width / 2 + w * (i + 0.5);
      const m = new THREE.Mesh(boxGeo(w, 0.09, depth), mat);
      m.rotation.x = tilt;
      m.position.set(px, y - Math.sin(tilt) * depth / 2, z + Math.cos(tilt) * depth / 2);
      m.castShadow = true;
      g.add(m);
      const v = new THREE.Mesh(boxGeo(w, 0.22, 0.05), mat);
      v.position.set(px, y - Math.sin(tilt) * depth - 0.1, z + Math.cos(tilt) * depth);
      g.add(v);
    }
  };

  const flag = (poleX, y, z) => {
    [M.red, M.white].forEach((mat, i) => {
      const f = box(1.2, 0.38, 0.08, poleX + 0.65, y - i * 0.38, z, mat, false);
      f.userData = { flag: poleX, z };
    });
  };

  const flagPole = (x, z, h) => {
    cyl(0.3, 0.34, 0.2, 10, x, 0.1, z, M.stone);
    cyl(0.07, 0.07, h, 8, x, h / 2, z, M.dark);
    flag(x, h - 0.4, z);
  };

  const ambulance = (x, z, rotY = 0, s = 1) => {
    const a = new THREE.Group();
    const add = (w, h, d, px, py, pz, mat) => {
      const m = new THREE.Mesh(boxGeo(w, h, d), mat);
      m.position.set(px, py, pz);
      m.castShadow = true;
      a.add(m);
      return m;
    };
    add(1.2, 0.55, 2.6, 0, 0.62, 0, M.white);
    add(1.2, 0.7, 1.6, 0, 1.22, -0.5, M.white);
    add(1.0, 0.3, 0.7, 0, 1.05, 0.88, M.glass);
    add(1.22, 0.12, 2.62, 0, 0.7, 0, M.red);
    for (const sx of [-0.62, 0.62]) {
      add(0.04, 0.42, 0.12, sx, 1.25, -0.5, M.red);
      add(0.04, 0.12, 0.42, sx, 1.25, -0.5, M.red);
    }
    add(0.5, 0.12, 0.18, 0, 1.62, -0.1, M.red).userData.beacon = true;
    const wg = new THREE.CylinderGeometry(0.26, 0.26, 0.2, 10);
    wg.rotateZ(Math.PI / 2);
    for (const wx of [-0.62, 0.62]) {
      for (const wz of [-0.85, 0.85]) {
        const w = new THREE.Mesh(wg, M.dark);
        w.position.set(wx, 0.26, wz);
        a.add(w);
        add(0.23, 0.2, 0.2, wx, 0.26, wz, M.metal);
      }
    }
    for (const hx of [-0.4, 0.4]) add(0.2, 0.14, 0.05, hx, 0.68, 1.32, lampMat);
    a.position.set(x, 0, z);
    a.rotation.y = rotY;
    a.scale.setScalar(s);
    g.add(a);
  };

  // Animasi mandiri (jalan selama adegan terus dirender), tanpa mengubah adegan.js
  const live = (mesh, fn) => {
    mesh.onBeforeRender = () => fn(performance.now() / 1000);
    return mesh;
  };

  const tree = (x, z, k = 1) => {
    cyl(0.08 * k, 0.12 * k, 0.9 * k, 8, x, 0.45 * k, z, M.wood);
    const crown = bush(x, 1.25 * k, z, 0.55 * k);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.34 * k, 10, 8), M.leaf);
    top.position.set(0.1 * k, 0.45 * k, 0);
    top.castShadow = true;
    crown.add(top);
    live(crown, t => { crown.rotation.z = Math.sin(t * 1.3 + x * 2 + z) * 0.07; });
  };

  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff1c2, emissive: 0xffc857, emissiveIntensity: 0.6 });
  const lamp = (x, z) => {
    cyl(0.035, 0.06, 1.8, 8, x, 0.9, z, M.dark);
    box(0.26, 0.14, 0.26, x, 1.85, z, lampMat, false);
    box(0.34, 0.05, 0.34, x, 1.95, z, M.dark, false);
  };

  const bench = (x, z) => {
    box(1.1, 0.09, 0.36, x, 0.42, z, M.wood);
    box(1.1, 0.3, 0.07, x, 0.66, z - 0.18, M.wood);
    for (const dx of [-0.45, 0.45]) box(0.08, 0.4, 0.3, x + dx, 0.2, z, M.dark);
  };

  const acUnit = (x, y, z) => {
    box(0.8, 0.45, 0.6, x, y + 0.23, z, M.metal);
    const fan = cyl(0.22, 0.22, 0.04, 12, x, y + 0.48, z, M.dark, false);
    const blade = new THREE.Mesh(boxGeo(0.38, 0.02, 0.06), M.white);
    blade.position.y = 0.035;
    fan.add(blade);
    live(blade, t => { blade.rotation.y = t * 6; });
  };

  // pagar atap
  const rail = (w, d, x, y, z) => {
    for (const s of [-1, 1]) {
      box(w, 0.06, 0.06, x, y + 0.4, z + s * d / 2, M.metal, false);
      box(0.06, 0.06, d, x + s * w / 2, y + 0.4, z, M.metal, false);
      for (let i = 0; i <= 6; i++) box(0.05, 0.4, 0.05, x - w / 2 + (w * i) / 6, y + 0.2, z + s * d / 2, M.metal, false);
    }
  };

  const clock = (x, y, z) => {
    const face = cyl(0.4, 0.4, 0.08, 24, x, y, z, M.white, false);
    face.rotation.x = Math.PI / 2;
    [[0.3, 0.035, 0.6], [0.2, 0.055, 0.05]].forEach(([len, w, speed]) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, z + 0.07);
      const hand = new THREE.Mesh(boxGeo(w, len, 0.02), M.dark);
      hand.position.y = len / 2;
      pivot.add(hand);
      g.add(pivot);
      live(hand, t => { pivot.rotation.z = -t * speed; });
    });
  };

  // =========================================================== RUMAH SAKIT
  // Kompleks: menara rawat inap, dua sayap, helipad, kanopi UGD + ambulans.
  const rumahSakit = () => {
    box(6.0, 9.8, 4.2, 0, 4.9, -1.6, M.wall);
    box(6.3, 0.45, 4.5, 0, 9.95, -1.6, M.accent);
    box(2.2, 1.1, 1.6, 1.4, 10.7, -2.4, M.stone);
    cyl(0.7, 0.7, 1.2, 12, -1.6, 10.6, -2.4, M.metal);
    [3.4, 5.3, 7.2].forEach(y => windowRow(5, 4.6, y, 0.5, 'z', M.glass, 0.82, 0.95));
    box(1.5, 0.46, 0.12, 0, 8.95, 0.53, M.red, false);
    box(0.46, 1.5, 0.12, 0, 8.95, 0.53, M.red, false);

    // sayap kiri + helipad
    box(3.4, 4.6, 4.6, -4.2, 2.3, -1.2, M.warm);
    box(3.7, 0.4, 4.9, -4.2, 4.8, -1.2, M.accent);
    [1.9, 3.5].forEach(y => windowRow(3, 2.2, y, 1.1, 'z', M.glass, 0.8, 0.95, -4.2));
    cyl(1.5, 1.5, 0.12, 28, -4.2, 5.06, -1.2, M.dark, false);
    box(0.2, 0.06, 1.1, -4.55, 5.15, -1.2, M.white, false);
    box(0.2, 0.06, 1.1, -3.85, 5.15, -1.2, M.white, false);
    box(0.75, 0.06, 0.2, -4.2, 5.15, -1.2, M.white, false);

    // sayap kanan
    box(3.0, 3.6, 4.6, 4.3, 1.8, -1.2, M.wall);
    box(3.3, 0.4, 4.9, 4.3, 3.8, -1.2, M.accent);
    [1.6, 2.8].forEach(y => windowRow(3, 1.9, y, 1.1, 'z', M.glass, 0.7, 0.8, 4.3));

    // kanopi UGD
    box(5.0, 0.12, 4.2, 0.2, 0.06, 2.6, M.stone, false);
    box(4.6, 0.34, 3.4, 0.2, 3.7, 2.2, M.accent);
    columnsX([-1.8, 2.2], 3.7, 3.5, 0.14, M.white);
    box(3.2, 2.4, 0.12, 0.2, 1.2, 0.52, M.glassL, false);
    sign('RUMAH SAKIT', 3.6, 0.62, 0.2, 3.72, 3.93, '#ffffff', '#d94848');
    ambulance(-0.6, 2.2, 0, 0.95);
    ambulance(4.4, 2.8, -0.35, 0.9);
    rail(6.0, 4.2, 0, 10.17, -1.6);
    acUnit(0, 10.17, -0.6);
    lamp(-3.0, 3.8); lamp(3.0, 3.8);
    tree(-5.4, 2.4);
  };

  // ============================================================== PUSKESMAS
  // Bangunan layanan kesehatan dasar: atap pelana genteng, teras berpilar, papan hijau.
  const puskesmas = () => {
    const zf = 0.7;
    box(8.0, 0.3, 5.0, 0, 0.15, -1.4, M.stone, false);
    box(7.4, 3.3, 4.2, 0, 1.95, -1.4, M.wall);
    gable(4.2, 7.4, 2.0, 0, 3.6, -1.4, M.roof, true, 0.6);

    // teras depan
    box(7.0, 0.26, 2.0, 0, 3.3, 1.7, M.accent);
    box(7.0, 0.12, 2.0, 0, 0.36, 1.7, M.pave, false);
    [-3.1, -1.0, 1.0, 3.1].forEach(x => cyl(0.16, 0.16, 3.0, 10, x, 1.8, 2.6, M.white));
    steps(2.0, 2, 0, 2.7, 0, 0.15, 0.45);

    windowRow(2, 1.2, 1.95, zf, 'z', M.glassL, 0.95, 1.2, -2.4);
    windowRow(2, 1.2, 1.95, zf, 'z', M.glassL, 0.95, 1.2, 2.4);
    box(1.3, 2.3, 0.14, 0, 1.45, zf + 0.05, M.wood, false);
    windowRow(2, 1.8, 1.95, -3.7, 'x', M.glassL, 0.9, 1.1, -1.4, -1);
    sign('PUSKESMAS', 3.8, 0.62, 0, 3.3, 2.74, '#2a9d6f', '#ffffff');

    // papan salib hijau
    box(0.18, 3.4, 0.18, 4.7, 1.7, 2.4, M.dark);
    box(1.3, 1.3, 0.12, 4.7, 3.7, 2.4, M.white);
    box(0.8, 0.26, 0.14, 4.7, 3.7, 2.47, M.green, false);
    box(0.26, 0.8, 0.14, 4.7, 3.7, 2.47, M.green, false);

    // ruang tambahan
    box(2.0, 2.6, 3.2, 4.7, 1.6, -2.0, M.warm);
    box(2.3, 0.3, 3.5, 4.7, 3.0, -2.0, M.accent);
    windowRow(1, 0, 1.8, -0.4, 'z', M.glass, 0.9, 1.0, 4.7);
    ambulance(-4.7, 2.7, 0.2, 0.9);
    bush(-3.3, 0.7, 2.7, 0.5);
    bench(2.1, 2.2);
    tree(5.5, 0.6, 0.9);
    lamp(-2.3, 3.7); lamp(2.3, 3.7);
  };

  // ================================================================== KLINIK
  // Ruko klinik dua lantai: etalase kaca, kanopi bergaris, atap pelana dengan lambang medis.
  const klinik = () => {
    box(6.2, 5.0, 4.6, 0, 2.5, -1.2, M.wall);
    box(5.2, 2.1, 0.14, 0, 1.3, 1.12, M.glassL, false);
    [-1.3, 0, 1.3].forEach(x => box(0.08, 2.1, 0.2, x, 1.3, 1.14, M.white, false));
    box(1.0, 1.9, 0.18, 1.95, 1.05, 1.16, M.glass, false);
    awning(5.4, 6, 0, 2.55, 1.15, 1.5, M.accent, M.white);
    sign('KLINIK', 2.6, 0.55, 0, 3.1, 1.16, '#ffffff', '#1b2430');
    windowRow(3, 3.6, 4.2, 1.1, 'z', M.glass, 1.0, 1.3);
    gable(6.2, 4.6, 2.4, 0, 5.0, -1.2, M.roof, false, 0.5);

    // lambang medis di tympanum
    const disc = cyl(0.62, 0.62, 0.12, 20, 0, 6.0, 1.62, M.white, false);
    disc.rotation.x = Math.PI / 2;
    box(0.7, 0.2, 0.14, 0, 6.0, 1.7, M.accent, false);
    box(0.2, 0.7, 0.14, 0, 6.0, 1.7, M.accent, false);

    // pot tanaman & AC
    [-3.9, 3.9].forEach(x => {
      box(1.0, 0.55, 0.5, x, 0.28, 1.4, M.stone);
      bush(x, 0.85, 1.4, 0.5);
    });
    box(0.5, 0.6, 0.9, -3.35, 3.6, -0.8, M.stone);
    box(0.5, 0.6, 0.9, 3.35, 3.6, -0.8, M.stone);
    bench(-2.4, 2.9);
    lamp(3.0, 3.0);
    tree(-5.0, -0.6); tree(5.0, -0.6);
  };

  // ================================================================== APOTEK
  // Toko obat: etalase lebar, kanopi hijau-putih, papan nama, salib hijau di atap.
  const apotek = () => {
    box(7.2, 3.9, 4.4, 0, 1.95, -1.4, M.wall);
    box(7.5, 0.5, 4.7, 0, 4.15, -1.4, M.accent);
    box(5.6, 2.5, 0.12, -0.5, 1.35, 0.82, M.glassL, false);
    [-2.4, -0.7, 1.0].forEach(x => box(0.08, 2.5, 0.2, x, 1.35, 0.84, M.white, false));
    box(1.0, 2.2, 0.16, 3.1, 1.1, 0.84, M.glass, false);
    awning(6.8, 8, 0, 3.0, 0.85, 1.5, M.green, M.white);
    sign('APOTEK', 4.0, 0.8, 0, 3.65, 0.86, '#2a9d6f', '#ffffff');
    box(1.7, 0.52, 0.3, 2.6, 5.25, 0.3, M.green);
    box(0.52, 1.7, 0.3, 2.6, 5.25, 0.3, M.green);
    windowRow(2, 2.0, 2.3, 3.6, 'x', M.glass, 0.9, 1.0, -1.4, 1);
    box(1.5, 0.12, 0.5, -4.4, 0.55, 1.8, M.wood);
    box(0.12, 0.5, 0.4, -4.95, 0.28, 1.8, M.dark);
    box(0.12, 0.5, 0.4, -3.85, 0.28, 1.8, M.dark);
    bush(4.6, 0.6, 2.3, 0.5);
    acUnit(-1.8, 4.4, -1.8);
    lamp(5.0, 1.6);
    tree(-5.0, -0.8);
  };

  // =========================================================== SEKOLAH (SD/SMP)
  // Bangunan L dengan selasar berpilar, atap pelana genteng, tiang bendera, papan nama, ring basket.
  const sekolah = (floors, label) => {
    const fh = 3.0;
    const H = floors * fh;
    box(9.2, H, 3.4, -0.2, H / 2, -2.6, M.wall);
    box(2.8, H, 5.9, 4.1, H / 2, -1.35, M.warm);
    box(9.6, 0.25, 3.7, -0.2, 0.12, -2.6, M.stone, false);

    // selasar
    const colX = [-4.4, -2.6, -0.8, 1.0, 2.6];
    colX.forEach(x => cyl(0.13, 0.13, H - 0.2, 8, x, (H - 0.2) / 2, 0.25, M.white));
    for (let f = 1; f <= floors; f++) {
      box(7.6, 0.2, 1.3, -1.0, f * fh - 0.1, -0.25, M.accent);
      if (f < floors) box(7.4, 0.6, 0.05, -1.0, f * fh + 0.4, 0.38, M.glassL, false);
    }

    for (let f = 0; f < floors; f++) {
      const y = 1.6 + f * fh;
      windowRow(4, 3.9, y, -0.9, 'z', M.glass, 0.9, 1.15, -1.9);
      windowRow(1, 0, y, -0.9, 'z', f === 0 ? M.wood : M.glass, 1.0, f === 0 ? 2.2 : 1.15, 1.6);
      windowRow(2, 1.4, y, 1.6, 'z', M.glass, 0.8, 1.1, 4.1);
      windowRow(2, 1.2, y, 2.7, 'x', M.glass, 0.9, 1.1, 0.35, -1);
    }

    gable(3.4, 9.2, 1.7, -0.2, H, -2.6, M.roof, true, 0.5);
    gable(2.8, 5.9, 1.5, 4.1, H, -1.35, M.roof, false, 0.45);

    // halaman: tiang bendera, papan nama, ring basket
    flagPole(-3.4, 1.8, 6.2);
    box(0.14, 2.0, 0.14, -1.2, 1.0, 3.7, M.dark);
    box(0.14, 2.0, 0.14, 2.0, 1.0, 3.7, M.dark);
    sign(label, 3.0, 0.72, 0.4, 1.9, 3.78, '#3b82c4', '#ffffff');
    box(0.14, 3.2, 0.14, -5.0, 1.6, 3.6, M.dark);
    box(0.08, 0.9, 1.3, -4.6, 3.2, 3.6, M.white);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 6, 16), M.orange);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(-4.3, 2.95, 3.6);
    g.add(hoop);
    clock(4.1, H + 0.55, 1.68);
    bench(4.2, 3.4);
    tree(5.6, 2.6); tree(-5.6, 0.4, 0.9);
  };

  // ================================================================== SMA/SMK
  // Gedung tiga lantai dengan portico berpediment, dua sayap, papan nama di atap.
  const sma = () => {
    box(5.4, 8.4, 4.2, 0, 4.2, -2.0, M.wall);
    box(5.8, 0.4, 4.6, 0, 8.6, -2.0, M.accent);
    [-1, 1].forEach(s => {
      box(3.2, 5.4, 4.2, s * 4.2, 2.7, -2.0, M.warm);
      box(3.5, 0.35, 4.5, s * 4.2, 5.55, -2.0, M.accent);
      [1.8, 3.8].forEach(y => windowRow(2, 1.7, y, 0.1, 'z', M.glass, 0.85, 1.1, s * 4.2));
      windowRow(2, 2.0, 3.0, s * 5.8, 'x', M.glass, 0.85, 1.1, -2.0, s);
    });
    [5.3, 7.2].forEach(y => windowRow(3, 3.4, y, 0.1, 'z', M.glass, 1.0, 1.3, 0));

    // portico
    box(1.4, 2.5, 0.16, 0, 1.5, 0.12, M.wood, false);
    windowRow(2, 4.0, 1.7, 0.1, 'z', M.glassL, 0.9, 1.3, 0);
    box(4.0, 0.3, 2.0, 0, 3.9, 1.1, M.white);
    [-1.7, -0.6, 0.6, 1.7].forEach(x => cyl(0.17, 0.17, 3.7, 10, x, 1.85, 2.0, M.white));
    gable(3.8, 1.6, 1.1, 0, 4.05, 1.1, M.white, false, 0.15);
    steps(3.2, 3, 0, 2.1, 0, 0.15, 0.45);

    // papan nama di atap
    box(0.15, 0.7, 0.15, -1.8, 8.95, 0.2, M.dark);
    box(0.15, 0.7, 0.15, 1.8, 8.95, 0.2, M.dark);
    sign('SMA / SMK', 4.0, 0.85, 0, 9.45, 0.24, '#3b82c4', '#ffffff');
    flagPole(4.2, 2.8, 6.6);
    clock(0, 8.0, 0.2);
    rail(5.4, 4.2, 0, 8.8, -2.0);
    lamp(-3.0, 3.2); lamp(3.0, 3.2);
    tree(-5.2, 2.2);
  };

  // ============================================================ PERGURUAN TINGGI
  // Aula klasik: portico enam pilar dengan pediment, kubah berlentera, dua sayap, air mancur.
  const perguruanTinggi = () => {
    box(6.4, 5.6, 4.6, 0, 2.8, -1.9, M.wall);
    box(6.8, 0.4, 5.0, 0, 5.8, -1.9, M.accent);
    [-1, 1].forEach(s => {
      box(2.4, 4.0, 4.2, s * 4.3, 2.0, -1.6, M.warm);
      box(2.7, 0.35, 4.5, s * 4.3, 4.18, -1.6, M.accent);
      [1.7, 3.0].forEach(y => windowRow(2, 1.2, y, 0.5, 'z', M.glass, 0.8, 1.0, s * 4.3));
    });
    windowRow(2, 1.0, 2.4, 0.4, 'z', M.glass, 0.6, 2.2, -1.5);
    windowRow(2, 1.0, 2.4, 0.4, 'z', M.glass, 0.6, 2.2, 1.5);
    box(0.9, 2.4, 0.16, 0, 1.3, 0.42, M.wood, false);

    // portico
    box(6.2, 0.3, 1.9, 0, 0.15, 1.3, M.stone, false);
    [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].forEach(x => cyl(0.2, 0.22, 4.6, 12, x, 2.3, 2.1, M.white));
    box(6.2, 0.5, 1.9, 0, 4.85, 1.3, M.white);
    gable(6.0, 1.9, 1.5, 0, 5.1, 1.3, M.white, false, 0.15);
    const emblem = cyl(0.4, 0.4, 0.1, 16, 0, 5.75, 2.43, M.accent, false);
    emblem.rotation.x = Math.PI / 2;
    sign('KAMPUS', 3.2, 0.42, 0, 4.85, 2.28, '#2563a6', '#ffffff');
    steps(5.2, 3, 0, 2.25, 0, 0.1, 0.45);

    // kubah
    cyl(2.0, 2.1, 1.5, 24, 0, 6.75, -1.9, M.wall);
    cyl(2.2, 2.2, 0.18, 24, 0, 7.55, -1.9, M.accent);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(2.0, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      M.accent
    );
    dome.position.set(0, 7.6, -1.9);
    dome.castShadow = true;
    g.add(dome);
    cyl(0.45, 0.5, 0.9, 12, 0, 9.95, -1.9, M.white);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.2, 8), M.accent);
    spire.position.set(0, 11.0, -1.9);
    g.add(spire);

    // plaza
    cyl(1.0, 1.1, 0.4, 24, 0, 0.2, 4.8, M.stone);
    cyl(0.85, 0.85, 0.06, 24, 0, 0.43, 4.8, M.water, false);
    cyl(0.08, 0.1, 0.8, 8, 0, 0.8, 4.8, M.white);
    flagPole(-4.5, 3.6, 6.6);
    for (let i = 0; i < 12; i++) {
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), M.water);
      const a = (i / 12) * Math.PI * 2;
      drop.position.set(0, 1.2, 4.8);
      g.add(drop);
      live(drop, t => {
        const k = (t * 0.8 + (i % 3) / 3) % 1;
        drop.position.set(Math.cos(a) * k * 0.7, 1.2 + 2.2 * k * (1 - k) - 0.7 * k * k, 4.8 + Math.sin(a) * k * 0.7);
      });
    }
    lamp(-2.4, 4.4); lamp(2.4, 4.4);
    tree(4.6, 2.8);
  };

  // ============================================================ KOPERASI / PASAR
  // Los pasar rakyat: atap pelana lebar beranda terbuka, lapak berkanopi warna-warni, papan KOPERASI.
  const koperasiPasar = () => {
    box(9.4, 0.28, 7.8, 0, 0.14, -0.55, M.stone, false);
    box(8.6, 3.3, 2.4, 0, 1.93, -3.2, M.wall);
    gable(7.4, 9.0, 2.6, 0, 3.5, -0.5, M.accent, true, 0.5);
    columnsX([-4.0, -2.0, 0, 2.0, 4.0], 3.0, 3.2, 0.15, M.wood, 0.28);
    box(9.0, 0.18, 0.18, 0, 3.42, 3.0, M.wood, false);
    box(3.6, 0.7, 1.2, 0, 6.3, -0.5, M.wall);
    box(3.9, 0.18, 1.5, 0, 6.74, -0.5, M.accent);

    windowRow(2, 1.6, 2.2, -2.0, 'z', M.glass, 0.9, 0.9, -2.6);
    windowRow(2, 1.6, 2.2, -2.0, 'z', M.glass, 0.9, 0.9, 2.6);
    box(1.8, 2.3, 0.14, 0, 1.4, -1.98, M.wood, false);

    const stallCols = [M.red, M.yellow, M.green, M.blue, M.orange];
    const fruit = [M.red, M.yellow, M.orange, M.green, M.red];
    [-3.6, -1.8, 0, 1.8, 3.6].forEach((x, i) => {
      box(1.5, 0.8, 0.8, x, 0.68, 1.9, M.wood);
      awning(1.7, 4, x, 2.7, 1.1, 1.1, stallCols[i], M.white, 0.3);
      box(0.5, 0.28, 0.5, x - 0.35, 1.22, 1.9, fruit[i], false);
      box(0.5, 0.22, 0.5, x + 0.3, 1.19, 1.95, fruit[(i + 2) % 5], false);
    });
    sign('KOPERASI', 4.2, 0.8, 0, 2.95, 3.06, '#2a9d6f', '#ffffff');

    const sack = std(0xd8c7a0, 0.9);
    box(0.6, 0.4, 0.9, -5.0, 0.5, 0.6, sack);
    box(0.6, 0.4, 0.9, -5.0, 0.9, 0.6, sack);
    box(0.6, 0.4, 0.9, -5.0, 0.5, 1.6, sack);
    for (const x of [-2.7, -0.9, 0.9, 2.7]) {
      const lantern = box(0.18, 0.24, 0.18, x, 3.15, 3.0, lampMat, false);
      live(lantern, t => { lantern.rotation.z = Math.sin(t * 2 + x) * 0.15; });
    }
    lamp(5.2, 2.6);
    tree(5.4, -1.0);
  };

  // ====================================================================== HOTEL
  // Podium lobi + menara balkon bertingkat, kanopi drop-off, kolam di atap podium, papan HOTEL.
  const hotel = () => {
    box(10.4, 2.6, 4.6, 0, 1.3, -0.4, M.wall);
    box(10.8, 0.28, 5.0, 0, 2.74, -0.4, M.accent);
    box(6.4, 7.9, 3.6, -0.2, 6.83, -1.0, M.wall);
    box(6.7, 0.45, 3.9, -0.2, 11.0, -1.0, M.accent);

    const levels = [2.9, 4.9, 6.9, 8.9];
    levels.forEach((lv, i) => {
      const y = lv + 1.0;
      windowRow(4, 5.0, y, 0.8, 'z', M.glass, 1.0, 1.4, -0.2);
      windowRow(2, 1.6, y, 3.0, 'x', M.glass, 0.9, 1.2, -1.0, 1);
      windowRow(2, 1.6, y, -3.4, 'x', M.glass, 0.9, 1.2, -1.0, -1);
      if (i > 0) {
        box(6.0, 0.16, 0.9, -0.2, lv, 1.25, M.white);
        box(6.0, 0.5, 0.05, -0.2, lv + 0.33, 1.7, M.glassL, false);
      }
    });

    // lobi & kanopi drop-off
    box(4.4, 2.1, 0.12, -0.2, 1.2, 1.93, M.glassL, false);
    box(1.2, 1.9, 0.16, -0.2, 1.1, 1.97, M.glass, false);
    windowRow(2, 1.4, 1.4, 1.93, 'z', M.glass, 1.3, 1.0, -3.8);
    windowRow(2, 1.4, 1.4, 1.93, 'z', M.glass, 1.3, 1.0, 3.8);
    box(5.2, 0.06, 2.6, -0.2, 0.03, 3.1, M.stone, false);
    box(4.8, 0.3, 2.4, -0.2, 2.45, 3.1, M.dark);
    columnsX([-2.2, 1.8], 4.1, 2.4, 0.12, M.white);

    // kolam di atap podium + payung
    box(2.3, 0.12, 3.3, 4.1, 2.9, -0.5, M.white, false);
    box(1.9, 0.1, 2.9, 4.1, 2.95, -0.5, M.water, false);
    cyl(0.04, 0.04, 1.4, 6, 4.9, 3.6, 1.1, M.dark, false);
    cyl(0.02, 0.9, 0.35, 12, 4.9, 4.4, 1.1, M.red);

    // papan HOTEL di atap
    box(3.8, 1.05, 0.2, -0.2, 11.75, -0.3, M.dark, false);
    sign('HOTEL', 3.5, 0.85, -0.2, 11.75, -0.17, '#c97a2b', '#ffffff');
    const ripple = box(0.5, 0.02, 0.12, 4.1, 3.01, -0.5, M.white, false);
    live(ripple, t => { ripple.position.z = -0.5 + Math.sin(t * 0.9) * 1.2; });
    rail(6.4, 3.6, -0.2, 11.22, -1.0);
    acUnit(1.9, 11.22, -2.0);
    lamp(-3.6, 3.6); lamp(3.4, 3.6);
    tree(-5.4, 2.8); tree(5.4, 2.8);
  };

  switch (ikon) {
    case 'rs': rumahSakit(); break;
    case 'puskesmas': puskesmas(); break;
    case 'klinik': klinik(); break;
    case 'apotek': apotek(); break;
    case 'sd': sekolah(1, 'SD / MI'); break;
    case 'smp': sekolah(2, 'SMP / MTs'); break;
    case 'sma': sma(); break;
    case 'pt': perguruanTinggi(); break;
    case 'pasar': koperasiPasar(); break;
    default: hotel(); break;
  }

  return g;
}
