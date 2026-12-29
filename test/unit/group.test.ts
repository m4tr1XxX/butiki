/* PLUGINS */
import { describe, expect, it } from 'vitest';

/* UTILS */
import { createScanner, group } from '../../src/hunt/scan.ts';

const node = (data: object | null = null) => ({
    element: null,
    html: '<b>',
    target: ['#a', ['b', 'c']],
    any: [{ data }],
    all: [],
    none: [],
    failureSummary: 'Fix any of the following:\n  One\n  Two',
});
const violation = (id: string, impact: string, nodes: object[]) =>
    ({ id, impact, help: '', helpUrl: '', nodes }) as never;
const GREY = {
    fgColor: '#828282',
    bgColor: '#f6f6ef',
    contrastRatio: 3.54,
    expectedContrastRatio: '4.5:1',
};

describe('grouping', () => {
    it('one bug for each cause: faint text goes by its colours', () => {
        const bugs = group([
            violation('color-contrast', 'serious', [
                node(GREY),
                node({ ...GREY, fgColor: '#999999' }),
                node(GREY),
            ]),
        ]);
        expect(bugs.map((bug) => bug.copies.length)).toEqual([2, 1]);
    });

    it('one bug for each cause: anything else goes by its rule', () => {
        const bugs = group([
            violation('target-size', 'serious', [
                node({ width: 10, height: 10 }),
                node({ width: 12, height: 9 }),
            ]),
        ]);
        expect(bugs.length).toBe(1);
    });

    it('the worst come first, then the most repeated', () => {
        const bugs = group([
            violation('list', 'moderate', [node(), node(), node()]),
            violation('link-name', 'serious', [node()]),
            violation('target-size', 'serious', [node(), node()]),
            violation('image-alt', 'critical', [node()]),
        ]);
        expect(bugs.map((bug) => bug.rule)).toEqual([
            'image-alt',
            'target-size',
            'link-name',
            'list',
        ]);
    });

    it('each copy keeps what axe-core measured and said', () => {
        const [bug] = group([violation('color-contrast', 'serious', [node(GREY)])]);
        expect(bug.copies[0].measured).toEqual({
            text_color: '#828282',
            back_color: '#f6f6ef',
            contrast: 3.54,
            needed_contrast: 4.5,
        });
        expect(bug.copies[0].summary).toBe('One. Two');
        expect(bug.copies[0].where).toBe('#a b c');
    });

    it('text that axe-core can’t measure again is never called readable', async () => {
        const element = {} as Element;
        const axe = {
            run: async () => ({ violations: [], incomplete: [{ nodes: [{ element }] }] }),
        };
        await expect(
            createScanner(axe as never, (work) => work()).faint([element]),
        ).rejects.toThrow();
    });
});
