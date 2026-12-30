/* COMPONENTS */
import { Card } from './card.ts';
import { Chase } from './chase.ts';
import { Flock } from './flock.ts';
import { loadPictures, Stage } from './stage.ts';

/* UTILS */
import { copyText } from './clipboard.ts';
import { createMoth, moveMoth } from './moth.ts';
import { createRepainter } from './repaint.ts';
import { report } from './report.ts';
import { createScanner } from './scan.ts';
import { MESSAGE } from './texts.ts';
import { words } from './words.ts';

/* TYPES */
import type { Assets, Hunt, Options, Place, Repainter, Scanner } from '../types/index.ts';

/** Runs the hunt on one page, from the first look until it is closed. */
export class Hunter implements Hunt {
    private readonly over = new AbortController();
    /** What had the focus before the card took it. */
    private readonly focused = document.activeElement as HTMLElement | null;
    private readonly card: Card;
    private readonly stage: Stage;
    private readonly chase: Chase;
    private readonly scanner: Scanner;
    private readonly repainter: Repainter;
    private readonly flock = new Flock();

    constructor(axe: Options['axe']) {
        const clicks = {
            onEat: () => (this.flock.moths.length ? this.chase.eatAll() : this.letOut()),
            onCopy: () => this.copy(),
            onCheck: () => this.look(),
            onHold: (is_on: boolean) => this.chase.holdStill(is_on),
            onClose: () => this.close(),
        };
        const is_calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.card = new Card(clicks, this.over.signal);
        this.stage = new Stage(this.card.canvas, is_calm);
        this.scanner = createScanner(axe, (run) => this.card.layer.stepOut(run));
        this.repainter = createRepainter(this.scanner);
        const { card, stage, flock, repainter } = this;
        this.chase = new Chase({ card, stage, flock, repainter });
    }

    /** Shows the card, lets the butiki in and checks the page. */
    async start(assets: Assets, should_focus: boolean) {
        this.card.showLooking();
        this.card.layer.stay();
        if (should_focus) {
            this.card.focus();
        }
        const pictures = await loadPictures(assets);
        if (this.over.signal.aborted) {
            return;
        }
        this.stage.open(assets.mesh, pictures, () => this.chase.swallow());
        this.stage.listen(this.card.layer.host, this.over.signal);
        requestAnimationFrame((now) => this.frame(now));
        this.look();
    }

    /** Takes everything away and leaves the page as it was. */
    close() {
        if (this.over.signal.aborted) {
            return false;
        }
        this.over.abort();
        this.chase.stop();
        this.repainter.restore();
        const { host, active } = this.card.layer;
        host.remove();
        if (active) {
            this.focused?.focus({ preventScroll: true });
        }
        // It can be closed before the butiki came in.
        this.stage.butiki?.close();
        return true;
    }

    /** Checks the page from the start. */
    private async look() {
        const restored = this.repainter.restore();
        this.chase.stop();
        this.flock.start([], 0);
        this.stage.butiki.mind.leave();
        this.card.showLooking();
        // A huge page can take seconds to check, and nothing is painted meanwhile.
        // So first be sure that the card is.
        const painted = new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
        await Promise.all([restored, painted]);
        if (this.over.signal.aborted) {
            return;
        }
        try {
            const { bugs, to_judge } = await this.scanner.page();
            this.flock.start(bugs, to_judge);
        } catch (error) {
            console.error('Butiki could not check this page.', error);
            this.card.showTripped();
            return;
        }
        if (this.over.signal.aborted) {
            return;
        }
        if (this.flock.bugs.length) {
            this.letOut();
        } else {
            this.card.tell(MESSAGE.CLEAN);
            this.chase.update();
        }
    }

    private letOut() {
        const { flock } = this;
        flock.letOut((at, order) => this.addMoth(at, order));
        this.chase.stop();
        if (flock.moths.length) {
            this.card.tell({
                title: flock.progress.eaten ? MESSAGE.MORE : MESSAGE.FIRST,
                why: MESSAGE.HOW,
            });
        } else {
            this.card.tell(MESSAGE.CHANGED);
        }
        this.chase.update();
    }

    private addMoth(at: Place, order: number) {
        const name = `${words(at.bug, at.copy).title}. Send the butiki.`;
        const button = this.card.addMoth(name, () => this.chase.send(moth));
        const moth = createMoth(at, order, button);
        button.onfocus = () => this.chase.reveal(moth);
        return moth;
    }

    private copy() {
        if (copyText(report(this.flock.bugs, location.href))) {
            this.card.showCopied();
        }
    }

    private frame(now: number) {
        if (this.over.signal.aborted) {
            return;
        }
        const { card, stage, flock } = this;
        card.layer.stay();
        stage.step(now, flock.moths);
        const grip = stage.butiki.mind.grip();
        if (flock.prey && grip) {
            Object.assign(flock.prey, { state: 'caught', x: grip.x, y: grip.y, grip });
        }
        for (const moth of flock.moths) {
            if (moth.state === 'caught' || moth.copy.element.isConnected) {
                moveMoth(moth, stage.clock);
            } else {
                this.chase.moveAway(moth);
            }
        }
        this.chase.showRing();
        stage.draw(flock.moths, flock.prey);
        requestAnimationFrame((next) => this.frame(next));
    }
}
