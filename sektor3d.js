/**
 * sektor3d.js — Detailed, living 3D architectural miniatures for 17 PDRB Economic Sectors.
 * Clean standalone module: createSectorModel(kode, hexColor) -> { group, mats, animate(dt) }
 */
import * as THREE from './vendor/three/three.module.min.js';

function mkMat(color, roughness = 0.62, metalness = 0.08) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function addBox(group, w, h, d, x, y, z, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

function addCyl(group, rt, rb, h, x, y, z, mat, seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

function addTree(group, x, z, trunkMat, leafMat, s = 1) {
  addCyl(group, 0.08 * s, 0.11 * s, 0.55 * s, x, 0.28 * s, z, trunkMat, 6);
  const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42 * s, 0), leafMat);
  c.position.set(x, 0.8 * s, z);
  c.castShadow = true;
  c.userData.sway = x * 1.7 + z;
  group.add(c);
  const top = new THREE.Mesh(new THREE.DodecahedronGeometry(0.27 * s, 0), leafMat);
  top.position.set(0.08 * s, 0.32 * s, 0);
  top.castShadow = true;
  c.add(top);
}

// Deretan jendela berbingkai + ambang di fasad depan (menghadap +Z)
function addWindows(group, cols, rows, x, y, z, dx, dy, w, h, glass, frame) {
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const px = x + (c - (cols - 1) / 2) * dx;
      const py = y + r * dy;
      addBox(group, w + 0.07, h + 0.07, 0.05, px, py, z, frame);
      addBox(group, w, h, 0.05, px, py, z + 0.025, glass);
      addBox(group, 0.025, h, 0.02, px, py, z + 0.055, frame);
      addBox(group, w + 0.12, 0.04, 0.12, px, py - h / 2 - 0.05, z + 0.02, frame);
    }
  }
}

// Unit AC di atap datar
function addRoofKit(group, x, y, z, body, dark) {
  for (const dx of [-0.35, 0.35]) {
    addBox(group, 0.45, 0.24, 0.4, x + dx, y + 0.12, z, body);
    addCyl(group, 0.13, 0.13, 0.04, x + dx, y + 0.26, z, dark, 12);
  }
}

function addLamp(group, x, z, pole, glow) {
  addCyl(group, 0.025, 0.04, 1.1, x, 0.55, z, pole, 8);
  addBox(group, 0.18, 0.08, 0.18, x, 1.13, z, glow);
}

// Kendaraan bolak-balik: putar balik halus + roda berputar sesuai jarak
function drive(v, cx, amp, speed, t = 0) {
  let px = cx + Math.sin(t) * amp;
  let yaw = Math.cos(t) >= 0 ? 0 : Math.PI;
  v.position.x = px;
  v.rotation.y = yaw;
  return (dt) => {
    t += dt * speed;
    v.position.x = cx + Math.sin(t) * amp;
    const target = Math.cos(t) >= 0 ? 0 : Math.PI;
    yaw += (target - yaw) * (1 - Math.exp(-7 * dt));
    v.rotation.y = yaw;
    const dist = Math.abs(v.position.x - px);
    px = v.position.x;
    for (const w of v.userData.wheels) w.rotateY(-dist / (0.13 * v.scale.x));
  };
}

function addMiniTruck(bodyColor, darkMat, glassMat) {
  const t = new THREE.Group();
  const cabMat = mkMat(bodyColor, 0.45, 0.15);
  const cargoMat = mkMat(0xf5f7fa, 0.65, 0.06);
  addBox(t, 0.95, 0.48, 0.48, -0.22, 0.36, 0, cargoMat);
  addBox(t, 0.42, 0.42, 0.46, 0.46, 0.32, 0, cabMat);
  addBox(t, 0.12, 0.2, 0.38, 0.64, 0.38, 0, glassMat);
  addBox(t, 1.45, 0.09, 0.42, 0.02, 0.17, 0, darkMat);
  for (const z of [-0.16, 0.16]) addBox(t, 0.03, 0.08, 0.08, 0.68, 0.22, z, mkMat(0xffe9a8, 0.3));
  t.userData.wheels = [];
  for (const [wx, wz] of [[-0.45, 0.24], [0.42, 0.24], [-0.45, -0.24], [0.42, -0.24]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 10), darkMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.13, wz);
    t.add(w);
    t.userData.wheels.push(w);
    addBox(w, 0.17, 0.02, 0.04, 0, wz > 0 ? 0.045 : -0.045, 0, glassMat);
  }
  return t;
}

export function createSectorModel(kode, hexColor = '#122b49') {
  const g = new THREE.Group();
  const baseCol = new THREE.Color(hexColor);
  const mainMat = mkMat(baseCol, 0.52, 0.14);
  const accentMat = mkMat(0xc44d34, 0.5, 0.12);
  const lightMat = mkMat(baseCol.clone().lerp(new THREE.Color(0xffffff), 0.48), 0.64, 0.06);
  const wallMat = mkMat(0xf4f6f9, 0.72, 0.04);
  const darkMat = mkMat(0x223042, 0.58, 0.18);
  const glassMat = mkMat(0x8bb6db, 0.18, 0.38);
  const roadMat = mkMat(0xd5dbe3, 0.88, 0.02);
  const greenMat = mkMat(0x4f8f63, 0.82, 0.02);
  const woodMat = mkMat(0x8a5c38, 0.82, 0.04);
  const mats = [mainMat, accentMat, lightMat, wallMat, darkMat, glassMat];
  const anims = [];
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xfff1c2, emissive: 0xffc857, emissiveIntensity: 0.6 });
  mats.push(glowMat, roadMat, greenMat, woodMat);

  if (kode === 'C') {
    // Industri Pengolahan: Multi-bay sawtooth factory + red-banded smokestacks with rising smoke + dual silos
    addBox(g, 4.4, 2.1, 2.8, -0.5, 1.05, -0.1, wallMat);
    addBox(g, 4.46, 0.24, 2.86, -0.5, 2.15, -0.1, mainMat);
    // Atap gergaji (profil prisma) + kaca skylight tegak
    const tooth = new THREE.Shape();
    tooth.moveTo(0, 0); tooth.lineTo(1.45, 0); tooth.lineTo(0, 0.7); tooth.closePath();
    const toothGeo = new THREE.ExtrudeGeometry(tooth, { depth: 2.8, bevelEnabled: false });
    for (let i = 0; i < 3; i++) {
      const roof = new THREE.Mesh(toothGeo, mainMat);
      roof.position.set(-2.68 + i * 1.46, 2.27, -1.5);
      roof.castShadow = true;
      g.add(roof);
      addBox(g, 0.04, 0.48, 2.6, -2.7 + i * 1.46, 2.55, -0.1, glassMat);
    }
    for (let i = 0; i < 6; i++) addBox(g, 0.08, 2.0, 0.08, -2.6 + i * 0.84, 1.0, 1.32, lightMat);
    for (let i = 0; i < 5; i++) addBox(g, 0.86, 0.025, 0.03, -1.6, 0.14 + i * 0.18, 1.38, lightMat);
    for (const [y, r, z] of [[2.62, 0.75, 0.25], [2.22, 0.65, -0.95]]) addCyl(g, 0.12, r, 0.24, 2.25, y + 0.1, z, mainMat, 16);
    // Factory windows & loading bay door
    for (let i = 0; i < 4; i++) {
      addWindows(g, 1, 1, -2.0 + i * 1.0, 1.45, 1.32, 0, 0, 0.6, 0.4, glassMat, darkMat);
    }
    addBox(g, 0.9, 0.95, 0.1, -1.6, 0.48, 1.32, darkMat);
    // Dual storage silos + connecting overhead bridge
    addCyl(g, 0.72, 0.72, 2.6, 2.25, 1.3, 0.25, lightMat, 16);
    addCyl(g, 0.62, 0.62, 2.2, 2.25, 1.1, -0.95, lightMat, 16);
    addBox(g, 1.2, 0.16, 0.2, 1.6, 1.8, 0.25, darkMat);
    // Twin smokestacks with red warning bands + animated smoke puffs
    const stacks = [[-1.6, -1.75, 4.6], [-0.7, -1.75, 3.9]];
    const puffs = [];
    const smokeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.6 });
    stacks.forEach(([sx, sz, sh], si) => {
      addCyl(g, 0.22, 0.32, sh, sx, sh / 2, sz, wallMat, 12);
      addCyl(g, 0.24, 0.26, 0.35, sx, sh - 0.55, sz, accentMat, 12);
      addCyl(g, 0.23, 0.24, 0.25, sx, sh - 1.15, sz, accentMat, 12);
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 7, 6), smokeMat.clone());
        puff.position.set(sx, sh + 0.3 + p * 0.4, sz);
        g.add(puff);
        puffs.push({ mesh: puff, sx, sz, baseY: sh + 0.2, phase: p * 0.33 + si * 0.5 });
      }
    });
    // Shipping crates beside loading dock
    addBox(g, 0.5, 0.42, 0.42, 0.4, 0.21, 1.4, accentMat);
    addBox(g, 0.42, 0.36, 0.42, 0.95, 0.18, 1.4, mainMat);
    let t = 0;
    anims.push((dt) => {
      t += dt;
      for (const p of puffs) {
        const k = (t * 0.45 + p.phase) % 1;
        p.mesh.position.set(p.sx + k * 0.75, p.baseY + k * 1.6, p.sz - k * 0.3);
        p.mesh.scale.setScalar(0.6 + k * 1.4);
        p.mesh.material.opacity = 0.6 * Math.sin(Math.PI * k);
      }
    });
  } else if (kode === 'G') {
    // Perdagangan: Commercial shophouse row + glass awnings + streetlamps
    for (let i = 0; i < 3; i++) {
      const x = -1.55 + i * 1.55;
      const h = i === 1 ? 2.6 : 2.15;
      addBox(g, 1.42, h, 2.4, x, h / 2, -0.2, wallMat);
      addBox(g, 1.46, 0.32, 2.46, x, h + 0.14, -0.2, i === 1 ? mainMat : lightMat);
      addBox(g, 1.15, 0.85, 0.08, x, 0.75, 1.02, glassMat);
      addBox(g, 1.32, 0.16, 0.55, x, 1.25, 1.22, i % 2 === 0 ? accentMat : mainMat);
      addWindows(g, 2, 1, x, 1.75, 1.02, 0.55, 0, 0.4, 0.45, glassMat, darkMat);
      addBox(g, 0.3, 0.7, 0.05, x + 0.3, 0.36, 1.08, woodMat);
      for (let j = 0; j < 4; j++) addBox(g, 0.16, 0.18, 0.04, x - 0.495 + j * 0.33, 1.14, 1.49, wallMat);
      addBox(g, 0.9, 0.2, 0.06, x, h + 0.14, 1.06, glowMat);
      addRoofKit(g, x, h + 0.3, -0.5, lightMat, darkMat);
    }
    addTree(g, -2.4, 1.1, woodMat, greenMat, 0.85);
    addTree(g, 2.4, 1.1, woodMat, greenMat, 0.85);
    for (const x of [-0.8, 0.8]) addLamp(g, x, 1.3, darkMat, glowMat);
  } else if (kode === 'F') {
    // Konstruksi: Exposed multi-story structure + rotating lattice tower crane + dump truck
    const yellow = mkMat(0xe0a224, 0.45, 0.22);
    mats.push(yellow);
    addBox(g, 2.5, 0.22, 2.2, -0.9, 0.11, 0.2, darkMat);
    for (let fl = 0; fl < 3; fl++) {
      const y = 0.95 + fl * 0.92;
      addBox(g, 2.4, 0.18, 2.1, -0.9, y, 0.2, wallMat);
      for (const [cx, cz] of [[-1.95, -0.7], [0.15, -0.7], [-1.95, 1.1], [0.15, 1.1]]) {
        addBox(g, 0.18, 0.9, 0.18, cx, y - 0.45, cz, darkMat);
      }
    }
    addBox(g, 1.3, 1.8, 1.2, -0.9, 1.0, 0.2, lightMat);
    for (let i = 0; i < 6; i++) addCyl(g, 0.02, 0.02, 0.35, -1.9 + i * 0.4, 3.05, 1.1, accentMat, 5);
    for (let i = 0; i < 4; i++) addBox(g, 0.7, 0.08, 0.1, 0.9, 0.08 + i * 0.09, 1.25 - i * 0.03, accentMat);
    for (let y = 0.3; y < 5; y += 0.4) addBox(g, 0.38, 0.05, 0.38, 1.55, y, -0.45, darkMat);
    // Rotating tower crane
    addBox(g, 0.34, 5.2, 0.34, 1.55, 2.6, -0.45, yellow);
    const jibGrp = new THREE.Group();
    jibGrp.position.set(1.55, 5.15, -0.45);
    addBox(jibGrp, 4.4, 0.24, 0.26, -1.1, 0, 0, yellow);
    addBox(jibGrp, 0.85, 0.42, 0.46, 0.95, -0.04, 0, darkMat);
    addCyl(jibGrp, 0.03, 0.03, 1.5, -2.5, -0.78, 0, darkMat, 6);
    addBox(jibGrp, 0.55, 0.35, 0.35, -2.5, -1.6, 0, mainMat);
    addBox(jibGrp, 0.4, 0.36, 0.4, 0, -0.3, 0.3, glassMat);
    g.add(jibGrp);
    let t = 0;
    anims.push((dt) => {
      t += dt;
      jibGrp.rotation.y = Math.sin(t * 0.4) * 0.7;
    });
  } else if (kode === 'A') {
    // Pertanian: Crop/paddy rows + palm/shade trees + wooden rice barn + animated tractor
    const green2 = mkMat(0x6db378, 0.85, 0.02);
    mats.push(greenMat, green2, woodMat);
    for (let r = 0; r < 5; r++) {
      addBox(g, 3.2, 0.16, 0.42, -0.7, 0.08, -1.2 + r * 0.62, r % 2 === 0 ? greenMat : green2);
      for (let j = 0; j < 11; j++) {
        const sprout = addCyl(g, 0, 0.055, 0.24, -2.15 + j * 0.29, 0.27, -1.2 + r * 0.62, green2, 5);
        sprout.userData.sway = j * 0.6 + r;
      }
    }
    // Rice mill / saung barn
    addBox(g, 1.45, 1.0, 1.35, 1.45, 0.5, 0.5, woodMat);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.9, 4), mainMat);
    roof.position.set(1.45, 1.45, 0.5);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    g.add(roof);
    addBox(g, 0.36, 0.6, 0.05, 1.45, 0.3, 1.2, darkMat);
    addWindows(g, 2, 1, 1.45, 0.65, 1.18, 0.85, 0, 0.22, 0.22, glassMat, wallMat);
    for (const [tx, tz] of [[-2.0, -1.4], [-1.0, -1.6], [0.2, -1.5], [1.6, -1.3]]) {
      addTree(g, tx, tz, woodMat, greenMat, 0.95);
    }
  } else if (kode === 'H') {
    // Transportasi & Pergudangan: Arched logistics terminal + stacked containers + gantry crane with sliding trolley
    const c1 = mkMat(0xc44d34, 0.58, 0.14);
    const c2 = mkMat(0x2f6ea6, 0.58, 0.14);
    mats.push(c1, c2);
    addBox(g, 4.4, 1.7, 2.2, -0.2, 0.85, -0.85, wallMat);
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 4.4, 14, 1, false, 0, Math.PI), mainMat);
    arch.rotation.z = Math.PI / 2;
    arch.position.set(-0.2, 1.7, -0.85);
    arch.scale.set(0.5, 1, 1);
    arch.castShadow = true;
    g.add(arch);
    addBox(g, 1.45, 0.62, 0.65, -1.1, 0.31, 1.2, c1);
    addBox(g, 1.45, 0.62, 0.65, 0.75, 0.31, 1.2, c2);
    addBox(g, 1.45, 0.62, 0.65, -1.1, 0.93, 1.2, mainMat);
    for (const x of [-1.4, -0.2, 1.0]) addBox(g, 0.8, 0.95, 0.05, x, 0.48, 0.27, darkMat);
    for (const [x, y] of [[-1.1, 0.31], [0.75, 0.31], [-1.1, 0.93]]) {
      for (let i = 0; i < 7; i++) addBox(g, 0.05, 0.54, 0.03, x - 0.6 + i * 0.2, y, 1.54, lightMat);
    }
    // Gantry frame + sliding trolley
    addBox(g, 0.18, 2.8, 0.18, -2.0, 1.4, 1.2, darkMat);
    addBox(g, 0.18, 2.8, 0.18, 1.8, 1.4, 1.2, darkMat);
    addBox(g, 4.1, 0.2, 0.24, -0.1, 2.8, 1.2, accentMat);
    const trolley = new THREE.Group();
    addBox(trolley, 0.5, 0.22, 0.32, 0, 2.62, 1.2, darkMat);
    addBox(trolley, 0.9, 0.42, 0.48, 0, 2.05, 1.2, c2);
    const load = trolley.children[1];
    const cable = addCyl(trolley, 0.015, 0.015, 1, 0, 2.4, 1.2, darkMat, 5);
    g.add(trolley);
    let t = 0;
    anims.push((dt) => {
      t += dt;
      trolley.position.x = Math.sin(t * 0.6) * 1.15;
      load.position.y = 1.95 + Math.cos(t * 1.2) * 0.2;
      cable.scale.y = 2.51 - (load.position.y + 0.21);
      cable.position.y = load.position.y + 0.21 + cable.scale.y / 2;
    });
  } else if (kode === 'J') {
    // Informasi & Komunikasi: Glass data center + telecom lattice tower + animated pulsing signal rings
    addBox(g, 3.0, 1.7, 2.4, -0.8, 0.85, 0.25, wallMat);
    addBox(g, 3.08, 0.25, 2.48, -0.8, 1.8, 0.25, mainMat);
    addBox(g, 2.4, 0.75, 0.08, -0.8, 1.0, 1.48, glassMat);
    addRoofKit(g, -0.8, 1.93, 0, lightMat, darkMat);
    for (let i = 0; i < 9; i++) addBox(g, 0.05, 0.05, 0.03, -1.8 + i * 0.25, 1.55, 1.5, glowMat);
    for (let y = 0.7; y < 4.5; y += 0.6) addBox(g, 0.95 - y * 0.15, 0.04, 0.95 - y * 0.15, 1.45, y, -0.35, accentMat);
    addCyl(g, 0.1, 0.52, 5.0, 1.45, 2.5, -0.35, darkMat, 4);
    addCyl(g, 0.18, 0.25, 0.45, 1.45, 4.75, -0.35, accentMat, 8);
    const waveMat = new THREE.MeshBasicMaterial({ color: 0x326396, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
    const waves = [];
    for (let i = 0; i < 2; i++) {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.58, 24), waveMat.clone());
      r.rotation.x = -Math.PI / 2;
      r.position.set(1.45, 4.9, -0.35);
      g.add(r);
      waves.push({ mesh: r, phase: i * 0.5 });
    }
    let t = 0;
    anims.push((dt) => {
      t += dt;
      for (const w of waves) {
        const k = (t * 0.7 + w.phase) % 1;
        w.mesh.scale.setScalar(0.6 + k * 2.8);
        w.mesh.material.opacity = 0.75 * (1 - k);
      }
    });
  } else if (kode === 'I') {
    // Akomodasi & Makan Minum: Boutique hotel + pool deck + palm trees
    addBox(g, 3.1, 3.8, 2.2, -0.3, 1.9, -0.3, wallMat);
    for (let f = 0; f < 3; f++) {
      addBox(g, 3.24, 0.28, 2.34, -0.3, 0.95 + f * 1.05, -0.3, glassMat);
    }
    addBox(g, 3.3, 0.35, 2.4, -0.3, 3.95, -0.3, mainMat);
    addBox(g, 1.9, 0.1, 1.0, -0.3, 0.05, 1.55, glassMat);
    for (let f = 0; f < 4; f++) addWindows(g, 5, 1, -0.3, 0.45 + f * 1.05, 0.82, 0.58, 0, 0.34, 0.45, glassMat, lightMat);
    for (let f = 0; f < 3; f++) addBox(g, 3.2, 0.04, 0.04, -0.3, 1.27 + f * 1.05, 1.02, darkMat);
    for (const x of [-1.0, 0.4]) {
      addCyl(g, 0.015, 0.015, 0.55, x, 0.37, 1.75, woodMat, 6);
      addCyl(g, 0, 0.34, 0.18, x, 0.7, 1.75, accentMat, 8);
    }
    addRoofKit(g, -0.3, 4.12, -0.3, lightMat, darkMat);
    addTree(g, 1.85, 0.9, woodMat, greenMat, 0.9);
    addTree(g, 1.7, -1.1, woodMat, greenMat, 0.8);
  } else if (kode === 'K' || kode === 'L') {
    // Jasa Keuangan / Real Estat: Sleek glass tower + plaza trees
    addBox(g, 2.6, 4.8, 2.4, 0, 2.4, 0, glassMat);
    addBox(g, 2.9, 0.42, 2.7, 0, 0.22, 0, mainMat);
    addBox(g, 2.0, 0.85, 1.8, 0, 5.1, 0, mainMat);
    for (const fy of [1.4, 2.6, 3.8]) {
      addBox(g, 2.72, 0.16, 2.52, 0, fy, 0, wallMat);
    }
    for (let i = 0; i < 6; i++) addBox(g, 0.05, 4.3, 0.05, -1.25 + i * 0.5, 2.5, 1.23, lightMat);
    addBox(g, 1.1, 0.1, 0.6, 0, 0.95, 1.45, accentMat);
    addRoofKit(g, 0, 5.53, 0, lightMat, darkMat);
    for (const x of [-1.1, 1.1]) addLamp(g, x, 1.65, darkMat, glowMat);
    addTree(g, -1.8, 1.2, woodMat, greenMat, 0.75);
    addTree(g, 1.8, 1.2, woodMat, greenMat, 0.75);
  } else if (kode === 'B') {
    // Pertambangan: Stepped quarry terrace + hopper
    const rock = mkMat(0x7c6a58, 0.88, 0.05);
    mats.push(rock);
    addBox(g, 4.4, 0.65, 3.6, 0, 0.32, 0, rock);
    addBox(g, 3.0, 0.75, 2.4, -0.5, 1.02, -0.4, rock);
    addBox(g, 1.6, 0.75, 1.5, -0.9, 1.78, -0.6, lightMat);
    addBox(g, 1.2, 1.3, 1.2, 1.2, 1.3, 0.65, mainMat);
  } else if (kode === 'D') {
    // Listrik & Gas: rumah pembangkit + panel surya + turbin angin
    addBox(g, 2.2, 1.2, 1.6, -1.0, 0.6, -0.5, wallMat);
    addBox(g, 2.3, 0.18, 1.7, -1.0, 1.29, -0.5, mainMat);
    addWindows(g, 3, 1, -1.0, 0.7, 0.32, 0.62, 0, 0.4, 0.45, glassMat, darkMat);
    for (let i = 0; i < 3; i++) {
      const panel = addBox(g, 0.9, 0.05, 0.65, -1.7 + i * 1.05, 0.35, 1.25, glassMat);
      panel.rotation.x = 0.45;
      addBox(g, 0.06, 0.32, 0.06, -1.7 + i * 1.05, 0.16, 1.25, darkMat);
    }
    addCyl(g, 0.07, 0.17, 4.2, 1.5, 2.1, -0.4, wallMat);
    addBox(g, 0.26, 0.26, 0.5, 1.5, 4.25, -0.35, mainMat);
    const rotor = new THREE.Group();
    rotor.position.set(1.5, 4.25, -0.05);
    for (let i = 0; i < 3; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI * 2) / 3;
      addBox(arm, 0.14, 1.55, 0.04, 0, 0.8, 0, lightMat);
      rotor.add(arm);
    }
    g.add(rotor);
    anims.push((dt) => { rotor.rotation.z -= dt * 1.6; });
  } else if (kode === 'E') {
    // Air, Sampah & Daur Ulang: menara air + bak olah + tempat pilah
    for (const x of [-1.9, -0.9]) for (const z of [-0.9, 0.1]) addBox(g, 0.1, 2.2, 0.1, x, 1.1, z, darkMat);
    addCyl(g, 0.85, 0.85, 1.1, -1.4, 2.75, -0.4, lightMat, 20);
    addCyl(g, 0.05, 0.9, 0.35, -1.4, 3.47, -0.4, mainMat, 20);
    addBox(g, 2.1, 0.45, 1.5, 1.0, 0.22, -0.4, wallMat);
    const water = addBox(g, 1.9, 0.08, 1.3, 1.0, 0.47, -0.4, glassMat);
    [greenMat, accentMat, mainMat].forEach((m, i) => {
      addBox(g, 0.55, 0.65, 0.5, -0.8 + i * 0.75, 0.33, 1.2, m);
      addBox(g, 0.62, 0.1, 0.57, -0.8 + i * 0.75, 0.71, 1.2, darkMat);
    });
    let t = 0;
    anims.push((dt) => { t += dt; water.position.y = 0.47 + Math.sin(t * 1.8) * 0.025; });
  } else {
    // Jasa Lainnya / Pemerintahan / Pendidikan / Kesehatan: Civic pavilion + fluttering flag + trees
    addBox(g, 3.6, 2.0, 2.5, 0, 1.0, -0.1, wallMat);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.65, 1.0, 4), mainMat);
    roof.position.set(0, 2.5, -0.1);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    g.add(roof);
    addBox(g, 1.6, 0.85, 0.1, 0, 1.0, 1.18, glassMat);
    addCyl(g, 0.05, 0.06, 2.6, 2.1, 1.3, 1.1, darkMat, 8);
    const flag = addBox(g, 0.7, 0.42, 0.06, 2.45, 2.35, 1.1, accentMat);
    addTree(g, -2.15, 0.9, woodMat, greenMat, 0.85);
    addWindows(g, 2, 2, 0, 0.65, 1.18, 2.6, 0.8, 0.5, 0.45, glassMat, darkMat);
    for (const x of [-0.95, 0.95]) addCyl(g, 0.09, 0.11, 1.55, x, 0.8, 1.5, lightMat);
    addBox(g, 2.3, 0.2, 0.6, 0, 1.68, 1.4, mainMat);
    for (let i = 0; i < 3; i++) addBox(g, 2.4 - i * 0.2, 0.07, 0.6 - i * 0.15, 0, 0.04 + i * 0.07, 1.65 - i * 0.07, roadMat);
    if (kode === 'Q') { // Kesehatan: palang di fasad atas
      addBox(g, 0.18, 0.55, 0.08, 0, 2.1, 1.75, accentMat);
      addBox(g, 0.55, 0.18, 0.08, 0, 2.1, 1.75, accentMat);
    } else if (kode === 'P') { // Pendidikan: menara lonceng
      addBox(g, 0.6, 0.8, 0.6, 0, 3.2, -0.1, wallMat);
      addCyl(g, 0, 0.55, 0.45, 0, 3.82, -0.1, accentMat, 4).rotation.y = Math.PI / 4;
      addBox(g, 0.24, 0.3, 0.04, 0, 3.2, 0.22, glowMat);
    }
    let t = 0;
    anims.push((dt) => {
      t += dt;
      flag.rotation.y = Math.sin(t * 2.6) * 0.2 + Math.sin(t * 5.3) * 0.06;
      flag.position.x = 2.1 + Math.cos(flag.rotation.y) * 0.35;
      flag.position.z = 1.1 - Math.sin(flag.rotation.y) * 0.35;
    });
  }

  const swayers = [];
  g.traverse((o) => { if (o.userData.sway !== undefined) swayers.push(o); });
  let time = 0;
  anims.push((dt) => {
    time += dt;
    for (const o of swayers) o.rotation.z = Math.sin(time * 1.4 + o.userData.sway) * 0.06;
    glowMat.emissiveIntensity = 0.6 + Math.sin(time * 1.5) * 0.2;
  });

  return {
    group: g,
    mats,
    animate: (dt) => {
      const step = Math.min(Math.max(dt || 0, 0), 0.05); // cegah lompatan setelah tab tidak aktif
      for (const fn of anims) fn(step);
    }
  };
}
