// The games that the browser tests play, in fixtures/: which ones have the kit in one line.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { root } from "./support/repo.js";

/** `alone` takes the parts of the kit one by one, and `leave` shows how to leave it: libraries. */
const LIBRARY = ["alone", "leave"];
const games = path.join(root, "fixtures");
const configs = readdirSync(games)
  .filter((game) => !LIBRARY.includes(game))
  .flatMap((game) =>
    ["gwen.config.ts", "gwen.three.config.ts", "plugins/gwen.config.ts"].map((file) =>
      path.join(game, file),
    ),
  )
  .filter((file) => existsSync(path.join(games, file)));

describe("the games of the browser tests", () => {
  it.each(configs)("%s has the kit in one line", (file) => {
    const text = readFileSync(path.join(games, file), "utf8");
    expect(text).toContain("platformer(");
    // What the line brings is not listed again. Only the score asks for renderer-html beside three.js.
    expect(text).not.toMatch(/physics2d\/module|camera2d\/module|createPlatformerContext/);
  });
});
