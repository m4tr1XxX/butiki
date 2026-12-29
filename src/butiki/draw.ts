import { angle, clamp, lerp, TAU, toward } from '../maths.ts';
import type { Box, Placed, Point } from '../types.ts';
import { GAP, type Body } from './body.ts';
import type { createSkin } from './skin.ts';

type Path = (way: number) => Point;

/** A curve from a to c, pulled toward b. */
const curve = (a: Point, b: Point, c: Point): Path => (t) => ({
  x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * b.x + t * t * c.x,
  y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * b.y + t * t * c.y,
});

/** How far the tongue is out, from 0 to 1, while a lick goes from 0 to 1: out, a moment there, and back. */
const out = (way: number) => clamp(Math.sin(way * Math.PI) * 1.7, 0, 1);

/** Draws the butiki with its tongue, and the tail it dropped. */
export function createPainter(ctx: CanvasRenderingContext2D, body: Body, skin: ReturnType<typeof createSkin>) {
  let dropped: { nodes: Placed[]; age: number } | null = null;

  /** Short, wide and wet: a soft shape along part of a path, darker at its edges and in the fold down its middle. */
  function tongue(path: Path, from: number, to: number, wide: number) {
    const { scale } = body;
    const [left, right, middle]: Point[][] = [[], [], []];
    for (let i = 0; i <= 14; i++) {
      const t = lerp(from, to, i / 14);
      const p = path(t);
      const half = wide * scale * (0.72 + 0.28 * Math.sin(t * Math.PI * 0.62)) * Math.sqrt(clamp((to - t) * 5.5, 0, 1));
      const n = toward(angle(p, path(t + 0.01)) + Math.PI / 2, half);
      left.push({ x: p.x + n.x, y: p.y + n.y });
      right.unshift({ x: p.x - n.x, y: p.y - n.y });
      middle.push(p);
    }
    const trace = (points: Point[]) => {
      ctx.beginPath();
      for (const { x, y } of points) ctx.lineTo(x, y);
    };
    const line = (points: Point[], width: number, colour: string) => {
      trace(points);
      ctx.lineWidth = width * scale;
      ctx.strokeStyle = colour;
      ctx.stroke();
    };
    const edge = [...left, ...right];
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    trace(edge);
    ctx.closePath();
    ctx.fillStyle = '#d98a8e';
    ctx.fill();
    ctx.clip();
    line(edge, wide * 0.9, 'rgba(150, 58, 70, .28)');
    line(edge, wide * 0.4, 'rgba(140, 48, 62, .3)');
    line(middle, wide * 0.8, 'rgba(240, 176, 174, .32)');
    line(middle.slice(0, -2), 0.5, 'rgba(140, 48, 62, .45)'); // the fold
    ctx.translate(-wide * 0.3 * scale, -wide * 0.35 * scale);
    line(middle.slice(4, 11), 0.7, 'rgba(255, 246, 244, .45)'); // the shine
    ctx.restore();
  }

  function lickLips() {
    const way = 1 - body.lips;
    const mouth = body.on(0.9, 0);
    const swing = Math.sin(way * TAU) * 0.75;
    const bow = toward(mouth.a + swing * 0.35, 7 * body.scale * out(way));
    const tip = toward(mouth.a + swing, 13.5 * body.scale * out(way));
    tongue(curve(mouth, { x: mouth.x + bow.x, y: mouth.y + bow.y }, { x: mouth.x + tip.x, y: mouth.y + tip.y }), 0, 1, 2.9);
  }

  /** Over the eye, from front to back. Drawn twice: from its root, which stays under the lip, and from half way, where it lies on the eye. */
  function lickEye(from: number) {
    const way = 1 - body.lick;
    const { side } = body;
    const wipe = curve(body.on(0.9, 4 * side), body.on(0.9 + way * 0.7, 17 * side), body.on(1.9 + way * 1.1, 8 * side));
    if (out(way) > from) tongue(wipe, from, Math.max(0.05, out(way)), 3.5);
  }

  /** It lies on the page after it came off, and twitches less and less. */
  function drawDropped(seconds: number, view: Box) {
    if (!dropped) return;
    dropped.age += seconds;
    const { nodes, age } = dropped;
    const twitch = 0.95 * Math.max(0, 1 - age / 3.6);
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[0].a + Math.sin(age * 17 - i * 0.55) * twitch * (i / nodes.length + 0.2);
      const d = toward(a, GAP * body.scale);
      nodes[i] = { x: nodes[i - 1].x - d.x, y: nodes[i - 1].y - d.y, a };
    }
    ctx.globalAlpha = clamp((5.4 - age) * 1.2, 0, 1);
    skin.drawTail(ctx, view, nodes);
    ctx.globalAlpha = 1;
    if (age > 5.4) dropped = null;
  }

  return {
    drop(nodes: Placed[]) {
      dropped = { nodes, age: 0 };
    },

    draw(seconds: number, view: Box) {
      drawDropped(seconds, view);
      skin.draw(ctx, view);
      if (body.lick <= 0 && body.lips <= 0) return;
      // The tongue comes out from under the lip. So it goes on top, and then the head once more, without its shadow.
      if (body.lips > 0) lickLips();
      if (body.lick > 0) lickEye(0);
      skin.draw(ctx, view, false);
      if (body.lick > 0) lickEye(0.5);
    },
  };
}
