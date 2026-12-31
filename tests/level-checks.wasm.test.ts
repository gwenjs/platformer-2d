// The mistakes of a level, in dev: each one says where it is and how to fix it.
import { useGravity } from "@gwenjs/physics2d";
import { GwenError } from "@gwenjs/schema";
import { afterEach, describe, expect, it } from "vitest";
import type {
  EnemyProps,
  PlatformerActors,
  PlatformerLevel,
  PlatformProps,
  RespawnPointProps,
} from "../src/index.js";
import { usePlatformerLevel } from "../src/index.js";
import cave from "./fixtures/cave.json";
import { enterLevel, levelActors, plain, recorder } from "./support/level.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(closeWorlds);

const path = { from: 0, to: 10, speed: 5 };
const good = {
  hero: { at: [0, 0] },
  blocks: [
    { at: [0, 100], w: 100, h: 40 },
    { at: [200, 100], w: 100, h: 40 },
    { at: [400, 100], w: 100, h: 40 },
  ],
};

/** As a game with no TypeScript calls it: any actor may be missing. */
const untyped: { use(level: PlatformerLevel, actors?: Partial<PlatformerActors>): void } = {
  use: usePlatformerLevel,
};
/** As TypeScript reads a JSON file that it does not check. */
const parsed = (level: object): PlatformerLevel => JSON.parse(JSON.stringify(level));

/** What a scene with this level says, and how many actors it made. `keep` picks its actors. */
async function mistakes(
  level: PlatformerLevel,
  keep: (all: PlatformerActors) => Partial<PlatformerActors> | undefined = (all) => all,
): Promise<{ readonly lines: string[]; readonly made: number; readonly error: unknown }> {
  const world = await openWorld();
  const { hero, block } = levelActors();
  const cast = { hero: hero.actor, block: block.actor };
  const everyone = {
    ...cast,
    platform: recorder<PlatformProps>("platform").actor,
    enemy: recorder<EnemyProps>("enemy").actor,
    coin: plain("coin").actor,
    respawn: recorder<RespawnPointProps>("respawn").actor,
    gravity: useGravity,
  };
  let error: unknown;
  await enterLevel(world, { hero: good.hero, blocks: [] }, cast, {
    before: () => {
      try {
        untyped.use(level, keep(everyone));
      } catch (thrown) {
        error = thrown;
      }
    },
  });
  const text = error instanceof GwenError ? error.message : "";
  const lines = [...text.matchAll(/^- (.*)$/gm)].map(([, line = ""]) => line);
  // The hero of the level beside it, that is right.
  return { lines, made: hero.made.length + block.made.length - 1, error };
}
const linesOf = async (level: PlatformerLevel) => (await mistakes(level)).lines;

describe("a level with a mistake, in dev", () => {
  it("does not start, and the error has its code, its call and its page", async () => {
    const { error, made } = await mistakes({ ...good, blocks: [{ at: [0, 100], w: 100, h: 0 }] });
    if (!(error instanceof GwenError)) throw new Error("the level started");
    expect(error.code).toBe("PLATFORMER:LEVEL_INVALID");
    expect(error.composable).toBe("usePlatformerLevel");
    expect(error.docsUrl).toBe(
      "https://gwenjs.github.io/platformer-2d/api/errors#platformer-level-invalid",
    );
    expect(made).toBe(0);
  });

  it.each([
    [0, "level.blocks.2.h is 0. Give a finite number above 0."],
    [-1, "level.blocks.2.h is -1. Give a finite number above 0."],
    [Number.POSITIVE_INFINITY, "level.blocks.2.h is Infinity. Give a finite number above 0."],
  ])("names the block whose height is %d", async (h, line) => {
    const blocks = good.blocks.map((block, i) => (i === 2 ? { ...block, h } : block));
    expect(await linesOf({ ...good, blocks })).toEqual([line]);
  });

  it("takes the smallest sizes", async () => {
    const small = { at: [0, 100], w: Number.MIN_VALUE, h: Number.MIN_VALUE };
    const { error, made } = await mistakes({ ...good, blocks: [small] });
    expect(error).toBeUndefined();
    expect(made).toBe(2);
  });

  it("names each number that is not finite, all at once", async () => {
    const level = {
      ...good,
      gravity: Number.NaN,
      hero: { at: [0, Number.NaN], jump: Number.POSITIVE_INFINITY },
      platforms: [{ at: [0, 0], w: 10, h: 10, ...path, speed: Number.NaN }],
      coins: [
        [1, 2],
        [1, 2, 3],
      ],
    };
    expect((await linesOf(level)).sort()).toEqual([
      "level.coins.1 is [1, 2, 3]. Give [x, y]: two finite numbers.",
      "level.gravity is NaN. Give a finite number.",
      "level.hero.at is [0, NaN]. Give [x, y]: two finite numbers.",
      "level.hero.jump is Infinity. Give a finite number.",
      "level.platforms.0.speed is NaN. Give a finite number.",
    ]);
  });

  it.each([
    [10, 0],
    [5, 5],
  ])("says that `from` %d is not less than `to` %d", async (from, to) => {
    const wrong = { at: [0, 0], from, to, speed: 5 };
    const right = { at: [0, 0], ...path };
    const level = {
      ...good,
      platforms: [{ ...wrong, w: 10, h: 10 }],
      enemies: [right, wrong],
    };
    const line = (thing: string) =>
      `level.${thing}.from is ${from} and its to is ${to}. Give a from that is less than to. To start the other way, give a speed below 0.`;
    expect(await linesOf(level)).toEqual([line("platforms.0"), line("enemies.1")]);
  });

  it("finds a hero inside a block, and lets one stand on its edge", async () => {
    // The third block goes from 350 to 450, and from 80 to 120.
    const at = (x: number, y: number) => linesOf({ ...good, hero: { at: [x, y] } });
    const line = (far: number) =>
      `level.hero.at is inside level.blocks.2. Move the hero up by ${far} or more: +y is down.`;
    expect(await at(400, 81)).toEqual([line(1)]);
    expect(await at(351, 119)).toEqual([line(39)]);
    expect(await at(450, 100)).toEqual([]);
    expect(await at(400, 80)).toEqual([]);
  });

  const floor = { at: [0, 320], w: 1000, h: 40 };
  it.each([
    ["one block", [0, 301], [floor], 1],
    // On a side of the floor or under it, the hero would fall for ever.
    ["near its side", [-499, 320], [floor], 20],
    ["near its bottom", [0, 339], [floor], 39],
    ["a block on another one", [0, 310], [{ ...floor, at: [0, 270], h: 70 }, floor], 75],
    ["rows that touch", [0, 330], [240, 280, 320].map((y) => ({ ...floor, at: [0, y] })), 110],
    [
      "rows of 0.1",
      [0, 0.35],
      [0.05, 0.15, 0.25, 0.35].map((y) => ({ ...floor, at: [0, y], h: 0.1 })),
      0.35,
    ],
    ["one tile of a floor", [5, 310], [floor, { ...floor, at: [500, 320] }], 10],
    ["no long number", [0, 300.3], [floor], 0.3],
    ["a height with decimals", [0, 309.8], [{ ...floor, h: 40.4 }], 10],
  ])("says one way out of the ground, up, and takes it: %s", async (_what, at, blocks, far) => {
    const [x = 0, y = 0] = at;
    const [line = "", ...more] = await linesOf({ hero: { at }, blocks });
    expect(line).toContain(`. Move the hero up by ${far} or more: +y is down.`);
    expect(more).toEqual([]);
    expect(await linesOf({ hero: { at: [x, y - far] }, blocks })).toEqual([]);
  });

  it("says who reads the `places` and the `fall` of a level", async () => {
    expect(await linesOf(parsed({ ...good, places: { gate: [0, 0] }, fall: false }))).toEqual([
      "level.places is not known. Only `useWorldLevel` reads it.",
      "level.fall is not known. Only `useWorldLevel` reads it.",
    ]);
  });

  it("reads the actors once the data is right", async () => {
    const none = () => undefined;
    const wrong = await mistakes({ hero: { at: [0] }, blocks: [] }, none);
    expect(wrong.lines).toEqual(["level.hero.at is [0]. Give [x, y]: two finite numbers."]);
    const inBlock = await mistakes(
      { hero: { at: [0, 100] }, blocks: [good.blocks[0] ?? floor] },
      none,
    );
    expect(inBlock.lines).toEqual([
      "level.hero.at is inside level.blocks.0. Move the hero up by 20 or more: +y is down.",
    ]);
  });

  it("reads the respawn points: their place, their size, and no block on them", async () => {
    const { error } = await mistakes({ ...good, respawns: [{ at: [450, 100] }] });
    expect(error).toBeUndefined();
    const respawns = [{ at: [0] }, { at: [0, 0], w: 0 }];
    expect(await linesOf({ ...good, respawns })).toEqual([
      "level.respawns.0.at is [0]. Give [x, y]: two finite numbers.",
      "level.respawns.1.w is 0. Give a finite number above 0.",
    ]);
    expect(await linesOf({ ...good, respawns: [{ at: [0, 0] }, { at: [449, 81] }] })).toEqual([
      "level.respawns.1.at is inside level.blocks.2. Move the point up by 1 or more: +y is down.",
    ]);
    const without = await mistakes({ ...good, respawns: [{ at: [0, 0] }] }, ({ hero, block }) => ({
      hero,
      block,
    }));
    expect(without.lines).toEqual([
      "level.respawns has no actor to play it. Give `respawn` in the last argument.",
    ]);
  });

  it("says which key was meant", async () => {
    const level = { ...good, enemis: [{ at: [0, 0], ...path }] };
    expect(await linesOf(level)).toEqual(["level.enemis is not known. Did you mean enemies?"]);
  });

  it("gives the keys when none is near, at each depth", async () => {
    const [first] = good.blocks;
    const blocks = [{ ...first, at: [0, 100], w: 9, h: 9, color: "red" }];
    expect(await linesOf({ hero: { at: [0, 0] }, blocks })).toEqual([
      "level.blocks.0.color is not known. The keys are: at, w, h, name.",
    ]);
  });

  it("says which actor is missing, for a game with no TypeScript", async () => {
    const level = { ...good, enemies: [{ at: [0, 0], ...path }], coins: [] };
    const line = (list: string, actor: string) =>
      `level.${list} has no actor to play it. Give \`${actor}\` in the last argument.`;
    const without = await mistakes(level, ({ hero, block }) => ({ hero, block }));
    expect(without.lines).toEqual([line("enemies", "enemy")]);
    expect((await mistakes(level, () => undefined)).lines).toEqual([
      line("hero", "hero"),
      line("blocks", "block"),
      line("enemies", "enemy"),
    ]);
  });

  it("says how to give its gravity to the crates, and nothing for the one of its hero", async () => {
    const own = ({ hero, block }: PlatformerActors) => ({ hero, block });
    const { error, lines } = await mistakes({ ...good, gravity: 0 }, own);
    expect(error).toMatchObject({ code: "PLATFORMER:LEVEL_INVALID" });
    expect(lines).toEqual([
      'The gravity is 0, in the level or in its world, and nothing gives it to the crates. Add `gravity: useGravity` to the last argument, with `import { useGravity } from "@gwenjs/physics2d"`. For the hero only, write it in the `hero` of the level.',
    ]);
    expect((await mistakes({ ...good, gravity: 0 })).error).toBeUndefined();
    const hero = { ...good.hero, gravity: 0 };
    expect((await mistakes({ ...good, hero }, own)).error).toBeUndefined();
  });

  it("stops the scene", async () => {
    const world = await openWorld();
    const { hero, block } = levelActors();
    const level = { ...good, blocks: [{ at: [0, 100], w: 100, h: 0 }] };
    const start = enterLevel(world, level, { hero: hero.actor, block: block.actor });
    await expect(start).rejects.toMatchObject({ code: "PLATFORMER:LEVEL_INVALID" });
    expect([...hero.made, ...block.made]).toEqual([]);
  });

  const mover = { at: [0, 0], ...path };
  it.each<[string, object, string]>([
    ["no hero", { hero: undefined }, "level.hero is undefined. Give an object."],
    ["no blocks", { blocks: undefined }, "level.blocks is undefined. Give a list."],
    ["one block", { blocks: { at: [0, 0] } }, "level.blocks is an object. Give a list."],
    [
      "a block with no place",
      { blocks: [{ w: 1, h: 1 }] },
      "level.blocks.0.at is undefined. Give [x, y]: two finite numbers.",
    ],
    [
      "a name",
      { blocks: [{ at: [0, 0], w: 1, h: 1, name: 3 }] },
      "level.blocks.0.name is 3. Give a text.",
    ],
    [
      "the size of a platform",
      { platforms: [{ ...mover, w: 0, h: 1 }] },
      "level.platforms.0.w is 0. Give a finite number above 0.",
    ],
    [
      "an enemy",
      { enemies: [{ ...mover, from: "a" }] },
      'level.enemies.0.from is "a". Give a finite number.',
    ],
    [
      "a direction",
      { enemies: [{ ...mover, vertical: 1 }] },
      "level.enemies.0.vertical is 1. Give true or false.",
    ],
    ["a coin", { coins: [null] }, "level.coins.0 is null. Give [x, y]: two finite numbers."],
  ])("reads what a JSON file may hold: %s", async (_what, part, line) => {
    const level = { hero: { at: [0, -500] }, blocks: [], ...part };
    expect(await linesOf(parsed(level))).toEqual([line]);
  });

  it("gives the first ten mistakes, and the number of the others", async () => {
    const coins = Array.from({ length: 12 }, () => [0]);
    const lines = await linesOf({ ...good, coins });
    expect(lines).toHaveLength(11);
    expect(lines.at(-1)).toBe("and 2 more.");
  });

  it("says nothing on a level that is right", async () => {
    expect((await mistakes(cave)).error).toBeUndefined();
    const crowded = { ...good, enemies: [{ at: [0, 0], ...path, vertical: false }] };
    expect((await mistakes(crowded)).error).toBeUndefined();
  });
});
