/* CONSTANTS */
import { BITE, REACH } from './constants.ts';

/* UTILS */
import { angleBetween, clamp, lerp, toward, wrap } from '../maths.ts';

/* TYPES */
import type { Placed, Point } from '../types/index.ts';
import type { Body } from './body.ts';

/** Bites, and holds on: a house gecko has no long tongue to shoot. */
export class Bite {
    private part: 'none' | 'aim' | 'lunge' | 'hold' = 'none';
    /** Seconds left of this part. */
    private left = 0;
    /** Where the lunge began. */
    private from: Placed = { x: 0, y: 0, angle: 0 };
    /** Which way the head pointed when it bit. */
    private bitten = 0;
    private readonly body: Body;

    constructor(body: Body) {
        this.body = body;
    }

    /** Whether it is busy with a bite, from aiming until the moth is down. */
    get is_on() {
        return this.part !== 'none';
    }

    /** Whether it stands still and aims, just before it bites. */
    get is_aiming() {
        return this.part === 'aim';
    }

    /** Begins. */
    aim() {
        this.part = 'aim';
        this.left = BITE.AIM_SECONDS;
    }

    /** Lets go. */
    stop() {
        this.part = 'none';
        this.body.shake = 0;
    }

    /** One step in time. Returns true when the moth has gone down. */
    step(seconds: number, prey: Point) {
        const { x, y, angle } = this.body;
        this.left -= seconds;
        if (this.part === 'aim' && this.left <= 0) {
            this.part = 'lunge';
            this.left = BITE.LUNGE_SECONDS;
            this.from = { x, y, angle };
        }
        if (this.part === 'lunge') {
            this.lunge(prey);
        }
        if (this.part === 'hold') {
            this.shake();
        }
        return this.part === 'hold' && this.left <= 0;
    }

    /** Where the moth in its mouth is, how far it was turned, and how much of it is left. */
    grip() {
        if (this.part !== 'hold') {
            return null;
        }
        const down = clamp((BITE.SWALLOW_SECONDS - this.left) * BITE.SWALLOW_SPEED, 0, BITE.THROAT);
        const { x, y } = this.body.on(down, 0);
        const [nose] = this.body.nodes;
        const turn = nose.angle - this.bitten;
        return { x, y, turn, size: clamp(this.left / BITE.SWALLOW_SECONDS, BITE.SMALLEST, 1) };
    }

    private lunge(prey: Point) {
        const { body, from } = this;
        const way = 1 - Math.max(0, this.left) / BITE.LUNGE_SECONDS;
        const angle = angleBetween(from, prey);
        const mouth = toward(angle, (REACH + 1) * body.scale);
        body.x = lerp(from.x, prey.x - mouth.x, way);
        body.y = lerp(from.y, prey.y - mouth.y, way);
        body.angle = from.angle + wrap(angle - from.angle) * way;
        body.look = 0;
        if (this.left <= 0) {
            this.part = 'hold';
            this.left = BITE.HOLD_SECONDS;
            this.bitten = body.angle;
        }
    }

    /** Two hard shakes, then the moth goes down. */
    private shake() {
        const held = BITE.HOLD_SECONDS - this.left;
        const angle = Math.sin(held * BITE.SHAKE.SPEED) * BITE.SHAKE.ANGLE;
        this.body.shake = this.left > BITE.SWALLOW_SECONDS ? angle : 0;
    }
}
