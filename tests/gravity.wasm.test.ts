// The gravity of a level, on its hero and on the crates of the game, on the real WASM of physics2d.
import { defineScene, useScenes } from "#gwen/scene";
import type { SceneSelf } from "#gwen/scene";
import { startScenes } from "@gwenjs/core/testing";
import { useBoxCollider, useDynamicBody, useGravity } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
import { afterEach, describe, expect, it } from "vitest";
import { Groups, usePlatformerLevel } from "../src/index.js";
import type { PlacedLevel, PlatformerLevel } from "../src/index.js";
import { defineWorld, useWorldLevel } from "../src/world.js";
import type { DoorProps, World as Levels, WorldActors } from "../src/world.js";
import { levelActors, recorder } from "./support/level.js";
import { at, levels, play } from "./support/levels.js";
import { closeWorlds, openWorld } from "./support/world.js";
import type { World } from "./support/world.js";

afterEach(closeWorlds);

/**
 * How each of these bodies speeds up now, to ten units per second squared. They are in the air. The
 * one of the config is 490.5: a rounding to one unit could go both ways.
 */
async function pullOf(world: World, ...bodies: EntityId[]): Promise<number[]> {
  const places: number[][] = [];
  for (let i = 0; i < 3; i += 1) {
    await world.advance(15);
    places.push(bodies.map((id) => world.at(id).y));
  }
  const [first = [], second = [], third = []] = places;
  // 15 steps are a quarter of a second.
  return first.map((y, i) => Math.round(((third[i] ?? 0) - 2 * (second[i] ?? 0) + y) * 1.6) * 10);
}
/** A crate of the game, with nothing of the kit but its group. It falls far from the levels. */
const crate = (world: World): Promise<EntityId> =>
  world.spawn(-3000, -5000, () => {
    useDynamicBody();
    useBoxCollider({ w: 40, h: 40, group: Groups.prop });
  });
const pull = async (world: World): Promise<number> => {
  const [now = Number.NaN] = await pullOf(world, await crate(world));
  return now;
};

/** What a level of these tests changes. */
type Air = Partial<Pick<PlatformerLevel, "gravity" | "hero" | "run">>;

/** Levels in the air, one or more for each scene: nothing stops their heroes. */
async function start(levelOf: Record<string, Air | Air[]>, first: string) {
  const world = await openWorld();
  const { hero, block } = levelActors();
  const cast = { hero: hero.actor, block: block.actor, gravity: useGravity };
  let placed: PlacedLevel | undefined;
  await startScenes(
    world.engine,
    (registry) => {
      for (const [name, levels] of Object.entries(levelOf))
        registry.register(
          defineScene(name, () => {
            for (const level of [levels].flat())
              placed = usePlatformerLevel({ hero: { at: [0, -5000] }, blocks: [], ...level }, cast);
          }),
        );
    },
    first,
  );
  const scenes = world.engine.run(() => useScenes());
  return {
    world,
    go: (name: string) => scenes.replace(name),
    hero(): EntityId {
      if (placed === undefined) throw new Error("no level");
      return placed.hero.entityId;
    },
  };
}

describe("the gravity of a level", () => {
  it("pulls the hero and a crate, and the next level has its own", async () => {
    const game = await start({ Cave: { gravity: 2000 }, Moon: { gravity: 300 } }, "Cave");
    expect(await pullOf(game.world, game.hero(), await crate(game.world))).toEqual([2000, 2000]);
    await game.go("Moon");
    expect(await pullOf(game.world, game.hero(), await crate(game.world))).toEqual([300, 300]);
  });

  it("is the one of the config in a level that sets none, and comes back with its level", async () => {
    const config = await pull(await openWorld());
    expect(config).toBeGreaterThan(300);
    const game = await start({ Cave: { gravity: 2000 }, Plain: {} }, "Cave");
    expect(await pull(game.world)).toBe(2000);
    await game.go("Plain");
    expect(await pull(game.world)).toBe(config);
    await game.go("Cave");
    expect(await pull(game.world)).toBe(2000);
  });

  it("reaches a crate that was there before", async () => {
    const game = await start({ Cave: { gravity: 2000 }, Moon: { gravity: 300 } }, "Cave");
    const old = await crate(game.world);
    expect(await pullOf(game.world, old)).toEqual([2000]);
    await game.go("Moon");
    expect(await pullOf(game.world, old)).toEqual([300]);
  });

  it("of its hero alone does not pull a crate", async () => {
    const config = await pull(await openWorld());
    const hero = { at: [0, -5000], gravity: 2000 };
    const game = await start({ Cave: { hero } }, "Cave");
    expect(await pullOf(game.world, game.hero(), await crate(game.world))).toEqual([2000, config]);
  });

  it("can be 0, or go up", async () => {
    const game = await start({ Space: { gravity: 0 }, Up: { gravity: -300 } }, "Space");
    // `+ 0`: a crate that does not move gives -0 or 0.
    expect((await pull(game.world)) + 0).toBe(0);
    await game.go("Up");
    expect(await pull(game.world)).toBe(-300);
  });

  it("is the last one that is set, with more than one level in a scene", async () => {
    const game = await start({ Cave: [{ gravity: 2000 }, { gravity: 300 }, {}] }, "Cave");
    expect(await pull(game.world)).toBe(300);
  });
});

it("in a world, a crate has the gravity of each level, then the one of the world", async () => {
  const { cave, forest, castle } = levels;
  const world = defineWorld({
    start: "cave",
    gravity: 900,
    levels: { cave: { ...cave, gravity: 2000 }, forest: { ...forest, gravity: 300 }, castle },
    doors: [
      { from: "cave", at, to: "forest" },
      { from: "forest", at: [100, 470], to: "castle" },
      { from: "castle", at: [100, 670], to: "cave" },
    ],
  });
  const game = await play(world);
  const pulls = [await pull(game.world)];
  for (let i = 0; i < 3; i += 1) {
    await game.walk();
    pulls.push(await pull(game.world));
  }
  expect(pulls).toEqual([2000, 300, 900, 2000]);
});

it("in dev, a world whose gravity is for nothing but its heroes says what to add", async () => {
  /** As a game with no TypeScript calls it. */
  const untyped: { use(world: Levels, self: SceneSelf, actors: Partial<WorldActors>): void } = {
    use: useWorldLevel,
  };
  const world = await openWorld();
  const { hero, block } = levelActors();
  const door = recorder<DoorProps>("door");
  const cave = { hero: { at: [0, 0] }, blocks: [] };
  const heavy = defineWorld({ start: "cave", gravity: 900, levels: { cave }, doors: [] });
  const Level = defineScene("Level", (self) =>
    untyped.use(heavy, self, { hero: hero.actor, block: block.actor, door: door.actor }),
  );
  const started = startScenes(world.engine, (registry) => registry.register(Level), "Level");
  await expect(started).rejects.toMatchObject({
    code: "PLATFORMER:LEVEL_INVALID",
    message: expect.stringContaining(
      'The gravity is 900, in the level or in its world, and nothing gives it to the crates. Add `gravity: useGravity` to the last argument, with `import { useGravity } from "@gwenjs/physics2d"`.',
    ),
  });
});
