import type { PlatformerLevel } from "@gwenjs/platformer-2d";

/** One letter for each box of 40 by 40: the hero, a coin, a block. */
const rows = ["H o".padStart(28), "#".repeat(100)];

const place = (row: number, column: number) => [column * 40, row * 40];
/** Where this letter is. */
const all = (letter: string) =>
  rows.flatMap((text, row) =>
    [...text].flatMap((found, column) => (found === letter ? [place(row, column)] : [])),
  );
/** The blocks that touch in a row are one: the hero walks on it with no seam. */
const blocks = rows.flatMap((text, row) =>
  [...text.matchAll(/#+/g)].map(({ 0: { length }, index }) => ({
    at: place(row, index + (length - 1) / 2),
    w: length * 40,
    h: 40,
  })),
);

export const level = {
  run: 120,
  jump: 500,
  gravity: 1200,
  hero: { at: all("H")[0] ?? [0, 0] },
  blocks,
  coins: all("o"),
} satisfies PlatformerLevel;
