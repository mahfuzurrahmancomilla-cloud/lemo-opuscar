import * as THREE from 'three';

/**
 * Procedural textures drawn on canvases at load time, so the model needs no
 * image downloads and the GLB export embeds them. Seeded so they are stable.
 */

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function make(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, srgb = true) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Warm limestone / travertine with horizontal coursing and soft mottling. */
export function stoneTexture(base = '#efe8da') {
  seed = 11;
  return make(512, (g, s) => {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 1400; i++) {
      const x = rnd() * s;
      const y = rnd() * s;
      const r = 2 + rnd() * 18;
      g.fillStyle = `rgba(${rnd() > 0.5 ? '255,250,240' : '190,170,140'},${0.04 + rnd() * 0.05})`;
      g.beginPath();
      g.ellipse(x, y, r * 2.4, r * 0.6, 0, 0, Math.PI * 2);
      g.fill();
    }
    // ashlar coursing: 4 courses per tile, staggered joints
    g.strokeStyle = 'rgba(150,130,100,0.28)';
    g.lineWidth = 2;
    const course = s / 4;
    for (let r = 0; r < 4; r++) {
      const y = r * course;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(s, y);
      g.stroke();
      const off = r % 2 ? s / 4 : 0;
      for (let x = off; x < s; x += s / 2) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + course);
        g.stroke();
      }
    }
  });
}

/** Polished marble paving with a small eight-point star inlay at each tile corner. */
export function marbleTexture() {
  seed = 23;
  return make(512, (g, s) => {
    g.fillStyle = '#f4f1ea';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = `rgba(160,160,170,${0.05 + rnd() * 0.08})`;
      g.lineWidth = 1 + rnd() * 2;
      g.beginPath();
      let x = rnd() * s;
      let y = rnd() * s;
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (rnd() - 0.3) * 90;
        y += (rnd() - 0.5) * 60;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.strokeStyle = 'rgba(170,150,120,0.5)';
    g.lineWidth = 3;
    g.strokeRect(0, 0, s, s);
    g.strokeRect(s / 2, 0, 0, s);
    g.strokeRect(0, s / 2, s, 0);
    g.fillStyle = 'rgba(156,120,50,0.55)';
    for (const [cx, cy] of [
      [0, 0],
      [s / 2, s / 2],
      [s, 0],
      [0, s],
      [s, s],
    ]) {
      for (const rot of [0, Math.PI / 4]) {
        g.save();
        g.translate(cx, cy);
        g.rotate(rot);
        g.fillRect(-14, -14, 28, 28);
        g.restore();
      }
    }
  });
}

/** Eight-pointed star lattice (mashrabiya / jali). White lines on transparent. */
export function latticeTexture() {
  return make(256, (g, s) => {
    g.clearRect(0, 0, s, s);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 9;
    const h = s / 2;
    const r = s * 0.34;
    g.save();
    g.translate(h, h);
    for (const rot of [0, Math.PI / 4]) {
      g.save();
      g.rotate(rot);
      g.strokeRect(-r, -r, r * 2, r * 2);
      g.restore();
    }
    g.beginPath();
    g.arc(0, 0, s * 0.13, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    g.beginPath();
    for (const [a, b, c, d] of [
      [h, 0, h, h - r * 1.41],
      [h, s, h, h + r * 1.41],
      [0, h, h - r * 1.41, h],
      [s, h, h + r * 1.41, h],
    ]) {
      g.moveTo(a, b);
      g.lineTo(c, d);
    }
    g.stroke();
    g.strokeRect(0, 0, s, s);
  });
}

/** Lawn with gentle colour variation. */
export function grassTexture() {
  seed = 31;
  return make(256, (g, s) => {
    g.fillStyle = '#6f9a55';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 3000; i++) {
      g.fillStyle = `rgba(${rnd() > 0.5 ? '90,130,60' : '130,165,90'},${0.25 + rnd() * 0.3})`;
      g.fillRect(rnd() * s, rnd() * s, 2, 2 + rnd() * 3);
    }
  });
}

/** Warm sandstone paving for paths and the plaza. */
export function pavingTexture() {
  seed = 41;
  return make(256, (g, s) => {
    g.fillStyle = '#e4d6bb';
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32)
      for (let x = (y / 32) % 2 ? 0 : 32; x < s; x += 64) {
        g.fillStyle = `rgba(${rnd() > 0.5 ? '235,225,205' : '210,195,165'},0.7)`;
        g.fillRect(x + 1, y + 1, 62, 30);
      }
    g.strokeStyle = 'rgba(160,140,110,0.35)';
    for (let y = 0; y <= s; y += 32) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(s, y);
      g.stroke();
    }
  });
}

/** Turquoise-and-gold glazed band, used sparingly as a frieze. */
export function friezeTexture() {
  return make(256, (g, s) => {
    g.fillStyle = '#16655a';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = '#d9b66a';
    g.lineWidth = 6;
    for (let x = 0; x < s; x += s / 4) {
      g.beginPath();
      g.moveTo(x, s / 2);
      g.lineTo(x + s / 8, s * 0.15);
      g.lineTo(x + s / 4, s / 2);
      g.lineTo(x + s / 8, s * 0.85);
      g.closePath();
      g.stroke();
    }
    g.fillStyle = '#d9b66a';
    g.fillRect(0, 0, s, 10);
    g.fillRect(0, s - 10, s, 10);
  });
}

/* ------------------------------------------------------------------ */
/* Relief (normal) maps, generated from height fields                  */
/* ------------------------------------------------------------------ */

/** Convert a height field (drawn by `draw`, white = high) to a tangent-space normal map. */
export function normalMap(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, strength = 2) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  draw(g, size);
  const src = g.getImageData(0, 0, size, size).data;
  const out = g.createImageData(size, size);
  const h = (x: number, y: number) => src[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * strength;
      const dy = (h(x, y + 1) - h(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      out.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      out.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      out.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      out.data[i + 3] = 255;
    }
  g.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Ashlar joints (recessed mortar lines) with a lightly pitted face — matches stoneTexture. */
export function stoneNormal() {
  seed = 51;
  return normalMap(512, (g, s) => {
    g.fillStyle = '#c8c8c8';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2500; i++) {
      const v = 170 + Math.floor(rnd() * 70);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 3, 1 + rnd() * 3);
    }
    g.fillStyle = '#3a3a3a';
    const course = s / 4;
    for (let r = 0; r < 4; r++) {
      g.fillRect(0, r * course - 2, s, 4);
      const off = r % 2 ? s / 4 : 0;
      for (let x = off; x < s; x += s / 2) g.fillRect(x - 2, r * course, 4, course);
    }
  }, 3);
}

/** Paving / marble joints on a 2×2 tile grid. */
export function jointNormal(lines = 2) {
  return normalMap(256, (g, s) => {
    g.fillStyle = '#d0d0d0';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#404040';
    for (let i = 0; i <= lines; i++) {
      const p = (i * s) / lines;
      g.fillRect(p - 1.5, 0, 3, s);
      g.fillRect(0, p - 1.5, s, 3);
    }
  }, 2.5);
}

/** Carved geometric relief for domes (eight-point stars in a lattice). */
export function domePatternNormal() {
  return normalMap(256, (g, s) => {
    g.fillStyle = '#909090';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6;
    const h = s / 2;
    const r = s * 0.3;
    g.save();
    g.translate(h, h);
    for (const rot of [0, Math.PI / 4]) {
      g.save();
      g.rotate(rot);
      g.strokeRect(-r, -r, r * 2, r * 2);
      g.restore();
    }
    g.restore();
    g.strokeRect(0, 0, s, s);
  }, 1.6);
}

/** Facade texture for the surrounding neighbourhood: rendered plaster with window grid. */
export function facadeTexture() {
  seed = 61;
  return make(256, (g, s) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const lit = rnd() > 0.82;
        g.fillStyle = lit ? '#9a8e78' : '#6f7a7e';
        g.fillRect(x * 64 + 18, y * 64 + 14, 28, 34);
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.fillRect(x * 64 + 16, y * 64 + 48, 32, 3);
      }
  });
}

/** Soft cumulus puff for sky sprites. */
export function cloudTexture() {
  seed = 71;
  return make(256, (g, s) => {
    g.clearRect(0, 0, s, s);
    for (let i = 0; i < 26; i++) {
      const x = 40 + rnd() * 176;
      const y = 120 + (rnd() - 0.5) * 70;
      const r = 26 + rnd() * 46;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,255,255,0.5)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, s, s);
    }
  });
}
