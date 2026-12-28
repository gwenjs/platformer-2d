import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createPlatformerMotion, PlatformerHooks } from "../src/index.js";
import { createPlatformerContext } from "../src/player.js";
import { touching } from "./support/groups.js";
import { root } from "./support/repo.js";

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
const names = Object.values(snapshot).flatMap(({ values, types }) => [...values, ...types]);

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
    const events = Object.keys(PlatformerHooks);
    expect(
      [...entries, ...names, ...events].filter((name) => !text.includes(`\`${name}\``)),
    ).toEqual([]);
  });

  it.each([
    ["English", "guide/getting-started.md"],
    ["French", "fr/guide/getting-started.md"],
  ])("say how to install the kit, in %s", (_language, page) => {
    const text = readFileSync(path.join(docs, page), "utf8");
    expect(text).toContain("pnpm add @gwenjs/platformer-2d @gwenjs/physics2d\n");
    expect(text).toContain("  modules: [physics2d()],\n");
  });

  it.each(["README.md", "docs/guide/getting-started.md", "docs/fr/guide/getting-started.md"])(
    "%s says what each group touches",
    (page) => {
      const cells = (cell = ""): string[] =>
        [...cell.matchAll(/`(\w+)`/g)].map(([, name = ""]) => name);
      const rows = readFileSync(path.join(root, page), "utf8")
        .split("\n")
        .filter((line) => /^\| `\w+` \|/.test(line))
        .map((line) => line.split("|").slice(1, -1))
        .map((row) => [cells(row[0])[0], cells(row.at(-1))]);
      expect(Object.fromEntries(rows)).toEqual(touching());
    },
  );

  it.each(["README.md", "docs/guide/getting-started.md", "docs/fr/guide/getting-started.md"])(
    "%s gives the context of the kit under its name",
    (page) => {
      const text = readFileSync(path.join(root, page), "utf8");
      const { name } = createPlatformerContext();
      expect(text).toMatch(new RegExp(`contexts: \\{\\s*"${name}": createPlatformerContext\\(`));
      // `input()` refuses a list.
      expect(text).not.toMatch(/contexts: \[/);
    },
  );

  it.each(["guide", "fr/guide"])(
    "%s/move-a-hero.md gives the settings and their defaults",
    (dir) => {
      const text = readFileSync(path.join(docs, dir, "move-a-hero.md"), "utf8");
      const rows = [...text.matchAll(/^\| `(\w+)` \| ([\d.]+) \|/gm)];
      expect(Object.fromEntries(rows.map(([, name, value]) => [name, Number(value)]))).toEqual(
        createPlatformerMotion().settings,
      );
    },
  );
});
