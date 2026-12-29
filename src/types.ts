/** What axe-core measured on one element. Which numbers there are depends on the rule. */
export type Measured = {
  fgColor?: string;
  bgColor?: string;
  contrastRatio?: number;
  expectedContrastRatio?: string;
  width?: number;
  height?: number;
  /** Our own: how see-through the element is with all it is in. Only there when it is not solid. */
  opacity?: number;
};

/** One element that has the bug. `where` is a selector that finds it. */
export type Copy = { el: Element; html: string; where: string; measured: Measured; summary: string };

/** One cause, with every element it was found on. */
export type Bug = { rule: string; impact: string; help: string; url: string; copies: Copy[] };

/** A bug explained: what it is, why it matters, the code as it is, and the code mended. */
export type Words = { title: string; why: string; before: string; after: string };

export type Point = { x: number; y: number };
/** A point with a direction. */
export type Placed = Point & { a: number };
export type Box = { x: number; y: number; w: number; h: number };

type Joint = [x: number, y: number];
/** The butiki's picture as a net of triangles. art/rig.mjs makes it, and says what each part means. */
export type Mesh = {
  w: number;
  h: number;
  mid: number;
  top: number;
  end: number;
  joints: [hip: Joint, knee: Joint, foot: Joint][];
  points: [x: number, y: number, bones: [bone: number, share: number][]][];
  legs: number[];
  trunk: number[];
  tail: number;
};

export type Assets = { mesh: Mesh; gecko: Uint8Array<ArrayBuffer>; wings: Uint8Array<ArrayBuffer>; trunk: Uint8Array<ArrayBuffer> };

export type Options = {
  assets: Assets;
  axe: typeof import('axe-core');
  /** Start with the focus in the card, because someone clicked the icon. The demo page starts by itself, and must not take it. */
  focus: boolean;
};

export type Hunt = {
  /** Takes the butiki away and leaves the page as it was. Returns false if it was already gone. */
  close(): boolean;
};
