import { readdirSync } from "node:fs";
import path from "node:path";
import { gwen } from "@gwenjs/vite";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const root = import.meta.dirname;
const copies = path.join(root, "dist/eject");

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
    return /\/src\/(actors|hud|player)\.js$/.test(id) ? "\0ejected" : undefined;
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
  root: path.join(root, "tests"),
  plugins: [...plugins, gwen()],
  define: { __GWEN_DEV__: "true" },
  test: {
    name,
    environment: "node",
    // The plugins import `#gwen/*`, which only Vite resolves.
    server: { deps: { inline: [/@gwenjs\//] } },
    include,
  },
});

const READY = "actors,boxes,door,level-placed,looks,respawn,score-text";

/**
 * The real WASM of physics2d, through a real engine. The tests of the ready actors run again with the
 * files that a game ejects: run `pnpm build` first.
 */
export default defineConfig({
  test: {
    projects: [
      project("wasm", ["**/*.wasm.test.ts"]),
      project("ejected", [`{${READY}}.wasm.test.ts`, "ejected/*.test.ts"], [ejected]),
    ],
  },
});
