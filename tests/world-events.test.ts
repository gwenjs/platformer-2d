// The event of a door, for the TypeScript of a game that imports one entry. Run `pnpm build` first.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { root } from "./support/repo.js";

const TSC = path.join(root, "node_modules/typescript/bin/tsc");
const OPTIONS = "--ignoreConfig --noEmit --strict --skipLibCheck --module esnext --target es2022";

/** What `tsc` says of a game with this one import, that listens to a door. */
function compile(entry: string): string {
  const game = mkdtempSync(path.join(tmpdir(), "platformer-2d-types-"));
  try {
    const modules = path.join(game, "node_modules/@gwenjs");
    mkdirSync(modules, { recursive: true });
    symlinkSync(root, path.join(modules, "platformer-2d"), "dir");
    for (const name of ["core", "schema"])
      symlinkSync(path.join(root, "node_modules/@gwenjs", name), path.join(modules, name), "dir");
    writeFileSync(
      path.join(game, "game.ts"),
      `import type {} from "@gwenjs/platformer-2d${entry}";
import { useHook } from "@gwenjs/core";
import type { EntityId } from "@gwenjs/schema";
useHook("platformer:door", (door, hero) => {
  const ids: [EntityId, EntityId] = [door, hero];
  return void ids;
});
`,
    );
    const options = [...OPTIONS.split(" "), "--moduleResolution", "bundler"];
    return spawnSync(process.execPath, [TSC, ...options, "game.ts"], {
      cwd: game,
      encoding: "utf8",
    }).stdout;
  } finally {
    rmSync(game, { recursive: true, force: true });
  }
}

it.each(["/world", "/actors"])("one import of %s: the game knows `platformer:door`", (entry) => {
  expect(compile(entry)).toBe("");
});

it("one import of the main entry: it does not", () => {
  expect(compile("")).toContain('"platformer:door"');
});
