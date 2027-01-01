// What `vite.config.ts` does to a source of this package before it is published.
import path from "node:path";
import { build, loadConfigFromFile } from "vite";
import type { Plugin, PluginOption } from "vite";
import { expect, it } from "vitest";
import { root } from "./support/repo.js";

const isPlugin = (option: PluginOption): option is Plugin =>
  typeof option === "object" && option !== null && "name" in option;
/** The plugins of the config, without the ones that write the types and the copies of the actors. */
async function plugins(): Promise<Plugin[]> {
  const env = { command: "build", mode: "production" } as const;
  const loaded = await loadConfigFromFile(env, path.join(root, "vite.config.ts"));
  const writers = ["gwen-kit:eject", "vite:dts"];
  return (loaded?.config.plugins ?? [])
    .flat()
    .filter(isPlugin)
    .filter(({ name }) => !writers.includes(name));
}

/** The published code of this source. */
async function published(code: string): Promise<string> {
  const id = path.join(root, "src/probe.ts");
  const source: Plugin = {
    name: "probe",
    resolveId: (from) => (from === id ? id : undefined),
    load: (from) => (from === id ? code : undefined),
  };
  const built = await build({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [source, ...(await plugins())],
    build: {
      write: false,
      lib: { entry: id, formats: ["es"] },
      rollupOptions: { external: /^@gwenjs\// },
    },
  });
  return [built]
    .flat()
    .flatMap((result) => ("output" in result ? result.output : []))
    .map((file) => (file.type === "chunk" ? file.code : ""))
    .join("");
}

it("the package is published compiled: an actor has the name of its variable", async () => {
  const code = await published(`import { defineActor } from "@gwenjs/core/actor";
    export const Crab = /* @__PURE__ */ defineActor(() => {});\n`);
  expect(code).toContain('defineActor("Crab", ');
});

it("the package is published compiled: an `await` in `onEnter` keeps the engine", async () => {
  const code = await published(`import { defineScene, onEnter } from "@gwenjs/core/scene";
    import { useEngine } from "@gwenjs/core";
    export const Cave = /* @__PURE__ */ defineScene("Cave", () => {
      onEnter(async () => {
        await fetch("cave.json");
        useEngine();
      });
    });\n`);
  expect(code).toContain("asyncContext");
});
