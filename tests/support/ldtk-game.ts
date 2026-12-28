import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { GwenApp, resolveGwenConfig } from "@gwenjs/app/resolve";
import { build } from "vite";
import type { Plugin } from "vite";
import type { LdtkOptions } from "../../src/ldtk.js";
import { root } from "./repo.js";

export const TYPES = ".gwen/types/ldtk.d.ts";

/** The folder of a game, with these files. `dispose` removes it. */
export class LdtkGame {
  readonly folder = mkdtempSync(path.join(tmpdir(), "platformer-2d-ldtk-"));

  constructor(files: Readonly<Record<string, string>>) {
    for (const [file, text] of Object.entries(files)) this.write(file, text);
    const modules = path.join(this.folder, "node_modules/@gwenjs");
    mkdirSync(modules, { recursive: true });
    symlinkSync(root, path.join(modules, "platformer-2d"), "dir");
    for (const name of ["core", "kit", "schema"])
      symlinkSync(path.join(root, "node_modules/@gwenjs", name), path.join(modules, name), "dir");
  }
  write(file: string, text: string): void {
    const target = path.join(this.folder, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, text);
  }
  read(file: string): string {
    return readFileSync(path.join(this.folder, file), "utf8");
  }
  /** What GWEN makes of a `gwen.config.mjs` with `ldtk(options)`: the plugins of Vite. */
  async setup(options: LdtkOptions): Promise<Plugin[]> {
    this.write(
      "gwen.config.mjs",
      `import ldtk from "@gwenjs/platformer-2d/ldtk";
export default { modules: [ldtk(${JSON.stringify(options)})] };`,
    );
    const app = new GwenApp();
    await app.setupModules(await resolveGwenConfig(this.folder), { root: this.folder });
    return app.vitePlugins.map((plugin) => ({ name: "", ...plugin }));
  }
  /** Builds `src/game.js`, runs it, and gives what it exports. */
  async run(options: LdtkOptions): Promise<{ code: string; made: Record<string, any> }> {
    const plugins = await this.setup(options);
    const result = await build({
      root: this.folder,
      configFile: false,
      logLevel: "silent",
      plugins,
      build: { write: false, lib: { entry: "src/game.js", formats: ["es"] } },
    });
    const [bundle] = [result].flat();
    const code = bundle && "output" in bundle ? bundle.output[0].code : "";
    return {
      code,
      made: await import(/* @vite-ignore */ `data:text/javascript,${encodeURIComponent(code)}`),
    };
  }
  /** What `tsc` says of each code, with the types that the module wrote. One run: it takes 1 s. */
  compile(codes: readonly string[]): string[] {
    for (const [i, code] of codes.entries()) this.write(`src/code${i}.ts`, code);
    const options = { strict: true, noEmit: true, skipLibCheck: true, types: [] };
    const target = { target: "es2022", module: "esnext", moduleResolution: "bundler" };
    this.write(
      "tsconfig.json",
      JSON.stringify({
        compilerOptions: { ...options, ...target },
        include: ["src", ".gwen/types"],
      }),
    );
    const tsc = path.join(root, "node_modules/typescript/bin/tsc");
    const { stdout } = spawnSync(process.execPath, [tsc], { cwd: this.folder, encoding: "utf8" });
    // An error is one line, and the lines under it begin with a space.
    const errors = stdout.split(/\n(?=\S)/);
    const inCode = (one: string, i: number | string): boolean => one.startsWith(`src/code${i}`);
    // One that is in no code is for all of them: it is in the types of the module.
    return codes.map((_, i) =>
      errors.filter((one) => inCode(one, `${i}.ts`) || !inCode(one, "")).join("\n"),
    );
  }
  dispose(): void {
    rmSync(this.folder, { recursive: true, force: true });
  }
}
