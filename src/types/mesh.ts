type Joint = [x: number, y: number];

/** The butiki's picture as a net of triangles, in pixels. The scripts in art/ make it. */
export interface Mesh {
    /** The size of the picture. */
    width: number;
    height: number;
    /** The line down its back, the tip of its nose and the tip of its tail. */
    middle: number;
    top: number;
    bottom: number;
    /** One for each leg: front left, front right, back left, back right. */
    joints: [hip: Joint, knee: Joint, foot: Joint][];
    /** The net's points, and how much each bone holds them. Bone -1 is the spine. */
    points: [x: number, y: number, bones: [bone: number, share: number][]][];
    /** Three points for each triangle. */
    legs: number[];
    trunk: number[];
    /** Where the tail begins in `trunk`. */
    tail: number;
}
