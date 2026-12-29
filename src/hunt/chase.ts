/* UTILS */
import { boxOf, inWindow, place } from './place.ts';
import { countLine, eatLabel, MESSAGE } from './texts.ts';
import { words } from './words.ts';

/* TYPES */
import type { Moth, Repainter } from '../types/index.ts';
import type { Card } from './card.ts';
import type { Flock } from './flock.ts';
import type { Stage } from './stage.ts';

/** What a chase needs: the card that talks, the stage it happens on, and the moths. */
interface Parts {
    card: Card;
    stage: Stage;
    flock: Flock;
    repainter: Repainter;
}

/** Milliseconds to read the card before the next moth, and for the page to scroll to a moth. */
const PAUSE = { STILL: 2200, MOVING: 2600, SCROLL: 600 } as const;

/** In a narrow window the card needs the lower part of it. */
const NARROW = { WIDTH: 700, CARD: 0.65 } as const;
const ROOM = { ABOVE: 90, BELOW: 60 } as const;

/** Sends the butiki after moths, and lets the card explain each one it has eaten. */
export class Chase {
    /** The moth the card talks about. */
    private shown: Moth | null = null;
    private pause = 0;
    private readonly card: Card;
    private readonly stage: Stage;
    private readonly flock: Flock;
    private readonly repainter: Repainter;

    constructor({ card, stage, flock, repainter }: Parts) {
        this.card = card;
        this.stage = stage;
        this.flock = flock;
        this.repainter = repainter;
    }

    /** Stops waiting for the next moth, and forgets the one the card talked about. */
    stop() {
        clearTimeout(this.pause);
        this.shown = null;
    }

    /** Puts the ring around the bug the card talks about, if the page still has it. */
    showRing() {
        const { shown } = this;
        this.card.ring(shown?.copy.element.isConnected ? boxOf(shown.mark) : null);
    }

    /** Shows how far the hunt is, and the buttons for what can be done now. */
    update() {
        const { progress, has_lost, bugs } = this.flock;
        this.card.update({
            count: countLine(progress),
            eat: eatLabel(progress),
            can_copy: Boolean(bugs.length),
            can_check: has_lost || progress.moths + progress.waiting === 0,
            can_hold: !this.stage.is_sitting && Boolean(bugs.length),
        });
    }

    /** Sends it after every moth on the page, one by one. */
    eatAll() {
        this.flock.queueAll();
        if (!this.flock.prey) {
            this.next();
        }
    }

    private next() {
        const moth = this.flock.next();
        if (moth) {
            this.send(moth);
        }
    }

    /** Sends it after this moth, or after this one next while it is after another. */
    send(moth: Moth) {
        if (!this.flock.chase(moth)) {
            return;
        }
        this.shown = moth;
        this.reveal(moth);
        if (this.stage.clock.is_still) {
            this.swallow();
        } else {
            this.stage.butiki.mind.hunt(moth);
            setTimeout(() => this.stepAside(), PAUSE.SCROLL);
        }
    }

    /** Stops or starts everything that moves. A moth it was after is eaten at once. */
    holdStill(is_on: boolean) {
        this.stage.clock.is_still = is_on;
        if (is_on && this.flock.prey) {
            this.stage.butiki.mind.leave();
            this.swallow();
        }
    }

    /** The card never lies on the thing it talks about. */
    private stepAside() {
        if (this.shown) {
            this.card.stepAside(boxOf(this.shown.mark));
        }
    }

    /** Scrolls the page to where the moth sits. In a narrow window it goes to the top. */
    reveal({ mark, copy }: Moth) {
        const box = boxOf(mark);
        const is_narrow = innerWidth < NARROW.WIDTH;
        const below = is_narrow ? innerHeight * NARROW.CARD : ROOM.BELOW;
        if (box && !inWindow(box, ROOM.ABOVE, below)) {
            copy.element.scrollIntoView({
                block: is_narrow ? 'start' : 'center',
                inline: 'nearest',
                behavior: this.stage.clock.is_still ? 'instant' : 'smooth',
            });
        }
    }

    /** The butiki has eaten it, so now the card explains it. */
    async swallow() {
        const prey = this.flock.prey!;
        const { bug, copy } = prey;
        const said = words(bug, copy);
        const places = bug.copies.length > 1 ? ` Found in ${bug.copies.length} places.` : '';
        this.card.tell({ ...said, why: said.why + places, url: bug.url });
        this.remove(prey, true);
        this.stepAside();
        clearTimeout(this.pause);
        const pause = this.stage.clock.is_still ? PAUSE.STILL : PAUSE.MOVING;
        this.pause = window.setTimeout(() => this.next(), pause);
        const { shown } = this;
        const note = await this.repainter.repaint(bug);
        if (this.shown === shown) {
            this.card.note(note ?? MESSAGE.UNCHANGED);
        }
    }

    private remove(moth: Moth, is_eaten: boolean) {
        const is_focused = this.card.layer.active === moth.button;
        if (this.flock.prey === moth) {
            this.stage.butiki.mind.leave();
        }
        this.flock.remove(moth, is_eaten);
        this.update();
        if (is_focused) {
            this.card.focus();
        }
    }

    /** The page took away what the moth sat on. It moves to another copy if there is one. */
    moveAway(moth: Moth) {
        const [other] = place([moth.bug]);
        if (other) {
            Object.assign(moth, other);
            return;
        }
        const is_hunted = moth === this.flock.prey;
        this.remove(moth, false);
        if (!this.flock.moths.length) {
            this.card.tell(MESSAGE.CHANGED);
        } else if (is_hunted) {
            this.next();
        }
    }
}
