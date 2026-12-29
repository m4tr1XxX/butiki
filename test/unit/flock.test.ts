/* PLUGINS */
import { beforeEach, describe, expect, it } from 'vitest';

/* UTILS */
import { Flock } from '../../src/hunt/flock.ts';

/* TYPES */
import type { Bug, Moth } from '../../src/types/index.ts';

const moth = () => ({ button: { remove: () => {} } }) as unknown as Moth;

describe('the moths of one hunt', () => {
    let flock: Flock;
    let first: Moth;
    let second: Moth;
    let third: Moth;

    beforeEach(() => {
        flock = new Flock();
        [first, second, third] = [moth(), moth(), moth()];
        flock.moths = [first, second, third];
    });

    it('has one prey at a time, and the moth clicked last comes next', () => {
        expect(flock.chase(first)).toBe(true);
        expect(flock.chase(first), 'the same one again').toBe(false);
        expect(flock.chase(second)).toBe(false);
        expect(flock.chase(third)).toBe(false);
        expect(flock.prey).toBe(first);
        expect([flock.next(), flock.next(), flock.next()]).toEqual([third, second, undefined]);
    });

    it('eats all of them, each only once', () => {
        flock.chase(second);
        flock.queueAll();
        flock.remove(second, true);
        flock.remove(third, true);
        expect(flock.prey).toBe(null);
        expect([flock.next(), flock.next()]).toEqual([first, undefined]);
        expect(flock.progress).toMatchObject({ eaten: 2, moths: 1 });
        expect(flock.has_lost).toBe(false);
    });

    it('a moth the page took away was not eaten', () => {
        flock.remove(first, false);
        expect(flock.progress).toMatchObject({ eaten: 0, moths: 2 });
        expect(flock.has_lost).toBe(true);
    });

    it('a bug that has left the page lets out no moth', () => {
        const gone = { rule: 'image-alt', copies: [{ element: { isConnected: false } }] };
        flock.start([gone as unknown as Bug], 0);
        flock.letOut(moth);
        expect(flock.moths).toEqual([]);
        expect(flock.has_lost).toBe(true);
    });

    it('starts again with nothing left of the last hunt', () => {
        flock.chase(first);
        flock.remove(first, true);
        flock.start([], 4);
        expect(flock.progress).toEqual({ eaten: 0, moths: 0, let_out: 0, waiting: 0, to_judge: 4 });
        expect([flock.prey, flock.next()]).toEqual([null, undefined]);
    });
});
