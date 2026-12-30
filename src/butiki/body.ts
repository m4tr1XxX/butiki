/* CONSTANTS */
import { BEND, HEAD, LICK, LUMP, NEW_TAIL, SPINE, SWING, WAG } from './constants.ts';

/* UTILS */
import { angleBetween, clamp, lerp, RIGHT_ANGLE, toward, wrap } from '../maths.ts';
import { createFeet, walk } from './feet.ts';

/* TYPES */
import type { Foot, Mesh, Placed, Point } from '../types/index.ts';

/** A place between two nodes. */
export function along(nodes: Placed[], at: number): Placed {
    const index = clamp(Math.floor(at), 0, nodes.length - 2);
    const [node, next, way] = [nodes[index], nodes[index + 1], at - index];
    return {
        x: lerp(node.x, next.x, way),
        y: lerp(node.y, next.y, way),
        angle: node.angle + wrap(next.angle - node.angle) * way,
    };
}

/**
 * The skeleton: a spine that follows the neck, and four feet that hold on to the page.
 * Only maths, nothing is drawn here.
 */
export class Body implements Placed {
    /** The neck: where it is, which way it goes, and how fast. */
    x = 0;
    y = 0;
    angle = 0;
    speed = 0;
    scale = 1;
    /** How far the head is turned, and shaken. */
    look = 0;
    shake = 0;
    /** The tip of the tail quivers just before it bites. */
    is_quivering = false;
    /** How much of the tail is there, from 0 to 1. */
    tail = 1;
    /** Goes on while it moves, and makes it breathe. */
    time = 0;
    /** Which node the swallowed moth has come to, or -1. */
    lump = -1;
    /** Licking: from 1 down to 0. `side` is which eye. */
    lick = 0;
    lips = 0;
    side = 1;
    readonly nodes = Array.from({ length: SPINE.NODES }, (): Placed => ({ x: 0, y: 0, angle: 0 }));
    readonly feet: Foot[];
    private stride = 0;

    constructor(mesh: Mesh) {
        this.feet = createFeet(mesh);
    }

    /** Which way it goes at this moment of its swing. */
    heading() {
        const size = Math.min(1, this.speed / SWING.FULL_AT_SPEED);
        return this.angle + Math.sin(this.stride) * SWING.ANGLE * size;
    }

    /** A place on the body: at a node, so many units to its right, and so many ahead. */
    on(at: number, right: number, ahead = 0): Placed {
        const node = along(this.nodes, at);
        const front = toward(node.angle, ahead * this.scale);
        const side = toward(node.angle + RIGHT_ANGLE, right * this.scale);
        return { x: node.x + front.x + side.x, y: node.y + front.y + side.y, angle: node.angle };
    }

    /** One step in time: the neck goes on, and everything else follows. */
    move(seconds: number, time: number) {
        this.time = time;
        const step = toward(this.speed < 0 ? this.angle : this.heading(), this.speed * seconds);
        this.x += step.x;
        this.y += step.y;
        this.stride += (Math.abs(this.speed) * seconds) / (SWING.STRIDE * this.scale);
        if (this.lump >= 0) {
            this.lump += seconds * LUMP.SPEED;
        }
        if (this.lump > LUMP.LAST) {
            this.lump = -1;
        }
        this.lick = Math.max(0, this.lick - seconds / LICK.EYE_SECONDS);
        this.lips = Math.max(0, this.lips - seconds / LICK.LIPS_SECONDS);
        this.tail = Math.min(1, this.tail + seconds / NEW_TAIL.SECONDS);
        this.turnHead();
        this.pullBack(seconds);
        walk(this, seconds);
    }

    /** Puts it somewhere at once, standing straight. */
    place(at: Placed) {
        Object.assign(this, at, { speed: 0, look: 0, shake: 0 });
        this.nodes.forEach((node, index) => {
            const back = toward(at.angle, (SPINE.NECK - index) * SPINE.GAP * this.scale);
            Object.assign(node, { x: at.x + back.x, y: at.y + back.y, angle: at.angle });
        });
        for (const foot of this.feet) {
            Object.assign(foot, this.on(foot.node, foot.out, foot.ahead), { step: 1, lift: 0 });
        }
    }

    /** Moves all of it by the same distance. */
    shift(by: Point) {
        const starts = this.feet.map((foot) => foot.from);
        for (const point of [this, ...this.nodes, ...this.feet, ...starts]) {
            point.x += by.x;
            point.y += by.y;
        }
    }

    /** From the neck to the nose. */
    private turnHead() {
        const { nodes } = this;
        const angle = this.heading();
        Object.assign(nodes[SPINE.NECK], { x: this.x, y: this.y, angle });
        for (let index = SPINE.NECK - 1; index >= 0; index--) {
            const turned =
                angle + (this.look + this.shake) * (index < HEAD.END ? 1 : HEAD.NECK_SHARE);
            const step = toward(turned, SPINE.GAP * this.scale);
            const behind = nodes[index + 1];
            Object.assign(nodes[index], {
                x: behind.x + step.x,
                y: behind.y + step.y,
                angle: turned,
            });
        }
    }

    /** From the neck to the tip of the tail: each node is pulled by the one ahead of it. */
    private pullBack(seconds: number) {
        for (let index = SPINE.NECK + 1; index < SPINE.NODES; index++) {
            const [node, ahead] = [this.nodes[index], this.nodes[index - 1]];
            if (index > SPINE.TAIL && seconds) {
                this.wag(node, index, seconds);
            }
            const most = index < SPINE.TAIL ? BEND.TRUNK : BEND.TAIL;
            const bend = wrap(angleBetween(node, ahead) - ahead.angle);
            node.angle = ahead.angle + clamp(bend, -most, most);
            const step = toward(node.angle, SPINE.GAP * this.scale);
            node.x = ahead.x - step.x;
            node.y = ahead.y - step.y;
        }
    }

    private wag(node: Placed, index: number, seconds: number) {
        const is_tip = this.is_quivering && index > WAG.QUIVER_AFTER;
        const { SPEED, SIZE } = is_tip ? WAG.QUIVER : WAG.CALM;
        const wave = Math.sin(this.time * SPEED - index * WAG.WAVE);
        const size = SIZE * ((index - SPINE.TAIL) / WAG.NODES);
        const step = toward(node.angle + RIGHT_ANGLE, wave * size * this.scale * seconds);
        node.x += step.x;
        node.y += step.y;
    }
}
