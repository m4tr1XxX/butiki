/* UTILS */
import { PART } from './parts.mjs';
import { PIXEL } from './pictures.mjs';

/** The size of one square of the net. */
const CELL = 12;
/** How far from a hip, a knee and a foot the skin follows both bones. */
const BLEND = { HIP: 26, KNEE: 22, FOOT: 15 };
const BLENDS = [BLEND.HIP, BLEND.KNEE, BLEND.FOOT];
const SMOOTH = { RISE: 3, FALL: 2, ON_JOINT: 0.5 };
const SPINE = -1;
const DECIMALS = 3;
const CORNERS = 3;

function distanceTo([x1, y1, x2, y2], x, y) {
    const along = (x - x1) * (x2 - x1) + (y - y1) * (y2 - y1);
    const way = Math.min(1, Math.max(0, along / ((x2 - x1) ** 2 + (y2 - y1) ** 2)));
    return Math.hypot(x - x1 - (x2 - x1) * way, y - y1 - (y2 - y1) * way);
}

function legOf(id) {
    return Math.floor((id - PART.FIRST_LEG) / PART.PER_LEG);
}

/** Whether two parts are joined: the body to a thigh, or two bones next to each other in one leg. */
function isJoined(one, other) {
    const [low, high] = [Math.min(one, other), Math.max(one, other)];
    if (low === high) {
        return true;
    }
    return low === PART.BODY
        ? (high - PART.FIRST_LEG) % PART.PER_LEG === 0
        : legOf(low) === legOf(high) && high - low === 1;
}

/** The net of triangles over the gecko, and which bones hold each of its points. */
export class Net {
    points = [];
    legs = [];
    trunk = [];
    /** The part each point is in. */
    ids = [];
    made = new Map();

    constructor(gecko, parts, legs) {
        this.gecko = gecko;
        this.parts = parts;
        this.shapes = legs;
        for (let row = 0; row * CELL < gecko.height; row++) {
            for (let column = 0; column * CELL < gecko.width; column++) {
                this.addSquare(column, row);
            }
        }
    }

    /** Two triangles for every square that has something in it. */
    addSquare(column, row) {
        if (!this.hasPixels(column, row)) {
            return;
        }
        const corners = [
            this.pointAt(column, row),
            this.pointAt(column + 1, row),
            this.pointAt(column, row + 1),
            this.pointAt(column + 1, row + 1),
        ];
        const ids = corners.map((point) => this.ids[point]);
        if (!ids.every((one) => ids.every((other) => isJoined(one, other)))) {
            const place = `${column * CELL}, ${row * CELL}`;
            console.log(
                `left out the square at ${place}: it lies between two parts that don't touch`,
            );
            return;
        }
        const triangles = ids.some((id) => id > PART.BODY) ? this.legs : this.trunk;
        const [top_left, top_right, low_left, low_right] = corners;
        triangles.push(top_left, top_right, low_left, top_right, low_right, low_left);
    }

    /** Whether there is anything to see in this square, or just beside it. */
    hasPixels(column, row) {
        const { data, width, height } = this.gecko;
        const last_y = Math.min(height - 1, (row + 1) * CELL + 1);
        const last_x = Math.min(width - 1, (column + 1) * CELL + 1);
        for (let y = Math.max(0, row * CELL - 1); y <= last_y; y++) {
            for (let x = Math.max(0, column * CELL - 1); x <= last_x; x++) {
                if (data[(y * width + x) * PIXEL.BYTES + PIXEL.ALPHA] > 0) {
                    return true;
                }
            }
        }
        return false;
    }

    /** The number of the point at this corner. It is made only once. */
    pointAt(column, row) {
        const key = `${column} ${row}`;
        if (this.made.has(key)) {
            return this.made.get(key);
        }
        const { width, height } = this.gecko;
        const [x, y] = [Math.min(width - 1, column * CELL), Math.min(height - 1, row * CELL)];
        const id = this.parts[y * width + x];
        const bones = id === PART.BODY ? this.bonesOfBody(x, y) : this.bonesOfLeg(id, x, y);
        const holds = bones
            .filter(([, share]) => share)
            .map(([bone, share]) => [bone, Number(share.toFixed(DECIMALS))]);
        this.made.set(key, this.points.length);
        this.points.push([x, y, holds]);
        this.ids.push(id);
        return this.points.length - 1;
    }

    /**
     * The share of the bone across this joint, so that the skin bends there and does not tear:
     * a half on the joint itself, and nothing where the blend ends.
     */
    shareOf(leg, joint, x, y) {
        const way = Math.min(1, distanceTo(this.shapes[leg].cuts[joint], x, y) / BLENDS[joint]);
        return SMOOTH.ON_JOINT * (1 - way * way * (SMOOTH.RISE - SMOOTH.FALL * way));
    }

    /** What holds a point of the body: the spine, and near a hip also the thigh. Bones are numbered 0 to 11, three for each leg. */
    bonesOfBody(x, y) {
        const [nearest] = [...this.shapes.keys()]
            .map((leg) => ({ leg, share: this.shareOf(leg, 0, x, y) }))
            .sort((one, other) => other.share - one.share);
        return [
            [nearest.leg * PART.PER_LEG, nearest.share],
            [SPINE, 1 - nearest.share],
        ];
    }

    /** What holds a point of a leg: its own bone, and near a joint also the next one. */
    bonesOfLeg(id, x, y) {
        const leg = legOf(id);
        const joint = (id - PART.FIRST_LEG) % PART.PER_LEG;
        const bone = leg * PART.PER_LEG + joint;
        const up = this.shareOf(leg, joint, x, y);
        const down = joint < PART.PER_LEG - 1 ? this.shareOf(leg, joint + 1, x, y) : 0;
        return [
            [joint ? bone - 1 : SPINE, up],
            [bone + 1, down],
            [bone, 1 - up - down],
        ];
    }

    /** How many triangles there are. */
    get triangle_count() {
        return (this.legs.length + this.trunk.length) / CORNERS;
    }

    /**
     * Where the tail begins in the list of the trunk's triangles. The rows run from the nose to
     * the tail, so the tail is the end of the list.
     */
    tailFrom(top) {
        return this.trunk.findIndex((point, index) => {
            const [, y] = this.points[point];
            return index % CORNERS === 0 && y >= top;
        });
    }
}
