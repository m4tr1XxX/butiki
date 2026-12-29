/* UTILS */
import { clamp, lerp, random, smooth } from '../maths.ts';
import { spot } from './place.ts';

/* TYPES */
import type { Clock, Moth, MothPictures, Place, Point } from '../types/index.ts';

/** Where it waits before it is let out. */
const OUTSIDE = -99;
const SIZE = { NORMAL: 56, POINTED_AT: 1.2 } as const;
const SEED = { least: 0, most: 9 };
const TURN = { least: -0.6, most: 0.6 };

/** It comes in circles from the middle of the window, and they get smaller. */
const FLIGHT = {
    SECONDS: 2.4,
    EACH_LATER: 0.28,
    ROUND: 150,
    SMALLER: 0.4,
    SPEED: 5,
    CENTER: 0.35,
    HEIGHT: { SPEED: 1.3, SIZE: 0.6 },
} as const;

/** A moth that sits is almost still. */
const SITTING = { X: { SPEED: 0.9, SIZE: 2 }, Y: { SPEED: 0.7, SIZE: 1.6 } } as const;

/** How wide its wings are open at least, how much more they open, and how fast they beat. */
const WINGS = {
    SITTING: { LEAST: 0.88, MORE: 0.12, SPEED: 3 },
    FLYING: { LEAST: 0.3, MORE: 0.7, SPEED: 26 },
    CAUGHT: { LEAST: 0.6, MORE: 0.2, SPEED: 60 },
    HUNTED: { LEAST: 0.7, MORE: 0.3, SPEED: 34 },
} as const;

/** The higher it is, the further its shadow. */
const SHADOW = { COLOR: 'rgba(0, 0, 0, .5)', BLUR: 9, RIGHT: 3, FLYING: 20, SITTING: 6 } as const;

/** A moth for this place. The first in the order flies first. */
export function createMoth(place: Place, order: number, button: HTMLButtonElement): Moth {
    return {
        ...place,
        x: OUTSIDE,
        y: OUTSIDE,
        state: 'flying',
        age: -order * FLIGHT.EACH_LATER,
        seed: random(SEED),
        turn: random(TURN),
        button,
        grip: { turn: 0, size: 1 },
    };
}

function flyTo(moth: Moth, land: Point, is_still: boolean) {
    const way = is_still ? 1 : clamp(moth.age / FLIGHT.SECONDS, 0, 1);
    const near = smooth(way);
    const round = FLIGHT.ROUND * (1 - way * FLIGHT.SMALLER);
    const angle = moth.seed + moth.age * FLIGHT.SPEED;
    const { SPEED, SIZE: height } = FLIGHT.HEIGHT;
    const x = scrollX + innerWidth / 2 + Math.cos(angle) * round;
    const y = scrollY + innerHeight * FLIGHT.CENTER + Math.sin(angle * SPEED) * round * height;
    moth.x = lerp(x, land.x, near);
    moth.y = lerp(y, land.y, near);
    if (way === 1) {
        moth.state = 'sitting';
    }
}

/** One step of flying in, or of sitting almost still. A caught one is moved by the butiki. */
export function moveMoth(moth: Moth, { seconds, time, is_still }: Clock) {
    const land = spot(moth.mark, moth.push);
    moth.age += seconds;
    if (moth.state === 'flying') {
        flyTo(moth, land, is_still);
    }
    if (moth.state === 'sitting') {
        const { X, Y } = SITTING;
        moth.x = land.x + Math.sin(time * X.SPEED + moth.seed) * X.SIZE;
        moth.y = land.y + Math.cos(time * Y.SPEED + moth.seed) * Y.SIZE;
    }
    moth.button.style.transform = `translate(${moth.x - scrollX}px, ${moth.y - scrollY}px)`;
}

/** How wide its wings are open, from 0 to 1. */
function openWings({ state, seed }: Moth, { time, is_still }: Clock, is_hunted: boolean) {
    const { SITTING: calm, FLYING, CAUGHT, HUNTED } = WINGS;
    if (is_still) {
        return 1;
    }
    if (state === 'flying') {
        return FLYING.LEAST + FLYING.MORE * Math.abs(Math.sin(time * FLYING.SPEED + seed));
    }
    if (state === 'caught') {
        return CAUGHT.LEAST + CAUGHT.MORE * Math.sin(time * CAUGHT.SPEED);
    }
    if (is_hunted) {
        return HUNTED.LEAST + HUNTED.MORE * Math.sin(time * HUNTED.SPEED);
    }
    return calm.LEAST + calm.MORE * Math.sin(time * calm.SPEED + seed);
}

function sizeOf({ state, grip, button }: Moth) {
    if (state === 'caught') {
        return SIZE.NORMAL * grip.size;
    }
    return SIZE.NORMAL * (button.matches(':hover, :focus-visible') ? SIZE.POINTED_AT : 1);
}

/** Draws a moth where it is now, with its shadow. */
export function drawMoth(
    ctx: CanvasRenderingContext2D,
    moth: Moth,
    { wings, trunk }: MothPictures,
    clock: Clock & { is_hunted: boolean },
) {
    const is_flying = moth.state === 'flying';
    if (is_flying && moth.age < 0) {
        return;
    }
    const size = sizeOf(moth);
    const width = size * openWings(moth, clock, clock.is_hunted);
    ctx.save();
    ctx.translate(moth.x, moth.y);
    ctx.rotate(moth.turn + moth.grip.turn);
    ctx.shadowColor = SHADOW.COLOR;
    ctx.shadowBlur = SHADOW.BLUR;
    ctx.shadowOffsetX = SHADOW.RIGHT;
    ctx.shadowOffsetY = is_flying ? SHADOW.FLYING : SHADOW.SITTING;
    ctx.drawImage(wings, -width / 2, -size / 2, width, size);
    ctx.shadowColor = 'transparent';
    ctx.drawImage(trunk, -size / 2, -size / 2, size, size);
    ctx.restore();
}
