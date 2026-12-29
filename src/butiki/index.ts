import type { Box, Mesh, Point } from '../types.ts';
import { clamp } from '../maths.ts';
import { createBody } from './body.ts';
import { createPainter } from './draw.ts';
import { createMind } from './mind.ts';
import { createSkin } from './skin.ts';

export type Butiki = ReturnType<typeof createButiki>;

/** The house lizard. `swallowed` is called each time a moth has gone down. */
export function createButiki(ctx: CanvasRenderingContext2D, mesh: Mesh, picture: ImageBitmap, follow: boolean, swallowed: () => void) {
  const body = createBody(mesh);
  const mind = createMind(body, follow, swallowed);
  const skin = createSkin(mesh, picture, body);
  const painter = createPainter(ctx, body, skin);

  return {
    /** Whether this browser can bend the picture. If not, the butiki can only sit. */
    bends: skin.bends,
    hunt: mind.hunt,
    leave: mind.leave,
    grip: mind.grip,
    notice: mind.notice,
    sit: mind.sit,
    draw: painter.draw,
    close: skin.close,

    /** Comes in from above the window. */
    enter(view: Box) {
      body.place({ x: view.x + view.w * 0.5, y: view.y - 60 * body.scale, a: Math.PI / 2 });
    },

    step(seconds: number, time: number, view: Box, moths: Point[]) {
      mind.think(seconds, time, view, moths);
      body.move(seconds, time);
    },

    grab(at: Point, view: Box) {
      const tail = mind.grab(at, view);
      if (tail) painter.drop(tail);
    },

    /** A bigger window gets a bigger butiki. */
    fit(view: Box) {
      body.scale = clamp(view.w / 1150, 0.8, 1.35);
    },
  };
}
