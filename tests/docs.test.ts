import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { errorDocsAnchor } from "@gwenjs/schema";
import { describe, expect, it } from "vitest";
import { createPlatformerMotion, PlatformerHooks } from "../src/index.js";
import { DASH, DOUBLE_JUMP, LADDER, WALL_SLIDE } from "../src/moves.js";
import { createPlatformerContext } from "../src/controls.js";
import { WorldHooks } from "../src/world.js";
import { root } from "./support/repo.js";
import { tableOf } from "./support/table.js";

const docs = path.join(root, "docs");
const pages = (dir: string): string[] =>
  existsSync(path.join(docs, dir))
    ? readdirSync(path.join(docs, dir), { recursive: true, encoding: "utf8" }).filter(
        (file) => file.endsWith(".md") && !file.startsWith("fr/") && !file.startsWith("."),
      )
    : [];
const textOf = (dir: string): string =>
  pages(dir)
    .map((file) => readFileSync(path.join(docs, dir, file), "utf8"))
    .join("\n");

const snapshot: Record<string, { values: string[]; types: string[] }> = JSON.parse(
  readFileSync(path.join(root, "public-api.snap.json"), "utf8"),
);
const names = Object.values(snapshot).flatMap(({ values, types }) =>
  // A default export has no name: the game gives one.
  [...values, ...types].filter((name) => name !== "default"),
);

describe("the docs", () => {
  it("have the same pages in English and in French", () => {
    expect(pages(".").sort()).toContain("guide/getting-started.md");
    expect(pages("fr").sort()).toEqual(pages(".").sort());
  });

  it.each([
    ["English", "."],
    ["French", "fr"],
  ])("name every public name, every entry and every event, in %s", (_language, dir) => {
    const text = textOf(dir);
    const entries = Object.keys(snapshot).map((entry) => `@gwenjs/platformer-2d${entry.slice(1)}`);
    const events = [...Object.keys(PlatformerHooks), ...Object.keys(WorldHooks)];
    expect(
      [...entries, ...names, ...events].filter((name) => !text.includes(`\`${name}\``)),
    ).toEqual([]);
  });

  it("take the code of files that are there: VitePress says nothing of one that is not", () => {
    const taken = [...pages("."), ...pages("fr").map((page) => `fr/${page}`)].flatMap((page) => {
      const file = path.join(docs, page);
      return [...readFileSync(file, "utf8").matchAll(/^<<< (\S+)/gm)].map(([, from = ""]) =>
        path.resolve(path.dirname(file), from),
      );
    });
    expect(taken.length).toBeGreaterThan(30);
    expect(taken.filter((from) => !existsSync(from))).toEqual([]);
  });

  it.each([
    ["English", "guide/use-your-own.md"],
    ["French", "fr/guide/use-your-own.md"],
  ])("take each recipe of 'use your own' from a game of the tests, in %s", (_language, page) => {
    const file = path.join(docs, page);
    const text = readFileSync(file, "utf8");
    const recipes = [...text.matchAll(/^<<< (\S+)/gm)].map(([, from = ""]) =>
      path.relative(path.join(root, "fixtures"), path.resolve(path.dirname(file), from)),
    );
    // No code of its own.
    expect(text).not.toMatch(/```|~~~/);
    // The game with its own parts has one file for each part, and so does the one with the plugins.
    const parts = (from: string) =>
      readdirSync(path.join(root, "fixtures", from)).map((name) => `${from}/${name}`);
    const steps = [
      "1-setting/src/scenes/Level.ts",
      "2-hero/src/actors/Hero.ts",
      "3-scene/src/scenes/Level.ts",
      "3-scene/src/actors/Block.ts",
      "3-scene/src/actors/Hero.ts",
      "4-no-kit/src/actors/Hero.ts",
      "4-no-kit/src/controls.ts",
      "4-no-kit/gwen.config.ts",
    ];
    const wanted = [
      ...parts("own-parts/src/parts"),
      ...parts("own-parts/plugins/src/parts"),
      "own-parts/gwen.config.ts",
      "own-parts/plugins/gwen.config.ts",
      "own-parts/src/scenes/Level.ts",
      "own-parts/src/actors/Hero.ts",
      "own-parts/src/level.ts",
      ...steps.map((file) => `leave/steps/${file}`),
    ];
    expect(recipes.sort()).toEqual(wanted.sort());
  });

  it.each(["README.md", "docs"])("%s imports the entries that are there only", (from) => {
    const text =
      from === "docs"
        ? `${textOf(".")}${textOf("fr")}`
        : readFileSync(path.join(root, from), "utf8");
    const named = [...text.matchAll(/"@gwenjs\/platformer-2d(\/[^"]+)?"/g)].map(
      ([, entry = ""]) => `.${entry}`,
    );
    expect(named.length).toBeGreaterThan(5);
    expect([...new Set(named)].filter((entry) => !(entry in snapshot))).toEqual([]);
  });

  it.each([
    ["English", "guide/getting-started.md"],
    ["French", "fr/guide/getting-started.md"],
  ])("say how to install the kit, in %s", (_language, page) => {
    const text = readFileSync(path.join(docs, page), "utf8");
    expect(text).toContain("pnpm add @gwenjs/platformer-2d @gwenjs/physics2d\n");
    expect(text).toContain("  modules: [physics2d()],\n");
  });

  const novice = ["index.md", "guide/getting-started.md", "guide/ready-actors.md"];
  it.each(["README.md", ...novice.flatMap((page) => [`docs/${page}`, `docs/fr/${page}`])])(
    "%s shows the kit in one line before any other code",
    (page) => {
      const text = readFileSync(path.join(root, page), "utf8");
      const [, first] = /^```ts\n(.*?)^```$/ms.exec(text) ?? [];
      expect(first).toBe(`// gwen.config.ts
import { defineConfig } from "@gwenjs/app";
import platformer from "@gwenjs/platformer-2d/module";

export default defineConfig({
  modules: [platformer()],
});
`);
    },
  );

  it.each(["README.md", "docs/guide/getting-started.md", "docs/fr/guide/getting-started.md"])(
    "%s gives the context of the kit under its name",
    (page) => {
      const text = readFileSync(path.join(root, page), "utf8");
      const { name } = createPlatformerContext();
      expect(text).toMatch(new RegExp(`contexts: \\{\\s*"${name}": createPlatformerContext\\(`));
      // First with the line of the kit.
      expect(text).toContain('`platformer({ controls: { left: "KeyA" } })`');
      // `input()` refuses a list.
      expect(text).not.toMatch(/contexts: \[/);
    },
  );

  it.each(["api", "fr/api"])("%s/errors.md has the place that each error links to", (dir) => {
    const text = readFileSync(path.join(docs, dir, "errors.md"), "utf8");
    const codes = [...text.matchAll(/^### (PLATFORMER:\w+) \{#([\w-]+)\}$/gm)];
    expect(codes.map(([, code]) => code)).toEqual([
      "PLATFORMER:LEVEL_INVALID",
      "PLATFORMER:HERO_NOT_READY",
      "PLATFORMER:WORLD_INVALID",
      "PLATFORMER:WORLD_MOVE",
      "PLATFORMER:LDTK_INVALID",
    ]);
    for (const [, code = "", anchor = ""] of codes) expect(anchor).toBe(errorDocsAnchor(code));
  });

  it("have the same code in the tutorial in both languages, and each block says its file", () => {
    const [english = [], french = []] = ["guide", "fr/guide"].map((dir) => {
      const page = path.join(docs, dir, "your-first-platformer.md");
      const text = existsSync(page) ? readFileSync(page, "utf8") : "";
      const blocks = text.match(/^```ts\n.*?^```$/gms) ?? [];
      // The blocks `sh` are commands. A block of any other kind would be left out in silence.
      const fences = text.match(/^[ \t]*(```|~~~).*$/gm) ?? [];
      const opened = fences.filter((_, i) => i % 2 === 0);
      expect(opened.filter((line) => line !== "```ts" && line !== "```sh")).toEqual([]);
      return blocks;
    });
    expect(french).toEqual(english);
    // `scripts/e2e-game.mjs` writes each one in a new game, then `e2e/template.tutorial.pw.ts` plays it.
    expect(english.map((block) => /^```ts\n\/\/ (\S+)\n/.exec(block)?.[1])).toEqual([
      "src/levels/meadow.ts",
      "src/levels/meadow.ts",
      "src/levels/tower.ts",
      "src/world.ts",
      "src/actors/Bat.ts",
      "src/scenes/Level.ts",
    ]);
  });

  it.each(["guide", "fr/guide"])("%s: the code of the tutorial is under CC0 1.0", (dir) => {
    const text = readFileSync(path.join(docs, dir, "your-first-platformer.md"), "utf8");
    const licence = text.split(/^## Licence$/m)[1] ?? "";
    expect(licence).toContain("[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)");
    expect(licence).toContain("MPL-2.0");
    const readme = readFileSync(path.join(root, "README.md"), "utf8");
    expect(readme.split("\n## Licence\n")[1]).toContain(`(docs/${dir}/your-first-platformer.md)`);
  });

  it.each([
    ["guide", "Setting"],
    ["fr/guide", "Réglage"],
  ])("%s/move-a-hero.md gives the settings and their defaults", (dir, title) => {
    const text = readFileSync(path.join(docs, dir, "move-a-hero.md"), "utf8");
    const rows = tableOf(text, title).map(([name = "", value]) => [
      name.replaceAll("`", ""),
      Number(value),
    ]);
    expect(Object.fromEntries(rows)).toEqual(createPlatformerMotion().settings);
  });

  it.each([
    ["guide", "Move"],
    ["fr/guide", "Mouvement"],
  ])("%s/more-moves.md gives the priority of each move", (dir, title) => {
    const text = readFileSync(path.join(docs, dir, "more-moves.md"), "utf8");
    const rows = tableOf(text, title);
    expect(rows.map(([name = "", value]) => [name.replaceAll("`", ""), Number(value)])).toEqual([
      ["useDash", DASH],
      ["useLadder", LADDER],
      ["useWallSlide", WALL_SLIDE],
      ["useDoubleJump", DOUBLE_JUMP],
    ]);
  });
});
