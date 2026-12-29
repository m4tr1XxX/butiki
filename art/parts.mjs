/* PLUGINS */
import assert from 'node:assert/strict';

/* UTILS */
import { PIXEL } from './pictures.mjs';

/** The numbers of the parts: 1 is the body, 2 to 4 are the first leg from hip to foot, and so on. */
export const PART = { BODY: 1, FIRST_LEG: 2, PER_LEG: 3 };

const SOLID_ABOVE = 100;
/** How finely a cut is drawn. */
const CUT_STEP = 0.002;

function between([x1, y1], [x2, y2]) {
    return [(x1 + x2) / 2, (y1 + y2) / 2];
}

/** The pixels on the lines across the joints. No part grows over them. */
function drawCuts(cuts, { width, height }) {
    const walls = new Uint8Array(width * height);
    for (const [x1, y1, x2, y2] of cuts) {
        for (let way = 0; way <= 1; way += CUT_STEP) {
            const [x, y] = [Math.round(x1 + (x2 - x1) * way), Math.round(y1 + (y2 - y1) * way)];
            walls[y * width + x] = walls[y * width + x + 1] = 1;
        }
    }
    return walls;
}

/** Gives the neighbours of these pixels the same part, and theirs, as far as is allowed. */
function grow(parts, width, from, isAllowed) {
    const pixels = [...from];
    for (const pixel of pixels) {
        for (const next of [pixel + 1, pixel - 1, pixel + width, pixel - width]) {
            if (next < 0 || next >= parts.length || parts[next] || !isAllowed(next)) {
                continue;
            }
            parts[next] = parts[pixel];
            pixels.push(next);
        }
    }
    return pixels;
}

/** One point inside each part, in the order of their numbers. */
function startsOf(legs, body) {
    const starts = legs.flatMap(({ joints: [hip, knee, foot], palm }) => [
        between(hip, knee),
        between(knee, foot),
        palm,
    ]);
    return [body, ...starts];
}

/**
 * Which part of the gecko each pixel belongs to. Every part grows from one point inside it until
 * it meets a cut or the edge of the picture. Empty pixels belong to the nearest part.
 */
export function splitParts(gecko, legs, body) {
    const { data, width, height } = gecko;
    const parts = new Uint8Array(width * height);
    const walls = drawCuts(
        legs.flatMap((leg) => leg.cuts),
        gecko,
    );
    const isInside = (pixel) =>
        data[pixel * PIXEL.BYTES + PIXEL.ALPHA] > SOLID_ABOVE && !walls[pixel];
    const grown = [];
    startsOf(legs, body).forEach(([x, y], index) => {
        const id = PART.BODY + index;
        const pixel = Math.round(y) * width + Math.round(x);
        assert(isInside(pixel) && !parts[pixel], `part ${id} can't start at ${x}, ${y}`);
        parts[pixel] = id;
        for (const one of grow(parts, width, [pixel], isInside)) {
            grown.push(one);
        }
    });
    grow(parts, width, grown, () => true);
    return parts;
}
