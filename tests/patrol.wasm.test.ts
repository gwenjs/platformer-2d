import { defineActor, defineActorPool, useActorPool } from "#gwen/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import type { KinematicBodyHandle } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
import { afterEach, describe, expect, it } from "vitest";
import { Groups, usePatrol } from "../src/index.js";
import type { PatrolOptions } from "../src/index.js";
import { HERO, spawnHero } from "./support/hero.js";
import { closeWorlds, openWorld } from "./support/world.js";
import type { World } from "./support/world.js";

afterEach(closeWorlds);

/** The platform of a game, at a place. */
const platform = (world: World, x: number, y: number, options: PatrolOptions): Promise<EntityId> =>
  world.spawn(x, y, () => {
    usePatrol(options);
    useBoxCollider({ w: 160, h: 20, oneWay: true, group: Groups.ground });
  });

/** Where an actor is after each frame. */
async function path(world: World, id: EntityId, frames: number): Promise<[number, number][]> {
  const places: [number, number][] = [];
  for (let i = 0; i < frames; i += 1) {
    await world.advance(1);
    const { x, y } = world.at(id);
    places.push([x, y]);
  }
  return places;
}

describe("usePatrol", () => {
  it.each([
    ["left and right", 0, false],
    ["up and down", 1, true],
  ])("goes %s between its two ends, and never past them", async (_way, axis, vertical) => {
    const world = await openWorld();
    // 130 units per second do not fall right on an end.
    const id = await platform(world, 7, 7, { from: -50, to: 50, speed: 130, vertical });
    const places = await path(world, id, 200);
    const along = places.map((place) => place[axis] ?? NaN);
    expect(Math.max(...along)).toBeCloseTo(50, 1);
    expect(Math.min(...along)).toBeCloseTo(-50, 1);
    expect(places.every((place) => place[1 - axis] === 7)).toBe(true);
    // It goes on: 100 units in 0.77 s, so four turns in 3.3 s.
    const sides = along.map((v, i) => Math.sign(v - (along[i - 1] ?? v)));
    expect(sides.filter((side, i) => side * (sides[i - 1] ?? 0) < 0)).toHaveLength(4);
  });

  it("goes on when the length of a step changes, and turns back once past an end", async () => {
    const world = await openWorld(0);
    const id = await platform(world, 0, 0, { from: -50, to: 50, speed: 130 });
    const xs: number[] = [];
    for (let i = 0; i < 600; i += 1) {
      await world.engine.advance(i % 2 === 0 ? 1 / 120 : 1 / 30);
      xs.push(world.at(id).x);
    }
    // 130 units per second for 12.5 s, on a path of 100 units: 16 turns. It loses a part of a step at each.
    const sides = xs.map((x, i) => Math.sign(x - (xs[i - 1] ?? x))).filter((side) => side !== 0);
    const turns = sides.filter((side, i) => side * (sides[i - 1] ?? side) < 0).length;
    expect(turns).toBeGreaterThan(12);
    expect(turns).toBeLessThan(33);
    expect(Math.max(...xs.map(Math.abs))).toBeLessThan(50 + 130 / 30);
  });

  it("goes to its ends when it is slow too", async () => {
    const world = await openWorld();
    const id = await platform(world, 0, 0, { from: 0, to: 1, speed: 1.3 });
    const places = await path(world, id, 60);
    expect(Math.max(...places.map(([x]) => x))).toBeCloseTo(1, 2);
  });

  it("goes at its speed, to the right first, and to the left with a speed below 0", async () => {
    const world = await openWorld();
    const right = await platform(world, 0, 0, { from: -500, to: 500, speed: 90 });
    const left = await platform(world, 0, 100, { from: -500, to: 500, speed: -90 });
    await world.advance(5);
    const from = [world.at(right).x, world.at(left).x] as const;
    await world.advance(60);
    expect(world.at(right).x - from[0]).toBeCloseTo(90, 1);
    expect(world.at(left).x - from[1]).toBeCloseTo(-90, 1);
  });

  it("comes in from outside its two ends", async () => {
    const world = await openWorld();
    const id = await platform(world, 200, 0, { from: -50, to: 50, speed: 120 });
    const places = await path(world, id, 240);
    expect(places.slice(120).every(([x]) => Math.abs(x) <= 50.1)).toBe(true);
    expect(Math.min(...places.map(([x]) => x))).toBeCloseTo(-50, 1);
  });

  it("goes on after a pause", async () => {
    const world = await openWorld();
    const id = await platform(world, 0, 0, { from: 0, to: 5000, speed: 120 });
    await world.advance(5);
    const { x } = world.at(id);
    world.engine.timeScale = 0;
    await world.advance(10);
    world.engine.timeScale = 1;
    await world.advance(30);
    expect(world.at(id).x - x).toBeCloseTo(60, 1);
  });

  it("with its two ends at one place, stays there, in a pause too", async () => {
    const world = await openWorld();
    let body: KinematicBodyHandle | undefined;
    const id = await world.spawn(5, 0, () => {
      body = usePatrol({ from: 5, to: 5, speed: 120 });
      useBoxCollider({ w: 40, h: 40, group: Groups.ground });
    });
    await world.advance(10);
    world.engine.timeScale = 0;
    await world.advance(1);
    expect(body?.velocity).toMatchObject({ x: 0, y: 0 });
    world.engine.timeScale = 1;
    await world.advance(10);
    expect(world.at(id).x).toBe(5);
  });

  it("gives its body, to read its speed", async () => {
    const world = await openWorld();
    let body: KinematicBodyHandle | undefined;
    await world.spawn(0, 0, () => {
      body = usePatrol({ from: 0, to: 500, speed: 120 });
      useBoxCollider({ w: 40, h: 40, group: Groups.enemy });
    });
    await world.advance(2);
    expect(body?.velocity).toMatchObject({ x: 120, y: 0 });
  });

  it("from a pool, starts on its first side again", async () => {
    const world = await openWorld();
    const Walker = defineActor("test:walker", () => {
      usePatrol({ from: 0, to: 20, speed: 120 });
      useBoxCollider({ w: 40, h: 40, group: Groups.enemy });
      return {};
    });
    await world.engine.use(Walker.plugin);
    const Walkers = defineActorPool(Walker, { size: 1 });
    await world.engine.use(Walkers.plugin);
    const pool = world.engine.run(() => useActorPool(Walkers));
    const life = async (): Promise<number> => {
      const id = pool.acquire({ at: [10, 0] });
      if (id === null) throw new Error("the pool is empty");
      await world.advance(3);
      const { x } = world.at(id);
      await world.advance(10);
      pool.release(id);
      await world.advance(1);
      return x;
    };
    const first = await life();
    expect(first).toBeGreaterThan(10);
    expect(await life()).toBe(first);
  });
});

it.each([
  ["left and right", false],
  ["up and down", true],
])("a platform that goes %s carries the hero, there and back", async (_way, vertical) => {
  const world = await openWorld();
  const id = await platform(world, 0, 0, { from: -60, to: 60, speed: 120, vertical });
  const hero = await spawnHero(world, 10, -HERO.h / 2 - 11);
  await world.advance(10);
  const gaps: number[] = [];
  const places: number[] = [];
  for (let i = 0; i < 150; i += 1) {
    await world.advance(1);
    const [on, under] = [world.at(hero.id), world.at(id)];
    gaps.push(Math.hypot(on.x - under.x - 10, on.y - under.y + HERO.h / 2 + 10));
    expect(hero.movement.body.groundEntity).toBe(id);
    places.push(vertical ? under.y : under.x);
  }
  expect([Math.min(...places), Math.max(...places)].map(Math.round)).toEqual([-60, 60]);
  expect(Math.max(...gaps)).toBeLessThan(5);
});

it("the hero jumps through a oneWay lift from below, and rides it", async () => {
  const world = await openWorld();
  await world.block({ x: 0, y: 120, w: 400, h: 40, group: Groups.ground });
  const id = await platform(world, 0, 0, { from: 0, to: 20, speed: 30, vertical: true });
  const hero = await spawnHero(world, 0, 100 - HERO.h / 2 - 1);
  await world.advance(5);
  hero.hold.jump = true;
  await world.advance(90);
  expect(hero.movement.body.groundEntity).toBe(id);
  expect(world.at(hero.id).y).toBeLessThan(world.at(id).y - HERO.h / 2);
});
