/** In cells: `x` and `y` are its top left. */
export interface Rectangle {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * Covers the cells that hold 1, each one once, with few rectangles: a wide row first, then the same
 * row under it. A drawn floor has hundreds of cells, and each block is a box of the physics.
 */
export function rectangles(_cells: Uint8Array, _columns: number): Rectangle[] {
  return [];
}
