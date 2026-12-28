import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { GwenApp, resolveGwenConfig } from "@gwenjs/app/resolve";
import { build, createServer } from "vite";
import type { HotPayload, Plugin, ViteDevServer } from "vite";
import type { LdtkOptions } from "../../src/ldtk.js";
import { root } from "./repo.js";

export const TYPES = ".gwen/types/ldtk.d.ts";

export interface LdtkDev {
  readonly server: ViteDevServer;
  /** What the page gets when it asks for the project. */
  readonly load: () => Promise<string>;
  /** Saves a file, and gives what the page gets for it: a kind of update, or the text of an error. */
  readonly save: (file: string, text: string) => Promise<string[]>;
}

/** The folder of a game, with these files. `dispose` removes it. */
export class LdtkGame {
  readonly folder = realpathSync(mkdtempSync(path.join(tmpdir(), "platformer-2d-ldtk-")));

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
  /**
   * The dev server of the game, with `file` on its page. `save` writes a file, as the editor does,
   * and tells the server. `sent` is what the page gets.
   */
  async dev(options: LdtkOptions, file: string): Promise<LdtkDev> {
    let done = (): void => {};
    // The last thing that Vite asks for a save. It then tells the page at once.
    const last: Plugin = {
      name: "last",
      hotUpdate: {
        order: "post",
        handler() {
          if (this.environment.name === "ssr") setImmediate(done);
        },
      },
    };
    const server = await createServer({
      root: this.folder,
      configFile: false,
      logLevel: "silent",
      appType: "custom",
      optimizeDeps: { noDiscovery: true },
      // The test says each save itself, once.
      server: { middlewareMode: true, watch: null, ws: false },
      plugins: [...(await this.setup(options)), last],
    });
    const { client } = server.environments;
    const sent: HotPayload[] = [];
    const send = client.hot.send.bind(client.hot);
    client.hot.send = (payload: any, ...rest: any[]) => {
      sent.push(payload);
      send(payload, ...rest);
    };
    const load = async () => (await client.transformRequest(`/${file}`))?.code ?? "";
    await load();
    const save = async (name: string, text: string): Promise<string[]> => {
      const before = sent.length;
      this.write(name, text);
      await new Promise<void>((resolve) => {
        done = resolve;
        server.watcher.emit("change", path.join(this.folder, name));
      });
      return sent
        .slice(before)
        .map((payload) => (payload.type === "error" ? payload.err.message : payload.type));
    };
    return { server, load, save };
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
