/* CONSTANTS */
import {
    BITE,
    BURST,
    CURSOR_SECONDS,
    EDGE,
    GRAB,
    MOTION,
    NEAR,
    REACH,
    SPEED,
    SPINE,
} from './constants.ts';

/* UTILS */
import { angleBetween, clamp, distance, random, RIGHT_ANGLE, wrap } from '../maths.ts';
import { Bite } from './bite.ts';
import { awayFrom, beside, edgeX, isTouching, nearest, onEdge, upright } from './goals.ts';
import { ease, keepNear, lickSometimes, lieStraight } from './moves.ts';

/* TYPES */
import type { Box, Goal, Placed, Point, Way } from '../types/index.ts';
import type { Body } from './body.ts';

/** What the butiki wants, and how it moves to get it. */
export class Mind {
    private readonly bite: Bite;
    private is_going = false;
    private burst = 0;
    private rest = 0;
    /** It has come to the edge of the window. */
    private is_climbing = false;
    private prey: Point | null = null;
    private cursor = { x: 0, y: 0, at: -Infinity };
    /** Away from the hand that grabbed it. */
    private run = { x: 0, y: 0, left: 0 };
    private readonly body: Body;
    private readonly onSwallow: () => void;

    /** `onSwallow` is called when a moth has gone down. */
    constructor(body: Body, onSwallow: () => void) {
        this.body = body;
        this.bite = new Bite(body);
        this.onSwallow = onSwallow;
    }

    /** Decides where to go next, and sets the body's speed, direction and look. */
    think(seconds: number, time: number, view: Box, moths: Point[]) {
        const { body } = this;
        if (!this.bite.is_on) {
            keepNear(this.body, view);
        } else if (this.bite.step(seconds, this.prey!)) {
            this.swallow();
        }
        this.run.left -= seconds;

        const goal = this.choose(time, view, moths);
        const turn = wrap(angleBetween(body, goal) - body.angle);
        const way = { goal, far: distance(goal, body), turn };
        let speed = 0;
        let watch = turn;
        if (!this.bite.is_on) {
            speed = this.pace(seconds, way);
            watch = this.turn(seconds, way, speed);
            speed *= speed > 0 ? clamp(Math.cos(turn), MOTION.SLOWEST, 1) : 1;
            if (!this.prey && !this.is_going && this.run.left <= 0) {
                lickSometimes(body, seconds);
            }
        }
        body.is_quivering = this.bite.is_aiming;
        ease(body, seconds, speed, watch);
    }

    /** Sends it after a moth. */
    hunt(moth: Point) {
        this.prey = moth;
        this.rest = this.body.lick = this.body.lips = 0;
    }

    /** Lets go of the moth it was after. */
    leave() {
        this.bite.stop();
        this.prey = null;
    }

    /** Where the moth in its mouth is, or null when there is none. */
    grip() {
        return this.bite.grip();
    }

    /** Someone moved the cursor. */
    notice({ x, y }: Point, time: number) {
        this.cursor = { x, y, at: time };
    }

    /** Grabbed: it drops its tail and runs. Returns the tail, or null when nothing came off. */
    grab(at: Point, view: Box): Placed[] | null {
        const { body } = this;
        if (!isTouching(at, body) || body.tail < 1) {
            return null;
        }
        this.run = { ...awayFrom(at, body, view), left: GRAB.SECONDS };
        this.rest = 0;
        this.cursor.at = -Infinity;
        body.tail = 0;
        return body.nodes.slice(SPINE.TAIL).map((node) => ({ ...node }));
    }

    /** Straight to its resting place, for people who asked for less motion. */
    sit(view: Box) {
        // The right side: most pages have their menu on the left.
        this.body.x = view.x + view.width - EDGE.SIDE * this.body.scale;
        const { x, y } = this.restingPlace(view);
        this.body.place({ x, y, angle: -RIGHT_ANGLE });
    }

    private choose(time: number, view: Box, moths: Point[]): Goal {
        const { scale } = this.body;
        if (this.prey) {
            const { x, y } = this.prey;
            return { x, y, keep: (REACH + BITE.KEEP) * scale, slack: NEAR.PREY.slack };
        }
        if (this.run.left > 0) {
            return beside(this.run, NEAR.RUN, 1);
        }
        if (time - this.cursor.at < CURSOR_SECONDS) {
            return beside(this.cursor, NEAR.CURSOR, scale);
        }
        const moth = nearest(moths, this.body, view);
        return moth ? beside(moth, NEAR.MOTH, scale) : this.restingPlace(view);
    }

    /** Someone may be reading, so with nothing to do it rests at the nearest side of the window. */
    private restingPlace(view: Box): Goal {
        const { x, angle, scale } = this.body;
        const side = edgeX(x, view, scale);
        const off = Math.abs(x - side);
        if (off < EDGE.CLIMB_WITHIN * scale) {
            this.is_climbing = true;
        }
        if (off > EDGE.CLIMB_UNTIL * scale) {
            this.is_climbing = false;
        }
        return { ...onEdge(side, view, scale, this.is_climbing), face: upright(angle) };
    }

    /** How fast to go now. */
    private pace(seconds: number, { goal, far, turn }: Way) {
        const { scale } = this.body;
        if (this.rest > 0) {
            this.rest -= seconds;
            return 0;
        }
        if (this.prey && far < (REACH - BITE.TOO_NEAR) * scale) {
            return -SPEED.BACK * scale;
        }
        if (far > goal.keep + (this.is_going ? 0 : goal.slack)) {
            this.is_going = true;
            const is_stalking = this.prey && far < goal.keep + BITE.STALK * scale;
            return is_stalking ? SPEED.STALK * scale : this.dash(seconds);
        }
        this.is_going = false;
        if (this.prey && Math.abs(turn) < BITE.AIM_ANGLE) {
            this.bite.aim();
        }
        return 0;
    }

    private dash(seconds: number) {
        this.burst -= seconds;
        if (this.burst < 0) {
            this.burst = random(BURST.RUN);
            this.rest = random(this.prey ? BURST.REST_HUNTING : BURST.REST);
        }
        return SPEED.RUN * this.body.scale;
    }

    /** Turns the body, and returns how far the head should turn. */
    private turn(seconds: number, { goal, turn }: Way, speed: number) {
        const { body } = this;
        if (goal.face !== undefined && !this.is_going) {
            lieStraight(body, goal.face, seconds);
            return 0;
        }
        if (speed > 0 || (this.prey && speed === 0) || Math.abs(turn) > MOTION.TURN_AT) {
            const quickness = speed > 0 ? SPEED.TURN_RUNNING : SPEED.TURN;
            body.angle += clamp(turn, -1, 1) * seconds * quickness;
        }
        return turn;
    }

    private swallow() {
        this.leave();
        this.body.lump = 1;
        this.body.lips = 1;
        this.rest = BITE.REST_SECONDS;
        this.onSwallow();
    }
}
