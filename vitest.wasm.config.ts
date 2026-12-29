import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { gwen } from "@gwenjs/vite";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const root = import.meta.dirname;
const tests = path.join(root, "tests");
const copies = path.join(root, "dist/eject");
/** Where the kit exports its ready actors. */
const READY = /\/src\/(actors|hud|player)\.js\b/;

/**
 * Gives the files of `gwen eject` to the tests of the ready actors, in place of `src/actors.ts`,
 * `src/hud.ts` and `src/player.ts`. The kit that these files import is the one of `src`.
 */
const ejected: Plugin = {
  name: "platformer-2d:ejected",
  enforce: "pre",
  resolveId(id, importer = "") {
    if (importer.startsWith(copies)) {
      const [, entry] = /^@gwenjs\/platformer-2d(?:\/(.+))?$/.exec(id) ?? [];
      return id.startsWith("@gwenjs/platformer-2d")
        ? path.join(root, `src/${entry ?? "index"}.ts`)
        : undefined;
    }
    return READY.test(id) ? "\0ejected" : undefined;
  },
  load: (id) =>
    id === "\0ejected"
      ? readdirSync(copies)
          .map((file) => `export * from ${JSON.stringify(path.join(copies, file))};`)
          .join("\n")
      : undefined,
};

/** Files of `tests/` in the project of `tests/gwen.config.ts`. */
export const project = (name: string, include: string[], plugins: Plugin[] = []) => ({
  root: tests,
  plugins: [...plugins, gwen({ root: tests })],
  define: { __GWEN_DEV__: "true" },
  test: {
    name,
    environment: "node",
    // The plugins import `#gwen/*`, which only Vite resolves.
    server: { deps: { inline: [/@gwenjs\//] } },
    include,
  },
});

/** The tests that import a ready actor. */
const ofReady = readdirSync(tests).filter(
  (file) =>
    file.endsWith(".wasm.test.ts") && READY.test(readFileSync(path.join(tests, file), "utf8")),
);

/**
 * The real WASM of physics2d, through a real engine. The tests of the ready actors run again with the
 * files that a game ejects: run `pnpm build` first.
 */
export default defineConfig({
  test: {
    projects: [
      project("wasm", ["**/*.wasm.test.ts"]),
      project("ejected", [...ofReady, "ejected/*.test.ts"], [ejected]),
    ],
  },
});
