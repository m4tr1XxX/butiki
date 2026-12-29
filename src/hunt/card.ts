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

/** The layer over the page, with the card in its corner. */
export function createCard(clicks: Clicks) {
  const button = (textContent: string, className: string, onclick: (event: MouseEvent) => void) => make('button', { type: 'button', textContent, className, onclick });

  const canvas = make('canvas', { ariaHidden: 'true' });
  const ring = make('div', { className: 'ring', hidden: true });
  const moths = make('div', { className: 'moths' });

  const count = make('p', { className: 'count' });
  const title = make('h2');
  const why = make('p');
  const code = make('pre');
  const note = make('p', { className: 'note' });
  const link = make('a', { textContent: 'Read more', target: '_blank', rel: 'noopener', hidden: true });
  const eat = button('', 'main', () => clicks.eat());
  const copy = button('Copy the list', '', () => clicks.copy());
  const again = button('Check again', '', () => clicks.again());
  const still = button('Hold still', '', () => {
    const on = still.ariaPressed !== 'true';
    still.ariaPressed = `${on}`;
    clicks.still(on);
  });
  const close = button('×', 'close', () => clicks.close());
  close.ariaLabel = 'Close';
  copy.ariaLive = 'polite';
  const card = make('section', { className: 'card', ariaLabel: 'Butiki' },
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
  // What happens in here is not the page's business: none of its shortcuts, focus traps or "click outside to close" may react.
  for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click', 'keydown', 'keyup', 'focusin']) host.addEventListener(type, (event) => event.stopPropagation());

  const dialogs = document.getElementsByTagName('dialog');

  return {
    host,
    root,
    canvas,

    /** Puts the layer over everything. While a dialog is open only what is inside it can be clicked, so the layer goes inside. */
    stay() {
      const home = [...dialogs].filter((dialog) => dialog.matches(':modal')).at(-1) ?? document.documentElement;
      if (host.parentNode === home) return;
      home.append(host);
      host.showPopover();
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
      count.textContent = state.count;
      eat.textContent = state.eat;
      eat.hidden = !state.eat;
      copy.hidden = !state.copy;
      again.hidden = !state.again;
      still.hidden = !state.still;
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

    /** Keyboard users stay where they were when a button under them goes away. */
    focus() {
      card.querySelector<HTMLButtonElement>('button:not([hidden])')!.focus();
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
