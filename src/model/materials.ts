import * as THREE from 'three';
import { domePatternNormal, facadeTexture, friezeTexture, grassTexture, jointNormal, latticeTexture, marbleTexture, pavingTexture, stoneNormal, stoneTexture } from './textures';

/**
 * Shared materials. `setNight(f)` blends them from day (0) to night (1):
 * windows, lattice screens, lamps and uplights begin to glow.
 */

const tex = (t: THREE.Texture, rx = 1, ry = 1) => {
  t.repeat.set(rx, ry);
  return t;
};

export type Mats = ReturnType<typeof createMats>;

export function createMats(exportMode = false) {
  const stoneMap = stoneTexture();
  const stoneN = stoneNormal();
  const ns = (x: number) => new THREE.Vector2(x, x);
  const domeN = domePatternNormal();
  domeN.repeat.set(28, 7);
  const m = {
    stone: new THREE.MeshStandardMaterial({ name: 'Stone', map: stoneMap, normalMap: stoneN, normalScale: ns(0.55), color: '#ffffff', roughness: 0.8 }),
    stoneWarm: new THREE.MeshStandardMaterial({ name: 'StoneWarm', map: stoneTexture('#e6d6b8'), normalMap: stoneN, normalScale: ns(0.6), roughness: 0.82 }),
    trim: new THREE.MeshStandardMaterial({ name: 'Trim', color: '#f7f3ea', roughness: 0.55 }),
    dome: new THREE.MeshPhysicalMaterial({ name: 'PearlDome', color: '#f3f0e9', roughness: 0.32, metalness: 0.03, clearcoat: 0.5, clearcoatRoughness: 0.3, normalMap: domeN, normalScale: ns(0.35), sheen: 0.3, sheenColor: new THREE.Color('#fff4dc') }),
    gold: new THREE.MeshStandardMaterial({ name: 'Gold', color: '#d8b25f', roughness: 0.28, metalness: 1 }),
    glass: new THREE.MeshPhysicalMaterial({ name: 'Glass', color: '#24433f', roughness: 0.08, metalness: 0.2, clearcoat: 1, emissive: '#ffcf86', emissiveIntensity: 0 }),
    recess: new THREE.MeshStandardMaterial({ name: 'Recess', color: '#2c2a26', roughness: 0.9, emissive: '#ffb95e', emissiveIntensity: 0 }),
    wood: new THREE.MeshStandardMaterial({ name: 'Wood', color: '#6b4a2e', roughness: 0.55 }),
    lattice: new THREE.MeshStandardMaterial({
      name: 'Lattice',
      map: tex(latticeTexture(), 1, 1),
      color: '#efe2c4',
      transparent: true,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.5,
      emissive: '#ffcf86',
      emissiveIntensity: 0,
    }),
    frieze: new THREE.MeshStandardMaterial({ name: 'Frieze', map: tex(friezeTexture(), 8, 1), roughness: 0.35, metalness: 0.1 }),
    marble: new THREE.MeshStandardMaterial({ name: 'Marble', map: marbleTexture(), normalMap: jointNormal(2), normalScale: ns(0.5), roughness: 0.22 }),
    paving: new THREE.MeshStandardMaterial({ name: 'Paving', map: pavingTexture(), normalMap: jointNormal(4), normalScale: ns(0.35), roughness: 0.88 }),
    grass: new THREE.MeshStandardMaterial({ name: 'Lawn', map: grassTexture(), roughness: 1 }),
    hedge: new THREE.MeshStandardMaterial({ name: 'Hedge', color: '#3f6b3c', roughness: 0.95 }),
    leaf: new THREE.MeshStandardMaterial({ name: 'Foliage', color: '#4b7d45', roughness: 0.9, side: THREE.DoubleSide }),
    palmLeaf: new THREE.MeshStandardMaterial({ name: 'PalmLeaf', color: '#5c8a3f', roughness: 0.8, side: THREE.DoubleSide }),
    trunk: new THREE.MeshStandardMaterial({ name: 'Trunk', color: '#8a7052', roughness: 1 }),
    water: new THREE.MeshPhysicalMaterial({ name: 'Water', color: '#3f7f86', roughness: 0.04, metalness: 0.15, clearcoat: 1, transparent: !exportMode, opacity: 0.92 }),
    lamp: new THREE.MeshStandardMaterial({ name: 'Lamp', color: '#fff3d6', emissive: '#ffcc80', emissiveIntensity: 0.15 }),
    ground: new THREE.MeshStandardMaterial({ name: 'Ground', color: '#8fa978', roughness: 1 }),
    dark: new THREE.MeshStandardMaterial({ name: 'DarkMetal', color: '#2b2b28', roughness: 0.5, metalness: 0.6 }),
    // surroundings and people (instanced, coloured per instance)
    facade: new THREE.MeshStandardMaterial({ name: 'Facade', map: facadeTexture(), roughness: 0.85 }),
    roof: new THREE.MeshStandardMaterial({ name: 'Roof', color: '#b9ad97', roughness: 0.95 }),
    asphalt: new THREE.MeshStandardMaterial({ name: 'Asphalt', color: '#55575a', roughness: 0.95 }),
    kerb: new THREE.MeshStandardMaterial({ name: 'Sidewalk', color: '#c9c2b4', roughness: 0.9 }),
    cloth: new THREE.MeshStandardMaterial({ name: 'Cloth', color: '#ffffff', roughness: 0.9 }),
    flower: new THREE.MeshStandardMaterial({ name: 'Flowers', color: '#ffffff', roughness: 0.8 }),
    foliageVar: new THREE.MeshStandardMaterial({ name: 'FoliageVar', color: '#ffffff', roughness: 0.9 }),
  };
  return m;
}

const C = {
  glassDay: new THREE.Color('#24433f'),
  glassNight: new THREE.Color('#3a2a12'),
  stoneDay: new THREE.Color('#ffffff'),
  stoneNight: new THREE.Color('#d9cfc0'),
  waterDay: new THREE.Color('#3f7f86'),
  waterNight: new THREE.Color('#14303b'),
};

export function setNight(m: Mats, f: number) {
  m.glass.color.lerpColors(C.glassDay, C.glassNight, f);
  m.glass.emissiveIntensity = 0.9 * f;
  m.recess.emissiveIntensity = 0.9 * f;
  m.lattice.emissiveIntensity = 0.55 * f;
  m.lamp.emissiveIntensity = 0.15 + 2.2 * f;
  m.stone.color.lerpColors(C.stoneDay, C.stoneNight, f * 0.6);
  m.water.color.lerpColors(C.waterDay, C.waterNight, f);
}

/**
 * Box-projected UVs in metres: each vertex takes the two coordinates
 * perpendicular to its dominant normal axis, divided by `scale`.
 * Keeps stone coursing and paving at a true, consistent size everywhere.
 */
export function boxUV(geo: THREE.BufferGeometry, scale = 4) {
  const pos = geo.attributes.position;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const nor = geo.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(nor.getX(i));
    const ay = Math.abs(nor.getY(i));
    const az = Math.abs(nor.getZ(i));
    let u: number;
    let v: number;
    if (ay >= ax && ay >= az) {
      u = pos.getX(i);
      v = pos.getZ(i);
    } else if (ax >= az) {
      u = pos.getZ(i);
      v = pos.getY(i);
    } else {
      u = pos.getX(i);
      v = pos.getY(i);
    }
    uv[i * 2] = u / scale;
    uv[i * 2 + 1] = v / scale;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
