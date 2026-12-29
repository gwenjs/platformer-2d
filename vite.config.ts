import { resolve } from "node:path";
import { engineEntryAliases } from "@gwenjs/vite";
import { defineConfig } from "vite";
import type { Plugin } from "vite";
import dts from "vite-plugin-dts";
import { ejectActors } from "./scripts/eject.js";

const entries = engineEntryAliases();

/**
 * vite-plugin-dts turns an alias into a relative path (`../@gwenjs/core`). The declarations keep
 * the `#gwen/<x>` ids instead, and this rewrites each one to its core module.
 */
function coreSpecifiers(content: string): string {
  return content.replace(/(["'])(#gwen\/[^"']+)\1/g, (whole, quote: string, id: string) => {
    const row = entries.find((entry) => entry.find.test(id));
    return row === undefined ? whole : `${quote}${row.replacement}${quote}`;
  });
}

/**
 * `dist` runs in builds that do not define `__GWEN_DEV__` too, such as the tests of a game. As the
 * packages of GWEN do (`scripts/lib-dev-guard.ts`), it then asks `NODE_ENV`.
 */
const devGuard: Plugin = {
  name: "platformer-2d:dev-guard",
  apply: "build",
  enforce: "pre",
  transform: (code) =>
    code.replace(
      /\b__GWEN_DEV__\b/g,
      '(typeof __GWEN_DEV__ !== "undefined" ? __GWEN_DEV__ : globalThis.process?.env?.NODE_ENV !== "production")',
    ),
};

export default defineConfig({
  plugins: [
    devGuard,
    ejectActors(import.meta.dirname),
    dts({
      include: ["src"],
      outDir: "dist",
      rollupTypes: false,
      entryRoot: "src",
      pathsToAliases: false,
      aliasesExclude: entries.map((entry) => entry.find),
      beforeWriteFile: (filePath, content) => ({ filePath, content: coreSpecifiers(content) }),
    }),
  ],
  resolve: { alias: engineEntryAliases() },
  build: {
    lib: {
      entry: {
        index: resolve(import.meta.dirname, "src/index.ts"),
        actors: resolve(import.meta.dirname, "src/actors.ts"),
        controls: resolve(import.meta.dirname, "src/controls.ts"),
        hud: resolve(import.meta.dirname, "src/hud.ts"),
        ldtk: resolve(import.meta.dirname, "src/ldtk.ts"),
        looks: resolve(import.meta.dirname, "src/looks.ts"),
        module: resolve(import.meta.dirname, "src/module.ts"),
        player: resolve(import.meta.dirname, "src/player.ts"),
        world: resolve(import.meta.dirname, "src/world.ts"),
      },
      formats: ["es"],
      fileName: (_format, entryName) => `${entryName}.js`,
    },
    rollupOptions: {
      // The entries of a renderer: the build of the game links them. The alias above gives the ones of core.
      // `./ldtk` runs in Node.
      external: [/^@gwenjs\//, /^#gwen\/(visual|hud)$/, /^node:/],
      // One file for each source: what the build of a game writes after an actor keeps its file only.
      output: { preserveModules: true, preserveModulesRoot: "src" },
    },
  },
});
