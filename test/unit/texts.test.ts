/* PLUGINS */
import { describe, expect, it } from 'vitest';

/* UTILS */
import { countLine, eatLabel } from '../../src/hunt/texts.ts';

const START = { eaten: 0, moths: 3, let_out: 3, waiting: 0, to_judge: 0 };

describe('the texts on the card', () => {
    it.each([
        [START, '3 kinds of bugs'],
        [{ ...START, moths: 1, let_out: 1 }, '1 kind of bugs'],
        [{ ...START, moths: 2, eaten: 1 }, '1 of 3 eaten'],
        [{ ...START, to_judge: 1 }, '3 kinds of bugs. 1 place needs a person to judge'],
        [{ ...START, moths: 0, to_judge: 2 }, '2 places need a person to judge'],
        [{ ...START, moths: 0 }, ''],
    ])('counts what is found and eaten: %o', (progress, line) => {
        expect(countLine(progress)).toBe(line);
    });

    it.each([
        [START, 'Let it eat them all'],
        [{ ...START, moths: 1, let_out: 1 }, 'Let it eat it'],
        [{ ...START, moths: 2 }, 'Eat the other 2'],
        [{ ...START, moths: 1 }, 'Eat the other one'],
        [{ ...START, moths: 0, waiting: 9 }, 'Let out the next 6'],
        [{ ...START, moths: 0, waiting: 2 }, 'Let out the next 2'],
        [{ ...START, moths: 0 }, ''],
    ])('says what there is left to eat: %o', (progress, label) => {
        expect(eatLabel(progress)).toBe(label);
    });
});
