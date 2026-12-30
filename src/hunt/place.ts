/* UTILS */
import { clamp, distance } from '../maths.ts';

/* TYPES */
import type { Bug, Copy, Mark, Place, Point } from '../types/index.ts';

/** Smaller things can't be seen. */
const SMALLEST = 3;

/** The room that something in the window should have above and below. */
const ROOM = { ABOVE: 40, BELOW: 20 } as const;

/** Where a moth lands: just after a small thing, on the edge of a big one. */
const LANDING = { AFTER: 20, INSIDE: 40, MARGIN: 30, TOP: 70, BIG: { WIDTH: 220, HEIGHT: 90 } };

/** How easy a copy is to see. */
const EASE = { HIDDEN: 0, ASIDE: 1, SCROLL: 2, IN_VIEW: 3 } as const;

/** How far moths stay apart, and how far one may be pushed aside for that. */
const APART = { WISHED: 170, LEAST: 50, PUSHES: 11 } as const;

/** 0, then 50 to the right, 50 to the left, 100 to the right, and so on. */
const PUSHES = [...Array(APART.PUSHES).keys()].map(
    (index) => Math.ceil(index / 2) * (index % 2 ? 1 : -1) * APART.LEAST,
);

/** How far the card is from the sides of the window, and at least from what it talks about. */
const CARD = { MARGIN: 24, GAP: 20 } as const;

const CORNERS = [
    { is_left: false, is_top: false },
    { is_left: true, is_top: false },
    { is_left: false, is_top: true },
    { is_left: true, is_top: true },
];

let range: Range | undefined;

/** The box around the text in an element. Measured each time, because a page can write new text. */
function textBox(element: Element) {
    range ??= document.createRange();
    range.selectNodeContents(element);
    return range.getBoundingClientRect();
}

/** Where the mark is in the window, or null when there is nothing to see, or it is the whole page. */
export function boxOf({ element, is_text }: Mark): DOMRect | null {
    if (element === document.documentElement) {
        return null;
    }
    const box = is_text ? textBox(element) : element.getBoundingClientRect();
    return box.width > SMALLEST && box.height > SMALLEST ? box : null;
}

/** Whether all of it is in the window, with some room above and below. */
export function inWindow(box: DOMRect, above: number = ROOM.ABOVE, below: number = ROOM.BELOW) {
    const is_in_height = box.top > above && box.bottom < innerHeight - below;
    return is_in_height && box.left >= 0 && box.right <= innerWidth;
}

/** Where a moth lands, on the page. */
export function spot(mark: Mark, push: number): Point {
    const box = boxOf(mark);
    const inside = (x: number) =>
        scrollX + clamp(x + push, LANDING.MARGIN, innerWidth - LANDING.MARGIN);
    // Some bugs are nowhere to be seen, such as a page with no language: those moths wait at the top.
    if (!box) {
        return { x: inside(innerWidth / 2), y: scrollY + LANDING.TOP };
    }
    const is_big = box.width > LANDING.BIG.WIDTH && box.height > LANDING.BIG.HEIGHT;
    const side = is_big ? box.right - LANDING.INSIDE : box.right + LANDING.AFTER;
    return { x: inside(side), y: scrollY + box.top + box.height / 2 };
}

/** How easy it is to see: best is in the window with nothing over it. */
function easeOf(element: Element): number {
    const box = boxOf({ element, is_text: false });
    if (!box) {
        return EASE.HIDDEN;
    }
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    if (inWindow(box) && element.contains(document.elementFromPoint(x, y))) {
        return EASE.IN_VIEW;
    }
    return box.right > 0 && box.left < innerWidth ? EASE.SCROLL : EASE.ASIDE;
}

/**
 * The copy that is easiest to see, and not next to another moth. Undefined when the page has
 * taken them all away.
 */
function choose(bug: Bug, taken: Point[]): Copy | undefined {
    const copies = bug.copies
        .filter(({ element }) => element.isConnected)
        .map((copy) => ({ copy, ease: easeOf(copy.element) }));
    const best = Math.max(...copies.map(({ ease }) => ease));
    const roomFor = ({ element }: Copy) => {
        const landing = spot({ element, is_text: false }, 0);
        return Math.min(...taken.map((other) => distance(other, landing)));
    };
    const easy = copies
        .filter(({ ease }) => ease === best)
        .map(({ copy }) => ({ copy, room: roomFor(copy) }));
    const [roomiest] = [...easy].sort((one, other) => other.room - one.room);
    return (easy.find(({ room }) => room > APART.WISHED) ?? roomiest)?.copy;
}

/** Finds each bug a place of its own. A bug whose elements have all left the page gets none. */
export function place(bugs: Bug[]): Place[] {
    const taken: Point[] = [];
    const places = new Map<Bug, Place>();
    const rarest_first = [...bugs].sort((one, other) => one.copies.length - other.copies.length);
    for (const bug of rarest_first) {
        const copy = choose(bug, taken);
        if (!copy) {
            continue;
        }
        const mark = { element: copy.element, is_text: bug.rule === 'color-contrast' };
        const isFree = (push: number) =>
            taken.every((other) => distance(other, spot(mark, push)) >= APART.LEAST);
        const push = PUSHES.find(isFree) ?? 0;
        taken.push(spot(mark, push));
        places.set(bug, { bug, copy, mark, push });
    }
    return bugs.flatMap((bug) => places.get(bug) ?? []);
}

/** The first corner where a card of this size does not lie on the box. */
export function corner(box: DOMRect, card: DOMRect) {
    const { MARGIN, GAP } = CARD;
    const isClear = ({ is_left, is_top }: (typeof CORNERS)[number]) => {
        const x = is_left ? MARGIN : innerWidth - MARGIN - card.width;
        const y = is_top ? MARGIN : innerHeight - MARGIN - card.height;
        const is_beside = box.right < x - GAP || box.left > x + card.width + GAP;
        return is_beside || box.bottom < y - GAP || box.top > y + card.height + GAP;
    };
    const [first] = CORNERS;
    return CORNERS.find(isClear) ?? first;
}
