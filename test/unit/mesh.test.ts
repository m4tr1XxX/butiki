/* PLUGINS */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/* CONSTANTS */
import { SPINE } from '../../src/butiki/constants.ts';

/* UTILS */
import { unitsIn } from '../../src/butiki/feet.ts';

/* TYPES */
import type { Mesh } from '../../src/types/index.ts';

const MESH: Mesh = JSON.parse(
    readFileSync(new URL('../../art/gecko.json', import.meta.url), 'utf8'),
);
const node = (point: number) => ((MESH.points[point][1] - MESH.top) * unitsIn(MESH)) / SPINE.GAP;

describe('the mesh', () => {
    it('a tail that came off uses no point of the body', () => {
        const lowest = Math.min(...MESH.trunk.slice(MESH.tail).map(node));
        expect(lowest, `it uses node ${lowest}`).toBeGreaterThanOrEqual(SPINE.TAIL);
        expect(lowest, 'and none of the tail is missing').toBeLessThan(SPINE.TAIL + 0.5);
    });

    it('every point is held completely by its bones', () => {
        for (const [, , bones] of MESH.points) {
            expect(
                Math.abs(bones.reduce((sum, [, share]) => sum + share, 0) - 1) < 0.01,
            ).toBeTruthy();
        }
    });
});
