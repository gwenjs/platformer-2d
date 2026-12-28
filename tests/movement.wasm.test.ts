import { defineActor, defineActorPool, useActorPool } from "#gwen/actor";
import { useHook } from "#gwen/core";
import {
  buildTilemapPhysicsChunks,
  useBoxCollider,
  useDynamicBody,
  useKinematicBody,
  usePolygonCollider,
  useStaticBody,
} from "@gwenjs/physics2d";
import type { KinematicBodyHandle } from "@gwenjs/physics2d";
import { afterEach, describe, expect, it } from "vitest";
import { Groups, usePlatformerMovement } from "../src/index.js";
import type { PlatformerMotionSettings, PlatformerMovement } from "../src/index.js";
import { spawnHero } from "./support/hero.js";
import type { TestHero } from "./support/hero.js";
import { closeWorlds, openWorld } from "./support/world.js";
import type { World } from "./support/world.js";

afterEach(closeWorlds);

/** The top of the floor. A hero of 40 units stands there at 280, with a gap under half a unit. */
const FLOOR = 300;
const STANDING = FLOOR - 20;

/** A hero that stands at x = 0, on a floor from -1000 to `ledge`. */
async function stage(
  settings: Partial<PlatformerMotionSettings> = {},
  ledge = 1000,
  physicsHz = 60,
): Promise<{ world: World; hero: TestHero }> {
  const world = await openWorld(physicsHz);
  const w = ledge + 1000;
  await world.block({ x: ledge - w / 2, y: FLOOR + 20, w, h: 40, group: Groups.ground });
  const hero = await spawnHero(world, 0, STANDING - 1, settings);
  await world.advance(5);
  expect(hero.movement.grounded).toBe(true);
  return { world, hero };
}

/** Runs frames, and gives the place of the hero after each one. */
async function record(
  world: World,
  hero: TestHero,
  frames: number,
): Promise<{ x: number; y: number; grounded: boolean }[]> {
  const path = [];
  for (let i = 0; i < frames; i += 1) {
    await world.advance(1);
    path.push({ ...world.at(hero.id), grounded: hero.movement.grounded });
  }
  return path;
}
const highest = (path: { y: number }[]): number => Math.min(...path.map(({ y }) => y));

describe("the run and the jump", () => {
  it("a hero that is made with a speed upward goes up: it did not meet a ceiling", async () => {
    const world = await openWorld();
    const hero = await spawnHero(world, 0, STANDING);
    hero.movement.velocity.y = -800;
    expect(highest(await record(world, hero, 20))).toBeLessThan(STANDING - 50);
  });

  it("runs at the speed of `run`, faces its side, and stops when nothing is held", async () => {
    const { world, hero } = await stage({ run: 120 });
    const from = world.at(hero.id).x;
    hero.hold.x = -1;
    await world.advance(60);
    hero.hold.x = 0;
    await world.advance(2);
    const { x } = world.at(hero.id);
    expect(x - from).toBeCloseTo(-120, 0);
    expect(hero.movement.facing).toBe(-1);
    await world.advance(5);
    expect(world.at(hero.id).x).toBe(x);
  });

  it("jumps, lands, and says it with the two events", async () => {
    const { world, hero } = await stage();
    const heard: unknown[] = [];
    await world.spawn(0, 0, () => {
      useHook("platformer:jump", (...args) => void heard.push(["jump", ...args]));
      useHook("platformer:land", (...args) => void heard.push(["land", ...args]));
    });
    hero.hold.jump = true;
    const path = await record(world, hero, 60);
    // 120 by the formula of the docs, and half a step more.
    expect(STANDING - highest(path)).toBeCloseTo(125, -1);
    expect(path.at(-1)?.y).toBeCloseTo(STANDING, 0);
    expect(heard).toEqual([
      ["jump", hero.id, "ground"],
      ["land", hero.id],
    ]);
  });

  it("changing `settings.jump` while the game runs changes the next jump", async () => {
    const { world, hero } = await stage();
    hero.movement.settings.jump = 300;
    hero.hold.jump = true;
    expect(STANDING - highest(await record(world, hero, 60))).toBeCloseTo(32, -1);
  });

  it("jumps 0.08 s after a ledge, and not 0.2 s after", async () => {
    const jumps = async (late: number): Promise<boolean> => {
      const { world, hero } = await stage({}, 40);
      hero.hold.x = 1;
      for (let i = 0; i < 60 && hero.movement.grounded; i += 1) await world.advance(1);
      expect(hero.movement.grounded).toBe(false);
      await world.advance(Math.round(late * 60) - 1);
      hero.hold.jump = true;
      await world.advance(1);
      return hero.movement.velocity.y < 0;
    };
    expect(await jumps(0.08)).toBe(true);
    expect(await jumps(0.2)).toBe(false);
  });

  it.each([1, 5])("a pause at step %i of a jump takes nothing from it", async (step) => {
    const { world, hero } = await stage();
    hero.hold.jump = true;
    await world.advance(step);
    world.engine.timeScale = 0;
    await world.advance(30);
    world.engine.timeScale = 1;
    expect(STANDING - highest(await record(world, hero, 60))).toBeCloseTo(125, -1);
  });

  it.each([30, 120])("jumps by the formula of the docs at %i steps per second", async (hz) => {
    const { world, hero } = await stage({}, 1000, hz);
    hero.hold.jump = true;
    const height = STANDING - highest(await record(world, hero, hz));
    // 600² / (2 × 1500), and half a step of the first speed.
    expect(Math.abs(height - 120 - 300 / hz)).toBeLessThan(1);
  });

  it("the same tape of intents gives the same path twice", async () => {
    const play = async (): Promise<unknown[]> => {
      const { world, hero } = await stage({}, 300);
      const path = [];
      for (const [frames, x, jump] of [
        [20, 1, false],
        [8, 1, true],
        [40, -0.5, false],
        [30, 1, true],
        [90, 1, false],
      ] as const) {
        Object.assign(hero.hold, { x, jump });
        path.push(...(await record(world, hero, frames)));
      }
      return path;
    };
    const first = await play();
    expect(first).toHaveLength(188);
    expect(await play()).toEqual(first);
  });
});

describe("the world around the hero", () => {
  /** The head of the hero that stands. A ceiling with `room` has its underside `room` higher. */
  const HEAD = STANDING - 20;
  const solid = (world: World, setup: () => void) =>
    world.spawn(0, 0, () => {
      useStaticBody();
      setup();
    });
  const box = (x: number, y: number, w: number, h: number): void =>
    void useBoxCollider({ w, h, offsetX: x, offsetY: y, group: Groups.ground });

  /** The frames where the hero still wants to go up, and does not move. */
  const hanging = async (world: World, hero: TestHero, frames: number): Promise<number> => {
    let count = 0;
    for (let i = 0; i < frames; i += 1) {
      const { y } = world.at(hero.id);
      await world.advance(1);
      if (hero.movement.velocity.y < 0 && Math.abs(world.at(hero.id).y - y) < 0.01) count += 1;
    }
    return count;
  };

  it.each<[string, (world: World) => unknown]>([
    ["a block", (world) => solid(world, () => box(0, HEAD - 70, 200, 20))],
    [
      "a tilemap",
      ({ engine }) => {
        const map = { tiles: [1, 1, 1, 1], mapWidthTiles: 4, mapHeightTiles: 1, tileSizePx: 50 };
        for (const chunk of buildTilemapPhysicsChunks(map).chunks)
          engine.inject("physics2d").loadTilemapPhysicsChunk(chunk, -100, HEAD - 110);
      },
    ],
    [
      "one body with the wall that the hero touches",
      (world) =>
        solid(world, () => {
          box(25, HEAD, 20, 200);
          box(0, HEAD - 70, 200, 20);
        }),
    ],
    ["a low tunnel, jump after jump", (world) => solid(world, () => box(0, HEAD - 13, 200, 20))],
  ])("a ceiling stops the rise at once: %s", async (_name, build) => {
    const { world, hero } = await stage();
    await build(world);
    hero.hold.x = 1;
    await world.advance(5);
    hero.hold.x = 0;
    let jumps = 0;
    await world.spawn(0, 0, () => useHook("platformer:jump", () => void (jumps += 1)));
    for (let jump = 1; jump <= 3; jump += 1) {
      hero.hold.jump = true;
      expect(await hanging(world, hero, 60)).toBeLessThanOrEqual(1);
      expect(jumps).toBe(jump);
      expect(hero.movement.grounded).toBe(true);
      hero.hold.jump = false;
      await world.advance(5);
    }
  });

  it("a ceiling that leans more than 45 degrees does not stop the rise", async () => {
    /** The highest place of a jump under a ceiling that goes up to the right. */
    const rise = async (degrees: number): Promise<number> => {
      const { world, hero } = await stage();
      const up = 200 * Math.tan((degrees * Math.PI) / 180);
      await solid(world, () => {
        // Its underside passes 30 units above the head, at x = 0.
        const y = HEAD - 40;
        const points = [
          { x: -200, y: y + up },
          { x: 200, y: y - up },
          { x: -200, y: y - up },
        ];
        usePolygonCollider({ points, group: Groups.ground });
      });
      hero.hold.jump = true;
      return STANDING - highest(await record(world, hero, 40));
    };
    expect(await rise(60)).toBeGreaterThan(80);
    expect(await rise(30)).toBeLessThan(45);
  });

  it("a wall stops the run and not the rise, and a small one is not climbed", async () => {
    const { world, hero } = await stage();
    await world.block({ x: 110, y: FLOOR - 5, w: 100, h: 10, group: Groups.ground });
    hero.hold.x = 1;
    const walk = await record(world, hero, 60);
    expect(walk.at(-1)?.x).toBeLessThan(50);
    expect(walk.at(-1)?.y).toBeCloseTo(STANDING, 0);
    // Against the wall, the jump keeps its height.
    await world.block({ x: 200, y: 0, w: 280, h: 2 * FLOOR - 20, group: Groups.ground });
    hero.hold.jump = true;
    expect(STANDING - highest(await record(world, hero, 60))).toBeGreaterThan(115);
  });

  /** A hill of 400 units that starts at x = 200, and the hero that runs to it. */
  const climb = async (degrees: number) => {
    const { world, hero } = await stage();
    await world.spawn(200, FLOOR, () => {
      useStaticBody();
      const top = { x: 200, y: -200 * Math.tan((degrees * Math.PI) / 180) };
      usePolygonCollider({ points: [{ x: 0, y: 0 }, top, { x: 400, y: 0 }], group: Groups.ground });
    });
    hero.hold.x = 1;
    return record(world, hero, 180);
  };

  it.each([
    [30, 105],
    [45, 189],
  ])("walks up a slope of %i degrees and down again, always on the ground", async (degrees, up) => {
    const path = await climb(degrees);
    expect(STANDING - highest(path)).toBeGreaterThan(up);
    expect(path.at(-1)?.x).toBeGreaterThan(620);
    expect(path.at(-1)?.y).toBeCloseTo(STANDING, 0);
    expect(path.filter(({ grounded }) => !grounded)).toEqual([]);
  });

  it("does not walk up a slope of 46 degrees", async () => {
    expect(STANDING - highest(await climb(46))).toBeLessThan(20);
  });

  it.each([
    ["right", 60, 0],
    ["left", -60, 0],
    ["up", 0, -60],
    ["down", 0, 60],
  ])("a platform that goes %s carries it", async (_side, vx, vy) => {
    const { world, hero } = await stage();
    let body: KinematicBodyHandle | undefined;
    const platform = await world.spawn(0, 100, () => {
      body = useKinematicBody();
      useBoxCollider({ w: 100, h: 20, group: Groups.ground });
    });
    hero.movement.teleport(0, 69);
    await world.advance(10);
    expect(hero.movement.body.groundEntity).toBe(platform);

    body?.setVelocity(vx, vy);
    await world.advance(60);
    const from = { hero: world.at(hero.id), platform: world.at(platform) };
    const path = await record(world, hero, 60);
    const to = { hero: world.at(hero.id), platform: world.at(platform) };
    expect(to.platform.x - from.platform.x).toBeCloseTo(vx, 0);
    expect(to.hero.x - from.hero.x).toBeCloseTo(vx, 0);
    expect(to.hero.y - from.hero.y).toBeCloseTo(vy, 0);
    expect(path.filter(({ grounded }) => !grounded)).toEqual([]);
  });

  it("a crate stops it like a wall, and does not move", async () => {
    const { world, hero } = await stage();
    const crate = await world.spawn(100, STANDING, () => {
      useDynamicBody({ fixedRotation: true });
      useBoxCollider({ w: 40, h: 40, group: Groups.prop });
    });
    await world.advance(30);
    const { x } = world.at(crate);
    hero.hold.x = 1;
    await world.advance(120);
    expect(world.at(crate).x).toBe(x);
    // Half a crate and half a hero, and the small gap of the controller.
    expect(world.at(hero.id).x).toBeCloseTo(x - 30, -1);
  });
});

describe("a hero that is somewhere else", () => {
  it("teleport puts it at a place with no speed, and forgets the press", async () => {
    const { world, hero } = await stage();
    hero.hold.jump = true;
    await world.advance(10);
    hero.hold.jump = false;
    await world.advance(1);
    hero.hold.jump = true;
    await world.advance(1);
    hero.movement.teleport(500, STANDING - 1);
    expect(world.at(hero.id)).toEqual({ x: 500, y: STANDING - 1 });
    expect(hero.movement.velocity).toEqual({ x: 0, y: 0 });
    expect(hero.movement.grounded).toBe(false);
    const path = await record(world, hero, 20);
    expect(highest(path)).toBeGreaterThan(STANDING - 2);
    expect(path.at(-1)?.grounded).toBe(true);
  });

  it("from a pool, it comes back with no speed, and keeps its settings and its side", async () => {
    const world = await openWorld();
    let movement: PlatformerMovement | undefined;
    let x = -1;
    const Hero = defineActor("test:pooled-hero", () => {
      movement = usePlatformerMovement({
        intent: () => ({ x, jumpPressed: false, jumpHeld: false }),
      });
      useBoxCollider({ w: 20, h: 40, group: Groups.hero });
      return {};
    });
    await world.engine.use(Hero.plugin);
    const Heroes = defineActorPool(Hero, { size: 1 });
    await world.engine.use(Heroes.plugin);
    const pool = world.engine.run(() => useActorPool(Heroes));
    const id = pool.acquire({ at: [0, 0] });
    await world.advance(30);
    expect(movement?.velocity.y).toBeGreaterThan(600);
    if (movement !== undefined) movement.settings.run = 120;
    if (id !== null) pool.release(id);
    await world.advance(1);
    expect(pool.acquire({ at: [0, 0] })).toBe(id);
    expect(movement?.velocity).toEqual({ x: 0, y: 0 });
    expect(movement?.facing).toBe(-1);
    x = 1;
    await world.advance(1);
    expect(movement?.velocity).toEqual({ x: 120, y: 25 });
  });
});
