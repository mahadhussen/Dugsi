// How a leaf of paper lies while it is being turned: pure geometry, no DOM.
//
// The leaf is `w` wide and `h` high, with its own top left corner as origin.
// It is folded along a straight line. What lies between the line and the spine
// is still flat; the rest is folded over, so that its back is seen, mirrored in
// the line. The free corner at the foot goes first: the line leans, and stands
// upright again when the leaf lies down on the other side.

/** Where the leaf is bound: 1 on its right edge, -1 on its left. */
export type Spine = 1 | -1;

export interface Pose {
  /** A point on the fold (at the foot of the leaf) and how far the line leans, in radians. */
  x: number;
  y: number;
  lean: number;
  /** The back of the leaf, as a page read the right way: turned by 2 · lean, moved by (bx, by). */
  bx: number;
  by: number;
}

/** The lean of the fold when the corner has just been lifted. */
const LEAN = 0.34;

/** `t` is 0 with the leaf flat on its own side and 1 when it lies on the other. */
export function pose(t: number, w: number, h: number, spine: Spine): Pose {
  const x = spine === 1 ? w * t : w * (1 - t);
  const lean = -spine * LEAN * (1 - t);
  const [c, s] = [Math.cos(2 * lean), Math.sin(2 * lean)];
  return { x, y: h, lean, bx: x - c * (w - x) + s * h, by: h * (1 - c) - s * (w - x) };
}

/** Where a point of the back, read as a page, is seen. */
export function onBack({ lean, bx, by }: Pose, [x, y]: [number, number]): [number, number] {
  const [c, s] = [Math.cos(2 * lean), Math.sin(2 * lean)];
  return [bx + c * x - s * y, by + s * x + c * y];
}

/** How far a point is from the fold; positive on the side of the spine. */
export function fromFold({ x, y, lean }: Pose, [px, py]: [number, number], spine: Spine): number {
  return spine * ((px - x) * Math.cos(lean) + (py - y) * Math.sin(lean));
}
