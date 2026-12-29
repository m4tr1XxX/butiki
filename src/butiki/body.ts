import { angle, clamp, distance, lerp, smooth, toward, wrap } from '../maths.ts';
import type { Mesh, Placed, Point } from '../types.ts';

/** The spine is a chain of nodes from the nose to the tip of the tail, all as far apart. Lengths are in units: one is a pixel in a window 1150 wide. */
export const NODES = 34;
export const GAP = 7;
/** This node leads, and the rest of the spine follows it. */
export const NECK = 6;
/** Where the tail begins, and where it comes off. */
export const TAIL = 19;
/** How far one joint can bend, in radians. */
export const BEND = { trunk: 0.19, tail: 0.27 };

export type Foot = Placed & {
  front: boolean;
  /** Feet step in diagonal pairs. */
  pair: number;
  /** Where the hip is: which node, and how far to the right of it. */
  at: number;
  hip: number;
  /** The lengths of the leg's two bones. */
  upper: number;
  lower: number;
  /** Where the foot stands in the picture: to the right of the hip's node, and ahead of it. */
  out: number;
  ahead: number;
  /** How far through a step, from 0 to 1. At 1 it is planted. */
  step: number;
  lift: number;
  pace: number;
  from: Placed;
};

/** Units for each pixel of the picture. */
export const unitsIn = (mesh: Mesh) => (GAP * (NODES - 1)) / (mesh.end - mesh.top);

/** A place between two nodes. */
export function along(nodes: Placed[], at: number): Placed {
  const i = clamp(Math.floor(at), 0, nodes.length - 2);
  const [p, q, way] = [nodes[i], nodes[i + 1], at - i];
  return { x: lerp(p.x, q.x, way), y: lerp(p.y, q.y, way), a: p.a + wrap(q.a - p.a) * way };
}

export type Body = ReturnType<typeof createBody>;

/** The skeleton: a spine that follows the neck, and four feet that hold on to the page. Only maths, nothing is drawn here. */
export function createBody(mesh: Mesh) {
  const unit = unitsIn(mesh);
  const length = (p: number[], q: number[]) => Math.hypot(q[0] - p[0], q[1] - p[1]) * unit;
  const feet: Foot[] = mesh.joints.map(([hip, knee, foot], i) => ({
    x: 0, y: 0, a: 0,
    front: i < 2,
    pair: i === 0 || i === 3 ? 0 : 1,
    at: ((hip[1] - mesh.top) * unit) / GAP,
    hip: (hip[0] - mesh.mid) * unit,
    upper: length(hip, knee),
    lower: length(knee, foot),
    out: (foot[0] - mesh.mid) * unit,
    ahead: (hip[1] - foot[1]) * unit,
    step: 1, lift: 0, pace: 0,
    from: { x: 0, y: 0, a: 0 },
  }));

  const body = {
    // The neck: where it is, which way it goes, and how fast.
    x: 0, y: 0, a: 0, speed: 0,
    scale: 1,
    /** How far the head is turned, and shaken. */
    look: 0, shake: 0,
    /** The tip of the tail quivers just before it bites. */
    quiver: false,
    /** How much of the tail is there, from 0 to 1. */
    tail: 1,
    /** Goes on while it moves, and makes it breathe. */
    time: 0,
    /** Which node the swallowed moth has come to, or -1. */
    lump: -1,
    /** Licking: from 1 down to 0. `side` is which eye. */
    lick: 0, lips: 0, side: 1,
    nodes: Array.from({ length: NODES }, (): Placed => ({ x: 0, y: 0, a: 0 })),
    feet,
    on, move, place, shift,
  };

  let stride = 0; // a walking gecko swings from side to side
  const heading = () => body.a + Math.sin(stride) * 0.3 * Math.min(1, body.speed / 220);

  /** A place on the body: at a node, so many units to its right, and so many ahead. */
  function on(at: number, right: number, ahead = 0): Placed {
    const node = along(body.nodes, at);
    const f = toward(node.a, ahead * body.scale);
    const r = toward(node.a + Math.PI / 2, right * body.scale);
    return { x: node.x + f.x + r.x, y: node.y + f.y + r.y, a: node.a };
  }

  function move(seconds: number, time: number) {
    body.time = time;
    const step = toward(body.speed < 0 ? body.a : heading(), body.speed * seconds);
    body.x += step.x;
    body.y += step.y;
    stride += (Math.abs(body.speed) * seconds) / (24 * body.scale);
    if (body.lump >= 0) body.lump += seconds * 11;
    if (body.lump > 16) body.lump = -1;
    body.lick = Math.max(0, body.lick - seconds / 1.1);
    body.lips = Math.max(0, body.lips - seconds / 0.9);
    body.tail = Math.min(1, body.tail + seconds / 7);
    pose(seconds, time);
    walk(seconds);
  }

  function pose(seconds: number, time: number) {
    const { nodes, scale } = body;
    const gap = GAP * scale;
    const a = heading();
    Object.assign(nodes[NECK], { x: body.x, y: body.y, a });
    for (let i = NECK - 1; i >= 0; i--) {
      const turned = a + (body.look + body.shake) * (i < 4 ? 1 : 0.5);
      const d = toward(turned, gap);
      Object.assign(nodes[i], { x: nodes[i + 1].x + d.x, y: nodes[i + 1].y + d.y, a: turned });
    }
    for (let i = NECK + 1; i < NODES; i++) {
      const [node, ahead] = [nodes[i], nodes[i - 1]];
      if (i > TAIL && seconds) {
        const quick = body.quiver && i > 25;
        const wag = Math.sin(time * (quick ? 26 : 1.7) - i * 0.42) * (quick ? 90 : 13) * ((i - TAIL) / 15) * scale * seconds;
        const d = toward(node.a + Math.PI / 2, wag);
        node.x += d.x;
        node.y += d.y;
      }
      const most = i < TAIL ? BEND.trunk : BEND.tail;
      node.a = ahead.a + clamp(wrap(angle(node, ahead) - ahead.a), -most, most);
      const d = toward(node.a, gap);
      node.x = ahead.x - d.x;
      node.y = ahead.y - d.y;
    }
  }

  /** Each foot holds the page until the body has moved on. Then it steps, together with the one across. */
  function walk(seconds: number) {
    const { scale, speed } = body;
    for (const foot of feet) {
      const rest = on(foot.at, foot.out, foot.ahead);
      if (foot.step < 1) {
        foot.step = Math.min(1, foot.step + seconds / foot.pace);
        const way = smooth(foot.step);
        const lead = toward(heading(), Math.min(speed * 0.045, 15 * scale));
        foot.x = lerp(foot.from.x, rest.x + lead.x, way);
        foot.y = lerp(foot.from.y, rest.y + lead.y, way);
        foot.a = foot.from.a + wrap(rest.a - foot.from.a) * way;
        foot.lift = Math.sin(foot.step * Math.PI);
        continue;
      }
      foot.lift = 0;
      const off = distance(foot, rest);
      const twisted = Math.abs(wrap(rest.a - foot.a)) > 0.6;
      const othersStand = feet.every((other) => other.pair === foot.pair || other.step === 1);
      if (off > 30 * scale || ((off > (speed > 30 ? 13 : 9) * scale || twisted) && othersStand)) {
        foot.from = { x: foot.x, y: foot.y, a: foot.a };
        foot.step = 0;
        foot.pace = speed > 200 ? 0.07 : 0.15;
      }
    }
  }

  /** Puts it somewhere at once, standing straight. */
  function place(at: Placed) {
    Object.assign(body, at, { speed: 0, look: 0, shake: 0 });
    body.nodes.forEach((node, i) => {
      const back = toward(at.a, (NECK - i) * GAP * body.scale);
      Object.assign(node, { x: at.x + back.x, y: at.y + back.y, a: at.a });
    });
    for (const foot of feet) Object.assign(foot, on(foot.at, foot.out, foot.ahead), { step: 1, lift: 0 });
  }

  /** Moves all of it by the same distance. */
  function shift(by: Point) {
    for (const point of [body, ...body.nodes, ...feet, ...feet.map((foot) => foot.from)]) {
      point.x += by.x;
      point.y += by.y;
    }
  }

  return body;
}
