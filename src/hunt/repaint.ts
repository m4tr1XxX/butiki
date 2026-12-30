/* UTILS */
import { readable } from './colour.ts';

/* TYPES */
import type { Repainter, Scanner } from '../types/index.ts';

/** The colour an element had by itself, and the one we gave it. */
interface Painted {
    value: string;
    priority: string;
    ours: string;
}

/** A page can fade its colours, and half way there a text has neither the old one nor the new. */
function faded(elements: Element[]) {
    return Promise.allSettled(
        elements
            .flatMap((element) => element.getAnimations({ subtree: true }))
            .filter((animation) => 'transitionProperty' in animation)
            .map((fade) => fade.finished),
    );
}

/** Gives an element this colour, and returns it with the one it had by itself. */
function paint({ style }: HTMLElement, color: string, before?: Painted): Painted {
    const { value, priority } = before ?? {
        value: style.getPropertyValue('color'),
        priority: style.getPropertyPriority('color'),
    };
    style.setProperty('color', color, 'important');
    return { value, priority, ours: style.getPropertyValue('color') };
}

/**
 * Shows faint text in a colour that works, on this screen only. It is the one thing Butiki
 * ever changes on a page.
 */
export function createRepainter(scanner: Scanner): Repainter {
    const before = new Map<HTMLElement, Painted>();

    return {
        async repaint({ copies }) {
            const [{ measured }] = copies;
            const color = readable(measured);
            // An editor could save our colour with the text someone writes in it.
            const elements = copies
                .map(({ element }) => element as HTMLElement)
                .filter((element) => element.isConnected && !element.isContentEditable);
            if (!color || !elements.length) {
                return null;
            }
            for (const element of elements) {
                before.set(element, paint(element, color, before.get(element)));
            }
            await faded(elements);
            try {
                const left = await scanner.faint(elements);
                const result = left
                    ? `${left} of ${elements.length} still too faint`
                    : 'easy to read now';
                return `Changed on your screen only. Checked again: ${result}.`;
            } catch (error) {
                console.error('Butiki could not check its new colour.', error);
                return 'Changed on your screen only. It could not be checked again.';
            }
        },

        restore() {
            for (const [element, { value, priority, ours }] of before) {
                if (element.style.getPropertyValue('color') !== ours) {
                    continue;
                }
                // An empty value removes it.
                element.style.setProperty('color', value, priority);
                if (!element.getAttribute('style')) {
                    element.removeAttribute('style');
                }
            }
            const done = faded([...before.keys()]);
            before.clear();
            return done;
        },
    };
}
