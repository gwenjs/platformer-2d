import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gwen } from "@gwenjs/vite";
import { build } from "vite";
import type { Plugin } from "vite";
import { installKit } from "./installed.js";

const ALL = ["camera2d", "input", "renderer-html"];
/** What a game that lists the modules itself imports. */
const LISTED = `import camera2d from "@gwenjs/camera2d/module";
import { bind, defineAction, defineInputContext, Keys } from "@gwenjs/input";
import input from "@gwenjs/input/module";
import { createPlatformerContext } from "@gwenjs/platformer-2d/controls";
import rendererHtml from "@gwenjs/renderer-html/module";
const Fire = defineAction("fire", { type: "button" });
const fire = defineInputContext("fire", { priority: 1, bindings: [bind(Fire, Keys.F)] });`;

/** A plugin that the game starts, as the entry of its build says it. */
export interface Started {
  readonly name: string;
  readonly from: string;
  readonly options: Record<string, unknown> | undefined;
}

/** What a build made of a game. */
export interface Built {
  /** In the order of the entry. */
  readonly plugins: readonly Started[];
  /** The files that `#gwen/visual` and `#gwen/hud` are in the game, `undefined` with no renderer. */
  readonly visual: string | undefined;
  readonly hud: string | undefined;
}

/** The plugins of an entry: `import { A as _gwenPlugin1 } from "a"`, then `use(_gwenPlugin1({…}))`. */
function startedBy(entry: string): Started[] {
  const uses = /^ {2}await engine\.use\((_gwenPlugin\d+)\((.*)\)\);$/gm;
  const started = [...entry.matchAll(uses)].map(([, local = "", options = ""]) => {
    const [, name, from] =
      new RegExp(`import \\{ (\\w+) as ${local} \\} from "(.+)";`).exec(entry) ?? [];
    if (!name || !from) throw new Error(`${local} has no import in the entry:\n${entry}`);
    return { name, from, options: options === "" ? undefined : JSON.parse(options) };
  });
  // Every game has physics2d: with no plugin at all, the entry is not written as it is read here.
  if (started.length === 0) throw new Error(`No plugin is read in the entry:\n${entry}`);
  return started;
}

/** A game with no renderer has no such file: it is refused only when it imports it. */
function ifNone(error: unknown): undefined {
  const cause = error instanceof Error ? error.cause : undefined;
  if (!String(cause).includes("has no implementation")) throw error;
}

/**
 * Builds a game with `gwen()`: `config` is what its `gwen.config.mjs` exports. The game has the built
 * kit and, of the packages that it may not have, the ones of `installed` only. Run `pnpm build` first.
 */
export const gameOf = (config: string, installed: readonly string[] = ALL): Promise<Built> =>
  make(config, installed, true);

/**
 * The same game, with all the packages, built up to its entry: for a test that reads what the config
 * gives. GWEN then does not parse the modules that the entry loads, where most of the time of a build
 * goes. `gameOf` builds the whole game: `packages.test.ts` does it, and `module.test.ts` with a setting.
 */
export const entryOf = (config: string): Promise<Built> => make(config, ALL, false);

async function make(config: string, installed: readonly string[], whole: boolean): Promise<Built> {
  const folder = realpathSync(mkdtempSync(path.join(tmpdir(), "platformer-2d-config-")));
  let entry = "";
  const links: (string | undefined)[] = [];
  const reader: Plugin = {
    name: "test:reader",
    enforce: "pre",
    async buildStart() {
      const level = path.join(folder, "src/scenes/Level.ts");
      for (const name of ["#gwen/visual", "#gwen/hud"]) {
        const found = await this.resolve(name, level).catch(ifNone);
        if (found === null) throw new Error(`${name} is given by a file that is not there.`);
        links.push(found?.id.replace(/^.*\/node_modules\//, "").replace(folder, ""));
      }
    },
    transform(code, id) {
      if (!id.endsWith("/@gwenjs/gwen-entry")) return undefined;
      entry = code;
      return whole ? undefined : { code: "", map: null };
    },
  };
  try {
    installKit(folder, installed);
    const files = {
      "index.html": `<script type="module" src="/@gwenjs/gwen-entry"></script>`,
      "three.ts": "export {};",
      "gwen.config.mjs": `import { defineGwenModule } from "@gwenjs/kit/module";
import physics2d from "@gwenjs/physics2d/module";
import platformer from "@gwenjs/platformer-2d/module";
${installed === ALL ? LISTED : ""}
/** Another renderer. */
const three = defineGwenModule({
  meta: { name: "three" },
  implements: { visual: "/three.ts" },
  setup: () => undefined,
});
export default ${config};`,
    };
    for (const [file, text] of Object.entries(files)) writeFileSync(path.join(folder, file), text);
    await build({
      root: folder,
      configFile: false,
      logLevel: "silent",
      plugins: [gwen({ root: folder }), reader],
      build: { write: false, minify: false },
    });
    const [visual, hud] = links;
    return { plugins: startedBy(entry), visual, hud };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** The options that the game gives to a plugin, `undefined` when it has none. */
export const optionsOf = (game: Built, name: string): Started["options"] =>
  game.plugins.find((plugin) => plugin.name === name)?.options;
