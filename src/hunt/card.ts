import styles from './card.css';
import { corner } from './place.ts';

export type Message = { title: string; why?: string; before?: string; after?: string; url?: string };
type Clicks = { eat(): void; copy(): void; again(): void; still(on: boolean): void; close(): void };

/** Builds an element. Text always goes in as text, so nothing written on the page can become code here. */
function make<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, props: Partial<HTMLElementTagNameMap[Tag]> = {}, ...children: Node[]) {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...children);
  return el;
}

/** Every open dialog that blocks the rest of the page, also those in web components. The newest is not always the last. */
function modals(root: Document | ShadowRoot = document): Element[] {
  return [...root.querySelectorAll('*')].flatMap((el) => [...(el.matches('dialog:modal') ? [el] : []), ...(el.shadowRoot ? modals(el.shadowRoot) : [])]);
}

/** The layer over the page, with the card in its corner. */
export function createCard(clicks: Clicks, signal: AbortSignal) {
  const button = (textContent: string, className: string, onclick: (event: MouseEvent) => void) => make('button', { type: 'button', textContent, className, onclick });

  const canvas = make('canvas', { ariaHidden: 'true' });
  const ring = make('div', { className: 'ring', hidden: true });
  const moths = make('div', { className: 'moths' });

  const count = make('p', { className: 'count' });
  const title = make('h2');
  const why = make('p');
  const code = make('pre');
  const note = make('p', { className: 'note' });
  const link = make('a', { textContent: 'Read more', target: '_blank', rel: 'noreferrer', hidden: true });
  const eat = button('', 'main', () => clicks.eat());
  const copy = button('Copy the list', '', () => clicks.copy());
  const again = button('Check again', '', () => clicks.again());
  const still = button('Hold still', '', () => {
    const on = still.ariaPressed !== 'true';
    still.ariaPressed = `${on}`;
    clicks.still(on);
  });
  still.ariaPressed = 'false';
  const close = button('×', 'close', () => clicks.close());
  close.ariaLabel = 'Close';
  copy.ariaLive = 'polite';
  const card = make('section', { className: 'card', ariaLabel: 'Butiki', tabIndex: -1 },
    make('div', { role: 'status' }, count, title, why, code, note),
    link,
    make('div', { className: 'buttons' }, eat, copy, again, still),
    close,
  );

  const host = document.createElement('butiki-app');
  const root = host.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet(); // a page's rules about styles can't block this kind
  sheet.replaceSync(styles);
  root.adoptedStyleSheets = [sheet];
  root.append(ring, canvas, moths, card);
  host.popover = 'manual';
  // What happens in here is not the page's business: its shortcuts, focus traps and "click outside to close" should not react.
  // Many of them listen on the document before anything else, so the events are stopped earlier still, and a click is passed on by hand.
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'keydown', 'keyup', 'focusin', 'focusout']) {
    addEventListener(type, (event) => {
      const path = event.composedPath();
      const comes = type === 'focusout' && (event as FocusEvent).relatedTarget === host; // the focus leaves the page for the card
      if (!comes && !path.includes(host)) return;
      event.stopImmediatePropagation();
      if (type === 'click') path.find((el) => el instanceof HTMLButtonElement)?.onclick?.(event as PointerEvent);
    }, { capture: true, passive: true, signal });
  }

  let outside = false;
  let tried: Element[] = [];
  let focused: HTMLElement | null = null;

  /** Whether a click on the card gets to it. Beside an open dialog nothing can be clicked. */
  function reachable() {
    const { left, top, width, height } = card.getBoundingClientRect();
    return host.isConnected && (host.getRootNode() as Document | ShadowRoot).elementFromPoint(left + width / 2, top + height / 2) === host;
  }

  /** Puts the layer over everything. While a dialog is open only what is inside it can be used, so the layer goes inside. */
  function stay() {
    if (signal.aborted || (!outside && reachable())) return;
    const homes = [...(outside ? [] : modals().reverse()), document.documentElement];
    if (host.isConnected && homes.length === tried.length && homes.every((home, at) => home === tried[at])) return;
    tried = homes;
    focused = (root.activeElement as HTMLElement | null) ?? focused;
    for (const home of homes) {
      home.append(host);
      host.showPopover();
      if (reachable()) break;
    }
    // Moving it took the focus away.
    if (document.activeElement === document.body) focused?.focus({ preventScroll: true });
    if (root.activeElement) focused = null;
  }

  /** Focuses the first thing there is to do, or the card itself while there is nothing. */
  function focus() {
    (card.querySelector<HTMLElement>('.buttons button:not([hidden])') ?? card).focus({ preventScroll: true });
  }

  return {
    host,
    root,
    canvas,
    stay,
    focus,

    /** Steps out of an open dialog while axe-core runs. It takes what lies under this layer for hidden, unless the layer is outside <body>. */
    async stepOut<Result>(run: () => Promise<Result>) {
      outside = true;
      stay();
      try {
        return await run();
      } finally {
        outside = false;
        stay();
      }
    },

    tell(message: Message) {
      title.textContent = message.title;
      why.textContent = message.why ?? '';
      code.replaceChildren(
        ...(message.before ? [make('del', { textContent: message.before })] : []),
        ...(message.after ? [make('ins', { textContent: message.after })] : []),
      );
      note.textContent = '';
      link.hidden = !message.url;
      link.href = message.url ?? '';
    },

    note(text: string) {
      note.textContent = text;
    },

    /** Which buttons there are, and the line above the title. */
    update(state: { count: string; eat: string; copy: boolean; again: boolean; still: boolean }) {
      const at = root.activeElement as HTMLElement | null;
      count.textContent = state.count;
      eat.textContent = state.eat;
      eat.hidden = !state.eat;
      copy.hidden = !state.copy;
      again.hidden = !state.again;
      still.hidden = !state.still;
      if (at?.hidden) focus(); // keyboard users stay in the card when the button under them goes away
    },

    copied() {
      copy.textContent = 'Copied';
      setTimeout(() => { copy.textContent = 'Copy the list'; }, 2000);
    },

    addMoth(name: string, onclick: () => void) {
      const moth = button('', 'moth', onclick);
      moth.ariaLabel = name;
      moths.append(moth);
      return moth;
    },

    ring(box: DOMRect | null) {
      ring.hidden = !box;
      if (!box) return;
      ring.style.transform = `translate(${box.left - 7}px, ${box.top - 7}px)`;
      ring.style.width = `${box.width + 14}px`;
      ring.style.height = `${box.height + 14}px`;
    },

    /** Moves the card to a corner where it does not lie on what it talks about. */
    aside(box: DOMRect | null) {
      const { left, top } = box ? corner(box, card.getBoundingClientRect()) : { left: false, top: false };
      card.classList.toggle('left', left);
      card.classList.toggle('top', top);
    },
  };
}
