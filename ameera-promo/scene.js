// Ameera Luxe — vertical 3D promo (1080x1920, 30 fps) with an Islamic, modest-luxury look.
// Every frame is a pure function of time: window.renderFrame(t) returns a JPEG data URL.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const W = 1080, H = 1920;
const PHONE = '01999893812', FB = 'facebook.com/Ameeraluxe';
const GOLD = [[0, '#a8792c'], [0.3, '#f6dfa0'], [0.55, '#c9973f'], [0.8, '#f3d58c'], [1, '#9c6d22']];

// ---------- timeline ----------
const SECTIONS = [
  { title: 'MODEST WEAR', bn: 'শালীন পোশাক', sub: 'Panjabi · Three-piece', items: ['p01', 'p02', 'p03', 'p04', 'p05', 'p06'], d: 2.1 },
  { title: 'SIGNATURE BAGS', bn: 'সিগনেচার ব্যাগ', sub: 'Handbags · Clutches · Totes', items: ['p07', 'p08', 'p09', 'p10', 'p11', 'p12', 'p13', 'p14'], d: 1.75 },
  { title: 'FOOTWEAR', bn: 'জুতা', sub: 'Comfort with class', items: ['p15'], d: 2.4 },
];
const T_INTRO = 4.8, T_TAG = 3.2, T_SEC = 1.5, T_FEAT = 3.6, T_END = 7.5;
const SHOTS = []; let t0 = T_INTRO + T_TAG;
const SEC_T = [];
for (const s of SECTIONS) {
  SEC_T.push({ ...s, start: t0, end: 0 }); t0 += T_SEC;
  for (const img of s.items) { SHOTS.push({ img, start: t0, end: t0 + s.d, sec: s }); t0 += s.d; }
  SEC_T[SEC_T.length - 1].end = t0;
}
const T_HOOK = 2.1, HOOK = ['p04', 'p08', 'p02'], T_GRID = 3.4, GRID = ['p03', 'p09', 'p01', 'p12'];
const T_GRID0 = t0, T_FEAT0 = t0 + T_GRID, T_END0 = T_FEAT0 + T_FEAT, TOTAL = T_END0 + T_END;

// ---------- helpers ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const easeOut = (k) => 1 - Math.pow(1 - clamp(k), 3);
const easeInOut = (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const backOut = (k) => { k = clamp(k); const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
const cue = (t, a, b, fi = 0.5, fo = 0.4) => Math.min(smooth(a, a + fi, t), 1 - smooth(b - fo, b, t));
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function goldGrad(g, x0, y0, x1, y1) { const gr = g.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of GOLD) gr.addColorStop(o, c); return gr; }

// ---------- renderer ----------
const glCanvas = mkCanvas(W, H);
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.9;
const composer = new EffectComposer(renderer); composer.setPixelRatio(1); composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.55, 0.5, 0.95));
composer.addPass(new OutputPass());
scene.add(new THREE.AmbientLight(0xfff1d6, 0.45));
const key = new THREE.DirectionalLight(0xfff4dc, 2.2); key.position.set(4, 6, 9); scene.add(key);
const warm = new THREE.PointLight(0xffb45a, 30, 30, 1.5); warm.position.set(-3, 3, 4); scene.add(warm);

const goldMat = () => new THREE.MeshStandardMaterial({ color: 0xd9ab52, metalness: 1, roughness: 0.22, transparent: true });
const dotTex = (() => { const c = mkCanvas(64, 64), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
function glow(w, h, color, op) { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: dotTex, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); }
function setOpacity(o, a) { o.traverse((m) => { if (!m.material) return; (Array.isArray(m.material) ? m.material : [m.material]).forEach((mt) => { if (mt.userData.base === undefined) mt.userData.base = mt.opacity; mt.transparent = true; mt.opacity = mt.userData.base * a; }); m.visible = a > 0.003; }); }

// ---------- Islamic geometry ----------
function starPts(R, r = R * 0.765, n = 8, rot = Math.PI / 8) { const p = []; for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n, rr = i % 2 ? r : R; p.push([Math.cos(a) * rr, Math.sin(a) * rr]); } return p; }
function starShape(R) { const s = new THREE.Shape(); starPts(R).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; }
// pointed (mihrab) arch outline
function archPath(ctxOrShape, w, h, ox = 0, oy = 0, flipY = false) {
  const f = (y) => (flipY ? -y : y), spring = h / 2 - 0.62 * w;
  const P = ctxOrShape;
  P.moveTo(ox - w / 2, oy + f(-h / 2)); P.lineTo(ox + w / 2, oy + f(-h / 2)); P.lineTo(ox + w / 2, oy + f(spring));
  P.bezierCurveTo(ox + w / 2, oy + f(spring + 0.42 * w), ox + 0.1 * w, oy + f(h / 2 - 0.2 * w), ox, oy + f(h / 2));
  P.bezierCurveTo(ox - 0.1 * w, oy + f(h / 2 - 0.2 * w), ox - w / 2, oy + f(spring + 0.42 * w), ox - w / 2, oy + f(spring));
  P.lineTo(ox - w / 2, oy + f(-h / 2));
}
function archShape(w, h) { const s = new THREE.Shape(); archPath(s, w, h); return s; }

// background pattern tile (eight-pointed star lattice)
const patternTex = (() => {
  const S = 256, c = mkCanvas(S, S), g = c.getContext('2d');
  g.strokeStyle = 'rgba(232,196,120,0.9)'; g.lineWidth = 2;
  const star = (cx, cy, R) => { g.beginPath(); starPts(R).forEach(([x, y], i) => (i ? g.lineTo(cx + x, cy + y) : g.moveTo(cx + x, cy + y))); g.closePath(); g.stroke(); };
  star(S / 2, S / 2, 70); star(S / 2, S / 2, 40);
  for (const [cx, cy] of [[0, 0], [S, 0], [0, S], [S, S]]) star(cx, cy, 70);
  g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; g.moveTo(S / 2 + Math.cos(a) * 70, S / 2 + Math.sin(a) * 70); g.lineTo(S / 2 + Math.cos(a) * 128 * 1.08, S / 2 + Math.sin(a) * 128 * 1.08); } g.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(7, 12); t.anisotropy = 8; return t;
})();
const bgTex = (() => { const c = mkCanvas(540, 960), g = c.getContext('2d'); g.fillStyle = '#030806'; g.fillRect(0, 0, 540, 960); const r = g.createRadialGradient(270, 380, 0, 270, 380, 620); r.addColorStop(0, '#0f3a2c'); r.addColorStop(0.45, '#071a14'); r.addColorStop(1, '#020504'); g.fillStyle = r; g.fillRect(0, 0, 540, 960); return tex(c); })();
scene.background = bgTex;
const pattern = new THREE.Mesh(new THREE.PlaneGeometry(26, 46), new THREE.MeshBasicMaterial({ map: patternTex, transparent: true, opacity: 0.1, depthWrite: false, toneMapped: false }));
pattern.position.z = -8; scene.add(pattern);

// crescent moon
const moon = (() => {
  const c = mkCanvas(512, 512), g = c.getContext('2d');
  g.fillStyle = goldGrad(g, 80, 80, 430, 430); g.beginPath(); g.arc(256, 256, 170, 0, 7); g.fill();
  g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(330, 205, 150, 0, 7); g.fill();
  g.globalCompositeOperation = 'source-over'; g.fillStyle = goldGrad(g, 380, 120, 430, 170);
  const st = starPts(26, 11, 5, -Math.PI / 2); g.beginPath(); st.forEach(([x, y], i) => (i ? g.lineTo(395 + x, 300 + y) : g.moveTo(395 + x, 300 + y))); g.fill();
  const m = new THREE.Group();
  m.add(new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, toneMapped: false, depthWrite: false })));
  const gl = glow(5, 5, 0xf3c96a, 0.35); gl.position.z = -0.1; m.add(gl);
  m.position.set(1.9, 4.6, -3); scene.add(m); return m;
})();

// hanging lanterns (fanous)
function lantern(scale, seed) {
  const g = new THREE.Group(), pts = [[0, -1.05], [0.12, -1.0], [0.3, -0.8], [0.42, -0.45], [0.45, 0], [0.42, 0.4], [0.3, 0.62], [0.2, 0.8], [0.08, 1.0], [0.03, 1.25]].map(([x, y]) => new THREE.Vector2(x, y));
  const glass = new THREE.Mesh(new THREE.LatheGeometry(pts, 8), new THREE.MeshPhysicalMaterial({ color: 0xffc46b, emissive: 0xff9a2e, emissiveIntensity: 1.2, transparent: true, opacity: 0.55, roughness: 0.3, side: THREE.DoubleSide }));
  const ribs = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.LatheGeometry(pts, 8), 1), new THREE.LineBasicMaterial({ color: 0xe8c070, transparent: true }));
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.4, 8), goldMat()); cap.position.y = 1.35;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.16, 8), goldMat()); base.position.y = -1.1;
  const flame = glow(2.6, 2.6, 0xffa646, 0.85);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 6, 6), goldMat()); chain.position.y = 4.55;
  g.add(glass, ribs, cap, base, flame, chain); g.scale.setScalar(scale); g.userData.seed = seed;
  const pivot = new THREE.Group(); g.position.y = -5.0 * scale; pivot.add(g); scene.add(pivot); return pivot;
}
const lanterns = [lantern(0.55, 1), lantern(0.42, 2), lantern(0.36, 3)];
lanterns[0].position.set(-2.3, 7.6, -1.5); lanterns[1].position.set(2.6, 7.1, -2.5); lanterns[2].position.set(-0.4, 7.8, -5);

// gold dust
const dust = (() => {
  const N = 900, p = new Float32Array(N * 3), r = rng(9); for (let i = 0; i < N; i++) p.set([(r() - 0.5) * 14, (r() - 0.5) * 22, -6 + r() * 9], i * 3);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.06, map: dotTex, color: 0xf4d58d, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(m); return m;
})();

// ---------- logo plane ----------
let LOGO;
function makeLogo() { const t = new THREE.TextureLoader().load('./img/logo.png'); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); const g = new THREE.Group(); const gl = glow(9, 9, 0xd9a54a, 0.3); gl.position.z = -0.2; g.add(gl, m); scene.add(g); return g; }

// ---------- product arch frames ----------
const AW = 4.5, AH = 6.6, IW = 4.1, IH = 6.2;
const archGeo = (() => { const s = archShape(AW, AH); const hole = new THREE.Path(); archPath(hole, IW, IH); s.holes.push(hole); return new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 40 }); })();
const rimGeo = (() => { const s = archShape(IW + 0.02, IH + 0.02); const hole = new THREE.Path(); archPath(hole, IW - 0.12, IH - 0.12); s.holes.push(hole); return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 40 }); })();
const maskTex = (() => { const c = mkCanvas(410, 620), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 410, 620); g.save(); g.translate(205, 310); g.scale(100, 100); g.beginPath(); archPath(g, IW, IH, 0, 0, true); g.restore(); g.fillStyle = '#fff'; g.fill(); return new THREE.CanvasTexture(c); })();
const starGeo = new THREE.ExtrudeGeometry(starShape(0.32), { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
const loader = new THREE.TextureLoader(); const TEX = {};
const loadTex = (n) => TEX[n] || (TEX[n] = new Promise((res) => loader.load(`./img/${n}.jpg`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); })));
async function makeFrame(img) {
  const g = new THREE.Group();
  const t = (await loadTex(img)).clone(); t.needsUpdate = true;
  const ar = t.image.width / t.image.height, oa = IW / IH;
  // cover-fit
  if (ar > oa) { t.repeat.set(oa / ar, 1); t.offset.set((1 - oa / ar) / 2, 0); } else { t.repeat.set(1, ar / oa); t.offset.set(0, (1 - ar / oa) / 2); }
  t.userData = { rx: t.repeat.x, ry: t.repeat.y, ox: t.offset.x, oy: t.offset.y };
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(IW, IH), new THREE.MeshBasicMaterial({ map: t, alphaMap: maskTex, transparent: true, toneMapped: false, color: 0xf2f2f2 }));
  photo.position.z = 0.05;
  const frame = new THREE.Mesh(archGeo, goldMat()); frame.position.z = -0.05;
  const rim = new THREE.Mesh(rimGeo, goldMat()); rim.position.z = 0.08;
  const back = new THREE.Mesh(new THREE.ShapeGeometry(archShape(AW, AH), 40), new THREE.MeshStandardMaterial({ color: 0x0b1f18, transparent: true })); back.position.z = -0.12;
  const star = new THREE.Mesh(starGeo, goldMat()); star.position.set(0, AH / 2 + 0.05, 0.12);
  const gl = glow(AW * 2.4, AH * 1.6, 0xd9a54a, 0.28); gl.position.z = -0.4;
  const shadow = glow(AW * 1.4, 1.2, 0x000000, 0.0);
  g.add(gl, back, frame, photo, rim, star, shadow);
  g.userData = { t, star };
  g.visible = false; scene.add(g); return g;
}
const frames = new Map(), extras = new Map();
async function extraFrame(key, img) { if (!extras.has(key)) extras.set(key, await makeFrame(img)); return extras.get(key); }
async function frameFor(i) { if (!frames.has(i)) frames.set(i, await makeFrame(SHOTS[i].img)); return frames.get(i); }

// feature badges (3D stars)
const badges = [0, 1, 2].map(() => { const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(0.85), { depth: 0.25, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3 }), goldMat()); g.add(s); const r = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.04, 12, 80), goldMat()); g.add(r); g.visible = false; scene.add(g); return g; });

// =====================================================================
async function setTime(t) {
  // world motion
  pattern.position.y = (t * 0.06) % 2; pattern.material.opacity = 0.1 * smooth(0, 1.5, t);
  dust.rotation.y = t * 0.02; dust.position.y = (t * 0.05) % 3;
  const mUp = smooth(T_INTRO + T_TAG - 0.6, T_INTRO + T_TAG + 0.4, t) * (1 - smooth(T_END0 - 0.4, T_END0 + 0.6, t)); moon.position.y = lerp(6.5, 4.7, easeOut((t - 0.2) / 2.5)) + mUp * 1.1; moon.position.x = 1.9 + mUp * 1.5; moon.scale.setScalar(1 - mUp * 0.25); moon.rotation.z = Math.sin(t * 0.3) * 0.04; setOpacity(moon, smooth(0.2, 1.5, t) * (1 - 0.6 * smooth(T_INTRO + T_TAG - 0.5, T_INTRO + T_TAG, t) * (t < T_END0 ? 1 : 0)));
  lanterns.forEach((l, i) => { const drop = easeOut((t - 0.3 - i * 0.25) / 1.6); const up = 1.3 * smooth(T_INTRO + T_TAG - 0.6, T_INTRO + T_TAG + 0.4, t) * (1 - smooth(T_END0 - 0.4, T_END0 + 0.6, t)); l.position.y = [7.6, 7.1, 7.8][i] + (1 - drop) * 5 + up; l.rotation.z = Math.sin(t * 0.9 + i * 1.7) * 0.06; l.children[0].rotation.y = t * 0.3 + i; });
  camera.position.set(Math.sin(t * 0.12) * 0.25, 0.15 + Math.sin(t * 0.09) * 0.1, 16);
  camera.lookAt(0, 0.1, 0);

  // logo: intro hero, then end card
  const intro = false, end = false;
  if (LOGO && intro) {
    const k = easeOut((t - 1.0) / 1.4); LOGO.visible = true; LOGO.position.set(0, lerp(0.9, 1.2, easeInOut(t / (T_INTRO + T_TAG))), lerp(-4, 0, k));
    LOGO.scale.setScalar(lerp(0.85, 1, k) * (t > T_INTRO ? lerp(1, 0.72, easeInOut((t - T_INTRO) / 0.8)) : 1));
    LOGO.position.y += t > T_INTRO ? lerp(0, 1.55, easeInOut((t - T_INTRO) / 0.8)) : 0;
    setOpacity(LOGO, k * (1 - smooth(T_INTRO + T_TAG - 0.4, T_INTRO + T_TAG, t)));
  } else if (end) {
    const k = easeOut((t - T_END0 - 0.2) / 1.2); LOGO.visible = true; LOGO.position.set(0, 2.55, lerp(-3, 0, k)); LOGO.scale.setScalar(lerp(0.8, 0.86, k)); setOpacity(LOGO, k);
  } else if (LOGO) LOGO.visible = false;

  // product frames
  for (const f of frames.values()) f.visible = false;
  for (let i = 0; i < SHOTS.length; i++) {
    const s = SHOTS[i]; if (t < s.start - 0.05 || t > s.end + 0.45) { if (frames.has(i) && (t > s.end + 3)) { /* keep cache small */ } continue; }
    const f = await frameFor(i); f.visible = true;
    const lt = t - s.start, dur = s.end - s.start;
    const kin = easeOut(lt / 0.75), kout = smooth(dur - 0.15, dur + 0.45, lt);
    const dir = i % 2 ? -1 : 1;
    f.position.set(lerp(3.6 * dir, 0, kin) - kout * 3.6 * dir, -0.35 + Math.sin(lt * 1.1) * 0.05, lerp(-6, 0, kin) + kout * 1.5);
    f.rotation.set(Math.sin(lt * 0.7) * 0.025, lerp(-0.7 * dir, 0, kin) + kout * 0.6 * dir + Math.sin(lt * 0.6) * 0.06, 0);
    const tx = f.userData.t, z = lt / Math.max(dur, 1.5), d = tx.userData;
    tx.repeat.set(d.rx * (1 - 0.06 * z), d.ry * (1 - 0.06 * z)); tx.offset.set(d.ox + d.rx * 0.03 * z, d.oy + d.ry * 0.03 * z);
    f.userData.star.rotation.z = lt * 0.8;
    setOpacity(f, clamp(kin * 1.4) * (1 - kout));
  }
  // prebuild next frame
  const nx = SHOTS.findIndex((s) => s.start > t && s.start < t + 1.2); if (nx >= 0) await frameFor(nx);

  // hook: three fast product flashes (t < 0)
  for (let i = 0; i < HOOK.length; i++) {
    const f = await extraFrame('h' + i, HOOK[i]); const s0 = -T_HOOK + i * 0.7, lt = t - s0;
    if (lt < 0 || lt > 0.8) { f.visible = false; continue; }
    f.visible = true; const k = easeOut(lt / 0.25); f.position.set(0, -0.55, lerp(3, 0.2, k)); f.rotation.set(0, (i - 1) * 0.12 * (1 - k), 0);
    f.scale.setScalar(lerp(1.25, 1.0, easeOut(lt / 0.7))); setOpacity(f, clamp(lt / 0.08) * (1 - smooth(0.62, 0.8, lt)));
  }
  // split-screen grid
  for (let i = 0; i < GRID.length; i++) {
    const f = await extraFrame('g' + i, GRID[i]); const lt = t - T_GRID0;
    if (lt < -0.1 || lt > T_GRID + 0.4) { f.visible = false; continue; }
    f.visible = true; const k = backOut((lt - 0.1 - i * 0.12) / 0.7), out = smooth(T_GRID - 0.25, T_GRID + 0.35, lt);
    const x = i % 2 ? 1.18 : -1.18, y = i < 2 ? 1.55 : -1.85;
    f.position.set(x * (1 + out * 1.5), y, lerp(-4, 0, clamp(k)) + out * 2); f.scale.setScalar(0.47 * Math.max(0.001, k));
    f.rotation.set(0, Math.sin(lt * 1.2 + i) * 0.08, 0); f.userData.star.rotation.z = lt; setOpacity(f, clamp(k) * (1 - out));
  }
  // feature badges
  badges.forEach((b, i) => {
    const lt = t - T_FEAT0; if (lt < 0 || lt > T_FEAT + 0.4) { b.visible = false; return; }
    b.visible = true; const k = backOut((lt - 0.2 - i * 0.25) / 0.7);
    b.position.set(0, 2.6 - i * 2.55, 0); b.position.x = -1.75; b.scale.setScalar(Math.max(0.001, k) * 0.8); b.rotation.set(0, Math.sin(lt * 1.2 + i) * 0.3 + (1 - clamp(k)) * 3, lt * 0.3);
    setOpacity(b, clamp(k) * (1 - smooth(T_FEAT - 0.3, T_FEAT + 0.3, lt)));
  });
  warm.intensity = 30 + Math.sin(t * 2.1) * 4;
}

// =====================================================================
// 2D overlay
// =====================================================================
const out = document.getElementById('out'), ctx = out.getContext('2d');
function text(str, x, y, { font, size, color = '#f3e6c4', gold = false, a = 1, ls = 0, align = 'center', shadow = true }) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.font = `${font.replace('{s}', size)}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.letterSpacing = `${ls}px`;
  if (shadow) { ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 18; }
  const w = ctx.measureText(str).width; const x0 = align === 'center' ? x - w / 2 : x;
  ctx.fillStyle = gold ? goldGrad(ctx, x0, y - size, x0 + w, y + size) : color; ctx.fillText(str, x, y); ctx.restore();
}
const CIN = '700 {s}px Cinzel', CIN5 = '500 {s}px Cinzel', COR = 'italic 500 {s}px Cormorant', BN = '600 {s}px "Hind Siliguri"';
function divider(y, a, w = 360) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; const x = W / 2;
  const g = ctx.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, 'rgba(217,171,82,0)'); g.addColorStop(0.5, '#e8c070'); g.addColorStop(1, 'rgba(217,171,82,0)');
  ctx.fillStyle = g; ctx.fillRect(x - w * a, y - 1, w * 2 * a, 2);
  ctx.translate(x, y); ctx.rotate(Math.PI / 8); ctx.fillStyle = '#e8c070'; ctx.beginPath(); starPts(12, 6).forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.fill(); ctx.restore();
}
function phoneIcon(x, y, s, col) { ctx.save(); ctx.translate(x, y); ctx.scale(s / 24, s / 24); ctx.fillStyle = col; ctx.fill(new Path2D('M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z')); ctx.restore(); }
function fbIcon(x, y, s, col) { ctx.save(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s / 2, 0, 7); ctx.fill(); ctx.fillStyle = '#071a14'; ctx.font = `700 ${s * 0.8}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('f', x + s / 2 + 1, y + s * 0.58); ctx.restore(); }
function contactBar(a, y = H - 150) {
  if (a <= 0) return; ctx.save(); ctx.globalAlpha = a;
  const w = 900, h = 112, x = (W - w) / 2;
  ctx.fillStyle = 'rgba(4,14,10,.78)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 56); ctx.fill(); ctx.strokeStyle = 'rgba(232,192,112,.8)'; ctx.lineWidth = 2; ctx.stroke();
  phoneIcon(x + 46, y + 22, 34, '#e8c070'); text(PHONE, x + 92, y + 40, { font: CIN, size: 34, gold: true, align: 'left', ls: 2, shadow: false });
  fbIcon(x + 48, y + 62, 30, '#e8c070'); text(FB, x + 92, y + 78, { font: CIN5, size: 26, color: '#f3e6c4', align: 'left', ls: 1, shadow: false });
  ctx.restore();
}
let LOGO_IMG = null;
function drawLogo(cx, cy, size, a) {
  if (!LOGO_IMG || a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(LOGO_IMG, cx - size / 2, cy - size / 2, size, size); ctx.restore();
}
function overlay(t) {
  // vignette
  const vg = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.25, W / 2, H / 2, H * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  // hook text
  if (t < 0.2) {
    const ha = cue(t, -T_HOOK + 0.05, 0.15, 0.25, 0.25);
    text('NEW COLLECTION', W / 2, 250, { font: CIN, size: 84, gold: true, a: ha, ls: 6 });
    text('নতুন কালেকশন', W / 2, 340, { font: BN, size: 58, a: ha });
    divider(1640, ha); text('AMEERA LUXE', W / 2, 1720, { font: CIN5, size: 40, a: ha, ls: 10 });
  }
  // flash between hook cuts
  for (const c of [-T_HOOK + 0.7, -T_HOOK + 1.4, 0]) { const d = Math.abs(t - c); if (d < 0.09) { ctx.fillStyle = `rgba(255,236,190,${(1 - d / 0.09) * 0.55})`; ctx.fillRect(0, 0, W, H); } }
  // grid text
  const ga = cue(t, T_GRID0, T_GRID0 + T_GRID + 0.2, 0.4, 0.4);
  text('SOMETHING FOR EVERYONE', W / 2, 250, { font: CIN, size: 46, gold: true, a: ga, ls: 3 });
  text('সবার জন্য কিছু না কিছু', W / 2, 325, { font: BN, size: 44, a: ga });
  // logo: intro hero, small during tagline, end card
  const lk = easeOut((t - 0.9) / 1.4), shrink = easeInOut((t - T_INTRO) / 0.8);
  if (t < T_INTRO + T_TAG) drawLogo(W / 2, lerp(lerp(760, 720, lk), 560, shrink), lerp(lerp(640, 720, lk), 520, shrink), lk * (1 - smooth(T_INTRO + T_TAG - 0.4, T_INTRO + T_TAG, t)));
  const ek = easeOut((t - T_END0 - 0.2) / 1.2); if (t >= T_END0) drawLogo(W / 2, 620, lerp(560, 640, ek), ek);
  // intro
  const ia = cue(t, 2.2, T_INTRO, 0.7, 0.4);
  text('Elegance in Modesty', W / 2, 1330, { font: COR, size: 72, gold: true, a: ia });
  divider(1395, ia);
  text('PREMIUM FASHION & ACCESSORIES', W / 2, 1470, { font: CIN5, size: 30, a: cue(t, 2.7, T_INTRO, 0.6, 0.4), ls: 6 });
  // tagline (Bangla)
  const ta = cue(t, T_INTRO + 0.4, T_INTRO + T_TAG, 0.6, 0.4);
  text('শালীনতায় আভিজাত্য', W / 2, 1000, { font: BN, size: 104, gold: true, a: ta });
  divider(1105, ta);
  text('Modest wear · Bags · Footwear', W / 2, 1190, { font: COR, size: 58, a: cue(t, T_INTRO + 0.8, T_INTRO + T_TAG, 0.6, 0.4) });
  // sections
  for (const s of SEC_T) {
    const sa = cue(t, s.start, s.end + 0.3, 0.5, 0.45), big = cue(t, s.start, s.start + T_SEC + 0.2, 0.4, 0.45);
    // title card (big, centred) then label on top during products
    text(s.title, W / 2, 900, { font: CIN, size: 92, gold: true, a: big, ls: 4 });
    divider(990, big);
    text(s.bn, W / 2, 1075, { font: BN, size: 64, a: big });
    const la = sa * smooth(s.start + T_SEC - 0.3, s.start + T_SEC + 0.2, t);
    text(s.title, W / 2, 250, { font: CIN, size: 60, gold: true, a: la, ls: 4 });
    text(`${s.bn}  ·  ${s.sub}`, W / 2, 322, { font: BN, size: 36, a: la });
  }
  // product counter dots + contact bar during showcase
  const showA = cue(t, SHOTS[0].start, T_FEAT0 + 0.2, 0.6, 0.4);
  contactBar(showA);
  // features
  const fl = t - T_FEAT0;
  [['PREMIUM QUALITY', 'প্রিমিয়াম কোয়ালিটি'], ['ELEGANT DESIGN', 'অভিজাত ডিজাইন'], ['MODEST STYLE', 'শালীন স্টাইল']].forEach(([en, bn], i) => {
    const a = cue(t, T_FEAT0 + 0.35 + i * 0.25, T_END0 + 0.2, 0.5, 0.4); const y = 960 - 270 + i * 271 * 1.0 - 115;
    text(en, 470, 625 + i * 290, { font: CIN, size: 50, gold: true, a, align: 'left', ls: 2 });
    text(bn, 470, 690 + i * 290, { font: BN, size: 40, a, align: 'left' });
    void y; void fl;
  });
  text('WHY AMEERA LUXE', W / 2, 330, { font: CIN, size: 56, gold: true, a: cue(t, T_FEAT0, T_END0 + 0.2, 0.5, 0.4), ls: 4 });
  // end card
  const ea = smooth(T_END0 + 0.6, T_END0 + 1.3, t);
  if (ea > 0) { // pulsing CTA button with a tap ripple
    const lt = t - T_END0, pulse = 1 + Math.sin(lt * 5) * 0.025 * smooth(1.3, 1.6, lt), tap = lt - 2.4;
    ctx.save(); ctx.globalAlpha = ea; ctx.translate(W / 2, 1110); ctx.scale(pulse * (tap > 0 && tap < 0.18 ? 0.94 : 1), pulse);
    ctx.shadowColor = 'rgba(232,192,112,.6)'; ctx.shadowBlur = 40; ctx.fillStyle = goldGrad(ctx, -360, -70, 360, 70);
    ctx.beginPath(); ctx.roundRect(-340, -70, 680, 140, 70); ctx.fill(); ctx.shadowBlur = 0;
    ctx.font = '700 64px Cinzel'; ctx.letterSpacing = '6px'; ctx.fillStyle = '#10261d'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('ORDER NOW', 0, 4); ctx.restore();
    for (const r0 of [0, 0.35]) { const k = (lt - 1.6 - r0) % 1.4; if (lt > 1.6 + r0 && k < 1) { ctx.save(); ctx.globalAlpha = ea * (1 - k) * 0.7; ctx.strokeStyle = '#e8c070'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(W / 2 - 340 - k * 40, 1040 - k * 22, 680 + k * 80, 140 + k * 44, 70 + k * 22); ctx.stroke(); ctx.restore(); } }
    if (tap > -0.3 && tap < 0.9) { ctx.save(); ctx.globalAlpha = ea * (1 - smooth(0.3, 0.9, tap)); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(W / 2 + 180, 1125, 30 + Math.max(0, tap) * 90, 0, 7); ctx.fill(); ctx.restore(); }
  }
  divider(1215, ea);
  text('এখনই অর্ডার করুন', W / 2, 1290, { font: BN, size: 58, a: smooth(T_END0 + 0.9, T_END0 + 1.5, t) });
  contactBar(smooth(T_END0 + 1.3, T_END0 + 2.0, t), 1400);
  text('Inbox us on Facebook or call to order', W / 2, 1600, { font: COR, size: 46, a: smooth(T_END0 + 1.8, T_END0 + 2.4, t) });
  // fades
  if (t < -T_HOOK + 0.25) { ctx.fillStyle = `rgba(0,0,0,${1 - smooth(-T_HOOK, -T_HOOK + 0.25, t)})`; ctx.fillRect(0, 0, W, H); }
  if (t > TOTAL - 0.6) { ctx.fillStyle = `rgba(0,0,0,${smooth(TOTAL - 0.6, TOTAL, t)})`; ctx.fillRect(0, 0, W, H); }
}

window.renderFrame = async (T, q = 0.93) => {
  const t = T - T_HOOK;
  await setTime(t); composer.render();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(glCanvas, 0, 0); overlay(t);
  return out.toDataURL('image/jpeg', q);
};
async function init() {
  try {
    await Promise.all([document.fonts.load('700 40px Cinzel'), document.fonts.load('500 40px Cinzel'), document.fonts.load('italic 500 40px Cormorant'), document.fonts.load('600 40px "Hind Siliguri"', 'শালীন')]);
    await Promise.all(SHOTS.map((s) => loadTex(s.img)));
    LOGO_IMG = await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = './img/logo_black.png'; });
    window.TOTAL = TOTAL + T_HOOK; window.SEGS = [{ start: -T_HOOK, end: 0 }, { start: T_GRID0, end: T_FEAT0 }, { start: 0, end: T_INTRO }, { start: T_INTRO, end: T_INTRO + T_TAG }, ...SEC_T.map((s) => ({ start: s.start, end: s.start + T_SEC })), ...SHOTS.map((s) => ({ start: s.start, end: s.end })), { start: T_FEAT0, end: T_END0 }, { start: T_END0, end: TOTAL }];
    window.ready = true;
  } catch (e) { window.failed = String(e && e.stack || e); }
  if (!new URLSearchParams(location.search).has('capture') && window.ready) { const s0 = performance.now(); const loop = async () => { await window.renderFrame(((performance.now() - s0) / 1000) % (TOTAL + T_HOOK)); requestAnimationFrame(loop); }; loop(); }
}
init();
