/* CONSTANTS */
import { SPINE } from './constants.ts';

/* UTILS */
import { clamp, FULL_TURN, toward } from '../maths.ts';
import { curve, drawTongue, howFarOut } from './tongue.ts';

/* TYPES */
import type { Box, Placed, Point } from '../types/index.ts';
import type { Body } from './body.ts';
import type { Skin } from './skin.ts';

/** Where the tongue comes out: just behind the tip of the nose. */
const MOUTH = 0.9;

/** Once around the mouth. */
const LIPS = { SWING: 0.75, BOW_SWING: 0.35, BOW: 7, TIP: 13.5, WIDTH: 2.9 } as const;

/** Over the eye, from front to back. PULL and END say where the tongue's curve goes, and how far it moves. */
const EYE = {
    ROOT: 4,
    /** From here on it lies on the eye. */
    ON_EYE: 0.5,
    PULL: { NODES: 0.7, SIDE: 17 },
    END: { NODE: 1.9, NODES: 1.1, SIDE: 8 },
    SHORTEST: 0.05,
    WIDTH: 3.5,
} as const;

/** A tail that came off twitches less and less, and then fades away. */
const DROPPED = {
    TWITCH: 0.95,
    TWITCH_SECONDS: 3.6,
    SPEED: 17,
    WAVE: 0.55,
    ROOT: 0.2,
    SECONDS: 5.4,
    FADE: 1.2,
} as const;

function add(point: Point, step: Point): Point {
    return { x: point.x + step.x, y: point.y + step.y };
}

/** Draws the butiki with its tongue, and the tail it dropped. */
export class Painter {
    private dropped: { nodes: Placed[]; age: number } | null = null;
    private readonly ctx: CanvasRenderingContext2D;
    private readonly body: Body;
    private readonly skin: Skin;

    constructor(ctx: CanvasRenderingContext2D, body: Body, skin: Skin) {
        this.ctx = ctx;
        this.body = body;
        this.skin = skin;
    }

    /** Leaves a tail on the page. */
    drop(nodes: Placed[]) {
        this.dropped = { nodes, age: 0 };
    }

    /** Draws everything for one frame. */
    draw(seconds: number, view: Box) {
        const { ctx, body, skin } = this;
        this.drawDropped(seconds, view);
        skin.draw(ctx, view);
        if (body.lick <= 0 && body.lips <= 0) {
            return;
        }
        // The tongue comes out from under the lip, so the head is drawn once more over its root.
        if (body.lips > 0) {
            this.lickLips();
        }
        if (body.lick > 0) {
            this.lickEye(0);
        }
        skin.draw(ctx, view, false);
        if (body.lick > 0) {
            this.lickEye(EYE.ON_EYE);
        }
    }

    private lickLips() {
        const { body } = this;
        const way = 1 - body.lips;
        const far = howFarOut(way);
        const mouth = body.on(MOUTH, 0);
        const swing = Math.sin(way * FULL_TURN) * LIPS.SWING;
        const bow = toward(mouth.angle + swing * LIPS.BOW_SWING, LIPS.BOW * body.scale * far);
        const tip = toward(mouth.angle + swing, LIPS.TIP * body.scale * far);
        const path = curve(mouth, add(mouth, bow), add(mouth, tip));
        drawTongue(this.ctx, { path, from: 0, to: 1, width: LIPS.WIDTH, scale: body.scale });
    }

    /**
     * Drawn twice: from its root, which stays under the lip, and from half way, where it lies
     * on the eye.
     */
    private lickEye(from: number) {
        const { body } = this;
        const { side, scale } = body;
        const way = 1 - body.lick;
        const far = howFarOut(way);
        const path = curve(
            body.on(MOUTH, EYE.ROOT * side),
            body.on(MOUTH + way * EYE.PULL.NODES, EYE.PULL.SIDE * side),
            body.on(EYE.END.NODE + way * EYE.END.NODES, EYE.END.SIDE * side),
        );
        if (far > from) {
            const to = Math.max(EYE.SHORTEST, far);
            drawTongue(this.ctx, { path, from, to, width: EYE.WIDTH, scale });
        }
    }

    private drawDropped(seconds: number, view: Box) {
        const { dropped, ctx } = this;
        if (!dropped) {
            return;
        }
        dropped.age += seconds;
        const { nodes, age } = dropped;
        const [root] = nodes;
        const twitch = DROPPED.TWITCH * Math.max(0, 1 - age / DROPPED.TWITCH_SECONDS);
        for (let index = 1; index < nodes.length; index++) {
            const wave = Math.sin(age * DROPPED.SPEED - index * DROPPED.WAVE);
            const angle = root.angle + wave * twitch * (index / nodes.length + DROPPED.ROOT);
            const step = toward(angle, SPINE.GAP * this.body.scale);
            const ahead = nodes[index - 1];
            nodes[index] = { x: ahead.x - step.x, y: ahead.y - step.y, angle };
        }
        ctx.globalAlpha = clamp((DROPPED.SECONDS - age) * DROPPED.FADE, 0, 1);
        this.skin.drawTail(ctx, view, nodes);
        ctx.globalAlpha = 1;
        if (age > DROPPED.SECONDS) {
            this.dropped = null;
        }
    }
}
