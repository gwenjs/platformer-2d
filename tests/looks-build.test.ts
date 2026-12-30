// A real production build of a game with looks, on a renderer that says what it is asked. It reads
// `dist`: run `pnpm build` first.
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gwen } from "@gwenjs/vite";
import { build } from "vite";
import { afterEach, expect, it } from "vitest";
import { root } from "./support/repo.js";

const games: string[] = [];
afterEach(() => {
  for (const dir of games.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** The JavaScript of a game whose only scene runs `code`. */
async function bundle(code: string): Promise<string> {
  // Inside the repository: the game finds the framework in its node_modules.
  const dir = mkdtempSync(path.join(root, ".game-"));
  games.push(dir);
  const files = {
    "package.json": `{ "name": "looks", "private": true, "type": "module" }`,
    "index.html": `<script type="module" src="/@gwenjs/gwen-entry"></script>`,
    "gwen.config.ts": `import { defineGwenModule } from "@gwenjs/kit/module";
import physics2d from "@gwenjs/physics2d/module";
const renderer = defineGwenModule({ meta: { name: "renderer" }, implements: { visual: "/src/visual.ts" }, setup() {} });
export default { modules: [physics2d(), renderer], engine: { maxEntities: 64 }, mainScene: "Level" };`,
    "src/visual.ts": `const view = (look) => ({ set: (change) => console.log(look, change) });
export { view as useBox, view as useImage };
export const preloadImage = async ({ url }) => console.log("loaded-by-the-renderer", url);`,
    "src/scenes/Level.ts": `import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLooks } from "@gwenjs/platformer-2d/looks";
import { image } from "@gwenjs/sprite";
export const Level = defineScene("Level", () => { ${code} });`,
  };
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), text);
  }
  mkdirSync(path.join(dir, "node_modules/@gwenjs"), { recursive: true });
  symlinkSync(root, path.join(dir, "node_modules/@gwenjs/platformer-2d"), "dir");
  const result = await build({
    root: dir,
    configFile: false,
    logLevel: "silent",
    plugins: [gwen({ root: dir })],
    build: { write: false },
  });
  const outputs = Array.isArray(result) ? result : "output" in result ? [result] : [];
  return outputs
    .flatMap(({ output }) => output.map((file) => (file.type === "chunk" ? file.code : "")))
    .join("\n");
}

it("a game with looks loads them with its renderer, and keeps the preload of core", async () => {
  const code = await bundle('usePlatformerLooks({ enemy: image("/slime-of-the-test.png") });');
  // Core drops the preload when the build sees no call of it, and `onPreload` then throws.
  expect({
    picture: code.includes("/slime-of-the-test.png"),
    renderer: code.includes("loaded-by-the-renderer"),
    registers: code.includes("onPreloadCbs.push("),
    featureOff: code.includes("scenePreload"),
  }).toEqual({ picture: true, renderer: true, registers: true, featureOff: false });
});

it("a game with no look loads no picture", async () => {
  const code = await bundle("");
  expect({
    scene: code.includes('"Level"') || code.includes("`Level`"),
    renderer: code.includes("loaded-by-the-renderer"),
    registers: code.includes("onPreloadCbs.push("),
  }).toEqual({ scene: true, renderer: false, registers: false });
});
