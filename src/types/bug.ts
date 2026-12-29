/** What axe-core measured on one element. Which parts there are depends on the rule. */
export interface Measured {
    text_color?: string;
    back_color?: string;
    contrast?: number;
    needed_contrast?: number;
    width?: number;
    height?: number;
    /** How see-through the element is with all it is in. Only there when it is not solid. */
    opacity?: number;
}

/** One element that has the bug. `where` is a selector that finds it. */
export interface Copy {
    element: Element;
    html: string;
    where: string;
    measured: Measured;
    summary: string;
}

/** One cause, with every element it was found on. */
export interface Bug {
    rule: string;
    impact: string;
    help: string;
    url: string;
    copies: Copy[];
}

/** A bug explained: what it is, why it matters, the code as it is, and the code mended. */
export interface Words {
    title: string;
    why: string;
    before: string;
    after: string;
}
