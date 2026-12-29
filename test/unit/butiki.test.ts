import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createBody, BEND, GAP, NECK, TAIL } from '../../src/butiki/body.ts';
import { createMind } from '../../src/butiki/mind.ts';
import { distance, wrap } from '../../src/maths.ts';
import type { Mesh, Point } from '../../src/types.ts';

const mesh: Mesh = JSON.parse(readFileSync(new URL('../../art/gecko.json', import.meta.url), 'utf8'));
const view = { x: 0, y: 0, w: 1440, h: 813 };
const STEP = 1 / 60;

/** A butiki in an empty window. `run` lets time pass, and calls `each` after every frame. */
function setup(follow: boolean) {
  const eaten: number[] = [];
  let time = 0;
  const body = createBody(mesh);
  const mind = createMind(body, follow, () => eaten.push(time));
  body.scale = 1.25;
  body.place({ x: 700, y: 300, a: 0 });
  const run = (seconds: number, each = () => {}) => {
    for (let left = seconds; left > 0; left -= STEP) {
      time += STEP;
      mind.think(STEP, time, view, []);
      body.move(STEP, time);
      each();
    }
  };
  return { body, mind, eaten, run, look: (at: Point) => mind.notice(at, time) };
}

test('its spine never stretches, and no joint bends too far', () => {
  const { body, run, look } = setup(true);
  let at = 0;
  run(20, () => {
    look({ x: 700 + Math.cos(at) * 600, y: 400 + Math.sin(at * 1.7) * 350 });
    at += 0.03;
    for (let i = 1; i < body.nodes.length; i++) {
      const [p, q] = [body.nodes[i - 1], body.nodes[i]];
      assert.ok(Math.abs(distance(p, q) - GAP * body.scale) < 1e-6, `node ${i} is ${distance(p, q)} away`);
      if (i > NECK) assert.ok(Math.abs(wrap(q.a - p.a)) <= (i < TAIL ? BEND.trunk : BEND.tail) + 1e-6, `joint ${i} bends ${wrap(q.a - p.a)}`);
    }
  });
});

test('a foot that stands on the page does not slide', () => {
  const { body, run, look } = setup(true);
  let before = body.feet.map((foot) => ({ ...foot }));
  let steps = 0;
  look({ x: 1300, y: 700 });
  run(4, () => {
    body.feet.forEach((foot, i) => {
      if (before[i].step === 1 && foot.step === 1) assert.deepEqual([foot.x, foot.y], [before[i].x, before[i].y]);
      else steps++;
    });
    before = body.feet.map((foot) => ({ ...foot }));
  });
  assert.ok(steps > 20, 'it did walk');
});

test('on other people’s pages it rests at the edge, and only its head follows the cursor', () => {
  const { body, run, look } = setup(false);
  body.place({ x: 720, y: -75, a: Math.PI / 2 }); // it comes in from above
  look({ x: 720, y: 600 });
  run(12);
  assert.ok(Math.min(body.x, view.w - body.x) < 80, `it rests at ${body.x}`);
  const { x, y } = body;
  const inward = Math.max(...body.nodes.map((node) => Math.abs(node.x - x)));
  assert.ok(inward < 50 * body.scale, `it lies along the edge, but its body reaches ${inward} into the page`);
  run(3, () => look({ x: 720, y: 400 }));
  assert.ok(distance(body, { x, y }) < 1, 'it stays where it is');
  assert.ok(Math.abs(body.look) > 0.3, 'its head turned');
});

test('on the demo page it comes to the cursor', () => {
  const { body, run, look } = setup(true);
  look({ x: 1200, y: 600 });
  run(4);
  assert.ok(distance(body, { x: 1200, y: 600 }) < 230, `still ${distance(body, { x: 1200, y: 600 })} away`);
});

test('it hunts, bites, holds and swallows, once', () => {
  const { body, mind, eaten, run } = setup(false);
  const moth = { x: 1100, y: 650 };
  let held = 0;
  mind.hunt(moth);
  run(12, () => {
    if (!mind.grip()) return;
    held++;
    if (held === 1) assert.ok(distance(body.nodes[0], moth) < 12 * body.scale, 'its mouth is on the moth');
  });
  assert.equal(eaten.length, 1);
  assert.ok(eaten[0] < 6, `it took ${eaten[0]} seconds`);
  assert.ok(held > 40, 'it held it for a moment');
});

test('it lets go of a moth that is gone', () => {
  const { mind, eaten, run } = setup(false);
  mind.hunt({ x: 1100, y: 650 });
  run(0.3);
  mind.leave();
  run(8);
  assert.equal(eaten.length, 0);
});

test('grabbed, it drops its tail, runs, and grows a new one', () => {
  const { body, mind, run } = setup(false);
  assert.equal(mind.grab({ x: 20, y: 800 }, view), null, 'not when the click is elsewhere');
  const { x, y } = body.nodes[TAIL + 4];
  const tail = mind.grab({ x, y }, view);
  assert.ok(tail && tail.length === body.nodes.length - TAIL);
  assert.equal(mind.grab({ x, y }, view), null, 'it has only one');
  const from = { x: body.x, y: body.y };
  run(1);
  assert.ok(distance(body, from) > 100, 'it ran');
  run(8);
  assert.equal(body.tail, 1);
});

test('it runs back when the page is scrolled away from under it', () => {
  const { body, run } = setup(false);
  body.place({ x: 700, y: -4000, a: 0 });
  run(6);
  assert.ok(body.y > 0 && body.y < view.h, `it is at ${body.y}`);
});
