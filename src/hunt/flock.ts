/* UTILS */
import { place } from './place.ts';
import { ROUND } from './texts.ts';

/* TYPES */
import type { Bug, Moth, Place, Progress } from '../types/index.ts';

/** The moths of one hunt: which are out, which still wait, and which one the butiki is after. */
export class Flock {
    bugs: Bug[] = [];
    moths: Moth[] = [];
    prey: Moth | null = null;
    /** The page has taken some of them away. */
    has_lost = false;
    private waiting: Bug[] = [];
    private queue: Moth[] = [];
    private let_out = 0;
    private eaten = 0;
    private to_judge = 0;

    /** How far the hunt is. */
    get progress(): Progress {
        const { eaten, let_out, to_judge } = this;
        const [moths, waiting] = [this.moths.length, this.waiting.length];
        return { eaten, moths, let_out, waiting, to_judge };
    }

    /** Forgets the old hunt, and starts a new one with these bugs. */
    start(bugs: Bug[], to_judge: number) {
        for (const moth of this.moths) {
            moth.button.remove();
        }
        [this.bugs, this.waiting, this.moths, this.queue] = [bugs, bugs, [], []];
        [this.to_judge, this.eaten, this.has_lost, this.prey] = [to_judge, 0, false, null];
    }

    /** Lets out the next moths, as many as the page has room for. */
    letOut(create: (at: Place, order: number) => Moth) {
        const next = this.waiting.slice(0, ROUND);
        const places = place(next);
        this.has_lost ||= places.length < next.length;
        this.waiting = this.waiting.slice(ROUND);
        this.moths = places.map(create);
        this.let_out = this.moths.length;
    }

    /** Puts every moth in the queue that the butiki is not after yet. */
    queueAll() {
        this.queue = this.moths.filter((moth) => moth !== this.prey);
    }

    /** Takes the next moth from the queue. */
    next() {
        return this.queue.shift();
    }

    /** Makes this the prey, or the next one while there is another. Returns whether it is the prey now. */
    chase(moth: Moth) {
        if (moth === this.prey) {
            return false;
        }
        this.queue = this.queue.filter((other) => other !== moth);
        if (this.prey) {
            this.queue.unshift(moth);
            return false;
        }
        this.prey = moth;
        return true;
    }

    /** Takes a moth away, because it was eaten or because the page took its place away. */
    remove(moth: Moth, is_eaten: boolean) {
        moth.button.remove();
        this.moths = this.moths.filter((other) => other !== moth);
        this.queue = this.queue.filter((other) => other !== moth);
        this.eaten += is_eaten ? 1 : 0;
        this.has_lost ||= !is_eaten;
        if (this.prey === moth) {
            this.prey = null;
        }
    }
}
