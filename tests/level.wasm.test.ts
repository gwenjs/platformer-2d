// A level in a scene of the game, on the real WASM of physics2d. The actors are the ones of the test.
import { defineSystem, onUpdate } from "#gwen/system";
import { defineScene, onEnter } from "#gwen/scene";
import { startScenes } from "@gwenjs/core/testing";
import { useGravity } from "@gwenjs/physics2d";
import { GwenError } from "@gwenjs/schema";
import { afterEach, describe, expect, it } from "vitest";
import type {
  EnemyProps,
  PlatformerLevel,
  PlatformProps,
  RespawnPointProps,
} from "../src/index.js";
import { usePlatformerLevel } from "../src/index.js";
import cave from "./fixtures/cave.json";
import { HERO } from "./support/hero.js";
import { enterLevel, levelActors, plain, recorder } from "./support/level.js";
import type { Made } from "./support/level.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(closeWorlds);

const FLOOR = 300;
const STANDING = FLOOR - HERO.h / 2;
/** A floor of `count` blocks of 40, side by side, with no name. */
const tiles = (count: number): PlatformerLevel["blocks"] =>
  Array.from({ length: count }, (_, i) => ({ at: [i * 40, FLOOR + 20], w: 40, h: 40 }));

function only<T>(list: readonly T[]): T {
  const [item] = list;
  if (item === undefined) throw new Error("the level made nothing");
  return item;
}

describe("usePlatformerLevel", () => {
  it("makes each thing of a level at its place, with its props", async () => {
    const world = await openWorld();
    const { hero, block } = levelActors();
    const platform = recorder<PlatformProps>("platform");
    const enemy = recorder<EnemyProps>("enemy");
    const coin = plain("coin");
    const respawn = recorder<RespawnPointProps>("respawn");
    const score = plain("score");
    await enterLevel(world, cave, {
      hero: hero.actor,
      block: block.actor,
      platform: platform.actor,
      enemy: enemy.actor,
      coin: coin.actor,
      respawn: respawn.actor,
      score: score.actor,
      gravity: useGravity,
    });
    const places = (list: readonly Made<unknown>[]) => list.map(({ at }) => at);

    expect(places(hero.made)).toEqual([[0, 280]]);
    expect(only(hero.made).props).toEqual({ at: [0, 280], gravity: 1200, jump: 700 });
    expect(places(platform.made)).toEqual([
      [700, 300],
      [1000, 200],
    ]);
    expect(platform.made.map(({ props }) => props)).toEqual([
      { w: 120, h: 20, from: 600, to: 900, speed: 80 },
      { w: 120, h: 20, from: 100, to: 300, speed: -80, vertical: true },
    ]);
    expect(places(enemy.made)).toEqual([[200, 280]]);
    expect(only(enemy.made).props).toEqual({ from: 100, to: 260, speed: 60 });
    expect(places(coin.made)).toEqual([
      [100, 250],
      [150, 250],
    ]);
    expect(respawn.made).toMatchObject([{ at: [400, 280], props: { w: 40, h: 60 } }]);
    expect(score.made).toHaveLength(1);
    // What is made last is in front.
    const turns = [block, platform, respawn, coin, enemy, hero].map(({ made }) =>
      made.map(({ turn }) => turn),
    );
    expect(turns.flat()).toEqual(turns.flat().sort((a, b) => a - b));
  });

  it("gives all the blocks with no name to one actor, and one actor to each name", async () => {
    const world = await openWorld();
    const { hero, block } = levelActors();
    const ice = { at: [300, 250], w: 40, h: 30, name: "ice" };
    const blocks = [{ at: [0, 320], w: 1000, h: 40 }, ice, { at: [-80, 100], w: 10, h: 20 }];
    await enterLevel(
      world,
      { hero: { at: [0, 0] }, blocks },
      { hero: hero.actor, block: block.actor },
    );
    expect(block.made.map(({ at, props }) => [at, props])).toEqual([
      [
        [0, 0],
        {
          boxes: [
            { w: 1000, h: 40, offsetX: 0, offsetY: 320 },
            { w: 10, h: 20, offsetX: -80, offsetY: 100 },
          ],
        },
      ],
      [[300, 250], { name: "ice", boxes: [{ w: 40, h: 30, offsetX: 0, offsetY: 0 }] }],
    ]);
  });

  it("makes no actor for a list that is empty or missing", async () => {
    const world = await openWorld();
    const { hero, block } = levelActors();
    const coin = plain("coin");
    const level = { hero: { at: [0, 0] }, blocks: [], coins: [] };
    await enterLevel(world, level, { hero: hero.actor, block: block.actor, coin: coin.actor });
    expect([hero.made.length, block.made.length, coin.made.length]).toEqual([1, 0, 0]);
  });

  it("lets the hero run on 50 blocks side by side: no joint stops it", async () => {
    const world = await openWorld();
    const { hold, movements, hero, block } = levelActors();
    const level = { hero: { at: [0, STANDING - 1] }, blocks: tiles(50) };
    await enterLevel(world, level, { hero: hero.actor, block: block.actor });
    expect(block.made).toHaveLength(1);
    const { id } = only(hero.made);
    await world.advance(10);
    for (const x of [1, -1]) {
      hold.x = x;
      await world.advance(2);
      const steps: number[] = [];
      const grounded = new Set<boolean | undefined>();
      // 48 blocks of 40, at 240 units per second.
      for (let i = 0; i < 470; i += 1) {
        const before = world.at(id).x;
        await world.advance(1);
        steps.push((world.at(id).x - before) * x);
        grounded.add(movements[0]?.grounded);
      }
      expect(Math.min(...steps)).toBeCloseTo(4, 1);
      expect(Math.max(...steps)).toBeCloseTo(4, 1);
      expect(grounded).toEqual(new Set([true]));
      expect(world.at(id).y).toBeCloseTo(STANDING, 0);
    }
  });

  it("lets the scene keep its own code beside the level", async () => {
    const world = await openWorld();
    const { hero, block } = levelActors();
    const seen: number[] = [];
    await enterLevel(
      world,
      { hero: { at: [0, 0] }, blocks: tiles(1) },
      { hero: hero.actor, block: block.actor },
      {
        before: () => onEnter(() => void seen.push(hero.made.length)),
        after: () => onEnter(() => void seen.push(hero.made.length)),
      },
    );
    expect(seen).toEqual([0, 1]);
  });

  it("leaves with its scene, and comes back with it", async () => {
    const world = await openWorld();
    const { hero, block } = levelActors();
    const level = {
      hero: { at: [0, 0] },
      blocks: [...tiles(2), { ...only(cave.blocks), name: "a" }],
    };
    const go = await enterLevel(world, level, { hero: hero.actor, block: block.actor });
    const alive = () =>
      [...hero.made, ...block.made].map(({ id }) => world.engine.isAlive(id)).sort();
    expect(alive()).toEqual([true, true, true]);
    await go("Other");
    expect(alive()).toEqual([false, false, false]);
    await go("Level");
    expect(alive()).toEqual([false, false, false, true, true, true]);
  });

  it("in a scene that sleeps, wakes with the hero it had, at its place", async () => {
    const world = await openWorld();
    const { hold, hero, block } = levelActors();
    const level = { hero: { at: [0, 0] }, blocks: [{ at: [0, 40], w: 4000, h: 40 }] };
    const Level = defineScene(
      "Level",
      () => void usePlatformerLevel(level, { hero: hero.actor, block: block.actor }),
      { keepAlive: true },
    );
    const Other = defineScene("Other", () => undefined);
    await startScenes(
      world.engine,
      (registry) => [Level, Other].forEach((scene) => registry.register(scene)),
      "Level",
    );
    const { id } = only(hero.made);
    hold.x = 1;
    await world.advance(30);
    hold.x = 0;
    await world.advance(2);
    const { x } = world.at(id);
    expect(x).toBeGreaterThan(50);
    const scenes = world.engine.inject("scenes");
    expect(await scenes.push("Other")).toMatchObject({ ok: true });
    await world.advance(30);
    expect(await scenes.back()).toMatchObject({ ok: true });
    await world.advance(2);
    expect([hero.made.length, block.made.length]).toEqual([1, 1]);
    expect(world.at(id).x).toBe(x);
  });

  it("outside a scene, names itself in the error", async () => {
    const world = await openWorld();
    const { hero, block } = levelActors();
    const call = () =>
      usePlatformerLevel(
        { hero: { at: [0, 0] }, blocks: [] },
        { hero: hero.actor, block: block.actor },
      );
    const System = defineSystem("not-a-scene", () => {
      call();
      onUpdate(() => undefined);
    });
    const inSystem: unknown = await world.engine.use(System()).then(
      () => undefined,
      (error: unknown) => error,
    );
    const nowhere = (() => {
      try {
        return call();
      } catch (error) {
        return error;
      }
    })();
    for (const failure of [inSystem, nowhere]) {
      expect(failure).toBeInstanceOf(GwenError);
      expect(failure).toMatchObject({ code: "CORE:OUTSIDE_SCENE_CONTEXT" });
      expect(String(failure)).toContain("usePlatformerLevel()");
    }
  });
});
