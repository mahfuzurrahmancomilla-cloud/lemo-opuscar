// Builds the interactive 3D assets as compact GLB files: the brand emblem, a perfume flacon and an attar bottle.
import { readFile, writeFile } from 'node:fs/promises'
import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { mergeVertices, mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { weld, dedup, meshopt, prune } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.() }) } }

const gold = new THREE.MeshStandardMaterial({ name: 'gold', color: '#c8a266', metalness: 1, roughness: 0.24 })
const glass = new THREE.MeshPhysicalMaterial({ name: 'glass', color: '#ffffff', roughness: 0.03, transmission: 1, thickness: 0.35, ior: 1.5, transparent: true, side: THREE.FrontSide })
const amber = new THREE.MeshPhysicalMaterial({ name: 'liquid', color: '#b8742a', roughness: 0.08, transmission: 0.55, thickness: 0.8, ior: 1.36, attenuationColor: new THREE.Color('#a8611a'), attenuationDistance: 0.9 })
const oil = Object.assign(amber.clone(), { name: 'oil', color: new THREE.Color('#7c3a12'), attenuationColor: new THREE.Color('#5a2408') })

/* ---- traced SVG path -> shapes ---- */
async function emblemShapes() {
  const svg = await readFile(new URL('../public/brand/emblem.svg', import.meta.url), 'utf8')
  const d = svg.match(/ d="([^"]+)"/)[1]
  const tok = d.match(/[MLCZz]|-?\d+(?:\.\d+)?/g)
  const paths = []; let p, cmd, i = 0; const n = () => +tok[i++], y = () => 1847 / 2 - n(), x = () => n() - 1872 / 2
  while (i < tok.length) {
    if (/[A-Za-z]/.test(tok[i])) cmd = tok[i++]
    if (/[zZ]/.test(cmd)) continue
    if (cmd === 'M') { p = new THREE.Shape(); paths.push(p); p.moveTo(x(), y()); cmd = 'L' }
    else if (cmd === 'L') p.lineTo(x(), y())
    else if (cmd === 'C') p.bezierCurveTo(x(), y(), x(), y(), x(), y())
  }
  const items = paths.map((s) => ({ s, pts: s.getPoints(6) })).map((o) => ({ ...o, area: Math.abs(THREE.ShapeUtils.area(o.pts)) })).filter((o) => o.area > 60).sort((a, b) => b.area - a.area)
  const inside = (pt, poly) => { let c = false; for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) if (poly[a].y > pt.y !== poly[b].y > pt.y && pt.x < ((poly[b].x - poly[a].x) * (pt.y - poly[a].y)) / (poly[b].y - poly[a].y) + poly[a].x) c = !c; return c }
  const solid = []
  for (const o of items) {
    const parents = items.filter((q) => q !== o && q.area > o.area && inside(o.pts[0], q.pts))
    if (parents.length % 2 === 0) solid.push(o)
    else parents.at(-1).s.holes.push(o.s)
  }
  return solid.map((o) => o.s)
}
const shapes = await emblemShapes()
function emblem(height, depth, bevel, curve) {
  const g = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.55, bevelOffset: -bevel * 0.3, bevelSegments: bevel > 6 ? 3 : 1, curveSegments: curve })
  g.center(); g.computeBoundingBox()
  const s = height / (g.boundingBox.max.y - g.boundingBox.min.y); g.scale(s, s, s); g.deleteAttribute('uv')
  return toCreasedNormals(g, 0.6)
}
const lathe = (pts, seg = 72) => { const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg); g.deleteAttribute('uv'); return mergeVertices(g) }
const smooth = (pts, n = 48) => new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(n).map((v) => [Math.max(0, v.x), v.y])
const mesh = (g, m, name, pos = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.name = name; o.position.set(...pos); return o }
const noUv = (g) => { g.deleteAttribute('uv'); return g }

function perfume() {
  const r = new THREE.Group(); r.name = 'perfume'
  r.add(mesh(noUv(new RoundedBoxGeometry(1.5, 1.9, 0.72, 6, 0.12)), glass, 'glass', [0, 0.95, 0]))
  r.add(mesh(noUv(new RoundedBoxGeometry(1.24, 1.32, 0.46, 4, 0.07)), amber, 'liquid', [0, 0.84, 0]))
  r.add(mesh(lathe([[0, 0], [0.24, 0], [0.26, 0.02], [0.26, 0.1], [0.21, 0.12], [0.21, 0.22], [0, 0.22]], 48), gold, 'collar', [0, 1.88, 0]))
  // fluted cap
  const s = new THREE.Shape(), N = 28
  for (let i = 0; i <= N * 5; i++) { const a = (i / (N * 5)) * Math.PI * 2, R = 0.36 + 0.012 * Math.cos(a * N); i ? s.lineTo(Math.cos(a) * R, Math.sin(a) * R) : s.moveTo(R, 0) }
  const cap = noUv(new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 3 }))
  cap.rotateX(-Math.PI / 2)
  r.add(mesh(cap, gold, 'cap', [0, 2.1, 0]))
  r.add(mesh(emblem(0.74, 26, 5, 3), gold, 'mark', [0, 0.95, 0.375]))
  return r
}
function attar() {
  const r = new THREE.Group(); r.name = 'attar'
  const outer = smooth([[0.3, 0], [0.4, 0.03], [0.36, 0.12], [0.44, 0.24], [0.72, 0.6], [0.7, 0.98], [0.42, 1.28], [0.2, 1.46], [0.17, 1.62], [0.19, 1.68]])
  r.add(mesh(lathe([[0, 0], ...outer, [0.13, 1.68], [0.12, 1.5], [0, 1.48]]), glass, 'glass'))
  const inner = smooth([[0.2, 0.26], [0.36, 0.3], [0.62, 0.62], [0.6, 0.94], [0.4, 1.16]], 30)
  r.add(mesh(lathe([[0, 0.24], ...inner, [0, 1.16]]), oil, 'liquid'))
  r.add(mesh(lathe([[0, 0], [0.42, 0], [0.44, 0.02], [0.44, 0.07], [0.38, 0.1], [0, 0.1]]), gold, 'foot', [0, -0.04, 0]))
  r.add(mesh(lathe([[0.15, 0], [0.235, 0], [0.25, 0.025], [0.235, 0.05], [0.2, 0.06], [0.2, 0.16], [0.24, 0.18], [0.24, 0.22], [0, 0.22]]), gold, 'collar', [0, 1.6, 0]))
  const stop = smooth([[0.07, 0], [0.1, 0.08], [0.24, 0.26], [0.2, 0.44], [0.075, 0.6], [0.045, 0.66], [0.07, 0.72], [0.05, 0.8], [0.004, 0.96]], 56)
  r.add(mesh(lathe([[0, 0], ...stop, [0, 0.965]]), gold, 'stopper', [0, 1.8, 0]))
  // gold filigree cage: eight ribs that follow the glass
  const ribs = []
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, c = new THREE.CatmullRomCurve3(outer.filter((_, i) => i > 8 && i % 3 === 0).map(([x, y], i, arr) => { const t = a + Math.sin((i / (arr.length - 1)) * Math.PI) * 0.36; return new THREE.Vector3(Math.cos(t) * (x + 0.006), y, Math.sin(t) * (x + 0.006)) }))
    ribs.push(noUv(new THREE.TubeGeometry(c, 40, 0.0105, 6)))
    const c2 = new THREE.CatmullRomCurve3(c.points.map((p, i, arr) => { const rr = Math.hypot(p.x, p.z), t = a - Math.sin((i / (arr.length - 1)) * Math.PI) * 0.36; return new THREE.Vector3(Math.cos(t) * rr, p.y, Math.sin(t) * rr) }))
    ribs.push(noUv(new THREE.TubeGeometry(c2, 40, 0.0105, 6)))
  }
  r.add(mesh(mergeGeometries(ribs), gold, 'filigree'))
  return r
}
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
async function save(obj, name) {
  const buf = Buffer.from(await new GLTFExporter().parseAsync(obj, { binary: true }))
  const doc = await io.readBinary(new Uint8Array(buf))
  await doc.transform(dedup(), weld(), prune(), meshopt({ encoder: MeshoptEncoder, level: 'high' }))
  const small = await io.writeBinary(doc)
  await writeFile(new URL(`../public/models/${name}.glb`, import.meta.url), small)
  let t = 0; obj.traverse((o) => { if (o.geometry) t += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 })
  console.log(name, (small.length / 1024).toFixed(0) + ' KB', Math.round(t) + ' triangles')
}
const e = new THREE.Group(); e.add(mesh(mergeVertices(emblem(2.6, 70, 14, 7), 1e-5), gold, 'emblem'))
await save(e, 'emblem'); await save(perfume(), 'perfume'); await save(attar(), 'attar')
