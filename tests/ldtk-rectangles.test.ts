import { describe, expect, it } from "vitest";
import { readProject } from "../src/ldtk/project.js";
import { rectangles } from "../src/ldtk/rectangles.js";
import { noFile, sample } from "./support/ldtk.js";

/** `#` is a cell to cover. */
const cells = (...rows: string[]) =>
  Uint8Array.from(rows.join(""), (cell) => (cell === "#" ? 1 : 0));

describe("the cells of a layer", () => {
  it.each([
    ["none", ["...", "..."], []],
    ["one", ["...", ".#."], [[1, 1, 1, 1]]],
    ["all", ["###", "###"], [[0, 0, 3, 2]]],
    ["a column", ["#.", "#.", "#."], [[0, 0, 1, 3]]],
    // The end of a row does not touch the start of the next one.
    [
      "two sides",
      ["..#", "#.."],
      [
        [2, 0, 1, 1],
        [0, 1, 1, 1],
      ],
    ],
    [
      "a step",
      ["##.", "###"],
      [
        [0, 0, 2, 2],
        [2, 1, 1, 1],
      ],
    ],
    [
      "a hole",
      ["###", "#.#"],
      [
        [0, 0, 3, 1],
        [0, 1, 1, 1],
        [2, 1, 1, 1],
      ],
    ],
  ])("give their rectangles: %s", (_name, rows, found) => {
    expect(
      rectangles(cells(...rows), rows[0]?.length ?? 0).map(({ x, y, w, h }) => [x, y, w, h]),
    ).toEqual(found);
  });

  it("of no layer give nothing", () => {
    expect(rectangles(new Uint8Array(), 0)).toEqual([]);
  });

  it("of a real level are covered once each, by few rectangles", () => {
    const { levels } = readProject("world.ldtk", sample("platformer-1.5.3.ldtk"), noFile);
    const counts = levels.map(({ layers: [layer] }) => {
      const { values = [], columns = 0 } = layer ?? {};
      const solid = Uint8Array.from(values, (value) => (value === 1 || value === 3 ? 1 : 0));
      const before = [...solid];
      const covered = before.map(() => 0);
      const found = rectangles(solid, columns);
      for (const { x, y, w, h } of found)
        for (let row = y; row < y + h; row += 1)
          for (let i = row * columns + x; i < row * columns + x + w; i += 1)
            covered[i] = (covered[i] ?? 0) + 1;
      expect(covered).toEqual(before);
      expect([...solid]).toEqual(before);
      return [before.filter((cell) => cell === 1).length, found.length];
    });
    expect(counts).toEqual([
      [636, 30],
      [712, 17],
      [389, 5],
      [319, 17],
    ]);
  });
});
