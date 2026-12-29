// Turns the original pictures into what the extension loads: small WebP files, and gecko.json,
// a net of triangles whose points know which bones move them.
// Run: npm run pictures
import sharp from 'sharp';
import assert from 'node:assert/strict';
import { statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const path = (file) => fileURLToPath(new URL(file, import.meta.url));
const size = (file) => console.log(file, `${(statSync(path(file)).size / 1024).toFixed(0)} KB`);

/** The pixels of a picture. Its nearly empty pixels become empty, and its nearly solid ones solid. */
async function read(file) {
  const { data, info } = await sharp(path(file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) data[i] = data[i] < 10 ? 0 : Math.min(255, data[i] * 1.012);
  return { data, w: info.width, h: info.height };
}

async function save({ data, w, h }, file, width, box = { left: 0, top: 0, width: w, height: h }) {
  await sharp(data, { raw: { width: w, height: h, channels: 4 } }).extract(box).resize(width).webp({ quality: 84, alphaQuality: 95 }).toFile(path(file));
  size(file);
}

/* ---------- The gecko ---------- */

// All in pixels of gecko.png. Each leg has a hip, a knee and a foot, and a line across each of these joints: x1, y1, x2, y2.
const LEGS = [
  { joints: [[462, 322], [368, 342], [322, 267]], cuts: [[444, 280, 438, 368], [382, 310, 356, 370], [304, 290, 352, 260]], palm: [318, 248] },
  { joints: [[566, 322], [660, 344], [702, 270]], cuts: [[584, 280, 591, 370], [646, 313, 669, 376], [670, 268, 726, 294]], palm: [706, 248] },
  { joints: [[478, 815], [395, 760], [328, 784]], cuts: [[450, 750, 464, 880], [390, 794, 396, 722], [354, 752, 337, 824]], palm: [316, 770] },
  { joints: [[556, 815], [627, 762], [700, 788]], cuts: [[582, 750, 568, 880], [638, 798, 630, 725], [676, 754, 694, 828]], palm: [708, 772] },
];
const [MID, TOP, END] = [513, 9, 1520]; // the line down its back, its nose, and the tip of its tail
const TAIL = TOP + ((END - TOP) * 19) / 33; // where the tail comes off: node 19 of 33, as in src/butiki/body.ts
const CELL = 12; // the size of one square of the net
const BLEND = [26, 22, 15]; // how far from a hip, a knee and a foot the skin follows both bones

const gecko = await read('gecko.png');
const { w, h } = gecko;

// 1. Which part each pixel belongs to: 1 is the body, 2 to 4 are the first leg from hip to foot, 5 to 7 the second, and so on.
// Every part grows from one point inside it until it meets a cut or the edge of the picture.
const solid = Array.from({ length: w * h }, (_, i) => gecko.data[i * 4 + 3] > 100);
const wall = new Uint8Array(w * h);
for (const [x1, y1, x2, y2] of LEGS.flatMap((leg) => leg.cuts)) {
  for (let t = 0; t <= 1; t += 0.002) {
    const i = Math.round(y1 + (y2 - y1) * t) * w + Math.round(x1 + (x2 - x1) * t);
    wall[i] = wall[i + 1] = 1;
  }
}
const part = new Uint8Array(w * h);
function grow(from, allowed) {
  const pixels = [...from];
  for (const pixel of pixels) {
    for (const next of [pixel + 1, pixel - 1, pixel + w, pixel - w]) {
      if (next < 0 || next >= w * h || part[next] || !allowed(next)) continue;
      part[next] = part[pixel];
      pixels.push(next);
    }
  }
  return pixels;
}
function plant([x, y], id) {
  const i = Math.round(y) * w + Math.round(x);
  assert(solid[i] && !wall[i] && !part[i], `part ${id} can't start at ${x}, ${y}`);
  part[i] = id;
  return grow([i], (pixel) => solid[pixel] && !wall[pixel]);
}
const between = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const grown = plant([MID, 500], 1);
LEGS.forEach(({ joints: [hip, knee, foot], palm }, leg) => {
  [between(hip, knee), between(knee, foot), palm].forEach((start, bone) => {
    for (const pixel of plant(start, 2 + leg * 3 + bone)) grown.push(pixel);
  });
});
grow(grown, () => true); // empty pixels belong to the nearest part

// 2. The points of the net. A point near a joint is shared by the bones on both sides, so the skin bends there and does not tear.
const points = [];
const parts = []; // the part each point is in
const made = new Map();
function distanceTo([x1, y1, x2, y2], x, y) {
  const t = Math.min(1, Math.max(0, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2)));
  return Math.hypot(x - x1 - (x2 - x1) * t, y - y1 - (y2 - y1) * t);
}
/** The share of the bone across this joint: a half on the joint itself, and nothing where the blend ends. */
function share(leg, joint, x, y) {
  const t = Math.min(1, distanceTo(LEGS[leg].cuts[joint], x, y) / BLEND[joint]);
  return 0.5 * (1 - t * t * (3 - 2 * t));
}
function pointAt(column, row) {
  const key = `${column} ${row}`;
  if (made.has(key)) return made.get(key);
  const [x, y] = [Math.min(w - 1, column * CELL), Math.min(h - 1, row * CELL)];
  const id = part[y * w + x];
  const bones = new Map(); // bone: share. Bones are numbered 0 to 11, three for each leg. The spine is -1
  if (id === 1) {
    const [leg] = [0, 1, 2, 3].sort((a, b) => share(b, 0, x, y) - share(a, 0, x, y));
    const own = share(leg, 0, x, y);
    if (own) bones.set(leg * 3, own);
    bones.set(-1, 1 - own);
  } else {
    const [leg, bone] = [Math.floor((id - 2) / 3), (id - 2) % 3];
    const up = share(leg, bone, x, y);
    const down = bone < 2 ? share(leg, bone + 1, x, y) : 0;
    if (up) bones.set(bone ? leg * 3 + bone - 1 : -1, up);
    if (down) bones.set(leg * 3 + bone + 1, down);
    bones.set(leg * 3 + bone, 1 - up - down);
  }
  made.set(key, points.length);
  points.push([x, y, [...bones].map(([bone, part]) => [bone, +part.toFixed(3)])]);
  parts.push(id);
  return points.length - 1;
}

// 3. The triangles: two for every square of the net that has something in it.
const legOf = (id) => Math.floor((id - 2) / 3);
/** Whether two parts are joined to each other: the body to a thigh, or two bones next to each other in one leg. */
function joined(a, b) {
  if (a === b) return true;
  const [low, high] = [Math.min(a, b), Math.max(a, b)];
  return low === 1 ? (high - 2) % 3 === 0 : legOf(low) === legOf(high) && high - low === 1;
}
function hasPixels(column, row) {
  for (let y = Math.max(0, row * CELL - 1); y <= Math.min(h - 1, (row + 1) * CELL + 1); y++) {
    for (let x = Math.max(0, column * CELL - 1); x <= Math.min(w - 1, (column + 1) * CELL + 1); x++) {
      if (gecko.data[(y * w + x) * 4 + 3] > 0) return true;
    }
  }
  return false;
}
const legs = [];
const trunk = [];
for (let row = 0; row * CELL < h; row++) {
  for (let column = 0; column * CELL < w; column++) {
    if (!hasPixels(column, row)) continue;
    const [a, b, c, d] = [pointAt(column, row), pointAt(column + 1, row), pointAt(column, row + 1), pointAt(column + 1, row + 1)];
    const ids = [a, b, c, d].map((point) => parts[point]);
    if (!ids.every((one) => ids.every((other) => joined(one, other)))) {
      console.log(`left out the square at ${column * CELL}, ${row * CELL}: it lies between two parts that don't touch`);
      continue;
    }
    (ids.some((id) => id > 1) ? legs : trunk).push(a, b, c, b, d, c);
  }
}
// The rows run from the nose to the tail, so the tail is the end of the list. This is where it begins.
const tail = trunk.findIndex((point, i) => i % 3 === 0 && points[point][1] >= TAIL);

writeFileSync(path('gecko.json'), JSON.stringify({ w, h, mid: MID, top: TOP, end: END, joints: LEGS.map((leg) => leg.joints), points, legs, trunk, tail }));
size('gecko.json');
console.log(`${points.length} points, ${(legs.length + trunk.length) / 3} triangles`);
await save(gecko, 'gecko.webp', 720);

/* ---------- The moth: the wings flap, the body does not, so they are two pictures ---------- */

const moth = await read('moth.png');
const MIDDLE = 627;
const BODY = [[372, 170], [480, 312], [560, 402], [572, 440], [552, 500], [536, 560], [546, 620], [568, 662], [572, 760], [580, 900], [600, 1080], [618, 1225]]; // its left side, with a feeler
const outline = [...BODY, ...BODY.map(([x, y]) => [2 * MIDDLE - x, y]).reverse()].join(' ');

/** A black and white picture the size of the moth, as one number for each pixel. */
const mask = (shape, blur) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${moth.w}" height="${moth.h}"><rect width="100%" height="100%"/>${shape}</svg>`)).blur(blur).extractChannel(0).raw().toBuffer();
function cutOut(keep) {
  const data = Buffer.from(moth.data);
  keep.forEach((share, i) => { data[i * 4 + 3] = (data[i * 4 + 3] * share) / 255; });
  return { ...moth, data };
}
const body = await mask(`<polygon points="${outline}" fill="#fff"/>`, 5);
const notWings = await mask('<path d="M350 150 480 316 560 402 572 440H682L694 402 774 316 904 150Z M560 700H694L654 1230H600Z" fill="#fff"/>', 1);
await save(cutOut(body), 'moth-body.webp', 280);
await save(cutOut(notWings.map((share) => 255 - share)), 'moth-wings.webp', 280);

/* ---------- The lamp on the demo page ---------- */

await save(await read('capiz.png'), '../demo/capiz.webp', 560, { left: 66, top: 226, width: 1124, height: 856 });
