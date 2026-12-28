// What the TypeScript of a game says of a world and of its doors. Run `pnpm build` first.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";
import { root } from "./support/repo.js";

const TSC = path.join(root, "node_modules/typescript/bin/tsc");
const OPTIONS = "--ignoreConfig --noEmit --strict --skipLibCheck --module esnext --target es2022";

/** What `tsc` says of a game with this file, and maybe a `world.json`. */
function compile(code: string, json = {}): string {
  const game = mkdtempSync(path.join(tmpdir(), "platformer-2d-types-"));
  try {
    const modules = path.join(game, "node_modules/@gwenjs");
    mkdirSync(modules, { recursive: true });
    symlinkSync(root, path.join(modules, "platformer-2d"), "dir");
    for (const name of ["core", "schema"])
      symlinkSync(path.join(root, "node_modules/@gwenjs", name), path.join(modules, name), "dir");
    writeFileSync(path.join(game, "game.ts"), code);
    writeFileSync(path.join(game, "world.json"), JSON.stringify(json));
    const options = [...OPTIONS.split(" "), "--moduleResolution", "bundler", "--resolveJsonModule"];
    return spawnSync(process.execPath, [TSC, ...options, "game.ts"], {
      cwd: game,
      encoding: "utf8",
    }).stdout;
  } finally {
    rmSync(game, { recursive: true, force: true });
  }
}

/** A game with this one import of the kit, that listens to a door. */
const listens = (entry: string): string => `import type {} from "@gwenjs/platformer-2d${entry}";
import { useHook } from "@gwenjs/core";
import type { EntityId } from "@gwenjs/schema";
useHook("platformer:door", (door, hero) => {
  const ids: [EntityId, EntityId] = [door, hero];
  return void ids;
});
`;

it.each(["/world", "/actors"])("one import of %s: the game knows `platformer:door`", (entry) => {
  expect(compile(listens(entry))).toBe("");
});

it("one import of the main entry: it does not", () => {
  expect(compile(listens(""))).toContain('"platformer:door"');
});

const LEVELS = `import { defineWorld } from "@gwenjs/platformer-2d/world";
const at = [0, 0];
const cave = { hero: { at }, blocks: [] };
const forest = { ...cave, places: { gate: at, well: at } };
`;
it.each([
  ["the start", 'start: "cav", doors: []', "cave"],
  ["the level of a door", 'start: "cave", doors: [{ from: "cav", at, to: "forest" }]', "cave"],
  ["where it leads", 'start: "cave", doors: [{ from: "cave", at, to: "forst" }]', "forest"],
  ["its place", 'start: "cave", doors: [{ from: "cave", at, to: "forest", place: "gat" }]', "gate"],
])("a mistake in %s: the error gives the right name", (_what, wrong, right) => {
  const said = compile(`${LEVELS}defineWorld({ levels: { cave, forest }, ${wrong} });`);
  expect(said).toContain(`Did you mean '"${right}"'?`);
});

it("a wrong level and its place: one error, the one of the level", () => {
  const said = compile(`${LEVELS}defineWorld({ start: "cave", levels: { cave, forest },
  doors: [{ from: "cave", at, to: "forst", place: "gate" }] });`);
  expect(said.match(/error/g)).toHaveLength(1);
});

it("a wrong name in what stays", () => {
  const said = compile(`${LEVELS}defineWorld({ start: "cave", levels: { cave, forest }, doors: [],
  keep: { coin: false } });`);
  expect(said).toContain("'coin'");
});

it("the settings of a world: a number each, with their names", () => {
  const world = (settings: string) =>
    compile(
      `${LEVELS}defineWorld({ start: "cave", levels: { cave, forest }, doors: [], ${settings} });`,
    );
  expect(world("gravity: 900, run: 200")).toBe("");
  expect(world('gravity: "900"')).toContain("'string'");
  expect(world("gravty: 900")).toContain("'gravty'");
});

it("how far a hero falls: a number, true or false, as in a JSON file", () => {
  const world = (fall: string) =>
    compile(`${LEVELS}const fall = ${fall};
defineWorld({ start: "cave", levels: { cave, forest: { ...forest, fall } }, doors: [], fall });`);
  expect([world("50"), world("at.length > 1")]).toEqual(["", ""]);
  expect(world('"far"')).toContain("'string'");
});

it("a level that is there sometimes, in a game with no strict optional keys", () => {
  const some = `const more = at.length > 1 ? { forest } : {};
defineWorld({ start: "cave", levels: { cave, ...more },
  doors: [{ from: "cave", at, to: "forest", place: "gate" }] });`;
  expect(compile(LEVELS + some)).toBe("");
});

/** The names that an editor offers at the first empty text of this file. */
function offered(code: string): string[] {
  const file = path.join(root, "tests/offered.ts");
  const service = ts.createLanguageService({
    getCompilationSettings: () => ({
      strict: true,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
    }),
    getScriptFileNames: () => [file],
    getScriptVersion: () => "0",
    getScriptSnapshot(name) {
      const text = name === file ? code : ts.sys.readFile(name);
      return text === undefined ? undefined : ts.ScriptSnapshot.fromString(text);
    },
    getCurrentDirectory: () => root,
    getDefaultLibFileName: ts.getDefaultLibFilePath,
    fileExists: (name) => name === file || ts.sys.fileExists(name),
    readFile: ts.sys.readFile,
  });
  try {
    const offers = service.getCompletionsAtPosition(file, code.indexOf('""') + 1, {});
    return (offers?.entries ?? []).map(({ name }) => name).sort();
  } finally {
    service.dispose();
  }
}
it.each([
  ["the start", 'start: ""', ["cave", "forest"]],
  ["the level of a door", 'start: "cave", doors: [{ from: "" }]', ["cave", "forest"]],
  ["where it leads", 'start: "cave", doors: [{ from: "cave", to: "" }]', ["cave", "forest"]],
  [
    "its place",
    'start: "cave", doors: [{ from: "cave", to: "forest", place: "" }]',
    ["gate", "well"],
  ],
])("while the author writes %s, the editor offers the names", (_what, written, names) => {
  expect(offered(`${LEVELS}defineWorld({ levels: { cave, forest }, ${written} });`)).toEqual(names);
});

it("a place in a level that has none: the error does not offer it", () => {
  const said = compile(`${LEVELS}const tower = { ...cave, places: { top: at } };
defineWorld({ start: "cave", levels: { cave, tower },
  doors: [{ from: "tower", at, to: "cave", place: "top" }] });`);
  expect(said).toContain("error TS2322");
  expect(said).not.toContain('"top"');
});

it("a game that has its list of scenes: a world in JSON names them, with no cast", () => {
  const level = { hero: { at: [0, 0] }, blocks: [] };
  const json = {
    start: "cave",
    levels: { cave: level },
    doors: [{ from: "cave", at: [0, 0], to: "cave" }],
    scene: "Play",
    scenes: { cave: "Boss" },
  };
  const scenes = `import type {} from "@gwenjs/schema";
declare module "@gwenjs/schema" {
  interface GwenSceneRegistry { Play: { params: undefined }; Boss: { params: undefined } }
}
`;
  const said = compile(
    `${scenes}${LEVELS}import json from "./world.json";
defineWorld(json);
defineWorld({ start: "cave", levels: { cave }, doors: [], scene: "Pay" });`,
    json,
  );
  // The second one shows that the list is read.
  expect(said.match(/error/g)).toHaveLength(1);
  expect(said).toContain(`Did you mean '"Play"'?`);
});
