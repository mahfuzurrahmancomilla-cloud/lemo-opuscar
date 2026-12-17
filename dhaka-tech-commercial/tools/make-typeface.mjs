// Convert a .woff/.ttf into the typeface JSON that three.js FontLoader reads.
import opentype from 'opentype.js';
import fs from 'node:fs';
const [src, out] = process.argv.slice(2);
const buf = fs.readFileSync(src);
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const scale = 1000 / font.unitsPerEm, r = (v) => Math.round(v * scale);
const glyphs = {};
const chars = ' ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789$/.,·+-&!?';
for (const ch of chars) {
  const g = font.charToGlyph(ch);
  let o = '';
  for (const c of g.path.commands) {
    if (c.type === 'M') o += `m ${r(c.x)} ${r(c.y)} `;
    else if (c.type === 'L') o += `l ${r(c.x)} ${r(c.y)} `;
    else if (c.type === 'Q') o += `q ${r(c.x)} ${r(c.y)} ${r(c.x1)} ${r(c.y1)} `;
    else if (c.type === 'C') o += `b ${r(c.x)} ${r(c.y)} ${r(c.x1)} ${r(c.y1)} ${r(c.x2)} ${r(c.y2)} `;
  }
  const bb = g.getBoundingBox();
  glyphs[ch] = { ha: r(g.advanceWidth), x_min: r(bb.x1), x_max: r(bb.x2), o: o.trim() };
}
fs.writeFileSync(out, JSON.stringify({
  glyphs, familyName: 'Outfit', ascender: r(font.ascender), descender: r(font.descender),
  underlinePosition: -100, underlineThickness: 50, resolution: 1000,
  boundingBox: { xMin: 0, yMin: r(font.descender), xMax: 1000, yMax: r(font.ascender) },
  original_font_information: { format: 0, fontFamily: 'Outfit' },
}));
console.log('wrote', out);
