import { angle, clamp, distance, toward } from '../maths.ts';
import type { Box, Mesh, Placed } from '../types.ts';
import { along, GAP, NECK, TAIL, unitsIn, type Body, type Foot } from './body.ts';

/** From the middle of the butiki to the tip of its tail, in units, with room to spare. */
const BIG = 165;

/** A bone as it is now: where it starts, which way it points, how much it is stretched. */
type Bone = Placed & { stretch: number };
/** How a point of the net hangs on a bone, or on the spine when `bone` is -1. */
type Hold = { bone: number; share: number; along: number; off: number };
type Knot = { node: number; right: number; holds: Hold[] };

const ON_SPINE: Hold[] = [{ bone: -1, share: 1, along: 0, off: 0 }];

/**
 * The picture, bent to the skeleton. It is cut into a net of triangles, and every knot of the net
 * follows the spine, a bone of a leg, or a mix of the two near a joint.
 */
export function createSkin(mesh: Mesh, picture: ImageBitmap, body: Body) {
  const unit = unitsIn(mesh);
  const gl = document.createElement('canvas').getContext('webgl2', { antialias: false });
  const knots = knotsOf(mesh);
  const corners = new Float32Array(knots.length * 2);
  const triangles = new Uint16Array([...mesh.legs, ...mesh.trunk]);
  const tailFrom = mesh.legs.length + mesh.tail;
  if (gl) prepare(gl, mesh, picture, corners, triangles);

  /** How wide it is at a node: it breathes, a swallowed moth goes down, and a new tail grows. */
  function width(node: number) {
    let wide = node > 7 && node < 17 ? 1 + Math.sin(body.time * 2.6) * 0.022 : 1;
    if (body.lump >= 0) wide *= 1 + 0.3 * Math.exp(-((node - body.lump) ** 2) / 3.2);
    if (body.tail < 1 && node > TAIL) wide *= clamp((TAIL + 2 + body.tail * 14 - node) / 4, 0, 1);
    return wide;
  }

  /** Bends the net to these nodes and lays it on the page. */
  function lay(gl: WebGL2RenderingContext, ctx: CanvasRenderingContext2D, view: Box, nodes: Placed[], first: number, shadow: boolean) {
    const { scale } = body;
    const ratio = ctx.canvas.width / view.w;
    const size = Math.round(BIG * 2 * scale * ratio);
    const middle = nodes[Math.floor(nodes.length * 0.36)];
    const left = Math.round((middle.x - view.x) * ratio - size / 2);
    const top = Math.round((middle.y - view.y) * ratio - size / 2);
    if (left > ctx.canvas.width || top > ctx.canvas.height || left < -size || top < -size) return;

    const bones = first ? [] : body.feet.flatMap((foot) => bend(body, foot));
    let row = -1;
    let spine = nodes[0];
    let across = { x: 0, y: 0 };
    knots.forEach((knot, k) => {
      if (knot.node < first) return;
      let [x, y] = [0, 0];
      for (const hold of first ? ON_SPINE : knot.holds) {
        if (hold.bone < 0) {
          if (row !== knot.node) { // many knots share a row, so this is worked out once for each row
            row = knot.node;
            spine = along(nodes, row - first);
            across = toward(spine.a + Math.PI / 2, (first ? 1 : width(row)) * scale);
          }
          x += (spine.x + across.x * knot.right) * hold.share;
          y += (spine.y + across.y * knot.right) * hold.share;
        } else {
          const bone = bones[hold.bone];
          const d = toward(bone.a);
          const [far, off] = [hold.along * scale * bone.stretch, hold.off * scale];
          x += (bone.x + d.x * far - d.y * off) * hold.share;
          y += (bone.y + d.y * far + d.x * off) * hold.share;
        }
      }
      corners[k * 2] = (((x - view.x) * ratio - left) / size) * 2 - 1;
      corners[k * 2 + 1] = 1 - (((y - view.y) * ratio - top) / size) * 2;
    });

    if (gl.canvas.width !== size) {
      gl.canvas.width = gl.canvas.height = size;
      gl.viewport(0, 0, size, size);
    }
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, corners);
    gl.drawElements(gl.TRIANGLES, triangles.length - (first ? tailFrom : 0), gl.UNSIGNED_SHORT, first ? tailFrom * 2 : 0);
    ctx.save();
    ctx.resetTransform();
    if (shadow) shade(ctx, scale * ratio);
    ctx.drawImage(gl.canvas, left, top);
    ctx.restore();
  }

  /** Without WebGL2: the picture as it is. */
  function flat(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.a + Math.PI / 2);
    ctx.scale(unit * body.scale, unit * body.scale);
    shade(ctx, body.scale);
    ctx.drawImage(picture, -mesh.mid, -mesh.top - (NECK * GAP) / unit, mesh.w, mesh.h);
    ctx.restore();
  }

  return {
    bends: gl !== null,
    draw(ctx: CanvasRenderingContext2D, view: Box, shadow = true) {
      if (gl && !gl.isContextLost()) lay(gl, ctx, view, body.nodes, 0, shadow);
      else flat(ctx);
    },
    /** Only a tail that came off. */
    drawTail(ctx: CanvasRenderingContext2D, view: Box, nodes: Placed[]) {
      if (gl) lay(gl, ctx, view, nodes, TAIL, true);
    },
    /** A browser keeps only a few of these open at a time, and the page may need them. */
    close: () => gl?.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}

function shade(ctx: CanvasRenderingContext2D, scale: number) {
  ctx.shadowColor = 'rgba(0, 0, 0, .42)';
  ctx.shadowBlur = 9 * scale;
  ctx.shadowOffsetX = 4 * scale;
  ctx.shadowOffsetY = 7 * scale;
}

/** Measures how each knot hangs on its bones in the picture, where the butiki stands straight. */
function knotsOf(mesh: Mesh): Knot[] {
  const unit = unitsIn(mesh);
  // Three bones for each leg: hip to knee, knee to foot, and the foot itself, which points up in the picture.
  const bones = mesh.joints.flatMap(([hip, knee, foot]) => [
    { x: hip[0], y: hip[1], a: Math.atan2(knee[1] - hip[1], knee[0] - hip[0]) },
    { x: knee[0], y: knee[1], a: Math.atan2(foot[1] - knee[1], foot[0] - knee[0]) },
    { x: foot[0], y: foot[1], a: -Math.PI / 2 },
  ]);
  return mesh.points.map(([x, y, held]) => ({
    node: ((y - mesh.top) * unit) / GAP,
    right: (x - mesh.mid) * unit,
    holds: held.map(([bone, share]) => {
      if (bone < 0) return { bone, share, along: 0, off: 0 };
      const from = bones[bone];
      const d = toward(from.a);
      return { bone, share, along: ((x - from.x) * d.x + (y - from.y) * d.y) * unit, off: ((y - from.y) * d.x - (x - from.x) * d.y) * unit };
    }),
  }));
}

/** A leg from its hip to where its foot stands: which way the knee has to go, and how much the leg stretches. */
function bend(body: Body, foot: Foot): Bone[] {
  const { scale } = body;
  const hip = body.on(foot.at, foot.hip);
  const need = distance(hip, foot);
  const stretch = clamp(need / ((foot.upper + foot.lower) * scale * 0.97), 1.06, 1.28);
  const [upper, lower] = [foot.upper * scale * stretch, foot.lower * scale * stretch];
  const far = clamp(need, Math.abs(upper - lower) + 1, (upper + lower) * 0.99);
  const to = angle(hip, foot);
  const end = toward(to, far);
  const open = Math.acos(clamp((upper ** 2 + far ** 2 - lower ** 2) / (2 * upper * far), -1, 1));
  // Two ways to bend it: a gecko's elbows point back, and its knees point ahead.
  const ahead = toward(hip.a);
  const [knee] = [to + open, to - open]
    .map((a) => { const d = toward(a, upper); return { x: hip.x + d.x, y: hip.y + d.y, a, ahead: d.x * ahead.x + d.y * ahead.y }; })
    .sort((p, q) => (foot.front ? p.ahead - q.ahead : q.ahead - p.ahead));
  const stands = { x: hip.x + end.x, y: hip.y + end.y };
  return [
    { x: hip.x, y: hip.y, a: knee.a, stretch },
    { x: knee.x, y: knee.y, a: angle(knee, stands), stretch },
    { ...stands, a: foot.a, stretch: 1 - foot.lift * 0.22 }, // a lifted foot is seen from the front, so it looks shorter
  ];
}

const VERTEX = 'attribute vec2 corner, at; varying vec2 v; void main() { v = at; gl_Position = vec4(corner, 0., 1.); }';
const FRAGMENT = 'precision mediump float; uniform sampler2D skin; varying vec2 v; void main() { gl_FragColor = texture2D(skin, v, -.6); }';

function prepare(gl: WebGL2RenderingContext, mesh: Mesh, picture: ImageBitmap, corners: Float32Array<ArrayBuffer>, triangles: Uint16Array<ArrayBuffer>) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);

  const feed = (name: string, data: Float32Array<ArrayBuffer>, use: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, use);
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  };
  feed('at', new Float32Array(mesh.points.flatMap(([x, y]) => [x / mesh.w, y / mesh.h])), gl.STATIC_DRAW);
  feed('corner', corners, gl.DYNAMIC_DRAW); // the last one stays bound, so lay() can refill it
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}
