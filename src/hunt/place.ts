import { clamp, distance } from '../maths.ts';
import type { Bug, Copy, Point } from '../types.ts';

/** What the moth sits beside: an element, or only the words in it. A line of text can be much shorter than the box it is in. */
export type Mark = { el: Element; words: boolean };
export type Place = { bug: Bug; copy: Copy; mark: Mark; push: number };

let range: Range | undefined;

/** Where the mark is in the window, or null when there is nothing to see, or it is the whole page. */
export function boxOf({ el, words }: Mark): DOMRect | null {
  if (el === document.documentElement) return null;
  if (words) (range ??= document.createRange()).selectNodeContents(el); // each time, because a page can write new ones
  const box = (words ? range! : el).getBoundingClientRect();
  return box.width > 3 && box.height > 3 ? box : null;
}

/** Whether all of it is in the window, with some room above and below. */
export const inWindow = (box: DOMRect, above = 40, below = 20) =>
  box.top > above && box.bottom < innerHeight - below && box.left >= 0 && box.right <= innerWidth;

/** Where a moth lands, on the page: just after a small thing, on the edge of a big one. */
export function spot(mark: Mark, push: number): Point {
  const box = boxOf(mark);
  // Some bugs are nowhere to be seen, such as a page with no language: those moths wait at the top.
  if (!box) return { x: scrollX + clamp(innerWidth / 2 + push, 30, innerWidth - 30), y: scrollY + 70 };
  const big = box.width > 220 && box.height > 90;
  return { x: scrollX + clamp((big ? box.right - 40 : box.right + 20) + push, 30, innerWidth - 30), y: scrollY + box.top + box.height / 2 };
}

/** How easy it is to see: 3 in the window with nothing over it, 2 further down or up, 1 off to the side, 0 hidden. */
function ease(el: Element) {
  const box = boxOf({ el, words: false });
  if (!box) return 0;
  if (inWindow(box) && el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))) return 3;
  return box.right > 0 && box.left < innerWidth ? 2 : 1;
}

/** The copy that is easiest to see, and not next to another moth. Undefined when the page has taken them all away. */
function choose(bug: Bug, taken: Point[]): Copy | undefined {
  const copies = bug.copies.filter(({ el }) => el.isConnected).map((copy) => ({ copy, ease: ease(copy.el) }));
  const best = Math.max(...copies.map((one) => one.ease));
  const room = (copy: Copy) => Math.min(...taken.map((other) => distance(other, spot({ el: copy.el, words: false }, 0))));
  const good = copies.filter((one) => one.ease === best).map(({ copy }) => ({ copy, room: room(copy) }));
  return (good.find((one) => one.room > 170) ?? good.sort((a, b) => b.room - a.room)[0])?.copy;
}

const PUSHES = [0, 50, -50, 100, -100, 150, -150, 200, -200, 250, -250];

/** Finds each bug a place of its own. A bug whose elements have all left the page gets none. */
export function place(bugs: Bug[]): Place[] {
  const taken: Point[] = [];
  const places = new Map<Bug, Place>();
  for (const bug of [...bugs].sort((a, b) => a.copies.length - b.copies.length)) {
    const copy = choose(bug, taken);
    if (!copy) continue;
    const mark = { el: copy.el, words: bug.rule === 'color-contrast' };
    const push = PUSHES.find((by) => taken.every((other) => distance(other, spot(mark, by)) >= 50)) ?? 0;
    taken.push(spot(mark, push));
    places.set(bug, { bug, copy, mark, push });
  }
  return bugs.flatMap((bug) => places.get(bug) ?? []);
}

const CORNERS = [{ left: false, top: false }, { left: true, top: false }, { left: false, top: true }, { left: true, top: true }];

/** The first corner where a card of this size does not lie on the box. */
export function corner(box: DOMRect, card: DOMRect) {
  return CORNERS.find(({ left, top }) => {
    const x = left ? 24 : innerWidth - 24 - card.width;
    const y = top ? 24 : innerHeight - 24 - card.height;
    return box.right < x - 20 || box.left > x + card.width + 20 || box.bottom < y - 20 || box.top > y + card.height + 20;
  }) ?? CORNERS[0];
}
