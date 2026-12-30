/* COMPONENTS */
import { Layer } from './layer.ts';
import { make, makeButton } from './make.ts';

/* UTILS */
import { corner } from './place.ts';
import { MESSAGE } from './texts.ts';

/* TYPES */
import type { CardState, Clicks, Message } from '../types/index.ts';

const NO_BUTTONS = { count: '', eat: '', can_copy: false, can_check: false, can_hold: false };
const COPY = 'Copy the list';
const COPIED_MILLISECONDS = 2000;
/** The space between a bug and the ring around it. */
const RING_GAP = 7;

/** The card in the corner, with the moths' buttons and the ring around the bug it talks about. */
export class Card {
    readonly layer: Layer;
    readonly canvas = make('canvas', { ariaHidden: 'true' });
    private readonly message = make('div', { role: 'status' });
    private readonly frame = make('div', { className: 'ring', hidden: true });
    private readonly moths = make('div', { className: 'moths' });
    private readonly count = make('p', { className: 'count' });
    private readonly title = make('h2');
    private readonly why = make('p');
    private readonly code = make('pre');
    private readonly result = make('p', { className: 'note' });
    private readonly link = make('a', {
        textContent: 'Read more',
        target: '_blank',
        rel: 'noreferrer',
        hidden: true,
    });
    private readonly buttons = make('div', { className: 'buttons' });
    private readonly eat: HTMLButtonElement;
    private readonly copy: HTMLButtonElement;
    private readonly check: HTMLButtonElement;
    private readonly hold: HTMLButtonElement;
    private readonly card: HTMLElement;

    constructor(clicks: Clicks, signal: AbortSignal) {
        this.eat = makeButton('', 'main', clicks.onEat);
        this.copy = makeButton(COPY, '', clicks.onCopy);
        this.copy.ariaLive = 'polite';
        this.check = makeButton('Check again', '', clicks.onCheck);
        this.hold = makeButton('Hold still', '', () => {
            const is_on = this.hold.ariaPressed !== 'true';
            this.hold.ariaPressed = `${is_on}`;
            clicks.onHold(is_on);
        });
        this.hold.ariaPressed = 'false';
        this.card = this.build(clicks.onClose);
        this.layer = new Layer(this.card, [this.frame, this.canvas, this.moths], signal);
    }

    /** Focuses the first thing there is to do, or the card itself while there is nothing. */
    focus() {
        const button = this.card.querySelector<HTMLElement>('.buttons button:not([hidden])');
        (button ?? this.card).focus({ preventScroll: true });
    }

    /** Shows a new message, without the result of the last one. */
    tell({ title, why, before, after, url }: Message, role: 'status' | 'alert' = 'status') {
        this.message.role = role;
        this.title.textContent = title;
        this.why.textContent = why ?? '';
        this.code.replaceChildren(
            ...(before ? [make('del', { textContent: before })] : []),
            ...(after ? [make('ins', { textContent: after })] : []),
        );
        this.result.textContent = '';
        this.link.hidden = !url;
        this.link.href = url ?? '';
    }

    /** Says that the page is being checked. */
    showLooking() {
        this.tell(MESSAGE.LOOKING);
        this.update(NO_BUTTONS);
        // Not on the whole card: a screen reader could then keep the message to itself.
        this.buttons.ariaBusy = 'true';
    }

    /** Says that the page could not be checked, and lets people try again. */
    showTripped() {
        this.tell(MESSAGE.TRIPPED, 'alert');
        this.update({ ...NO_BUTTONS, can_check: true });
    }

    /** Adds what came of it to the message. */
    note(text: string) {
        this.result.textContent = text;
    }

    /** Shows the count and the buttons there are now. */
    update({ count, eat, can_copy, can_check, can_hold }: CardState) {
        const { active } = this.layer;
        this.buttons.ariaBusy = 'false';
        this.count.textContent = count;
        this.eat.textContent = eat;
        this.eat.hidden = !eat;
        this.copy.hidden = !can_copy;
        this.check.hidden = !can_check;
        this.hold.hidden = !can_hold;
        // Keyboard users stay in the card when the button under them goes away.
        if (active?.hidden) {
            this.focus();
        }
    }

    /** Says for a moment that the list was copied. */
    showCopied() {
        this.copy.textContent = 'Copied';
        setTimeout(() => {
            this.copy.textContent = COPY;
        }, COPIED_MILLISECONDS);
    }

    /** A button that lies on a moth. */
    addMoth(name: string, onClick: () => void) {
        const moth = makeButton('', 'moth', onClick);
        moth.ariaLabel = name;
        this.moths.append(moth);
        return moth;
    }

    /** Puts the ring around a bug, or takes it away. */
    ring(box: DOMRect | null) {
        this.frame.hidden = !box;
        if (!box) {
            return;
        }
        const { style } = this.frame;
        style.transform = `translate(${box.left - RING_GAP}px, ${box.top - RING_GAP}px)`;
        style.width = `${box.width + RING_GAP * 2}px`;
        style.height = `${box.height + RING_GAP * 2}px`;
    }

    /** Moves the card to a corner where it does not lie on what it talks about. */
    stepAside(box: DOMRect | null) {
        const place = box && corner(box, this.card.getBoundingClientRect());
        this.card.classList.toggle('left', place?.is_left ?? false);
        this.card.classList.toggle('top', place?.is_top ?? false);
    }

    private build(onClose: () => void) {
        const { count, title, why, code, result } = this;
        const close = makeButton('×', 'close', onClose);
        close.ariaLabel = 'Close';
        this.message.append(count, title, why, code, result);
        this.buttons.append(this.eat, this.copy, this.check, this.hold);
        return make(
            'section',
            { className: 'card', ariaLabel: 'Butiki', tabIndex: -1 },
            this.message,
            this.link,
            this.buttons,
            close,
        );
    }
}
