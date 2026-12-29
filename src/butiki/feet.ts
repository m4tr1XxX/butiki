/* UTILS */
import { distance, lerp, smooth, toward, wrap } from '../maths.ts';
import { FOOT, SPINE } from './constants.ts';

/* TYPES */
import type { Foot, Mesh, Placed } from '../types/index.ts';
import type { Body } from './body.ts';

/** Units for each pixel of the picture. */
export function unitsIn(mesh: Mesh) {
    return (SPINE.GAP * (SPINE.NODES - 1)) / (mesh.bottom - mesh.top);
}

/** The four feet as they are in the picture: front left, front right, back left, back right. */
export function createFeet(mesh: Mesh): Foot[] {
    const unit = unitsIn(mesh);
    const lengthOf = (from: number[], to: number[]) =>
        Math.hypot(to[0] - from[0], to[1] - from[1]) * unit;
    return mesh.joints.map(([hip, knee, foot], index) => ({
        x: 0,
        y: 0,
        angle: 0,
        is_front: index < FOOT.FRONT,
        pair: index === 0 || index === mesh.joints.length - 1 ? 0 : 1,
        node: ((hip[1] - mesh.top) * unit) / SPINE.GAP,
        hip: (hip[0] - mesh.middle) * unit,
        upper: lengthOf(hip, knee),
        lower: lengthOf(knee, foot),
        out: (foot[0] - mesh.middle) * unit,
        ahead: (hip[1] - foot[1]) * unit,
        step: 1,
        lift: 0,
        pace: 0,
        from: { x: 0, y: 0, angle: 0 },
    }));
}

/** Brings a foot that is in the air nearer to where it will stand. */
function swing(foot: Foot, rest: Placed, body: Body, seconds: number) {
    foot.step = Math.min(1, foot.step + seconds / foot.pace);
    const way = smooth(foot.step);
    const lead = toward(
        body.heading(),
        Math.min(body.speed * FOOT.LEAD.SECONDS, FOOT.LEAD.MOST * body.scale),
    );
    foot.x = lerp(foot.from.x, rest.x + lead.x, way);
    foot.y = lerp(foot.from.y, rest.y + lead.y, way);
    foot.angle = foot.from.angle + wrap(rest.angle - foot.from.angle) * way;
    foot.lift = Math.sin(foot.step * Math.PI);
}

/** Whether the body has moved on so far that a standing foot must follow. */
function mustStep(foot: Foot, rest: Placed, { feet, scale, speed }: Body) {
    const off = distance(foot, rest);
    if (off > FOOT.TOO_FAR * scale) {
        return true;
    }
    const far = speed > FOOT.WALKING_SPEED ? FOOT.FAR.WALKING : FOOT.FAR.STANDING;
    const is_twisted = Math.abs(wrap(rest.angle - foot.angle)) > FOOT.TWISTED;
    const can_step = feet.every((other) => other.pair === foot.pair || other.step === 1);
    return (off > far * scale || is_twisted) && can_step;
}

/** Each foot holds the page until the body has moved on. Then it steps, together with the one across. */
export function walk(body: Body, seconds: number) {
    for (const foot of body.feet) {
        const rest = body.on(foot.node, foot.out, foot.ahead);
        if (foot.step < 1) {
            swing(foot, rest, body, seconds);
            continue;
        }
        foot.lift = 0;
        if (mustStep(foot, rest, body)) {
            foot.from = { x: foot.x, y: foot.y, angle: foot.angle };
            foot.step = 0;
            foot.pace = body.speed > FOOT.RUNNING_SPEED ? FOOT.PACE.RUNNING : FOOT.PACE.WALKING;
        }
    }
}
