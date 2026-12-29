/** `template/`: the game that `gwen init --preset platformer-2d` writes. `e2e/template.pw.ts` plays it. */
import { createHash } from "node:crypto";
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
const CC0 = path.join("LICENSES", "CC0-1.0.txt");
interface Manifest {
  readonly files: string[];
  readonly peerDependencies: Record<string, string>;
  readonly dependencies: Record<string, string>;
  readonly devDependencies: Record<string, string>;
}

describe("the template", () => {
  it("has files of less than 40 lines, for a beginner", () => {
    const texts = files.filter((file) => file !== CC0 && !/\.(png|wav)$/.test(file));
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

  it("lists its modules in one line, the one of the kit", () => {
    const config = textOf("gwen.config.ts");
    expect(config).toContain("  modules: [platformer()],\n");
    expect([...config.matchAll(/from "(.+)"/g)].map(([, from]) => from)).toEqual([
      "@gwenjs/app",
      "@gwenjs/platformer-2d/module",
    ]);
  });

  it("says the keys", () => {
    const readme = textOf("README.md");
    expect(readme).toMatch(/arrows run/);
    expect(readme).toMatch(/space bar.*jumps/);
  });

  it("carries the official text of CC0 1.0, and nothing that says another licence", () => {
    // https://creativecommons.org/publicdomain/zero/1.0/legalcode.txt
    expect(createHash("sha256").update(textOf(CC0)).digest("hex")).toBe(
      "a2010f343487d3f7618affe54f789f5487602331c0a8d03f49e9a7c547cf0499",
    );
    const others = files.filter((file) => file !== CC0 && !/\.(png|wav)$/.test(file));
    const other =
      /\b([AL]?GPL|MPL|MIT|BSD|ISC|Apache|CC[- ]BY|SPDX|copyright|rights reserved)\b|"license"/i;
    expect(others.filter((file) => other.test(textOf(file)))).toEqual([]);
    // A `LICENSE` at the root of the new game would be the one of the game of the player.
    expect(files.filter((file) => /licen[cs]e|copying|notice/i.test(file))).toEqual([CC0]);
  });

  it("is given for anything, by its own README and by the one of the kit", () => {
    const all = "its code, its pictures, its sounds and its levels";
    expect(textOf("README.md")).toMatch(
      new RegExp(`${all}.*CC0 1\\.0.*for anything, with no condition`),
    );
    expect(textOf("README.md")).toContain("https://creativecommons.org/publicdomain/zero/1.0/");
    const kit = readFileSync(path.join(root, "README.md"), "utf8");
    const licence = kit.split("\n## Licence\n")[1] ?? "";
    expect(licence).toMatch(/^The kit is under \[MPL-2\.0\]\(LICENSE\)/m);
    expect(licence).toMatch(
      /under \[CC0 1\.0\]\(template\/LICENSES\/CC0-1\.0\.txt\).*for anything, with no condition/,
    );
    // For npm: the two licences of what the package holds.
    const { license } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
    expect(license).toBe("MPL-2.0 AND CC0-1.0");
    // What the CC0 does not reach.
    expect(licence).toMatch(
      /^All the rest of the package is under MPL-2\.0: what these files import from the kit, and the sources of the ready actors/m,
    );
    expect(licence).toMatch(new RegExp(`^- .*\`template/\`.*: ${all}`, "m"));
  });
});
