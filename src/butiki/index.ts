/* CONSTANTS */
import { OUTSIDE, SCALE } from './constants.ts';

/* UTILS */
import { clamp, RIGHT_ANGLE } from '../maths.ts';
import { Body } from './body.ts';
import { Mind } from './mind.ts';
import { Painter } from './painter.ts';
import { Skin } from './skin.ts';

/* TYPES */
import type { Box, Mesh, Point } from '../types/index.ts';

/** The house lizard: a body, a mind that moves it, and a painter that draws it. */
export class Butiki {
    readonly mind: Mind;
    private readonly body: Body;
    private readonly skin: Skin;
    private readonly painter: Painter;

    /** `onSwallow` is called each time a moth has gone down. */
    constructor(
        ctx: CanvasRenderingContext2D,
        mesh: Mesh,
        picture: ImageBitmap,
        onSwallow: () => void,
    ) {
        this.body = new Body(mesh);
        this.mind = new Mind(this.body, onSwallow);
        this.skin = new Skin(mesh, picture, this.body);
        this.painter = new Painter(ctx, this.body, this.skin);
    }

    /** Whether this browser can bend the picture. If not, the butiki can only sit. */
    get can_bend() {
        return this.skin.can_bend;
    }

    /** Comes in from above the window. */
    enter(view: Box) {
        const above = view.y - OUTSIDE.ENTER * this.body.scale;
        this.body.place({ x: view.x + view.width / 2, y: above, angle: RIGHT_ANGLE });
    }

    /** One step in time. */
    step(seconds: number, time: number, view: Box, moths: Point[]) {
        this.mind.think(seconds, time, view, moths);
        this.body.move(seconds, time);
    }

    /** Draws it as it is now. */
    draw(seconds: number, view: Box) {
        this.painter.draw(seconds, view);
    }

    /** Someone pressed on the page. If that was on the butiki, it drops its tail and runs. */
    grab(at: Point, view: Box) {
        const tail = this.mind.grab(at, view);
        if (tail) {
            this.painter.drop(tail);
        }
    }

    /** Makes it as big as the window needs. */
    fit(view: Box) {
        this.body.scale = clamp(view.width / SCALE.WINDOW, SCALE.LEAST, SCALE.MOST);
    }

    /** Gives back what it took from the graphics card. */
    close() {
        this.skin.close();
    }
}
