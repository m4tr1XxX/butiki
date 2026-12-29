/**
 * Turns the original pictures into what the extension loads: small WebP files, and gecko.json,
 * a net of triangles whose points know which bones move them.
 *
 * shapes.json holds what was measured by hand, in pixels. Each of the gecko's legs has a hip, a
 * knee and a foot, a line across each of these joints, and a point in its palm. The moth is the
 * left side of its body, with a feeler.
 *
 * Run: npm run pictures
 */

/* PLUGINS */
import { readFileSync, writeFileSync } from 'node:fs';

/* UTILS */
import { cutMoth } from './moth.mjs';
import { Net } from './net.mjs';
import { splitParts } from './parts.mjs';
import { logSize, pathTo, read, save } from './pictures.mjs';

/** The line down its back, its nose, the tip of its tail, and a point inside its body. */
const GECKO = { MIDDLE: 513, TOP: 9, BOTTOM: 1520, BODY: 500, WIDTH: 720 };
/** The tail comes off at this node, as in src/butiki/constants.ts. */
const TAIL = { NODE: 19, LAST_NODE: 33 };
/** The lamp on the demo page. */
const LAMP = { WIDTH: 560, BOX: { left: 66, top: 226, width: 1124, height: 856 } };

async function rigGecko(legs) {
    const gecko = await read('gecko.png');
    const parts = splitParts(gecko, legs, [GECKO.MIDDLE, GECKO.BODY]);
    const net = new Net(gecko, parts, legs);
    const { points, trunk } = net;
    const { MIDDLE: middle, TOP: top, BOTTOM: bottom } = GECKO;
    const mesh = {
        width: gecko.width,
        height: gecko.height,
        middle,
        top,
        bottom,
        joints: legs.map((leg) => leg.joints),
        points,
        legs: net.legs,
        trunk,
        tail: net.tailFrom(top + ((bottom - top) * TAIL.NODE) / TAIL.LAST_NODE),
    };
    writeFileSync(pathTo('gecko.json'), JSON.stringify(mesh));
    logSize('gecko.json');
    console.log(`${points.length} points, ${net.triangle_count} triangles`);
    await save(gecko, 'gecko.webp', GECKO.WIDTH);
}

const SHAPES = JSON.parse(readFileSync(pathTo('shapes.json'), 'utf8'));

await rigGecko(SHAPES.legs);
await cutMoth(SHAPES.moth);
await save(await read('capiz.png'), '../demo/capiz.webp', LAMP.WIDTH, LAMP.BOX);
