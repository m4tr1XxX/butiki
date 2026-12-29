/* TYPES */
import type { Progress } from '../types/index.ts';

/** Moths let out at one time. More would cover the page. */
export const ROUND = 6;

/** What the card says when it is not about one bug. */
export const MESSAGE = {
    LOOKING: { title: 'Looking at this page…' },
    CLEAN: {
        title: 'Nothing to eat here',
        why: 'No clear failures. A checker finds only some problems, so a person should still try the page.',
    },
    FIRST: 'This page has bugs',
    MORE: 'More bugs',
    HOW: 'Each moth sits on one. Click it, and the butiki will tell you what is wrong there and how to mend it.',
    CHANGED: {
        title: 'This page has changed',
        why: 'The moths left with the things they sat on.',
    },
    TRIPPED: {
        title: 'The butiki tripped',
        why: 'It could not check this page. Try again, or reload the page first.',
    },
    UNCHANGED: 'Nothing was changed. This one is for whoever builds the page.',
} as const;

function countBugs({ eaten, moths, waiting }: Progress) {
    const total = eaten + moths + waiting;
    if (eaten) {
        return `${eaten} of ${total} eaten`;
    }
    return total ? `${total} ${total === 1 ? 'kind' : 'kinds'} of bugs` : '';
}

/** The line above the card's title. */
export function countLine(progress: Progress) {
    const { to_judge } = progress;
    const places = `${to_judge} ${to_judge === 1 ? 'place needs' : 'places need'}`;
    return [countBugs(progress), to_judge ? `${places} a person to judge` : '']
        .filter(Boolean)
        .join('. ');
}

/** What the main button says, or nothing when there is nothing left to eat. */
export function eatLabel({ moths, let_out, waiting }: Progress) {
    if (!moths) {
        return waiting ? `Let out the next ${Math.min(waiting, ROUND)}` : '';
    }
    const is_one = moths === 1;
    return moths === let_out
        ? `Let it eat ${is_one ? 'it' : 'them all'}`
        : `Eat the other ${is_one ? 'one' : moths}`;
}
