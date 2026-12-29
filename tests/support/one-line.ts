import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { GwenApp, resolveGwenConfig } from "@gwenjs/app/resolve";
import { root } from "./repo.js";

/** The packages that every game of the kit has. */
const NEEDED = ["core", "kit", "physics2d", "schema"];
const ALL = ["camera2d", "input", "renderer-html"];
/** What a game that lists the modules itself imports. */
const LISTED = `import camera2d from "@gwenjs/camera2d/module";
import { bind, defineAction, defineInputContext, Keys } from "@gwenjs/input";
import input from "@gwenjs/input/module";
import { createPlatformerContext } from "@gwenjs/platformer-2d/controls";
import rendererHtml from "@gwenjs/renderer-html/module";
const Fire = defineAction("fire", { type: "button" });
const fire = defineInputContext("fire", { priority: 1, bindings: [bind(Fire, Keys.F)] });`;

/**
 * What GWEN makes of a `gwen.config.mjs`: `config` is what it exports. The game has the built kit and,
 * of the packages that it may not have, the ones of `installed` only. Run `pnpm build` first.
 */
export async function appOf(config: string, installed: readonly string[] = ALL): Promise<GwenApp> {
  const folder = realpathSync(mkdtempSync(path.join(tmpdir(), "platformer-2d-config-")));
  try {
    const packages = path.join(folder, "node_modules/@gwenjs");
    const kit = path.join(packages, "platformer-2d");
    mkdirSync(packages, { recursive: true });
    // A copy: a link leads to the packages of this repository, which has them all.
    for (const file of ["dist", "package.json"])
      cpSync(path.join(root, file), path.join(kit, file), { recursive: true });
    for (const name of [...NEEDED, ...installed])
      symlinkSync(path.join(root, "node_modules/@gwenjs", name), path.join(packages, name), "dir");
    writeFileSync(
      path.join(folder, "gwen.config.mjs"),
      `import { defineGwenModule } from "@gwenjs/kit/module";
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
    );
    const app = new GwenApp();
    await app.setupModules(await resolveGwenConfig(folder), { root: folder });
    return app;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** The options that the game gives to a plugin, `undefined` when it has none. */
export function optionsOf(app: GwenApp, name: string): Record<string, unknown> | undefined {
  const options = app.pluginDeclarations.find((plugin) => plugin.export === name)?.options;
  return typeof options === "object" && options !== null
    ? Object.fromEntries(Object.entries(options))
    : undefined;
}
