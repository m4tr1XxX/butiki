/* CONSTANTS */
import { LEG, SPINE } from './constants.ts';

/* UTILS */
import { angleBetween, clamp, distance, RIGHT_ANGLE, toward } from '../maths.ts';
import { unitsIn } from './feet.ts';

/* TYPES */
import type { Bone, Foot, Hold, Knot, Mesh, Placed, Point } from '../types/index.ts';
import type { Body } from './body.ts';

export const ON_SPINE: Hold[] = [{ bone: -1, share: 1, along: 0, off: 0 }];

/** Three bones for each leg: hip to knee, knee to foot, and the foot, which points up in the picture. */
function bonesOf(mesh: Mesh): Placed[] {
    return mesh.joints.flatMap((joints) => {
        const [hip, knee, foot] = joints.map(([x, y]) => ({ x, y }));
        return [
            { ...hip, angle: angleBetween(hip, knee) },
            { ...knee, angle: angleBetween(knee, foot) },
            { ...foot, angle: -RIGHT_ANGLE },
        ];
    });
}

/** Measures how each knot hangs on its bones in the picture, where the butiki stands straight. */
export function knotsOf(mesh: Mesh): Knot[] {
    const unit = unitsIn(mesh);
    const bones = bonesOf(mesh);
    const measure = ({ x, y }: Point, bone: number, share: number): Hold => {
        if (bone < 0) {
            const [spine] = ON_SPINE;
            return { ...spine, share };
        }
        const from = bones[bone];
        const way = toward(from.angle);
        return {
            bone,
            share,
            along: ((x - from.x) * way.x + (y - from.y) * way.y) * unit,
            off: ((y - from.y) * way.x - (x - from.x) * way.y) * unit,
        };
    };
    return mesh.points.map(([x, y, held]) => ({
        node: ((y - mesh.top) * unit) / SPINE.GAP,
        right: (x - mesh.middle) * unit,
        holds: held.map(([bone, share]) => measure({ x, y }, bone, share)),
    }));
}

/** There are two ways to bend a leg: a gecko's elbows point back, and its knees point ahead. */
function kneeOf(hip: Placed, foot: Foot, upper: number, open: number): Placed {
    const ahead = toward(hip.angle);
    const straight = angleBetween(hip, foot);
    const [knee] = [straight + open, straight - open]
        .map((angle) => {
            const step = toward(angle, upper);
            const front = step.x * ahead.x + step.y * ahead.y;
            return { x: hip.x + step.x, y: hip.y + step.y, angle, front };
        })
        .sort((one, other) => (foot.is_front ? one.front - other.front : other.front - one.front));
    return knee;
}

/** A leg from its hip to where its foot stands: where the knee goes, and how much the leg stretches. */
export function bendLeg(body: Body, foot: Foot): Bone[] {
    const { scale } = body;
    const hip = body.on(foot.node, foot.hip);
    const need = distance(hip, foot);
    const longest = (foot.upper + foot.lower) * scale * LEG.STRAIGHT;
    const stretch = clamp(need / longest, LEG.STRETCH.LEAST, LEG.STRETCH.MOST);
    const [upper, lower] = [foot.upper * scale * stretch, foot.lower * scale * stretch];
    const far = clamp(need, Math.abs(upper - lower) + 1, (upper + lower) * LEG.LONGEST);
    const cosine = (upper ** 2 + far ** 2 - lower ** 2) / (2 * upper * far);
    const knee = kneeOf(hip, foot, upper, Math.acos(clamp(cosine, -1, 1)));
    const end = toward(angleBetween(hip, foot), far);
    const stands = { x: hip.x + end.x, y: hip.y + end.y };
    return [
        { x: hip.x, y: hip.y, angle: knee.angle, stretch },
        { x: knee.x, y: knee.y, angle: angleBetween(knee, stands), stretch },
        { ...stands, angle: foot.angle, stretch: 1 - foot.lift * LEG.LIFTED },
    ];
}

/** Where a knot would be if only this bone held it. */
export function onBone(bone: Bone, hold: Hold, scale: number): Point {
    const way = toward(bone.angle);
    const [far, off] = [hold.along * scale * bone.stretch, hold.off * scale];
    return { x: bone.x + way.x * far - way.y * off, y: bone.y + way.y * far + way.x * off };
}
