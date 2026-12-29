import { angle, clamp, distance, lerp, random, toward, wrap } from '../maths.ts';
import type { Box, Placed, Point } from '../types.ts';
import { GAP, NECK, TAIL, type Body } from './body.ts';

/** From the neck to the mouth. */
const REACH = NECK * GAP;
const LUNGE = 0.11;
const HOLD = 0.85;

/** Somewhere it wants to be: how near is near enough, and how far it lets it go before it follows. */
type Goal = Point & { keep: number; slack: number; face?: number };

/** What the butiki wants, and how it moves to get it. `swallowed` is called when a moth has gone down. */
export function createMind(body: Body, follow: boolean, swallowed: () => void) {
  let mode: 'free' | 'aim' | 'lunge' | 'hold' = 'free';
  let left = 0; // seconds left of aiming, lunging or holding
  let going = false;
  let burst = 0; // a gecko runs in short bursts
  let rest = 0;
  let climbs = false; // it has come to the edge of the window
  let prey: Point | null = null;
  let from: Placed = { x: 0, y: 0, a: 0 }; // where the lunge began
  let bitten = 0; // which way the head pointed when it bit
  let cursor = { x: 0, y: 0, at: -Infinity };
  let run = { x: 0, y: 0, left: 0 }; // away from the hand that grabbed it

  function goal(time: number, view: Box, moths: Point[]): Goal {
    const { scale } = body;
    if (prey) return { ...prey, keep: (REACH + 24) * scale, slack: 4 };
    if (run.left > 0) return { ...run, keep: 10, slack: 4 };
    if (!follow) return resting(view);
    if (time - cursor.at < 5) return { ...cursor, keep: 100 * scale, slack: 60 * scale };
    const [near] = moths.filter(({ y }) => y > view.y && y < view.y + view.h).sort((a, b) => distance(a, body) - distance(b, body));
    if (near) return { x: near.x, y: near.y, keep: 125 * scale, slack: 60 * scale };
    return { x: view.x + view.w * 0.4, y: view.y + view.h * 0.45, keep: 30 * scale, slack: 120 * scale };
  }

  /** On a page someone is reading, it rests at the nearest side of the window, lying along the edge. */
  function resting(view: Box): Goal {
    const { scale } = body;
    const x = body.x < view.x + view.w / 2 ? view.x + 44 * scale : view.x + view.w - 44 * scale;
    // It comes to the edge lower down and climbs from there, so its body is behind it and not across the page.
    const off = Math.abs(body.x - x);
    if (off < 15 * scale) climbs = true;
    if (off > 60 * scale) climbs = false;
    const y = view.y + view.h * 0.2 + (climbs ? 0 : 230 * scale);
    return { x, y, keep: 12 * scale, slack: 20 * scale, face: Math.sin(body.a) > 0 ? Math.PI / 2 : -Math.PI / 2 };
  }

  /** Bites, and holds on: a house gecko has no long tongue to shoot. */
  function bite(seconds: number) {
    left -= seconds;
    if (mode === 'aim' && left <= 0) {
      mode = 'lunge';
      left = LUNGE;
      from = { x: body.x, y: body.y, a: body.a };
    }
    if (mode === 'lunge') {
      const way = 1 - Math.max(0, left) / LUNGE;
      const to = angle(from, prey!);
      const mouth = toward(to, (REACH + 1) * body.scale);
      body.x = lerp(from.x, prey!.x - mouth.x, way);
      body.y = lerp(from.y, prey!.y - mouth.y, way);
      body.a = from.a + wrap(to - from.a) * way;
      body.look = 0;
      if (left <= 0) {
        mode = 'hold';
        left = HOLD;
        bitten = body.a;
      }
    }
    if (mode === 'hold') {
      body.shake = left > 0.4 ? Math.sin((HOLD - left) * 34) * 0.26 : 0; // two hard shakes, then it goes down
      if (left <= 0) {
        leave();
        body.lump = 1;
        body.lips = 1;
        rest = 1.1;
        swallowed();
      }
    }
  }

  function leave() {
    mode = 'free';
    prey = null;
    body.shake = 0;
  }

  /** The page was scrolled away from under it: it waits just outside the window, and runs back in. */
  function keepNear(view: Box) {
    const out = 170 * body.scale;
    const { x, y } = body.nodes[12];
    const by = { x: clamp(x, view.x - out, view.x + view.w + out) - x, y: clamp(y, view.y - out, view.y + view.h + out) - y };
    if (by.x || by.y) body.shift(by);
  }

  return {
    think(seconds: number, time: number, view: Box, moths: Point[]) {
      if (mode === 'free') keepNear(view);
      else bite(seconds);
      run.left -= seconds;

      const to = goal(time, view, moths);
      const far = distance(to, body);
      const turn = wrap(angle(body, to) - body.a);
      const { scale } = body;
      let speed = 0;
      let watch = turn;
      if (mode === 'free') {
        if (rest > 0) rest -= seconds;
        else if (prey && far < (REACH - 6) * scale) speed = -170 * scale; // it stands on it, so first it backs off
        else if (far > to.keep + (going ? 0 : to.slack)) {
          going = true;
          if (prey && far < to.keep + 95 * scale) speed = 105 * scale; // the last stretch is slow
          else {
            speed = 430 * scale;
            burst -= seconds;
            if (burst < 0) {
              burst = random(0.35, 0.8);
              rest = prey ? random(0.07, 0.16) : random(0.08, 0.3);
            }
          }
        } else {
          going = false;
          if (prey && Math.abs(turn) < 0.3) {
            mode = 'aim';
            left = 0.42;
          }
        }
        if (to.face !== undefined && !going) {
          // At rest: straight up or down, and only the head follows the cursor.
          const straight = wrap(to.face - body.a);
          if (Math.abs(straight) > 0.05) body.a += clamp(straight, -1, 1) * seconds * 4.5;
          watch = time - cursor.at < 5 ? wrap(angle(body, cursor) - body.a) : 0;
        } else if (speed > 0 || (prey && speed === 0) || Math.abs(turn) > 0.6) body.a += clamp(turn, -1, 1) * seconds * (speed > 0 ? 7.5 : 4.5);
        if (speed > 0) speed *= clamp(Math.cos(turn), 0.12, 1);
        // A gecko has no eyelids to blink with, so now and then it licks its eye.
        const idle = !prey && !going && run.left <= 0 && body.lick <= 0 && body.lips <= 0;
        if (idle && Math.random() < seconds / 5) {
          body.lick = 1;
          body.side = Math.random() < 0.5 ? -1 : 1;
        }
      }
      body.quiver = mode === 'aim';
      body.look = lerp(body.look, clamp(watch, -0.6, 0.6), Math.min(1, seconds * 7));
      body.speed = lerp(body.speed, speed, Math.min(1, seconds * (speed ? 14 : 20)));
    },

    hunt(moth: Point) {
      prey = moth;
      rest = body.lick = body.lips = 0;
    },

    leave,

    /** Where the moth in its mouth is, how far it was turned, and how much of it is left. */
    grip() {
      if (mode !== 'hold') return null;
      const { x, y } = body.on(clamp((0.4 - left) * 5, 0, 2), 0);
      return { x, y, turn: body.nodes[0].a - bitten, size: clamp(left / 0.4, 0.2, 1) };
    },

    notice(at: Point, time: number) {
      cursor = { ...at, at: time };
    },

    /** Grabbed: it drops its tail and runs. Returns the tail, or null when the hand missed or there is no tail to drop. */
    grab(at: Point, view: Box): Placed[] | null {
      const touched = body.nodes.some((node, i) => distance(node, at) < (i > TAIL ? 14 : 24) * body.scale);
      if (!touched || body.tail < 1) return null;
      const away = toward(angle(at, body) + random(-0.6, 0.6), 330 * body.scale);
      run = { x: clamp(body.x + away.x, view.x + 60, view.x + view.w - 60), y: clamp(body.y + away.y, view.y + 80, view.y + view.h - 80), left: 1.1 };
      rest = 0;
      cursor.at = -Infinity;
      body.tail = 0;
      return body.nodes.slice(TAIL).map((node) => ({ ...node }));
    },

    /** Straight to its resting place, for people who asked for less motion. */
    sit(view: Box) {
      body.x = view.x + view.w - 44 * body.scale; // the right side: most pages have their menu on the left
      const { x, y } = resting(view);
      body.place({ x, y, a: -Math.PI / 2 });
    },
  };
}
