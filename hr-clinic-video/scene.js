// HR Clinic BD · "ভালো কর্মী টিকছে না? যে ৩টা ভুল সব মালিক করেন"
// A 3D motion explainer driven by the voiceover timing. Every frame is a pure function of time:
// window.renderFrame(t) draws frame t and returns a JPEG data URL.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { PLAN, SCENES } from './plan.js';

const W = 1920, H = 1080, PXU = 110; // canvas pixels per world unit for text planes
const COL = { navy: '#0b1d3a', navy2: '#06122a', blue: '#2f6bff', blue2: '#6ea0ff', gold: '#e6bd62', gold2: '#f6dc98', red: '#ff4d5e', green: '#34d399', white: '#ffffff', mute: '#b9c6e4', amber: '#ffb547' };
const GOLD = [[0, '#c9952f'], [0.35, '#f8e2a0'], [0.6, '#d9a845'], [1, '#f1d48a']];
const BN = 'Hind Siliguri';

// ---------- helpers ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const easeOut = (k) => 1 - Math.pow(1 - clamp(k), 3);
const easeInOut = (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const backOut = (k) => { k = clamp(k); const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const bnNum = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);

// ---------- renderer ----------
const glCanvas = document.createElement('canvas'); glCanvas.width = W; glCanvas.height = H;
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, W / H, 0.1, 400);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const composer = new EffectComposer(renderer);
composer.setPixelRatio(1); composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.6, 0.45, 1.0));
composer.addPass(new OutputPass());
scene.add(new THREE.AmbientLight(0x8fb0ff, 0.5));
const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(5, 8, 10); scene.add(key);
const rimL = new THREE.DirectionalLight(0x4f7dff, 2.5); rimL.position.set(-8, 3, -6); scene.add(rimL);

// ---------- canvas utilities ----------
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }
function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function goldGrad(g, x0, y0, x1, y1) { const gr = g.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of GOLD) gr.addColorStop(o, c); return gr; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
const measureCtx = mkCanvas(4, 4).getContext('2d');
function measure(text, font) { measureCtx.font = font; return measureCtx.measureText(text).width; }
function planeFromCanvas(c, opts = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(c.width / PXU, c.height / PXU),
    new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide }));
  m.userData.w = c.width / PXU; m.userData.h = c.height / PXU; m.renderOrder = opts.order || 2;
  return m;
}
// one line of text as a plane; style: white | gold | blue | red | mute
function textLine(str, size, style = 'white', weight = 700, font = BN, extra = {}) {
  const f = `${weight} ${size}px "${font}"`, ls = extra.ls || 0;
  const w = measure(str, f) + str.length * ls + size * 0.6, h = size * 1.75;
  const c = mkCanvas(w, h), g = c.getContext('2d');
  g.font = f; g.textBaseline = 'middle'; g.letterSpacing = `${ls}px`;
  const x = size * 0.3, y = h * 0.54;
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = size * 0.25; g.shadowOffsetY = size * 0.06;
  g.fillStyle = style === 'gold' ? goldGrad(g, 0, 0, w, h) : COL[style] || style;
  g.fillText(str, x, y);
  return planeFromCanvas(c);
}
function pill(str, { size = 44, fg = COL.white, bg = 'rgba(20,45,95,.85)', border = 'rgba(110,160,255,.55)', icon = null, iconColor = COL.gold, weight = 600, padX = 38 } = {}) {
  const f = `${weight} ${size}px "${BN}"`;
  const iw = icon ? size * 1.2 : 0, w = measure(str, f) + padX * 2 + iw, h = size * 2.0;
  const c = mkCanvas(w + 8, h + 8), g = c.getContext('2d');
  rr(g, 4, 4, w, h, h / 2); g.fillStyle = bg; g.fill(); g.lineWidth = 3; g.strokeStyle = border; g.stroke();
  g.font = f; g.textBaseline = 'middle'; g.fillStyle = fg;
  if (icon) { g.save(); g.fillStyle = iconColor; g.font = `700 ${size}px "${BN}"`; g.fillText(icon, 4 + padX * 0.8, 4 + h * 0.53); g.restore(); }
  g.fillText(str, 4 + padX + iw, 4 + h * 0.54);
  return planeFromCanvas(c);
}
// kicker (gold dash + small text) + headline lines, left aligned; returns group with per-line children
function textBlock(kicker, lines, { size = 96, x = 0, y = 0, align = 'left', gap = 1.12, secondGold = true } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, 0);
  const items = [];
  let cy = 0;
  if (kicker) {
    const k = textLine(`— ${kicker}`, Math.round(size * 0.44), 'gold', 600);
    items.push(k); cy -= k.userData.h * 0.55;
  }
  lines.forEach((ln, i) => {
    const m = textLine(ln, size, secondGold && i === lines.length - 1 && lines.length > 1 ? 'gold' : 'white', 700);
    cy -= (i === 0 && !kicker ? 0 : m.userData.h * 0.5); m.userData.cy = cy; items.push(m); cy -= m.userData.h * 0.5 * gap;
    void i;
  });
  let yy = 0;
  items.forEach((m, i) => {
    if (i === 0 && kicker) { m.userData.cy = -m.userData.h * 0.5; yy = -m.userData.h; }
    else { m.userData.cy = yy - m.userData.h * 0.5; yy -= m.userData.h * (gap - 0.12); }
    const ox = align === 'left' ? m.userData.w / 2 : align === 'right' ? -m.userData.w / 2 : 0;
    m.position.set(ox, m.userData.cy, 0); m.userData.home = m.position.clone(); g.add(m);
  });
  const total = -yy;
  g.children.forEach((m) => { m.position.y += total / 2; m.userData.home.y += total / 2; });
  g.userData.lines = items; g.userData.height = total;
  return g;
}
function animateLines(block, lt, delay = 0.15, stagger = 0.12) {
  block.userData.lines.forEach((m, i) => {
    const k = easeOut((lt - delay - i * stagger) / 0.6);
    m.position.y = m.userData.home.y - (1 - k) * 0.5; m.material.opacity = k * (m.userData.op ?? 1);
  });
}
// opacity for a whole group (multiplies each material's base opacity)
function setOpacity(obj, a) {
  obj.traverse((o) => {
    if (!o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((m) => { if (m.userData.base === undefined) m.userData.base = m.opacity; m.transparent = true; m.opacity = m.userData.base * a; });
    o.visible = a > 0.002;
  });
}
const dotTex = (() => {
  const c = mkCanvas(64, 64), g = c.getContext('2d'), rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.3, 'rgba(255,255,255,.5)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
function glow(w, h, color, op = 0.5) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: dotTex, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  m.renderOrder = 0; return m;
}

// ---------- assets ----------
const loader = new THREE.TextureLoader();
const IMG = {};
const loadImg = (n) => IMG[n] || (IMG[n] = new Promise((res) => loader.load(`./img/${n}.jpg`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); })));
let LOGO_TEX, LOGO_IMG, FONT_NUM;
const goldMetal = new THREE.MeshStandardMaterial({ color: 0xe0b154, metalness: 1, roughness: 0.22 });
const goldSide = new THREE.MeshStandardMaterial({ color: 0x9a7024, metalness: 1, roughness: 0.32 });
const glassMat = () => new THREE.MeshPhysicalMaterial({ color: 0x15305f, metalness: 0.2, roughness: 0.25, transparent: true, opacity: 0.82, clearcoat: 1, clearcoatRoughness: 0.2, emissive: 0x0a1a3a, emissiveIntensity: 0.6 });

function text3D(str, size, depth = 0.45) {
  const geo = new TextGeometry(str, { font: FONT_NUM, size, depth, curveSegments: 10, bevelEnabled: true, bevelThickness: depth * 0.2, bevelSize: size * 0.02, bevelSegments: 4 });
  geo.computeBoundingBox(); const bb = geo.boundingBox;
  geo.translate(-(bb.max.x + bb.min.x) / 2, -(bb.max.y + bb.min.y) / 2, -depth / 2);
  return new THREE.Mesh(geo, [goldMetal.clone(), goldSide.clone()]);
}
function logoCoin(r = 1.6) {
  const g = new THREE.Group();
  const ft = LOGO_TEX.clone(); ft.center.set(0.5, 0.5); ft.rotation = Math.PI / 2; ft.needsUpdate = true;
  const face = new THREE.MeshBasicMaterial({ map: ft, color: 0xe8e8e8 });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.28, 96, 1), [goldMetal.clone(), face, face]);
  coin.rotation.x = Math.PI / 2; g.add(coin);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.0, 0.07, 16, 120), goldMetal.clone()); g.add(ring);
  const gl = glow(r * 4.5, r * 4.5, 0xe6bd62, 0.35); gl.position.z = -0.3; g.add(gl);
  return g;
}
function glassCard(w, h, d = 0.18) {
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glassMat()); box.position.z = -d / 2 - 0.01; return box;
}

// ---------- world: backdrop, grid floor, dust ----------
const bgTex = (() => {
  const c = mkCanvas(960, 540), g = c.getContext('2d');
  g.fillStyle = COL.navy2; g.fillRect(0, 0, 960, 540);
  const rg = g.createRadialGradient(480, 230, 0, 480, 230, 620); rg.addColorStop(0, '#173a74'); rg.addColorStop(0.5, '#0c2148'); rg.addColorStop(1, '#040b1a');
  g.fillStyle = rg; g.fillRect(0, 0, 960, 540); return tex(c);
})();
scene.background = bgTex;
scene.fog = new THREE.Fog(0x061430, 22, 70);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uT: { value: 0 } },
  vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: `uniform float uT; varying vec3 vW;
    float line(float x,float s){ float f=abs(fract(x/s-.5)-.5)*s; return 1.-smoothstep(0.,fwidth(x)*1.2,f); }
    void main(){ float l=max(line(vW.x,2.),line(vW.z+uT*.6,2.));
      float fade=exp(-pow(length(vW.xz-vec2(0.,-6.))/26.,2.));
      vec3 c=vec3(.25,.45,1.)*l*.55*fade; gl_FragColor=vec4(c,l*.55*fade); }`,
}));
floor.rotation.x = -Math.PI / 2; floor.position.y = -5.6; scene.add(floor);
const dust = (() => {
  const N = 1400, p = new Float32Array(N * 3), c = new Float32Array(N * 3), r = rng(5);
  const g1 = new THREE.Color(COL.gold), b1 = new THREE.Color(COL.blue2);
  for (let i = 0; i < N; i++) { p.set([(r() - 0.5) * 60, (r() - 0.5) * 30, -30 + r() * 34], i * 3); const cc = r() < 0.35 ? g1 : b1; c.set([cc.r, cc.g, cc.b], i * 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.09, map: dotTex, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(pts); return pts;
})();

// =====================================================================
// beat builders: each returns { group, update(lt, dur, sub) }
//   lt = seconds since the segment started, sub = { i, lt, beats } for multi-beat segments
// =====================================================================
const B = {};

B.photo = async (s) => {
  const g = new THREE.Group();
  const t = await loadImg(s.img); const ar = t.image.width / t.image.height;
  const ph = 8.1, pw = ph * ar;
  // rounded alpha
  const am = mkCanvas(512, Math.round(512 / ar)), ag = am.getContext('2d'); ag.fillStyle = '#000'; ag.fillRect(0, 0, am.width, am.height);
  rr(ag, 0, 0, am.width, am.height, 26); ag.fillStyle = '#fff'; ag.fill();
  const tt = t.clone(); tt.needsUpdate = true; tt.repeat.set(0.9, 0.9);
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tt, alphaMap: new THREE.CanvasTexture(am), transparent: true, toneMapped: false }));
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(pw + 0.14, ph + 0.14), new THREE.MeshStandardMaterial({ color: 0xe0b154, metalness: 1, roughness: 0.25, transparent: true }));
  frame.position.z = -0.02;
  const back = glassCard(pw + 0.14, ph + 0.14, 0.25); back.position.z = -0.17;
  const gl = glow(pw * 2.2, ph * 1.7, 0x2f6bff, 0.45); gl.position.z = -0.4;
  const panel = new THREE.Group(); panel.add(gl, back, frame, photo); panel.position.set(4.6, 0.35, 0); g.add(panel);
  const tb = textBlock(s.kicker, s.head, { size: 92 }); tb.position.set(-8.4, 0.5, 0.5); g.add(tb);
  const dir = (s.img.charCodeAt(2) % 2) ? 1 : -1;
  return {
    group: g,
    update(lt, dur) {
      const k = easeOut(lt / 0.9);
      panel.position.x = lerp(9, 4.6, k); panel.rotation.y = lerp(-0.9, -0.2, k) + Math.sin(lt * 0.35) * 0.03;
      panel.rotation.x = Math.sin(lt * 0.27) * 0.02; panel.position.y = 0.35 + Math.sin(lt * 0.5) * 0.06;
      const z = lt / Math.max(dur, 4);
      tt.repeat.set(lerp(0.9, 0.8, z), lerp(0.9, 0.8, z)); tt.offset.set(0.05 + dir * 0.04 * z + (dir < 0 ? 0.08 * z : 0), 0.05 + 0.03 * z);
      animateLines(tb, lt, 0.25);
    },
  };
};

B.stats = (s) => {
  const g = new THREE.Group();
  const head = textLine(s.kicker, 78, 'white', 700); head.position.set(0, 4.1, 0); g.add(head);
  const n = s.items.length, tw = n === 1 ? 5.2 : 4.6, gap = 0.7, total = n * tw + (n - 1) * gap;
  const tiles = s.items.map(([label, kind], i) => {
    const tile = new THREE.Group();
    const card = glassCard(tw, 4.6, 0.3); tile.add(card);
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(tw, 0.08), new THREE.MeshBasicMaterial({ color: kind === 'bad' || kind === 'up' || kind === 'down' ? 0xff4d5e : 0xe6bd62, toneMapped: false, transparent: true }));
    edge.position.set(0, -2.26, 0.02); tile.add(edge);
    const lab = textLine(label, label.length > 9 ? 54 : 66, 'white', 700); lab.position.set(0, -1.25, 0.05); tile.add(lab);
    // icon: 3D arrow (up/down) or warning ring
    let icon;
    if (kind === 'bad') {
      icon = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.11, 16, 64), new THREE.MeshStandardMaterial({ color: 0xff4d5e, emissive: 0xff2a3d, emissiveIntensity: 0.9 }));
      const bang = textLine('!', 140, 'red', 700, 'Montserrat'); icon.add(ring, bang);
    } else {
      const sh = new THREE.Shape(); sh.moveTo(-0.32, 0.9); sh.lineTo(0.32, 0.9); sh.lineTo(0.32, -0.1); sh.lineTo(0.75, -0.1); sh.lineTo(0, -1.0); sh.lineTo(-0.75, -0.1); sh.lineTo(-0.32, -0.1); sh.closePath();
      icon = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.35, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }),
        new THREE.MeshStandardMaterial({ color: 0xff4d5e, emissive: 0xc81e32, emissiveIntensity: 0.7, metalness: 0.3, roughness: 0.3 }));
      if (kind === 'up') icon.rotation.z = Math.PI;
    }
    icon.position.set(0, 0.85, 0.35); tile.add(icon); tile.userData.icon = icon; tile.userData.kind = kind;
    tile.position.x = -total / 2 + tw / 2 + i * (tw + gap); tile.position.y = -0.4;
    g.add(tile); return tile;
  });
  return {
    group: g,
    update(lt) {
      head.material.opacity = easeOut(lt / 0.6); head.position.y = 4.1 - (1 - easeOut(lt / 0.6)) * 0.4;
      tiles.forEach((tile, i) => {
        const k = backOut((lt - 0.3 - i * 0.28) / 0.8);
        tile.scale.setScalar(Math.max(0.001, k)); tile.rotation.y = (1 - clamp(k)) * 0.8 + Math.sin(lt * 0.6 + i) * 0.05;
        const ic = tile.userData.icon, kk = tile.userData.kind;
        if (kk === 'bad') { ic.scale.setScalar(1 + Math.sin(lt * 5 + i) * 0.06); }
        else { const d = kk === 'up' ? 1 : -1; ic.position.y = 0.85 + d * ((lt * 1.1 + i * 0.3) % 1) * 0.35; ic.rotation.y = Math.sin(lt * 1.2 + i) * 0.5; }
      });
    },
  };
};

B.question = (s) => {
  const g = new THREE.Group();
  const q = text3D('?', 6.5, 1.2); q.position.set(5.2, 0.2, -1); g.add(q);
  const gl = glow(12, 12, 0xe6bd62, 0.25); gl.position.set(5.2, 0.2, -2); g.add(gl);
  const tb = textBlock(s.kicker, s.head, { size: 104 }); tb.position.set(-8.2, 0.4, 0.5); g.add(tb);
  return { group: g, update(lt) { const k = backOut(lt / 1.0); q.scale.setScalar(Math.max(0.001, k)); q.rotation.y = Math.sin(lt * 0.8) * 0.5 + (1 - clamp(k)) * 3; q.position.y = 0.2 + Math.sin(lt * 1.1) * 0.15; animateLines(tb, lt, 0.2); } };
};

B.versus = (s) => {
  const g = new THREE.Group();
  const head = textLine(s.kicker, 70, 'gold', 600); head.position.set(0, 3.9, 0); g.add(head);
  const mk = (str, x, gold) => {
    const grp = new THREE.Group(); grp.add(glassCard(7, 3.4, 0.3));
    const t = textLine(str, 84, gold ? 'gold' : 'white', 700); t.position.z = 0.05; grp.add(t);
    if (gold) { const e = glow(9, 5.5, 0xe6bd62, 0.35); e.position.z = -0.4; grp.add(e); grp.userData.glow = e; }
    grp.position.set(x, -0.2, 0); g.add(grp); return grp;
  };
  const a = mk(s.a, -4.6, false), b = mk(s.b, 4.6, true);
  const vs = textLine('VS', 90, 'gold', 800, 'Montserrat'); vs.position.set(0, -0.2, 0.6); g.add(vs);
  return {
    group: g, update(lt, dur) {
      head.material.opacity = easeOut(lt / 0.5);
      const ka = backOut((lt - 0.2) / 0.8), kb = backOut((lt - dur * 0.45) / 0.8);
      a.scale.setScalar(Math.max(0.001, ka)); b.scale.setScalar(Math.max(0.001, kb));
      a.rotation.y = 0.18 + Math.sin(lt * 0.5) * 0.03; b.rotation.y = -0.18 + Math.sin(lt * 0.5) * 0.03;
      setOpacity(a, lerp(1, 0.55, smooth(dur * 0.45, dur * 0.45 + 0.6, lt)) * clamp(ka));
      vs.material.opacity = easeOut((lt - 0.5) / 0.5); vs.scale.setScalar(1 + Math.sin(lt * 3) * 0.04);
    },
  };
};

B.title = () => {
  const g = new THREE.Group();
  const coin = logoCoin(1.55); coin.position.set(0, 2.9, 0); g.add(coin);
  const eyebrow = textLine('HR CLINIC BD  ·  পর্ব ০২', 46, 'gold', 700, BN, { ls: 4 }); eyebrow.position.set(0, 0.85, 0.2); g.add(eyebrow);
  const l1 = textLine('ভালো কর্মী টিকছে না?', 128, 'white', 700); l1.position.set(0, -0.55, 0.3); g.add(l1);
  const l2 = textLine('যে ৩টা ভুল সব মালিক করেন', 104, 'gold', 700); l2.position.set(0, -2.1, 0.3); g.add(l2);
  return {
    group: g, update(lt) {
      const k = backOut(lt / 1.0); coin.scale.setScalar(Math.max(0.001, k)); coin.rotation.y = (1 - clamp(k)) * 4 + Math.sin(lt * 0.7) * 0.25;
      [eyebrow, l1, l2].forEach((m, i) => { const kk = easeOut((lt - 0.35 - i * 0.18) / 0.6); m.material.opacity = kk; m.scale.setScalar(lerp(1.15, 1, kk)); });
    },
  };
};

B.teaser = (s) => {
  const g = new THREE.Group();
  const tb = textBlock(s.kicker, s.head, { size: 96, align: 'center' }); tb.position.set(0, 2.2, 0.4); g.add(tb);
  const cubes = [1, 2, 3, 4, 5].map((n, i) => {
    const c = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 1.7), glassMat()); c.add(box);
    const num = textLine(bnNum(n), 110, 'gold', 700); num.position.z = 0.86; c.add(num);
    c.position.set((i - 2) * 2.5, -2.3, 0); g.add(c); return c;
  });
  return { group: g, update(lt) { animateLines(tb, lt, 0.1); cubes.forEach((c, i) => { const k = backOut((lt - 0.6 - i * 0.16) / 0.7); c.scale.setScalar(Math.max(0.001, k)); c.rotation.set(Math.sin(lt + i) * 0.15, (1 - clamp(k)) * 3 + Math.sin(lt * 0.8 + i) * 0.3, 0); c.position.y = -2.3 + Math.sin(lt * 1.5 + i * 0.8) * 0.12; }); } };
};

B.duo = (s) => {
  const g = new THREE.Group();
  const head = textLine(`— ${s.kicker}`, 46, 'gold', 600); head.position.set(0, 3.4, 0); g.add(head);
  const a = new THREE.Group(); a.add(glassCard(12, 2.2, 0.25)); const ta = textLine(s.a, 88, 'white', 700); ta.position.z = 0.05; a.add(ta); a.position.set(0, 1.0, 0); g.add(a);
  const b = new THREE.Group(); b.add(glassCard(13.5, 2.6, 0.25)); const tb = textLine(s.b, 104, 'gold', 700); tb.position.z = 0.05; b.add(tb);
  const bg = glow(17, 6, 0xe6bd62, 0.3); bg.position.z = -0.4; b.add(bg); b.position.set(0, -1.9, 0.3); g.add(b);
  return { group: g, update(lt, dur) { head.material.opacity = easeOut(lt / 0.5); const ka = easeOut((lt - 0.15) / 0.7), kb = easeOut((lt - dur * 0.42) / 0.7); a.position.x = lerp(-14, 0, ka); b.position.x = lerp(14, 0, kb); setOpacity(a, ka); setOpacity(b, kb); a.rotation.x = Math.sin(lt * 0.6) * 0.03; } };
};

B.cycle = (s) => {
  const g = new THREE.Group();
  const head = textLine(s.kicker, 74, 'white', 700); head.position.set(0, 4.3, 0.5); g.add(head);
  const ringG = new THREE.Group(); ringG.rotation.x = 1.05; ringG.position.y = -0.6; g.add(ringG);
  const R = 4.6;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.06, 16, 200), new THREE.MeshBasicMaterial({ color: 0x6ea0ff, toneMapped: false, transparent: true, opacity: 0.8 }));
  ringG.add(ring);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 12), new THREE.MeshBasicMaterial({ color: 0xf6dc98, toneMapped: false })); ringG.add(orb);
  const orbGlow = glow(2.2, 2.2, 0xe6bd62, 0.9); ringG.add(orbGlow);
  const n = s.items.length;
  const nodes = s.items.map((label, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const node = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 16), new THREE.MeshStandardMaterial({ color: 0xe0b154, metalness: 1, roughness: 0.25 })); node.add(ball);
    const lab = pill(`${bnNum(i + 1)}. ${label}`, { size: 46 }); lab.position.set(0, 0.95, 0); node.add(lab); node.userData.lab = lab;
    node.userData.a = a; g.add(node); return node;
  });
  const v = new THREE.Vector3();
  return {
    group: g, update(lt) {
      head.material.opacity = easeOut(lt / 0.5);
      const spin = lt * 0.18;
      ring.material.opacity = 0.8 * easeOut(lt / 0.8);
      nodes.forEach((nd, i) => {
        const a = nd.userData.a + spin;
        v.set(Math.cos(a) * R, Math.sin(a) * R, 0); ringG.localToWorld(v); g.worldToLocal(v);
        nd.position.copy(v);
        const k = backOut((lt - 0.4 - i * 0.35) / 0.7); nd.scale.setScalar(Math.max(0.001, k));
      });
      const oa = -Math.PI / 2 + spin + (lt * 1.3) % (Math.PI * 2);
      orb.position.set(Math.cos(oa) * R, Math.sin(oa) * R, 0); orbGlow.position.copy(orb.position);
    },
  };
};

const MOOD = {
  warn: { fg: '#ffe2a8', bg: 'rgba(70,45,10,.85)', border: 'rgba(255,181,71,.8)', icon: '?', iconColor: COL.amber },
  chaos: { fg: '#ffd4d8', bg: 'rgba(80,18,30,.85)', border: 'rgba(255,77,94,.8)', icon: '!', iconColor: COL.red },
  good: { fg: '#ffffff', bg: 'rgba(14,60,52,.88)', border: 'rgba(52,211,153,.85)', icon: '✓', iconColor: COL.green },
  dim: { fg: '#9fb0d0', bg: 'rgba(25,35,60,.85)', border: 'rgba(120,140,180,.5)', icon: null },
  none: { fg: '#ffffff', bg: 'rgba(20,45,95,.85)', border: 'rgba(110,160,255,.6)', icon: '•', iconColor: COL.gold },
};
B.chips = (s) => {
  const g = new THREE.Group();
  const tb = textBlock(s.kicker, [s.head], { size: 92, align: 'center', secondGold: false }); tb.position.set(0, 3.5, 0.4); g.add(tb);
  const m = MOOD[s.mood || 'none'], n = s.items.length, r = rng(n * 7 + s.head.length);
  const chips = s.items.map((it, i) => {
    const c = pill(it, { size: 64, fg: m.fg, bg: m.bg, border: m.border, icon: m.icon, iconColor: m.iconColor });
    const cols = n <= 3 ? n : Math.ceil(n / 2), row = n <= 3 ? 0 : Math.floor(i / cols), col = n <= 3 ? i : i % cols;
    const rowCount = n <= 3 ? n : (row === 0 ? cols : n - cols);
    const x = (col - (rowCount - 1) / 2) * (n <= 3 ? 6.2 : 6.0), y = -0.4 - row * 2.1 + (n <= 3 ? -0.4 : 0.6);
    c.userData.home = new THREE.Vector3(x, y, (r() - 0.5) * 1.2); c.userData.ph = r() * 6;
    if (s.mood === 'dim') { const strike = new THREE.Mesh(new THREE.PlaneGeometry(c.userData.w * 0.9, 0.07), new THREE.MeshBasicMaterial({ color: 0xff4d5e, toneMapped: false, transparent: true })); strike.position.z = 0.02; c.add(strike); c.userData.strike = strike; }
    g.add(c); return c;
  });
  return {
    group: g, update(lt) {
      animateLines(tb, lt, 0.05);
      chips.forEach((c, i) => {
        const k = backOut((lt - 0.45 - i * 0.2) / 0.7), h = c.userData.home, ph = c.userData.ph;
        const chaos = s.mood === 'chaos' ? 1 : 0.25;
        c.position.set(h.x + Math.sin(lt * 1.1 * chaos + ph) * 0.25 * chaos, h.y + Math.cos(lt * 0.9 + ph) * 0.12, h.z);
        c.rotation.z = s.mood === 'chaos' ? Math.sin(lt * 1.6 + ph) * 0.12 : 0;
        c.scale.setScalar(Math.max(0.001, k)); c.material.opacity = clamp(k);
        if (c.userData.strike) c.userData.strike.scale.x = Math.max(0.001, easeOut((lt - 1.2 - i * 0.25) / 0.4));
      });
    },
  };
};

B.pills = (s) => {
  const g = new THREE.Group();
  const tb = textBlock(s.kicker, s.head, { size: 96, align: 'center' }); tb.position.set(0, 2.4, 0.4); g.add(tb);
  const cards = s.items.map((it, i) => {
    const c = new THREE.Group(); c.add(glassCard(5.2, 2.3, 0.3));
    const num = text3D(`0${i + 1}`, 0.7, 0.18); num.position.set(0, 0.45, 0.12); c.add(num);
    const lab = textLine(it, 52, 'white', 600); lab.position.set(0, -0.5, 0.05); c.add(lab);
    c.position.set((i - 1) * 5.8, -2.4, 0); g.add(c); return c;
  });
  return { group: g, update(lt) { animateLines(tb, lt, 0.05); cards.forEach((c, i) => { const k = backOut((lt - 0.7 - i * 0.25) / 0.8); c.scale.setScalar(Math.max(0.001, k)); c.rotation.y = (1 - clamp(k)) * 1.5 + Math.sin(lt * 0.6 + i) * 0.05; }); } };
};

B.mistake = (s) => {
  const g = new THREE.Group();
  const num = text3D(`0${s.n}`, 4.6, 1.2); num.position.set(-6.6, 0.2, -0.5); g.add(num);
  const gl = glow(14, 10, 0xff4d5e, 0.28); gl.position.set(-6.6, 0.2, -2); g.add(gl);
  const label = pill(`ভুল নম্বর ${bnNum(s.n)}`, { size: 50, fg: '#fff', bg: 'rgba(160,25,45,.92)', border: 'rgba(255,120,130,.9)', weight: 700 });
  label.position.set(-1.6 + label.userData.w / 2, 2.0, 0.5); g.add(label);
  const tb = textBlock(null, s.head, { size: 80 }); tb.position.set(-1.6, -0.5, 0.5); g.add(tb);
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 5), new THREE.MeshBasicMaterial({ color: 0xff4d5e, toneMapped: false, transparent: true })); bar.position.set(-2.1, 0, 0.4); g.add(bar);
  return {
    group: g, update(lt) {
      const k = easeOut(lt / 1.1); num.position.z = lerp(-12, -0.5, k); num.rotation.y = lerp(-1.6, 0.25, k) + Math.sin(lt * 0.6) * 0.08; setOpacity(num, k);
      label.material.opacity = easeOut((lt - 0.4) / 0.5); label.position.x = -1.6 + label.userData.w / 2 - (1 - easeOut((lt - 0.4) / 0.5)) * 1;
      bar.scale.y = Math.max(0.001, easeOut((lt - 0.2) / 0.7)); animateLines(tb, lt, 0.55);
    },
  };
};

B.solution = () => {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.22, 32, 120), goldMetal.clone()); ring.position.y = 1.2; g.add(ring);
  const ck = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.95, 0.05, 0), new THREE.Vector3(-0.25, -0.7, 0), new THREE.Vector3(1.1, 0.85, 0)], false, 'catmullrom', 0.01), 40, 0.2, 16), new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x15a06a, emissiveIntensity: 0.8, metalness: 0.2, roughness: 0.3 }));
  ck.position.y = 1.2; g.add(ck);
  const gl = glow(9, 9, 0xe6bd62, 0.35); gl.position.set(0, 1.2, -1); g.add(gl);
  const t = textLine('সমাধান কী?', 140, 'gold', 700); t.position.set(0, -2.4, 0.3); g.add(t);
  return { group: g, update(lt) { const k = backOut(lt / 0.9); ring.scale.setScalar(Math.max(0.001, k)); ring.rotation.y = (1 - clamp(k)) * 5 + Math.sin(lt) * 0.2; ck.scale.setScalar(Math.max(0.001, backOut((lt - 0.35) / 0.7))); ck.rotation.y = ring.rotation.y; t.material.opacity = easeOut((lt - 0.3) / 0.5); t.scale.setScalar(lerp(1.2, 1, easeOut((lt - 0.3) / 0.5))); } };
};

B.doc = (s) => {
  const g = new THREE.Group();
  const c = mkCanvas(700, 920), x = c.getContext('2d');
  x.fillStyle = '#f7f4ec'; rr(x, 0, 0, 700, 920, 18); x.fill();
  x.fillStyle = '#0b1d3a'; x.fillRect(0, 0, 700, 150);
  x.font = '800 46px Montserrat'; x.fillStyle = '#f1d48a'; x.fillText('JOB', 50, 70); x.fillStyle = '#fff'; x.fillText('DESCRIPTION', 50, 122);
  const rows = ['মূল দায়িত্ব', 'দৈনিক কাজ', 'প্রত্যাশিত ফলাফল', 'রিপোর্টিং', 'মূল্যায়ন'];
  rows.forEach((r, i) => { const y = 230 + i * 135; x.fillStyle = '#e6bd62'; x.beginPath(); x.arc(70, y, 16, 0, 7); x.fill(); x.font = `700 40px "${BN}"`; x.fillStyle = '#0b1d3a'; x.fillText(r, 105, y + 14); x.fillStyle = '#d5dbe8'; x.fillRect(105, y + 40, 520, 10); x.fillRect(105, y + 62, 380, 10); });
  const paper = new THREE.Mesh(new THREE.BoxGeometry(5.6, 7.36, 0.08), [0, 0, 0, 0, 1, 1].map((v) => (v ? new THREE.MeshBasicMaterial({ map: tex(c), color: 0xe4e4e4 }) : new THREE.MeshStandardMaterial({ color: 0xb8b2a4 }))));
  const pg = new THREE.Group(); pg.add(paper); const gl = glow(12, 13, 0x2f6bff, 0.4); gl.position.z = -0.6; pg.add(gl);
  pg.position.set(4.8, 0.3, 0); g.add(pg);
  const tb = textBlock(s.kicker, s.head, { size: 100 }); tb.position.set(-8.4, 0.5, 0.5); g.add(tb);
  return { group: g, update(lt) { const k = easeOut(lt / 1.0); pg.position.y = lerp(-9, 0.3, k) + Math.sin(lt * 0.8) * 0.1; pg.rotation.set(lerp(0.8, -0.05, k), lerp(1.2, -0.28, k) + Math.sin(lt * 0.5) * 0.06, lerp(0.3, 0.03, k)); animateLines(tb, lt, 0.3); } };
};

B.list = (s) => {
  const g = new THREE.Group();
  const n = s.items.length;
  const tw = s.title.split(' '); const tl = tw.length > 1 ? [tw.slice(0, Math.ceil(tw.length / 2)).join(' '), tw.slice(Math.ceil(tw.length / 2)).join(' ')] : [s.title];
  const tb = textBlock('ধাপে ধাপে', tl, { size: 96 }); tb.position.set(-9.2, 0.9, 0.5); g.add(tb);
  const deco = text3D(n === 4 ? '4' : '5', 3.0, 0.8); deco.position.set(-7.2, -3.0, -2.5); g.add(deco);
  const cw = 9.2, chH = n === 4 ? 1.55 : 1.35, gap = n === 4 ? 0.42 : 0.3, totalH = n * chH + (n - 1) * gap;
  const cards = s.items.map((it, i) => {
    const c = new THREE.Group();
    c.add(glassCard(cw, chH, 0.22));
    const hl = new THREE.Mesh(new THREE.PlaneGeometry(cw + 0.1, chH + 0.1), new THREE.MeshBasicMaterial({ color: 0xe6bd62, transparent: true, opacity: 0, toneMapped: false })); hl.position.z = -0.24; c.add(hl);
    const gl = glow(cw * 1.4, chH * 3, 0xe6bd62, 0); gl.position.z = -0.4; c.add(gl);
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.46, 48), new THREE.MeshStandardMaterial({ color: 0xe0b154, metalness: 1, roughness: 0.25, transparent: true })); badge.position.set(-cw / 2 + 0.8, 0, 0.03); c.add(badge);
    const num = textLine(bnNum(i + 1), 58, '#0b1d3a', 700); num.position.set(-cw / 2 + 0.8, 0, 0.05); c.add(num);
    const tick = textLine('✓', 64, 'green', 700, 'Montserrat'); tick.position.set(cw / 2 - 0.7, 0, 0.05); c.add(tick);
    const lab = textLine(it, it.length > 22 ? 50 : 56, 'white', 600); lab.position.set(-cw / 2 + 1.55 + lab.userData.w / 2, 0, 0.05); c.add(lab);
    c.userData = { hl, gl, tick, home: new THREE.Vector3(2.9, totalH / 2 - chH / 2 - i * (chH + gap) - 0.2, 0) };
    c.position.copy(c.userData.home); g.add(c); return c;
  });
  const st = cards.map(() => ({ a: 0 }));
  return {
    group: g, update(lt, dur, sub) {
      animateLines(tb, lt, 0.1);
      deco.rotation.y = Math.sin(lt * 0.4) * 0.4; setOpacity(deco, 0.25 * easeOut(lt / 1.2));
      const active = sub ? sub.beats[sub.i].spec.active : s.active;
      const blt = sub ? sub.lt : lt;
      cards.forEach((c, i) => {
        const k = easeOut((lt - 0.3 - i * 0.12) / 0.7);
        const isA = i === active, done = active >= 0 && i < active, future = active >= 0 && i > active;
        const target = isA ? 1 : 0; st[i].a = target; // state is time-derived below
        const ka = isA ? easeOut(blt / 0.5) : (i === active - 1 ? 1 - easeOut(blt / 0.5) : 0);
        c.position.set(c.userData.home.x + (1 - k) * 8 - ka * 0.35, c.userData.home.y, ka * 0.9);
        c.scale.setScalar(1 + ka * 0.05);
        const base = active < 0 ? 1 : future ? 0.45 : done ? 0.75 : 1;
        setOpacity(c, k * lerp(base, 1, ka));
        c.userData.hl.material.opacity = ka * 0.9 * k; c.userData.gl.material.opacity = ka * 0.4 * k;
        c.userData.tick.material.opacity = (done ? 1 : 0) * k;
      });
    },
  };
};

B.quote = (s) => {
  const g = new THREE.Group();
  const qm = textLine('“', 420, 'gold', 800, 'Montserrat'); qm.position.set(-7.6, 2.6, -0.3); g.add(qm);
  const tb = textBlock(null, s.head, { size: 100, align: 'center' }); tb.position.set(0, 0.1, 0.5); g.add(tb);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.08), new THREE.MeshBasicMaterial({ color: 0xe6bd62, toneMapped: false, transparent: true })); line.position.set(0, -3.1, 0.4); g.add(line);
  const sig = textLine('মনে রাখবেন', 46, 'mute', 600); sig.position.set(0, -3.7, 0.4); g.add(sig);
  return { group: g, update(lt) { qm.material.opacity = 0.9 * easeOut(lt / 0.6); qm.position.y = 2.6 + Math.sin(lt * 0.8) * 0.1; animateLines(tb, lt, 0.2, 0.2); line.scale.x = Math.max(0.001, easeOut((lt - 0.8) / 0.6)); sig.material.opacity = easeOut((lt - 1.0) / 0.5); } };
};

B.bubble = (s) => {
  const g = new THREE.Group();
  const head = textLine(`— ${s.kicker}`, 60, 'gold', 600); head.position.set(0, 3.6, 0.3); g.add(head);
  const c = mkCanvas(1300, 560), x = c.getContext('2d');
  x.fillStyle = '#ffffff'; rr(x, 20, 20, 1260, 420, 70); x.fill();
  x.beginPath(); x.moveTo(300, 430); x.lineTo(240, 540); x.lineTo(420, 430); x.fill();
  x.font = `700 150px "${BN}"`; x.fillStyle = '#0b1d3a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s.text, 650, 240);
  const bub = planeFromCanvas(c); bub.position.set(0, -0.6, 0.4); g.add(bub);
  const gl = glow(16, 9, 0x6ea0ff, 0.35); gl.position.set(0, -0.6, -0.5); g.add(gl);
  const dots = [0, 1, 2].map((i) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 12), goldMetal.clone()); d.position.set(5.6 + i * 0.7, 2.2, 0.2); g.add(d); return d; });
  return { group: g, update(lt) { head.material.opacity = easeOut(lt / 0.5); const k = backOut((lt - 0.25) / 0.8); bub.scale.setScalar(Math.max(0.001, k)); bub.rotation.z = Math.sin(lt * 0.9) * 0.02; dots.forEach((d, i) => { d.position.y = 2.2 + Math.max(0, Math.sin(lt * 5 - i * 0.7)) * 0.3; }); } };
};

B.section = (s) => {
  const g = new THREE.Group();
  const ico = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4, 1), new THREE.MeshStandardMaterial({ color: 0xe0b154, metalness: 1, roughness: 0.25, wireframe: true }));
  ico.position.set(0, 1.6, -1); g.add(ico);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 0), glassMat()); core.position.copy(ico.position); g.add(core);
  const tb = textBlock(s.kicker, s.head, { size: 110, align: 'center' }); tb.position.set(0, -2.0, 0.5); g.add(tb);
  return { group: g, update(lt) { const k = backOut(lt / 1); ico.scale.setScalar(Math.max(0.001, k)); ico.rotation.set(lt * 0.3, lt * 0.5, 0); core.rotation.set(-lt * 0.4, lt * 0.3, 0); animateLines(tb, lt, 0.35); } };
};

B.people = () => {
  const g = new THREE.Group();
  const blue = () => new THREE.MeshStandardMaterial({ color: 0x4f86ff, metalness: 0.3, roughness: 0.35, emissive: 0x13306e, emissiveIntensity: 0.6, transparent: true });
  const person = (mat) => {
    const p = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.9, 8, 24), mat); body.position.y = 0.95; p.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 32, 16), mat); head.position.y = 2.25; p.add(head);
    const base = new THREE.Mesh(new THREE.CircleGeometry(0.75, 40), new THREE.MeshBasicMaterial({ color: 0x6ea0ff, transparent: true, opacity: 0.35, toneMapped: false })); base.rotation.x = -Math.PI / 2; base.position.y = 0.02; p.add(base);
    p.userData.mat = mat; return p;
  };
  const crowd = new THREE.Group(); crowd.position.set(0, -2.9, 0); g.add(crowd);
  const leavers = [1, 4, 6, 8];
  const people = Array.from({ length: 10 }, (_, i) => { const p = person(blue()); const row = Math.floor(i / 5), col = i % 5; p.userData.home = new THREE.Vector3((col - 2) * 2.1 + (row ? 1.05 : 0), 0, row ? -2.2 : 0); p.position.copy(p.userData.home); crowd.add(p); return p; });
  const newbies = leavers.map((li) => { const p = person(new THREE.MeshStandardMaterial({ color: 0xe0b154, metalness: 0.8, roughness: 0.3, emissive: 0x5a4210, emissiveIntensity: 0.5, transparent: true })); p.userData.home = people[li].userData.home.clone(); crowd.add(p); return p; });
  const red = new THREE.Color(0xff4d5e), blueC = new THREE.Color(0x4f86ff);
  const labels = [
    textBlock('ধরুন', ['আপনার প্রতিষ্ঠানে', '১০ জন কর্মী'], { size: 84, align: 'center' }),
    textBlock('প্রতি বছর', ['৪ জন চাকরি ছেড়ে', 'চলে যান'], { size: 84, align: 'center' }),
    textBlock('ফলাফল', ['বারবার', 'নতুন নিয়োগ'], { size: 84, align: 'center' }),
  ];
  labels.forEach((l) => { l.position.set(0, 3.0, 0.5); g.add(l); });
  const pct = text3D('40%', 1.6, 0.4); pct.position.set(7.2, 1.2, 0); g.add(pct);
  return {
    group: g, update(lt, dur, sub) {
      const ph = sub ? sub.beats[sub.i].spec.phase : 0, bl = sub ? sub.lt : lt;
      const p1start = sub && sub.beats[1] ? sub.beats[1].start - sub.beats[0].start : 1e9;
      const p2start = sub && sub.beats[2] ? sub.beats[2].start - sub.beats[0].start : 1e9;
      labels.forEach((l, i) => { if (i === ph) { l.visible = true; animateLines(l, bl, 0.1); } else l.visible = false; });
      crowd.rotation.y = Math.sin(lt * 0.25) * 0.12;
      people.forEach((p, i) => {
        const k = backOut((lt - 0.3 - i * 0.09) / 0.6); p.scale.setScalar(Math.max(0.001, k));
        p.position.y = Math.abs(Math.sin(lt * 2 + i)) * 0.05;
        if (leavers.includes(i)) {
          const r = smooth(p1start + 0.3, p1start + 1.0, lt), go = easeInOut((lt - p1start - 1.3 - leavers.indexOf(i) * 0.2) / 1.4);
          p.userData.mat.color.copy(blueC).lerp(red, r); p.userData.mat.emissive.setHex(r > 0.5 ? 0x6a0f1a : 0x13306e);
          p.position.x = p.userData.home.x + go * (p.userData.home.x > 0 ? 9 : -9); p.position.z = p.userData.home.z - go * 6;
          setOpacity(p, 1 - smooth(0.4, 1, go));
        }
      });
      newbies.forEach((p, i) => {
        const k = easeOut((lt - p2start - 0.2 - i * 0.25) / 0.9);
        p.position.set(p.userData.home.x + (1 - k) * 12, 0, p.userData.home.z); setOpacity(p, k); p.visible = k > 0.01;
      });
      const pk = easeOut((lt - p1start - 1.0) / 0.8) * (1 - smooth(p2start - 0.3, p2start, lt));
      setOpacity(pct, pk); pct.rotation.y = Math.sin(lt * 0.7) * 0.4; pct.scale.setScalar(Math.max(0.001, backOut((lt - p1start - 1.0) / 0.8)));
    },
  };
};

B.tip = (s) => {
  const g = new THREE.Group();
  const c = mkCanvas(600, 640), x = c.getContext('2d');
  x.fillStyle = '#ffffff'; rr(x, 0, 0, 600, 640, 40); x.fill(); x.fillStyle = '#c8243a'; rr(x, 0, 0, 600, 170, [40, 40, 0, 0]); x.fill();
  x.font = `700 64px "${BN}"`; x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText('প্রতি মাসে', 300, 112);
  x.font = '800 220px Montserrat'; x.fillStyle = '#0b1d3a'; x.fillText('1:1', 300, 440); x.font = `700 54px "${BN}"`; x.fillStyle = '#c8952f'; x.fillText('ব্যক্তিগত আলাপ', 300, 560);
  const cal = new THREE.Mesh(new THREE.BoxGeometry(5, 5.33, 0.3), [0, 0, 0, 0, 1, 0].map((v) => (v ? new THREE.MeshBasicMaterial({ map: tex(c), color: 0xe4e4e4 }) : new THREE.MeshStandardMaterial({ color: 0xb8b2a4 }))));
  const cg = new THREE.Group(); cg.add(cal); const gl = glow(11, 11, 0xe6bd62, 0.35); gl.position.z = -0.6; cg.add(gl); cg.position.set(4.8, 0.3, 0); g.add(cg);
  const tb = textBlock(s.kicker, s.head, { size: 88 }); tb.position.set(-8.6, 0.4, 0.5); g.add(tb);
  return { group: g, update(lt) { const k = backOut(lt / 1); cg.scale.setScalar(Math.max(0.001, k)); cg.rotation.set(Math.sin(lt * 0.6) * 0.05, -0.3 + (1 - clamp(k)) * 2.5 + Math.sin(lt * 0.5) * 0.08, 0); animateLines(tb, lt, 0.3); } };
};

function channelCard() {
  const c = mkCanvas(1800, 360), x = c.getContext('2d');
  x.fillStyle = 'rgba(16,36,76,.95)'; rr(x, 0, 0, 1800, 360, 40); x.fill(); x.strokeStyle = 'rgba(110,160,255,.5)'; x.lineWidth = 3; x.stroke();
  x.save(); x.beginPath(); x.arc(190, 180, 120, 0, 7); x.clip(); x.drawImage(LOGO_IMG, 70, 60, 240, 240); x.restore();
  x.strokeStyle = '#e6bd62'; x.lineWidth = 8; x.beginPath(); x.arc(190, 180, 122, 0, 7); x.stroke();
  x.font = '800 66px Montserrat'; x.fillStyle = '#fff'; x.fillText('Business Clinic BD', 360, 160);
  x.font = '600 40px Montserrat'; x.fillStyle = '#9fb3dd'; x.fillText('@BusinessClinicBD', 360, 225);
  return planeFromCanvas(c);
}
function buttonPlane(label, bg, fg, w = 560) {
  const c = mkCanvas(w, 150), x = c.getContext('2d'); x.fillStyle = bg; rr(x, 4, 4, w - 8, 142, 71); x.fill();
  x.font = `700 62px "${BN}"`; x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, w / 2, 80); return planeFromCanvas(c);
}
B.subscribe = () => {
  const g = new THREE.Group();
  const tb = textBlock('Business Clinic BD', ['ব্যবসা বাঁচাতে ও বড় করতে', 'এখনই সাবস্ক্রাইব করুন'], { size: 96, align: 'center' }); tb.position.set(0, 2.8, 0.5); g.add(tb);
  const card = channelCard(); card.position.set(0, -1.2, 0.3); g.add(card);
  const sub = buttonPlane('সাবস্ক্রাইব করুন', '#e0263f', '#fff'); const done = buttonPlane('সাবস্ক্রাইবড ✓', '#2a3b5f', '#cfd8ea');
  [sub, done].forEach((b) => { b.position.set(5.2, -1.2, 0.4); g.add(b); });
  const bell = text3D('!', 0.01); bell.visible = false;
  const cursor = (() => { const c = mkCanvas(120, 160), x = c.getContext('2d'); x.fillStyle = '#fff'; x.strokeStyle = '#0b1d3a'; x.lineWidth = 6; x.beginPath(); x.moveTo(10, 10); x.lineTo(10, 130); x.lineTo(45, 100); x.lineTo(70, 150); x.lineTo(90, 140); x.lineTo(65, 92); x.lineTo(110, 92); x.closePath(); x.fill(); x.stroke(); const p = planeFromCanvas(c); p.renderOrder = 5; return p; })();
  g.add(cursor);
  const gl = glow(20, 8, 0x2f6bff, 0.35); gl.position.set(0, -1.2, -0.5); g.add(gl);
  return {
    group: g, update(lt, dur) {
      animateLines(tb, lt, 0.1);
      const k = backOut((lt - 0.4) / 0.8); card.scale.setScalar(Math.max(0.001, k));
      const press = dur * 0.55, pressed = lt > press;
      sub.material.opacity = clamp(k) * (pressed ? 0 : 1); done.material.opacity = pressed ? 1 : 0;
      sub.scale.setScalar(Math.max(0.001, k) * (Math.abs(lt - press) < 0.15 ? 0.92 : 1)); done.scale.copy(sub.scale);
      const ck = easeInOut((lt - press + 1.2) / 1.0);
      cursor.position.set(lerp(9.5, 5.8, ck), lerp(-5, -1.55, ck), 0.6); cursor.material.opacity = smooth(press - 1.4, press - 1.0, lt) * (1 - smooth(press + 0.8, press + 1.2, lt));
      void bell;
    },
  };
};
B.comment = () => {
  const g = new THREE.Group();
  const tb = textBlock('কমেন্টে জানান', ['আপনার প্রতিষ্ঠানে ভালো কর্মী ধরে রাখার', 'সবচেয়ে বড় সমস্যা কী?'], { size: 76, align: 'center' }); tb.position.set(0, 2.9, 0.5); g.add(tb);
  const box = (() => { const c = mkCanvas(1500, 420), x = c.getContext('2d'); x.fillStyle = 'rgba(16,36,76,.95)'; rr(x, 0, 0, 1500, 420, 36); x.fill(); x.strokeStyle = 'rgba(110,160,255,.5)'; x.lineWidth = 3; x.stroke(); x.font = '700 34px Montserrat'; x.fillStyle = '#9fb3dd'; x.fillText('COMMENTS', 50, 70); x.fillStyle = '#3a5ea8'; x.beginPath(); x.arc(95, 190, 45, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(170, 260, 1260, 3); return planeFromCanvas(c); })();
  box.position.set(0, -1.4, 0.3); g.add(box);
  const typed = 'আমাদের প্রধান সমস্যা: দক্ষ কর্মী কয়েক মাস পরই চলে যান...';
  const frames = []; // pre-render typing states (every 3 chars)
  for (let n = 0; n <= typed.length; n += 3) frames.push(n);
  const typeC = mkCanvas(1260, 110), tx = typeC.getContext('2d'); const typeT = tex(typeC);
  const typeP = new THREE.Mesh(new THREE.PlaneGeometry(1260 / PXU, 110 / PXU), new THREE.MeshBasicMaterial({ map: typeT, transparent: true, toneMapped: false, depthWrite: false }));
  typeP.position.set(-6.85 + 1260 / PXU / 2 + 0.95, -1.42, 0.35); g.add(typeP); typeP.renderOrder = 3;
  let lastN = -1;
  const next = textLine('আপনাদের প্রশ্ন থেকেই তৈরি হবে পরবর্তী HR Clinic BD ভিডিও', 56, 'gold', 700); next.position.set(0, -4.1, 0.4); g.add(next);
  return {
    group: g, update(lt, dur, sub) {
      animateLines(tb, lt, 0.1);
      const k = backOut((lt - 0.4) / 0.8); box.scale.setScalar(Math.max(0.001, k));
      const n = Math.min(typed.length, Math.floor(clamp((lt - 1.2) / 3.2) * typed.length));
      if (n !== lastN) { lastN = n; tx.clearRect(0, 0, 1260, 110); tx.font = `600 48px "${BN}"`; tx.fillStyle = '#fff'; tx.textBaseline = 'middle'; tx.fillText(typed.slice(0, n) + (n < typed.length ? '|' : ''), 0, 58); typeT.needsUpdate = true; }
      typeP.material.opacity = clamp(k);
      const second = sub && sub.i >= 1 ? sub.lt : -1;
      next.material.opacity = second >= 0 ? easeOut(second / 0.6) : 0; next.position.y = -4.1 - (second >= 0 ? (1 - easeOut(second / 0.6)) * 0.4 : 0);
    },
  };
};
B.whatsapp = () => {
  const g = new THREE.Group();
  const tb = textBlock('সরাসরি যোগাযোগ', ['আপনার ব্যবসার যেকোনো সমস্যা,', 'পরামর্শ বা সহযোগিতায়'], { size: 80, align: 'center' }); tb.position.set(0, 2.9, 0.5); g.add(tb);
  const c = mkCanvas(1360, 330), x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 1360, 330); gr.addColorStop(0, '#16a34a'); gr.addColorStop(1, '#0f7a37');
  x.fillStyle = gr; rr(x, 0, 0, 1360, 330, 60); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.arc(165, 165, 100, 0, 7); x.fill();
  x.strokeStyle = '#16a34a'; x.lineWidth = 16; x.lineCap = 'round'; x.beginPath(); x.arc(165, 165, 62, 0.4, 5.6); x.stroke();
  x.fillStyle = '#16a34a'; x.beginPath(); x.moveTo(110, 245); x.lineTo(95, 285); x.lineTo(140, 262); x.fill();
  x.font = '700 50px Montserrat'; x.fillStyle = 'rgba(255,255,255,.9)'; x.fillText('WhatsApp Only', 320, 120);
  x.font = '800 116px Montserrat'; x.fillStyle = '#fff'; x.fillText('01999893812', 316, 250);
  const card = planeFromCanvas(c); card.position.set(0, -1.3, 0.4); g.add(card);
  const gl = glow(20, 9, 0x22c55e, 0.35); gl.position.set(0, -1.3, -0.4); g.add(gl);
  return { group: g, update(lt) { animateLines(tb, lt, 0.1); const k = backOut((lt - 0.4) / 0.9); card.scale.setScalar(Math.max(0.001, k) * (1 + Math.sin(lt * 3) * 0.012)); card.rotation.x = Math.sin(lt * 0.7) * 0.03; } };
};
B.outro = () => {
  const g = new THREE.Group();
  const coin = logoCoin(1.9); coin.position.set(0, 2.6, 0); g.add(coin);
  const name = (() => { const c = mkCanvas(1700, 190), x = c.getContext('2d'); x.font = '800 132px Montserrat'; x.letterSpacing = '6px'; x.textAlign = 'center'; x.textBaseline = 'middle'; const w1 = x.measureText('BUSINESS CLINIC ').width, w2 = x.measureText('BD').width, x0 = 850 - (w1 + w2) / 2; x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText('BUSINESS CLINIC ', x0, 100); x.fillStyle = goldGrad(x, x0 + w1, 0, x0 + w1 + w2, 190); x.fillText('BD', x0 + w1, 100); return planeFromCanvas(c); })();
  name.position.set(0, -0.55, 0.3); g.add(name);
  const tag = (() => { const c = mkCanvas(1500, 120), x = c.getContext('2d'); x.font = '800 70px Montserrat'; x.letterSpacing = '14px'; x.textBaseline = 'middle'; const parts = ['DIAGNOSE.  ', 'SOLVE.  ', 'GROW.']; const ws = parts.map((p) => x.measureText(p).width); let xx = 750 - ws.reduce((a, b) => a + b) / 2; parts.forEach((p, i) => { x.fillStyle = i === 2 ? goldGrad(x, xx, 0, xx + ws[i], 120) : '#fff'; x.fillText(p, xx, 64); xx += ws[i]; }); return planeFromCanvas(c); })();
  tag.position.set(0, -2.0, 0.3); g.add(tag);
  const hr = textLine('HR Clinic BD — Better People. Stronger Business.', 46, 'mute', 600, 'Montserrat'); hr.position.set(0, -3.3, 0.3); g.add(hr);
  return { group: g, update(lt) { const k = backOut(lt / 1.1); coin.scale.setScalar(Math.max(0.001, k)); coin.rotation.y = (1 - clamp(k)) * 6 + Math.sin(lt * 0.6) * 0.2; [name, tag, hr].forEach((m, i) => { const kk = easeOut((lt - 0.5 - i * 0.3) / 0.7); m.material.opacity = kk; m.position.y = [-0.55, -2.0, -3.3][i] - (1 - kk) * 0.4; }); } };
};

// =====================================================================
// timeline
// =====================================================================
let LINES = [], SEGS = [], TOTAL = 0;
async function buildTimeline() {
  const raw = await (await fetch('./script.txt')).text();
  const texts = raw.split('\n').filter((l) => l.trim() && !l.startsWith('##'));
  if (texts.length !== PLAN.length) throw new Error(`script has ${texts.length} lines, plan has ${PLAN.length}`);
  let timing = null;
  try { timing = await (await fetch('./audio/timing.json', { cache: 'no-store' })).json(); } catch { timing = null; }
  let t = 0.6;
  LINES = texts.map((text, i) => {
    let start, end;
    if (timing) { start = timing.lines[i].start; end = timing.lines[i].end; }
    else { start = t; end = t + text.length / 13.5; t = end + 0.45; }
    return { text, start, end, spec: PLAN[i], i };
  });
  TOTAL = timing ? timing.total : LINES[LINES.length - 1].end + 4.5;
  // beat i spans from line start to next line start; segments merge same-key beats
  LINES.forEach((l, i) => { l.bStart = i === 0 ? 0 : l.start - 0.15; l.bEnd = i < LINES.length - 1 ? LINES[i + 1].start - 0.15 : TOTAL; });
  SEGS = [];
  for (const l of LINES) {
    const last = SEGS[SEGS.length - 1];
    if (last && l.spec.key && last.key === l.spec.key) { last.beats.push({ spec: l.spec, start: l.bStart }); last.end = l.bEnd; }
    else SEGS.push({ key: l.spec.key, spec: l.spec, start: l.bStart, end: l.bEnd, beats: [{ spec: l.spec, start: l.bStart }], built: null });
  }
  SCENES.forEach((s) => { s.t = LINES[s.from].bStart; });
}
async function ensureBuilt(seg) {
  if (!seg.built) { seg.built = await B[seg.spec.type](seg.spec); seg.built.group.visible = false; scene.add(seg.built.group); }
  return seg.built;
}
function disposeSeg(seg) {
  if (!seg.built) return;
  scene.remove(seg.built.group);
  seg.built.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach((m) => { if (m === goldMetal || m === goldSide) return; if (m.map && m.map !== LOGO_TEX && !Object.values(IMG).includes(m.map)) m.map.dispose(); m.dispose(); }); });
  seg.built = null;
}

const IN = 0.75, OUT = 0.5;
async function setTime(t) {
  const visible = [];
  for (let i = 0; i < SEGS.length; i++) {
    const s = SEGS[i];
    if (t >= s.start - 0.01 && t < s.end + OUT * 0.6) visible.push(s);
    else if (s.built && (t > s.end + 2 || t < s.start - 2)) disposeSeg(s);
  }
  for (const s of SEGS) if (s.built) s.built.group.visible = false;
  for (const s of visible) {
    const b = await ensureBuilt(s), lt = t - s.start, dur = s.end - s.start;
    let bi = 0; for (let k = 0; k < s.beats.length; k++) if (t >= s.beats[k].start) bi = k;
    b.group.visible = true;
    // reset opacity bases then animate
    b.update(lt, dur, { i: bi, lt: t - s.beats[bi].start, beats: s.beats });
    const kin = easeOut(lt / IN), kout = smooth(s.end - OUT * 0.4, s.end + OUT * 0.6, t);
    b.group.position.z = lerp(-3.5, 0, kin) + kout * 5;
    b.group.rotation.y = (1 - kin) * 0.12 - kout * 0.15;
    b.group.scale.setScalar(1);
    if (kout > 0) setOpacity(b.group, 1 - kout); else b.group.traverse((o) => { if (o.material && o.userData.__hidden) o.visible = true; });
  }
  // prebuild the next segment so its first frame does not stall
  const nxt = SEGS.find((s) => s.start > t && s.start < t + 1.5); if (nxt) await ensureBuilt(nxt).then((b) => { if (!visible.includes(nxt)) b.group.visible = false; });
  // camera drift
  camera.position.set(Math.sin(t * 0.05) * 0.7, 0.35 + Math.sin(t * 0.07) * 0.25, 18 + Math.sin(t * 0.03) * 0.6);
  camera.lookAt(0, 0.1, 0);
  floor.material.uniforms.uT.value = t;
  dust.rotation.y = t * 0.01; dust.position.y = Math.sin(t * 0.1) * 0.4;
}

// =====================================================================
// 2D overlay: chrome, captions, transitions
// =====================================================================
const out = document.getElementById('out'), ctx = out.getContext('2d');
function wrapLines(text, font, maxW) {
  ctx.font = font; const words = text.split(' '); const lines = []; let cur = '';
  for (const w of words) { const test = cur ? cur + ' ' + w : w; if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test; }
  if (cur) lines.push(cur); return lines;
}
const capCache = new Map();
function caption(t) {
  const l = LINES.find((x) => t >= x.start - 0.1 && t < x.end + 0.25); if (!l) return;
  const font = `600 44px "${BN}"`;
  if (!capCache.has(l.i)) capCache.set(l.i, wrapLines(l.text, font, 1480));
  const lines = capCache.get(l.i);
  // pages of two lines, shown in proportion to their length
  const pages = []; for (let i = 0; i < lines.length; i += 2) pages.push(lines.slice(i, i + 2));
  const lens = pages.map((p) => p.join(' ').length), tot = lens.reduce((a, b) => a + b, 0);
  const prog = clamp((t - l.start) / Math.max(0.1, l.end - l.start)); let acc = 0, pi = 0;
  for (let i = 0; i < pages.length; i++) { acc += lens[i] / tot; if (prog <= acc + 1e-6) { pi = i; break; } pi = i; }
  const page = pages[pi];
  const a = Math.min(smooth(l.start - 0.1, l.start + 0.15, t), 1 - smooth(l.end + 0.05, l.end + 0.25, t));
  ctx.save(); ctx.globalAlpha = a; ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lh = 62, h = page.length * lh + 34, y0 = H - 46 - h;
  const w = Math.max(...page.map((p) => ctx.measureText(p).width)) + 70;
  ctx.fillStyle = 'rgba(4,10,24,.72)'; rr(ctx, W / 2 - w / 2, y0, w, h, 16); ctx.fill();
  ctx.fillStyle = 'rgba(230,189,98,.9)'; ctx.fillRect(W / 2 - w / 2 + 18, y0, w - 36, 3);
  ctx.fillStyle = '#ffffff'; page.forEach((p, i) => ctx.fillText(p, W / 2, y0 + 17 + lh / 2 + i * lh + 2));
  ctx.restore();
}
function chrome(t) {
  const a = smooth(0.2, 1.0, t) * (1 - smooth(TOTAL - 5, TOTAL - 4, t));
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  // top-left series label
  ctx.font = '800 26px Montserrat'; ctx.letterSpacing = '4px'; ctx.fillStyle = '#fff'; ctx.fillText('HR CLINIC', 70, 74);
  const w1 = ctx.measureText('HR CLINIC ').width; ctx.fillStyle = COL.gold; ctx.fillText('BD', 70 + w1, 74);
  ctx.letterSpacing = '0px'; ctx.font = `600 24px "${BN}"`; ctx.fillStyle = '#9fb3dd'; ctx.fillText('ভালো কর্মী টিকছে না? · পর্ব ০২', 70, 110);
  // scene chip
  let sc = SCENES[0]; for (const s of SCENES) if (t >= s.t) sc = s;
  ctx.font = `700 26px "${BN}"`; const cw = ctx.measureText(sc.label).width + 44;
  ctx.fillStyle = 'rgba(230,189,98,.16)'; rr(ctx, 70, 128, cw, 44, 22); ctx.fill(); ctx.strokeStyle = 'rgba(230,189,98,.7)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = COL.gold2; ctx.textBaseline = 'middle'; ctx.fillText(sc.label, 92, 151);
  // top-right logo badge
  const r = 44, cx = W - 70 - r, cy = 70 + r - 14;
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip(); ctx.drawImage(LOGO_IMG, cx - r, cy - r, r * 2, r * 2); ctx.restore();
  ctx.strokeStyle = COL.gold; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, r + 1, 0, 7); ctx.stroke();
  // progress bar
  ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(0, 0, W, 5);
  const pg = ctx.createLinearGradient(0, 0, W, 0); for (const [o, c] of GOLD) pg.addColorStop(o, c);
  ctx.fillStyle = pg; ctx.fillRect(0, 0, W * clamp(t / TOTAL), 5);
  ctx.restore();
}
function vignette() {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 1.05);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(2,6,16,.6)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function sceneWipe(t) {
  for (const s of SCENES.slice(1)) {
    const d = t - s.t; if (d < -0.35 || d > 0.35) continue;
    const k = (d + 0.35) / 0.7, x = lerp(-W * 0.4, W * 1.4, k);
    ctx.save(); ctx.globalCompositeOperation = 'screen';
    const g = ctx.createLinearGradient(x - 500, 0, x + 500, 0);
    g.addColorStop(0, 'rgba(230,189,98,0)'); g.addColorStop(0.45, 'rgba(230,189,98,.35)'); g.addColorStop(0.5, 'rgba(255,240,200,.7)'); g.addColorStop(0.55, 'rgba(230,189,98,.35)'); g.addColorStop(1, 'rgba(230,189,98,0)');
    ctx.setTransform(1, 0, -0.3, 1, 160, 0); ctx.fillStyle = g; ctx.fillRect(-400, 0, W + 800, H); ctx.restore();
  }
}

window.renderFrame = async (t, q = 0.92) => {
  await setTime(t);
  composer.render();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(glCanvas, 0, 0);
  vignette(); chrome(t); caption(t); sceneWipe(t);
  if (t < 0.5) { ctx.fillStyle = `rgba(0,0,0,${1 - smooth(0, 0.5, t)})`; ctx.fillRect(0, 0, W, H); }
  if (t > TOTAL - 0.8) { ctx.fillStyle = `rgba(0,0,0,${smooth(TOTAL - 0.8, TOTAL, t)})`; ctx.fillRect(0, 0, W, H); }
  return out.toDataURL('image/jpeg', q);
};

async function init() {
  try {
    await Promise.all([document.fonts.load(`700 40px "${BN}"`, 'অআকখ'), document.fonts.load(`600 40px "${BN}"`, 'অআকখ'), document.fonts.load('800 40px Montserrat'), document.fonts.load('600 40px Montserrat')]);
    LOGO_IMG = await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = './img/logo.png'; });
    LOGO_TEX = new THREE.Texture(LOGO_IMG); LOGO_TEX.colorSpace = THREE.SRGBColorSpace; LOGO_TEX.needsUpdate = true;
    FONT_NUM = await new FontLoader().loadAsync('./fonts/montserrat-800.typeface.json');
    await buildTimeline();
    window.TOTAL = TOTAL; window.SEGS = SEGS.map((s) => ({ type: s.spec.type, start: s.start, end: s.end }));
    window.ready = true;
  } catch (e) { window.failed = String(e && e.stack || e); console.error(e); }
  if (!new URLSearchParams(location.search).has('capture') && window.ready) {
    const t0 = performance.now();
    const loop = async () => { await window.renderFrame(((performance.now() - t0) / 1000) % TOTAL); requestAnimationFrame(loop); };
    loop();
  }
}
init();
