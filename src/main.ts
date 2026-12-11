import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutlinePass } from 'three/examples/jsm/postprocessing/OutlinePass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { BUILDINGS, ZONES, type Info } from './data';
import { createMats, setNight } from './model/materials';
import { buildComplex } from './model/complex';
import { deinstance } from './model/kit';

const params = new URLSearchParams(location.search);
const EXPORT = params.has('export');
const RENDER = params.has('render');
const lowEnd = window.innerWidth < 760 || (navigator.hardwareConcurrency || 8) <= 4;
const quality = (params.get('quality') as 'high' | 'low') || (lowEnd ? 'low' : 'high');
if (RENDER) document.body.classList.add('render');

/* ------------------------------------------------------------------ */
/* Renderer, scene, camera                                             */
/* ------------------------------------------------------------------ */

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: RENDER });
renderer.setPixelRatio(RENDER ? 1 : Math.min(window.devicePixelRatio, quality === 'high' ? 1.75 : 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.5, 9000);
camera.position.set(120, 85, 150);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const mats = createMats(EXPORT);
const complex = buildComplex(mats);
scene.add(complex);

/* ------------------------------------------------------------------ */
/* GLB export mode (used by scripts/export-glb.mjs)                    */
/* ------------------------------------------------------------------ */

if (EXPORT) {
  deinstance(complex);
  for (const b of BUILDINGS) {
    const o = complex.getObjectByName(b.slug);
    if (o) o.userData = { name: b.name, nameBn: b.nameBn, zone: ZONES[b.zone].name, description: b.text, conceptual: true };
  }
  complex.userData = { title: 'Sabeel Foundation Mosque Complex', note: 'Conceptual design — not a final approved architectural plan', units: 'metres' };
  new GLTFExporter()
    .parseAsync(complex, { binary: true, maxTextureSize: 1024 })
    .then((buf) => {
      const bytes = new Uint8Array(buf as ArrayBuffer);
      let s = '';
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      (window as unknown as { __glb: string }).__glb = btoa(s);
    })
    .catch((e) => ((window as unknown as { __glbError: string }).__glbError = String(e)));
  document.getElementById('loader')?.classList.add('done');
  throw new Error('export mode: viewer not started'); // stop here intentionally
}

/* ------------------------------------------------------------------ */
/* Sky, sun, environment, night lighting                               */
/* ------------------------------------------------------------------ */

const sky = new Sky();
sky.scale.setScalar(7000);
scene.add(sky);
const skyU = sky.material.uniforms;
skyU.mieDirectionalG.value = 0.8;

const sun = new THREE.DirectionalLight('#fff3df', 3);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(quality === 'high' ? 4096 : 2048);
Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 500 });
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight('#fdf6e3', '#7c8a63', 0.6);
scene.add(hemi);
scene.fog = new THREE.Fog('#c9d8e4', 320, 1700);

// stars
const starGeo = new THREE.BufferGeometry();
{
  const a = new Float32Array(3000 * 3);
  for (let i = 0; i < 3000; i++) {
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(Math.random() * 0.95);
    a.set([Math.sin(ph) * Math.cos(th) * 3000, Math.cos(ph) * 3000, Math.sin(ph) * Math.sin(th) * 3000], i * 3);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(a, 3));
}
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
scene.add(stars);

// warm uplighting for the night view
const uplights: { light: THREE.SpotLight; max: number }[] = [];
const addSpot = (pos: [number, number, number], aim: [number, number, number], max: number, angle = 0.5) => {
  const l = new THREE.SpotLight('#ffd49a', 0, 70, angle, 0.9, 1.4);
  l.position.set(...pos);
  l.target.position.set(...aim);
  scene.add(l, l.target);
  uplights.push({ light: l, max });
};
addSpot([-7, 0.5, 2], [-4, 16, -6], 1800);
addSpot([7, 0.5, 2], [4, 16, -6], 1800);
addSpot([0, 0.5, 14], [0, 26, -18], 2600, 0.35);
for (const s of [-1, 1]) addSpot([s * 19.5, 0.5, 0], [s * 19.5, 36, -3], 1100, 0.25);
addSpot([0, 0.5, 42], [0, 12, 32], 1500);
addSpot([30, 0.5, -18], [44, 14, -18], 1400);
const courtLight = new THREE.PointLight('#ffcf8a', 0, 45, 1.5);
courtLight.position.set(0, 6, 10);
scene.add(courtLight);

/* ------------------------------------------------------------------ */
/* Reflecting pool                                                     */
/* ------------------------------------------------------------------ */

const pool = new Reflector(new THREE.PlaneGeometry(5.6, 16.2), {
  textureWidth: quality === 'high' ? 1024 : 512,
  textureHeight: quality === 'high' ? 2048 : 1024,
  color: new THREE.Color('#9fb9b6'),
  clipBias: 0.003,
});
pool.rotation.x = -Math.PI / 2;
pool.position.set(0, 0.478, 10);
scene.add(pool);

/* ------------------------------------------------------------------ */
/* Post-processing                                                     */
/* ------------------------------------------------------------------ */

const rt = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
let gtao: GTAOPass | null = null;
if (quality === 'high') {
  gtao = new GTAOPass(scene, camera, window.innerWidth, window.innerHeight);
  gtao.updateGtaoMaterial({ radius: 2.2, distanceExponent: 1.4, thickness: 1.5, scale: 1.1 });
  gtao.blendIntensity = 0.85;
  composer.addPass(gtao);
}
const outline = new OutlinePass(new THREE.Vector2(window.innerWidth, window.innerHeight), scene, camera);
Object.assign(outline, { edgeStrength: 4, edgeThickness: 1.2, edgeGlow: 0.4, pulsePeriod: 0 });
outline.visibleEdgeColor.set('#ffd27a');
outline.hiddenEdgeColor.set('#7a5b20');
composer.addPass(outline);
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.25, 0.55, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ------------------------------------------------------------------ */
/* Lighting presets with smooth transitions                            */
/* ------------------------------------------------------------------ */

type Preset = { elev: number; azim: number; sun: string; sunI: number; hemiI: number; exposure: number; night: number; fog: string; turb: number; ray: number; env: number; bloom: number };
const PRESETS: Record<string, Preset> = {
  day: { elev: 40, azim: 215, sun: '#fff1da', sunI: 3.3, hemiI: 0.5, exposure: 0.5, night: 0, fog: '#c9d8e4', turb: 2.4, ray: 2.4, env: 0.5, bloom: 0.12 },
  golden: { elev: 7, azim: 252, sun: '#ffae63', sunI: 2.6, hemiI: 0.4, exposure: 0.55, night: 0.12, fog: '#e8bf98', turb: 9, ray: 2.8, env: 0.4, bloom: 0.3 },
  night: { elev: -9, azim: 252, sun: '#9db4ff', sunI: 0.28, hemiI: 0.16, exposure: 0.95, night: 1, fog: '#0b1824', turb: 2, ray: 0.6, env: 0.07, bloom: 0.9 },
};
const cur: Preset = { ...PRESETS.day };
let target: Preset = PRESETS.day;
const cFrom = new THREE.Color();
const cTo = new THREE.Color();
const lerpHex = (a: string, b: string, t: number) => '#' + cFrom.set(a).lerp(cTo.set(b), t).getHexString();
const sunDir = new THREE.Vector3();

function applyLighting(p: Preset) {
  const phi = THREE.MathUtils.degToRad(90 - p.elev);
  const theta = THREE.MathUtils.degToRad(p.azim);
  sunDir.setFromSphericalCoords(1, phi, theta);
  skyU.sunPosition.value.copy(sunDir);
  skyU.turbidity.value = p.turb;
  skyU.rayleigh.value = p.ray;
  skyU.mieCoefficient.value = 0.003 + p.night * 0.002;
  // the shadow-casting light follows the sun by day and a high moon by night
  const lightDir = p.night > 0.5 ? new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(40), THREE.MathUtils.degToRad(140)) : sunDir.clone().setY(Math.max(0.06, sunDir.y));
  sun.position.copy(lightDir.multiplyScalar(220));
  sun.color.set(p.sun);
  sun.intensity = p.sunI;
  hemi.intensity = p.hemiI;
  hemi.color.set(lerpHex('#fdf6e3', '#3b5585', p.night));
  hemi.groundColor.set(lerpHex('#7c8a63', '#0d120d', p.night));
  renderer.toneMappingExposure = p.exposure;
  (scene.fog as THREE.Fog).color.set(p.fog);
  scene.environmentIntensity = p.env;
  bloom.strength = p.bloom;
  bloom.threshold = 0.9 - p.night * 0.25;
  (stars.material as THREE.PointsMaterial).opacity = Math.max(0, (p.night - 0.6) / 0.4);
  sky.visible = p.night < 0.98;
  scene.background = p.night > 0.5 ? new THREE.Color(lerpHex('#0b1a2e', '#05101d', p.night)) : null;
  setNight(mats, p.night);
  for (const u of uplights) u.light.intensity = u.max * Math.max(0, p.night - 0.2) / 0.8;
  courtLight.intensity = 160 * Math.max(0, p.night - 0.2);
}
function setPreset(name: string, instant = false) {
  target = PRESETS[name];
  if (instant) Object.assign(cur, target);
  document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.preset === name)));
}
function stepLighting(dt: number) {
  const k = 1 - Math.pow(0.04, dt);
  for (const key of Object.keys(cur) as (keyof Preset)[]) {
    const a = cur[key];
    const b = target[key];
    if (typeof a === 'number' && typeof b === 'number') (cur as Record<string, number | string>)[key] = a + (b - a) * k;
    else if (typeof a === 'string' && typeof b === 'string') (cur as Record<string, number | string>)[key] = lerpHex(a, b, k);
  }
  // azimuth jumps between golden and night are fine; elevation drives the look
  applyLighting(cur);
}

/* ------------------------------------------------------------------ */
/* Controls, views, selection                                          */
/* ------------------------------------------------------------------ */

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 6;
controls.maxDistance = 420;
controls.target.set(0, 6, 0);
controls.autoRotateSpeed = 0.55;

const VIEWS: Record<string, { pos: [number, number, number]; tgt: [number, number, number] }> = {
  aerial: { pos: [118, 82, 148], tgt: [0, 6, 0] },
  front: { pos: [0, 10, 96], tgt: [0, 13, -10] },
  courtyard: { pos: [0, 3.4, 27.8], tgt: [0, 15.5, -18] },
  garden: { pos: [46, 24, -92], tgt: [0, 6, -38] },
  minaret: { pos: [34, 18, 24], tgt: [16, 22, -6] },
  library: { pos: [80, 26, 8], tgt: [44, 9, -12] },
};
const fly = { active: false, pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
function goTo(pos: THREE.Vector3Like, tgt: THREE.Vector3Like, instant = false) {
  fly.pos.copy(pos as THREE.Vector3);
  fly.tgt.copy(tgt as THREE.Vector3);
  if (instant) {
    camera.position.copy(fly.pos);
    controls.target.copy(fly.tgt);
    controls.update();
  } else fly.active = true;
}
const view = (name: string, instant = false) => {
  const v = VIEWS[name];
  goTo(new THREE.Vector3(...v.pos), new THREE.Vector3(...v.tgt), instant);
};
controls.addEventListener('start', () => (fly.active = false));

const groups = new Map<string, THREE.Object3D>();
for (const b of BUILDINGS) {
  const o = complex.getObjectByName(b.slug);
  if (o) groups.set(b.slug, o);
}
const findSlug = (o: THREE.Object3D | null) => {
  while (o) {
    if (groups.has(o.name)) return o.name;
    o = o.parent;
  }
  return null;
};

const panel = document.getElementById('panel')!;
let selected: string | null = null;
function select(slug: string | null, focus = true) {
  selected = slug;
  outline.selectedObjects = slug ? [groups.get(slug)!] : [];
  if (!slug) {
    panel.hidden = true;
    return;
  }
  const b = BUILDINGS.find((x) => x.slug === slug) as Info;
  const z = ZONES[b.zone];
  (document.getElementById('p-zone') as HTMLElement).textContent = `Zone ${b.zone} · ${z.name}`;
  (document.getElementById('p-zone') as HTMLElement).style.color = z.color;
  (document.getElementById('p-name') as HTMLElement).textContent = b.name;
  (document.getElementById('p-bn') as HTMLElement).textContent = b.nameBn;
  (document.getElementById('p-text') as HTMLElement).textContent = b.text;
  panel.hidden = false;
  if (focus) {
    const tgt = new THREE.Vector3(b.pos[0], b.height * 0.45, b.pos[1]);
    const dir = new THREE.Vector3(0.62, 0.5, 1).normalize();
    goTo(tgt.clone().add(dir.multiplyScalar(b.height * 2.1 + 26)), tgt);
  }
}
document.getElementById('close')!.addEventListener('click', () => select(null));

const ray = new THREE.Raycaster();
const ptr = new THREE.Vector2();
let downAt = { x: 0, y: 0 };
canvas.addEventListener('pointerdown', (e) => (downAt = { x: e.clientX, y: e.clientY }));
canvas.addEventListener('pointerup', (e) => {
  if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) return;
  ptr.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const hit = ray.intersectObject(complex, true).find((h) => findSlug(h.object));
  stopTour();
  select(hit ? findSlug(hit.object) : null);
});

/* labels */
const layer = document.getElementById('labels-layer')!;
let showLabels = false;
const labelEls = BUILDINGS.map((b) => {
  const el = document.createElement('div');
  el.className = 'lbl';
  el.innerHTML = `<b style="background:${ZONES[b.zone].color}">${b.zone}</b>`;
  el.append(b.name);
  el.style.display = 'none';
  layer.append(el);
  return { b, el, p: new THREE.Vector3(b.pos[0], b.height + 2, b.pos[1]) };
});
const proj = new THREE.Vector3();
function updateLabels() {
  for (const { b, el, p } of labelEls) {
    const show = showLabels || selected === b.slug;
    proj.copy(p).project(camera);
    if (!show || proj.z > 1) {
      el.style.display = 'none';
      continue;
    }
    el.style.display = 'flex';
    el.classList.toggle('active', selected === b.slug);
    el.style.left = `${((proj.x + 1) / 2) * window.innerWidth}px`;
    el.style.top = `${((1 - proj.y) / 2) * window.innerHeight}px`;
  }
}

/* tour: visit each building in turn, slowly orbiting */
let touring = false;
let tourTimer = 0;
let tourIdx = -1;
const tourBtn = document.getElementById('tour')!;
function stopTour() {
  touring = false;
  controls.autoRotate = false;
  tourBtn.setAttribute('aria-pressed', 'false');
  tourBtn.textContent = '▶ Tour';
}
tourBtn.addEventListener('click', () => {
  if (touring) return stopTour();
  touring = true;
  tourTimer = 0;
  tourBtn.setAttribute('aria-pressed', 'true');
  tourBtn.textContent = '■ Stop';
});

/* UI wiring */
document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((b) => b.addEventListener('click', () => setPreset(b.dataset.preset!)));
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
  b.addEventListener('click', () => {
    stopTour();
    select(null);
    view(b.dataset.view!);
  }),
);
document.getElementById('labels')!.addEventListener('click', (e) => {
  showLabels = !showLabels;
  (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(showLabels));
});

/* ------------------------------------------------------------------ */
/* Loop                                                                */
/* ------------------------------------------------------------------ */

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.fov = w < h ? 55 : 38;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
}
window.addEventListener('resize', resize);
resize();

setPreset(params.get('preset') || 'day', true);
view(params.get('view') || 'aerial', true);
if (params.get('select')) select(params.get('select'), false);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clock = new THREE.Clock();
let frames = 0;
function tick() {
  const dt = Math.min(clock.getDelta(), 0.1);
  stepLighting(RENDER ? 1 : dt);
  if (touring) {
    tourTimer -= dt;
    if (tourTimer <= 0) {
      tourIdx = (tourIdx + 1) % BUILDINGS.length;
      select(BUILDINGS[tourIdx].slug);
      tourTimer = 7;
    }
    controls.autoRotate = !fly.active && !reduced;
  }
  if (fly.active) {
    const k = 1 - Math.pow(0.03, dt);
    camera.position.lerp(fly.pos, k);
    controls.target.lerp(fly.tgt, k);
    if (camera.position.distanceTo(fly.pos) < 0.05) fly.active = false;
  }
  controls.update();
  if (params.get('post') === '0') renderer.render(scene, camera);
  else composer.render();
  updateLabels();
  if (++frames === 3) document.getElementById('loader')?.classList.add('done');
  if (RENDER && frames === 6) (window as unknown as { __ready: boolean }).__ready = true;
  requestAnimationFrame(tick);
}
tick();
