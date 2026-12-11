import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { boxUV, type Mats } from './materials';

/* ------------------------------------------------------------------ */
/* Basics                                                              */
/* ------------------------------------------------------------------ */

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, name?: string) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  if (name) m.name = name;
  return m;
}

/** Box whose bottom sits at y (not centred), with metre-scaled UVs. */
export function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, uvScale = 4) {
  const g = boxUV(new THREE.BoxGeometry(w, h, d), uvScale);
  return mesh(g, mat, x, y + h / 2, z);
}

export function cyl(rTop: number, rBot: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 32, open = false) {
  const g = boxUV(new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, open), 4);
  return mesh(g, mat, x, y + h / 2, z);
}

export function group(name?: string, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  if (name) g.name = name;
  g.position.set(x, y, z);
  return g;
}

/* ------------------------------------------------------------------ */
/* Pointed (two-centred) arches                                        */
/* ------------------------------------------------------------------ */

/** Pointed arch outline: span w, total height h, centred on x = 0, base at y = 0. */
export function archShape(w: number, h: number, sharp = 1.25): THREE.Shape {
  return archPath(new THREE.Shape(), w, h, sharp) as THREE.Shape;
}

function archPath(p: THREE.Path, w: number, h: number, sharp = 1.25, ox = 0, oy = 0) {
  const a = w / 2;
  const r = a * sharp * 2 * 0.5 + a * 0.25; // radius > a gives a pointed crown
  const rise = Math.sqrt(r * r - (r - a) * (r - a));
  const hs = Math.max(0.01, h - rise);
  const th = Math.acos((a - r) / r);
  p.moveTo(ox - a, oy);
  p.lineTo(ox - a, oy + hs);
  p.absarc(ox + r - a, oy + hs, r, Math.PI, th, true);
  p.absarc(ox + a - r, oy + hs, r, Math.PI - th, 0, true);
  p.lineTo(ox + a, oy);
  p.lineTo(ox - a, oy);
  return p;
}

/** Flat arch panel (glass, lattice, recess). */
export function archPanel(w: number, h: number) {
  return boxUV(new THREE.ShapeGeometry(archShape(w, h), 16), 2);
}

/** Moulded stone frame around an arch opening (an extruded arch ring). */
export function archFrame(w: number, h: number, border = 0.35, depth = 0.3) {
  const outer = archShape(w + border * 2, h + border);
  outer.holes.push(archPath(new THREE.Path(), w, h, 1.25, 0, 0) as THREE.Path);
  const g = new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: false, curveSegments: 16 });
  return boxUV(g, 2);
}

/**
 * A wall pierced by n pointed arches (an arcade), extruded to `depth`.
 * Spans x ∈ [-len/2, len/2], y ∈ [0, h], z ∈ [0, depth].
 */
export function arcadeGeo(len: number, h: number, n: number, archW: number, archH: number, depth = 0.8, sill = 0) {
  const s = new THREE.Shape();
  s.moveTo(-len / 2, 0);
  s.lineTo(len / 2, 0);
  s.lineTo(len / 2, h);
  s.lineTo(-len / 2, h);
  s.lineTo(-len / 2, 0);
  const pitch = len / n;
  for (let i = 0; i < n; i++) {
    const cx = -len / 2 + pitch * (i + 0.5);
    const hole = new THREE.Path();
    archPath(hole, archW, archH, 1.25, cx, sill);
    s.holes.push(hole);
  }
  return boxUV(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 14 }), 4);
}

/* ------------------------------------------------------------------ */
/* Domes                                                               */
/* ------------------------------------------------------------------ */

/** Slightly pointed, gently bulbous dome by lathe (base radius R, height H). */
export function domeGeo(R: number, H: number, bulge = 0.07, seg = 64) {
  const pts: THREE.Vector2[] = [];
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * (Math.PI / 2);
    const r = R * Math.cos(a) * (1 + bulge * Math.sin(a * 2));
    const y = H * Math.pow(Math.sin(a), 0.85);
    pts.push(new THREE.Vector2(Math.max(r, 0.001), y));
  }
  pts.push(new THREE.Vector2(0.001, H * 1.03));
  // keep the lathe's own UVs (around × up) so the carved pattern follows the dome
  return new THREE.LatheGeometry(pts, seg);
}

/** Dome on a drum with arched windows and a gold finial + crescent. */
export function domeAssembly(m: Mats, R: number, opts: { drumH?: number; windows?: number; domeH?: number; finial?: number } = {}) {
  const drumH = opts.drumH ?? R * 0.45;
  const domeH = opts.domeH ?? R * 1.15;
  const g = new THREE.Group();
  g.add(cyl(R * 1.04, R * 1.08, drumH, m.stone, 0, 0, 0, 48));
  const nW = opts.windows ?? 0;
  if (nW) {
    const wGeo = archPanel(R * 0.26, drumH * 0.62);
    for (let i = 0; i < nW; i++) {
      const a = (i / nW) * Math.PI * 2;
      const gl = mesh(wGeo, m.glass);
      gl.position.set(Math.sin(a) * R * 1.045, drumH * 0.18, Math.cos(a) * R * 1.045);
      gl.rotation.y = a;
      gl.castShadow = false;
      g.add(gl);
      const lt = mesh(wGeo, m.lattice);
      lt.position.copy(gl.position).multiplyScalar(1.012);
      lt.position.y = gl.position.y;
      lt.rotation.y = a;
      g.add(lt);
    }
  }
  // cornice ring + glazed frieze band
  g.add(cyl(R * 1.12, R * 1.12, R * 0.06, m.trim, 0, drumH, 0, 48));
  const frieze = mesh(new THREE.CylinderGeometry(R * 1.025, R * 1.025, R * 0.12, 64, 1, true), m.frieze, 0, drumH + R * 0.12, 0);
  g.add(frieze);
  // perforated band at the dome springing
  g.add(mesh(new THREE.CylinderGeometry(R * 1.01, R * 1.01, R * 0.16, 64, 1, true), m.lattice, 0, drumH + R * 0.3, 0));
  g.add(mesh(domeGeo(R, domeH), m.dome, 0, drumH + R * 0.06, 0));
  // finial
  const f = opts.finial ?? R * 0.35;
  const top = drumH + R * 0.06 + domeH * 1.03;
  g.add(cyl(R * 0.03, R * 0.05, f * 0.45, m.gold, 0, top, 0, 12));
  for (const [y, r] of [
    [0.5, 0.09],
    [0.72, 0.065],
  ] as const) {
    const s = mesh(new THREE.SphereGeometry(R * r, 16, 12), m.gold, 0, top + f * y, 0);
    g.add(s);
  }
  const cres = mesh(new THREE.TorusGeometry(R * 0.09, R * 0.018, 8, 24, Math.PI * 1.45), m.gold, 0, top + f * 0.98, 0);
  cres.rotation.z = Math.PI * 0.27;
  g.add(cres);
  return g;
}

/* ------------------------------------------------------------------ */
/* Windows, crenellations, cornices                                    */
/* ------------------------------------------------------------------ */

/** Arched window: dark glass, a jali screen and a moulded frame. Faces +z. */
export function archWindow(m: Mats, w: number, h: number) {
  const g = new THREE.Group();
  const p = archPanel(w, h);
  g.add(mesh(p, m.glass, 0, 0, 0.02));
  g.add(mesh(p, m.lattice, 0, 0, 0.09));
  g.add(mesh(archFrame(w, h, Math.min(0.35, w * 0.16), 0.25), m.trim, 0, 0, 0));
  g.add(box(w + Math.min(0.7, w * 0.32), 0.14, 0.42, m.trim, 0, -0.14, 0.12, 2));
  return g;
}

/** Column with base and capital (merged), standing at y = 0. */
export function columnGeo(r: number, h: number) {
  const parts = [
    new THREE.CylinderGeometry(r * 0.9, r, h - r * 2.2, 14).translate(0, r * 0.9 + (h - r * 2.2) / 2, 0),
    new THREE.BoxGeometry(r * 2.8, r * 0.9, r * 2.8).translate(0, r * 0.45, 0),
    new THREE.CylinderGeometry(r * 1.6, r * 0.95, r * 0.9, 14).translate(0, h - r * 1.3 + r * 0.45, 0),
    new THREE.BoxGeometry(r * 3, r * 0.45, r * 3).translate(0, h - r * 0.22, 0),
  ];
  return boxUV(mergeGeometries(parts.map((p) => p.toNonIndexed()))!, 2);
}

/** Hanging lantern: chain + brass cage + glowing glass (two merged geometries). */
export function lanternGeos(drop = 1.2) {
  const cage = mergeGeometries([
    new THREE.CylinderGeometry(0.015, 0.015, drop, 4).translate(0, -drop / 2, 0),
    new THREE.ConeGeometry(0.2, 0.22, 8).translate(0, -drop - 0.06, 0),
    new THREE.CylinderGeometry(0.16, 0.12, 0.08, 8).translate(0, -drop - 0.58, 0),
  ].map((p) => p.toNonIndexed()))!;
  const glass = new THREE.CylinderGeometry(0.16, 0.13, 0.38, 8).translate(0, -drop - 0.36, 0);
  return { cage, glass };
}

/** A row of arched windows along x, faces +z, at height y. */
export function windowRow(m: Mats, n: number, pitch: number, w: number, h: number, y: number, z: number) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const win = archWindow(m, w, h);
    win.position.set((i - (n - 1) / 2) * pitch, y, z);
    g.add(win);
  }
  return g;
}

/** Stepped "kangura" merlon profile, extruded. */
let merlonGeo: THREE.BufferGeometry | null = null;
function merlon() {
  if (merlonGeo) return merlonGeo;
  const s = new THREE.Shape();
  const w = 0.5;
  s.moveTo(-w, 0);
  s.lineTo(-w, 0.3);
  s.lineTo(-w * 0.6, 0.3);
  s.lineTo(-w * 0.6, 0.6);
  s.lineTo(-w * 0.25, 0.6);
  s.lineTo(0, 0.95);
  s.lineTo(w * 0.25, 0.6);
  s.lineTo(w * 0.6, 0.6);
  s.lineTo(w * 0.6, 0.3);
  s.lineTo(w, 0.3);
  s.lineTo(w, 0);
  s.lineTo(-w, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false });
  g.translate(0, 0, -0.11);
  merlonGeo = boxUV(g, 2);
  return merlonGeo;
}

/** Crenellated parapet with a moulded cornice around a w×d rectangle at height y. */
export function parapet(m: Mats, w: number, d: number, y: number, pitch = 1.15) {
  const g = new THREE.Group();
  // cornice
  g.add(box(w + 0.5, 0.35, d + 0.5, m.trim, 0, y, 0, 2));
  g.add(box(w + 0.25, 0.25, d + 0.25, m.stone, 0, y + 0.35, 0, 2));
  const geos: THREE.BufferGeometry[] = [];
  const add = (x: number, z: number, rotY: number) => {
    const gg = merlon().clone();
    gg.rotateY(rotY);
    gg.translate(x, y + 0.6, z);
    geos.push(gg);
  };
  const nx = Math.max(2, Math.round(w / pitch));
  const nz = Math.max(2, Math.round(d / pitch));
  for (let i = 0; i <= nx; i++) {
    const x = -w / 2 + (w * i) / nx;
    add(x, d / 2, 0);
    add(x, -d / 2, 0);
  }
  for (let i = 1; i < nz; i++) {
    const z = -d / 2 + (d * i) / nz;
    add(w / 2, z, Math.PI / 2);
    add(-w / 2, z, Math.PI / 2);
  }
  g.add(mesh(mergeGeometries(geos)!, m.stone));
  return g;
}

/** A row of small domes (Ottoman-style portico roof), along x. */
export function domeRow(m: Mats, n: number, pitch: number, r: number, y: number) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const d = mesh(domeGeo(r, r * 0.9, 0.02, 32), m.dome, (i - (n - 1) / 2) * pitch, y, 0);
    g.add(d);
    g.add(cyl(r * 1.05, r * 1.1, r * 0.25, m.stone, (i - (n - 1) / 2) * pitch, y - r * 0.25, 0, 24));
  }
  return g;
}

/**
 * Riwaq / portico: an arcade on the front (+z), solid back wall, a roof with a
 * row of small domes. Length along x, depth along z. Origin at front-centre floor.
 */
export function riwaq(m: Mats, len: number, depth: number, h: number, n: number, opts: { domes?: boolean; floor?: THREE.Material } = {}) {
  const g = new THREE.Group();
  const pitch = len / n;
  const front = mesh(arcadeGeo(len, h, n, pitch * 0.66, h * 0.8, 0.7), m.stone, 0, 0, -0.7);
  g.add(front);
  // engaged columns on each pier, up to the springing of the arches
  const a = (pitch * 0.66) / 2;
  const spring = Math.max(1.2, h * 0.8 - Math.SQRT2 * a);
  const cols: THREE.BufferGeometry[] = [];
  const cagesG: THREE.BufferGeometry[] = [];
  const glassG: THREE.BufferGeometry[] = [];
  const { cage, glass } = lanternGeos(Math.min(1.4, h * 0.22));
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + pitch * i;
    for (const s of i === 0 ? [1] : i === n ? [-1] : [-1, 1]) cols.push(columnGeo(0.17, spring).translate(x + s * (pitch * 0.17 - 0.2), 0, 0.08));
    if (i < n) {
      cagesG.push(cage.clone().translate(x + pitch / 2, h, -depth * 0.45));
      glassG.push(glass.clone().translate(x + pitch / 2, h, -depth * 0.45));
    }
  }
  g.add(mesh(mergeGeometries(cols)!, m.trim));
  g.add(mesh(mergeGeometries(cagesG)!, m.gold));
  const gl = mesh(mergeGeometries(glassG)!, m.lamp);
  gl.castShadow = false;
  g.add(gl);
  g.add(box(len, h, 0.6, m.stone, 0, 0, -depth + 0.3));
  // blind niches on the back wall
  const niche = archPanel(pitch * 0.5, h * 0.65);
  for (let i = 0; i < n; i++) {
    const p = mesh(niche, m.stoneWarm, -len / 2 + pitch * (i + 0.5), 0.4, -depth + 0.62);
    p.castShadow = false;
    g.add(p);
  }
  g.add(box(len, 0.08, depth, opts.floor ?? m.marble, 0, 0, -depth / 2, 3));
  g.add(box(len + 0.3, 0.5, depth + 0.3, m.stone, 0, h, -depth / 2));
  g.add(box(len + 0.5, 0.2, depth + 0.5, m.trim, 0, h + 0.5, -depth / 2, 2));
  if (opts.domes !== false) {
    const row = domeRow(m, n, pitch, Math.min(pitch, depth) * 0.36, h + 0.95);
    row.position.z = -depth / 2;
    g.add(row);
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* Vegetation geometry (used with instancing)                          */
/* ------------------------------------------------------------------ */

export function palmGeometries() {
  // gently curved trunk
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.15, 3, 0), new THREE.Vector3(0.45, 6, 0), new THREE.Vector3(0.7, 8.2, 0)]);
  const trunk = new THREE.TubeGeometry(curve, 16, 0.24, 8, false);
  // fronds
  const fronds: THREE.BufferGeometry[] = [];
  const n = 11;
  for (let i = 0; i < n; i++) {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(1.6, 0.55, 3.6, 0);
    s.quadraticCurveTo(1.6, -0.55, 0, 0);
    const g = new THREE.ShapeGeometry(s, 12);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k);
      p.setZ(k, -0.12 * x * x + 0.35 * x); // arching droop
    }
    g.rotateX(-Math.PI / 2);
    g.rotateZ(-0.15 - (i % 3) * 0.18);
    g.rotateY((i / n) * Math.PI * 2);
    g.translate(0.7, 8.2, 0);
    g.computeVertexNormals();
    fronds.push(g);
  }
  return { trunk, crown: mergeGeometries(fronds)! };
}

export function roundTreeGeometry() {
  const g = new THREE.IcosahedronGeometry(2.2, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i));
    const n = 1 + 0.12 * Math.sin(v.x * 3.1) * Math.cos(v.z * 2.7) + 0.08 * Math.sin(v.y * 4.3);
    v.multiplyScalar(n);
    p.setXYZ(i, v.x, v.y * 0.92, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export function cypressGeometry() {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    pts.push(new THREE.Vector2(Math.max(0.01, 0.95 * Math.sin(Math.PI * Math.pow(t, 0.75)) * (1 - t * 0.35)), t * 8));
  }
  return new THREE.LatheGeometry(pts, 12);
}

/** Replace every InstancedMesh under root with an ordinary merged mesh (for GLB export). */
export function deinstance(root: THREE.Object3D) {
  const list: THREE.InstancedMesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.InstancedMesh).isInstancedMesh) list.push(o as THREE.InstancedMesh);
  });
  for (const im of list) {
    const geos: THREE.BufferGeometry[] = [];
    const mtx = new THREE.Matrix4();
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, mtx);
      geos.push(im.geometry.clone().applyMatrix4(mtx));
    }
    const merged = new THREE.Mesh(mergeGeometries(geos)!, im.material);
    merged.name = im.name;
    merged.position.copy(im.position);
    merged.rotation.copy(im.rotation);
    merged.scale.copy(im.scale);
    im.parent!.add(merged);
    im.parent!.remove(im);
  }
}
