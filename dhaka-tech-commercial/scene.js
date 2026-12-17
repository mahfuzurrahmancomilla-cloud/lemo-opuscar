// Dhaka Tech Agency — 30 s 3D commercial (1920x1080, 30 fps).
// Everything is a pure function of time t, so any frame can be rendered on demand:
// window.renderFrame(t) draws frame t and returns a JPEG data URL.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

const W = 1920, H = 1080;
export const DURATION = 30;

// ---------- brand ----------
const C = {
  bg: '#101116', bg2: '#0c0d12', violet: '#684ae4', lav: '#9a87eb', lav2: '#c4b6ff', ink: '#ece9f7',
  mute: '#c9c5da', deep: '#2a2166', card1: '#211b4a', card2: '#16132c', line: '#2d2660', gold: '#e2c35a',
};
const GOLD_STOPS = [[0, '#bf953f'], [0.32, '#fcf6ba'], [0.55, '#b38728'], [0.78, '#fbf5b7'], [1, '#aa771c']];

// ---------- math helpers ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const easeOut = (k) => 1 - Math.pow(1 - clamp(k), 3);
const easeInOut = (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const backOut = (k) => { k = clamp(k); const c1 = 1.6, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
// visibility envelope: fades in over fi after a, out over fo before b
const cue = (t, a, b, fi = 0.45, fo = 0.35) => Math.min(smooth(a, a + fi, t), 1 - smooth(b - fo, b, t));
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------- renderer ----------
const glCanvas = document.createElement('canvas');
glCanvas.width = W; glCanvas.height = H;
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 500);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.9;

const composer = new EffectComposer(renderer);
composer.setPixelRatio(1);
composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.6, 0.5, 0.84);
composer.addPass(bloom);
composer.addPass(new OutputPass());

scene.add(new THREE.AmbientLight(0x8f74ff, 0.35));
const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(6, 9, 10); scene.add(key);
const rim = new THREE.DirectionalLight(0x8f74ff, 3.0); rim.position.set(-10, 4, -8); scene.add(rim);
const sweep = new THREE.PointLight(0xfff1c8, 0, 30, 1.6); scene.add(sweep);

// ---------- canvas helpers ----------
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function canvasTex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function goldGrad(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of GOLD_STOPS) g.addColorStop(o, c);
  return g;
}
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function stripes(ctx, w, h, alpha = 0.045, gap = 14) {
  ctx.save(); ctx.strokeStyle = `rgba(255,255,255,${alpha})`; ctx.lineWidth = 1.5;
  for (let i = -h; i < w + h; i += gap) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i - h, h); ctx.stroke(); }
  ctx.restore();
}
function drawIcon(ctx, paths, x, y, size, color, lw = 1.8) {
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const p of paths) ctx.stroke(new Path2D(p));
  ctx.restore();
}
function bgTexture(cx, cy, glow = '#3a2c8c', r = 0.75) {
  const c = makeCanvas(960, 540), g = c.getContext('2d');
  g.fillStyle = C.bg; g.fillRect(0, 0, 960, 540);
  const rg = g.createRadialGradient(cx * 960, cy * 540, 0, cx * 960, cy * 540, r * 960);
  rg.addColorStop(0, glow); rg.addColorStop(0.45, '#1d1840'); rg.addColorStop(1, 'rgba(16,17,22,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 960, 540);
  return canvasTex(c);
}

const ICONS = {
  video: ['M5 6h9a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z', 'm16 10 5-3v10l-5-3'],
  marketing: ['M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1z', 'M17 9a4 4 0 0 1 0 6'],
  chat: ['M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z', 'M9 12h.01M13 12h.01M17 12h.01'],
  web: ['M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M8 21h8M12 17v4M10 9l-2 2 2 2M14 9l2 2-2 2'],
  content: ['M4 20h4L19 9l-4-4L4 16z', 'm13 7 4 4'],
  accounts: ['M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M8 7h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 18h.01M12 18h.01M16 18h.01'],
  inventory: ['m12 3 8 4.5v9L12 21l-8-4.5v-9z', 'm4 7.5 8 4.5 8-4.5M12 12v9'],
  docs: ['M5 4h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M12 16v4M8 20h8M7 12l3-3 2 2 4-4'],
  plan: ['M5 15c-1 1-1.5 4-1.5 4s3-.5 4-1.5M9 15l-3-3c1-3 4-8 11-9-1 7-6 10-9 11z', 'M16 9.5a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0'],
};

const SERVICES = [
  { icon: 'video', title: ['Video', 'Editing'], sub: 'Reels, YouTube & video ads', price: '$10' },
  { icon: 'marketing', title: ['Digital', 'Marketing'], sub: 'Social pages, Meta ads & growth', price: '$10' },
  { icon: 'chat', title: ['Chat', 'Automation'], sub: 'Facebook & WhatsApp replies', price: '$75' },
  { icon: 'web', title: ['Websites &', 'Online Stores'], sub: 'Build, launch & maintain', price: '$35' },
  { icon: 'content', title: ['Content', '& SEO'], sub: 'Captions, blogs & web copy', price: '$5' },
  { icon: 'accounts', title: ['Accounts', '& Reports'], sub: 'Bookkeeping, P&L & budgets', price: '$30' },
  { icon: 'inventory', title: ['Store &', 'Inventory'], sub: 'Stock, sales & KPI dashboards', price: '$30' },
  { icon: 'docs', title: ['Presen-', 'tations'], sub: 'Decks, profiles & proposals', price: '$30' },
  { icon: 'plan', title: ['Business', 'Plans'], sub: 'For startups & investors', price: null },
];
SERVICES[7].title = ['Pitch Decks', '& Docs'];

// ---------- shared: the violet glass knot ----------
function makeKnot() {
  const geo = new THREE.TorusKnotGeometry(3.0, 0.95, 360, 56, 2, 3);
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x8f74ff, metalness: 0.05, roughness: 0.08, transmission: 0.85, thickness: 2.2, ior: 1.42,
    attenuationColor: new THREE.Color(0x5b3fe0), attenuationDistance: 2.5,
    iridescence: 0.7, iridescenceIOR: 1.3, clearcoat: 1, clearcoatRoughness: 0.05,
    emissive: 0x2a1a8a, emissiveIntensity: 0.55, transparent: true,
  });
  return { mesh: new THREE.Mesh(geo, mat), geo, mat };
}

// soft round sprite for points
const dotTex = (() => {
  const c = makeCanvas(64, 64), g = c.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

// =====================================================================
// SCENE 1 — star dust forms the glass knot (0 – 5 s)
// =====================================================================
const S1 = { a: 0, b: 5.0, group: new THREE.Group(), bg: bgTexture(0.74, 0.22) };
{
  const g = S1.group; scene.add(g);
  const k = makeKnot(); S1.knot = k; g.add(k.mesh); k.mesh.position.set(5.2, 0.2, 0);
  // dust: start scattered, end on the knot surface
  const N = 5000, r = rng(7);
  const pos = k.geo.attributes.position, start = new Float32Array(N * 3), end = new Float32Array(N * 3), col = new Float32Array(N * 3), delay = new Float32Array(N);
  const palette = [new THREE.Color(C.lav2), new THREE.Color('#ffffff'), new THREE.Color(C.lav), new THREE.Color('#fcf6ba')];
  for (let i = 0; i < N; i++) {
    const vi = Math.floor(r() * pos.count);
    end[i * 3] = pos.getX(vi) * 1.02; end[i * 3 + 1] = pos.getY(vi) * 1.02; end[i * 3 + 2] = pos.getZ(vi) * 1.02;
    const th = r() * Math.PI * 2, ph = Math.acos(2 * r() - 1), rad = 14 + r() * 30;
    start[i * 3] = Math.sin(ph) * Math.cos(th) * rad; start[i * 3 + 1] = Math.cos(ph) * rad * 0.6; start[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * rad - 6;
    const c = palette[r() < 0.08 ? 3 : Math.floor(r() * 3)]; col.set([c.r, c.g, c.b], i * 3);
    delay[i] = r();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: 0.16, map: dotTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 1 });
  const pts = new THREE.Points(geo, mat); pts.position.copy(k.mesh.position); g.add(pts);
  Object.assign(S1, { pts, start, end, delay, N });
  // orbiting shapes (like the site hero)
  S1.orbiters = [];
  const shapes = [new THREE.OctahedronGeometry(0.42), new THREE.IcosahedronGeometry(0.36), new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.TorusGeometry(0.38, 0.12, 16, 40), new THREE.SphereGeometry(0.3, 32, 16)];
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 1, roughness: 0.22 });
  const violetMat = new THREE.MeshStandardMaterial({ color: 0x7b62f0, metalness: 0.3, roughness: 0.2, emissive: 0x3a24b0, emissiveIntensity: 0.6 });
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(shapes[i % shapes.length], i % 3 === 0 ? goldMat : violetMat);
    m.userData = { rad: 4.8 + (i % 3) * 0.7, sp: 0.35 + 0.08 * (i % 4), ph: i * 0.7, tilt: (i % 5 - 2) * 0.35 };
    g.add(m); S1.orbiters.push(m);
  }
}
S1.update = (t) => {
  const k = S1.knot;
  const form = easeInOut((t - 0.2) / 2.6);
  k.mesh.rotation.set(0.35 + t * 0.18, t * 0.42, 0.1);
  const show = smooth(1.7, 3.0, t);
  k.mesh.scale.setScalar(lerp(0.75, 1, easeOut((t - 1.5) / 2)));
  k.mat.opacity = show; k.mesh.visible = show > 0.01;
  const a = S1.pts.geometry.attributes.position.array;
  for (let i = 0; i < S1.N; i++) {
    const kk = easeInOut((form - S1.delay[i] * 0.3) / 0.7);
    const sw = (1 - kk) * 0.9;
    const x = lerp(S1.start[i * 3], S1.end[i * 3], kk), y = lerp(S1.start[i * 3 + 1], S1.end[i * 3 + 1], kk), z = lerp(S1.start[i * 3 + 2], S1.end[i * 3 + 2], kk);
    const ang = sw * (1.2 + t * 0.4);
    a[i * 3] = x * Math.cos(ang) - z * Math.sin(ang); a[i * 3 + 1] = y; a[i * 3 + 2] = x * Math.sin(ang) + z * Math.cos(ang);
  }
  S1.pts.geometry.attributes.position.needsUpdate = true;
  S1.pts.rotation.copy(k.mesh.rotation);
  S1.pts.material.opacity = lerp(1, 0.28, smooth(2.6, 3.6, t)) * smooth(0, 0.6, t);
  S1.pts.material.size = lerp(0.2, 0.09, smooth(2.0, 3.4, t));
  S1.orbiters.forEach((m) => {
    const u = m.userData, ang = u.ph + t * u.sp * 2;
    const appear = easeOut((t - 2.2 - u.ph * 0.08) / 1.2);
    m.position.set(5.6 + Math.cos(ang) * u.rad * 0.85, 0.2 + Math.sin(ang * 1.3) * 1.6 + u.tilt * Math.sin(ang), Math.sin(ang) * u.rad * 0.8);
    m.scale.setScalar(appear); m.rotation.set(t * 1.1 + u.ph, t * 0.9, 0);
  });
  const p = easeInOut(t / 5);
  camera.position.set(lerp(-2.6, -1.4, p), lerp(0.4, 0.9, p), lerp(30, 21, p));
  camera.lookAt(lerp(-1.6, -0.7, p), 0.1, 0);
};

// =====================================================================
// SCENE 2 — globe: Dhaka -> London & New York (5 – 11 s)
// =====================================================================
const S2 = { a: 5.0, b: 11.0, group: new THREE.Group(), bg: bgTexture(0.66, 0.5, '#33287f', 0.6) };
const GR = 7;
function latLon(lat, lon, r = GR) {
  const phi = (90 - lat) * Math.PI / 180, th = (lon + 180) * Math.PI / 180;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
}
const CITIES = {
  dhaka: { lat: 23.81, lon: 90.41, name: 'DHAKA', time: '9:00 AM', note: 'We start work' },
  london: { lat: 51.51, lon: -0.13, name: 'LONDON', time: '3:00 AM', note: '' },
  ny: { lat: 40.71, lon: -74.0, name: 'NEW YORK', time: '10:00 PM', note: '' },
};
{
  const g = S2.group; scene.add(g);
  S2.tilt = new THREE.Group(); S2.spin = new THREE.Group(); g.add(S2.tilt); S2.tilt.add(S2.spin);
  g.position.set(5.4, -0.3, 0);
  // sub-solar point at 03:00 UTC in December: lon 135E, lat -23
  const sun = latLon(-23, 135, 1).normalize();
  const globeMat = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: sun }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vObjN; varying vec2 vUv; varying vec3 vView;
      void main(){ vUv=uv; vObjN=normalize(position); vN=normalize(normalMatrix*normal);
      vec4 mv=modelViewMatrix*vec4(position,1.); vView=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uSun; varying vec3 vN; varying vec3 vObjN; varying vec2 vUv; varying vec3 vView;
      float grid(vec2 uv, vec2 n){ vec2 g=abs(fract(uv*n-.5)-.5)/fwidth(uv*n); return 1.-clamp(min(g.x,g.y),0.,1.); }
      void main(){
        float day=smoothstep(-.12,.25,dot(vObjN,uSun));
        vec3 night=vec3(.02,.018,.06), dayC=vec3(.17,.12,.46);
        vec3 col=mix(night,dayC,day);
        float l=grid(vUv,vec2(24.,12.));
        col+=l*mix(vec3(.2,.16,.5),vec3(.55,.46,.95),day)*.45;
        float term=exp(-pow(dot(vObjN,uSun)/.06,2.)); col+=term*vec3(.9,.75,.45)*.12;
        float fres=pow(1.-max(dot(vN,vView),0.),2.5); col+=fres*vec3(.5,.4,1.)*.55;
        gl_FragColor=vec4(col,1.);
      }`,
  });
  globeMat.extensions = { derivatives: true };
  S2.spin.add(new THREE.Mesh(new THREE.SphereGeometry(GR, 128, 64), globeMat));
  // atmosphere
  const atm = new THREE.Mesh(new THREE.SphereGeometry(GR * 1.05, 64, 32), new THREE.ShaderMaterial({
    transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vV; void main(){ float f=pow(1.-abs(dot(vN,vV)),3.); gl_FragColor=vec4(vec3(.42,.32,1.)*f*1.0,f); }`,
  }));
  g.add(atm);
  // dot shell (fibonacci)
  const N = 2600, dp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, rr = Math.sqrt(1 - y * y), th = i * 2.39996323;
    dp.set([Math.cos(th) * rr * GR * 1.012, y * GR * 1.012, Math.sin(th) * rr * GR * 1.012], i * 3);
  }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  S2.spin.add(new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.07, color: 0xb7a6ff, transparent: true, opacity: 0.45, map: dotTex, depthWrite: false })));
  // city pins
  S2.pins = {};
  for (const [id, c] of Object.entries(CITIES)) {
    const p = latLon(c.lat, c.lon, GR * 1.005);
    const pin = new THREE.Group(); pin.position.copy(p); pin.lookAt(p.clone().multiplyScalar(2));
    const isHome = id === 'dhaka';
    const dot = new THREE.Mesh(new THREE.SphereGeometry(isHome ? 0.16 : 0.12, 24, 12), new THREE.MeshBasicMaterial({ color: isHome ? 0xfcf6ba : 0xc4b6ff, toneMapped: false }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.3, 48), new THREE.MeshBasicMaterial({ color: isHome ? 0xe2c35a : 0x9a87eb, transparent: true, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 8), new THREE.MeshBasicMaterial({ color: isHome ? 0xfcf6ba : 0xc4b6ff, transparent: true, opacity: 0.7, toneMapped: false }));
    beam.rotation.x = Math.PI / 2; beam.position.z = 0.6;
    pin.add(dot, ring, beam); S2.spin.add(pin);
    S2.pins[id] = { pin, ring, anchor: p.clone().multiplyScalar(1.13), ...c };
  }
  // arcs
  const arcMat = (color) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uP: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color(color) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uP; uniform float uT; uniform vec3 uC; varying vec2 vUv;
      void main(){ float x=vUv.x; if(x>uP) discard;
        float head=exp(-pow((uP-x)*28.,2.));
        float pulse=smoothstep(.06,0.,abs(fract(x*2.-uT*.9)-.5)-.44);
        float a=.55+head*2.5+pulse*.8*step(.999,uP);
        gl_FragColor=vec4(uC*a,a); }`,
  });
  function arc(from, to, color) {
    const a = latLon(from.lat, from.lon, 1).normalize(), b = latLon(to.lat, to.lon, 1).normalize();
    const ang = a.angleTo(b), pts = [];
    for (let i = 0; i <= 80; i++) {
      const s = i / 80, v = new THREE.Vector3().copy(a).applyAxisAngle(new THREE.Vector3().crossVectors(a, b).normalize(), ang * s);
      pts.push(v.multiplyScalar(GR * (1.01 + Math.sin(Math.PI * s) * ang * 0.2)));
    }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.045, 8), arcMat(color));
    S2.spin.add(m); return m;
  }
  S2.arcL = arc(CITIES.dhaka, CITIES.london, 0xe2c35a);
  S2.arcN = arc(CITIES.dhaka, CITIES.ny, 0xc4b6ff);
  // stars
  const sN = 1500, sp = new Float32Array(sN * 3), r = rng(3);
  for (let i = 0; i < sN; i++) sp.set([(r() - 0.5) * 160, (r() - 0.5) * 90, -30 - r() * 60], i * 3);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.25, map: dotTex, color: 0xc4b6ff, transparent: true, opacity: 0.6, depthWrite: false }));
  stars.position.x = -3.2; g.add(stars);
}
const facing = (lon, lat) => { const v = latLon(lat, lon, 1); return -Math.atan2(v.x, v.z); };
S2.update = (t) => {
  const lt = t - S2.a;
  // turn the globe from Dhaka westwards to the Atlantic
  const lon = lerp(88, 10, easeInOut((lt - 0.6) / 4.6));
  S2.spin.rotation.y = facing(lon, 0);
  S2.tilt.rotation.x = lerp(0.42, 0.6, easeInOut(lt / 6));
  S2.group.rotation.z = 0.05;
  S2.arcL.material.uniforms.uP.value = easeInOut((lt - 1.0) / 1.9); S2.arcL.material.uniforms.uT.value = t;
  S2.arcN.material.uniforms.uP.value = easeInOut((lt - 1.5) / 2.4); S2.arcN.material.uniforms.uT.value = t;
  for (const p of Object.values(S2.pins)) {
    const k = (t * 0.8 + (p.name.length * 0.13)) % 1;
    p.ring.scale.setScalar(1 + k * 2.4); p.ring.material.opacity = (1 - k) * 0.9;
  }
  const s = lerp(0.9, 1.0, easeOut(lt / 1.2));
  S2.group.scale.setScalar(s);
  camera.position.set(lerp(-0.2, 0.6, lt / 6), lerp(0.5, 0.2, lt / 6), lerp(32, 29, easeInOut(lt / 6)));
  camera.lookAt(0.6, 0, 0);
};

// =====================================================================
// SCENE 3 — services ring (11 – 19.5 s)
// =====================================================================
const S3 = { a: 11.0, b: 19.5, group: new THREE.Group(), bg: bgTexture(0.5, 0.62, '#2a2166', 0.55) };
function serviceCard(s, i) {
  const cw = 640, ch = 840, c = makeCanvas(cw, ch), g = c.getContext('2d');
  roundRect(g, 4, 4, cw - 8, ch - 8, 30); g.save(); g.clip();
  const lg = g.createLinearGradient(0, 0, cw * 0.4, ch); lg.addColorStop(0, C.card1); lg.addColorStop(1, C.card2);
  g.fillStyle = lg; g.fillRect(0, 0, cw, ch); stripes(g, cw, ch, 0.05, 14);
  const glow = g.createRadialGradient(cw * 0.8, 0, 0, cw * 0.8, 0, cw); glow.addColorStop(0, 'rgba(104,74,228,.35)'); glow.addColorStop(1, 'rgba(104,74,228,0)');
  g.fillStyle = glow; g.fillRect(0, 0, cw, ch); g.restore();
  roundRect(g, 4, 4, cw - 8, ch - 8, 30); g.lineWidth = 3; g.strokeStyle = '#3d2f8a'; g.stroke();
  roundRect(g, 56, 56, 120, 120, 18); g.fillStyle = '#221c48'; g.fill(); g.strokeStyle = '#3a3270'; g.lineWidth = 2; g.stroke();
  drawIcon(g, ICONS[s.icon], 80, 80, 72, C.gold, 1.7);
  g.font = '600 30px Outfit'; g.fillStyle = C.mute; g.textAlign = 'right'; g.fillText(`/ 0${i + 1}.`, cw - 56, 100);
  g.textAlign = 'left'; g.font = '800 74px Outfit';
  g.fillStyle = goldGrad(g, 56, 300, 560, 460);
  s.title.forEach((ln, j) => g.fillText(ln, 56, 320 + j * 82));
  g.font = '500 31px Manrope'; g.fillStyle = C.mute; g.fillText(s.sub, 56, 500);
  g.fillStyle = '#2d2660'; g.fillRect(56, 600, cw - 112, 2);
  if (s.price) {
    g.font = '700 26px Manrope'; g.fillStyle = C.lav2; g.fillText('FROM', 56, 680);
    g.font = '800 120px Outfit'; g.fillStyle = goldGrad(g, 56, 680, 400, 790); g.fillText(s.price, 56, 790);
  } else {
    g.font = '700 26px Manrope'; g.fillStyle = C.lav2; g.fillText('PRICING', 56, 680);
    g.font = '800 78px Outfit'; g.fillStyle = goldGrad(g, 56, 700, 560, 780); g.fillText('Custom quote', 56, 776);
  }
  return canvasTex(c);
}
{
  const g = S3.group; scene.add(g);
  S3.ring = new THREE.Group(); g.add(S3.ring);
  S3.cards = [];
  const n = SERVICES.length, R = 8.2;
  const backMat = new THREE.MeshStandardMaterial({ color: 0x16132c, metalness: 0.4, roughness: 0.35, emissive: 0x0d0a24 });
  SERVICES.forEach((s, i) => {
    const holder = new THREE.Group(), a = (i / n) * Math.PI * 2;
    holder.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); holder.rotation.y = a;
    const front = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.2), new THREE.MeshBasicMaterial({ map: serviceCard(s, i), transparent: true, toneMapped: false }));
    front.position.z = 0.04;
    const back = new THREE.Mesh(new THREE.BoxGeometry(3.12, 4.12, 0.06), backMat);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 4.7), new THREE.MeshBasicMaterial({ map: dotTex, color: 0x7b62f0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    glow.position.z = -0.08;
    holder.add(glow, back, front); S3.ring.add(holder); S3.cards.push({ holder, glow, a });
  });
  // center: a small knot + floor glow
  const k = makeKnot(); S3.knot = k; k.mesh.scale.setScalar(0.55); k.mesh.position.y = 0.3; g.add(k.mesh);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshBasicMaterial({ map: dotTex, color: 0x684ae4, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -2.6; g.add(floor);
  const fr = new THREE.Mesh(new THREE.RingGeometry(8.1, 8.16, 128), new THREE.MeshBasicMaterial({ color: 0x9a87eb, transparent: true, opacity: 0.5, side: THREE.DoubleSide, toneMapped: false }));
  fr.rotation.x = -Math.PI / 2; fr.position.y = -2.55; g.add(fr);
}
S3.update = (t) => {
  const lt = t - S3.a, n = SERVICES.length, step = 0.86, t0 = 0.55;
  const raw = clamp((lt - t0) / step, 0, n - 1 + 0.0001);
  const i = Math.floor(raw), f = raw - i;
  const pIdx = i + easeInOut(smooth(0.45, 1, f));
  const intro = 1 - easeOut(lt / 1.2);
  S3.ring.rotation.y = -(pIdx / n) * Math.PI * 2 + intro * 1.2;
  S3.cards.forEach((c, k) => {
    const d = Math.abs(((k - pIdx) % n + n + n / 2) % n - n / 2);
    const focus = 1 - smooth(0, 0.9, d);
    c.holder.scale.setScalar(1 + focus * 0.14);
    c.holder.position.y = focus * 0.35;
    c.glow.material.opacity = focus * 0.9;
  });
  S3.knot.mesh.rotation.set(t * 0.3, t * 0.5, 0);
  camera.position.set(Math.sin(lt * 0.08) * 1.5, lerp(3.6, 2.6, easeInOut(lt / 8)), lerp(22.5, 19.6, easeInOut(lt / 8)));
  camera.lookAt(0, 0.6, 3);
};

// =====================================================================
// SCENE 4 — pricing (19.5 – 24.5 s)
// =====================================================================
const S4 = { a: 19.5, b: 24.5, group: new THREE.Group(), bg: bgTexture(0.5, 0.42, '#3a2c8c', 0.6) };
let FONT = null;
const goldMat3D = new THREE.MeshStandardMaterial({ color: 0xe0b84a, metalness: 1, roughness: 0.18, envMapIntensity: 1.4 });
const goldSide = new THREE.MeshStandardMaterial({ color: 0x9c7424, metalness: 1, roughness: 0.3 });
function priceCard(top, lines, foot, highlight) {
  const cw = 900, ch = 1080, c = makeCanvas(cw, ch), g = c.getContext('2d');
  roundRect(g, 4, 4, cw - 8, ch - 8, 34); g.save(); g.clip();
  if (highlight) { const hg = g.createLinearGradient(0, 0, cw * 0.5, ch); hg.addColorStop(0, '#4a33c4'); hg.addColorStop(1, '#241a6a'); g.fillStyle = hg; g.fillRect(0, 0, cw, ch); }
  else { const lg = g.createLinearGradient(0, 0, cw * 0.4, ch); lg.addColorStop(0, C.card1); lg.addColorStop(1, C.card2); g.fillStyle = lg; g.fillRect(0, 0, cw, ch); }
  stripes(g, cw, ch, highlight ? 0.08 : 0.05, 16); g.restore();
  roundRect(g, 4, 4, cw - 8, ch - 8, 34); g.lineWidth = 4; g.strokeStyle = highlight ? '#8f74ff' : '#3d2f8a'; g.stroke();
  g.font = '700 34px Manrope'; g.fillStyle = highlight ? '#efeaff' : C.lav2; g.letterSpacing = '6px'; g.fillText(top, 70, 120); g.letterSpacing = '0px';
  g.font = '700 38px Manrope'; g.fillStyle = highlight ? '#ffffff' : C.mute; g.fillText('from', 70, 250);
  g.font = '500 36px Manrope'; g.fillStyle = highlight ? '#efeaff' : C.mute;
  lines.forEach((ln, j) => g.fillText(ln, 70, 790 + j * 54));
  g.fillStyle = highlight ? 'rgba(255,255,255,.35)' : '#2d2660'; g.fillRect(70, 900, cw - 140, 2);
  g.font = '800 40px Outfit'; g.fillStyle = highlight ? '#ffffff' : goldGrad(g, 70, 940, 600, 990); g.fillText(foot, 70, 980);
  return canvasTex(c);
}
function build3DText(str, size, depth, mats, spacing = 0) {
  const grp = new THREE.Group(), res = FONT.data.resolution, letters = [];
  let x = 0;
  for (const ch of str) {
    const glyph = FONT.data.glyphs[ch];
    if (ch !== ' ') {
      const geo = new TextGeometry(ch, { font: FONT, size, depth, curveSegments: 10, bevelEnabled: true, bevelThickness: depth * 0.18, bevelSize: size * 0.018, bevelSegments: 4 });
      geo.computeBoundingBox();
      const w = geo.boundingBox.max.x - geo.boundingBox.min.x;
      geo.translate(-geo.boundingBox.min.x - w / 2, 0, -depth / 2);
      const m = new THREE.Mesh(geo, mats(letters.length, ch));
      m.userData.home = new THREE.Vector3(x + geo.boundingBox.min.x + w / 2 + w / 2 - w / 2, 0, 0);
      const home = x + (glyph.x_min * size / res) + w / 2;
      m.userData.home = new THREE.Vector3(home, 0, 0);
      m.position.copy(m.userData.home); grp.add(m); letters.push(m);
    }
    x += glyph.ha * size / res + spacing;
  }
  letters.forEach((m) => { m.userData.home.x -= x / 2; m.position.copy(m.userData.home); });
  grp.userData = { letters, width: x };
  return grp;
}
S4.build = () => {
  const g = S4.group; scene.add(g);
  S4.cards = [];
  const defs = [
    { top: 'PAY PER JOB', lines: ['One Reel, one landing page,', 'one report. Pay once.'], foot: 'No contract', hi: false, price: '$5', unit: '' },
    { top: 'MONTHLY PACKAGES', lines: ['Video, social, ads, web', 'and reports, every month.'], foot: 'Starter · Growth · Pro', hi: true, price: '$40', unit: '/mo' },
  ];
  defs.forEach((d, i) => {
    const holder = new THREE.Group();
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 7.2), new THREE.MeshBasicMaterial({ map: priceCard(d.top, d.lines, d.foot, d.hi), transparent: true, toneMapped: false }));
    const back = new THREE.Mesh(new THREE.BoxGeometry(5.92, 7.12, 0.1), new THREE.MeshStandardMaterial({ color: 0x16132c, metalness: 0.4, roughness: 0.35 }));
    back.position.z = -0.07;
    const price = build3DText(d.price, 1.9, 0.5, () => [goldMat3D, goldSide]);
    price.position.set(-2.55 + price.userData.width / 2, -0.55, 0.42);
    holder.add(back, panel, price);
    if (d.unit) {
      const u = build3DText(d.unit, 0.62, 0.2, () => [goldMat3D, goldSide]);
      u.position.set(-2.55 + price.userData.width + 0.15 + u.userData.width / 2, -0.55, 0.4); holder.add(u);
    }
    holder.userData.baseX = i === 0 ? -3.4 : 3.4;
    g.add(holder); S4.cards.push(holder);
  });
  // gold dust
  const N = 900, p = new Float32Array(N * 3), r = rng(11);
  for (let i = 0; i < N; i++) p.set([(r() - 0.5) * 34, (r() - 0.5) * 20, -8 + r() * 12], i * 3);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  S4.dust = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.12, map: dotTex, color: 0xfcf6ba, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  g.add(S4.dust);
};
S4.update = (t) => {
  const lt = t - S4.a;
  S4.cards.forEach((h, i) => {
    const k = backOut((lt - 0.15 - i * 0.22) / 0.9);
    h.position.set(h.userData.baseX * lerp(1.6, 1, easeOut((lt - i * 0.22) / 0.9)), lerp(-6, 0.4, k) + Math.sin(t * 1.3 + i) * 0.08, 0);
    h.rotation.set(lerp(0.5, 0, k) , lerp(i ? -1.2 : 1.2, i ? -0.16 : 0.16, easeOut((lt - 0.15 - i * 0.22) / 1.1)), 0);
  });
  S4.dust.rotation.y = t * 0.03; S4.dust.position.y = Math.sin(t * 0.5) * 0.3;
  sweep.intensity = lt > 0 && lt < 5 ? 55 : 0;
  sweep.position.set(lerp(-12, 12, easeInOut((lt - 1.0) / 2.6)), 2.5, 4.5);
  camera.position.set(lerp(-1.2, 1.0, easeInOut(lt / 5)), lerp(0.4, 0.9, lt / 5), lerp(19.5, 17.0, easeInOut(lt / 5)));
  camera.lookAt(0, 0.35, 0);
};

// =====================================================================
// SCENE 5 — logo + call to action (24.5 – 30 s)
// =====================================================================
const S5 = { a: 24.5, b: 30.01, group: new THREE.Group(), bg: bgTexture(0.5, 0.36, '#3a2c8c', 0.62) };
S5.build = () => {
  const g = S5.group; scene.add(g);
  const k = makeKnot(); S5.knot = k; k.mesh.position.set(0, 3.95, -0.5); k.mesh.scale.setScalar(0.36); k.mat.emissiveIntensity = 0.35; g.add(k.mesh);
  const white = new THREE.MeshStandardMaterial({ color: 0xdcd6f5, metalness: 0.45, roughness: 0.3 });
  const whiteSide = new THREE.MeshStandardMaterial({ color: 0x7b62f0, metalness: 0.4, roughness: 0.3, emissive: 0x2a1a8a, emissiveIntensity: 0.6 });
  const violet = new THREE.MeshStandardMaterial({ color: 0x9a87eb, metalness: 0.35, roughness: 0.25, emissive: 0x4a32c8, emissiveIntensity: 0.35 });
  const violetSide = new THREE.MeshStandardMaterial({ color: 0x4b32c0, metalness: 0.4, roughness: 0.3, emissive: 0x2a1a8a, emissiveIntensity: 0.8 });
  S5.logo = build3DText('DHAKA TECH', 1.38, 0.45, (i) => (i < 5 ? [white, whiteSide] : [violet, violetSide]), 0.06);
  S5.logo.position.set(0, 0.95, 0); g.add(S5.logo);
  // particle halo
  const N = 1800, p = new Float32Array(N * 3), r = rng(21);
  for (let i = 0; i < N; i++) { const a = r() * Math.PI * 2, rad = 7 + r() * 16; p.set([Math.cos(a) * rad, (r() - 0.5) * 14, -10 + Math.sin(a) * rad * 0.4], i * 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  S5.dust = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.13, map: dotTex, color: 0xc4b6ff, transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending }));
  g.add(S5.dust);
};
S5.update = (t) => {
  const lt = t - S5.a;
  S5.knot.mesh.rotation.set(0.3 + t * 0.15, t * 0.35, 0);
  S5.knot.mat.opacity = smooth(0, 0.8, lt);
  S5.knot.mesh.scale.setScalar(0.36 * backOut((lt - 0.05) / 0.8));
  S5.logo.userData.letters.forEach((m, i) => {
    const k = easeOut((lt - 0.15 - i * 0.06) / 0.85);
    m.position.set(m.userData.home.x, m.userData.home.y + (1 - k) * -1.2, lerp(9, 0, k));
    m.rotation.set((1 - k) * -1.4, (1 - k) * 0.8, 0);
    m.visible = k > 0.001;
  });
  sweep.intensity = 70 * smooth(1.2, 1.5, lt) * (1 - smooth(2.6, 3.0, lt));
  sweep.position.set(lerp(-9, 9, easeInOut((lt - 1.2) / 1.8)), 3.2, 3.5);
  S5.dust.rotation.y = t * 0.04;
  camera.position.set(0, lerp(0.9, 0.5, easeOut(lt / 5.5)), lerp(19.5, 16.2, easeOut(lt / 5.5)));
  camera.lookAt(0, 0.3, 0);
};

const SCENES = [S1, S2, S3, S4, S5];

// =====================================================================
// 2D overlay (text, labels, transitions) — composited over the 3D frame
// =====================================================================
const out = document.getElementById('out');
const ctx = out.getContext('2d');

function eyebrow(str, x, y, a, color = C.lav2) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.font = '700 22px Manrope'; ctx.letterSpacing = '7px'; ctx.fillStyle = color;
  const off = (1 - a) * 18; ctx.fillRect(x, y - 8, 46 * a, 3); ctx.fillText(str, x + 64, y); ctx.restore();
  void off;
}
// headline lines: [{text, gold}] revealed line by line
function headline(lines, x, y, t, a0, a1, size = 86, align = 'left') {
  lines.forEach((ln, i) => {
    const s = a0 + i * 0.14, v = cue(t, s, a1, 0.55, 0.35);
    if (v <= 0) return;
    const k = easeOut((t - s) / 0.7);
    ctx.save();
    ctx.font = `800 ${ln.size || size}px Outfit`; ctx.textAlign = align; ctx.letterSpacing = '-1px';
    const ly = y + i * (ln.size || size) * 1.08, w = ctx.measureText(ln.text).width;
    const left = align === 'center' ? x - w / 2 : x;
    ctx.beginPath(); ctx.rect(left - 20, ly - (ln.size || size) * 1.05, w + 40, (ln.size || size) * 1.35); ctx.clip();
    ctx.globalAlpha = v;
    ctx.translate(0, (1 - k) * (ln.size || size) * 0.9);
    ctx.shadowColor = 'rgba(8,6,20,.6)'; ctx.shadowBlur = 24;
    ctx.fillStyle = ln.gold ? goldGrad(ctx, left, ly - size, left + w, ly) : (ln.color || C.ink);
    ctx.fillText(ln.text, x, ly);
    ctx.restore();
  });
}
function body(str, x, y, a, size = 28, color = C.mute, align = 'left', font = 'Manrope', weight = 500) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.font = `${weight} ${size}px ${font}`; ctx.fillStyle = color; ctx.textAlign = align;
  ctx.fillText(str, x, y + (1 - a) * 14); ctx.restore();
}
function brandMark(x, y, a, size = 26) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; ctx.font = `800 ${size}px Outfit`; ctx.letterSpacing = '2px';
  ctx.fillStyle = '#d9d5ea'; ctx.fillText('DHAKA', x, y);
  const w = ctx.measureText('DHAKA ').width; ctx.fillStyle = C.lav; ctx.fillText('TECH', x + w, y);
  ctx.font = `600 ${Math.round(size * 0.42)}px Manrope`; ctx.letterSpacing = `${Math.round(size * 0.28)}px`; ctx.fillStyle = '#a9a4c2';
  ctx.fillText('AGENCY', x, y + size * 0.78); ctx.restore();
}
const projV = new THREE.Vector3();
function project(obj, local) {
  projV.copy(local); obj.localToWorld(projV); projV.project(camera);
  return { x: (projV.x * 0.5 + 0.5) * W, y: (-projV.y * 0.5 + 0.5) * H, z: projV.z };
}
const camDir = new THREE.Vector3(), tmpN = new THREE.Vector3(), tmpP = new THREE.Vector3();
const tkAlpha = (t) => cue(t, S2.a + 3.3, S2.b - 0.15, 0.5, 0.3);
function cityLabel(p, t, start) {
  // only when the pin faces the camera
  p.pin.getWorldPosition(tmpP); tmpN.copy(tmpP).sub(S2.group.getWorldPosition(new THREE.Vector3())).normalize();
  camDir.copy(camera.position).sub(tmpP).normalize();
  const face = smooth(0.15, 0.45, tmpN.dot(camDir));
  const a = face * cue(t, start, S2.b - 0.15, 0.5, 0.3);
  if (a <= 0.01) return;
  const s = project(S2.spin, p.anchor), d = project(S2.spin, p.pin.position);
  const home = p.name === 'DHAKA';
  const lx = s.x + 36, ly = s.y - 46;
  ctx.save(); ctx.globalAlpha = a;
  ctx.strokeStyle = home ? 'rgba(226,195,90,.85)' : 'rgba(196,182,255,.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(s.x, s.y - 30); ctx.lineTo(lx, ly + 10); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(12,10,30,.72)'; roundRect(ctx, lx - 16, ly - 38, 270, tkAlpha(t) > 0 ? 92 : 52, 8); ctx.fill();
  ctx.font = '800 34px Outfit'; ctx.letterSpacing = '3px';
  ctx.fillStyle = home ? goldGrad(ctx, lx, ly - 30, lx + 200, ly) : C.ink;
  ctx.fillText(p.name, lx, ly);
  const tk = cue(t, S2.a + 3.3, S2.b - 0.15, 0.5, 0.3);
  if (tk > 0) {
    ctx.globalAlpha = a * tk; ctx.letterSpacing = '1px'; ctx.font = '700 26px Manrope';
    ctx.fillStyle = home ? '#fcf6ba' : C.lav2;
    ctx.fillText(`${p.time}${home ? '  ·  DAY' : '  ·  NIGHT'}`, lx, ly + 36);
  }
  ctx.restore();
}
function vignette() {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 1.05);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(4,3,12,.62)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function whip(t, at) {
  const d = t - at; if (Math.abs(d) > 0.3) return;
  const k = (d + 0.3) / 0.6;
  ctx.save();
  const x = lerp(-W * 0.6, W * 1.6, k);
  const g = ctx.createLinearGradient(x - 520, 0, x + 520, 0);
  g.addColorStop(0, 'rgba(104,74,228,0)'); g.addColorStop(0.42, 'rgba(143,116,255,.55)'); g.addColorStop(0.5, 'rgba(236,233,255,.85)'); g.addColorStop(0.58, 'rgba(143,116,255,.55)'); g.addColorStop(1, 'rgba(104,74,228,0)');
  ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.setTransform(1, 0, -0.35, 1, 200, 0); ctx.fillRect(-400, 0, W + 800, H);
  ctx.restore();
  ctx.save(); ctx.globalAlpha = 0.35 * (1 - Math.abs(d) / 0.3); ctx.fillStyle = '#0c0d12'; ctx.fillRect(0, 0, W, H); ctx.restore();
}
function ctaPill(cx, y, a, t) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const label = 'Get a free quote on WhatsApp';
  ctx.font = '800 34px Outfit'; ctx.letterSpacing = '1px';
  const tw = ctx.measureText(label).width, w = tw + 150, h = 84, x = cx - w / 2, yy = y + (1 - a) * 20;
  // pulse ring (like the site's floating button)
  const pk = (t * 0.6) % 1;
  ctx.save(); ctx.globalAlpha = a * (1 - pk) * 0.8; ctx.strokeStyle = '#8f74ff'; ctx.lineWidth = 3;
  roundRect(ctx, x - pk * 30, yy - pk * 14, w + pk * 60, h + pk * 28, 10 + pk * 6); ctx.stroke(); ctx.restore();
  ctx.shadowColor = 'rgba(104,74,228,.8)'; ctx.shadowBlur = 40;
  roundRect(ctx, x, yy, w, h, 8); ctx.fillStyle = C.violet; ctx.fill(); ctx.shadowBlur = 0;
  ctx.save(); roundRect(ctx, x, yy, w, h, 8); ctx.clip(); ctx.translate(x, yy); stripes(ctx, w, h, 0.09, 10); ctx.restore();
  roundRect(ctx, x, yy, w, h, 8); ctx.strokeStyle = '#9a87eb'; ctx.lineWidth = 2; ctx.stroke();
  drawIcon(ctx, ICONS.chat, x + 38, yy + 21, 42, '#ffffff', 2);
  ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle'; ctx.fillText(label, x + 100, yy + h / 2 + 2);
  ctx.restore();
}

function overlay(t) {
  vignette();
  // --- S1
  eyebrow('DHAKA TECH AGENCY', 140, 410, cue(t, 0.9, 4.75));
  headline([{ text: 'Your digital team.' }, { text: 'On demand.', gold: true }], 140, 520, t, 1.2, 4.8, 104);
  body('Video · Marketing · Websites · Automation · Reports', 142, 735, cue(t, 2.2, 4.75), 28, C.mute);
  // --- S2
  eyebrow('BASED IN DHAKA, BANGLADESH', 120, 168, cue(t, 5.5, 10.85));
  headline([{ text: 'Working for businesses' }, { text: 'in the US & UK.', gold: true }], 120, 268, t, 5.7, 8.55, 70);
  headline([{ text: 'Your night is' }, { text: 'our working day.', gold: true }], 120, 268, t, 8.6, 10.85, 70);
  if (t > S2.a && t < S2.b) for (const id of ['dhaka', 'london', 'ny']) cityLabel(S2.pins[id], t, S2.a + (id === 'dhaka' ? 0.6 : id === 'london' ? 2.1 : 2.8));
  body('Brief us before bed. Wake up to progress.', 122, 940, cue(t, 8.9, 10.85), 30, C.mute);
  // --- S3
  eyebrow('WHAT WE DO', 120, 132, cue(t, 11.3, 19.35));
  headline([{ text: 'Everything your business' }, { text: 'needs online.', gold: true }], 120, 222, t, 11.5, 19.35, 62);
  body('Pay per job, or hand it all to us every month.', 960, 1010, cue(t, 12.6, 19.35), 28, C.mute, 'center');
  // --- S4
  eyebrow('SIMPLE PRICING IN US DOLLARS', 960 - 250, 128, cue(t, 19.8, 24.35));
  headline([{ text: 'Clear prices. No surprises.' }], 960, 948, t, 20.6, 24.35, 64, 'center');
  body('We quote up front, then we deliver. Revisions until you are happy.', 960, 1006, cue(t, 21.2, 24.35), 28, C.mute, 'center');
  // brand bug (scenes 2–4)
  brandMark(1690, 78, cue(t, 5.4, 24.4) * 0.9, 26);
  // --- S5
  const a5 = cue(t, 25.6, 31, 0.6);
  if (a5 > 0) {
    ctx.save(); ctx.globalAlpha = a5; ctx.font = '700 26px Manrope'; ctx.letterSpacing = '22px'; ctx.fillStyle = '#c9c5da'; ctx.textAlign = 'center';
    ctx.fillText('AGENCY', 960 + 11, 545); ctx.restore();
  }
  body('Your digital team for every part of your business', 960, 620, cue(t, 26.0, 31, 0.6), 32, C.ink, 'center', 'Manrope', 500);
  ctaPill(960, 680, cue(t, 26.6, 31, 0.5), t);
  body('+880 1999 893812', 960, 845, cue(t, 27.1, 31, 0.5), 40, '#e2c35a', 'center', 'Outfit', 800);
  body('Quick quotes on WhatsApp  ·  Prices from $5', 960, 895, cue(t, 27.4, 31, 0.5), 26, '#a9a4c2', 'center');
  // transitions
  for (const at of [5.0, 11.0, 19.5, 24.5]) whip(t, at);
  // fade in from black
  if (t < 0.6) { ctx.fillStyle = `rgba(0,0,0,${1 - smooth(0, 0.6, t)})`; ctx.fillRect(0, 0, W, H); }
}

// =====================================================================
// frame driver
// =====================================================================
function setTime(t) {
  let active = SCENES[SCENES.length - 1];
  for (const s of SCENES) { s.group.visible = t >= s.a && t < s.b; if (s.group.visible) active = s; }
  active.group.visible = true;
  sweep.intensity = 0;
  scene.background = active.bg;
  active.update(t);
}

window.renderFrame = (t, quality = 0.93) => {
  setTime(t);
  composer.render();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(glCanvas, 0, 0);
  overlay(t);
  return out.toDataURL('image/jpeg', quality);
};

async function init() {
  await Promise.all([
    document.fonts.load('800 40px Outfit'), document.fonts.load('600 40px Outfit'), document.fonts.load('900 40px Outfit'),
    document.fonts.load('500 20px Manrope'), document.fonts.load('700 20px Manrope'),
  ]);
  FONT = await new FontLoader().loadAsync('./fonts/outfit-800.typeface.json');
  // card textures were drawn before fonts loaded on first pass: rebuild them now
  S3.cards.forEach((c, i) => { c.holder.children[2].material.map = serviceCard(SERVICES[i], i); });
  S4.build(); S5.build();
  // warm up shaders for every scene
  for (const t of [0.5, 3, 7, 13, 21, 26]) { setTime(t); composer.render(); }
  window.DURATION = DURATION;
  window.ready = true;
  // live preview when opened in a browser
  if (!new URLSearchParams(location.search).has('capture')) {
    const t0 = performance.now();
    const loop = () => { window.renderFrame(((performance.now() - t0) / 1000) % DURATION); requestAnimationFrame(loop); };
    loop();
  }
}
init();
