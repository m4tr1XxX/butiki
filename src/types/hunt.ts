/* TYPES */
import type axe from 'axe-core';
import type { Bug } from './bug.ts';
import type { Mesh } from './mesh.ts';

export interface Assets {
    mesh: Mesh;
    gecko: Uint8Array<ArrayBuffer>;
    wings: Uint8Array<ArrayBuffer>;
    trunk: Uint8Array<ArrayBuffer>;
}

export interface Options {
    assets: Assets;
    axe: typeof axe;
    /**
     * Start with the focus in the card, because someone clicked the icon.
     * The demo page starts by itself, and must not take it.
     */
    should_focus: boolean;
}

export interface Hunt {
    /** Takes the butiki away and leaves the page as it was. Returns false if it was already gone. */
    close(): boolean;
}

/** How far the hunt is. */
export interface Progress {
    eaten: number;
    /** Moths on the page now, and how many of them were let out together. */
    moths: number;
    let_out: number;
    /** Bugs whose moths have not been let out yet. */
    waiting: number;
    /** Places that only a person can judge. */
    to_judge: number;
}

/** Reads the page with axe-core. */
export interface Scanner {
    /** Every clear failure on the page, and how many places axe-core leaves for a person to judge. */
    page(): Promise<{ bugs: Bug[]; to_judge: number }>;
    /** How many of these elements still have faint text. Fails when axe-core can't tell. */
    faint(elements: Element[]): Promise<number>;
}

/** Shows faint text in a colour that works, on this screen only. */
export interface Repainter {
    /** Repaints the text, measures it again, and says how it went. Null when nothing was repainted. */
    repaint(bug: Bug): Promise<string | null>;
    /** Gives every element its own colour back, unless the page has given it another one meanwhile. */
    restore(): Promise<unknown>;
}
