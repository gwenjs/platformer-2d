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
 * `columns` is a whole number from 1: the reader refuses a layer with another one.
 */
export function rectangles(cells: Uint8Array, columns: number): Rectangle[] {
  const left = cells.slice();
  const found: Rectangle[] = [];
  for (let i = 0; i < left.length; i += 1) {
    if (left[i] !== 1) continue;
    const x = i % columns;
    let w = 1;
    while (x + w < columns && left[i + w] === 1) w += 1;
    const row = (down: number): Uint8Array =>
      left.subarray(i + down * columns, i + down * columns + w);
    let h = 1;
    while (row(h).length === w && row(h).every((cell) => cell === 1)) h += 1;
    for (let down = 0; down < h; down += 1) row(down).fill(0);
    found.push({ x, y: (i - x) / columns, w, h });
  }
  return found;
}
