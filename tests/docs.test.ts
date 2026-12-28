import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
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
  ])("name every public name and every entry, in %s", (_language, dir) => {
    const text = textOf(dir);
    const entries = Object.keys(snapshot).map((entry) => `@gwenjs/platformer-2d${entry.slice(1)}`);
    expect([...entries, ...names].filter((name) => !text.includes(`\`${name}\``))).toEqual([]);
  });
});
