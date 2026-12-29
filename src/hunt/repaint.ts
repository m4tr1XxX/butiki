import type { Bug } from '../types.ts';
import { readable } from './colour.ts';
import type { Scanner } from './scan.ts';

/** A page can fade its colours, and half way there a text has neither the old one nor the new. */
const faded = (els: Element[]) =>
  Promise.allSettled(els.flatMap((el) => el.getAnimations({ subtree: true })).filter((animation) => 'transitionProperty' in animation).map((fade) => fade.finished));

/** Shows faint text in a colour that works, on this screen only. It is the one thing Butiki ever changes on a page. */
export function createRepaint(scanner: Scanner) {
  const before = new Map<HTMLElement, { value: string; priority: string; ours: string }>();

  return {
    /** Repaints the text, measures it again, and says how it went. Null when nothing was repainted. */
    async repaint({ copies }: Bug): Promise<string | null> {
      const colour = readable(copies[0].measured);
      // An editor could save our colour with the text someone writes in it.
      const els = copies.map(({ el }) => el as HTMLElement).filter((el) => el.isConnected && !el.isContentEditable);
      if (!colour || !els.length) return null;
      for (const el of els) {
        const { value, priority } = before.get(el) ?? { value: el.style.getPropertyValue('color'), priority: el.style.getPropertyPriority('color') };
        el.style.setProperty('color', colour, 'important');
        before.set(el, { value, priority, ours: el.style.getPropertyValue('color') });
      }
      await faded(els);
      try {
        const left = await scanner.faint(els);
        return `Changed on your screen only. Checked again: ${left ? `${left} of ${els.length} still too faint` : 'easy to read now'}.`;
      } catch {
        return 'Changed on your screen only. It could not be checked again.';
      }
    },

    /** Gives every element its own colour back, unless the page has given it another one meanwhile. */
    restore() {
      for (const [el, { value, priority, ours }] of before) {
        if (el.style.getPropertyValue('color') !== ours) continue;
        el.style.setProperty('color', value, priority); // an empty value removes it
        if (!el.getAttribute('style')) el.removeAttribute('style');
      }
      const done = faded([...before.keys()]);
      before.clear();
      return done;
    },
  };
}
