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
};

const FLIGHT = 2.4;

export function createMoth(place: Place, order: number, button: HTMLButtonElement): Moth {
  return { ...place, x: -99, y: -99, state: 'flying', age: -order * 0.28, seed: Math.random() * 9, turn: Math.random() * 1.2 - 0.6, button };
}

/** One step of flying in from the middle of the window, or of sitting almost still. A caught one is moved by the butiki. */
export function moveMoth(moth: Moth, seconds: number, time: number, still: boolean) {
  const land = spot(moth.mark, moth.push);
  moth.age += seconds;
  if (moth.state === 'flying') {
    const way = still ? 1 : Math.min(1, Math.max(0, moth.age / FLIGHT));
    const near = way * way * (3 - 2 * way);
    const round = 150 * (1 - way * 0.4);
    const angle = moth.seed + moth.age * 5;
    const from = { x: scrollX + innerWidth / 2 + Math.cos(angle) * round, y: scrollY + innerHeight * 0.35 + Math.sin(angle * 1.3) * round * 0.6 };
    moth.x = from.x + (land.x - from.x) * near;
    moth.y = from.y + (land.y - from.y) * near;
    if (way === 1) moth.state = 'sitting';
  }
  if (moth.state === 'sitting') {
    moth.x = land.x + Math.sin(time * 0.9 + moth.seed) * 2;
    moth.y = land.y + Math.cos(time * 0.7 + moth.seed) * 1.6;
  }
  moth.button.style.transform = `translate(${moth.x - scrollX}px, ${moth.y - scrollY}px)`;
}
