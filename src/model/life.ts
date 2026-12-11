import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Mats } from './materials';

/**
 * Living detail: layered trees, shrubs, flowerbeds, people for scale, and the
 * surrounding neighbourhood (viewer only; excluded from the GLB export).
 */

let s = 1234;
const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

type P = { x: number; z: number; y?: number; rot?: number; sx?: number; sy?: number; sz?: number; color?: string };

function instanced(name: string, geo: THREE.BufferGeometry, mat: THREE.Material, list: P[], shadow = true) {
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  im.name = name;
  im.castShadow = shadow;
  im.receiveShadow = true;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  const e = new THREE.Euler();
  list.forEach((p, i) => {
    q.setFromEuler(e.set(0, p.rot ?? 0, 0));
    m.compose(new THREE.Vector3(p.x, p.y ?? 0, p.z), q, new THREE.Vector3(p.sx ?? 1, p.sy ?? p.sx ?? 1, p.sz ?? p.sx ?? 1));
    im.setMatrixAt(i, m);
    if (p.color) im.setColorAt(i, c.set(p.color));
  });
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  return im;
}

/** A crown made of several overlapping, jittered blobs, so trees read as foliage masses. */
export function crownGeometry(seed = 1) {
  s = 999 + seed * 77;
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const r = 1.2 + rnd() * 0.9;
    const g = new THREE.IcosahedronGeometry(r, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const f = 1 + (rnd() - 0.5) * 0.28;
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.85, p.getZ(i) * f);
    }
    const a = (k / 6) * Math.PI * 2;
    const d = k === 0 ? 0 : 1.3 + rnd() * 0.5;
    g.translate(Math.cos(a) * d, (k === 0 ? 1.0 : 0) + rnd() * 0.9, Math.sin(a) * d);
    parts.push(g.toNonIndexed());
  }
  const merged = mergeGeometries(parts)!;
  merged.computeVertexNormals();
  return merged.translate(0, 4.4, 0);
}

const GREENS = ['#4e7d43', '#5b8a4a', '#466f3d', '#6a9150', '#3f683a', '#71964f', '#577f45'];
const FLOWERS = ['#c8456a', '#e9e2d0', '#d9a441', '#8e5aa8', '#e07b39', '#f2c4ce'];
const CLOTH = ['#f4f2ec', '#f4f2ec', '#ece6d8', '#1f2326', '#2b3440', '#6b5e4f', '#d8cfbd', '#3d5a4c', '#8a8f94'];
const SKIN = ['#8d5a3b', '#a8714a', '#c68b5e', '#6e4630', '#f4f2ec', '#1f2326'];

/** Shade trees (multi-blob crowns with colour variation), shrubs and flowerbeds. */
export function planting(m: Mats) {
  const g = new THREE.Group();
  g.name = 'planting';
  s = 4242;
  // shade trees along the boundary and between buildings
  const trees: P[] = [];
  for (let x = -70; x <= 70; x += 7) {
    trees.push({ x, z: -58 });
    if (Math.abs(x) > 12) trees.push({ x, z: 64 });
  }
  for (let z = -51; z <= 60; z += 7) trees.push({ x: -71, z }, { x: 71, z });
  for (const [x, z] of [
    [-28, -32],
    [28, -32],
    [-60, -6],
    [60, -6],
    [-62, 22],
    [62, 22],
    [-36, 34],
    [36, 34],
    [-64, 58],
    [64, 58],
  ])
    trees.push({ x, z });
  const tl = trees.map((t) => ({ ...t, rot: rnd() * 6.28, sx: 0.85 + rnd() * 0.35, color: pick(GREENS) }));
  const crowns = [crownGeometry(1), crownGeometry(2)];
  g.add(instanced('tree-crowns-a', crowns[0], m.foliageVar, tl.filter((_, i) => i % 2 === 0)));
  g.add(instanced('tree-crowns-b', crowns[1], m.foliageVar, tl.filter((_, i) => i % 2 === 1)));
  g.add(instanced('tree-trunks', new THREE.CylinderGeometry(0.18, 0.3, 4.2, 7).translate(0, 2.1, 0), m.trunk, tl));

  // shrubs hugging building bases (rectangles: x0, x1, z0, z1)
  const rects: [number, number, number, number][] = [
    [-60, -28, -32, -4],
    [-56, -32, 7, 22],
    [31, 57, 4, 24],
    [-62, -38, 36, 52],
    [-36, -12, 38, 54],
    [12, 36, 38, 54],
    [39, 61, 37, 51],
    [52, 60, -14, 12],
  ];
  const shrubs: P[] = [];
  for (const [x0, x1, z0, z1] of rects) {
    const edge = (ax: number, az: number, bx: number, bz: number) => {
      const len = Math.hypot(bx - ax, bz - az);
      for (let t = 0; t < len; t += 2.1) {
        if (rnd() < 0.15) continue;
        shrubs.push({ x: ax + ((bx - ax) * t) / len + (rnd() - 0.5) * 0.4, z: az + ((bz - az) * t) / len + (rnd() - 0.5) * 0.4, rot: rnd() * 6, sx: 0.7 + rnd() * 0.5, sy: 0.6 + rnd() * 0.4, color: pick(GREENS) });
      }
    };
    edge(x0, z0, x1, z0);
    edge(x1, z0, x1, z1);
    edge(x1, z1, x0, z1);
    edge(x0, z1, x0, z0);
  }
  // hedges of shrubs along the mosque plinth (east, west, north)
  for (let z = -34; z <= -2; z += 2) shrubs.push({ x: -20.2, z, sx: 0.8, color: pick(GREENS) }, { x: 20.2, z, sx: 0.8, color: pick(GREENS) });
  for (let x = -18; x <= 18; x += 2) shrubs.push({ x, z: -36.6, sx: 0.8, color: pick(GREENS) });
  const shrubGeo = new THREE.IcosahedronGeometry(0.75, 1).scale(1, 0.8, 1).translate(0, 0.5, 0);
  g.add(instanced('shrubs', shrubGeo, m.foliageVar, shrubs));

  // flowerbeds in the chahar bagh parterres and around the plaza
  const flowers: P[] = [];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const cx = sx * 16.5;
      const cz = -48 + sz * 5;
      for (let i = 0; i < 90; i++) {
        const fx = cx + (rnd() - 0.5) * 24;
        const fz = cz + (rnd() > 0.5 ? 1 : -1) * (2.2 + rnd() * 0.9);
        flowers.push({ x: fx, z: fz, y: 0.18, sx: 0.5 + rnd() * 0.4, color: pick(FLOWERS) });
      }
    }
  for (const sx of [-1, 1])
    for (let z = 44; z <= 64; z += 0.9) for (const dx of [0, 0.8]) flowers.push({ x: sx * (16.2 + dx), z, y: 0.12, sx: 0.55, color: pick(FLOWERS) });
  const flowerGeo = new THREE.IcosahedronGeometry(0.32, 0).scale(1, 0.7, 1).translate(0, 0.22, 0);
  g.add(instanced('flowers', flowerGeo, m.flower, flowers, false));
  return g;
}

/** Figures for human scale: worshippers, families, students and visitors. */
export function people(m: Mats) {
  const g = new THREE.Group();
  g.name = 'people';
  s = 777;
  const pts: P[] = [];
  const scatter = (n: number, x0: number, x1: number, z0: number, z1: number, avoid?: (x: number, z: number) => boolean) => {
    let k = 0;
    while (k < n) {
      const x = x0 + rnd() * (x1 - x0);
      const z = z0 + rnd() * (z1 - z0);
      if (avoid?.(x, z)) continue;
      // sometimes a small group of two or three
      const grp = rnd() < 0.35 ? 2 + Math.floor(rnd() * 2) : 1;
      for (let j = 0; j < grp && k < n; j++, k++) pts.push({ x: x + j * 0.65, z: z + (rnd() - 0.5) * 0.6, rot: rnd() * 6.28, sx: 0.92 + rnd() * 0.14 });
    }
  };
  scatter(34, -11, 11, 0, 20, (x, z) => (Math.abs(x) < 3.6 && z < 19) || (Math.abs(Math.abs(x) - 6.8) < 3.4 && Math.abs(z - 13.5) < 3.4));
  scatter(28, -15, 15, 43, 65, (x, z) => Math.hypot(x, z - 54) < 3);
  scatter(10, -3, 3, 23, 30);
  scatter(14, -60, 60, -3, -0.2, (x) => Math.abs(x) < 20);
  scatter(10, -28, 28, -44, -42);
  scatter(8, -60, 60, 29.2, 31.8, (x) => Math.abs(x) < 9);
  const body = new THREE.CapsuleGeometry(0.21, 1.02, 4, 10).scale(1, 1, 0.75).translate(0, 0.74, 0);
  const head = new THREE.SphereGeometry(0.115, 12, 10).translate(0, 1.6, 0);
  g.add(instanced('people-bodies', body, m.cloth, pts.map((p) => ({ ...p, color: pick(CLOTH) }))));
  g.add(instanced('people-heads', head, m.cloth, pts.map((p) => ({ ...p, color: pick(SKIN) }))));
  return g;
}

/** The surrounding neighbourhood: ring road, street trees and low urban blocks fading into haze. */
export function context(m: Mats) {
  const g = new THREE.Group();
  g.name = 'context';
  s = 31337;
  const flat = (w: number, d: number, x: number, z: number, mat: THREE.Material, y = 0.03) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), mat);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    g.add(mesh);
  };
  // ring road with sidewalks
  flat(200, 14, 0, -73, m.asphalt);
  flat(200, 14, 0, 79, m.asphalt);
  flat(14, 166, -87, 3, m.asphalt);
  flat(14, 166, 87, 3, m.asphalt);
  for (const [w, d, x, z] of [
    [176, 3, 0, -64.5],
    [176, 3, 0, 70.5],
    [3, 138, -78.5, 3],
    [3, 138, 78.5, 3],
  ])
    flat(w, d, x, z, m.kerb, 0.08);
  // street grid beyond
  for (let k = -5; k <= 5; k++) {
    flat(1100, 9, 0, k * 90 + 3, m.asphalt, 0.02);
    flat(9, 1100, k * 90, 3, m.asphalt, 0.02);
  }
  // urban blocks
  const lots: P[] = [];
  const PAL = ['#f1ece2', '#e8dcc6', '#ddd0ba', '#f4efe6', '#d3c8b4', '#e6d6bb', '#efe7da', '#c9bda6'];
  for (let x = -520; x <= 520; x += 18)
    for (let z = -520; z <= 520; z += 18) {
      if (x > -104 && x < 104 && z > -92 && z < 98) continue;
      if (Math.abs(((x % 90) + 90) % 90 - 0) < 9 || Math.abs(((z - 3) % 90 + 90) % 90) < 9) continue;
      if (rnd() < 0.12) continue;
      const near = Math.max(Math.abs(x), Math.abs(z)) < 160;
      const h = (near ? 5 : 6) + Math.floor(rnd() * (near ? 4 : 6)) * 3.2;
      lots.push({ x: x + (rnd() - 0.5) * 2, z: z + (rnd() - 0.5) * 2, sx: 11 + rnd() * 5, sy: h, sz: 11 + rnd() * 5, color: pick(PAL) });
    }
  const unit = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const blocks = instanced('blocks', unit, m.facade, lots, false);
  blocks.receiveShadow = false;
  g.add(blocks);
  const roofs = instanced('roofs', unit, m.roof, lots.map((l) => ({ ...l, y: l.sy!, sx: l.sx! + 0.4, sy: 0.5, sz: l.sz! + 0.4, color: rnd() < 0.12 ? '#bfa58a' : pick(['#d6cdbd', '#cfc6b5', '#ddd5c6']) })), false);
  g.add(roofs);
  // street trees along the ring road
  const st: P[] = [];
  for (let x = -96; x <= 96; x += 9) st.push({ x, z: -82, sx: 0.8 + rnd() * 0.2, color: pick(GREENS) }, { x, z: 88, sx: 0.8 + rnd() * 0.2, color: pick(GREENS) });
  for (let z = -78; z <= 84; z += 9) st.push({ x: -96, z, sx: 0.8, color: pick(GREENS) }, { x: 96, z, sx: 0.8, color: pick(GREENS) });
  g.add(instanced('street-trees', crownGeometry(3), m.foliageVar, st));
  g.add(instanced('street-trunks', new THREE.CylinderGeometry(0.16, 0.25, 4, 6).translate(0, 2, 0), m.trunk, st));
  g.traverse((o) => ((o as THREE.Mesh).castShadow = false));
  return g;
}
