export interface Point {
    x: number;
    y: number;
}

/** A point with a direction, in radians. */
export interface Placed extends Point {
    angle: number;
}

export interface Box extends Point {
    width: number;
    height: number;
}

/** From the least to the most a number can be. */
export interface Limits {
    least: number;
    most: number;
}
