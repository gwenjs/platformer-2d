// The games that the browser tests play, in fixtures/: which ones have the kit in one line.
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { root } from "./support/repo.js";

const games = path.join(root, "fixtures");
/** The modules of GWEN that each game lists beside the line. */
const BESIDE: Readonly<Record<string, readonly string[]>> = {
  "cave/gwen.config.ts": [],
  "cave/canvas/gwen.config.ts": ["renderer-canvas"],
  // The score is on HTML, and the pictures are on three.js.
  "cave/gwen.three.config.ts": ["renderer-html", "renderer-three"],
  // The keys of its own moves: the ones of the kit stay.
  "four-moves/gwen.config.ts": ["input"],
  "ldtk/gwen.config.ts": [],
  "leave/gwen.tuned.config.ts": [],
  "own-parts/gwen.config.ts": [],
  "own-parts/plugins/gwen.config.ts": ["assets", "audio"],
  "two-levels/gwen.config.ts": [],
};
/** `alone` takes the parts of the kit one by one, and `leave` shows how to leave it: libraries. */
const LIBRARY = [
  "alone/gwen.config.ts",
  "leave/gwen.config.ts",
  "leave/steps/4-no-kit/gwen.config.ts",
];

describe("the games of the browser tests", () => {
  it("are all in this list", () => {
    const all = globSync("**/gwen*.config.ts", {
      cwd: games,
      exclude: (name) => name === "node_modules",
    });
    expect(all.sort()).toEqual([...Object.keys(BESIDE), ...LIBRARY].sort());
  });

  it.each(Object.entries(BESIDE))("%s has the kit in one line", (file, beside) => {
    const text = readFileSync(path.join(games, file), "utf8");
    const modules = [...text.matchAll(/from "@gwenjs\/(\S+)\/module"/g)].map(([, name]) => name);
    expect(modules.sort()).toEqual(["platformer-2d", ...beside].sort());
  });
});
