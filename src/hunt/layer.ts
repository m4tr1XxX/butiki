/* UTILS */
import styles from './card.css';

/** What a page can listen to that also happens when someone uses the card. */
const EVENTS = [
    'pointerdown',
    'pointerup',
    'mousedown',
    'mouseup',
    'touchstart',
    'touchend',
    'click',
    'keydown',
    'keyup',
    'focusin',
    'focusout',
];

/**
 * Every open dialog that blocks the rest of the page, also those in web components.
 * The newest is not always the last.
 */
function findModals(root: Document | ShadowRoot = document): Element[] {
    return [...root.querySelectorAll('*')].flatMap((element) => [
        ...(element.matches('dialog:modal') ? [element] : []),
        ...(element.shadowRoot ? findModals(element.shadowRoot) : []),
    ]);
}

/** The layer over the page. The page's styles don't reach it, and the page doesn't hear it. */
export class Layer {
    readonly host = document.createElement('butiki-app');
    readonly root = this.host.attachShadow({ mode: 'open' });
    private is_outside = false;
    private tried: Element[] = [];
    private focused: HTMLElement | null = null;
    private readonly card: HTMLElement;
    private readonly signal: AbortSignal;

    /** The card is the part of the layer that must always be reachable. */
    constructor(card: HTMLElement, others: HTMLElement[], signal: AbortSignal) {
        this.card = card;
        this.signal = signal;
        // A page's rules about styles can't block this kind.
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(styles);
        this.root.adoptedStyleSheets = [sheet];
        this.root.append(...others, card);
        this.host.popover = 'manual';
        this.keepEvents();
    }

    /** Whatever has the focus in here. */
    get active() {
        return this.root.activeElement as HTMLElement | null;
    }

    /**
     * Puts the layer over everything. While a dialog is open only what is inside it can be used,
     * so the layer goes inside.
     */
    stay() {
        if (this.signal.aborted || (!this.is_outside && this.isReachable())) {
            return;
        }
        const modals = this.is_outside ? [] : findModals().reverse();
        const homes = [...modals, document.documentElement];
        const is_same =
            homes.length === this.tried.length &&
            homes.every((home, index) => home === this.tried[index]);
        if (this.host.isConnected && is_same) {
            return;
        }
        this.tried = homes;
        this.focused = this.active ?? this.focused;
        for (const home of homes) {
            home.append(this.host);
            this.host.showPopover();
            if (this.isReachable()) {
                break;
            }
        }
        this.refocus();
    }

    /**
     * Steps out of an open dialog while axe-core runs. It takes what lies under this layer for
     * hidden, unless the layer is outside <body>.
     */
    async stepOut<Result>(run: () => Promise<Result>) {
        this.is_outside = true;
        this.stay();
        try {
            return await run();
        } finally {
            this.is_outside = false;
            this.stay();
        }
    }

    /** Moving the layer takes the focus away, so this gives it back. */
    private refocus() {
        if (document.activeElement === document.body) {
            this.focused?.focus({ preventScroll: true });
        }
        if (this.active) {
            this.focused = null;
        }
    }

    /** Whether a click on the card gets to it. Beside an open dialog nothing can be clicked. */
    private isReachable() {
        const { left, top, width, height } = this.card.getBoundingClientRect();
        const root = this.host.getRootNode() as Document | ShadowRoot;
        return (
            this.host.isConnected &&
            root.elementFromPoint(left + width / 2, top + height / 2) === this.host
        );
    }

    /**
     * What happens in here is not the page's business: its shortcuts, focus traps and "click
     * outside to close" should not react. Many of them listen on the document before anything
     * else, so the events are stopped earlier still, and a click is passed on by hand.
     */
    private keepEvents() {
        const options = { capture: true, passive: true, signal: this.signal };
        for (const type of EVENTS) {
            addEventListener(type, (event) => this.keep(event), options);
        }
    }

    private keep(event: Event) {
        const path = event.composedPath();
        // The focus leaves the page for the card.
        const is_coming =
            event.type === 'focusout' && (event as FocusEvent).relatedTarget === this.host;
        if (!is_coming && !path.includes(this.host)) {
            return;
        }
        event.stopImmediatePropagation();
        if (event.type === 'click') {
            const button = path.find((element) => element instanceof HTMLButtonElement);
            button?.onclick?.(event as PointerEvent);
        }
    }
}
