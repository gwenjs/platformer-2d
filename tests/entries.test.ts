// What each entry of the built package reaches. Run `pnpm build` first.
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { build } from "vite";
import { afterEach, describe, expect, it } from "vitest";
import { root } from "./support/repo.js";

const dist = path.join(root, "dist");
/** The other packages that a built file reaches, itself or through the files it imports. */
function reached(file: string, seen = new Set<string>()): string[] {
  if (seen.has(file)) return [];
  seen.add(file);
  const text = readFileSync(path.join(dist, file), "utf8");
  const specs = [...text.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["']([^"']+)["']/g)];
  return specs.flatMap(([, spec = ""]) => {
    if (!spec.startsWith(".")) return [spec];
    const target = path.join(path.dirname(file), spec);
    return reached(file.endsWith(".d.ts") ? target.replace(/\.js$/, ".d.ts") : target, seen);
  });
}

const RULES = /^@gwenjs\/(core|kit|schema|physics2d|math)(\/|$)/;

describe("the main entry", () => {
  it.each(["index.js", "index.d.ts"])(
    "%s holds rules only: it reaches no other package",
    (file) => {
      const packages = reached(file);
      expect(packages).toContain("@gwenjs/physics2d");
      expect(packages.filter((name) => !RULES.test(name))).toEqual([]);
    },
  );
});

const folders: string[] = [];
afterEach(() => {
  for (const dir of folders.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** The files of the kit in the bundle of a game that holds this code. */
async function shipped(code: string): Promise<string[]> {
  const game = mkdtempSync(path.join(tmpdir(), "platformer-2d-"));
  folders.push(game);
  mkdirSync(path.join(game, "node_modules/@gwenjs"), { recursive: true });
  symlinkSync(root, path.join(game, "node_modules/@gwenjs/platformer-2d"), "dir");
  writeFileSync(path.join(game, "game.js"), code);
  const files: string[] = [];
  await build({
    root: game,
    configFile: false,
    logLevel: "silent",
    build: {
      write: false,
      rollupOptions: { input: path.join(game, "game.js"), external: /^@gwenjs\/(?!platformer-2d)/ },
    },
    plugins: [
      {
        name: "shipped",
        generateBundle(_options, bundle) {
          for (const chunk of Object.values(bundle)) {
            if (chunk.type !== "chunk") continue;
            for (const [id, { renderedLength }] of Object.entries(chunk.modules))
              if (id.startsWith(`${dist}/`) && renderedLength > 0) files.push(path.basename(id));
          }
        },
      },
    ],
  });
  return files.sort();
}

describe("the bundle of a game", () => {
  it.each([
    ["Groups", "", ["groups.js"]],
    ["PlatformerHooks", "", ["events.js"]],
    ["Move", "/player", ["controls.js"]],
  ])("that uses %s only holds the file of that part only", async (name, entry, files) => {
    const code = `import { ${name} } from "@gwenjs/platformer-2d${entry}";\nconsole.log(${name});\n`;
    expect(await shipped(code)).toEqual(files);
  });

  it("that uses nothing of the kit holds nothing of the kit", async () => {
    const code = ["", "/player"].map((entry) => `import "@gwenjs/platformer-2d${entry}";\n`);
    expect(await shipped(`${code.join("")}console.log(1);\n`)).toEqual([]);
  });
});

describe("the entry ./player", () => {
  it("loads in Node alone, as `gwen.config.ts` loads it", () => {
    expect(existsSync(path.join(dist, "player.js"))).toBe(true);
    const code = `import { createPlatformerContext } from "@gwenjs/platformer-2d/player";
      console.log(JSON.stringify(createPlatformerContext({ jump: ["KeyW"] })));`;
    const node = spawnSync(process.execPath, ["--input-type=module", "-e", code], {
      cwd: root,
      encoding: "utf8",
    });
    expect(node.stderr).toBe("");
    expect(JSON.parse(node.stdout)).toMatchObject({ name: "platformer:controls", priority: 0 });
  });
});
