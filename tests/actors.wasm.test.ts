// The ready actors, in a world with a hero of the kit.
import { defineActor, useActor } from "#gwen/actor";
import type { ActorDefinition, SpawnArgs } from "#gwen/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
import { afterEach, expect, it } from "vitest";
import { Block, Coin, Enemy, Platform } from "../src/actors.js";
import { Groups, usePlatformerMovement, useStomper } from "../src/index.js";
import type { HeroProps, PlatformerLevel } from "../src/index.js";
import { HERO, spawnHero } from "./support/hero.js";
import { enterLevel } from "./support/level.js";
import { closeWorlds, openWorld } from "./support/world.js";
import type { World } from "./support/world.js";

afterEach(closeWorlds);

const STANDING = 300 - HERO.h / 2;

async function put<Props>(
  { engine }: World,
  actor: ActorDefinition<Props, void>,
  ...args: SpawnArgs<Props>
): Promise<EntityId> {
  // A scene installs the actors that an actor makes. Here, no scene does it.
  for (const plugin of [actor.plugin, ...(actor._plugin._deps ?? [])]) await engine.use(plugin);
  return engine.run(() => useActor(actor).spawn(...args));
}
/** A floor made of one block actor: two boxes, with a hole of 100 between them. */
const floor = (world: World): Promise<EntityId> =>
  put(
    world,
    Block,
    {
      boxes: [
        { w: 400, h: 40, offsetX: -250, offsetY: 0 },
        { w: 400, h: 40, offsetX: 250, offsetY: 0 },
      ],
    },
    { at: [0, 320] },
  );

it("Block: each of its boxes is a ground, and the hole is a hole", async () => {
  const world = await openWorld();
  const id = await floor(world);
  const heroes = [
    await spawnHero(world, -250, STANDING - 1),
    await spawnHero(world, 250, STANDING - 1),
    await spawnHero(world, 0, STANDING - 1),
  ];
  await world.advance(60);
  expect(heroes.map(({ movement }) => movement.body.groundEntity)).toEqual([id, id, null]);
});

it("Platform: goes on its path, holds the hero, and lets it jump through", async () => {
  const world = await openWorld();
  await floor(world);
  const id = await put(
    world,
    Platform,
    { from: 200, to: 230, speed: 60, vertical: true, w: 100, h: 20 },
    { at: [250, 215] },
  );
  const hero = await spawnHero(world, 290, STANDING - 1);
  await world.advance(5);
  hero.hold.jump = true;
  await world.advance(90);
  expect(hero.movement.body.groundEntity).toBe(id);
  const ys: number[] = [];
  for (let i = 0; i < 65; i += 1) {
    await world.advance(1);
    const { y } = world.at(id);
    ys.push(y);
    // The hero is carried: its feet stay on the top of the platform.
    expect(Math.abs(world.at(hero.id).y + HERO.h / 2 - (y - 10))).toBeLessThan(2);
  }
  expect(Math.min(...ys)).toBeCloseTo(200, 1);
  expect(Math.max(...ys)).toBeCloseTo(230, 1);
});

it("Enemy: walks on its path, hurts from the side, and dies under the hero", async () => {
  const world = await openWorld();
  await floor(world);
  const heard: string[] = [];
  world.engine.hooks.hook("platformer:hurt", () => void heard.push("hurt"));
  world.engine.hooks.hook("platformer:stomp", () => void heard.push("stomp"));
  const id = await put(world, Enemy, { from: 100, to: 400, speed: 120 }, { at: [100, 280] });
  const hero = await spawnHero(world, 250, STANDING - 1, {}, (movement) => useStomper(movement));
  await world.advance(10);
  const { x } = world.at(id);
  await world.advance(20);
  expect(world.at(id).x - x).toBeCloseTo(40, 3);
  expect(heard).toEqual([]);
  await world.advance(45);
  expect(heard).toEqual(["hurt"]);
  hero.movement.teleport(world.at(id).x + 30, 200);
  await world.advance(20);
  expect(heard).toEqual(["hurt", "stomp"]);
  expect(() => world.at(id)).toThrow("stale");
});

it("Coin: a hero that touches it takes it", async () => {
  const world = await openWorld();
  await floor(world);
  const heard: EntityId[][] = [];
  world.engine.hooks.hook("platformer:coin", (...ids) => void heard.push(ids));
  const id = await put(world, Coin, { at: [250, 280] });
  const hero = await spawnHero(world, 200, STANDING - 1);
  hero.hold.x = 1;
  await world.advance(30);
  expect(heard).toEqual([[id, hero.id]]);
  expect(() => world.at(id)).toThrow("stale");
});

it("each one has its size and its group", async () => {
  const world = await openWorld();
  const path = { from: 0, to: 1, speed: 0 };
  const boxes = [{ w: 80, h: 20, offsetX: 0, offsetY: 0 }];
  const placed = [
    {
      id: await put(world, Block, { boxes }, { at: [0, 0] }),
      x: 0,
      w: 80,
      h: 20,
      group: Groups.ground,
    },
    {
      id: await put(world, Platform, { ...path, w: 60, h: 10 }, { at: [200, 0] }),
      x: 200,
      w: 60,
      h: 10,
      group: Groups.ground,
    },
    {
      id: await put(world, Enemy, path, { at: [400, 0] }),
      x: 400,
      w: 40,
      h: 40,
      group: Groups.enemy,
    },
    { id: await put(world, Coin, { at: [600, 0] }), x: 600, w: 30, h: 30, group: Groups.pickup },
  ];
  await world.advance(1);
  const physics = world.engine.inject("physics2d");
  for (const { id, x, w, h, group } of placed) {
    const seen = (dx: number, dy: number): EntityId[] =>
      physics.pointQuery(x + dx, dy, { groups: group });
    expect([seen(w / 2 - 1, 0), seen(0, h / 2 - 1)]).toEqual([[id], [id]]);
    expect([seen(w / 2 + 1, 0), seen(0, h / 2 + 1)]).toEqual([[], []]);
  }
});

it("they play a level as they are: a hero runs through it", async () => {
  const world = await openWorld();
  const heard: string[] = [];
  for (const name of ["platformer:coin", "platformer:hurt"] as const)
    world.engine.hooks.hook(name, () => void heard.push(name));
  const Runner = defineActor("test:runner", (props: HeroProps) => {
    const movement = usePlatformerMovement({
      ...props,
      intent: () => ({ x: 1, jumpPressed: false, jumpHeld: false }),
    });
    useBoxCollider({ ...HERO, group: Groups.hero });
    useStomper(movement);
  });
  const level = {
    hero: { at: [0, STANDING - 1] },
    blocks: [{ at: [200, 320], w: 800, h: 40 }],
    platforms: [{ at: [250, 200], w: 100, h: 20, from: 200, to: 300, speed: 60 }],
    enemies: [{ at: [350, 280], from: 300, to: 380, speed: 10 }],
    coins: [
      [60, 280],
      [120, 280],
    ],
  } satisfies PlatformerLevel;
  const actors = { hero: Runner, block: Block, platform: Platform, enemy: Enemy, coin: Coin };
  await enterLevel(world, level, actors);
  const physics = world.engine.inject("physics2d");
  // Under the left end of the platform at the start, then under its right end only.
  const platform = () =>
    [205, 305].map((x) => physics.pointQuery(x, 200, { groups: Groups.ground }).length);
  await world.advance(1);
  expect(platform()).toEqual([1, 0]);
  await world.advance(89);
  expect(platform()).toEqual([0, 1]);
  expect(heard).toEqual(["platformer:coin", "platformer:coin", "platformer:hurt"]);
});
