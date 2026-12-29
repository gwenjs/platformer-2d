/** `template/`: the game that `gwen init --preset platformer-2d` writes. `e2e/template.pw.ts` plays it. */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { root } from "./support/repo.js";

const template = path.join(root, "template");
const files = existsSync(template)
  ? readdirSync(template, { recursive: true, encoding: "utf8" }).filter((file) =>
      statSync(path.join(template, file)).isFile(),
    )
  : [];
const textOf = (file: string) =>
  files.includes(file) ? readFileSync(path.join(template, file), "utf8") : "";
interface Manifest {
  readonly files: string[];
  readonly peerDependencies: Record<string, string>;
  readonly dependencies: Record<string, string>;
  readonly devDependencies: Record<string, string>;
}

describe("the template", () => {
  it("has files of less than 40 lines, for a beginner", () => {
    const texts = files.filter((file) => !/\.(png|wav)$/.test(file));
    expect(texts).toContain(path.join("src", "scenes", "Level.ts"));
    const long = texts.map((file) => [file, textOf(file).trimEnd().split("\n").length] as const);
    expect(long.filter(([, lines]) => lines >= 40)).toEqual([]);
  });

  it("asks for the packages of GWEN that the kit works with", () => {
    const kit: Manifest = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
    const game: Manifest = JSON.parse(textOf("package.json") || "{}");
    const asked = { ...game.devDependencies, ...game.dependencies };
    const shared = Object.keys(kit.peerDependencies).filter((name) => name in asked);
    expect(shared).toContain("@gwenjs/physics2d");
    for (const name of shared)
      expect([name, asked[name]]).toEqual([name, kit.peerDependencies[name]]);
  });

  it("says the keys, and the licence of the pictures and the sounds", () => {
    const readme = textOf("README.md");
    expect(readme).toMatch(/arrows run/);
    expect(readme).toMatch(/space bar.*jumps/);
    expect(readme).toMatch(/pictures and the sounds .*public domain/);
    expect(readme).toContain("https://creativecommons.org/publicdomain/zero/1.0/");
  });
});
