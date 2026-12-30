/* PLUGINS */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/* CONSTANTS */
import { BEND, SPINE } from '../../src/butiki/constants.ts';

/* UTILS */
import { Body } from '../../src/butiki/body.ts';
import { Mind } from '../../src/butiki/mind.ts';
import { distance, wrap } from '../../src/maths.ts';

/* TYPES */
import type { Mesh, Point } from '../../src/types/index.ts';

const MESH: Mesh = JSON.parse(
    readFileSync(new URL('../../art/gecko.json', import.meta.url), 'utf8'),
);
const VIEW = { x: 0, y: 0, width: 1440, height: 813 };
const STEP = 1 / 60;

/** A butiki in an empty window. `run` lets time pass, and calls `each` after every frame. */
function setup() {
    const eaten: number[] = [];
    let time = 0;
    const body = new Body(MESH);
    const mind = new Mind(body, () => eaten.push(time));
    body.scale = 1.25;
    body.place({ x: 700, y: 300, angle: 0 });
    const run = (seconds: number, each = () => {}) => {
        for (let left = seconds; left > 0; left -= STEP) {
            time += STEP;
            mind.think(STEP, time, VIEW, []);
            body.move(STEP, time);
            each();
        }
    };
    return { body, mind, eaten, run, look: (at: Point) => mind.notice(at, time) };
}

describe('the butiki', () => {
    it('its spine never stretches, and no joint bends too far', () => {
        const { body, run, look } = setup();
        let at = 0;
        run(20, () => {
            look({ x: 700 + Math.cos(at) * 600, y: 400 + Math.sin(at * 1.7) * 350 });
            at += 0.03;
            for (let index = 1; index < body.nodes.length; index++) {
                const [ahead, node] = [body.nodes[index - 1], body.nodes[index]];
                expect(
                    Math.abs(distance(ahead, node) - SPINE.GAP * body.scale),
                    `node ${index} is ${distance(ahead, node)} away`,
                ).toBeLessThan(1e-6);
                if (index > SPINE.NECK) {
                    expect(
                        Math.abs(wrap(node.angle - ahead.angle)) <=
                            (index < SPINE.TAIL ? BEND.TRUNK : BEND.TAIL) + 1e-6,
                        `joint ${index} bends ${wrap(node.angle - ahead.angle)}`,
                    ).toBeTruthy();
                }
            }
        });
    });

    it('a foot that stands on the page does not slide', () => {
        const { body, run, look } = setup();
        let before = body.feet.map((foot) => ({ ...foot }));
        let steps = 0;
        look({ x: 1300, y: 700 });
        run(4, () => {
            body.feet.forEach((foot, index) => {
                if (before[index].step === 1 && foot.step === 1) {
                    expect([foot.x, foot.y]).toEqual([before[index].x, before[index].y]);
                } else {
                    steps++;
                }
            });
            before = body.feet.map((foot) => ({ ...foot }));
        });
        expect(steps, 'it did walk').toBeGreaterThan(20);
    });

    it('it comes to the cursor', () => {
        const { body, run, look } = setup();
        look({ x: 1200, y: 600 });
        run(4);
        expect(
            distance(body, { x: 1200, y: 600 }),
            `still ${distance(body, { x: 1200, y: 600 })} away`,
        ).toBeLessThan(230);
    });

    it('left alone with nothing to hunt, it goes to rest along the edge', () => {
        const { body, run, look } = setup();
        body.place({ x: 720, y: -75, angle: Math.PI / 2 }); // It comes in from above
        look({ x: 720, y: 600 });
        run(17);
        expect(Math.min(body.x, VIEW.width - body.x), `it rests at ${body.x}`).toBeLessThan(80);
        const { x, y } = body;
        const inward = Math.max(...body.nodes.map((node) => Math.abs(node.x - x)));
        expect(
            inward,
            `it lies along the edge, but its body reaches ${inward} into the page`,
        ).toBeLessThan(50 * body.scale);
        run(3);
        expect(distance(body, { x, y }), 'it stays where it is').toBeLessThan(1);
    });

    it('it hunts, bites, holds and swallows, once', () => {
        const { body, mind, eaten, run } = setup();
        const moth = { x: 1100, y: 650 };
        let held = 0;
        mind.hunt(moth);
        run(12, () => {
            if (!mind.grip()) {
                return;
            }
            held++;
            if (held === 1) {
                expect(distance(body.nodes[0], moth), 'its mouth is on the moth').toBeLessThan(
                    12 * body.scale,
                );
            }
        });
        expect(eaten.length).toBe(1);
        expect(eaten[0], `it took ${eaten[0]} seconds`).toBeLessThan(6);
        expect(held, 'it held it for a moment').toBeGreaterThan(40);
    });

    it('it lets go of a moth that is gone', () => {
        const { mind, eaten, run } = setup();
        mind.hunt({ x: 1100, y: 650 });
        run(0.3);
        mind.leave();
        run(8);
        expect(eaten.length).toBe(0);
    });

    it('grabbed, it drops its tail, runs, and grows a new one', () => {
        const { body, mind, run } = setup();
        expect(mind.grab({ x: 20, y: 800 }, VIEW), 'not when the click is elsewhere').toBe(null);
        const { x, y } = body.nodes[SPINE.TAIL + 4];
        const tail = mind.grab({ x, y }, VIEW);
        expect(tail && tail.length === body.nodes.length - SPINE.TAIL).toBeTruthy();
        expect(mind.grab({ x, y }, VIEW), 'it has only one').toBe(null);
        const from = { x: body.x, y: body.y };
        run(1);
        expect(distance(body, from), 'it ran').toBeGreaterThan(100);
        run(8);
        expect(body.tail).toBe(1);
    });

    it('it runs back when the page is scrolled away from under it', () => {
        const { body, run } = setup();
        body.place({ x: 700, y: -4000, angle: 0 });
        run(6);
        expect(body.y > 0 && body.y < VIEW.height, `it is at ${body.y}`).toBeTruthy();
    });
});
