import * as THREE from 'three';
import { BUILDINGS } from '../data';
import { people, planting } from './life';
import { boxUV, type Mats } from './materials';
import {
  archFrame,
  archPanel,
  archWindow,
  arcadeGeo,
  columnGeo,
  box,
  cyl,
  cypressGeometry,
  domeAssembly,
  domeGeo,
  group,
  mesh,
  palmGeometries,
  parapet,
  riwaq,
  windowRow,
} from './kit';

/**
 * SABEEL FOUNDATION MOSQUE COMPLEX — conceptual model.
 * Units: metres. +x east, -z north (qibla wall faces -z in this illustrative plan),
 * origin at the centre of the site. Every building is a top-level group named
 * by its slug (see src/data.ts).
 */

const at = (slug: string) => BUILDINGS.find((b) => b.slug === slug)!.pos;

/* ------------------------------------------------------------------ */
/* Minaret                                                             */
/* ------------------------------------------------------------------ */

function minaret(m: Mats, scale = 1) {
  const g = new THREE.Group();
  g.add(box(4.2, 6, 4.2, m.stone));
  const niche = archPanel(1.6, 3.6);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const p = mesh(niche, m.recess, Math.sin(a) * 2.11, 1.2, Math.cos(a) * 2.11);
    p.rotation.y = a;
    g.add(p);
    const f = mesh(archFrame(1.6, 3.6, 0.22, 0.12), m.trim, Math.sin(a) * 2.1, 1.2, Math.cos(a) * 2.1);
    f.rotation.y = a;
    g.add(f);
  }
  g.add(box(4.6, 0.4, 4.6, m.trim, 0, 6));
  g.add(cyl(1.6, 1.95, 1.0, m.stone, 0, 6.4, 0, 8));
  g.add(cyl(1.3, 1.45, 14, m.stone, 0, 7.4, 0, 8));
  g.add(mesh(new THREE.CylinderGeometry(1.42, 1.42, 0.8, 8, 1, true), m.frieze, 0, 14.4, 0));
  // balcony 1 (sherefe) on a corbelled ring
  g.add(cyl(2.25, 1.32, 1.1, m.stone, 0, 21.4, 0, 24));
  g.add(cyl(2.35, 2.35, 0.28, m.trim, 0, 22.5, 0, 24));
  g.add(mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.95, 32, 1, true), m.lattice, 0, 23.25, 0));
  // glowing lattice lantern section
  g.add(cyl(1.02, 1.02, 5.6, m.glass, 0, 22.8, 0, 16));
  g.add(mesh(new THREE.CylinderGeometry(1.16, 1.16, 5.6, 24, 1, true), m.lattice, 0, 25.6, 0));
  for (const y of [22.8, 28.4]) g.add(cyl(1.25, 1.25, 0.25, m.trim, 0, y, 0, 24));
  // balcony 2
  g.add(cyl(1.85, 1.15, 0.8, m.stone, 0, 28.65, 0, 24));
  g.add(cyl(1.92, 1.92, 0.22, m.trim, 0, 29.45, 0, 24));
  g.add(mesh(new THREE.CylinderGeometry(1.88, 1.88, 0.8, 32, 1, true), m.lattice, 0, 30.07, 0));
  g.add(cyl(0.82, 0.9, 3.4, m.stone, 0, 29.6, 0, 16));
  g.add(cyl(0.98, 0.98, 0.3, m.gold, 0, 33.0, 0, 16));
  // spire + finial with crescent
  const spire = mesh(new THREE.ConeGeometry(1.0, 4.6, 32), m.dome, 0, 33.3 + 2.3, 0);
  g.add(spire);
  g.add(cyl(0.05, 0.07, 1.6, m.gold, 0, 37.6, 0, 8));
  g.add(mesh(new THREE.SphereGeometry(0.2, 16, 12), m.gold, 0, 38.1, 0));
  const c = mesh(new THREE.TorusGeometry(0.26, 0.05, 8, 24, Math.PI * 1.45), m.gold, 0, 39.1, 0);
  c.rotation.z = Math.PI * 0.27;
  g.add(c);
  g.scale.setScalar(scale);
  return g;
}

/** Small corner pinnacle (guldasta). */
function pinnacle(m: Mats, h = 2.4) {
  const g = new THREE.Group();
  g.add(cyl(0.45, 0.5, h, m.stone, 0, 0, 0, 8));
  g.add(mesh(new THREE.CylinderGeometry(0.47, 0.47, h * 0.4, 8, 1, true), m.lattice, 0, h * 0.45, 0));
  g.add(mesh(domeGeo(0.55, 0.7, 0.05, 16), m.dome, 0, h, 0));
  g.add(cyl(0.03, 0.04, 0.5, m.gold, 0, h + 0.7, 0, 6));
  return g;
}

/** Grand iwan portal: a deep pointed-arch frame, gold rope moulding, recess with door and screen. Faces +z; origin at front-centre ground. */
function iwan(m: Mats, w: number, h: number, archW: number, archH: number, depth: number, through = false) {
  const g = new THREE.Group();
  const frameD = 1.3;
  g.add(mesh(arcadeGeo(w, h, 1, archW, archH, frameD), m.stone, 0, 0, -frameD));
  const ring = mesh(archFrame(archW, archH, 0.3, 0.16), m.gold, 0, 0, 0.0);
  g.add(ring);
  for (const s of [-1, 1]) {
    const c = mesh(columnGeo(0.3, archH * 0.62), m.trim, s * (archW / 2 + 0.55), 0, 0.35);
    g.add(c);
  }
  g.add(mesh(archFrame(archW + 1.3, archH + 0.65, 0.18, 0.1), m.trim, 0, 0, 0.0));
  // glazed frieze band across the top
  const fz = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.9, 0.2), m.frieze);
  fz.position.set(0, h - 1.4, 0.1);
  g.add(fz);
  // recess side walls with stacked niches
  const sideD = depth - frameD;
  for (const s of [-1, 1]) {
    g.add(box(0.8, archH, sideD, m.stone, s * (archW / 2 + 0.4), 0, -frameD - sideD / 2));
  }
  if (!through) {
    g.add(box(archW, archH, 0.5, m.stone, 0, 0, -depth + 0.25));
    const door = mesh(archPanel(archW * 0.42, archH * 0.45), m.wood, 0, 0, -depth + 0.52);
    g.add(door);
    g.add(mesh(archFrame(archW * 0.42, archH * 0.45, 0.22, 0.15), m.gold, 0, 0, -depth + 0.5));
    const win = archWindow(m, archW * 0.5, archH * 0.32);
    win.position.set(0, archH * 0.55, -depth + 0.52);
    g.add(win);
    // muqarnas hint: stepped dentil courses under the arch crown
    for (let row = 0; row < 4; row++) {
      const n = 9 - row * 2;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * (archW / 10);
        g.add(box(archW / 12, 0.35, 0.5 + row * 0.35, m.trim, x, archH * 0.72 + row * 0.45, -depth + 0.5 + (0.5 + row * 0.35) / 2));
      }
    }
  }
  g.add(parapet(m, w, depth, h));
  for (const s of [-1, 1]) {
    const p = pinnacle(m);
    p.position.set(s * (w / 2 - 0.2), h + 0.6, -0.2);
    g.add(p);
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* A. Worship                                                          */
/* ------------------------------------------------------------------ */

function centralMosque(m: Mats) {
  const [x, z] = at('central-mosque');
  const g = group('central-mosque', x, 0, z);
  const base = 1.2;
  g.add(box(38.4, 0.4, 36.4, m.stoneWarm));
  g.add(box(37.2, 0.8, 35.2, m.stoneWarm));
  g.add(box(36, base, 34, m.stoneWarm));
  for (let i = 0; i < 3; i++) g.add(box(16 - i * 0.6, base - i * 0.4, 1.0, m.stoneWarm, 0, 0, 17.5 + (2 - i) * 0.9));
  // prayer hall block
  const H = 11;
  g.add(box(30, H, 28, m.stone, 0, base));
  const frieze = new THREE.Mesh(new THREE.BoxGeometry(30.3, 0.8, 28.3), m.frieze);
  frieze.position.set(0, base + H - 1.4, 0);
  g.add(frieze);
  g.add(parapet(m, 30, 28, base + H));
  // windows: two tiers on east, west and qibla (north) walls; flanking the iwan on the south
  const lower = (n: number) => windowRow(m, n, 4.2, 2.2, 4.6, base + 1.4, 0);
  const upper = (n: number) => windowRow(m, n, 4.2, 1.4, 2.4, base + 7.0, 0);
  for (const [rot, off] of [
    [Math.PI / 2, 15],
    [-Math.PI / 2, 15],
    [Math.PI, 14],
  ] as const) {
    for (const row of [lower(6), upper(6)]) {
      const holder = new THREE.Group();
      row.position.z = off + 0.02;
      holder.add(row);
      holder.rotation.y = rot;
      g.add(holder);
    }
  }
  for (const s of [-1, 1]) {
    for (const row of [windowRow(m, 2, 4.2, 2.2, 4.6, base + 1.4, 14.02), windowRow(m, 2, 4.2, 1.4, 2.4, base + 7, 14.02)]) {
      row.position.x = s * 11.2;
      g.add(row);
    }
  }
  // main dome on an octagonal base
  const roof = base + H;
  g.add(cyl(10.8, 11.2, 1.4, m.stone, 0, roof, 0, 8));
  g.add(cyl(11.0, 11.0, 0.25, m.trim, 0, roof + 1.4, 0, 8));
  const dome = domeAssembly(m, 9, { windows: 16, drumH: 4.2, domeH: 10.4, finial: 3.6 });
  dome.position.y = roof + 1.6;
  g.add(dome);
  // four corner domes
  for (const [cx, cz] of [
    [-10.6, -9.6],
    [10.6, -9.6],
    [-10.6, 9.6],
    [10.6, 9.6],
  ]) {
    const d = domeAssembly(m, 2.7, { windows: 6, drumH: 1.6, domeH: 3, finial: 1.2 });
    d.position.set(cx, roof + 0.2, cz);
    g.add(d);
  }
  // grand iwan on the courtyard (south) side
  const portal = iwan(m, 14, 17, 7.4, 13, 4.2);
  portal.position.set(0, base, 18.2);
  g.add(portal);
  // twin minarets
  for (const s of [-1, 1]) {
    const mi = minaret(m);
    mi.position.set(s * 19.5, 0, 15);
    g.add(mi);
  }
  return g;
}

function ablutionKiosk(m: Mats) {
  const g = new THREE.Group();
  const r = 2.5;
  const n = 8;
  g.add(cyl(r + 0.6, r + 0.7, 0.4, m.stoneWarm, 0, 0, 0, 8));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.PI / 8;
    g.add(box(0.5, 3.4, 0.5, m.stone, Math.sin(a) * r, 0.4, Math.cos(a) * r));
  }
  // arches between piers
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const w = 2 * r * Math.sin(Math.PI / n);
    const p = mesh(arcadeGeo(w + 0.5, 1.4, 1, w - 0.1, 1.35, 0.35), m.stone, Math.sin(a) * r * 0.93, 2.6, Math.cos(a) * r * 0.93);
    p.rotation.y = a;
    p.geometry.translate(0, -1.4 + 1.4, -0.175);
    g.add(p);
  }
  g.add(cyl(r + 0.35, r + 0.35, 0.5, m.trim, 0, 4.0, 0, 8));
  const d = domeAssembly(m, r * 0.95, { drumH: 0.5, domeH: r * 1.05, finial: 0.9 });
  d.position.y = 4.5;
  g.add(d);
  // central basin with a jet
  g.add(cyl(1.1, 1.2, 0.6, m.stone, 0, 0.4, 0, 16));
  g.add(cyl(0.95, 0.95, 0.05, m.water, 0, 0.98, 0, 16));
  g.add(cyl(0.05, 0.05, 0.9, m.water, 0, 1.0, 0, 8));
  return g;
}

function courtyard(m: Mats) {
  const [x, z] = at('courtyard');
  const g = group('courtyard', x, 0, z);
  g.add(box(36, 0.15, 24, m.marble, 0, 0, 0, 3));
  // domed arcades on east, west and the two halves of the south side
  for (const s of [-1, 1]) {
    const r = riwaq(m, 24, 5, 6, 7);
    r.rotation.y = (s * -Math.PI) / 2;
    r.position.set(s * 13, 0.15, 0);
    g.add(r);
    const rs = riwaq(m, 8, 5, 6, 3);
    rs.rotation.y = Math.PI;
    rs.position.set(s * 9, 0.15, 7);
    g.add(rs);
  }
  // long reflecting pool on the axis, with fountain jets
  g.add(box(6.4, 0.45, 17, m.stone, 0, 0, 0));
  const water = box(5.6, 0.42, 16.2, m.water, 0, 0.05, 0);
  water.name = 'pool-water';
  water.castShadow = false;
  g.add(water);
  for (const jz of [-5, 0, 5]) {
    g.add(cyl(0.45, 0.55, 0.35, m.stone, 0, 0.47, jz, 12));
    g.add(cyl(0.04, 0.06, 1.5, m.water, 0, 0.8, jz, 8));
  }
  for (const s of [-1, 1]) {
    const k = ablutionKiosk(m);
    k.position.set(s * 6.8, 0.15, 3.5);
    g.add(k);
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* F. Gateway                                                          */
/* ------------------------------------------------------------------ */

function gateway(m: Mats) {
  const [x, z] = at('visitor-centre');
  const g = group('visitor-centre', x, 0, z);
  const gate = iwan(m, 12, 15, 6.2, 11.2, 4.6, true);
  gate.position.z = 2.3;
  g.add(gate);
  // inner (courtyard-side) face of the gate
  const back = mesh(arcadeGeo(12, 15, 1, 6.2, 11.2, 0.3), m.stone, 0, 0, -2.6);
  g.add(back);
  g.add(mesh(archFrame(6.2, 11.2, 0.3, 0.16), m.gold, 0, 0, -2.62).rotateY(Math.PI));
  for (const s of [-1, 1]) {
    g.add(box(16, 8, 6, m.stone, s * 14, 0, 0));
    g.add(parapet(m, 16, 6, 8).translateX(s * 14));
    const arc = riwaq(m, 16, 3, 5.2, 5, { domes: false });
    arc.position.set(s * 14, 0, 6);
    g.add(arc);
    const back = windowRow(m, 4, 3.6, 1.6, 2.6, 2.4, -3.02);
    back.rotation.y = Math.PI;
    back.position.x = s * 14;
    g.add(back);
    for (const dx of [-4.5, 4.5]) {
      const d = domeAssembly(m, 1.9, { windows: 6, drumH: 1.1, domeH: 2.2, finial: 0.9 });
      d.position.set(s * 14 + dx, 8.6, 0);
      g.add(d);
    }
    const t = minaret(m, 0.5);
    t.position.set(s * 7.4, 0, 7.6);
    g.add(t);
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* B. Education                                                        */
/* ------------------------------------------------------------------ */

function academy(m: Mats) {
  const [x, z] = at('quran-hadith-academy');
  const g = group('quran-hadith-academy', x, 0, z);
  const H = 12.4;
  // wing A (along x) and wing B (along z)
  g.add(box(30, H, 10, m.stone, 0, 0, -8));
  g.add(box(10, H, 16, m.stone, 10, 0, 5));
  g.add(parapet(m, 30, 10, H).translateZ(-8));
  g.add(parapet(m, 10, 16, H).translateX(10).translateZ(5));
  // arcaded ground floor facing the garden court
  const ra = riwaq(m, 20, 3, 4.4, 6, { domes: false });
  ra.position.set(-5, 0, 0);
  g.add(ra);
  const rb = riwaq(m, 13, 3, 4.4, 4, { domes: false });
  rb.rotation.y = -Math.PI / 2;
  rb.position.set(2, 0, 6.5);
  g.add(rb);
  // screened classrooms above
  for (const y of [5.6, 9.0]) {
    g.add(windowRow(m, 5, 3.6, 1.7, 2.5, y, -2.98).translateX(-5));
    const nb = windowRow(m, 4, 3.6, 1.7, 2.5, y, 0);
    const hb = new THREE.Group();
    nb.position.z = 5.02;
    hb.add(nb);
    hb.rotation.y = -Math.PI / 2;
    hb.position.set(10, 0, 5);
    g.add(hb);
    const north = windowRow(m, 8, 3.6, 1.7, 2.5, y, 0);
    const hn = new THREE.Group();
    north.position.z = 5.02;
    hn.add(north);
    hn.rotation.y = Math.PI;
    hn.position.set(0, 0, -8);
    g.add(hn);
  }
  const d = domeAssembly(m, 3.2, { windows: 8, drumH: 1.8, domeH: 3.6, finial: 1.3 });
  d.position.set(10, H + 0.6, -8);
  g.add(d);
  // garden court with a small basin
  g.add(box(13, 0.12, 9.5, m.grass, -8, 0, 7.5, 6));
  g.add(cyl(1.4, 1.5, 0.5, m.stone, -8, 0, 7.5, 16));
  g.add(cyl(1.25, 1.25, 0.05, m.water, -8, 0.5, 7.5, 16));
  return g;
}

function maktab(m: Mats) {
  const [x, z] = at('childrens-maktab');
  const g = group('childrens-maktab', x, 0, z);
  g.add(box(22, 8.4, 12, m.stone));
  g.add(parapet(m, 22, 12, 8.4));
  const r = riwaq(m, 22, 3, 4, 7, { domes: false });
  r.position.z = 9;
  g.add(r);
  g.add(windowRow(m, 6, 3.4, 1.5, 2.2, 4.9, 6.02));
  const back = windowRow(m, 6, 3.4, 1.5, 2.2, 4.9, 6.02);
  const hb = new THREE.Group();
  hb.add(back);
  hb.rotation.y = Math.PI;
  g.add(hb);
  const d = domeAssembly(m, 2.4, { windows: 6, drumH: 1.3, domeH: 2.6, finial: 1 });
  d.position.y = 9;
  g.add(d);
  return g;
}

/* ------------------------------------------------------------------ */
/* C. Research & knowledge                                             */
/* ------------------------------------------------------------------ */

function library(m: Mats) {
  const [x, z] = at('library-research-centre');
  const g = group('library-research-centre', x, 0, z);
  g.add(cyl(11, 11.4, 1, m.stoneWarm, 0, 0, 0, 48));
  g.add(cyl(10, 10, 14, m.stone, 0, 1, 0, 64));
  g.add(cyl(10.04, 10.04, 10.4, m.glass, 0, 2.2, 0, 64, true));
  const lat = m.lattice.clone();
  lat.map = m.lattice.map!.clone();
  lat.map.repeat.set(22, 5);
  lat.map.needsUpdate = true;
  g.add(mesh(new THREE.CylinderGeometry(10.6, 10.6, 11, 64, 1, true), lat, 0, 7.5, 0));
  // vertical stone fins
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const f = box(0.35, 11.6, 1.2, m.stone, Math.sin(a) * 10.5, 1.4, Math.cos(a) * 10.5);
    f.rotation.y = a;
    g.add(f);
  }
  g.add(cyl(11.1, 11.1, 0.5, m.trim, 0, 15, 0, 64));
  const fr = mesh(new THREE.CylinderGeometry(10.9, 10.9, 0.7, 64, 1, true), m.frieze, 0, 14.4, 0);
  g.add(fr);
  g.add(cyl(10.6, 10.6, 0.6, m.stone, 0, 15.5, 0, 64));
  const d = domeAssembly(m, 4.4, { windows: 12, drumH: 2.6, domeH: 4.2, finial: 1.6 });
  d.position.y = 16.1;
  g.add(d);
  // entrance iwan facing the mosque (west)
  const p = iwan(m, 7, 10, 3.8, 7.6, 2.6);
  p.rotation.y = -Math.PI / 2;
  p.position.set(-11.2, 0, 0);
  g.add(p);
  // research annex
  g.add(box(9, 8.5, 13, m.stone, 14.5, 0, 4));
  g.add(parapet(m, 9, 13, 8.5).translateX(14.5).translateZ(4));
  const an = windowRow(m, 3, 3.4, 1.5, 2.4, 1.6, 0);
  const ha = new THREE.Group();
  an.position.z = 6.52;
  ha.add(an);
  ha.position.set(14.5, 0, 4);
  g.add(ha);
  const an2 = windowRow(m, 3, 3.4, 1.5, 2.4, 5.2, 0);
  an2.position.z = 6.52;
  ha.add(an2);
  return g;
}

function seminar(m: Mats) {
  const [x, z] = at('seminar-centre');
  const g = group('seminar-centre', x, 0, z);
  g.add(box(24, 10, 18, m.stone));
  g.add(parapet(m, 24, 18, 10));
  // tall glazed pointed-arch front facing west (towards the courtyard)
  const front = new THREE.Group();
  front.add(mesh(arcadeGeo(18, 9.2, 3, 4.6, 8, 1.0), m.stone, 0, 0, 0));
  for (let i = 0; i < 3; i++) {
    const px = -6 + i * 6;
    front.add(mesh(archPanel(4.6, 8), m.glass, px, 0, 0.3));
    front.add(mesh(archPanel(4.6, 8), m.lattice, px, 0, 0.5));
    front.add(mesh(archFrame(4.6, 8, 0.2, 0.12), m.gold, px, 0, 1.0));
  }
  front.rotation.y = -Math.PI / 2;
  front.position.set(-12, 0, 0);
  g.add(front);
  const row = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const d = domeAssembly(m, 2.2, { windows: 6, drumH: 1.2, domeH: 2.4, finial: 0.9 });
    d.position.set(0, 10.6, -6 + i * 6);
    row.add(d);
  }
  g.add(row);
  for (const s of [-1, 1]) g.add(windowRow(m, 5, 4, 1.6, 3, 3, 9.02).rotateY(s > 0 ? 0 : Math.PI));
  return g;
}

/* ------------------------------------------------------------------ */
/* D & E. Community and humanitarian (south row)                       */
/* ------------------------------------------------------------------ */

function pavilion(m: Mats, slug: string, w: number, d: number, h: number, opts: { floors?: number; dome?: boolean; extra?: (g: THREE.Group) => void } = {}) {
  const [x, z] = at(slug);
  const g = group(slug, x, 0, z);
  g.add(box(w, h, d, m.stone));
  g.add(parapet(m, w, d, h));
  // arcade facing north (towards the courtyard and path)
  const r = riwaq(m, w, 3, Math.min(5, h * 0.55), Math.round(w / 3.2), { domes: false });
  r.rotation.y = Math.PI;
  r.position.z = -d / 2 - 3;
  g.add(r);
  const floors = opts.floors ?? 1;
  if (floors > 1) {
    const up = windowRow(m, Math.round(w / 3.4), 3.4, 1.5, 2.2, h * 0.66, 0);
    const hu = new THREE.Group();
    up.position.z = d / 2 + 0.02;
    hu.add(up);
    hu.rotation.y = Math.PI;
    g.add(hu);
  }
  g.add(windowRow(m, Math.round(w / 3.4), 3.4, 1.6, h * (floors > 1 ? 0.28 : 0.45), 1.2, d / 2 + 0.02));
  if (opts.dome !== false) {
    const dm = domeAssembly(m, 2.4, { windows: 6, drumH: 1.3, domeH: 2.6, finial: 1 });
    dm.position.y = h + 0.6;
    g.add(dm);
  }
  opts.extra?.(g);
  return g;
}

/* ------------------------------------------------------------------ */
/* F. Gardens, plaza, site and landscape                               */
/* ------------------------------------------------------------------ */

function gardens(m: Mats) {
  const [x, z] = at('gardens');
  const g = group('gardens', x, 0, z);
  g.add(box(64, 0.1, 20, m.paving, 0, 0, 0, 4));
  // four parterres with clipped hedge borders
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const px = sx * 16.5;
      const pz = sz * 5;
      g.add(box(27, 0.18, 7.4, m.grass, px, 0, pz, 6));
      for (const dz of [-3.8, 3.8]) g.add(box(27.4, 0.7, 0.45, m.hedge, px, 0, pz + dz));
      for (const dx of [-13.6, 13.6]) g.add(box(0.45, 0.7, 7.4, m.hedge, px + dx, 0, pz));
    }
  // cross water channels (chahar bagh) with stone kerbs
  for (const [w, d] of [
    [62, 1.4],
    [1.4, 19],
  ]) {
    g.add(box(w + 0.8, 0.35, d + 0.8, m.stone, 0, 0, 0));
    const ch = box(w, 0.33, d, m.water, 0, 0.04, 0);
    ch.castShadow = false;
    g.add(ch);
  }
  // central octagonal fountain
  g.add(cyl(3.2, 3.4, 0.6, m.stone, 0, 0, 0, 8));
  g.add(cyl(2.9, 2.9, 0.06, m.water, 0, 0.58, 0, 8));
  g.add(cyl(0.9, 1.1, 1.1, m.stone, 0, 0.6, 0, 8));
  g.add(cyl(0.06, 0.08, 1.8, m.water, 0, 1.7, 0, 8));
  return g;
}

function plaza(m: Mats) {
  const [x, z] = at('entrance-plaza');
  const g = group('entrance-plaza', x, 0, z);
  g.add(box(34, 0.12, 24, m.paving, 0, 0, 0, 4));
  // eight-pointed star medallion
  for (const r of [0, Math.PI / 4]) {
    const s = box(8.5, 0.05, 8.5, m.marble, 0, 0.12, 0, 3);
    s.rotation.y = r;
    g.add(s);
  }
  g.add(cyl(2.4, 2.4, 0.06, m.gold, 0, 0.13, 0, 32));
  g.add(cyl(1.6, 1.8, 0.5, m.stone, 0, 0.17, 0, 8));
  g.add(cyl(1.4, 1.4, 0.05, m.water, 0, 0.67, 0, 8));
  // stone benches
  for (const s of [-1, 1]) for (const bz of [-6, 6]) g.add(box(4, 0.5, 0.8, m.stone, s * 11, 0.12, bz));
  return g;
}

function site(m: Mats) {
  const g = group('site');
  const ground = mesh(boxUV(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), 6), m.ground);
  ground.castShadow = false;
  g.add(ground);
  const lawn = box(152, 0.05, 132, m.grass, 0, 0, 3, 6);
  lawn.castShadow = false;
  g.add(lawn);
  // step-free paths
  for (const [w, d, px, pz] of [
    [7, 30, 0, 50],
    [124, 3.2, 0, -1.6],
    [124, 3.2, 0, 30.5],
    [3.2, 72, -27, 6],
    [3.2, 72, 27, 6],
  ]) {
    const p = box(w, 0.08, d, m.paving, px, 0.02, pz, 4);
    p.castShadow = false;
    g.add(p);
  }
  // low boundary wall with an opening on the main axis
  const H = 2.2;
  for (const [w, d, px, pz] of [
    [152, 0.6, 0, -62],
    [0.6, 130, -76, 3],
    [0.6, 130, 76, 3],
    [68, 0.6, -42, 68],
    [68, 0.6, 42, 68],
  ]) {
    g.add(box(w, H, d, m.stoneWarm, px, 0, pz));
    g.add(box(w + 0.3, 0.2, d + 0.3, m.trim, px, H, pz, 2));
  }
  for (const s of [-1, 1]) {
    g.add(box(1.6, 4.2, 1.6, m.stone, s * 8.8, 0, 68));
    const p = pinnacle(m, 2);
    p.position.set(s * 8.8, 4.2, 68);
    g.add(p);
  }
  return g;
}

/** Palms, cypress and shade trees, plus lamp posts — instanced. */
function landscape(m: Mats) {
  const g = group('landscape');
  const palms: [number, number, number][] = [];
  const cypress: [number, number][] = [];
  const shade: [number, number, number][] = [];
  const lamps: [number, number][] = [];
  // palm avenue on the main axis and around the plaza
  for (let z = 38; z <= 64; z += 5) palms.push([-6, z, 0.3], [6, z, 2.1]);
  for (const [px, pz] of [
    [-15, 46],
    [15, 46],
    [-15, 60],
    [15, 60],
  ])
    palms.push([px, pz, px]);
  // palms in the chahar bagh parterres
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const dx of [-8, 0, 8]) palms.push([sx * 16.5 + dx, -48 + sz * 5, dx + sz]);
  // cypress lining the garden channel and flanking buildings
  for (let x = -28; x <= 28; x += 4) if (Math.abs(x) > 4) cypress.push([x, -50.6], [x, -45.4]);
  for (const s of [-1, 1]) cypress.push([s * 22, -34], [s * 22, -5], [s * 36, 33.5], [s * 31, 33.5], [s * 64, 33.5], [s * 64, -5]);
  // shade trees along the boundary
  for (let x = -70; x <= 70; x += 7) {
    shade.push([x, -58, x]);
    if (Math.abs(x) > 12) shade.push([x, 64, x + 1]);
  }
  for (let zz = -51; zz <= 60; zz += 7) shade.push([-71, zz, zz], [71, zz, zz + 3]);
  for (const [sx, sz] of [
    [-28, -32],
    [28, -32],
    [-60, -6],
    [60, -6],
    [-62, 22],
    [62, 22],
    [-36, 34],
    [36, 34],
  ])
    shade.push([sx, sz, sx + sz]);
  // lamps along paths
  for (let z = 36; z <= 64; z += 7) lamps.push([-3.8, z], [3.8, z]);
  for (let x = -60; x <= 60; x += 10) if (Math.abs(x) > 20) lamps.push([x, -3.5], [x, 28.6]);

  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const place = (geo: THREE.BufferGeometry, mat: THREE.Material, list: [number, number, number][], name: string, scale: (k: number) => number, yOff = 0) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    im.name = name;
    im.castShadow = true;
    im.receiveShadow = true;
    list.forEach(([x, z, k], i) => {
      e.set(0, (k * 1.7) % (Math.PI * 2), 0);
      q.setFromEuler(e);
      const s = scale(k);
      im.setMatrixAt(i, mtx.compose(v.set(x, yOff, z), q, sc.set(s, s, s)));
    });
    g.add(im);
    return im;
  };
  const { trunk, crown } = palmGeometries();
  const vary = (k: number) => 0.9 + ((Math.abs(Math.sin(k * 12.9898)) * 43758.5453) % 1) * 0.25;
  place(trunk, m.trunk, palms, 'palm-trunks', vary);
  place(crown, m.palmLeaf, palms, 'palm-fronds', vary);
  place(cypressGeometry(), m.hedge, cypress.map(([x, z]) => [x, z, x * z] as [number, number, number]), 'cypress', (k) => 0.85 + (Math.abs(k) % 5) * 0.05);
  void shade; // shade trees now come from life.ts (layered crowns)
  const pole = new THREE.CylinderGeometry(0.07, 0.1, 4, 8).translate(0, 2, 0);
  const head = new THREE.SphereGeometry(0.3, 12, 10).translate(0, 4.2, 0);
  place(pole, m.dark, lamps.map(([x, z]) => [x, z, 0] as [number, number, number]), 'lamp-posts', () => 1);
  place(head, m.lamp, lamps.map(([x, z]) => [x, z, 0] as [number, number, number]), 'lamps', () => 1);
  return g;
}

/* ------------------------------------------------------------------ */
/* Assemble                                                            */
/* ------------------------------------------------------------------ */

export function buildComplex(m: Mats) {
  const root = new THREE.Group();
  root.name = 'sabeel-mosque-complex';
  root.add(site(m));
  root.add(landscape(m));
  root.add(planting(m));
  root.add(people(m));
  root.add(centralMosque(m));
  root.add(courtyard(m));
  root.add(gateway(m));
  root.add(academy(m));
  root.add(maktab(m));
  root.add(library(m));
  root.add(seminar(m));
  root.add(pavilion(m, 'leadership-centre', 22, 14, 5, {
    dome: false,
    extra: (g) => {
      g.add(box(15, 4.6, 9, m.stone, -1, 5.6, 1));
      g.add(parapet(m, 15, 9, 10.2).translateX(-1).translateZ(1));
      g.add(box(4.5, 0.6, 3.5, m.hedge, 6.5, 5.6, 4.5));
      const d = domeAssembly(m, 2, { windows: 6, drumH: 1.1, domeH: 2.2, finial: 0.8 });
      d.position.set(-1, 10.8, 1);
      g.add(d);
    },
  }));
  root.add(pavilion(m, 'community-centre', 22, 14, 7.5, {
    extra: (g) => {
      for (let i = 0; i < 12; i++) g.add(box(0.22, 0.22, 5, m.wood, -10 + i * 1.82, 3.8, 9.5));
      for (const s of [-1, 1]) g.add(box(0.4, 3.8, 0.4, m.stone, s * 10, 0, 11.8));
      g.add(box(20.6, 0.3, 0.4, m.stone, 0, 3.8, 11.8));
    },
  }));
  root.add(pavilion(m, 'humanitarian-centre', 22, 14, 8.5, { floors: 2 }));
  root.add(pavilion(m, 'welfare-hub', 20, 12, 6.5, {
    dome: false,
    extra: (g) => {
      g.add(box(17, 0.35, 6, m.wood, 0, 4.4, 9));
      for (const s of [-1, 1]) g.add(box(0.35, 4.4, 0.35, m.dark, s * 8, 0, 11.6));
    },
  }));
  root.add(plaza(m));
  root.add(gardens(m));
  return root;
}
