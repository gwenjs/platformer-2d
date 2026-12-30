// The packages of the games of the tests: GWEN refuses to build a game that misses one. Run `pnpm build` first.
import { globSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { KIT, ofFixture, ofStack } from "../scripts/game-manifest.mjs";
import { installKit } from "./support/installed.js";
import { gameOf } from "./support/one-line.js";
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
  it("has its list in fixtures/: there are ten", () => {
    expect(games).toHaveLength(10);
  });

  // The versions of today are out of the ranges of the kit. GWEN refuses one that the game asks by its
  // number, and not one that it chose, by a file, a link or a tag.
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
  const OPTIONAL = { camera: "camera2d", input: "input", renderer: "renderer-html" };

  // The build does not say this: it takes a number too, when it is in the range of the kit.
  it("lists each package that it has, by a link", () => {
    const folder = mkdtempSync(path.join(tmpdir(), "platformer-2d-packages-"));
    try {
      installKit(folder, Object.values(OPTIONAL));
      const { dependencies } = JSON.parse(readFileSync(path.join(folder, "package.json"), "utf8"));
      const names = readdirSync(path.join(folder, "node_modules/@gwenjs"));
      expect(names).toEqual(expect.arrayContaining(["physics2d", ...Object.values(OPTIONAL)]));
      expect(dependencies).toEqual(
        Object.fromEntries(
          names.map((name) => [`@gwenjs/${name}`, `link:./node_modules/@gwenjs/${name}`]),
        ),
      );
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("is built when it has all its packages", async () => {
    const { plugins } = await gameOf("{ modules: [platformer()] }");
    expect(plugins.map(({ from }) => from)).toEqual(
      expect.arrayContaining(Object.values(OPTIONAL).map((name) => `@gwenjs/${name}`)),
    );
  });

  it.each(Object.entries(OPTIONAL))(
    "may not have the package of `%s`: it is built with this slot off, and only so",
    async (slot, missing) => {
      const others = Object.values(OPTIONAL).filter((name) => name !== missing);
      const off = await gameOf(
        `{ modules: [platformer({ modules: { ${slot}: false } })] }`,
        others,
      );
      expect(off.plugins.map(({ from }) => from)).not.toContain(`@gwenjs/${missing}`);
      await expect(gameOf("{ modules: [platformer()] }", others)).rejects.toThrow(
        `"${KIT}" needs "@gwenjs/${missing}", which your package.json does not list`,
      );
    },
  );
});
