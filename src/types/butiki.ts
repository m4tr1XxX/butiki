/* TYPES */
import type { Placed, Point } from './geometry.ts';

export interface Foot extends Placed {
    is_front: boolean;
    /** Feet step in diagonal pairs. */
    pair: number;
    /** Where the hip is: which node, and how far to the right of it. */
    node: number;
    hip: number;
    /** The lengths of the leg's two bones. */
    upper: number;
    lower: number;
    /** Where the foot stands in the picture: to the right of the hip's node, and ahead of it. */
    out: number;
    ahead: number;
    /** How far through a step, from 0 to 1. At 1 it is planted. */
    step: number;
    lift: number;
    pace: number;
    from: Placed;
}

/** A bone as it is now: where it starts, which way it points, how much it is stretched. */
export interface Bone extends Placed {
    stretch: number;
}

/** How a point of the net hangs on a bone, or on the spine when `bone` is -1. */
export interface Hold {
    bone: number;
    share: number;
    along: number;
    off: number;
}

/** A point of the net: beside which node, how far to the right of it, and what holds it. */
export interface Knot {
    node: number;
    right: number;
    holds: Hold[];
}

/** Somewhere it wants to be: how near is near enough, and how far it lets it go before it follows. */
export interface Goal extends Point {
    keep: number;
    slack: number;
    /** Which way to lie there. */
    face?: number;
}

/** The way to its goal: how far it is, and how far it has to turn. */
export interface Way {
    goal: Goal;
    far: number;
    turn: number;
}

/** What to draw: the whole spine, or only the part from node `first`, which is a tail that came off. */
export interface Shape {
    nodes: Placed[];
    first: number;
    has_shadow: boolean;
}

/** The square on the canvas that the net is drawn in. */
export interface Frame {
    left: number;
    top: number;
    size: number;
    ratio: number;
}

/** A place on the spine, and one unit to the right of it. */
export interface Row {
    node: number;
    spine: Point;
    across: Point;
}
