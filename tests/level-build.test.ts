// The data of a level in the build of a real game: the built kit, `gwen()` and Vite. Run `pnpm build` first.
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { gwen } from "@gwenjs/vite";
import { build, createLogger, createServer } from "vite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { platformerLevel, usePlatformerLevel } from "../src/index.js";
import type { PlatformerActors, PlatformerLevel } from "../src/index.js";
import { checkLevel } from "../src/level-checks.js";
import { installKit } from "./support/installed.js";

const SCENE = "src/scenes/Level.ts";
const DATA = "src/levels/cave.ts";
const ACTORS = "{ hero: Hero, block: Block }";
/** A scene that runs `code`. */
const scene = (code: string, imports = "") => `import { defineScene } from "@gwenjs/core/scene";
import { usePlatformerLevel } from "@gwenjs/platformer-2d";
import { Block } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";
${imports}
export const Level = defineScene("Level", () => {
  ${code}
});
`;
/** The scene that plays the level of the data file. */
const PLAYS = scene(
  `usePlatformerLevel(cave, ${ACTORS});`,
  'import { cave } from "../levels/cave";',
);
/** A level with a floor of this height, whose top is at 300, and a hero at this y. */
const level = (h = 40, y = 280) =>
  `{ hero: { at: [0, ${y}] }, blocks: [{ at: [0, 320], w: 1000, h: ${h} }] }`;
/** The scene that plays it in a world. */
const WORLD = `import { defineScene } from "@gwenjs/core/scene";
import { Block, Door } from "@gwenjs/platformer-2d/actors";
import { Hero } from "@gwenjs/platformer-2d/player";
import { defineWorld, useWorldLevel } from "@gwenjs/platformer-2d/world";
import { cave } from "../levels/cave";

const doors = [{ from: "cave", at: [90, 280], to: "cave", place: "gate" }] as const;
const world = defineWorld({ start: "cave", levels: { cave }, doors });
export const Level = defineScene("Level", (self) => {
  useWorldLevel(world, self, { hero: Hero, block: Block, door: Door });
});
`;
const values = (h = 40, y = 280) => ({
  hero: { at: [0, y] },
  blocks: [{ at: [0, 320], w: 1000, h }],
});
const data = (text: string) => `import { platformerLevel } from "@gwenjs/platformer-2d";

export const cave = platformerLevel(${text});
`;

const games: string[] = [];
afterEach(() => {
  vi.unstubAllEnvs();
  for (const dir of games.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A game with the kit in one line, installed. */
function gameOf(files: Readonly<Record<string, string>>): string {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), "platformer-level-")));
  games.push(dir);
  const all = {
    "index.html": `<script type="module" src="/@gwenjs/gwen-entry"></script>`,
    "gwen.config.ts": `import platformer from "@gwenjs/platformer-2d/module";
export default { modules: [platformer()], engine: { maxEntities: 64 }, mainScene: "Level" };`,
    ...files,
  };
  for (const [file, text] of Object.entries(all)) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), text);
  }
  installKit(dir, ["camera2d", "input", "renderer-html"]);
  return dir;
}

/** Why the production build of a game stops, "" when it does not, and its lines on the levels. */
async function built(files: Readonly<Record<string, string>>) {
  const dir = gameOf(files);
  const lines: string[] = [];
  const customLogger = createLogger("silent");
  customLogger.info = (line) => void (line.includes("constant-calls") && lines.push(line));
  vi.stubEnv("NODE_ENV", "production");
  const failure = await build({
    root: dir,
    configFile: false,
    customLogger,
    plugins: [gwen({ root: dir, debug: true })],
    build: { write: false },
  }).then(
    () => "",
    (error: unknown) => stripVTControlCharacters(String(error)),
  );
  return { failure, lines };
}

/** What `gwen dev` answers when the page asks for this file and it is refused. */
async function served(files: Readonly<Record<string, string>>, file: string): Promise<string> {
  const dir = gameOf(files);
  const server = await createServer({
    root: dir,
    configFile: false,
    logLevel: "silent",
    appType: "custom",
    optimizeDeps: { noDiscovery: true },
    plugins: [gwen({ root: dir })],
    server: { middlewareMode: true, ws: false, watch: null },
  });
  try {
    await server.environments.client.transformRequest(`/${file}`);
    return "";
  } catch (error) {
    if (typeof error !== "object" || error === null || !("message" in error)) throw error;
    return stripVTControlCharacters(String(error.message));
  } finally {
    await server.close();
  }
}

/** What the running game throws, in dev. */
function thrown(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    if (error instanceof Error) return error.message;
  }
  return "the game threw nothing";
}
/** The check comes before the scene and its actors. */
const untyped: { use(level: PlatformerLevel, actors: Partial<PlatformerActors>): void } = {
  use: usePlatformerLevel,
};

/** `<file>:<line>:<column>` of a text of this file. */
function placeOf(file: string, source: string, text: string, add = 0): string {
  const before = source.slice(0, source.indexOf(text) + add).split("\n");
  return `${file}:${before.length}:${before.at(-1)?.length ?? 0}`;
}

const FLAT = "- level.blocks.0.h is 0. Give a finite number above 0.";
const PAGE = "https://gwenjs.github.io/platformer-2d/api/errors#platformer-level-invalid";

describe("a level with a mistake, in the build", { timeout: 60_000 }, () => {
  it("a block of height 0 in the call of the scene stops the build at the 0", async () => {
    const text = scene(`usePlatformerLevel(${level(0)}, ${ACTORS});`);
    const { failure } = await built({ [SCENE]: text });
    expect(failure).toContain(placeOf(SCENE, text, "h: 0", 3));
    expect(failure).toContain(`[usePlatformerLevel()] The level cannot start:\n${FLAT}`);
    expect(failure).toContain(PAGE);
  });

  it("a block of height 0 in a data file stops the build at the 0", async () => {
    const text = data(level(0));
    const { failure } = await built({ [SCENE]: PLAYS, [DATA]: text });
    expect(failure).toContain(placeOf(DATA, text, "h: 0", 3));
    expect(failure).toContain(`[platformerLevel()] The level cannot start:\n${FLAT}`);
    expect(failure).toContain(PAGE);
  });

  it("a hero in the ground stops the build, which names the block and how far to move the hero", async () => {
    const text = data(level(40, 310));
    const { failure } = await built({ [SCENE]: PLAYS, [DATA]: text });
    expect(failure).toContain(placeOf(DATA, text, "[0, 310]"));
    expect(failure).toContain(
      "- level.hero.at is inside level.blocks.0. Move the hero up by 10 or more: +y is down.",
    );
  });

  it("all the mistakes are in one error, at the place of the first one", async () => {
    const text = data("{ hero: { at: [0, 0] }, blocks: [{ at: [0, 9], w: 0, h: 0 }], enemis: [] }");
    const { failure } = await built({ [SCENE]: PLAYS, [DATA]: text });
    expect(failure).toContain(placeOf(DATA, text, "enemis: [", 8));
    expect(failure.match(/^- level\..*$/gm)).toEqual([
      "- level.enemis is not known. Did you mean enemies?",
      "- level.blocks.0.w is 0. Give a finite number above 0.",
      "- level.blocks.0.h is 0. Give a finite number above 0.",
    ]);
  });

  it("the build, `gwen dev` and the running game say the same", async () => {
    const inScene = { [SCENE]: scene(`usePlatformerLevel(${level(0)}, ${ACTORS});`) };
    const inFile = { [SCENE]: PLAYS, [DATA]: data(level(40, 310)) };
    const said = [
      thrown(() => untyped.use(values(0), {})),
      thrown(() => platformerLevel(values(40, 310))),
    ];
    expect(said).toEqual([expect.stringContaining(FLAT), expect.stringContaining("up by 10")]);
    expect([await served(inScene, SCENE), await served(inFile, DATA)]).toEqual(
      said.map((message) => expect.stringContaining(message)),
    );
    expect([(await built(inScene)).failure, (await built(inFile)).failure]).toEqual(
      said.map((message) => expect.stringContaining(message)),
    );
  });

  it("a level that the build does not read passes with one line in debug, and dev refuses it", async () => {
    const text = `export const cave = ${level(0)};\n`;
    const { failure, lines } = await built({ [SCENE]: PLAYS, [DATA]: text });
    expect(failure).toBe("");
    expect(lines).toEqual([
      expect.stringMatching(
        /not checked src\/scenes\/Level\.ts:7 \(platformer:played\): `cave`, an import$/,
      ),
    ]);
    expect(thrown(() => untyped.use(values(0), {}))).toContain(FLAT);
  });

  it("a level that is right is built, with its places and its fall", async () => {
    const text = data(level().replace(" }", " }, places: { gate: [90, 280] }, fall: false"));
    const { failure, lines } = await built({ [SCENE]: WORLD, [DATA]: text });
    expect({ failure, lines }).toEqual({ failure: "", lines: [] });
  });
});

describe("platformerLevel, in dev", () => {
  it("gives the same data back", () => {
    const cave = values();
    expect(platformerLevel(cave)).toBe(cave);
  });

  it("reads each place of a world", () => {
    const places = { gate: [0, 310] };
    expect(thrown(() => platformerLevel({ ...values(), places }))).toContain(
      "- level.places.gate is inside level.blocks.0. Move the place up by 10 or more: +y is down.",
    );
    // TypeScript refuses it, in a game that has it.
    const none = { ...values(), places: { gate: undefined } };
    expect(thrown(() => checkLevel(none, "platformerLevel"))).toContain(
      "- level.places.gate is undefined. Give [x, y]: two finite numbers.",
    );
  });
});
