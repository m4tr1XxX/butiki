/* TYPES */
import type { Limits, Point } from './types/index.ts';

export const FULL_TURN = Math.PI * 2;
export const RIGHT_ANGLE = Math.PI / 2;

const SMOOTH = { RISE: 3, FALL: 2 } as const;

/** The value, or the nearest end when it is outside of the two. */
export function clamp(value: number, least: number, most: number) {
    return Math.min(most, Math.max(least, value));
}

/** The number that is this part of the way between two others. */
export function lerp(from: number, to: number, way: number) {
    return from + (to - from) * way;
}

/** The same way from 0 to 1, but with a slow start and a slow end. */
export function smooth(way: number) {
    return way * way * (SMOOTH.RISE - SMOOTH.FALL * way);
}

/** Any number in the range. */
export function random({ least, most }: Limits) {
    return least + Math.random() * (most - least);
}

/** How far two points are apart. */
export function distance(from: Point, to: Point) {
    return Math.hypot(from.x - to.x, from.y - to.y);
}

/** The direction from one point to another. */
export function angleBetween(from: Point, to: Point) {
    return Math.atan2(to.y - from.y, to.x - from.x);
}

/** The same angle, between half a turn left and half a turn right. */
export function wrap(angle: number) {
    return angle - FULL_TURN * Math.round(angle / FULL_TURN);
}

/** A step of this length in this direction. */
export function toward(angle: number, length = 1): Point {
    return { x: Math.cos(angle) * length, y: Math.sin(angle) * length };
}
