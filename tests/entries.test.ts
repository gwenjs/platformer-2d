// What each entry of the built package reaches. Run `pnpm build` first.
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { engineEntryAliases } from "@gwenjs/vite";
import ts from "typescript";
import { build, createServer } from "vite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { root } from "./support/repo.js";

const dist = path.join(root, "dist");
/** The other packages that a built file reaches, itself or through the files it imports. */
function reached(file: string, seen = new Set<string>()): string[] {
  if (seen.has(file)) return [];
  seen.add(file);
  const text = readFileSync(path.join(dist, file), "utf8");
  // The examples of the comments stay in `dist`: they are not imports.
  const specs = ts.preProcessFile(text).importedFiles.map(({ fileName }) => fileName);
  return specs.flatMap((spec) => {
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

interface Shipped {
  /** The files of the kit. */
  readonly files: string[];
  /** The shared names, `platformer:…`. */
  readonly names: string[];
  /** The other packages that the bundle imports. */
  readonly packages: string[];
}

/** Every byte that the bundle of a game writes. */
interface Bundle extends Shipped {
  readonly code: string;
}

/** What the bundle of a game that holds this code has of the kit. */
async function bundle(code: string, levels = ""): Promise<Bundle> {
  const game = mkdtempSync(path.join(tmpdir(), "platformer-2d-"));
  folders.push(game);
  mkdirSync(path.join(game, "node_modules/@gwenjs"), { recursive: true });
  symlinkSync(root, path.join(game, "node_modules/@gwenjs/platformer-2d"), "dir");
  writeFileSync(path.join(game, "game.js"), code);
  writeFileSync(path.join(game, "levels.js"), levels);
  const files: string[] = [];
  const names = new Set<string>();
  const packages: string[] = [];
  let written = "";
  await build({
    root: game,
    configFile: false,
    logLevel: "silent",
    // As in the game that a player gets.
    define: { __GWEN_DEV__: "false" },
    build: {
      write: false,
      rollupOptions: {
        input: path.join(game, "game.js"),
        external: /^(@gwenjs\/(?!platformer-2d)|#gwen\/)/,
      },
    },
    plugins: [
      {
        name: "shipped",
        generateBundle(_options, bundle) {
          for (const chunk of Object.values(bundle)) {
            if (chunk.type !== "chunk") continue;
            written += chunk.code;
            for (const [name] of chunk.code.matchAll(/platformer:[a-z-]+/g)) names.add(name);
            packages.push(...chunk.imports);
            for (const [id, { renderedLength }] of Object.entries(chunk.modules))
              if (id.startsWith(`${dist}/`) && renderedLength > 0)
                files.push(path.relative(dist, id));
          }
        },
      },
    ],
  });
  return {
    files: files.sort(),
    names: [...names].sort(),
    packages: packages.sort(),
    code: written,
  };
}
async function shipped(code: string): Promise<Shipped> {
  const { files, names, packages } = await bundle(code);
  return { files, names, packages };
}

const CORE = ["@gwenjs/core", "@gwenjs/core/actor", "@gwenjs/core/system"];
const READY = ["#gwen/visual", "@gwenjs/core/actor", "@gwenjs/kit", "@gwenjs/physics2d"];
const EVENTS = [
  "coin",
  "fall",
  "hurt",
  "jump",
  "land",
  "reload",
  "respawn",
  "respawn-point",
  "stomp",
].map((name) => `platformer:${name}`);

describe("the bundle of a game", () => {
  it.each([
    ["Groups", "", ["groups.js"], [], ["@gwenjs/physics2d"]],
    ["PlatformerHooks", "", ["events.js"], EVENTS, ["@gwenjs/core"]],
    // The motion alone: a game with its own collisions ships no physics.
    ["createPlatformerMotion", "", ["motion.js", "settings.js"], [], []],
    // The actors are values that the game gives: one that it does not give is not here. The checks
    // of the level are for dev: they are not here.
    [
      "usePlatformerLevel",
      "",
      ["errors.js", "level-bounds.js", "level.js", "respawn.js", "settings.js"],
      [],
      ["@gwenjs/core", "@gwenjs/core/actor", "@gwenjs/core/scene", "@gwenjs/kit", "@gwenjs/schema"],
    ],
    // The state of a hero for its look, with no renderer.
    [
      "useHeroSubject",
      "",
      ["hero-subject.js"],
      [],
      ["@gwenjs/core/actor", "@gwenjs/core/system", "@gwenjs/physics2d"],
    ],
    ["PlatformerPlugin", "", ["plugin.js"], ["platformer:settings"], ["@gwenjs/kit/plugin"]],
    ["Move", "/controls", ["keys.js"], ["platformer:move"], ["@gwenjs/input"]],
    // A game with no physics: the score does not ask for it.
    [
      "useScore",
      "",
      ["score.js"],
      ["platformer:coin", "platformer:score", "platformer:stomp"],
      ["@gwenjs/core/store", "@gwenjs/kit"],
    ],
    // Nor does its text.
    [
      "ScoreText",
      "/hud",
      ["hud/score-text.js", "score.js"],
      ["platformer:coin", "platformer:score", "platformer:score-text", "platformer:stomp"],
      [
        "#gwen/hud",
        "@gwenjs/core/actor",
        "@gwenjs/core/store",
        "@gwenjs/core/system",
        "@gwenjs/kit",
      ],
    ],
    // The pictures and their load are for the game that asks for them.
    [
      "usePlatformerLooks",
      "/looks",
      ["looks.js", "scene-looks.js"],
      [],
      ["#gwen/visual", "@gwenjs/core/scene", "@gwenjs/kit"],
    ],
    // An actor of the game that takes a picture of its scene does not load them.
    ["useActorLook", "/looks", ["scene-looks.js"], [], ["#gwen/visual", "@gwenjs/kit"]],
    [
      "Block",
      "/actors",
      ["actors/block.js", "groups.js", "scene-looks.js"],
      ["platformer:block", "platformer:block-look"],
      READY,
    ],
    [
      "Hero",
      "/player",
      [
        "groups.js",
        "hero-subject.js",
        "keys.js",
        "motion.js",
        "movement.js",
        "player-intent.js",
        "player/hero.js",
        "respawn.js",
        "scene-looks.js",
        "settings.js",
        "stomp.js",
      ],
      ["climb", "hero", "hurt", "jump", "land", "move", "respawn", "settings", "stomp"].map(
        (name) => `platformer:${name}`,
      ),
      [...CORE, "#gwen/visual", "@gwenjs/input", "@gwenjs/kit", "@gwenjs/physics2d"],
    ],
    [
      "Platform",
      "/actors",
      ["actors/platform.js", "groups.js", "patrol.js", "scene-looks.js"],
      ["platformer:platform"],
      [...READY, "@gwenjs/core/system"],
    ],
    [
      "Enemy",
      "/actors",
      ["actors/enemy.js", "groups.js", "patrol.js", "scene-looks.js", "stomp.js"],
      ["platformer:enemy", "platformer:stomp"],
      [...CORE, "#gwen/visual", "@gwenjs/kit", "@gwenjs/physics2d"],
    ],
    [
      "Coin",
      "/actors",
      ["actors/coin.js", "coin.js", "groups.js", "hero-zone.js", "scene-looks.js"],
      ["platformer:coin"],
      [...CORE, "#gwen/visual", "@gwenjs/kit", "@gwenjs/physics2d"],
    ],
    // A game with enemies and no hero of the kit, then the other way round.
    ["useStompable", "", ["stomp.js"], ["platformer:stomp"], CORE],
    [
      "useCoin",
      "",
      ["coin.js", "groups.js", "hero-zone.js"],
      ["platformer:coin"],
      [...CORE, "@gwenjs/physics2d"],
    ],
    [
      "RespawnPoint",
      "/actors",
      [
        "actors/respawn-point.js",
        "groups.js",
        "hero-zone.js",
        "respawn-point.js",
        "respawn.js",
        "scene-looks.js",
      ],
      ["platformer:respawn-point"],
      [...CORE, "#gwen/visual", "@gwenjs/kit", "@gwenjs/physics2d"],
    ],
    [
      "useFallLimit",
      "",
      ["fall.js", "respawn.js"],
      ["platformer:fall"],
      [...CORE, "@gwenjs/kit", "@gwenjs/physics2d"],
    ],
    [
      "useRespawnPoint",
      "",
      ["groups.js", "hero-zone.js", "respawn-point.js", "respawn.js"],
      ["platformer:respawn-point"],
      [...CORE, "@gwenjs/physics2d"],
    ],
    [
      "Door",
      "/actors",
      ["actors/door.js", "groups.js", "hero-zone.js", "scene-looks.js", "world/door.js"],
      ["platformer:door"],
      [...CORE, "#gwen/visual", "@gwenjs/kit", "@gwenjs/physics2d"],
    ],
    [
      "useDoor",
      "/world",
      ["groups.js", "hero-zone.js", "world/door.js"],
      ["platformer:door"],
      [...CORE, "@gwenjs/physics2d"],
    ],
    ["defineWorld", "/world", ["world/define.js"], [], []],
    [
      "useWorldLevel",
      "/world",
      [
        "errors.js",
        "fall.js",
        "level-bounds.js",
        "level.js",
        "respawn.js",
        "score.js",
        "settings.js",
        "world/level.js",
        "world/progress.js",
        "world/stop.js",
      ],
      ["coin", "door", "fall", "progress", "score"].map((name) => `platformer:${name}`),
      ["", "/actor", "/scene", "/store", "/system"]
        .map((part) => `@gwenjs/core${part}`)
        .concat("@gwenjs/kit", "@gwenjs/physics2d", "@gwenjs/schema"),
    ],
    [
      "usePatrol",
      "",
      ["patrol.js"],
      [],
      ["@gwenjs/core/actor", "@gwenjs/core/system", "@gwenjs/physics2d"],
    ],
    [
      "useStomper",
      "",
      ["groups.js", "stomp.js"],
      ["platformer:hurt", "platformer:stomp"],
      [...CORE, "@gwenjs/physics2d"],
    ],
  ])("that uses %s only holds that part only", async (name, entry, files, names, packages) => {
    const code = `import { ${name} } from "@gwenjs/platformer-2d${entry}";\nconsole.log(${name});\n`;
    expect(await shipped(code)).toEqual({ files, names, packages: [...packages].sort() });
  });

  it.each([
    ["useDash", "dash.js"],
    ["useDoubleJump", "double-jump.js"],
    ["useLadder", "groups.js", "ladder.js"],
    ["useWallSlide", "wall-slide.js"],
  ])("that uses %s holds this move, and no other one", async (name, ...held) => {
    const { files } = await shipped(
      `import { ${name} } from "@gwenjs/platformer-2d";\nconsole.log(${name});\n`,
    );
    expect(files).toEqual(held);
  });

  it("a move that is not imported adds 0 byte", async () => {
    const hero = (from: string): Promise<Bundle> =>
      bundle(`import { usePlatformerMovement } from ${JSON.stringify(from)};
        console.log(usePlatformerMovement);\n`);
    // The entry has every move. The file of the movement knows none.
    const kit = await hero("@gwenjs/platformer-2d");
    const alone = await hero(path.join(dist, "movement.js"));
    expect(kit.files).toEqual(["motion.js", "movement.js", "respawn.js", "settings.js"]);
    expect(kit.code).toBe(alone.code);
    expect(alone.code).toContain("useCharacterController");
  });

  it("that gives two actors to its level holds these two only", async () => {
    const { files } = await shipped(`import { usePlatformerLevel } from "@gwenjs/platformer-2d";
      import { Block, Coin } from "@gwenjs/platformer-2d/actors";
      const level = { hero: { at: [0, 0] }, blocks: [], coins: [[9, 9]] };
      export const scene = (Hero) => usePlatformerLevel(level, { hero: Hero, block: Block, coin: Coin });
      console.log(scene);`);
    expect(files).toContain("level.js");
    expect(files.filter((file) => file.startsWith("actors/"))).toEqual([
      "actors/block.js",
      "actors/coin.js",
    ]);
    expect(files.filter((file) => /patrol|stomp/.test(file))).toEqual([]);
  });

  it("that sets no gravity in its level does not hold `useGravity`", async () => {
    const game = (level: string, cast: string) =>
      bundle(`import { usePlatformerLevel } from "@gwenjs/platformer-2d";
        import { useGravity } from "@gwenjs/physics2d";
        export const scene = (hero, block) =>
          usePlatformerLevel({ hero: { at: [0, 0] }, blocks: [], ${level} }, { hero, block, ${cast} });
        console.log(scene);`);
    expect((await game("", "")).code).not.toContain("useGravity");
    expect((await game("gravity: 400", "gravity: useGravity")).code).toContain("useGravity");
  });

  it("that writes its level with `platformerLevel` holds no check", async () => {
    const game = (level: string) =>
      bundle(`import { platformerLevel } from "@gwenjs/platformer-2d";
        console.log(${level});\n`);
    const data = "{ hero: { at: [0, 0] }, blocks: [{ at: [0, 9], w: 1, h: 1 }] }";
    const [checked, plain] = [await game(`platformerLevel(${data})`), await game(data)];
    expect(checked.files.filter((file) => file !== "level-define.js")).toEqual([]);
    expect(checked.packages).toEqual([]);
    expect(checked.code).toBe(plain.code);
  });

  it("that plays one level of a file does not hold the other one", async () => {
    const one = (x: number) => `platformerLevel({ hero: { at: [${x}, 0] }, blocks: [] })`;
    const { code } = await bundle(
      `import { cave } from "./levels.js";\nconsole.log(cave);\n`,
      `import { platformerLevel } from "@gwenjs/platformer-2d";
        export const cave = ${one(12_345)};
        export const attic = ${one(67_890)};\n`,
    );
    expect(code).toContain("12345");
    expect(code).not.toContain("67890");
  });

  it("the built `platformerLevel` says to every bundler that a call may leave the game", () => {
    const built = readFileSync(path.join(dist, "level-define.js"), "utf8");
    expect(built).toMatch(/\/\* @__NO_SIDE_EFFECTS__ \*\/\nfunction /);
  });

  it("that uses nothing of the kit holds nothing of the kit", async () => {
    const code = ["", "/actors", "/controls", "/hud", "/looks", "/player", "/world"].map(
      (entry) => `import "@gwenjs/platformer-2d${entry}";\n`,
    );
    expect(await shipped(`${code.join("")}console.log(1);\n`)).toEqual({
      files: [],
      names: [],
      packages: [],
    });
  });
});

describe("the entries ./actors and ./hud", () => {
  const files = ["src/actors", "src/hud"].flatMap((dir) =>
    readdirSync(path.join(root, dir)).map((file) => ({ dir, file })),
  );
  it.each(files)("$file: the ready actor has less than 15 lines", ({ dir, file }) => {
    const [, actor = ""] = readFileSync(path.join(root, dir, file), "utf8").split(
      /^(?=export const )/m,
    );
    expect(actor).toMatch(/^export const \w+ = [^(]*defineActor\(/);
    expect(actor.trimEnd().split("\n").length).toBeLessThan(15);
  });
});

describe("the built kit in a build that says nothing of dev", () => {
  /** The error of a wrong level, called outside a scene. */
  async function codeOf(): Promise<unknown> {
    const server = await createServer({
      root,
      configFile: false,
      logLevel: "silent",
      server: { middlewareMode: true, ws: false },
      optimizeDeps: { noDiscovery: true },
      resolve: { alias: engineEntryAliases() },
      ssr: { noExternal: [/@gwenjs\//] },
    });
    try {
      const { usePlatformerLevel } = await server.ssrLoadModule(path.join(dist, "index.js"));
      usePlatformerLevel({ hero: { at: [0, 0] }, blocks: [{ at: [9, 9], w: 1, h: 0 }] }, {});
    } catch (error) {
      return error instanceof Error && "code" in error ? error.code : error;
    } finally {
      await server.close();
    }
    return undefined;
  }

  // Vitest gives the flag of its own config to every module.
  beforeEach(() => void vi.stubGlobal("__GWEN_DEV__", undefined));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("checks a level, as the packages of GWEN do", async () => {
    expect(await codeOf()).toBe("PLATFORMER:LEVEL_INVALID");
  });

  it("does not check it in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(await codeOf()).toBe("CORE:OUTSIDE_SCENE_CONTEXT");
  });
});

describe("the entry ./module", () => {
  it("runs in the build: it reaches no file of a game, and nothing that only Vite knows", () => {
    const names = reached("module.js");
    expect([...new Set(names)].sort()).toEqual([
      "@gwenjs/camera2d/module",
      "@gwenjs/input",
      "@gwenjs/input/module",
      "@gwenjs/kit/module",
      "@gwenjs/physics2d/module",
      "@gwenjs/renderer-html/module",
      "@gwenjs/schema",
    ]);
  });
});

describe("a game that does not take the line of the kit", () => {
  const { exports } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
  const entries = Object.keys(exports)
    .filter((entry) => !["./module", "./package.json"].includes(entry))
    .map((entry) => `${entry === "." ? "index" : entry.slice(2)}.js`);

  it.each(entries)("does not get the camera nor the renderer of the kit from %s", (file) => {
    expect(reached(file).filter((name) => /camera|renderer/.test(name))).toEqual([]);
  });
});

describe("the entry ./controls", () => {
  it("loads in Node alone, as `gwen.config.ts` loads it", () => {
    expect(existsSync(path.join(dist, "controls.js"))).toBe(true);
    const code = `import { createPlatformerContext } from "@gwenjs/platformer-2d/controls";
      console.log(JSON.stringify(createPlatformerContext({ jump: ["KeyW"] })));`;
    const node = spawnSync(process.execPath, ["--input-type=module", "-e", code], {
      cwd: root,
      encoding: "utf8",
    });
    expect(node.stderr).toBe("");
    // The kit itself imports nothing else here: Node knows these two, and not `#gwen/visual`.
    expect([...new Set(reached("controls.js"))]).toEqual(["@gwenjs/input", "@gwenjs/kit"]);
    expect(JSON.parse(node.stdout)).toMatchObject({ name: "platformer:controls", priority: 0 });
  });
});
