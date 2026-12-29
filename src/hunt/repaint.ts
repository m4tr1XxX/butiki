import type { Bug } from '../types.ts';
import { readable } from './colour.ts';
import type { Scanner } from './scan.ts';

/** Shows faint text in a colour that works, on this screen only. It is the one thing Butiki ever changes on a page. */
export function createRepaint(scanner: Scanner) {
  const before = new Map<HTMLElement, { value: string; priority: string }>();

  return {
    /** Repaints the text, measures it again, and says how it went. Null when no text colour can mend it. */
    async repaint({ copies }: Bug): Promise<string | null> {
      const colour = readable(copies[0].measured);
      if (!colour) return null;
      const els = copies.map(({ el }) => el as HTMLElement).filter((el) => el.isConnected);
      for (const el of els) {
        if (!before.has(el)) before.set(el, { value: el.style.getPropertyValue('color'), priority: el.style.getPropertyPriority('color') });
        el.style.setProperty('color', colour, 'important');
      }
      // A page can fade its colours, and half way there the new one would still be too faint.
      const fading = els.flatMap((el) => el.getAnimations()).filter((animation) => 'transitionProperty' in animation);
      await Promise.allSettled(fading.map((fade) => fade.finished));
      try {
        const left = await scanner.faint(els);
        return `Changed on your screen only. Checked again: ${left ? `${left} of ${els.length} still too faint` : 'easy to read now'}.`;
      } catch {
        return 'Changed on your screen only. It could not be checked again.';
      }
    },

    /** Gives every element its own colour back. */
    restore() {
      for (const [el, { value, priority }] of before) {
        el.style.setProperty('color', value, priority); // an empty value removes it
        if (!el.getAttribute('style')) el.removeAttribute('style');
      }
      before.clear();
    },
  };
}
