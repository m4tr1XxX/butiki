/* PLUGINS */
import { describe, expect, it } from 'vitest';

/* UTILS */
import { contrast, mend } from '../../src/hunt/colour.ts';

describe('colours', () => {
    it('contrast matches the known values', () => {
        expect(contrast('#000000', '#ffffff')).toBe(21);
        expect(contrast('#777777', '#ffffff').toFixed(2)).toBe('4.48');
        expect(contrast('#ffffff', '#777777')).toBe(contrast('#777777', '#ffffff'));
    });

    it('a mended colour can be read on its background', () => {
        const pairs = [
            ['#828282', '#f6f6ef'],
            ['#ffffff', '#ff5230'],
            ['#3366cc', '#ebebd2'],
            ['#333333', '#111111'],
        ];
        for (const [text, back] of pairs) {
            const mended = mend(text, back, 4.5);
            expect(
                mended && contrast(mended, back) >= 4.5,
                `${text} on ${back} became ${mended}`,
            ).toBeTruthy();
        }
    });

    it('a mended colour stays as near to the old one as it can', () => {
        expect(mend('#000000', '#ffffff', 4.5)).toBe('#000000');
        expect(mend('#828282', '#f6f6ef', 4.5)).toBe('#707070');
    });

    it('some backgrounds have no readable colour', () => {
        expect(mend('#777777', '#777777', 21)).toBe(null);
    });
});
