// The mistakes of a level, in dev: each one says where it is and how to fix it.
import { GwenError } from "@gwenjs/schema";
import { afterEach, describe, expect, it } from "vitest";
import type { PlatformerActors, PlatformerLevel } from "../src/index.js";
import { usePlatformerLevel } from "../src/index.js";
import cave from "./fixtures/cave.json";
import { enterLevel, levelActors, recorder } from "./support/level.js";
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
const untyped: { use(level: PlatformerLevel, actors: PlatformerActors): void } = {
  use: usePlatformerLevel,
};

/** What the start of a scene with this level says, and how many actors it made before. */
async function mistakes(
  level: PlatformerLevel,
  { all = true }: { all?: boolean } = {},
): Promise<{ readonly lines: string[]; readonly made: number; readonly error: unknown }> {
  const world = await openWorld();
  const { hero, block } = levelActors();
  const other = recorder<unknown>("other").actor;
  const cast = { hero: hero.actor, block: block.actor };
  const everyone = { ...cast, platform: other, enemy: other, coin: other };
  let error: unknown;
  await enterLevel(world, { hero: good.hero, blocks: [] }, cast, {
    before: () => {
      try {
        untyped.use(level, all ? everyone : cast);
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
    [0, "level.blocks.2.h is 0. Give a number above 0."],
    [-1, "level.blocks.2.h is -1. Give a number above 0."],
    [Number.POSITIVE_INFINITY, "level.blocks.2.h is Infinity. Give a number above 0."],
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
    const line = "level.hero.at is inside level.blocks.2. Move the hero out of it: +y is down.";
    expect(await at(449, 81)).toEqual([line]);
    expect(await at(351, 119)).toEqual([line]);
    expect(await at(450, 100)).toEqual([]);
    expect(await at(400, 80)).toEqual([]);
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

  it("says which actor a list has not, for a game with no TypeScript", async () => {
    const level = { ...good, enemies: [{ at: [0, 0], ...path }], coins: [] };
    expect((await mistakes(level, { all: false })).lines).toEqual([
      "level.enemies has no actor to play it. Give `enemy` in the second argument.",
    ]);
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
