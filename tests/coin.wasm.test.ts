// Coins that a game wrote.
import { defineActor, defineActorPool, onDestroy, useActorPool, useSelf } from "#gwen/actor";
import { useBoxCollider, useDynamicBody } from "@gwenjs/physics2d";
import type { PhysicsGroup } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
import { afterEach, expect, it } from "vitest";
import { Groups, useCoin, usePatrol } from "../src/index.js";
import { HERO, spawnHero } from "./support/hero.js";
import { closeWorlds, openWorld } from "./support/world.js";
import type { World } from "./support/world.js";

afterEach(closeWorlds);

const FLOOR = 300;
const STANDING = FLOOR - HERO.h / 2;
/** A coin on the way of a hero that runs. */
const LOW = FLOOR - 20;

interface Stage {
  readonly world: World;
  /** The events `platformer:coin`. */
  readonly heard: [coin: EntityId, hero: EntityId][];
  readonly dead: EntityId[];
  coin(x: number, y: number, add?: () => void): Promise<EntityId>;
}

async function stage(): Promise<Stage> {
  const world = await openWorld();
  await world.block({ x: 0, y: FLOOR + 20, w: 4000, h: 40, group: Groups.ground });
  const heard: Stage["heard"] = [];
  const dead: EntityId[] = [];
  world.engine.hooks.hook("platformer:coin", (...ids) => void heard.push(ids));
  return {
    world,
    heard,
    dead,
    coin: (x, y, add = () => useCoin({ w: 30, h: 30 })) =>
      world.spawn(x, y, () => {
        const { id } = useSelf();
        onDestroy(() => void dead.push(id));
        add();
      }),
  };
}

const crate = (world: World, x: number, y: number, group?: PhysicsGroup): Promise<EntityId> =>
  world.spawn(x, y, () => {
    useDynamicBody();
    useBoxCollider({ w: 40, h: 40, ...(group && { group }) });
  });

it("a hero takes a coin once, and it is no wall", async () => {
  const { world, heard, dead, coin: add } = await stage();
  const coin = await add(100, LOW);
  const far = await add(1000, LOW);
  const hero = await spawnHero(world, 0, STANDING - 1);
  hero.hold.x = 1;
  await world.advance(60);
  // 240 units per second, one step late.
  expect(world.at(hero.id).x).toBeCloseTo(236, 0);
  expect(heard).toEqual([[coin, hero.id]]);
  expect(dead).toEqual([coin]);
  expect(dead).not.toContain(far);
});

it("only takes it when it touches it", async () => {
  const { world, heard, coin: add } = await stage();
  await add(0, STANDING - HERO.h / 2 - 15 - 2);
  const hero = await spawnHero(world, 0, STANDING - 1);
  await world.advance(30);
  expect(heard).toEqual([]);
  hero.hold.jump = true;
  await world.advance(4);
  expect(heard).toHaveLength(1);
});

it.each([
  ["no group", undefined],
  ["the group prop", Groups.prop],
  ["the group enemy", Groups.enemy],
  ["the group ground", Groups.ground],
])("a crate with %s takes nothing, and the hero still can", async (_what, group) => {
  const { world, heard, dead, coin: add } = await stage();
  const coin = await add(0, LOW);
  // It covers the right half of the coin.
  await crate(world, 20, 200, group);
  await world.advance(90);
  expect([heard, dead]).toEqual([[], []]);
  // Two units from the coin that the crate touches: not yet.
  const hero = await spawnHero(world, -27, STANDING - 1);
  await world.advance(10);
  expect([heard, dead]).toEqual([[], []]);
  hero.hold.x = 1;
  await world.advance(30);
  expect(heard).toEqual([[coin, hero.id]]);
});

it("a hero that the game moves takes it too", async () => {
  const { world, heard, coin: add } = await stage();
  const coin = await add(0, LOW);
  const ball = await world.spawn(0, 100, () => {
    useDynamicBody();
    useBoxCollider({ w: 20, h: 20, group: Groups.hero });
  });
  await world.advance(60);
  expect(heard).toEqual([[coin, ball]]);
});

it.each([
  ["with the group prop does not stop it", Groups.prop, 1],
  ["with no group makes it a crate: it takes nothing", undefined, 0],
])("a second collider of the hero, %s", async (_what, group, coins) => {
  const { world, heard, coin: add } = await stage();
  await add(0, LOW);
  await spawnHero(world, 0, STANDING - 1, {}, () => {
    useBoxCollider({ w: 60, h: 60, sensor: true, ...(group && { group }) });
  });
  await world.advance(30);
  expect(heard).toHaveLength(coins);
});

it("two heroes on one coin: one of them takes it", async () => {
  const { world, heard, coin: add } = await stage();
  await add(0, LOW);
  await spawnHero(world, -10, 200);
  await spawnHero(world, 10, 200);
  await world.advance(60);
  expect(heard).toHaveLength(1);
});

it("onTake: the coin of the game decides, and is still taken once", async () => {
  const { world, heard, dead, coin: add } = await stage();
  const by: EntityId[] = [];
  const coin = await add(0, LOW, () => {
    useCoin({ w: 30, h: 30, onTake: (hero) => void by.push(hero) });
  });
  const hero = await spawnHero(world, 0, STANDING - 1);
  await world.advance(30);
  hero.movement.teleport(300, STANDING - 1);
  await world.advance(5);
  hero.movement.teleport(0, STANDING - 1);
  await world.advance(5);
  expect(by).toEqual([hero.id]);
  expect(heard).toEqual([[coin, hero.id]]);
  expect(dead).toEqual([]);
});

it("a coin that moves is taken where it is", async () => {
  const { world, heard, coin: add } = await stage();
  const coin = await add(200, LOW, () => {
    usePatrol({ from: -200, to: 200, speed: -240 });
    useCoin({ w: 30, h: 30 });
  });
  const hero = await spawnHero(world, 0, STANDING - 1);
  await world.advance(60);
  expect(heard).toEqual([[coin, hero.id]]);
});

it("a coin of a pool is taken in each of its lives", async () => {
  const { world, heard } = await stage();
  const Coin = defineActor("test:pooled-coin", () => {
    useCoin({ w: 30, h: 30 });
    return {};
  });
  await world.engine.use(Coin.plugin);
  const Coins = defineActorPool(Coin, { size: 1 });
  await world.engine.use(Coins.plugin);
  const pool = world.engine.run(() => useActorPool(Coins));
  const hero = await spawnHero(world, 0, STANDING - 1);
  for (const life of [1, 2]) {
    const coin = pool.acquire({ at: [0, LOW] });
    expect(coin).not.toBeNull();
    await world.advance(5);
    expect(heard).toHaveLength(life);
    expect(heard.at(-1)).toEqual([coin, hero.id]);
  }
});
