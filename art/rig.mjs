// Turns the pictures in art/ into what the page loads: small WebP files, and gecko.json, a mesh whose points know which bones move them.
// Run: node rig.mjs
import { createRequire } from 'node:module';
import { writeFileSync, statSync } from 'node:fs';
import assert from 'node:assert';
const sharp = createRequire(new URL('../../package.json', import.meta.url))('sharp'), here = (f) => new URL(f, import.meta.url).pathname;
const read = async (f) => { const { data, info } = await sharp(here(f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); for (let i = 3; i < data.length; i += 4) data[i] = data[i] < 10 ? 0 : Math.min(255, data[i] * 1.012); return { data, w: info.width, h: info.height }; };
const save = async ({ data, w, h }, box, wide, f, quality = 84) => { await sharp(data, { raw: { width: w, height: h, channels: 4 } }).extract(box).resize(wide).webp({ quality, alphaQuality: 95 }).toFile(here(f)); console.log(f, (statSync(here(f)).size / 1024).toFixed(0), 'KB'); };

/* ---------- gecko: joints, and the cut across each joint, in picture pixels ---------- */
const LEGS = [
  { joints: [[462, 322], [368, 342], [322, 267]], cuts: [[444, 280, 438, 368], [382, 310, 356, 370], [304, 290, 352, 260]], palm: [318, 248] },
  { joints: [[566, 322], [660, 344], [702, 270]], cuts: [[584, 280, 591, 370], [646, 313, 669, 376], [670, 268, 726, 294]], palm: [706, 248] },
  { joints: [[478, 815], [395, 760], [328, 784]], cuts: [[450, 750, 464, 880], [390, 794, 396, 722], [354, 752, 337, 824]], palm: [316, 770] },
  { joints: [[556, 815], [627, 762], [700, 788]], cuts: [[582, 750, 568, 880], [638, 798, 630, 725], [676, 754, 694, 828]], palm: [708, 772] },
];
const g = await read('art/gecko.png'), { w, h } = g, CELL = 12, TOP = 9, END = 1520, MID = 513;
const solid = new Uint8Array(w * h), part = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) solid[i] = g.data[i * 4 + 3] > 100 ? 1 : 0;
const wall = new Uint8Array(w * h); for (const { cuts } of LEGS) for (const [a, b, c, d] of cuts) for (let t = 0; t <= 1; t += 0.002) for (const o of [0, 1]) wall[Math.round(b + (d - b) * t) * w + Math.round(a + (c - a) * t) + o] = 1;
const spread = (seeds, ok) => { const q = [...seeds]; for (let k = 0; k < q.length; k++) for (const o of [1, -1, w, -w]) { const n = q[k] + o; if (n >= 0 && n < w * h && !part[n] && ok(n)) { part[n] = part[q[k]]; q.push(n); } } return q; };
const seed = ([x, y], id) => { const i = Math.round(y) * w + Math.round(x); assert(solid[i] && !wall[i] && !part[i], `seed ${id} at ${x},${y}`); part[i] = id; return i; };
const half = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; // part: 1 body, then 2 to 4 for the first leg, 5 to 7 for the second...
let all = spread([seed([MID, 500], 1)], (n) => solid[n] && !wall[n]);
LEGS.forEach(({ joints: [a, b, c], palm }, l) => { for (const [p, k] of [[half(a, b), 0], [half(b, c), 1], [palm, 2]]) all = all.concat(spread([seed(p, 2 + l * 3 + k)], (n) => solid[n] && !wall[n])); });
spread(all, () => true); // the empty space belongs to the nearest part

const near = (x, y, [a, b, c, d]) => { const t = Math.min(1, Math.max(0, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); return Math.hypot(x - a - (c - a) * t, y - b - (d - b) * t); };
const share = (d, r) => { const t = Math.min(1, d / r); return 0.5 * (1 - t * t * (3 - 2 * t)); }; // half and half on the joint, nothing at r
const points = [], at = new Map(), legs = [], trunk = [], R = [26, 22, 15];
const point = (cx, cy) => {
  const key = cy * 999 + cx; if (at.has(key)) return at.get(key);
  const x = Math.min(w - 1, cx * CELL), y = Math.min(h - 1, cy * CELL), id = part[y * w + x], bones = {};
  const d = (l, k) => share(near(x, y, LEGS[l].cuts[k]), R[k]);
  if (id === 1) { const l = [0, 1, 2, 3].sort((a, b) => d(b, 0) - d(a, 0))[0], s = d(l, 0); bones[-1] = 1 - s; if (s) bones[l * 3] = s; }
  else { const l = Math.floor((id - 2) / 3), k = (id - 2) % 3, up = d(l, k), low = k < 2 ? d(l, k + 1) : 0; bones[l * 3 + k] = 1 - up - low; if (up) bones[k ? l * 3 + k - 1 : -1] = up; if (low) bones[l * 3 + k + 1] = low; }
  points.push([x, y, Object.entries(bones).map(([b, s]) => [+b, +s.toFixed(3)])]); at.set(key, points.length - 1); points.at(-1).id = id; return points.length - 1;
};
const joined = (a, b) => a === b || (Math.min(a, b) === 1 && (Math.max(a, b) - 2) % 3 === 0) || (a > 1 && b > 1 && Math.floor((a - 2) / 3) === Math.floor((b - 2) / 3) && Math.abs(a - b) === 1);
for (let cy = 0; cy * CELL < h; cy++) for (let cx = 0; cx * CELL < w; cx++) {
  let any = false; for (let y = cy * CELL - 1; y <= (cy + 1) * CELL + 1 && !any; y++) for (let x = cx * CELL - 1; x <= (cx + 1) * CELL + 1; x++) if (g.data[(y * w + x) * 4 + 3] > 0) { any = true; break; }
  if (!any) continue;
  const q = [point(cx, cy), point(cx + 1, cy), point(cx, cy + 1), point(cx + 1, cy + 1)], id = q.map((i) => points[i].id);
  if (!id.every((a) => id.every((b) => joined(a, b)))) { console.log('left out a cell between two parts at', cx * CELL, cy * CELL); continue; }
  (id.some((i) => i > 1) ? legs : trunk).push(q[0], q[1], q[2], q[1], q[3], q[2]);
}
for (const [, , b] of points) assert(Math.abs(b.reduce((s, [, v]) => s + v, 0) - 1) < 0.01);
const tail = trunk.findIndex((i, k) => k % 3 === 0 && points[i][1] >= 876); // rows run from nose to tail, so the tail is the end of the list
writeFileSync(here('gecko.json'), JSON.stringify({ w, h, mid: MID, top: TOP, end: END, joints: LEGS.map((l) => l.joints), points: points.map(([x, y, b]) => [x, y, b]), legs, trunk, tail }));
console.log('gecko.json', (statSync(here('gecko.json')).size / 1024).toFixed(0), 'KB,', points.length, 'points,', (legs.length + trunk.length) / 3, 'triangles');
await save(g, { left: 0, top: 0, width: w, height: h }, 720, 'gecko.webp');

/* ---------- moth: the wings flap, the body does not ---------- */
const m = await read('art/moth.png'), side = [[372, 170], [480, 312], [560, 402], [572, 440], [552, 500], [536, 560], [546, 620], [568, 662], [572, 760], [580, 900], [600, 1080], [618, 1225]], M = 627;
const ring = [...side, ...side.map(([x, y]) => [2 * M - x, y]).reverse()].map((p) => p.join(',')).join(' ');
const mask = async (inner, blur) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${m.w}" height="${m.h}"><rect width="100%" height="100%"/>${inner}</svg>`)).blur(blur).extractChannel(0).raw().toBuffer();
const keep = await mask(`<polygon points="${ring}" fill="#fff"/>`, 5), drop = await mask(`<path d="M350 150 480 316 560 402 572 440H682L694 402 774 316 904 150Z M560 700H694L654 1230H600Z" fill="#fff"/>`, 1);
const layer = (f) => { const data = Buffer.from(m.data); for (let i = 0; i < f.length; i++) data[i * 4 + 3] = data[i * 4 + 3] * f[i] / 255; return { ...m, data }; }, square = { left: 0, top: 0, width: m.w, height: m.h };
await save(layer(keep), square, 280, 'moth-body.webp'); await save(layer(drop.map((v) => 255 - v)), square, 280, 'moth-wings.webp');

/* ---------- lamp ---------- */
await save(await read('art/capiz.png'), { left: 66, top: 226, width: 1124, height: 856 }, 560, 'capiz.webp');
