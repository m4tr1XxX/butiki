/* CONSTANTS */
import { EDGE, GRAB, NEAR, SPINE } from './constants.ts';

/* UTILS */
import { angleBetween, clamp, distance, random, RIGHT_ANGLE, toward } from '../maths.ts';

/* TYPES */
import type { Box, Goal, Point } from '../types/index.ts';
import type { Body } from './body.ts';

/** The moth in view that is nearest to it, if there is one. */
export function nearest(moths: Point[], from: Point, view: Box): Point | undefined {
    const [near] = moths
        .filter(({ y }) => y > view.y && y < view.y + view.height)
        .sort((one, other) => distance(one, from) - distance(other, from));
    return near;
}

/** Near something, but not on it: someone may be reading there. */
export function beside(
    { x, y }: Point,
    { keep, slack }: Pick<Goal, 'keep' | 'slack'>,
    scale: number,
): Goal {
    return { x, y, keep: keep * scale, slack: slack * scale };
}

/** The nearest side of the window. */
export function edgeX(x: number, view: Box, scale: number) {
    return x < view.x + view.width / 2
        ? view.x + EDGE.SIDE * scale
        : view.x + view.width - EDGE.SIDE * scale;
}

/**
 * Lying along the edge of the window. It comes to the edge lower down and climbs from there,
 * so its body is behind it and not across the page.
 */
export function onEdge(x: number, view: Box, scale: number, is_climbing: boolean): Goal {
    const y = view.y + view.height * EDGE.HEIGHT + (is_climbing ? 0 : EDGE.BELOW * scale);
    return beside({ x, y }, NEAR.EDGE, scale);
}

/** Straight down or straight up, whichever it is nearer to already. */
export function upright(angle: number) {
    return Math.sin(angle) > 0 ? RIGHT_ANGLE : -RIGHT_ANGLE;
}

/** Whether a hand at this place is on the butiki. */
export function isTouching(hand: Point, { nodes, scale }: Body) {
    return nodes.some((node, index) => {
        const width = index > SPINE.TAIL ? GRAB.TAIL : GRAB.BODY;
        return distance(node, hand) < width * scale;
    });
}

/** Somewhere away from the hand, but inside the window. */
export function awayFrom(hand: Point, body: Body, view: Box): Point {
    const step = toward(angleBetween(hand, body) + random(GRAB.ANGLE), GRAB.RUN * body.scale);
    const { X, Y } = GRAB.MARGIN;
    return {
        x: clamp(body.x + step.x, view.x + X, view.x + view.width - X),
        y: clamp(body.y + step.y, view.y + Y, view.y + view.height - Y),
    };
}
