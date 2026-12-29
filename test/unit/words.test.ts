/* PLUGINS */
import { describe, expect, it } from 'vitest';
import axe from 'axe-core';

/* UTILS */
import { words } from '../../src/hunt/words.ts';
import { TAGS } from '../../src/hunt/scan.ts';

/* TYPES */
import type { Bug, Copy } from '../../src/types/index.ts';

const bug = (rule: string, copy: Partial<Copy> = {}): [Bug, Copy] => {
    const whole = {
        element: null as unknown as Element,
        html: '<b>',
        where: 'b',
        measured: {},
        summary: 'What axe-core says about it',
        ...copy,
    };
    return [
        { rule, impact: 'serious', help: 'Help from axe-core', url: '', copies: [whole] },
        whole,
    ];
};

describe('the words', () => {
    it('every rule it checks is explained', () => {
        const rules = axe.getRules(TAGS);
        expect(rules.length, `only ${rules.length} rules`).toBeGreaterThan(40);
        for (const { ruleId: rule } of rules) {
            const { title, why } = words(...bug(rule, { html: '<img src="a.png">' }));
            expect(title.length > 5 && why.length > 10, rule).toBeTruthy();
            expect(`${title} ${why}`.includes('undefined'), `${rule}: ${title} ${why}`).toBeFalsy();
        }
    });

    it('a rule it has no words for borrows axe-core’s', () => {
        const said = words(...bug('some-new-rule'));
        expect(said.title).toBe('Help from axe-core');
        expect(said.why).toBe('What axe-core says about it');
    });

    it('faint text: says the numbers and gives a colour that works', () => {
        const measured = {
            text_color: '#828282',
            back_color: '#f6f6ef',
            contrast: 3.54,
            needed_contrast: 4.5,
        };
        expect(words(...bug('color-contrast', { measured }))).toEqual({
            title: 'Too faint to read',
            why: 'The text and its background are too alike: 3.54 to 1. Text this size needs 4.5 to 1.',
            before: 'color: #828282;',
            after: 'color: #707070;',
        });
    });

    it('faint text on a background nothing can be read on', () => {
        const measured = {
            text_color: '#777777',
            back_color: '#777777',
            contrast: 1,
            needed_contrast: 21,
        };
        expect(words(...bug('color-contrast', { measured })).after).toBe(
            'Change the background: no text colour can be read on it.',
        );
    });

    it('a small target: says its size when axe-core measured it', () => {
        expect(words(...bug('target-size', { measured: { width: 14.4, height: 10 } })).why).toMatch(
            /^This is 14 by 10 pixels\. /,
        );
        expect(words(...bug('target-size')).why).toMatch(/^A finger needs at least 24 by 24/);
    });

    it('a fix is written into the element’s own tag', () => {
        const said = words(...bug('image-alt', { html: '<img src="a.png">' }));
        expect(said.before).toBe('<img src="a.png">');
        expect(said.after).toBe('<img alt="what the picture shows" src="a.png">');
    });

    it('a label fix keeps the id that is there, or adds one', () => {
        expect(words(...bug('label', { html: '<input id="q7" type="text">' })).after).toBe(
            '<label for="q7">What it is for</label>\n<input id="q7" type="text">',
        );
        expect(words(...bug('label', { html: '<input type="text">' })).after).toBe(
            '<label for="name">What it is for</label>\n<input id="name" type="text">',
        );
    });

    it('a tick box is not something to type in', () => {
        const said = words(...bug('label', { html: '<input type="checkbox">' }));
        expect(
            `${said.why} ${said.after}`.includes('to type'),
            `${said.why} ${said.after}`,
        ).toBeFalsy();
    });

    it('a small link gets a fix that works on a link: without inline-block its size is ignored', () => {
        expect(words(...bug('target-size', { html: '<a href="/">x</a>' })).after).toBe(
            'display: inline-block; min-width: 24px; min-height: 24px;',
        );
    });

    it('a picture may also be only decoration', () => {
        expect(words(...bug('image-alt')).why).toMatch(/alt=""/);
    });

    it('text that is faded gets no new colour', () => {
        const measured = {
            text_color: '#999999',
            back_color: '#ffffff',
            contrast: 2.84,
            needed_contrast: 4.5,
            opacity: 0.4,
        };
        const said = words(...bug('color-contrast', { measured }));
        expect(said.before).toBe('opacity: 0.4;');
        expect(said.after.includes('#'), said.after).toBeFalsy();
    });

    it('the code it shows keeps only what helps to find the element', () => {
        const before = (html: string) => words(...bug('image-alt', { html })).before;
        expect(before('<img resource="x" src="a.png" data-w="3" loading="lazy" class="big">')).toBe(
            '<img src="a.png" class="big">',
        );
        expect(before('<img title="a > b" src=a.png>')).toBe('<img title="a > b" src=a.png>');
        expect(before('<img\n  src="a.png"\n>')).toBe('<img src="a.png">');
        expect(before('only text')).toBe('<element>');
        expect(before(`<img src="${'x'.repeat(900)}">`)).toBe(`<img src="${'x'.repeat(57)}…">`);
        expect(before('<img class="a\n```\n@someone">')).toBe('<img class="a ``` @someone">');
    });
});
