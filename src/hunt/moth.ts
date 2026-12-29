import { clamp, lerp, random, smooth } from '../maths.ts';
import type { Point } from '../types.ts';
import { spot, type Place } from './place.ts';

export type Moth = Place & Point & {
  state: 'flying' | 'sitting' | 'caught';
  /** Seconds since it was let out. Below zero it still waits its turn. */
  age: number;
  /** Makes no two of them move alike. */
  seed: number;
  turn: number;
  button: HTMLButtonElement;
  /** While it is caught: how far the mouth has turned it, and how much of it is left. */
  grip: { turn: number; size: number };
};

const SIZE = 56;
const FLIGHT = 2.4;

export function createMoth(place: Place, order: number, button: HTMLButtonElement): Moth {
  return { ...place, x: -99, y: -99, state: 'flying', age: -order * 0.28, seed: random(0, 9), turn: random(-0.6, 0.6), button, grip: { turn: 0, size: 1 } };
}

/** One step of flying in from the middle of the window, or of sitting almost still. A caught one is moved by the butiki. */
export function moveMoth(moth: Moth, seconds: number, time: number, still: boolean) {
  const land = spot(moth.mark, moth.push);
  moth.age += seconds;
  if (moth.state === 'flying') {
    const way = still ? 1 : clamp(moth.age / FLIGHT, 0, 1);
    const near = smooth(way);
    const round = 150 * (1 - way * 0.4);
    const angle = moth.seed + moth.age * 5;
    const from = { x: scrollX + innerWidth / 2 + Math.cos(angle) * round, y: scrollY + innerHeight * 0.35 + Math.sin(angle * 1.3) * round * 0.6 };
    moth.x = lerp(from.x, land.x, near);
    moth.y = lerp(from.y, land.y, near);
    if (way === 1) moth.state = 'sitting';
  }
  if (moth.state === 'sitting') {
    moth.x = land.x + Math.sin(time * 0.9 + moth.seed) * 2;
    moth.y = land.y + Math.cos(time * 0.7 + moth.seed) * 1.6;
  }
  moth.button.style.transform = `translate(${moth.x - scrollX}px, ${moth.y - scrollY}px)`;
}

export function drawMoth(ctx: CanvasRenderingContext2D, moth: Moth, wings: ImageBitmap, trunk: ImageBitmap, time: number, still: boolean, hunted: boolean) {
  const { state, seed, grip } = moth;
  if (state === 'flying' && moth.age < 0) return;
  let flap = 0.88 + 0.12 * Math.sin(time * 3 + seed);
  if (state === 'flying') flap = 0.3 + 0.7 * Math.abs(Math.sin(time * 26 + seed));
  else if (state === 'caught') flap = 0.6 + 0.2 * Math.sin(time * 60);
  else if (hunted) flap = 0.7 + 0.3 * Math.sin(time * 34);
  if (still) flap = 1;
  const size = SIZE * (state === 'caught' ? grip.size : moth.button.matches(':hover, :focus-visible') ? 1.2 : 1);
  ctx.save();
  ctx.translate(moth.x, moth.y);
  ctx.rotate(moth.turn + grip.turn);
  ctx.shadowColor = 'rgba(0, 0, 0, .5)';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = state === 'flying' ? 20 : 6; // the higher it is, the further its shadow
  ctx.drawImage(wings, (-size * flap) / 2, -size / 2, size * flap, size);
  ctx.shadowColor = 'transparent';
  ctx.drawImage(trunk, -size / 2, -size / 2, size, size);
  ctx.restore();
}
