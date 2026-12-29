import type { Point } from './types.ts';

export const TAU = Math.PI * 2;
export const clamp = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));
export const lerp = (from: number, to: number, way: number) => from + (to - from) * way;
export const smooth = (way: number) => way * way * (3 - 2 * way);
export const random = (least: number, most: number) => least + Math.random() * (most - least);
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const angle = (from: Point, to: Point) => Math.atan2(to.y - from.y, to.x - from.x);
/** The same angle, between half a turn left and half a turn right. */
export const wrap = (a: number) => a - TAU * Math.round(a / TAU);
/** A step of this length in this direction. */
export const toward = (a: number, length = 1): Point => ({ x: Math.cos(a) * length, y: Math.sin(a) * length });
