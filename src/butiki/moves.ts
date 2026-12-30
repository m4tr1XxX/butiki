/* CONSTANTS */
import { LICK, MOTION, OUTSIDE, SPEED, SPINE } from './constants.ts';

/* UTILS */
import { clamp, lerp, wrap } from '../maths.ts';

/* TYPES */
import type { Box } from '../types/index.ts';
import type { Body } from './body.ts';

/** Brings the body's speed, and where its head looks, nearer to what they should be. */
export function ease(body: Body, seconds: number, speed: number, watch: number) {
    const look = clamp(watch, -MOTION.LOOK_MOST, MOTION.LOOK_MOST);
    body.look = lerp(body.look, look, Math.min(1, seconds * MOTION.LOOK));
    const change = seconds * (speed ? MOTION.START : MOTION.STOP);
    body.speed = lerp(body.speed, speed, Math.min(1, change));
}

/** Turns the body until it lies this way. */
export function lieStraight(body: Body, face: number, seconds: number) {
    const turn = wrap(face - body.angle);
    if (Math.abs(turn) > MOTION.STRAIGHT) {
        body.angle += clamp(turn, -1, 1) * seconds * SPEED.TURN;
    }
}

/** Now and then it licks one of its eyes. */
export function lickSometimes(body: Body, seconds: number) {
    const is_licking = body.lick > 0 || body.lips > 0;
    if (!is_licking && Math.random() < seconds / LICK.EVERY_SECONDS) {
        body.lick = 1;
        body.side = Math.random() < LICK.LEFT_CHANCE ? -1 : 1;
    }
}

/** The page was scrolled away from under it: it waits just outside the window, and runs back in. */
export function keepNear(body: Body, view: Box) {
    const out = OUTSIDE.WAIT * body.scale;
    const { x, y } = body.nodes[SPINE.MIDDLE];
    const by = {
        x: clamp(x, view.x - out, view.x + view.width + out) - x,
        y: clamp(y, view.y - out, view.y + view.height + out) - y,
    };
    if (by.x || by.y) {
        body.shift(by);
    }
}
