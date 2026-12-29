// The files that `gwen eject` copies into a game. Run `pnpm build` first.
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { build } from "vite";
import { afterEach, describe, expect, it } from "vitest";
import { ejectActors } from "../scripts/eject.js";
import { root } from "./support/repo.js";

const read = (file: string) => (existsSync(file) ? readFileSync(file, "utf8") : "no file");
const json = (file: string) => JSON.parse(readFileSync(path.join(root, file), "utf8"));
const { version, gwen } = json("package.json");
const announced: Record<string, { file: string; from: string }> = gwen.eject ?? {};
/** The entries that hold ready actors, and nothing else. */
const READY = ["./actors", "./hud", "./player"];
const ready: string[][] = READY.flatMap((entry) =>
  json("public-api.snap.json")[entry].values.map((name: string) => [
    name,
    `@gwenjs/platformer-2d${entry.slice(1)}`,
  ]),
);

const folders: string[] = [];
afterEach(() => {
  for (const dir of folders.splice(0)) rmSync(dir, { recursive: true, force: true });
});
function folder(files: Record<string, string>): string {
  const dir = mkdtempSync(path.join(tmpdir(), "platformer-eject-"));
  folders.push(dir);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), text);
  }
  return dir;
}

describe("the files to copy into a game", () => {
  it("are there for each ready actor, with the entry that exports it today", () => {
    expect(ready.map(([name]) => name)).toContain("Hero");
    expect(Object.entries(announced).map(([name, { from }]) => [name, from])).toEqual(
      ready.sort(([a = ""], [b = ""]) => a.localeCompare(b)),
    );
  });

  it.each(ready)("%s: it says where it comes from, and has names of the game", (name) => {
    const text = read(path.join(root, announced[name]?.file ?? "dist/eject/none"));
    expect(text.split("\n")[0]).toBe(
      `// Copied from @gwenjs/platformer-2d ${version}. This file is yours: change what you want.`,
    );
    expect(text).toContain(`export const ${name} = defineActor(`);
    // The engine keeps one actor of a name: a game may have the one of the kit too.
    expect(text).not.toContain('"platformer:');
    expect(text).not.toContain("__PURE__");
  });

  it.each(ready)("%s: the copy says that it is under CC0 1.0", (name) => {
    const text = read(path.join(root, announced[name]?.file ?? "dist/eject/none"));
    expect(text.split("\n").slice(1, 4)).toEqual([
      "// SPDX-License-Identifier: CC0-1.0",
      "// Use it for anything, with no condition: https://creativecommons.org/publicdomain/zero/1.0/",
      "// The kit that it imports is under MPL-2.0.",
    ]);
  });

  it("are the ones that the README gives under CC0 1.0, with no other", () => {
    const licence = read(path.join(root, "README.md")).split("\n## Licence\n")[1] ?? "";
    const copies = licence.split("\n").find((line) => line.includes("`gwen eject` copies: ")) ?? "";
    const [, list = ""] = copies.split("`gwen eject` copies: ");
    expect([...list.matchAll(/`(\w+)`/g)].map(([, name]) => name)).toEqual(Object.keys(announced));
  });

  it("pass the lint, the format and the types of a game that has the kit", () => {
    const game = folder({
      "tsconfig.json": readFileSync(path.join(root, "fixtures/own-parts/tsconfig.json"), "utf8"),
      "gwen.config.ts": "export {};\n",
    });
    expect(existsSync(path.join(root, "dist/eject"))).toBe(true);
    cpSync(path.join(root, "dist/eject"), path.join(game, "src/actors"), { recursive: true });
    expect(readdirSync(path.join(game, "src/actors")).length).toBe(ready.length);
    const packages = path.join(game, "node_modules/@gwenjs");
    mkdirSync(packages, { recursive: true });
    symlinkSync(root, path.join(packages, "platformer-2d"), "dir");
    // What a game installs itself: no `@gwenjs/schema`.
    for (const name of ["app", "core", "physics2d", "vite"])
      symlinkSync(path.join(root, "node_modules/@gwenjs", name), path.join(packages, name), "dir");
    symlinkSync(path.join(root, "node_modules/vite"), path.join(game, "node_modules/vite"), "dir");
    const run = (bin: string, ...args: string[]) => {
      const { status, stdout } = spawnSync(path.join(root, "node_modules/.bin", bin), args, {
        cwd: game,
        encoding: "utf8",
      });
      return { bin, status, said: status === 0 ? "" : stdout };
    };
    const lint = ["--config", path.join(root, "oxlint.json"), "--deny-warnings", "src"];
    expect([run("oxlint", ...lint), run("oxfmt", "--check", "src"), run("tsc", "-p", ".")]).toEqual(
      ["oxlint", "oxfmt", "tsc"].map((bin) => ({ bin, status: 0, said: "" })),
    );
  });
});

describe("the build of a kit", () => {
  /** A kit whose hero holds these imports. */
  async function built(imports: string): Promise<string> {
    const kit = folder({
      "package.json": JSON.stringify({
        name: "@me/kit",
        version: "1.2.3",
        exports: { ".": {}, "./player": {}, "./package.json": "./package.json" },
        gwen: { eject: { Hero: { file: "./dist/eject/Hero.ts", from: "@me/kit/player" } } },
      }),
      "src/index.ts": `export { walk } from "./walk.js";\nexport type { Speed } from "./walk.js";\n`,
      "src/player.ts": `export { Hero } from "./hero.js";\n`,
      "src/walk.ts": `export type Speed = number;\nexport const walk = (speed: Speed) => speed;\nexport const run = walk;\n`,
      "src/hero.ts": `import { defineActor } from "#gwen/actor";\n${imports}
/** A hero. */
export const Hero = /* @__PURE__ */ defineActor("kit:hero", () => walk(1));\n`,
    });
    await build({
      root: kit,
      configFile: false,
      logLevel: "silent",
      build: {
        lib: { entry: path.join(kit, "src/player.ts"), formats: ["es"] },
        rollupOptions: { external: [/^@gwenjs\//, /^#gwen\//] },
      },
      plugins: [ejectActors(kit)],
    });
    return read(path.join(kit, "dist/eject/Hero.ts"));
  }

  it("gives the public entry of each name that the actor imports", async () => {
    const both = `import { emit } from "#gwen/core";\nimport { useHook } from "@gwenjs/core";
import { walk } from "./walk.js";\nimport type { Speed } from "./walk.js";`;
    expect(await built(both))
      .toBe(`// Copied from @me/kit 1.2.3. This file is yours: change what you want.
// SPDX-License-Identifier: CC0-1.0
// Use it for anything, with no condition: https://creativecommons.org/publicdomain/zero/1.0/
// The kit that it imports is under MPL-2.0.
import { emit, useHook } from "@gwenjs/core";
import { defineActor } from "@gwenjs/core/actor";
import { walk } from "@me/kit";
import type { Speed } from "@me/kit";

/** A hero. */
export const Hero = defineActor("hero", () => walk(1));
`);
  });

  it.each([
    ["a private part", `import { run as walk } from "./walk.js";`, "run", "./walk.js"],
    [
      "a package that a game may not have",
      `import { getCurrentScope as walk } from "@gwenjs/kit";`,
      "getCurrentScope",
      "@gwenjs/kit",
    ],
  ])("stops when an actor imports %s", async (_what, imports, name, from) => {
    await expect(built(imports)).rejects.toThrow(
      `Hero cannot be copied: no entry of @me/kit exports ${name}, that it imports from "${from}".`,
    );
  });
});
