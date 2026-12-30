// The packages of the games of the tests, as the check of GWEN reads them. Run `pnpm build` first.
import { globSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { readPackageIssues } from "@gwenjs/app/resolve";
import { afterEach, describe, expect, it } from "vitest";
import { KIT, ofFixture, ofStack } from "../scripts/game-manifest.mjs";
import { installKit } from "./support/installed.js";
import { root } from "./support/repo.js";

const json = (file: string) => JSON.parse(readFileSync(path.join(root, file), "utf8"));
const { devDependencies: versions } = json("package.json");
/** The plugin that every game of the kit has. */
const PHYSICS = "@gwenjs/physics2d";
const games = globSync("fixtures/**/package.json", {
  cwd: root,
  exclude: (name) => name === "node_modules",
}).sort();
const ofGwen = (packages: Record<string, string>) =>
  Object.entries(packages).filter(([name]) => name.startsWith("@gwenjs/"));

describe("a game of the browser tests", () => {
  it("has its list in fixtures/: there are nine", () => {
    expect(games).toHaveLength(9);
  });

  // The versions of today are out of the ranges of the kit. The check of GWEN (gwenjs/gwen#2062) is to
  // refuse one that the game asks by its number, and not one that it chose, by a file, a link or a tag.
  it.each(games)("%s takes each package of GWEN from the stack, by its tag", (file) => {
    const game = json(file);
    const packages = ofFixture(game, "kit.tgz", versions);
    const { [KIT]: kit, ...others } = Object.fromEntries(ofGwen(packages));
    expect(kit).toBe(game.kit === false ? undefined : "file:./kit.tgz");
    const listed = ofGwen(game.dependencies ?? {}).map(([name]) => name);
    expect(Object.keys(others)).toEqual(expect.arrayContaining([PHYSICS, ...listed]));
    expect(Object.entries(others).filter(([, spec]) => spec !== "integration")).toEqual([]);
  });

  it("keeps the versions of the other packages", () => {
    const packages = ofFixture(json("fixtures/own-parts/package.json"), "kit.tgz", versions);
    expect(packages).toMatchObject({
      howler: "2.2.4",
      typescript: versions["typescript"],
      vite: versions["vite"],
    });
  });

  it("template takes its packages of GWEN by the same tag", () => {
    const { dependencies, devDependencies } = json("template/package.json");
    const packages = ofStack({ ...dependencies, ...devDependencies }, "kit.tgz");
    const { [KIT]: kit, ...others } = Object.fromEntries(ofGwen(packages));
    expect(kit).toBe("file:./kit.tgz");
    expect(Object.keys(others)).toEqual(expect.arrayContaining([PHYSICS, "@gwenjs/cli"]));
    expect(new Set(Object.values(others))).toEqual(new Set(["integration"]));
  });
});

describe("a game of the unit tests", () => {
  const folders: string[] = [];
  afterEach(() => {
    for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
  });
  const gameWith = (more?: string[]) => {
    const folder = realpathSync(mkdtempSync(path.join(tmpdir(), "platformer-2d-packages-")));
    folders.push(folder);
    installKit(folder, more);
    const packages: Record<string, string> = JSON.parse(
      readFileSync(path.join(folder, "package.json"), "utf8"),
    ).dependencies;
    const missing = readPackageIssues(folder, [KIT])
      .filter(({ problem }) => problem.kind !== "range")
      .map((issue) => [issue.package, issue.problem.kind, issue.optional]);
    return {
      missing,
      byNumber: Object.entries(packages).filter(([, spec]) => !spec.startsWith("link:")),
    };
  };

  it("lists each package that it has, by a link", () => {
    expect(gameWith(["camera2d", "input", "renderer-html"])).toEqual({ missing: [], byNumber: [] });
  });

  it("misses only the packages that a game may not have", () => {
    expect(gameWith().missing).toEqual([
      ["@gwenjs/camera2d", "missing", true],
      ["@gwenjs/input", "missing", true],
      ["@gwenjs/renderer-html", "missing", true],
    ]);
  });
});
