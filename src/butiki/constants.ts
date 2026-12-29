// Lengths are in units: one is a pixel in a window 1150 wide. Times are in seconds, angles in radians.
// A node is a place on the spine, counted from the nose.

/** The spine is a chain of nodes from the nose to the tip of the tail, all as far apart. */
export const SPINE = {
    NODES: 34,
    GAP: 7,
    /** This node leads, and the rest of the spine follows it. */
    NECK: 6,
    /** The middle of the body. */
    MIDDLE: 12,
    /** Where the tail begins, and where it comes off. */
    TAIL: 19,
} as const;

/** How far one joint can bend. */
export const BEND = { TRUNK: 0.19, TAIL: 0.27 } as const;

/** Nodes before END turn all the way with the head, the rest of the neck this part of it. */
export const HEAD = { END: 4, NECK_SHARE: 0.5 } as const;

/** A walking gecko swings from side to side. */
export const SWING = { ANGLE: 0.3, FULL_AT_SPEED: 220, STRIDE: 24 } as const;

/** The tail is never quite still. Its tip quivers just before the butiki bites. */
export const WAG = {
    CALM: { SPEED: 1.7, SIZE: 13 },
    QUIVER: { SPEED: 26, SIZE: 90 },
    QUIVER_AFTER: 25,
    WAVE: 0.42,
    NODES: 15,
} as const;

/** A tail that came off grows again. */
export const NEW_TAIL = { SECONDS: 7, NODES: 14, STUMP: 2, TIP: 4 } as const;

/** A swallowed moth goes down the body as a lump. */
export const LUMP = { SPEED: 11, LAST: 16, SIZE: 0.3, SPREAD: 3.2 } as const;

export const BREATH = { AFTER: 7, BEFORE: 17, SPEED: 2.6, SIZE: 0.022 } as const;

/** When a foot lets go of the page, and how it gets to its next place. */
export const FOOT = {
    /** The first two are the front feet. */
    FRONT: 2,
    /** It steps when it is this far from its place, whatever the others do. */
    TOO_FAR: 30,
    /** It steps when it is this far from its place and the other pair stands. */
    FAR: { WALKING: 13, STANDING: 9 },
    WALKING_SPEED: 30,
    TWISTED: 0.6,
    /** A step lands ahead of its place, because the body goes on. */
    LEAD: { SECONDS: 0.045, MOST: 15 },
    RUNNING_SPEED: 200,
    PACE: { RUNNING: 0.07, WALKING: 0.15 },
} as const;

/** How straight a leg can be, and how much its picture may stretch. */
export const LEG = {
    STRAIGHT: 0.97,
    STRETCH: { LEAST: 1.06, MOST: 1.28 },
    LONGEST: 0.99,
    /** A lifted foot is seen from the front, so it looks shorter. */
    LIFTED: 0.22,
} as const;

export const SPEED = { RUN: 430, STALK: 105, BACK: 170, TURN: 4.5, TURN_RUNNING: 7.5 } as const;

/** A gecko runs in short bursts. */
export const BURST = {
    RUN: { least: 0.35, most: 0.8 },
    REST: { least: 0.08, most: 0.3 },
    REST_HUNTING: { least: 0.07, most: 0.16 },
} as const;

/** How it changes its speed and its look, and how far it turns before it does something else. */
export const MOTION = {
    START: 14,
    STOP: 20,
    LOOK: 7,
    LOOK_MOST: 0.6,
    TURN_AT: 0.6,
    SLOWEST: 0.12,
    STRAIGHT: 0.05,
} as const;

/** From the neck to the mouth. */
export const REACH = SPINE.NECK * SPINE.GAP;

export const BITE = {
    /** It stops this far from the moth, and backs off when it stands on it. */
    KEEP: 24,
    TOO_NEAR: 6,
    /** The last stretch is slow. */
    STALK: 95,
    AIM_ANGLE: 0.3,
    AIM_SECONDS: 0.42,
    LUNGE_SECONDS: 0.11,
    HOLD_SECONDS: 0.85,
    /** In the last part of holding on, the moth goes down. */
    SWALLOW_SECONDS: 0.4,
    SWALLOW_SPEED: 5,
    /** The node it goes down to before it is gone. */
    THROAT: 2,
    SMALLEST: 0.2,
    SHAKE: { SPEED: 34, ANGLE: 0.26 },
    REST_SECONDS: 1.1,
} as const;

/** How near is near enough, and how far it lets something go before it follows. */
export const NEAR = {
    PREY: { slack: 4 },
    RUN: { keep: 10, slack: 4 },
    CURSOR: { keep: 100, slack: 60 },
    MOTH: { keep: 125, slack: 60 },
    EDGE: { keep: 12, slack: 20 },
} as const;

/** It follows the cursor until this long after it last moved. */
export const CURSOR_SECONDS = 5;

/** Its resting place at the side of the window. */
export const EDGE = {
    SIDE: 44,
    HEIGHT: 0.2,
    /** It comes to the edge this much lower, and climbs from there. */
    BELOW: 230,
    CLIMB_WITHIN: 15,
    CLIMB_UNTIL: 60,
} as const;

/** A butiki that is grabbed drops its tail and runs. */
export const GRAB = {
    BODY: 24,
    TAIL: 14,
    RUN: 330,
    ANGLE: { least: -0.6, most: 0.6 },
    SECONDS: 1.1,
    MARGIN: { X: 60, Y: 80 },
} as const;

/** How far outside the window it waits, and where it comes in from. */
export const OUTSIDE = { WAIT: 170, ENTER: 60 } as const;

/** A bigger window gets a bigger butiki. */
export const SCALE = { WINDOW: 1150, LEAST: 0.8, MOST: 1.35 } as const;

/** A gecko has no eyelids to blink with, so now and then it licks its eye. */
export const LICK = {
    EVERY_SECONDS: 5,
    EYE_SECONDS: 1.1,
    LIPS_SECONDS: 0.9,
    LEFT_CHANCE: 0.5,
} as const;
