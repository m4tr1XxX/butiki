/* CONSTANTS */
import { BREATH, LUMP, NEW_TAIL, SPINE } from './constants.ts';

/* UTILS */
import { clamp, RIGHT_ANGLE, toward } from '../maths.ts';
import { along } from './body.ts';
import { unitsIn } from './feet.ts';
import { bendLeg, knotsOf, ON_SPINE, onBone } from './net.ts';
import { createGl } from './webgl.ts';

/* TYPES */
import type { Box, Frame, Knot, Mesh, Placed, Row, Shape } from '../types/index.ts';
import type { Body } from './body.ts';

/** From the middle of the butiki to the tip of its tail, in units, with room to spare. */
const BIG = 165;
/** Where that middle is, as a part of the spine. */
const MIDDLE = 0.36;
const SHADOW = { COLOR: 'rgba(0, 0, 0, .42)', BLUR: 9, RIGHT: 4, DOWN: 7 } as const;

function shade(ctx: CanvasRenderingContext2D, scale: number) {
    ctx.shadowColor = SHADOW.COLOR;
    ctx.shadowBlur = SHADOW.BLUR * scale;
    ctx.shadowOffsetX = SHADOW.RIGHT * scale;
    ctx.shadowOffsetY = SHADOW.DOWN * scale;
}

/**
 * The picture, bent to the skeleton. It is cut into a net of triangles, and every knot of the net
 * follows the spine, a bone of a leg, or a mix of the two near a joint.
 */
export class Skin {
    private readonly gl: WebGL2RenderingContext | null;
    private readonly knots: Knot[];
    private readonly corners: Float32Array<ArrayBuffer>;
    private readonly triangles: Uint16Array<ArrayBuffer>;
    private readonly mesh: Mesh;
    private readonly picture: ImageBitmap;
    private readonly body: Body;

    constructor(mesh: Mesh, picture: ImageBitmap, body: Body) {
        this.mesh = mesh;
        this.picture = picture;
        this.body = body;
        this.knots = knotsOf(mesh);
        this.corners = new Float32Array(this.knots.length * 2);
        this.triangles = new Uint16Array([...mesh.legs, ...mesh.trunk]);
        this.gl = createGl(mesh, picture, this.corners, this.triangles);
    }

    /** Whether this browser can bend the picture. */
    get can_bend() {
        return this.gl !== null;
    }

    /** Draws the butiki as its body is now. */
    draw(ctx: CanvasRenderingContext2D, view: Box, has_shadow = true) {
        if (this.gl && !this.gl.isContextLost()) {
            this.lay(this.gl, ctx, view, { nodes: this.body.nodes, first: 0, has_shadow });
        } else {
            this.drawFlat(ctx);
        }
    }

    /** Draws only a tail that came off. */
    drawTail(ctx: CanvasRenderingContext2D, view: Box, nodes: Placed[]) {
        if (this.gl) {
            this.lay(this.gl, ctx, view, { nodes, first: SPINE.TAIL, has_shadow: true });
        }
    }

    /** A browser keeps only a few of these open at a time, and the page may need them. */
    close() {
        this.gl?.getExtension('WEBGL_lose_context')?.loseContext();
    }

    /** Bends the net to these nodes and lays it on the page. */
    private lay(
        gl: WebGL2RenderingContext,
        ctx: CanvasRenderingContext2D,
        view: Box,
        shape: Shape,
    ) {
        const frame = this.frameOf(ctx, view, shape.nodes);
        const { left, top, size, ratio } = frame;
        const { width, height } = ctx.canvas;
        if (left > width || top > height || left < -size || top < -size) {
            return;
        }
        this.bendNet(shape, view, frame);
        this.drawNet(gl, size, shape.first > 0);
        ctx.save();
        ctx.resetTransform();
        if (shape.has_shadow) {
            shade(ctx, this.body.scale * ratio);
        }
        ctx.drawImage(gl.canvas, left, top);
        ctx.restore();
    }

    private frameOf(ctx: CanvasRenderingContext2D, view: Box, nodes: Placed[]): Frame {
        const ratio = ctx.canvas.width / view.width;
        const size = Math.round(BIG * 2 * this.body.scale * ratio);
        const middle = nodes[Math.floor(nodes.length * MIDDLE)];
        return {
            left: Math.round((middle.x - view.x) * ratio - size / 2),
            top: Math.round((middle.y - view.y) * ratio - size / 2),
            size,
            ratio,
        };
    }

    /** Works out where every knot is now, as WebGL counts: from -1 to 1. */
    private bendNet(shape: Shape, view: Box, { left, top, size, ratio }: Frame) {
        const { body, corners } = this;
        const { first } = shape;
        const bones = first ? [] : body.feet.flatMap((foot) => bendLeg(body, foot));
        let row = this.rowAt(first, shape);
        this.knots.forEach((knot, index) => {
            if (knot.node < first) {
                return;
            }
            // Many knots share a row, so this is worked out once for each row.
            if (row.node !== knot.node) {
                row = this.rowAt(knot.node, shape);
            }
            let [x, y] = [0, 0];
            for (const hold of first ? ON_SPINE : knot.holds) {
                const place =
                    hold.bone < 0
                        ? {
                              x: row.spine.x + row.across.x * knot.right,
                              y: row.spine.y + row.across.y * knot.right,
                          }
                        : onBone(bones[hold.bone], hold, body.scale);
                x += place.x * hold.share;
                y += place.y * hold.share;
            }
            corners[index * 2] = (((x - view.x) * ratio - left) / size) * 2 - 1;
            corners[index * 2 + 1] = 1 - (((y - view.y) * ratio - top) / size) * 2;
        });
    }

    private rowAt(node: number, { nodes, first }: Shape): Row {
        const spine = along(nodes, node - first);
        const width = (first ? 1 : this.widthAt(node)) * this.body.scale;
        return { node, spine, across: toward(spine.angle + RIGHT_ANGLE, width) };
    }

    /** How wide it is at a node: it breathes, a swallowed moth goes down, and a new tail grows. */
    private widthAt(node: number) {
        const { time, lump, tail } = this.body;
        const is_breathing = node > BREATH.AFTER && node < BREATH.BEFORE;
        let width = is_breathing ? 1 + Math.sin(time * BREATH.SPEED) * BREATH.SIZE : 1;
        if (lump >= 0) {
            width *= 1 + LUMP.SIZE * Math.exp(-((node - lump) ** 2) / LUMP.SPREAD);
        }
        if (tail < 1 && node > SPINE.TAIL) {
            const end = SPINE.TAIL + NEW_TAIL.STUMP + tail * NEW_TAIL.NODES;
            width *= clamp((end - node) / NEW_TAIL.TIP, 0, 1);
        }
        return width;
    }

    private drawNet(gl: WebGL2RenderingContext, size: number, is_tail: boolean) {
        if (gl.canvas.width !== size) {
            gl.canvas.width = gl.canvas.height = size;
            gl.viewport(0, 0, size, size);
        }
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.corners);
        const from = is_tail ? this.mesh.legs.length + this.mesh.tail : 0;
        const offset = from * Uint16Array.BYTES_PER_ELEMENT;
        gl.drawElements(gl.TRIANGLES, this.triangles.length - from, gl.UNSIGNED_SHORT, offset);
    }

    /** Without WebGL2: the picture as it is. */
    private drawFlat(ctx: CanvasRenderingContext2D) {
        const { body, mesh } = this;
        const unit = unitsIn(mesh);
        const neck = (SPINE.NECK * SPINE.GAP) / unit;
        ctx.save();
        ctx.translate(body.x, body.y);
        ctx.rotate(body.angle + RIGHT_ANGLE);
        ctx.scale(unit * body.scale, unit * body.scale);
        shade(ctx, body.scale);
        ctx.drawImage(this.picture, -mesh.middle, -mesh.top - neck, mesh.width, mesh.height);
        ctx.restore();
    }
}
