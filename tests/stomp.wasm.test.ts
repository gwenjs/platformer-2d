// A hero of the kit meets enemies that a game wrote.
import { defineActor, defineActorPool, onDestroy, useActorPool, useSelf } from "#gwen/actor";
import { onUpdate } from "#gwen/system";
import {
  useBoxCollider,
  useDynamicBody,
  useKinematicBody,
  usePolygonCollider,
} from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
import { afterEach, expect, it } from "vitest";
import { Groups, useStompable, useStomper } from "../src/index.js";
import type { StomperOptions } from "../src/index.js";
import { HERO, spawnHero } from "./support/hero.js";
import type { TestHero } from "./support/hero.js";
import { closeWorlds, openWorld } from "./support/world.js";
import type { World } from "./support/world.js";

afterEach(closeWorlds);

const FLOOR = 300;
const STANDING = FLOOR - HERO.h / 2;
const ENEMY = 40;
/** Where the centre of an enemy is, on the floor. It stays there: it is kinematic. */
const LOW = FLOOR - ENEMY / 2;

type Heard = ["stomp" | "hurt", EntityId, EntityId];

interface Stage {
  readonly world: World;
  readonly heard: Heard[];
  readonly dead: EntityId[];
  hero(x: number, y: number, options?: StomperOptions): Promise<TestHero>;
  /** An enemy of the game. `add` is what it does with a stomp: nothing, with no `useStompable`. */
  enemy(x: number, y: number, add?: () => void, speed?: number): Promise<EntityId>;
}

async function stage(): Promise<Stage> {
  const world = await openWorld();
  await world.block({ x: 0, y: FLOOR + 20, w: 4000, h: 40, group: Groups.ground });
  const heard: Heard[] = [];
  const dead: EntityId[] = [];
  world.engine.hooks.hook("platformer:stomp", (...ids) => void heard.push(["stomp", ...ids]));
  world.engine.hooks.hook("platformer:hurt", (...ids) => void heard.push(["hurt", ...ids]));
  return {
    world,
    heard,
    dead,
    hero: (x, y, options) =>
      spawnHero(world, x, y, {}, (movement) => useStomper(movement, options)),
    enemy: (x, y, add = useStompable, speed = 0) =>
      world.spawn(x, y, () => {
        const { id } = useSelf();
        const body = useKinematicBody();
        useBoxCollider({ w: ENEMY, h: ENEMY, group: Groups.enemy });
        onUpdate(() => body.setVelocity(speed, 0));
        onDestroy(() => void dead.push(id));
        add();
      }),
  };
}

/** The lowest centre of the hero in `frames` frames: +y is down, so its highest place. */
async function top(world: World, hero: TestHero, frames: number): Promise<number> {
  let y = Infinity;
  for (let i = 0; i < frames; i += 1) {
    await world.advance(1);
    y = Math.min(y, world.at(hero.id).y);
  }
  return y;
}

it("a hero that lands on an enemy of the game destroys it and bounces", async () => {
  const { world, heard, dead, hero: spawn, enemy: add } = await stage();
  const enemy = await add(0, LOW);
  await add(500, LOW);
  const hero = await spawn(0, 150);
  for (let i = 0; i < 60 && heard.length === 0; i += 1) await world.advance(1);
  expect(heard).toEqual([["stomp", enemy, hero.id]]);
  expect(dead).toEqual([enemy]);
  const from = world.at(hero.id).y;
  // 400² / (2 × 1500), and half a step of the first speed.
  expect(from - (await top(world, hero, 30))).toBeCloseTo(56.7, -1);
  await world.advance(60);
  expect(world.at(hero.id).y).toBeCloseTo(STANDING, 0);
  expect(heard).toHaveLength(1);
});

it.each([
  ["400 with no option", {}, 400],
  ["the one of the option", { bounce: 600 }, 600],
])("the upward speed of the hero after a stomp is %s", async (_what, options, speed) => {
  const { world, hero: spawn, enemy: add } = await stage();
  await add(0, LOW);
  const hero = await spawn(0, 150, options);
  for (let i = 0; i < 60 && hero.movement.velocity.y >= 0; i += 1) await world.advance(1);
  expect(hero.movement.velocity.y).toBe(-speed);
});

it.each([
  [45, "stomp"],
  [46, "hurt"],
] as const)("the side of an enemy that leans %d degrees is a %s", async (degrees, kind) => {
  const { world, heard, hero: spawn } = await stage();
  const half = 60;
  const high = half * Math.tan((degrees * Math.PI) / 180);
  await world.spawn(0, FLOOR, () => {
    useKinematicBody();
    usePolygonCollider({
      points: [
        { x: -half, y: 0 },
        { x: half, y: 0 },
        { x: 0, y: -high },
      ],
      group: Groups.enemy,
    });
  });
  // Over the middle of the right side.
  await spawn(half / 2 + HERO.w / 2, FLOOR - high - 40);
  for (let i = 0; i < 60 && heard.length === 0; i += 1) await world.advance(1);
  expect(heard.map(([what]) => what)).toEqual([kind]);
});

it.each([
  ["runs into an enemy", -100, 0, 1, -1],
  ["is touched by an enemy that walks", 100, 120, 0, 1],
])("a hero that %s is hurt, once, and the enemy lives", async (_what, x, speed, run, normal) => {
  const { world, heard, dead, hero: spawn, enemy: add } = await stage();
  const sides: [EntityId, number][] = [];
  const hero = await spawn(x, STANDING - 1, {
    onHurt: (by, contact) => void sides.push([by, Math.round(contact.normalX)]),
  });
  const enemy = await add(0, LOW, useStompable, speed);
  hero.hold.x = run;
  await world.advance(60);
  expect(heard).toEqual([["hurt", hero.id, enemy]]);
  expect(sides).toEqual([[enemy, normal]]);
  expect(dead).toEqual([]);
});

it("a hero that jumps into an enemy above it is hurt", async () => {
  const { world, heard, dead, hero: spawn, enemy: add } = await stage();
  const hero = await spawn(0, STANDING - 1);
  const enemy = await add(0, STANDING - 100);
  await world.advance(3);
  hero.hold.jump = true;
  await world.advance(30);
  expect(heard).toEqual([["hurt", hero.id, enemy]]);
  expect(dead).toEqual([]);
});

it("two enemies touched in the same step both answer", async () => {
  const { world, heard, dead, hero: spawn, enemy: add } = await stage();
  const enemies = [await add(-25, LOW), await add(25, LOW)];
  const hero = await spawn(0, 150);
  for (let i = 0; i < 60 && heard.length === 0; i += 1) await world.advance(1);
  expect(heard).toEqual(enemies.map((enemy) => ["stomp", enemy, hero.id]));
  expect(dead).toEqual(enemies);
});

it("a listener that was added after the enemy still finds it in the world", async () => {
  const { world, dead, hero: spawn, enemy: add } = await stage();
  await add(0, LOW);
  const places: number[] = [];
  world.engine.hooks.hook(
    "platformer:stomp",
    (id) => void places.push(world.at(id).y, dead.length),
  );
  await spawn(0, 150);
  await world.advance(60);
  expect(places).toEqual([LOW, 0]);
});

it("useStompable(fn): the enemy decides, here with three lives", async () => {
  const { world, heard, dead, hero: spawn, enemy: add } = await stage();
  const by: EntityId[] = [];
  const boss = await add(0, LOW, () => {
    const self = useSelf();
    useStompable((hero) => {
      if (by.push(hero) === 3) self.release();
    });
  });
  const hero = await spawn(0, 150);
  await world.advance(60);
  expect(dead).toEqual([]);
  await world.advance(120);
  expect(by).toEqual([hero.id, hero.id, hero.id]);
  expect(heard).toHaveLength(3);
  expect(dead).toEqual([boss]);
});

it("two heroes that land on an enemy in the same step are one stomp for it", async () => {
  const { world, heard, hero: spawn, enemy: add } = await stage();
  const by: EntityId[] = [];
  await add(0, LOW, () => useStompable((hero) => void by.push(hero)));
  const first = await spawn(-15, 150);
  const second = await spawn(15, 150);
  for (let i = 0; i < 60 && heard.length === 0; i += 1) await world.advance(1);
  expect(heard.map(([, , hero]) => hero)).toEqual([first.id, second.id]);
  expect(by).toEqual([first.id]);
});

it("an enemy with no useStompable lives, and the hero bounces on it", async () => {
  const { world, heard, dead, hero: spawn, enemy: add } = await stage();
  await add(0, LOW, () => undefined);
  await spawn(0, 150);
  await world.advance(90);
  expect(heard.length).toBeGreaterThan(1);
  expect(heard.every(([kind]) => kind === "stomp")).toBe(true);
  expect(dead).toEqual([]);
});

it("an enemy of a pool is stomped in each of its lives", async () => {
  const { world, heard, hero: spawn } = await stage();
  const Enemy = defineActor("test:pooled-enemy", () => {
    useKinematicBody();
    useBoxCollider({ w: ENEMY, h: ENEMY, group: Groups.enemy });
    useStompable();
    return {};
  });
  await world.engine.use(Enemy.plugin);
  const Enemies = defineActorPool(Enemy, { size: 1 });
  await world.engine.use(Enemies.plugin);
  const pool = world.engine.run(() => useActorPool(Enemies));
  const hero = await spawn(0, 150);
  for (const life of [1, 2]) {
    const enemy = pool.acquire({ at: [0, LOW] });
    expect(enemy).not.toBeNull();
    hero.movement.teleport(0, 150);
    await world.advance(60);
    expect(heard).toHaveLength(life);
    expect(heard.at(-1)).toEqual(["stomp", enemy, hero.id]);
  }
});

it("the floor and a crate are no enemies", async () => {
  const { world, heard, hero: spawn } = await stage();
  await world.spawn(0, FLOOR - 21, () => {
    useDynamicBody({ fixedRotation: true });
    useBoxCollider({ w: 40, h: 40, group: Groups.prop });
  });
  const hero = await spawn(0, 150);
  await world.advance(60);
  expect(hero.movement.grounded).toBe(true);
  hero.hold.x = 1;
  await world.advance(30);
  expect(world.at(hero.id).y).toBeCloseTo(STANDING, 0);
  expect(heard).toEqual([]);
});
