/* UTILS */
import { angleBetween, clamp, lerp, RIGHT_ANGLE, toward } from '../maths.ts';

/* TYPES */
import type { Point } from '../types/index.ts';

type Path = (way: number) => Point;

/** The part of a path that the tongue lies on, how wide it is, and how big the butiki is. */
interface Tongue {
    path: Path;
    from: number;
    to: number;
    width: number;
    scale: number;
}

const COLOR = {
    FLESH: '#d98a8e',
    EDGE: 'rgba(150, 58, 70, .28)',
    RIM: 'rgba(140, 48, 62, .3)',
    MIDDLE: 'rgba(240, 176, 174, .32)',
    FOLD: 'rgba(140, 48, 62, .45)',
    SHINE: 'rgba(255, 246, 244, .45)',
} as const;

/** How wide each line is, as a part of the tongue. The fold and the shine are thin on any tongue. */
const LINE = { EDGE: 0.9, RIM: 0.4, MIDDLE: 0.8, FOLD: 0.5, SHINE: 0.7 } as const;

/** Widest before its end, and then round. */
const SHAPE = { PARTS: 14, ROOT: 0.72, BELLY: 0.28, WAVE: 0.62, TIP: 5.5 } as const;

/** Which parts of the middle line shine, and how far the light comes from the side. */
const SHINE = { FIRST: 4, LAST: 11, LEFT: 0.3, UP: 0.35 } as const;

/** The fold ends this many parts before the tip. */
const UNFOLDED = 2;

/** How far to look ahead on a path to know its direction. */
const AHEAD = 0.01;
/** A lick stays out for a moment. */
const STAY = 1.7;

/** A curve between two points, pulled toward the one in the middle. */
export function curve(start: Point, pull: Point, end: Point): Path {
    return (way) => {
        const [first, second, third] = [(1 - way) ** 2, 2 * way * (1 - way), way * way];
        return {
            x: first * start.x + second * pull.x + third * end.x,
            y: first * start.y + second * pull.y + third * end.y,
        };
    };
}

/** How far the tongue is out, from 0 to 1, while a lick goes from 0 to 1: out, a moment there, and back. */
export function howFarOut(way: number) {
    return clamp(Math.sin(way * Math.PI) * STAY, 0, 1);
}

function outline({ path, from, to, width, scale }: Tongue) {
    const [left, right, middle]: Point[][] = [[], [], []];
    for (let part = 0; part <= SHAPE.PARTS; part++) {
        const way = lerp(from, to, part / SHAPE.PARTS);
        const point = path(way);
        const belly = SHAPE.ROOT + SHAPE.BELLY * Math.sin(way * Math.PI * SHAPE.WAVE);
        const half = width * scale * belly * Math.sqrt(clamp((to - way) * SHAPE.TIP, 0, 1));
        const side = toward(angleBetween(point, path(way + AHEAD)) + RIGHT_ANGLE, half);
        left.push({ x: point.x + side.x, y: point.y + side.y });
        right.unshift({ x: point.x - side.x, y: point.y - side.y });
        middle.push(point);
    }
    return { edge: [...left, ...right], middle };
}

function trace(ctx: CanvasRenderingContext2D, points: Point[]) {
    ctx.beginPath();
    for (const { x, y } of points) {
        ctx.lineTo(x, y);
    }
}

/** Short, wide and wet: a soft shape, darker at its edges and in the fold down its middle. */
export function drawTongue(ctx: CanvasRenderingContext2D, tongue: Tongue) {
    const { width, scale } = tongue;
    const { edge, middle } = outline(tongue);
    const line = (points: Point[], thickness: number, color: string) => {
        trace(ctx, points);
        ctx.lineWidth = thickness * scale;
        ctx.strokeStyle = color;
        ctx.stroke();
    };
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    trace(ctx, edge);
    ctx.closePath();
    ctx.fillStyle = COLOR.FLESH;
    ctx.fill();
    ctx.clip();
    line(edge, width * LINE.EDGE, COLOR.EDGE);
    line(edge, width * LINE.RIM, COLOR.RIM);
    line(middle, width * LINE.MIDDLE, COLOR.MIDDLE);
    line(middle.slice(0, -UNFOLDED), LINE.FOLD, COLOR.FOLD);
    ctx.translate(-width * SHINE.LEFT * scale, -width * SHINE.UP * scale);
    line(middle.slice(SHINE.FIRST, SHINE.LAST), LINE.SHINE, COLOR.SHINE);
    ctx.restore();
}
