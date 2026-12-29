/* COMPONENTS */
import { Butiki } from '../butiki/index.ts';

/* UTILS */
import { drawMoth } from './moth.ts';

/* TYPES */
import type { Assets, Box, Clock, Mesh, Moth, MothPictures } from '../types/index.ts';

interface Pictures extends MothPictures {
    gecko: ImageBitmap;
}

/** A press on one of these is meant for the page, not for the butiki on it. */
const CONTROLS = 'a, button, input, select, textarea, label, summary, [role=button]';
const SHARPEST = 2;
/** After a pause, such as in another tab, time goes on as if there was none. */
const LONGEST_STEP = 0.033;
const MILLISECONDS = 1000;

/** The pictures of the butiki and the moths, ready to draw. */
export async function loadPictures({ gecko, wings, trunk }: Assets): Promise<Pictures> {
    const [gecko_picture, wings_picture, trunk_picture] = await Promise.all(
        [gecko, wings, trunk].map((bytes) =>
            createImageBitmap(new Blob([bytes], { type: 'image/webp' })),
        ),
    );
    return { gecko: gecko_picture, wings: wings_picture, trunk: trunk_picture };
}

/** The part of the page that is in the window. */
function view(): Box {
    return { x: scrollX, y: scrollY, width: innerWidth, height: innerHeight };
}

/** The canvas over the page, with the butiki and the moths on it, and their time. */
export class Stage {
    /** Set by `open`. Until then there is nothing on the stage. */
    butiki!: Butiki;
    /** It stays at the edge of the window, and the moths are eaten where they are. */
    is_sitting: boolean;
    readonly clock: Clock;
    private pictures!: MothPictures;
    private last = 0;
    private readonly canvas: HTMLCanvasElement;
    private readonly ctx: CanvasRenderingContext2D;

    constructor(canvas: HTMLCanvasElement, is_calm: boolean) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d')!;
        this.is_sitting = is_calm;
        this.clock = { seconds: 0, time: 0, is_still: is_calm };
    }

    /** Lets the butiki in. `onSwallow` is called each time it has eaten a moth. */
    open(mesh: Mesh, pictures: Pictures, onSwallow: () => void) {
        this.pictures = pictures;
        this.butiki = new Butiki(this.ctx, mesh, pictures.gecko, onSwallow);
        this.is_sitting ||= !this.butiki.can_bend;
        this.clock.is_still = this.is_sitting;
        this.fit();
        this.butiki.enter(view());
    }

    /** Lets the butiki see the cursor and feel a hand, except what happens on the card. */
    listen(host: Element, signal: AbortSignal) {
        const options = { passive: true, capture: true, signal };
        addEventListener('resize', () => this.fit(), options);
        addEventListener(
            'pointermove',
            ({ target, pageX: x, pageY: y }) => {
                if (target !== host) {
                    this.butiki.mind.notice({ x, y }, this.clock.time);
                }
            },
            options,
        );
        addEventListener(
            'pointerdown',
            ({ target, pageX: x, pageY: y }) => {
                const is_control = target instanceof Element && target.closest(CONTROLS);
                if (!this.clock.is_still && !is_control) {
                    this.butiki.grab({ x, y }, view());
                }
            },
            options,
        );
    }

    /** Lets time pass until now, and moves the butiki. */
    step(now: number, moths: Moth[]) {
        const { clock, butiki } = this;
        clock.seconds = Math.min(LONGEST_STEP, (now - this.last) / MILLISECONDS);
        this.last = now;
        if (this.is_sitting) {
            butiki.mind.sit(view());
        } else if (!clock.is_still) {
            clock.time += clock.seconds;
            const sitting = moths.filter((moth) => moth.state === 'sitting');
            butiki.step(clock.seconds, clock.time, view(), sitting);
        }
    }

    /** Draws one frame. Moths that fly are above the butiki, the others under it. */
    draw(moths: Moth[], prey: Moth | null) {
        const { ctx, clock, canvas } = this;
        const seen = view();
        const ratio = canvas.width / seen.width;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, seen.width, seen.height);
        ctx.translate(-seen.x, -seen.y);
        const paint = (moth: Moth) =>
            drawMoth(ctx, moth, this.pictures, { ...clock, is_hunted: moth === prey });
        moths.filter((moth) => moth.state !== 'flying').forEach(paint);
        this.butiki.draw(clock.is_still ? 0 : clock.seconds, seen);
        moths.filter((moth) => moth.state === 'flying').forEach(paint);
    }

    private fit() {
        const ratio = Math.min(devicePixelRatio, SHARPEST);
        this.canvas.width = innerWidth * ratio;
        this.canvas.height = innerHeight * ratio;
        this.ctx.imageSmoothingQuality = 'high';
        this.butiki.fit(view());
    }
}
