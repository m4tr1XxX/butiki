/* TYPES */
import type { Bug, Copy } from './bug.ts';
import type { Point } from './geometry.ts';

/**
 * What the moth sits beside: an element, or only the text in it. A line of text can be much
 * shorter than the box it is in.
 */
export interface Mark {
    element: Element;
    is_text: boolean;
}

/** Where a moth sits: on which copy of a bug, and how far to the side to make room for others. */
export interface Place {
    bug: Bug;
    copy: Copy;
    mark: Mark;
    push: number;
}

export interface Moth extends Place, Point {
    state: 'flying' | 'sitting' | 'caught';
    /** Seconds since it was let out. Below zero it still waits its turn. */
    age: number;
    /** Makes no two of them move alike. */
    seed: number;
    turn: number;
    button: HTMLButtonElement;
    /** While it is caught: how far the mouth has turned it, and how much of it is left. */
    grip: { turn: number; size: number };
}

/** The time on the stage. Nothing moves by itself while it is still. */
export interface Clock {
    seconds: number;
    time: number;
    is_still: boolean;
}

/** The two pictures a moth is made of, so that its wings can beat. */
export interface MothPictures {
    wings: ImageBitmap;
    trunk: ImageBitmap;
}
