/* PLUGINS */
import { describe, expect, it } from 'vitest';

/* UTILS */
import { edgeX, nearest, onEdge, upright } from '../../src/butiki/goals.ts';
import { RIGHT_ANGLE } from '../../src/maths.ts';

const VIEW = { x: 0, y: 1000, width: 1200, height: 700 };

describe('where it wants to be', () => {
    it('goes to the nearest moth, but only to one in the window', () => {
        const [above, far, near] = [
            { x: 10, y: 900 },
            { x: 900, y: 1500 },
            { x: 200, y: 1200 },
        ];
        expect(nearest([above, far, near], { x: 0, y: 1000 }, VIEW)).toBe(near);
        expect(nearest([above], { x: 0, y: 1000 }, VIEW)).toBeUndefined();
    });

    it('rests at the nearest side of the window', () => {
        expect(edgeX(300, VIEW, 1)).toBeLessThan(100);
        expect(edgeX(900, VIEW, 1)).toBeGreaterThan(1100);
    });

    it('comes to the edge below its place, and climbs up to it', () => {
        expect(onEdge(44, VIEW, 1, false).y).toBeGreaterThan(onEdge(44, VIEW, 1, true).y);
    });

    it('lies the way it is nearest to already', () => {
        expect(upright(0.1)).toBe(RIGHT_ANGLE);
        expect(upright(-0.1)).toBe(-RIGHT_ANGLE);
    });
});
